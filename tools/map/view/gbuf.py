"""The mountain as seen from above the Jordanelle, taken apart into what light needs to know: which way each spot faces, how far away and how high it is,
how much of it is trees, how much sky it sees, and how high the ridges stand in front of the sun for seven directions of the sun."""
import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from pano import *; import cv2, json, time
CX,CY,UP=7300.0,2000.0,170.0; A0,A1=206.0,304.0; LO,HI=-11.0,9.5; PX=24.0; SS=3
F,Wd=load(); Z4,T4,RUN=F['z'],F['t'],F['run']; ST=4.0; rng=np.random.default_rng(7)
X0,Y0,X1,Y1=-2600,-2600,7400,6900   # the part that gets single trees, 1 m per cell
@nb.njit(fastmath=True,parallel=True)
def base(Z,zx0,zy0,X0,Y0,w,h):
    out=np.empty((h,w),np.float32); H,W=Z.shape
    for j in nb.prange(h):
        for i in range(w):
            c=(X0+i+.5-zx0)/4.; r=(Y0+j+.5-zy0)/4.; c=min(max(c,0.),W-1.01); r=min(max(r,0.),H-1.01); out[j,i]=bil(Z,c,r)
    return out
@nb.njit(fastmath=True)
def plant(S,M,Z,T,RUN,zx0,zy0,X0,Y0,rnd,tint):
    H,W=Z.shape; h,w=S.shape; n=0
    for r in range(1,H-1):
        for c in range(1,W-1):
            t=T[r,c]
            if t<2.2 or RUN[r,c]>0: continue
            k=(r*7919+c*104729)%rnd.shape[0]; a,b,d,e=rnd[k,0],rnd[k,1],rnd[k,2],rnd[k,3]
            if d>(0.8 if t>6 else 0.5): continue
            x=zx0+(c+a-.5)*4.; y=zy0+(r+b-.5)*4.; g=bil(Z,min(max((x-zx0)/4.,0.),W-1.01),min(max((y-zy0)/4.,0.),H-1.01)); ht=min(24.,t*(1.0+.5*e)); R=min(2.6,max(1.0,.17*ht)); n+=1
            i0=int(x-R-X0); i1=int(x+R-X0)+1; j0=int(y-R-Y0); j1=int(y+R-Y0)+1
            for j in range(max(0,j0),min(h-1,j1)+1):
                for i in range(max(0,i0),min(w-1,i1)+1):
                    q=math.hypot(X0+i+.5-x,Y0+j+.5-y)/R
                    if q<1:
                        v=g+ht*(1-q)**.85
                        if v>S[j,i]: S[j,i]=v; M[j,i]=max(1,int(tint[r,c]*(.78+.44*a)))
    return n
@nb.njit(fastmath=True,parallel=True)
def march2(S,X0,Y0,Z,zx0,zy0,W,wx0,wy0,cx,cy,cz,az,tl,th,ny,rmin,rmax):
    nx=az.shape[0]; R=np.full((ny,nx),np.float32(1e9),np.float32); H=np.zeros((ny,nx),np.float32); sh,sw=S.shape; zh,zw=Z.shape; wh,ww=W.shape
    for i in nb.prange(nx):
        dx=math.sin(az[i]); dy=-math.cos(az[i]); r=rmin; top=-9.; row=0
        while r<rmax and row<ny:
            x=cx+dx*r; y=cy+dy*r; c=x-X0-.5; q=y-Y0-.5
            if c>=0 and q>=0 and c<sw-1.01 and q<sh-1.01: h=bil(S,c,q); st=max(.6,r*.00022)
            else:
                c=(x-zx0)/4.; q=(y-zy0)/4.
                if c>=0 and q>=0 and c<zw-1.01 and q<zh-1.01: h=bil(Z,c,q); st=3.
                else:
                    c=(x-wx0)/40.; q=(y-wy0)/40.
                    if c<0 or q<0 or c>=ww-1.01 or q>=wh-1.01: break
                    h=bil(W,c,q); st=max(12.,r*.0015)
            t=(h-cz-r*r*6.9e-8)/r
            if t>top:
                top=t; k=int((t-tl)/(th-tl)*ny)
                while row<=k and row<ny: R[ny-1-row,i]=r; H[ny-1-row,i]=h; row+=1
            r+=st
    return R,H
@nb.njit(fastmath=True,parallel=True)
def horizon(S,X0,Y0,Z,zx0,zy0,W,wx0,wy0,px,py,ph,az,far):
    n=px.shape[0]; m=az.shape[0]; out=np.zeros((n,m),np.float32); sh,sw=S.shape; zh,zw=Z.shape; wh,ww=W.shape
    for i in nb.prange(n):
        for j in range(m):
            dx=math.sin(az[j]); dy=-math.cos(az[j]); r=5.; best=0.
            while r<far:
                x=px[i]+dx*r; y=py[i]+dy*r; c=x-X0-.5; q=y-Y0-.5
                if r<260 and c>=0 and q>=0 and c<sw-1.01 and q<sh-1.01: h=S[int(q),int(c)]
                else:
                    c=(x-zx0)/4.; q=(y-zy0)/4.
                    if c>=0 and q>=0 and c<zw-1.01 and q<zh-1.01: h=bil(Z,c,q)
                    else:
                        c=(x-wx0)/40.; q=(y-wy0)/40.
                        if c<0 or q<0 or c>=ww-1.01 or q>=wh-1.01: break
                        h=bil(W,c,q)
                t=(h-ph[i])/r
                if t>best: best=t
                r+=max(2.5,r*.03)
            out[i,j]=math.atan(best)
    return out
