"""Blind check: photo strips with a hidden sideways offset. I read the run's edges off the ruler, then compare with the traced ones."""
import numpy as np, pickle, json, cv2, sys
from PIL import Image, ImageDraw, ImageFont
Image.MAX_IMAGE_PIXELS=None
sys.path.insert(0,'/home/claude/lab')
import trace as TR
from runs_cfg import *
NB=(454600.0,4491200.0,464600.0,4500200.0)
rgb=np.array(Image.open('/home/claude/data/naip/naip_rgb.jpg'))
SEED=int(sys.argv[1]); TRF=sys.argv[2]; TAG=sys.argv[3]
T1=pickle.load(open(TRF,'rb'))
rng=np.random.default_rng(SEED)
# every 4 m station on every cleared run, away from the ends, one draw per run at most
st=[]
keys=[k for k in T1 if k[0] not in LOOSE and k[0] not in FIXED]
for k in keys:
    n=len(T1[k]['c'])
    if n<40: continue
    st.append((k,int(rng.integers(12,n-12))))
rng.shuffle(st); st=st[:int(sys.argv[4]) if len(sys.argv)>4 else 72]
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',13)
S=3.0; HW=70; HH=38; key=[]
for sh in range(len(st)//12):
    sheet=Image.new('RGB',(4*430+3*8,3*270+16),(255,255,255))
    for j in range(12):
        (k,i)=st[sh*12+j]; v=T1[tuple(k) if not isinstance(k,tuple) else k]; c=v['c']; nv=TR.normals(TR.smooth(c,2.5))[i]; p=c[i]; jit=float(rng.uniform(-22,22)); t=np.array([nv[1],-nv[0]])
        W,H=int(HW*2*S),int(HH*2*S)
        u=(np.arange(W)+.5)/S-HW+jit; w=HH-(np.arange(H)+.5)/S
        U,V=np.meshgrid(u,w); X=p[0]+nv[0]*U+t[0]*V; Y=p[1]+nv[1]*U+t[1]*V
        chip=cv2.remap(rgb,((X-NB[0])-.5).astype('float32'),((NB[3]-Y)-.5).astype('float32'),cv2.INTER_CUBIC)
        im=Image.fromarray(chip); d=ImageDraw.Draw(im)
        for m in range(-60,61,10):
            x=(m+HW)*S; d.line([(x,H/2-(9 if m%50 else 14)),(x,H/2+(9 if m%50 else 14))],fill=(255,255,0),width=1); d.text((x-9,H/2+12),str(m),fill=(255,255,0),font=F,stroke_width=2,stroke_fill=(0,0,0))
        d.line([(0,H/2),(W,H/2)],fill=(255,255,0),width=1); d.text((4,2),f'{sh*12+j+1}',fill=(255,255,255),font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',22),stroke_width=3,stroke_fill=(0,0,0))
        sheet.paste(im,((j%4)*438,(j//4)*278))
        L=v['w'][i]; key.append(dict(n=sh*12+j+1,run=k[0],k=list(k),p=[float(z) for z in p],nv=[float(z) for z in nv],jit=jit,left=round(float(-L-jit),1),right=round(float(L-jit),1)))
    sheet.save(f'/home/claude/shots/blind{TAG}{sh+1}.jpg',quality=92)
json.dump(key,open(f'/home/claude/data/blind_key{TAG}.json','w'))
print('made',len(key))
