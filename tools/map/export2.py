"""Runs, zones and scene data for the site."""
import numpy as np, pickle, json, re, sys, os, math, base64, struct
import numba as nb
from scipy.ndimage import gaussian_filter, gaussian_filter1d
import trace as TR
from runs_cfg import *
from geo import BX
N4=np.load('/home/claude/data/now4.npz'); Z=N4['z'].astype('float32'); T=N4['t'].astype('float32')/4; H,W=Z.shape
_w=np.load('/home/claude/data/terrain/dem_wide.npz'); ZW=_w['z'].astype('float32')/10; WB=_w['bounds']; WR=float(_w['res'])
E0,N0=456500.0,4499400.0
F=pickle.load(open('/home/claude/data/shape.pkl','rb')); R=runs()
def samp(a,x,y):
    c=(np.asarray(x)-BX[0])/4-.5; r=(BX[3]-np.asarray(y))/4-.5; c0=np.clip(np.floor(c).astype(int),0,W-2); r0=np.clip(np.floor(r).astype(int),0,H-2); fc=c-c0; fr=r-r0
    return a[r0,c0]*(1-fc)*(1-fr)+a[r0,c0+1]*fc*(1-fr)+a[r0+1,c0]*(1-fc)*fr+a[r0+1,c0+1]*fc*fr
Zs=gaussian_filter(Z,2.0)
@nb.njit(cache=True)
def horizon(Z,T,BX0,BX3,ZW,WB0,WB3,WR,x,y,z0,naz):
    H,W=Z.shape; HW,WW=ZW.shape; g=np.zeros(naz); t=np.zeros(naz)
    for k in range(naz):
        a=2*np.pi*k/naz; sx=np.sin(a); sy=np.cos(a); mg=0.0; mt=0.0; d=6.0
        while d<30000:
            px=x+sx*d; py=y+sy*d; c=(px-BX0)/4-.5; r=(BX3-py)/4-.5
            if 0<=c<W-1 and 0<=r<H-1:
                c0=int(c); r0=int(r); fc=c-c0; fr=r-r0
                z=(Z[r0,c0]*(1-fc)+Z[r0,c0+1]*fc)*(1-fr)+(Z[r0+1,c0]*(1-fc)+Z[r0+1,c0+1]*fc)*fr
                tr=T[int(r+.5),int(c+.5)] if d<500 else 0.0
            else:
                c=(px-WB0)/WR-.5; r=(WB3-py)/WR-.5
                if not(0<=c<WW-1 and 0<=r<HW-1): break
                z=ZW[int(r+.5),int(c+.5)]; tr=0.0
            z-=d*d/(2*6371000*1.15)
            e=(z-z0)/d
            if e>mg: mg=e
            if (z+tr-z0)/d>mt and tr>0: mt=(z+tr-z0)/d
            d+=max(3.0,d*.02)
        g[k]=np.degrees(np.arctan(mg)); t[k]=np.degrees(np.arctan(max(mg,mt)))
    return g,t
slug=lambda s:re.sub(r'[^a-z0-9]+','-',s.lower().replace("'",'')).strip('-')
DIFF={'Easy':0,'Intermediate':1,'Advanced Intermediate':2,'Expert':3,'Extremely Difficult':4}
def loc(p): return np.stack([p[:,0]-E0,N0-p[:,1]],1)
def splitline(v,pts):
    c=loc(v['c']); ks=[int(np.argmin(np.hypot(*(c-np.array(q)).T))) for q in pts]; ks=[0]+ks+[len(c)-1]; return [dict(c=v['c'][a:b+1],w=v['w'][a:b+1]) for a,b in zip(ks,ks[1:])]