if __name__=='__main__':
    t0=time.time(); w,h=X1-X0,Y1-Y0; S=base(Z4,F['x0'],F['y0'],X0,Y0,w,h); M=np.zeros((h,w),np.uint8)
    # aspens stand bare in winter: bright in the summer air photo, grey and half see-through in the snow
    rgb=cv2.imread('/home/claude/data/naip/naip_rgb.jpg'); g=cv2.GaussianBlur(rgb.astype('float32').mean(-1),(0,0),3); xx=F['x0']+np.arange(Z4.shape[1])*4; yy=F['y0']+np.arange(Z4.shape[0])*4
    mx,my=np.meshgrid((E0+xx-454600-.5).astype('float32'),(4500200-(N0-yy)-.5).astype('float32')); bri=cv2.remap(g,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); tr=T4>2.2; lim=np.percentile(bri[tr],62); tint=np.where(bri>lim,112,205).astype('float32'); del rgb,g
    print('trees',plant(S,M,Z4,T4,RUN,F['x0'],F['y0'],X0,Y0,rng.random((65537,4)).astype('float32'),tint),round(time.time()-t0,1),'s')
    # houses and hotels
    P=json.load(open('/home/claude/ski-radar/public/data/places.json')); nb_=0; HOUSE=[]
    for b in P['buildings'] if isinstance(P['buildings'],list) else []:
        q=np.array(b[1:],dtype='float32').reshape(-1,2); q=np.round(np.stack([q[:,0]-X0,q[:,1]-Y0],1)).astype('int32')
        if (q<2).any() or (q[:,0]>w-3).any() or (q[:,1]>h-3).any(): continue
        m=np.zeros((h,w),np.uint8) if False else None; x0,y0=q.min(0); x1,y1=q.max(0); s=np.zeros((y1-y0+1,x1-x0+1),np.uint8); cv2.fillPoly(s,[q-[x0,y0]],1); R_=S[y0:y1+1,x0:x1+1]; roof=np.median(R_[s>0])+b[0]; nb_+=1; HOUSE.append((roof,x0,y0,s.copy()))
    print('buildings',nb_)
    cz=ground(F,CX,CY)+UP; nx=int(round((A1-A0)*PX))*SS; tl,th=math.tan(math.radians(LO)),math.tan(math.radians(HI)); ny=int(round((HI-LO)*PX))*SS; az=np.radians(A0+(np.arange(nx)+.5)/nx*(A1-A0))
    R,Hh=march2(S,X0,Y0,Z4,F['x0'],F['y0'],Wd['z'],Wd['x0'],Wd['y0'],CX,CY,cz,az,tl,th,ny,90.,62000.); print('march',R.shape,round(time.time()-t0,1),'s')
    S2=S.copy(); M2=np.zeros((h,w),np.uint8)
    for roof,x0,y0,s_ in HOUSE: a=S2[y0:y0+s_.shape[0],x0:x0+s_.shape[1]]; a[s_>0]=roof; M2[y0:y0+s_.shape[0],x0:x0+s_.shape[1]][s_>0]=1
    R2,H2=march2(S2,X0,Y0,Z4,F['x0'],F['y0'],Wd['z'],Wd['x0'],Wd['y0'],CX,CY,cz,az,tl,th,ny,90.,62000.); xx2=CX+np.sin(az)[None]*R2; yy2=CY-np.cos(az)[None]*R2; i2=np.clip((xx2-X0).astype('int64'),0,w-1); j2=np.clip((yy2-Y0).astype('int64'),0,h-1); ins=(R2<2e4)&(xx2>X0)&(xx2<X1)&(yy2>Y0)&(yy2<Y1); win=ins&(M2[j2,i2]>0); jy,jx=np.nonzero(win); print('house points',len(jy))
    pick=np.random.default_rng(5).permutation(len(jy))[:110]; json.dump([[round(float(A0+(jx[i]+.5)/nx*(A1-A0)),3),round(float(tl+(1-(jy[i]+.5)/ny)*(th-tl)),5)] for i in pick],open('/home/claude/data/view/windows.json','w')); del S2,M2,R2,H2
    np.savez('/home/claude/data/view/hit.npz',R=R,H=Hh,cz=cz); np.save('/home/claude/data/view/S.npy',S); np.save('/home/claude/data/view/M.npy',M); print('done',round(time.time()-t0,1))
