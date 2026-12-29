import json,re,collections,numpy as np,math
from shapely.geometry import LineString,Polygon,Point,MultiLineString
from shapely.ops import linemerge,unary_union,substring
from pyproj import Transformer
T=Transformer.from_crs(4326,26912,always_xy=True); TI=Transformer.from_crs(26912,4326,always_xy=True)
_d=np.load('/home/claude/data/terrain/dem4.npz'); DEM=_d['z'].astype('float32')/10; BX=_d['bounds']; RES=4.0
def elev(x,y):
    c=(np.asarray(x)-BX[0])/RES-.5; r=(BX[3]-np.asarray(y))/RES-.5
    c0=np.floor(c).astype(int); r0=np.floor(r).astype(int); fc=c-c0; fr=r-r0
    return DEM[r0,c0]*(1-fc)*(1-fr)+DEM[r0,c0+1]*fc*(1-fr)+DEM[r0+1,c0]*(1-fc)*fr+DEM[r0+1,c0+1]*fc*fr
OSM=json.load(open('/home/claude/data/osm/osm_ski.json'))['elements']
xy=lambda e:[T.transform(p['lon'],p['lat']) for p in e['geometry']]
DV=Polygon(xy(next(e for e in OSM if e['id']==682241434)))
norm=lambda s:re.sub(r'[^a-z0-9]','',s.lower())
WAYS=[]
for e in OSM:
    if e['type']!='way' or e['tags'].get('piste:type') not in('downhill','connection'): continue
    L=LineString(xy(e))
    if L.length<5 or L.intersection(DV.buffer(60)).length<0.5*L.length: continue
    n=e['tags'].get('piste:name') or e['tags'].get('name')
    WAYS.append(dict(id=e['id'],name=n,key=norm(n) if n else '-',L=L,diff=e['tags'].get('piste:difficulty'),tags=e['tags'],type=e['tags']['piste:type']))
BY=collections.defaultdict(list)
for w in WAYS: BY[w['key']].append(w)
OFF=[]
for t in json.load(open('/home/claude/data/feed/feed.json'))['runs']: OFF.append(dict(area=t['area'],name=t['Name'],diff=t['Difficulty'],moguls=t.get('Moguls'),glades=t.get('Glades')))   # made by tools/data/feed.py from the resort's public feed
base=lambda n:re.sub(r'\s*\((Upper|Lower|Mid)\)','',n)
