"""Second look: slides each edge to where the photo itself changes from run to brush or trees, metre by metre."""
import numpy as np, numba as nb, cv2, pickle, sys
from PIL import Image; Image.MAX_IMAGE_PIXELS=None
from scipy.ndimage import gaussian_filter1d, median_filter
import trace as TR
from runs_cfg import *
NB=(454600.0,4491200.0,464600.0,4500200.0)
def load():
    rgb=cv2.imread('/home/claude/data/naip/naip_rgb.jpg'); nir=cv2.imread('/home/claude/data/naip/naip_nir.jpg',0)
    g=cv2.cvtColor(rgb,cv2.COLOR_BGR2GRAY).astype('float32'); hp=g-cv2.GaussianBlur(g,(0,0),2.5); tex=np.sqrt(cv2.GaussianBlur(hp*hp,(0,0),1.6)); del hp,g
    b=[cv2.GaussianBlur(rgb[...,i],(0,0),.7) for i in range(3)]+[cv2.GaussianBlur(nir,(0,0),.7)]
    return b+[np.clip(tex*6,0,255).astype('uint8')]
@nb.njit(cache=True)
def dp1(S,smo,maxd):
    n,m=S.shape; B=np.empty((n,m)); P=np.zeros((n,m),nb.int32); B[0]=S[0]
    for i in range(1,n):
        for j in range(m):
            bb=-1e18; pj=j
            for d in range(-maxd,maxd+1):
                k=j+d
                if 0<=k<m:
                    q=B[i-1,k]-smo*d*d
                    if q>bb: bb=q; pj=k
            B[i,j]=S[i,j]+bb; P[i,j]=pj
    o=np.zeros(n,nb.int32); o[n-1]=np.argmax(B[n-1])
    for i in range(n-1,0,-1): o[i-1]=P[i,o[i]]
    return o
def refine(T1,img,others=None,reach=14):
    out={}
    allc={k:v['c'] for k,v in T1.items()}
    for k,v in T1.items():
        if k[0] in LOOSE or k[0] in FIXED: out[k]=v; continue
        c=v['c']; w=v['w']; n=len(c); nv=TR.normals(TR.smooth(c,2.0)); M=int(np.ceil(w.max()+reach+4)); t=np.arange(0,M+1).astype('float32')
        new=[]; qual=[]
        for s in (1,-1):
            X=c[:,None,0]+s*nv[:,None,0]*t; Y=c[:,None,1]+s*nv[:,None,1]*t
            mx=((X-NB[0])-.5).astype('float32'); my=((NB[3]-Y)-.5).astype('float32')
            F=np.stack([cv2.remap(b,mx,my,cv2.INTER_LINEAR) for b in img],-1).astype('float32')   # stations x distance x clues
            ins=t[None]<.55*w[:,None]; ous=(t[None]>w[:,None]+3)&(t[None]<w[:,None]+reach)
            S=np.full((n,M+1),0.0); dprime=np.zeros(n)
            hw=14
            for i in range(0,n,4):
                a,b=max(0,i-hw),min(n,i+hw+1); I=F[a:b][ins[a:b]]; O=F[a:b][ous[a:b]]
                if len(I)<30 or len(O)<30: continue
                mi,mo=I.mean(0),O.mean(0); C=(np.cov(I.T)+np.cov(O.T))/2+np.eye(F.shape[-1])*12; d=np.linalg.solve(C,mi-mo); pi,po=I@d,O@d; si,so=pi.std()+1e-3,po.std()+1e-3; dp=(pi.mean()-po.mean())/np.sqrt((si*si+so*so)/2)
                for j in range(i,min(n,i+4)):
                    f=F[j]@d; li=-((f-pi.mean())/si)**2/2-np.log(si); lo=-((f-po.mean())/so)**2/2-np.log(so)
                    q=np.clip(li-lo,-3,3); S[j]=np.cumsum(q); dprime[j]=dp
            S=gaussian_filter1d(S,1.2,axis=0)
            # stay near the first estimate; allowed range
            pr=-((t[None]-w[:,None])/12.0)**2*2.0
            lim=(t[None]<3)|(t[None]>w[:,None]+reach); Q=S*1.0+pr; Q[lim]=-1e6
            e=dp1(Q.astype('float64'),1.2,2).astype('float64')+.5
            new.append(e); qual.append(dprime)
        l,r=new; ql,qr=qual
        # where the photo shows no edge, keep an ordinary groomed width instead of guessing
        w0=v.get('w0',v['w']); nom=np.clip(w0*.8,9.0,16.0)
        for e,q in ((l,ql),(r,qr)):
            f=np.clip((q-.7)/.6,0,1); e[:]=f*e+(1-f)*nom
        l=gaussian_filter1d(median_filter(l,5,mode='nearest'),1.6,mode='nearest'); r=gaussian_filter1d(median_filter(r,5,mode='nearest'),1.6,mode='nearest')
        mid=(l-r)/2; h=(l+r)/2
        out[k]=dict(c=TR.smooth(c+nv*mid[:,None],1.0),w=np.maximum(3.5,h),q=np.minimum(ql,qr),w0=w0,conf=v['conf'],shift=mid)
    return out
if __name__=='__main__':
    T1=pickle.load(open('/home/claude/data/trace1.pkl','rb')); img=load(); T2=refine(T1,img); pickle.dump(T2,open('/home/claude/data/trace2.pkl','wb'))
    w=np.concatenate([2*v['w'] for k,v in T2.items() if k[0] not in LOOSE]); print('width pct',np.percentile(w,[5,25,50,75,95]).round())
