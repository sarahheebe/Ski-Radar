"""The 3D scene: terrain, distant ridges, trees, lifts, buildings, water and roads."""
import numpy as np, json, gzip, os, struct, cv2
from geo import *
from scipy.ndimage import gaussian_filter
N4=np.load('/home/claude/data/now4.npz'); Z=N4['z'].astype('float32'); T=N4['t'].astype('float32')/4; RUN=N4['run']; H,W=Z.shape
E0,N0=456500.0,4499400.0; X0,Y0,NX,NY,ST=-1900,-800,1000,850,10       # metres from the resort origin, y pointing south
def grid(a,x,y,inter=cv2.INTER_LINEAR):
    mx=((E0+x-BX[0])/4-.5).astype('float32'); my=((BX[3]-(N0-y))/4-.5).astype('float32'); return cv2.remap(a,*np.meshgrid(mx,my),inter,borderMode=cv2.BORDER_REPLICATE)
x=X0+np.arange(NX)*ST; y=Y0+np.arange(NY)*ST
Zg=grid(gaussian_filter(Z,.9),x,y); h=np.round(Zg*10).astype('int32')
w=np.load('/home/claude/data/terrain/dem_wide.npz'); ZW=w['z'].astype('float32')/10; WB=w['bounds']; NW=256; SW=250.0
xw=-(NW-1)/2*SW+3000+np.arange(NW)*SW; yw=-(NW-1)/2*SW+3500+np.arange(NW)*SW
mx=((E0+xw-WB[0])/40-.5).astype('float32'); my=((WB[3]-(N0-yw))/40-.5).astype('float32'); Zw=cv2.remap(gaussian_filter(ZW,2.0),*np.meshgrid(mx,my),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); hw=np.round(Zw).astype('int32')
def pack(a):   # each height as the change of the change along the row: small numbers, which squeeze well
    d=np.diff(a,axis=1,prepend=0); d[1:,0]=np.diff(a[:,0]); d[:,2:]=np.diff(d[:,1:],axis=1); z=np.where(d>=0,2*d,-2*d-1).astype('uint16'); return (z&255).astype('uint8').tobytes()+(z>>8).astype('uint8').tobytes()
# trees: one 10 m cell holds the height of its tallest tree, in half metres
k=3; t=np.zeros((NY,NX),'float32'); cov=np.zeros((NY,NX),'float32')
for i in range(k):
    for j in range(k):
        g=grid(T,x+(i-1)*3.3,y+(j-1)*3.3,cv2.INTER_NEAREST); r=grid(RUN.astype('float32'),x+(i-1)*3.3,y+(j-1)*3.3,cv2.INTER_NEAREST); g=np.where(r>0,0,g); t=np.maximum(t,g); cov+=(g>2.5)
