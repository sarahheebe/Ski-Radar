"""The peak of the loading picture, first half: its shape. Ridges rise, rivers and avalanches cut into them (the stream power law, solved implicitly), slopes give way above a limit,
and then droplets carve the fine flutes. Nothing here is a real mountain. `python3 tools/peak/pack.py` runs this and writes src/peak.js. Needs numpy, scipy, and numba."""
import numpy as np, math
from numba import njit
from scipy.ndimage import zoom, gaussian_filter, map_coordinates
X0,X1,Y0,Y1=-1.6,1.6,-0.9,1.3      # y points to the viewer
def noise(shape,f,seed,oct=5,gain=.5,ridged=False):
    rng=np.random.RandomState(seed); H,W=shape; out=np.zeros(shape); a=1; tot=0
    for o in range(oct):
        n=max(2,int(round(f*2**o*(Y1-Y0)))); m=max(2,int(round(f*2**o*(X1-X0)))); g=rng.rand(n+3,m+3)
        yy=np.linspace(0,n,H)+.999; xx=np.linspace(0,m,W)+.999
        Y,X=np.meshgrid(yy,xx,indexing='ij'); v=map_coordinates(g,[Y,X],order=3,mode='nearest')*2-1
        out+=a*((1-abs(v))*2-1 if ridged else v); tot+=a; a*=gain
    return out/tot
def seg(X,Y,a,b):
    ax,ay=a; bx,by=b; dx,dy=bx-ax,by-ay; t=np.clip(((X-ax)*dx+(Y-ay)*dy)/(dx*dx+dy*dy),0,1); return np.hypot(X-ax-t*dx,Y-ay-t*dy),t
def uplift(X,Y,seed):
    wx=.10*noise(X.shape,1.6,seed+1,4); wy=.10*noise(X.shape,1.6,seed+2,4); x,y=X+wx,Y+wy
    U=np.zeros_like(X)
    # ridges: (points, height along them); the summit is where they meet
    R=[([(0.02,-.02),(-.34,.10),(-.74,.06),(-1.2,.22)],[1.0,.62,.40,.10]),([(0.02,-.02),(.30,-.10),(.62,.02),(1.1,-.05)],[1.0,.66,.47,.12]),([(0.02,-.02),(.10,.34),(.02,.72),(.14,1.1)],[1.0,.52,.25,.04]),([(0.02,-.02),(-.06,-.4),(-.3,-.8)],[1.0,.5,.2]),([(-.34,.10),(-.42,.46),(-.56,.86)],[.62,.34,.06]),([(.62,.02),(.66,.40),(.86,.8)],[.47,.26,.05]),([(-.74,.06),(-.9,.45)],[.40,.14]),([(.30,-.10),(.40,.3)],[.66,.30])]
    for P,H in R:
        for i in range(len(P)-1):
            d,t=seg(x,y,P[i],P[i+1]); h=H[i]+(H[i+1]-H[i])*t; U=np.maximum(U,h*np.exp(-(d/(.17+.16*h))**1.5))
    return U
@njit(cache=True)
def step(h,U,K,dx,dy,dt,m,tal,n):
    H,W=h.shape; N=H*W; f=h.ravel(); u=U.ravel(); rec=np.empty(N,np.int64); dist=np.ones(N); A=np.empty(N)
    DI=(-1,-1,-1,0,0,1,1,1); DJ=(-1,0,1,-1,1,-1,0,1)
    for it in range(n):
        for i in range(H):
            for j in range(W):
                k=i*W+j; rec[k]=k; best=0.0
                if i==0 or j==0 or i==H-1 or j==W-1: continue
                for q in range(8):
                    a=k+DI[q]*W+DJ[q]; d=math.sqrt((DI[q]*dy)**2+(DJ[q]*dx)**2); s=(f[k]-f[a])/d
                    if s>best: best=s; rec[k]=a; dist[k]=d
        o=np.argsort(f); A[:]=dx*dy
        for z in range(N-1,-1,-1):
            k=o[z]
            if rec[k]!=k: A[rec[k]]+=A[k]
        for z in range(N):
            k=o[z]; r=rec[k]; i=k//W; j=k-i*W
            if i==0 or j==0 or i==H-1 or j==W-1: f[k]=0; continue
            if r==k: f[k]+=u[k]*dt; continue
            F=K*dt*A[k]**m/dist[k]; v=(f[k]+u[k]*dt+F*f[r])/(1+F); lim=f[r]+tal*dist[k]
            f[k]=min(v,lim)
    return h
