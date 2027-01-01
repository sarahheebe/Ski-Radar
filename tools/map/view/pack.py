"""Packs the view into two grey pictures: one fine, one for what changes slowly (see src/sky.js, which reads them)."""
import numpy as np, io, sys, json; from PIL import Image
P='/home/claude/data/view/'; T=np.load(P+'tiles.npz'); cov,N,wood,logr,elev,hz,ao,ct,sun,cz=[T[k] for k in ('cov','N','wood','logr','elev','hz','ao','ct','sun','cz')]
import cv2
def fill(a,ok,rounds=40):   # carry the nearest ground up into the sky, so that smoothing and squeezing do not draw a rim
    a=np.where(ok,a,0).astype('float32'); w=ok.astype('float32')
    for _ in range(rounds):
        if w.all(): break
        k=np.ones((3,3),'float32'); s=cv2.filter2D(a*w,-1,k,borderType=cv2.BORDER_REPLICATE); n=cv2.filter2D(w,-1,k,borderType=cv2.BORDER_REPLICATE); new=(w==0)&(n>0); a[new]=(s/np.maximum(n,1e-6))[new]; w[new]=1
    return a
ok=cov>.35; u8=lambda v:np.clip(np.round(v),0,255).astype('uint8')
E0_,E1_=1850.,3050.; L0,L1=4.6,11.1
fine=[u8(fill(wood,ok)*255),u8((fill(N[...,0],ok)*.5+.5)*255),u8((fill(N[...,1],ok)*.5+.5)*255),u8((fill(logr,ok)-L0)/(L1-L0)*255),u8((fill(elev,ok)-E0_)/(E1_-E0_)*255),u8(cov*255)]
W=json.load(open(P+'windows.json')); ny,nx=cov.shape; import math; from gbuf import A0,A1,LO,HI
win=np.zeros((ny*2,nx*2),'float32'); tl,th=math.tan(math.radians(LO)),math.tan(math.radians(HI)); rng=np.random.default_rng(11)
for a,t in W:
    x=(a-A0)/(A1-A0)*nx*2; y=(1-(t-tl)/(th-tl))*ny*2; cv2.circle(win,(int(x),int(y)),2,float(.45+.55*rng.random()),-1,cv2.LINE_AA)
halo=cv2.GaussianBlur(win,(0,0),26)*18+cv2.GaussianBlur(win,(0,0),9)*3; halo=cv2.resize(halo,(nx//2,ny//2),interpolation=cv2.INTER_AREA); win=cv2.resize(cv2.GaussianBlur(win,(0,0),.9),(nx,ny),interpolation=cv2.INTER_AREA)
fine.append(u8(np.clip(win,0,1)*255)); okh=ct>0; slow=[u8(fill(ao,okh)*255)]+[u8(np.degrees(fill(hz[...,i],okh))/60*255) for i in range(8)]+[u8(np.clip(halo,0,1)*255)]
A=np.vstack(fine); z=np.zeros_like(slow[0]); S=slow+[z]*((-len(slow))%2); B=np.vstack([np.hstack(S[i:i+2]) for i in range(0,len(S),2)])
def enc(a,q):
    b=io.BytesIO(); Image.fromarray(a).convert('L').save(b,'WEBP',quality=q,method=6); return b.getvalue()
if __name__=='__main__':
    import os; q1,q2=[int(v) for v in (sys.argv[1:3] or (72,60))]; O='/home/claude/ski-radar/public/data/'; a,b=enc(A,q1),enc(B,q2); open(O+'view.webp','wb').write(a); open(O+'light.webp','wb').write(b); print('fine',A.shape,len(a)//1024,'KB  slow',B.shape,len(b)//1024,'KB')
