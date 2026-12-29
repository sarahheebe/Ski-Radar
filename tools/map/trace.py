"""Finds the real left and right edges of every run on the photo, and moves its line to the middle."""
import numpy as np, numba as nb, cv2, pickle, sys
from scipy.ndimage import gaussian_filter1d, map_coordinates
from runs_cfg import *
from feats import NB,R2,W,H
PR=np.load('/home/claude/data/prob.npy').astype('float32')
LG=np.log(np.clip(PR,.02,.98)/(1-np.clip(PR,.02,.98)))
STEP,CELL,HALF=4.0,2.0,60.0
OFFS=np.arange(-HALF,HALF+.1,CELL).astype('float32'); NO=len(OFFS)
def samp(a,x,y,order=1): return map_coordinates(a,[(NB[3]-np.asarray(y))/R2-.5,(np.asarray(x)-NB[0])/R2-.5],order=order,mode='nearest')
def resample(L,step=STEP):
    n=max(2,int(round(L.length/step))+1); return np.array([L.interpolate(v).coords[0] for v in np.linspace(0,L.length,n)])
def smooth(P,s):
    if len(P)<5: return P
    k=min(s,len(P)/6); Q=gaussian_filter1d(P,k,axis=0,mode='nearest'); 
    # keep the two ends where they are
    w=np.minimum(1,np.minimum(np.arange(len(P)),np.arange(len(P))[::-1])/(3*k+1e-6))[:,None]; return P*(1-w)+Q*w
def normals(P):
    d=np.gradient(P,axis=0); d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9; return np.stack([-d[:,1],d[:,0]],1)   # pointing left of travel
@nb.njit(cache=True)
def dp(S,cen,minw,wfree,wcost,smo,maxd):
    n,m=S.shape; C=np.zeros((n,m+1))
    for i in range(n):
        for j in range(m): C[i,j+1]=C[i,j]+S[i,j]
    best=np.full((n,m,m),-1e18); prev=np.zeros((n,m,m,2),nb.int8)
    for i in range(n):
        for a in range(m):
            for b in range(a+minw,m):
                w=b-a+1; v=C[i,b+1]-C[i,a]-cen*((a+b)/2-(m-1)/2)**2-(wcost*(w-wfree) if w>wfree else 0.0)
                if i==0: best[i,a,b]=v; continue
                bb=-1e18; pa=0; pb=0
                for da in range(-maxd,maxd+1):
                    a2=a+da
                    if a2<0 or a2>=m: continue
                    for db in range(-maxd,maxd+1):
                        b2=b+db
                        if b2>=m or b2-a2<minw: continue
                        q=best[i-1,a2,b2]-smo*(abs(da)+abs(db))
                        if q>bb: bb=q; pa=da; pb=db
                best[i,a,b]=v+bb; prev[i,a,b,0]=pa; prev[i,a,b,1]=pb
    k=np.argmax(best[n-1]); a=k//m; b=k%m; A=np.zeros(n,nb.int32); B=np.zeros(n,nb.int32)
    for i in range(n-1,-1,-1):
        A[i]=a; B[i]=b; da=prev[i,a,b,0]; db=prev[i,a,b,1]; a+=da; b+=db
    return A,B
def dist_field(line_pts):
    m=np.full((H,W),255,'uint8'); p=np.stack([(line_pts[:,0]-NB[0])/R2-.5,(NB[3]-line_pts[:,1])/R2-.5],1); cv2.polylines(m,[np.round(p*16).astype('int32')],False,0,1,cv2.LINE_8,4)
    return m