def build(seed=3,K=2.2,tal=1.75,levels=((80,160),(160,80),(320,50),(640,30)),m=.45):
    h=None
    for W,it in levels:
        H=int(round(W*(Y1-Y0)/(X1-X0))); x=np.linspace(X0,X1,W); y=np.linspace(Y0,Y1,H); X,Y=np.meshgrid(x,y); U=uplift(X,Y,seed); U*=np.clip((1.55-np.hypot(X,(Y-.1)*1.15))/.5,0,1)
        h0=.02*noise(X.shape,9,seed+5,4)+.02
        if h is None: h=np.maximum(0,U*.5+h0)
        else: h=zoom(h,(H/h.shape[0],W/h.shape[1]),order=1)+.35*h0*(80/W)*6
        h=np.ascontiguousarray(h); step(h,U,K,(X1-X0)/(W-1),(Y1-Y0)/(H-1),.06,m,tal,it)
    return h
@njit(cache=True)
def drops(h,N,seed,cap=5.0,er=.35,dep=.28,evap=.018,inert=.06,grav=6.0,steps=70,rad=2):
    np.random.seed(seed); H,W=h.shape
    B=[]; 
    for dy in range(-rad,rad+1):
        for dx in range(-rad,rad+1):
            w=max(0.0,rad+.5-math.sqrt(dx*dx+dy*dy)); B.append((dy,dx,w))
    sw=0.0
    for b in B: sw+=b[2]
    for n in range(N):
        x=np.random.random()*(W-2*rad-3)+rad+1; y=np.random.random()*(H-2*rad-3)+rad+1; dx=dy=0.0; v=1.0; wat=1.0; sed=0.0
        if h[int(y),int(x)]<.05 and np.random.random()<.8: continue
        for s in range(steps):
            i=int(y); j=int(x); u=x-j; t=y-i; a=h[i,j]; b=h[i,j+1]; c=h[i+1,j]; d=h[i+1,j+1]
            gx=(b-a)*(1-t)+(d-c)*t; gy=(c-a)*(1-u)+(d-b)*u; z=a*(1-u)*(1-t)+b*u*(1-t)+c*(1-u)*t+d*u*t
            dx=dx*inert-gx*(1-inert); dy=dy*inert-gy*(1-inert); l=math.sqrt(dx*dx+dy*dy)
            if l<1e-12: break
            dx/=l; dy/=l; nx=x+dx; ny=y+dy
            if nx<rad+1 or ny<rad+1 or nx>W-rad-3 or ny>H-rad-3: break
            i2=int(ny); j2=int(nx); u2=nx-j2; t2=ny-i2; z2=h[i2,j2]*(1-u2)*(1-t2)+h[i2,j2+1]*u2*(1-t2)+h[i2+1,j2]*(1-u2)*t2+h[i2+1,j2+1]*u2*t2; dz=z2-z
            capy=max(-dz,.0004)*v*wat*cap
            if sed>capy or dz>0:
                q=min(dz,sed) if dz>0 else (sed-capy)*dep
                sed-=q; h[i,j]+=q*(1-u)*(1-t); h[i,j+1]+=q*u*(1-t); h[i+1,j]+=q*(1-u)*t; h[i+1,j+1]+=q*u*t
            else:
                q=min((capy-sed)*er,-dz)
                for k in range(len(B)): h[i+B[k][0],j+B[k][1]]-=q*B[k][2]/sw
                sed+=q
            v=math.sqrt(max(0.0,v*v-dz*grav*8)); wat*=1-evap; x=nx; y=ny
    return h
def finish(h,n=260000,blur=2.2,seed=1,zs=1.62):
    h=gaussian_filter(h,blur)*zs; h=h+.006*noise(h.shape,30,seed+50,4)*np.clip(h*4,0,1); h=np.ascontiguousarray(h); drops(h,n,seed); return gaussian_filter(h,.7)
def peak():
    """The one that was chosen: seed 19, with slopes up to 46 degrees, made a little steeper still."""
    return finish(build(19,K=1.7,tal=1.05),n=200000,blur=2.0,zs=1.7)*1.18
