"""Terrain as it is now: cat tracks cut since the survey are graded flat, felled trees removed. Saves work grids at 4 m."""
import numpy as np, pickle, json, cv2, sys
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates
import trace as TR
from runs_cfg import *
from geo import DEM, BX, elev
F=pickle.load(open('/home/claude/data/final.pkl','rb')); R=runs()
res=4.0; H,W=DEM.shape
def px(x,y): return (np.asarray(x)-BX[0])/res-.5,(BX[3]-np.asarray(y))/res-.5
num=np.zeros((H,W),'float64'); den=np.zeros((H,W),'float64'); run=np.zeros((H,W),'uint8')
stat=[]
for (n,i),v in F.items():
    c,w=v['c'],v['w']; nv=TR.normals(TR.smooth(c,2.0)); zc=gaussian_filter1d(elev(*c.T),4,mode='nearest')
    a=elev(*(c+nv*np.minimum(7,w)[:,None]).T); b=elev(*(c-nv*np.minimum(7,w)[:,None]).T); cross=gaussian_filter1d((a-b)/(2*np.minimum(7,w)),4,mode='nearest'); along=np.abs(gaussian_filter1d(np.gradient(zc)/4,4,mode='nearest'))
    f=np.clip((np.abs(cross)-1.1*along-.03)/.08,0,1)*(0 if n in LOOSE else 1); f=gaussian_filter1d(f,3,mode='nearest'); stat.append((n,f.mean()))
    # paint: every cell near the line gets the height of the graded track, fading into the hillside beyond its edges
    for k in range(len(c)):
        h=w[k]; reach=h+14; cx,cy=px(*c[k]); r=int(reach/res)+1; x0,x1=max(0,int(cx)-r),min(W,int(cx)+r+2); y0,y1=max(0,int(cy)-r),min(H,int(cy)+r+2)
        X,Y=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1)); dx=(X-cx)*res; dy=-(Y-cy)*res; t=np.array([nv[k][1],-nv[k][0]]); al=dx*t[0]+dy*t[1]; ac=dx*nv[k][0]+dy*nv[k][1]
        inside=(np.abs(al)<6)&(np.abs(ac)<=h); run[y0:y1,x0:x1][inside]=1
        if f[k]<.02: continue
        m=np.abs(al)<8; wt=np.exp(-(al/4)**2)*m; e=np.clip((np.abs(ac)-h)/14,0,1); fade=(1-e)**2*(1+2*e)*f[k]
        tgt=zc[k]+np.gradient(zc)[k]/4*al+cross[k]*ac*(1-f[k]) 
        num[y0:y1,x0:x1]+=wt*fade*(tgt-DEM[y0:y1,x0:x1]); den[y0:y1,x0:x1]+=wt
Z=DEM+np.where(den>1e-6,num/np.maximum(den,1e-6),0).astype('float32')
Z=np.where(run>0,gaussian_filter(Z,1.0),Z).astype('float32')
stat.sort(key=lambda s:-s[1]); print('regraded most:',[(n,round(float(f),2)) for n,f in stat[:22]]); print('ground moved: max %.1f m, cells >1 m: %d'%(np.abs(Z-DEM).max(),(np.abs(Z-DEM)>1).sum()))
# trees: height above ground, minus runs, lift lines, roads and anything bare in the 2024 photo
T=np.load('/home/claude/data/terrain/chm4.npz')['h'].astype('float32')/4
NB=(454600.0,4491200.0,464600.0,4500200.0)
rgb=cv2.imread('/home/claude/data/naip/naip_rgb.jpg'); nir=cv2.imread('/home/claude/data/naip/naip_nir.jpg',0); h4,w4=rgb.shape[0]//4,rgb.shape[1]//4
s=cv2.resize(rgb,(w4,h4),interpolation=cv2.INTER_AREA).astype('float32'); ni=cv2.resize(nir,(w4,h4),interpolation=cv2.INTER_AREA).astype('float32'); br=s.mean(-1); nd=(ni-s[...,2])/(ni+s[...,2]+1)
del rgb,nir
ox=int((NB[0]-BX[0])/4); oy=int((BX[3]-NB[3])/4); BR=np.full((H,W),80,'float32'); ND=np.full((H,W),.3,'float32'); yy=min(H-oy,h4); BR[oy:oy+yy,ox:ox+w4]=br[:yy]; ND[oy:oy+yy,ox:ox+w4]=nd[:yy]
tr=(T>3)&(run==0); print('trees: brightness pct',np.percentile(BR[tr],[50,90,97]).round(),'greenness pct',np.percentile(ND[tr],[3,10,50]).round(2)); bare=(BR>np.percentile(BR[tr],96))|(ND<np.percentile(ND[tr],2.5))
clear=cv2.dilate(run,np.ones((3,3),'uint8'))>0
lin=np.zeros((H,W),'uint8')
def line(L,wd):
    p=np.stack(px(*np.array(L.coords).T),1); cv2.polylines(lin,[np.round(p*16).astype('int32')],False,1,max(1,int(round(wd/res))),cv2.LINE_8,4)
for e in OSM:
    if e['type']=='way' and 'aerialway' in e['tags'] and len(e['geometry'])>1 and e['tags']['aerialway']!='pylon': line(LineString(xy(e)),18)
base=json.load(open('/home/claude/data/osm/osm_base.json'))['elements']; bl=np.zeros((H,W),'uint8')
for e in base:
    if e['type']!='way' or len(e.get('geometry',[]))<2: continue
    if 'highway' in e['tags']: line(LineString(xy(e)),10)
    if 'building' in e['tags'] or e['tags'].get('natural')=='water': cv2.fillPoly(bl,[np.round(np.stack(px(*np.array(xy(e)).T),1)).astype('int32')],1)
T[clear|(lin>0)|(bl>0)|bare]=0
print('tree cover now %.1f%%'%((T>3).mean()*100))
np.savez_compressed('/home/claude/data/now4.npz',z=Z,t=(T*4).clip(0,255).astype('uint8'),run=run)
