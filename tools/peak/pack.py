"""The peak of the loading picture, second half: packs the heights into a short string (a wavelet transform, rounded, one printable character a number) and writes src/peak.js."""
import numpy as np, gzip, os
from scipy.ndimage import map_coordinates, gaussian_filter
import sculpt
W,H=320,192; DX=(-1.34,1.34); DY=(-.46,1.148)   # square cells of 1/119.4
LV=5
def resample(h):
    hh,hw=h.shape; x=DX[0]+(np.arange(W)+.5)/W*(DX[1]-DX[0]); y=DY[0]+(np.arange(H)+.5)/H*(DY[1]-DY[0]); U=(x-sculpt.X0)/(sculpt.X1-sculpt.X0)*(hw-1); V=(y-sculpt.Y0)/(sculpt.Y1-sculpt.Y0)*(hh-1)
    g=gaussian_filter(h,.55); return map_coordinates(g,np.meshgrid(V,U,indexing='ij'),order=3,mode='nearest')
def fwd(a):   # 5/3 lifting along the last axis
    n=a.shape[-1]; s=a[...,0::2].copy(); d=a[...,1::2].copy(); sr=np.concatenate([s[...,1:],s[...,-1:]],-1); d-=(s+sr)/2; dl=np.concatenate([d[...,:1],d[...,:-1]],-1); s+=(dl+d)/4; return s,d
def inv(s,d):
    dl=np.concatenate([d[...,:1],d[...,:-1]],-1); s=s-(dl+d)/4; sr=np.concatenate([s[...,1:],s[...,-1:]],-1); d=d+(s+sr)/2; o=np.empty(s.shape[:-1]+(2*s.shape[-1],)); o[...,0::2]=s; o[...,1::2]=d; return o
def encode(h,q):
    a=h.copy(); w,hh=W,H; B=[]
    for l in range(LV):
        c=a[:hh,:w]; s,d=fwd(c); c=np.concatenate([s,d],-1); s,d=fwd(c.T); a[:hh,:w]=np.concatenate([s,d],-1).T; w//=2; hh//=2
    Q=np.zeros((H,W)); w,hh=W,H
    for l in range(LV):
        st=q*(1 if l==0 else .8 if l==1 else .5 if l==2 else .3); Q[:hh,:w]=st; w//=2; hh//=2
    Q[:hh,:w]=.002
    z=a/Q; k=np.sign(z)*np.floor(np.abs(z)+.5-.17*(np.abs(z)<1)) ; return k.astype(int),Q,(hh,w)
def decode(k,Q):
    a=k*Q; w,hh=W>>LV,H>>LV
    for l in range(LV-1,-1,-1):
        w*=2; hh*=2; c=a[:hh,:w].T; c=inv(c[:,:hh//2],c[:,hh//2:]).T; a[:hh,:w]=inv(c[:,:w//2],c[:,w//2:])
    return a
r=resample(sculpt.peak())
# the edges sink into the mist
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
x=(np.arange(W)+.5)/W; y=(np.arange(H)+.5)/H; f=np.minimum(ss(0,.07,x),ss(1,.93,x))[None,:]*np.minimum(ss(0,.03,y),ss(1,.86,y))[:,None]; r=np.maximum(r,0)*f
def chars(k):
    o=[]; 
    def add(a):
        for v in a.ravel():
            v=int(v)
            if abs(v)<=44: c=79+v; o.append(chr(124 if c==92 else 33 if c==39 else c))
            else:
                q=v+4000; hi,lo=35+q//90,35+q%90; o.append('~'+''.join(chr(125 if c==92 else 33 if c==39 else c) for c in (hi,lo)))
    w,h=W>>LV,H>>LV; add(k[:h,:w])
    for l in range(LV): add(k[:h,w:2*w]); add(k[h:2*h,:w]); add(k[h:2*h,w:2*w]); w*=2; h*=2
    return ''.join(o)
k,Q,_=encode(r,.0036); e=decode(k,Q)-r; s=chars(k); print(len(s),'gz',len(gzip.compress(s.encode(),9)),'rms',e.std(),'max',abs(k).max(), r.max())
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/peak.js'),'w').write("// The mountain of the loading picture: a height field of 320 x 192, sculpted by simulated uplift, rivers, and avalanches (tools/peak), as a rounded wavelet transform with one\n// character a number. Cells are 0.008375 wide, the summit is 1.03 high, and y grows toward the viewer.\nexport const COLS = 320, ROWS = 192, CELL = 0.008375, LEFT = -1.34, BACK = -0.46;\nconst DATA = '"+s+"';\n"+r"""
/** The heights, row by row from the back. */
export function heights() {
  const a = new Float32Array(COLS * ROWS), step = (l) => 0.0036 * (l === 0 ? 1 : l === 1 ? 0.8 : l === 2 ? 0.5 : 0.3); let p = 0; const code = () => { const c = DATA.charCodeAt(p++); return c === 125 ? 92 : c === 33 ? 39 : c; };
  const put = (x0, y0, w, h, q) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { let c = DATA.charCodeAt(p++); a[y * COLS + x] = q * (c === 126 ? (code() - 35) * 90 + code() - 35 - 4000 : (c === 124 ? 92 : c === 33 ? 39 : c) - 79); } };
  let w = COLS >> 5, h = ROWS >> 5; put(0, 0, w, h, 0.002); const t = new Float32Array(COLS);
  const back = (at, by, n) => { const m = n >> 1; for (let i = 0; i < m; i++) t[2 * i] = a[at + i * by] - (a[at + (m + Math.max(0, i - 1)) * by] + a[at + (m + i) * by]) / 4; for (let i = 0; i < m; i++) t[2 * i + 1] = a[at + (m + i) * by] + (t[2 * i] + t[2 * Math.min(m - 1, i + 1)]) / 2; for (let i = 0; i < n; i++) a[at + i * by] = t[i]; };
  for (let l = 4; l >= 0; l--) { const q = step(l); put(w, 0, w, h, q); put(0, h, w, h, q); put(w, h, w, h, q); w *= 2; h *= 2; for (let x = 0; x < w; x++) back(x, COLS, h); for (let y = 0; y < h; y++) back(y * COLS, 1, w); }
  return a;
}
""")
