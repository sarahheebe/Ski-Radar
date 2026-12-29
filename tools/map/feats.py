"""Per-pixel clues at 2 m: does this ground look like a ski run?"""
import numpy as np, cv2, glob, sys
from geo import *
from PIL import Image; Image.MAX_IMAGE_PIXELS=None
NB=(454600.0,4491200.0,464600.0,4500200.0); R2=2.0
W=int((NB[2]-NB[0])/R2); H=int((NB[3]-NB[1])/R2)
def grid_xy():
    X=NB[0]+(np.arange(W)+.5)*R2; Y=NB[3]-(np.arange(H)+.5)*R2
    return X,Y
def from_grid(a,bx,res):
    """Resample a north-up grid with bounds bx and cell size res to the 2 m grid."""
    X,Y=grid_xy(); mx=((X-bx[0])/res-.5).astype('float32'); my=((bx[3]-Y)/res-.5).astype('float32')
    return cv2.remap(a.astype('float32'),*np.meshgrid(mx,my),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
def build():
    F={}
    half=lambda a: cv2.resize(a,(W,H),interpolation=cv2.INTER_AREA)
    rgb8=cv2.imread('/home/claude/data/naip/naip_rgb.jpg')            # b,g,r
    gray=cv2.cvtColor(rgb8,cv2.COLOR_BGR2GRAY).astype('float32')
    hp=gray-cv2.GaussianBlur(gray,(0,0),2.0); hp*=hp; tex=np.sqrt(cv2.GaussianBlur(hp,(0,0),3.0)); del hp,gray
    base={'tex':half(tex)}; del tex
    h=cv2.resize(rgb8,(W,H),interpolation=cv2.INTER_AREA).astype('float32'); del rgb8
    n=cv2.resize(cv2.imread('/home/claude/data/naip/naip_nir.jpg',0),(W,H),interpolation=cv2.INTER_AREA).astype('float32')
    b,g,r=h[...,0],h[...,1],h[...,2]; br=h.mean(-1)
    base.update(br=br,nd=(n-r)/(n+r+1),rg=(r-g)/(br+1),rb=(r-b)/(br+1),nir=n)
    c=np.load('/home/claude/data/terrain/chm4.npz'); chm=from_grid(c['h'].astype('float32')/4,BX,4.0); base['chm']=chm; base['tree']=(chm>2.5).astype('float32')
    z=from_grid(DEM,BX,4.0); base_z=z
    gy,gx=np.gradient(cv2.GaussianBlur(z,(0,0),2),R2); base['slope']=np.hypot(gx,gy)
    base['tpi']=z-cv2.GaussianBlur(z,(0,0),12)
    for k,a in base.items():
        F[k]=a.astype('float16')
        for s in ([2,5,12] if k in('br','nd','rg','rb','tex','chm','tree') else []): F[f'{k}_{s}']=cv2.GaussianBlur(a,(0,0),s).astype('float16')
    for k in ['br','nd','rg','rb','chm','tree','tex']: F[k+'_dog']=F[k+'_2']-F[k+'_12']
    # winter satellite pictures: a cleared run is a white stripe
    S=[]
    for day in ['2026-01-11','2026-01-16','2026-01-26','2026-02-05','2026-03-07','2026-03-17','2026-12-07','2026-12-17']:
        s=np.load(f'/home/claude/data/sentinel3/s2_{day}.npz'); v=s['red'].astype('float32'); a=np.log(np.clip(v,50,None)); loc=a-cv2.GaussianBlur(a,(0,0),10)
        X,Y=grid_xy(); mx=((X-NB[0])/10-.5).astype('float32'); my=((NB[3]-Y)/10-.5).astype('float32'); up=lambda q: cv2.remap(q,*np.meshgrid(mx,my),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        q=up(loc); S.append(q)
        if day.endswith(('03-07','02-05','12-17')): F['s2_'+day[-5:]]=q.astype('float16'); F['s2r_'+day[-5:]]=up(np.log(np.clip(v,50,None))).astype('float16'); F['s2d_'+day[-5:]]=up(cv2.GaussianBlur(a,(0,0),.6)-cv2.GaussianBlur(a,(0,0),3)).astype('float16')
    S=np.stack(S); m=S.mean(0); F['s2_mean']=m.astype('float16'); F['s2_min']=S.min(0).astype('float16'); F['s2_max']=S.max(0).astype('float16')
    F['s2_mean_4']=cv2.GaussianBlur(m,(0,0),4).astype('float16')
    return F,z
if __name__=='__main__':
    F,z=build(); names=list(F); A=np.lib.format.open_memmap('/home/claude/data/feats.npy','w+','float16',(len(names),H,W))
    for i,k in enumerate(names): A[i]=F.pop(k)
    A.flush(); print(A.shape,A.nbytes/1e9); json.dump(names,open('/home/claude/data/feats.json','w')); np.save('/home/claude/data/z2.npy',z.astype('float32'))
