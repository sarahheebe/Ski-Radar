"""From the traced view to the tiles the page reads (see gbuf.py)."""
from gbuf import *
t0=time.time(); d=np.load('/home/claude/data/view/hit.npz'); R,Hh,cz=d['R'],d['H'],float(d['cz']); S=np.load('/home/claude/data/view/S.npy',mmap_mode='r'); S=np.ascontiguousarray(S); M=np.load('/home/claude/data/view/M.npy'); h,w=S.shape; NY,NX=R.shape
az=np.radians(A0+(np.arange(NX)+.5)/NX*(A1-A0)); sky=R>1e8; A=np.broadcast_to(az[None],R.shape); x=(CX+np.sin(A)*R).astype('float32'); y=(CY-np.cos(A)*R).astype('float32'); x[sky]=0; y[sky]=0
tl_,th_=math.tan(math.radians(LO)),math.tan(math.radians(HI))
g=lambda a,mx,my,i=cv2.INTER_LINEAR:cv2.remap(a,mx.astype('float32'),my.astype('float32'),i,borderMode=cv2.BORDER_REPLICATE)
in1=(x>X0+2)&(y>Y0+2)&(x<X1-3)&(y<Y1-3)&~sky; in4=(x>F['x0']+8)&(y>F['y0']+8)&(x<F['x0']+4*(Z4.shape[1]-3))&(y<F['y0']+4*(Z4.shape[0]-3))&~sky
def remap_big(a,mx,my,i):   # cv2.remap wants sides below 32767: fine here
    return g(a,mx,my,i)
m=np.where(in1,remap_big(M,x-X0-.5,y-Y0-.5,cv2.INTER_NEAREST),0).astype('float32')
# further out than single trees were planted: the canopy as it is
t_far=np.where(in4&~in1,g(T4,(x-F['x0'])/4,(y-F['y0'])/4),0); wood=np.zeros_like(R); wood=np.where(m>0,m/255,np.where(t_far>2.2,.62,0)).astype('float32')
Zs=cv2.GaussianBlur(Z4,(0,0),1.6); gy,gx=np.gradient(Zs,4.); wy,wx=np.gradient(Wd['z'],40.)
px=np.where(in4,g(gx.astype('float32'),(x-F['x0'])/4,(y-F['y0'])/4),g(wx.astype('float32'),(x-Wd['x0'])/40,(y-Wd['y0'])/40)); py=np.where(in4,g(gy.astype('float32'),(x-F['x0'])/4,(y-F['y0'])/4),g(wy.astype('float32'),(x-Wd['x0'])/40,(y-Wd['y0'])/40))
n=np.sqrt(px*px+py*py+1); N=np.stack([-px/n,-py/n,1/n],-1)
gnd=np.where(in4,g(Z4,(x-F['x0'])/4,(y-F['y0'])/4),Hh); up=np.clip((Hh-gnd)/9.,0,1)   # how far up the tree
tree=(m>1)|(t_far>2.2); rnd=np.random.default_rng(3).normal(size=R.shape).astype('float32'); rnd=cv2.GaussianBlur(rnd,(0,0),1.1); rnd/=rnd.std()
# a tree shows the eye its near side: outward from the trunk is toward the camera, more so lower down
V=np.stack([-np.sin(A),np.cos(A),np.zeros_like(A)],-1); side=np.stack([np.cos(A),np.sin(A),np.zeros_like(A)],-1); Nt=.55*V+.35*N+(.45*rnd)[...,None]*side+np.array([0,0,.35])*(.5+up[...,None]); Nt/=np.linalg.norm(Nt,axis=-1,keepdims=True); N=np.where(tree[...,None],Nt,N)
wood=np.where(tree,np.clip(wood*(1.12-.30*up+.07*rnd),.05,1),wood); house=m==1; wood=np.where(house,.24,wood); N=np.where(house[...,None],V*.8+np.array([0,0,.6]),N)
def down(a,k=SS):
    H_,W_=a.shape[:2]; return a.reshape(H_//k,k,W_//k,k,*a.shape[2:]).mean((1,3))
cov=down((~sky).astype('float32')); c1=np.maximum(cov,1e-3)
mean=lambda a:down(np.where(sky[...,None] if a.ndim==3 else sky,0,a))/(c1[...,None] if a.ndim==3 else c1)
NN=mean(N); W_=mean(wood); D_=mean(np.log(np.where(sky,1,R))); E_=mean(Hh)
# the far side of an edge must not bleed in: distance and height go by the nearer surface
def near(a):
    r=np.where(sky,1e9,R).reshape(NY//SS,SS,NX//SS,SS).transpose(0,2,1,3).reshape(NY//SS,NX//SS,-1); q=a.reshape(NY//SS,SS,NX//SS,SS).transpose(0,2,1,3).reshape(NY//SS,NX//SS,-1); return np.take_along_axis(q,r.argmin(-1)[...,None],-1)[...,0]
E_=near(np.where(house,gnd,np.minimum(Hh,gnd+.0))); print('tiles',NN.shape,round(time.time()-t0,1))
# ridges in front of the sun, and how much sky each spot sees: on half the resolution, from four of the traced points each
ny2,nx2=NY//SS//2,NX//SS//2; k=2*SS; pick=[(1,1),(1,4),(4,2),(4,5)]; HZ=np.zeros((ny2,nx2,8),'float32'); CT=np.zeros((ny2,nx2),'float32'); SUN=np.array([90,115,140,165,190,215,240,270]); DIRS=np.radians(np.concatenate([SUN,np.arange(0,360,30)+11.])).astype('float32'); AO=np.zeros((ny2,nx2),'float32')
for a,b in pick:
    s=sky[a::k,b::k]; X,Y,Z_=x[a::k,b::k],y[a::k,b::k],Hh[a::k,b::k]; ok=~s; q=horizon(S,X0,Y0,Z4,F['x0'],F['y0'],Wd['z'],Wd['x0'],Wd['y0'],X[ok].astype('float64'),Y[ok].astype('float64'),(Z_[ok]+1.2).astype('float64'),DIRS.astype('float64'),14000.)
    HZ[ok]+=q[:,:8]; CT[ok]+=1; AO[ok]+=1-np.mean(np.sin(q[:,8:])**2,1)
c=np.maximum(CT,1); HZ/=c[...,None]; AO/=c; print('ridges',round(time.time()-t0,1))
np.savez('/home/claude/data/view/tiles.npz',cov=cov,N=NN,wood=W_,logr=D_,elev=E_,hz=HZ,ao=AO,ct=CT,sun=SUN,cz=cz); print('elev',E_[cov>.5].min(),E_[cov>.5].max(),'hz',np.degrees(HZ.max()),'ao',AO[CT>0].min())