t=np.where(cov>=2,t,0)
rgb=cv2.imread('/home/claude/data/naip/naip_rgb.jpg'); g=rgb.astype('float32').mean(-1); g=cv2.GaussianBlur(g,(0,0),3); mxn=((E0+x-454600)-.5).astype('float32'); myn=((4500200-(N0-y))-.5).astype('float32'); bri=cv2.remap(g,*np.meshgrid(mxn,myn),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); del rgb,g
aspen=(bri>np.percentile(bri[t>0],62))&(t>0); print('aspen share',aspen[t>0].mean().round(2),'cut at',np.percentile(bri[t>0],62).round())
tb=(np.clip(np.round(t*2),0,120).astype('uint8')|(aspen.astype('uint8')<<7)); print('tree cells',((tb&127)>5).sum())
raw=struct.pack('<4s8i',b'SKR1',X0,Y0,NX,NY,ST,NW,int(SW),0)+struct.pack('<2f',xw[0],yw[0])+pack(h)+pack(hw)+tb.tobytes()
out='/home/claude/ski-radar/public/data/terrain.sr'; open(out,'wb').write(gzip.compress(raw,9,mtime=0)); print('terrain',os.path.getsize(out)//1024,'KB of',len(raw)//1024)
base=json.load(open('/home/claude/data/osm/osm_base.json'))['elements']; L=lambda p: [int(round(p[0]-E0)),int(round(N0-p[1]))]
inside=lambda q: X0+30<q[0]<X0+(NX-1)*ST-30 and Y0+30<q[1]<Y0+(NY-1)*ST-30
near=DV.buffer(900)
B=[];WA=[];RO=[]
for e in base:
    if e['type']!='way' or len(e.get('geometry',[]))<2: continue
    p=xy(e); q=[L(a) for a in p]
    if 'building' in e['tags']:
        P=Polygon(p) if len(p)>3 else None
        if P is None or not P.is_valid or P.area<60 or not near.contains(P.centroid): continue
        lv=e['tags'].get('building:levels'); hgt=float(lv)*3.2 if lv and lv.replace('.','').isdigit() else (17 if P.area>1500 else 11 if P.area>500 else 8); s=P.simplify(1.2); B.append([int(round(hgt))]+[v for a in list(s.exterior.coords)[:-1] for v in L(a)])
    elif e['tags'].get('natural')=='water':
        P=Polygon(p) if len(p)>3 else None
        if P is not None and P.is_valid and P.area>900 and any(inside(a) for a in q): WA.append([v for a in list(P.simplify(4).exterior.coords)[:-1] for v in L(a)])
    elif e['tags'].get('highway') in('motorway','trunk','primary','secondary','tertiary','residential','unclassified'):
        s=LineString(p)
        if s.distance(DV)<500: RO.append([{'motorway':3,'trunk':3,'primary':2,'secondary':2}.get(e['tags']['highway'],1)]+[v for a in s.simplify(3).coords for v in L(a)])
from shapely.ops import polygonize, unary_union
for e in base:
    if e['type']=='relation' and e.get('tags',{}).get('natural')=='water':
        W_=[LineString([__import__('geo').T.transform(a['lon'],a['lat']) for a in m['geometry']]) for m in e.get('members',[]) if m.get('role')=='outer' and m.get('geometry') and len(m['geometry'])>1]
        for P in polygonize(unary_union(W_)):
            if P.area>900 and any(inside(L(a)) for a in P.exterior.coords): WA.append([v for a in list(P.simplify(5).exterior.coords)[:-1] for v in L(a)]); print('lake',e['tags'].get('name'),round(P.area/1e6,2),'km2')
lifts=[]; live={}
for a in json.load(open('/home/claude/research/srs/data/deervalley/terrain/2026-12-29.json'))['GroomingAreas']:
    for l in a.get('Lifts',[]): live[norm(l['Name'])]=(l['Name'],l['LiftType'])
for e in OSM:
    if e['type']!='way' or 'aerialway' not in e['tags'] or len(e['geometry'])<2: continue
    n=e['tags'].get('name'); k=norm(n or ''); k={'eastvillagegondolai':'eastvillagegondola','eastvillagegondolaii':'eastvillagegondolamidstation'}.get(k,k)
    if k not in live: continue
    p=xy(e); s=LineString(p); 
    if elev(*p[0])>elev(*p[-1]): p=p[::-1]
    q=[L(a) for a in LineString(p).simplify(2).coords]; lifts.append(dict(k=k,n={'eastvillagegondola':'East Village Gondola','eastvillagegondolamidstation':'East Village Gondola, upper'}.get(k,live[k][0]),t=1 if 'ondola' in live[k][1] else 0,p=[v for a in q for v in a]))
print('lifts',len(lifts),'missing',set(live)-{l['k'] for l in lifts})
tr=lambda lat,lon: L(__import__('geo').T.transform(lon,lat))
peaks=[['Bald Mountain',*tr(40.6088411,-111.4804703)],['Flagstaff',*tr(40.6055079,-111.4999158)],['Bald Eagle',*tr(40.6235629,-111.4815821)],['Big Dutch Peak',*tr(40.6054689,-111.4610807)],['Hail Peak',*tr(40.6052424,-111.442831)],['Park Peak',2350,4760],['Empire',-1125,3537],['Lady Morgan',-275,2700],['Little Baldy',3680,1160],['Keetley Point',4040,3140],['Pioche Point',4620,1830]]
lodges=[['Snow Park',2960,745],['Silver Lake',2190,2590],['Empire Lodge',320,3290],['East Village',6010,2760],['Jordanelle',5310,950]]
json.dump(dict(lifts=lifts,peaks=peaks,lodges=lodges,buildings=B,water=WA,roads=RO),open('/home/claude/ski-radar/public/data/places.json','w'),separators=(',',':'))
print('buildings',len(B),'water',len(WA),'roads',len(RO),os.path.getsize('/home/claude/ski-radar/public/data/places.json')//1024,'KB')
