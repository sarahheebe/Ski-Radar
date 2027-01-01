import json,numpy as np,pickle,sys
import trace as TR
from shapely.geometry import LineString,Point
def readings(): return json.load(open('/home/claude/data/blind_read.json'))
def score(tr,keyfile,readfile,show=7):
    key={k['n']:k for k in json.load(open(keyfile))}; R=json.load(open(readfile)); E=[];C=[];Eh=[]
    for n,(l,r,h) in R.items():
        if tuple(key[int(n)]['k']) not in tr: continue   # a line that has become part of another
        k=key[int(n)]; v=tr[tuple(k['k'])]; p=np.array(k['p']); nv=np.array(k['nv']); jit=k['jit']
        c=v['c']; N=TR.normals(TR.smooth(c,2.0)); L=LineString(c+N*(-v['w'][:,None])); Rr=LineString(c+N*(v['w'][:,None])); ray=lambda a,b: LineString([p+nv*a,p+nv*b])
        def hit(edge):
            g=edge.intersection(ray(-90,90)); 
            if g.is_empty: return None
            q=[g] if g.geom_type=='Point' else list(g.geoms); q=[(np.array(z.coords[0])-p)@nv for z in q]; return q
        a=hit(L); b=hit(Rr)
        if a is None or b is None: continue
        ref=0; a=max([z for z in a if z<ref+2] or a); b=min([z for z in b if z>ref-2] or b); a-=jit; b-=jit; e=[]
        if l is not None: e.append(a-l)
        if r is not None: e.append(b-r)
        (Eh if h else E).extend(e)
        if l is not None and r is not None and not h: C.append((a+b)/2-(l+r)/2)
        if max(abs(x) for x in e)>show: print(n,k['run'],'traced',(round(a),round(b)),'read',(l,r),'HARD' if h else '')
    E=np.array(E);C=np.array(C);Eh=np.array(Eh)
    print(f"clear edges: {len(E)} | typical {np.median(abs(E)):.1f} m, average {abs(E).mean():.1f}, 90% within {np.percentile(abs(E),90):.1f} m | middle ({len(C)}): typical {np.median(abs(C)):.1f}, average {abs(C).mean():.1f}, 90% within {np.percentile(abs(C),90):.1f}, worst {abs(C).max():.1f} | hard {np.median(abs(Eh)):.1f} ({len(Eh)})")