def trace(lines,passes=2,opts={}):
    """lines: {key: (N,2) array}. Returns {key: dict(c, l, r, n)} with edges as offsets from the new centre."""
    P={k:resample(LineString(v)) for k,v in lines.items()}
    res={}
    for it in range(passes):
        out={}
        boxes={k:(v.min(0)-90,v.max(0)+90) for k,v in P.items()}
        for k,p in P.items():
            o=opts.get(k,{}); q=smooth(p,2.5); nv=normals(q)
            X=q[:,None,0]+nv[:,None,0]*OFFS; Y=q[:,None,1]+nv[:,None,1]*OFFS
            S=np.clip(samp(LG,X,Y),-3,1.2)
            # ground nearer to a neighbouring run belongs to it, unless the two runs share the same track there
            own=np.abs(OFFS)[None,:]
            for k2,p2 in P.items():
                if k2==k or (boxes[k][0]>boxes[k2][1]).any() or (boxes[k][1]<boxes[k2][0]).any(): continue
                d0=np.sqrt(((q[:,None]-p2[None])**2).sum(-1)); near=d0.min(1)
                if near.min()>120: continue
                sel=np.where((near<120)&(near>9))[0]
                if len(sel)==0: continue
                sub=p2[(d0.min(0)<130)]
                D=np.sqrt((X[sel][...,None]-sub[:,0])**2+(Y[sel][...,None]-sub[:,1])**2).min(-1)
                S[sel]=np.where(D+1<own,-3.0,S[sel])
            # tight bends: do not cross the centre of the curve
            t=np.gradient(np.unwrap(np.arctan2(-nv[:,0],nv[:,1]))); kap=gaussian_filter1d(t/STEP,2)
            S=np.where(kap[:,None]*OFFS[None]>.85,-3.0,S)
            A,B=dp(S.astype('float64'),o.get('cen',.012 if it==0 else .02),max(2,int(o.get('minw',8)/CELL)-1),int(o.get('wfree',50)/CELL),o.get('wcost',.75),1.0,2)
            l=OFFS[A]-1; r=OFFS[B]+1; s=1.6
            l=gaussian_filter1d(l.astype('float64'),s,mode='nearest'); r=gaussian_filter1d(r.astype('float64'),s,mode='nearest')
            mid=(l+r)/2; w=(r-l)/2
            c=q+nv*mid[:,None]
            conf=np.array([S[i,A[i]:B[i]+1].mean() for i in range(len(S))])
            out[k]=dict(c=c,w=w,shift=mid,conf=conf)
        for k,v in out.items(): P[k]=resample(LineString(v['c']))
        res=out
    return res
if __name__=='__main__':
    R=runs(); lines={}; opts={}; fixed={}
    WIDE={'Wide West':110,'Prospect':80,'Lucky Find':60,'Success':64,'Solid Muldoon':64}
    NARROW={'Dew Drop':dict(wfree=34,wcost=1.3),'Last Chance':dict(wfree=40,wcost=1.0),'Banner':dict(wfree=36,wcost=1.0),'Custer':dict(wfree=20,wcost=1.4),'Rosebud':dict(wfree=24,wcost=1.2),'Walker':dict(wfree=24,wcost=1.2),'Dart':dict(wfree=26,wcost=1.6,cen=.05),'Green Monster':dict(wfree=36,wcost=1.0),'Nettie':dict(wfree=36,wcost=1.2),'McHenry':dict(wfree=40),'Dream':dict(wfree=34,wcost=1.2),'Dream Meadow':dict(wfree=30,wcost=1.3,cen=.05),'Clipper':dict(wfree=34,wcost=1.2,cen=.03),'June Bug':dict(wfree=30,wcost=1.2,cen=.03),'Humbug':dict(wfree=30,wcost=1.2,cen=.03),'Pinto':dict(wfree=30,wcost=1.2,cen=.05),'Reliance':dict(wfree=34,wcost=1.2,cen=.05),'Northern Light':dict(wfree=34,wcost=1.2),'Olive Branch':dict(wfree=36,wcost=1.2,cen=.03),'Road to Sultan':dict(wfree=26,wcost=1.6,cen=.05),'Mayflower Link':dict(wfree=30,wcost=1.2),'Tug of War':dict(wfree=36,wcost=1.0),'Nondescript':dict(wfree=36,wcost=1.0),'Solace':dict(wfree=44,wcost=1.2,cen=.03),'Orion':dict(wfree=44,wcost=1.2)}
    for n,r in R.items():
        for i,L in enumerate(r['lines']):
            if n=='Ontario Bowl' or n in AREAS: continue
            if n in LOOSE or n in FIXED:
                p=smooth(resample(L),2.5); h=FIXED.get(n) or HWID.get(n,13); taper=np.minimum(1,np.minimum(np.arange(len(p)),np.arange(len(p))[::-1])/3+.45); fixed[(n,i)]=dict(c=p,w=h*taper,shift=np.zeros(len(p)),conf=np.zeros(len(p)))
                continue
            lines[(n,i)]=np.array(L.coords); opts[(n,i)]=dict(dict(wfree=WIDE.get(n,50)),**NARROW.get(n,{}))
    import time; t0=time.time(); T1=trace(lines,opts=opts); print('traced',len(T1),round(time.time()-t0),'s')
    for v in T1.values():     # steadier edges
        v['w']=gaussian_filter1d(v['w'],2.0,mode='nearest'); v['c']=smooth(v['c'],1.5)
    T1.update(fixed)
    pickle.dump(T1,open('/home/claude/data/trace1.pkl','wb'))
    w=np.concatenate([2*v['w'] for k,v in T1.items() if k not in fixed]); print('width pct',np.percentile(w,[5,25,50,75,95]).round())