ents=[]
for n,r in R.items():
    L=[F[(n,i)] for i in range(len(r['lines'])) if (n,i) in F]; parts=r['parts']; rate={o['name']:DIFF[o['diff']] for o in OFF if o['name'] in parts}; base_=dict(area=r['area'],d=DIFF[r['diff']],mog=r['moguls'],gl=r['glades'],run=n)
    if n in AREAS or n=='Ontario Bowl':
        poly=np.array(AREAS[n],float) if n in AREAS else loc(np.array(r['lines'][1].coords))
        ents.append(dict(base_,name=n,poly=poly,lines=[],loose=True)); continue
    if len(parts)==1: ents.append(dict(base_,name=n,lines=L,loose=n in LOOSE)); continue
    order=sorted(parts,key=lambda p:['(Upper)','(Mid)','(Lower)'].index(re.search(r'\(\w+\)',p)[0]))
    if n=='McHenry': g=[[L[0]]]+[[q] for q in splitline(L[1],[(3740,2690)])]
    elif n=='Lily': g=[[L[0]],[L[1]]]
    elif n=='Little Stick': g=[[q] for q in splitline(L[0],SPLIT[n])]+[[L[1]]]
    else: g=[[q] for q in splitline(L[0],SPLIT[n])]
    assert len(g)==len(order),(n,len(g),order)
    for p,q in zip(order,g): ents.append(dict(base_,name=p,d=rate[p],lines=q,loose=False))
