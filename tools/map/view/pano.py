"""A panorama of the real mountain: for every direction and height angle, the first ground or tree that the eye meets."""
import numpy as np, numba as nb, math
E0,N0=456500.0,4499400.0
def load():
    n=np.load('/home/claude/data/now4.npz'); Z=n['z'].astype('float32'); T=n['t'].astype('float32')/4; RUN=n['run']
    T=np.where(RUN>0,0,T); BX=(453800.,4491600.,466200.,4502300.)
    w=np.load('/home/claude/data/terrain/dem_wide.npz'); ZW=w['z'].astype('float32')/10; WB=w['bounds']
    # local metres: x to the east, y to the south
    fine=dict(z=Z,t=T,run=RUN,x0=BX[0]-E0+2,y0=N0-BX[3]+2,st=4.0); wide=dict(z=ZW,x0=WB[0]-E0+20,y0=N0-WB[3]+20,st=40.0)
    return fine,wide
@nb.njit(fastmath=True,inline='always')
def bil(a,c,r):
    i=int(c); j=int(r); f=c-i; e=r-j
    return (a[j,i]*(1-f)+a[j,i+1]*f)*(1-e)+(a[j+1,i]*(1-f)+a[j+1,i+1]*f)*e
@nb.njit(fastmath=True,parallel=True)
def march(S,sx0,sy0,sst,W,wx0,wy0,wst,cx,cy,cz,az,tan_lo,tan_hi,ny,rmin,rmax,fine_step):
    nx=az.shape[0]; R=np.full((ny,nx),np.float32(1e9),np.float32); H=np.zeros((ny,nx),np.float32)
    sh,sw=S.shape; wh,ww=W.shape
    for i in nb.prange(nx):
        dx=math.sin(az[i]); dy=-math.cos(az[i]); r=rmin; top=-9.0; row=0   # row counts up from the bottom
        while r<rmax and row<ny:
            x=cx+dx*r; y=cy+dy*r; c=(x-sx0)/sst; q=(y-sy0)/sst
            inside=c>=0 and q>=0 and c<sw-1.01 and q<sh-1.01
            if inside: h=bil(S,c,q)
            else:
                c=(x-wx0)/wst; q=(y-wy0)/wst
                if c<0 or q<0 or c>=ww-1.01 or q>=wh-1.01: break
                h=bil(W,c,q)
            t=(h-cz-r*r*6.9e-8)/r
            if t>top:
                top=t; k=int((t-tan_lo)/(tan_hi-tan_lo)*ny)
                while row<=k and row<ny: R[ny-1-row,i]=r; H[ny-1-row,i]=h; row+=1
            r+=max(fine_step,r*0.0006) if inside else max(15.0,r*0.002)
    return R,H
def ground(f,x,y):
    c=(x-f['x0'])/f['st']; r=(y-f['y0'])/f['st']; return float(bil(f['z'],c,r))