PARTS=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'parts.json')))
print('entries',len(ents))
def compass(gx,gy): return (math.degrees(math.atan2(-gx,-gy))+360)%360     # which way the slope faces
zones=[]; out=[]; areas=[]
for e in ents:
    if e['area'] not in areas: areas.append(e['area'])
    o=dict(i=slug(e['name']),n=e['name'],a=areas.index(e['area']),d=e['d'])
    if e['mog']: o['m']=1
    if e['gl']: o['t']=1
    if e['loose']: o['x']=1
    stations=[]; geo=[]; pitch=[]
    if e.get('poly') is not None:
        P=Polygon(e['poly']); mnx,mny,mxx,mxy=P.bounds; pts=np.array([(x,y) for x in np.arange(mnx+5,mxx,20) for y in np.arange(mny+5,mxy,20) if P.contains(Point(x,y))]); z=samp(Z,E0+pts[:,0],N0-pts[:,1]); q=np.quantile(z,[0,1/3,2/3,1]); 
        axis=[pts[(z>=q[k])&(z<=q[k+1])].mean(0) for k in (2,1,0)]
        for k,ax in zip((2,1,0),axis): stations.append((pts[(z>=q[k])&(z<=q[k+1])][::6],None))
        o['p']=[int(round(v)) for v in np.array(P.simplify(3).exterior.coords)[:-1].ravel()]; o['ax']=[int(round(v)) for v in np.array(axis).ravel()]
        length=np.hypot(*(axis[0]-axis[2]))*1.4; ztop,zbot=float(z.max()),float(z.min())
        sl=samp(Zs,E0+pts[:,0]+8,N0-pts[:,1])-samp(Zs,E0+pts[:,0]-8,N0-pts[:,1]); sm=samp(Zs,E0+pts[:,0],N0-pts[:,1]+8)-samp(Zs,E0+pts[:,0],N0-pts[:,1]-8); pitch=list(np.hypot(sl,sm)/16)
        o['z']=[len(zones),3]
    else:
        length=0; ztop=-1e9; zbot=1e9; o['g']=[]; first=len(zones); cnt=0
        for v in e['lines']:
            c,w=v['c'],v['w']; s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; ln=s[-1]; length+=ln; zc=gaussian_filter1d(samp(Z,*c.T),2,mode='nearest'); ztop=max(ztop,zc.max()); zbot=min(zbot,zc.min())
            nz=PARTS[e['name']][len(o['g'])] if len(PARTS.get(e['name'],[]))>len(o['g']) else 1 if len(e['lines'])>4 else max(1,int(round(ln/150)))      # stretches keep their numbers when a shape is redrawn: saved snow and pages opened earlier go by them
            for k in range(nz):
                idx=np.where((s>=ln*k/nz-1e-6)&(s<=ln*(k+1)/nz+1e-6))[0]; idx=idx if len(idx) else np.array([len(c)//2]); stations.append((loc(c[idx]),(c[idx],w[idx],np.gradient(zc)[idx] if len(zc)>2 else np.zeros(len(idx)))))
            pp=np.abs(zc[8:]-zc[:-8])/np.maximum(1,s[8:]-s[:-8]) if len(zc)>10 else np.abs(np.gradient(zc))/4; pitch+=list(pp)
            keep=[0]; ls=LineString(np.c_[loc(c),w]) ; k3=np.unique(np.r_[np.arange(0,len(c),3),len(c)-1]); g=np.c_[loc(c)[k3],w[k3]]; g=np.round(g*np.array([1,1,2])).astype(int); d=np.diff(g,axis=0,prepend=np.zeros((1,3),int)); o['g'].append([nz]+[int(q) for q in d.ravel()]); cnt+=nz
        o['z']=[first,cnt]
    for pts,ex in stations:
        x=E0+pts[:,0]; y=N0-pts[:,1]; gx=(samp(Zs,x+6,y)-samp(Zs,x-6,y))/12; gy=(samp(Zs,x,y+6)-samp(Zs,x,y-6))/12
        z=samp(Z,x,y); mx,my=np.median(x),np.median(y); k=np.argmin((x-mx)**2+(y-my)**2)
        # sun and shade are judged at three spots per zone, a little apart
        sel=np.unique(np.clip([len(x)//6,len(x)//2,len(x)*5//6],0,len(x)-1)); gs=[];ts=[]
        for q in sel:
            for off in ((0,) if ex is None else (-.5,.5)):
                xx,yy=x[q],y[q]
                if ex is not None: nvv=TR.normals(ex[0])[q] if len(ex[0])>2 else np.array([0,0]); xx+=nvv[0]*off*ex[1][q]; yy+=nvv[1]*off*ex[1][q]
                a,b=horizon(Z,T,BX[0],BX[3],ZW,WB[0],WB[3],WR,xx,yy,float(samp(Z,xx,yy))+1.0,36); gs.append(a); ts.append(b)
        g_=np.mean(gs,0); t_=np.mean(ts,0); 
        sx,sy=float(np.mean(gx)),float(np.mean(gy)); slope=math.degrees(math.atan(math.hypot(sx,sy))); asp=compass(sx,sy)
        st=float(np.quantile(np.hypot(gx,gy),.8)); el=np.radians(t_); svf=float(np.mean(np.cos(el)**2)); eg=np.radians(g_); svg=float(np.mean(np.cos(eg)**2))
        # how open the spot is to the wind: height against the ground within 300 m
        rr=[samp(Zs,mx+300*np.sin(a),my+300*np.cos(a)) for a in np.linspace(0,2*np.pi,16,endpoint=False)]; tpi=float(np.median(z)-np.mean(rr))
        w=float(np.median(ex[1]))*2 if ex is not None else 40.0
        zones.append(dict(r=len(out),x=round(mx-E0),y=round(N0-my),z=round(float(np.median(z))),s=round(slope,1),a=round(asp),st=round(st,2),v=round(svf,2),o=round(tpi),w=round(w),g=[int(round(q)) for q in g_],t=[int(round(q)) for q in t_]))
    o['l']=int(round(length)); o['h']=[int(round(ztop)),int(round(zbot))]; o['k']=int(round(100*float(np.quantile(pitch,.9)))) if len(pitch) else 0
    out.append(o)
print('zones',len(zones),'total run length km',sum(o['l'] for o in out)/1000)
json.dump(dict(areas=areas,runs=out),open('/home/claude/ski-radar/public/data/runs.json','w'),separators=(',',':'))
J=lambda v: json.dumps(v,separators=(',',':'),ensure_ascii=False)
open('/home/claude/ski-radar/lib/data/zones.js','w').write('// Made by tools/map. Slope, facing, skyline and tree shade of every stretch of every run.\nexport default '+J(zones)+';\n')
open('/home/claude/ski-radar/lib/data/runs.js','w').write('// Made by tools/map. The part of the run list the server needs.\nexport default '+J([{k:o[k] for k in ('i','n','d','m','t','x','z') if k in o} for o in out])+';\n')
for f in ('public/data/runs.json','lib/data/zones.js','lib/data/runs.js'): print(f,os.path.getsize('/home/claude/ski-radar/'+f)//1024,'KB')
