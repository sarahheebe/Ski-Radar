"""Last look at the shapes, after edges2.py. An edge keeps to the photo where the photo is clear, leans on the mapped line where it is not, and never folds over itself.
Places that were still a building site when the photo was taken (July 2024) are read by hand off the winter satellite pictures. Reads final.pkl, writes shape.pkl."""
import sys, pickle, numpy as np
import trace as TR, runs_cfg as RC
from scipy.ndimage import median_filter,gaussian_filter1d, maximum_filter1d
from scipy.sparse import coo_matrix, diags, bmat
from scipy.sparse.linalg import spsolve
from shapely.geometry import Point, LineString, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
R=RC.runs()
def bend(n):
    i=np.arange(n-2); return coo_matrix((np.r_[np.ones(n-2),-2*np.ones(n-2),np.ones(n-2)],(np.r_[i,i,i],np.r_[i,i+1,i+2])),shape=(n-2,n)).tocsr()
def lean(T,kap=.03,kw=.02,lam=30.,soft=4.,only=None,rounds=4,stray=False):
    out={}
    for k,v in T.items():
        n,i=k
        if n in RC.LOOSE or n in RC.FIXED or 'pl' not in v or (only and n not in only) or len(v['c'])<6: out[k]=v; continue
        g=R[n]['lines'][i]; c=v['c']; w=v['w'].astype('float64'); m=len(c); nv=TR.normals(TR.smooth(c,2.0)); s=np.array([g.project(Point(p)) for p in c]); q=np.array([g.interpolate(a).coords[0] for a in s]); off=((q-c)*nv).sum(1); al=np.abs((q-c)[:,0]*nv[:,1]-(q-c)[:,1]*nv[:,0])
        ok=(s>1)&(s<g.length-1)&(al<12); kp=np.where(ok,kap,0.)*np.clip(1-(np.abs(off)-50)/30,0,1); D=bend(m); B=lam*(D.T@D); pl,pr=v['pl'].copy(),v['pr'].copy()
        if stray:     # the outline has left the mapped line, and the photo does not insist: what it follows there is something else
            good=(pl>.3)&(pr>.3)&(np.abs(off)<.7*w); hbar=float(np.clip(np.median(w[good]) if good.sum()>8 else 12.,8,17)); z=np.abs(off)/np.maximum(w,9.); f=np.clip((z-.65)/.4,0,1)*(1-np.clip((np.minimum(pl,pr)-.25)/.3,0,1))*(ok&(np.abs(off)<75)); f=gaussian_filter1d(maximum_filter1d(f,5),2.0); pl=pl*(1-f)+.002*f; pr=pr*(1-f)+.002*f; kp=np.maximum(kp,np.where(ok,.25*f,0)); w=w*(1-f)+hbar*f
        a0,b0=pl.copy(),pr.copy()
        for _ in range(rounds):    # l = half + mid, r = half - mid
            A=bmat([[diags(a0+b0+kp+1e-6)+2*B,diags(a0-b0)],[diags(a0-b0),diags(a0+b0+kw)+2*B]]).tocsc(); x=spsolve(A,np.r_[(a0-b0)*w+kp*off,(a0+b0)*w+kw*w]); mid,h=x[:m],x[m:]; a0=pl/(1+((h+mid-w)/soft)**2); b0=pr/(1+((h-mid-w)/soft)**2)
        out[k]=dict(v,c=TR.smooth(c+nv*mid[:,None],1.0),w=np.maximum(3.5,h),moved=np.abs(mid))
    return out
def ends(T,far=9.,over=90.):
    """A run that ends away from the mapped end is led back to it."""
    out={}; L=[]
    for k,v in T.items():
        n,i=k
        if n in RC.LOOSE or n in RC.FIXED or len(v['c'])<12: out[k]=v; continue
        g=R[n]['lines'][i]; c=v['c'].copy(); done=[]
        for e in (0,1):
            C=c[::-1] if e else c; a=np.array(g.coords[-1 if e else 0]); d=np.hypot(*(C[0]-a))
            if d<far or d>90: continue
            s=np.r_[0,np.cumsum(np.hypot(*np.diff(C,axis=0).T))]; m=int(np.searchsorted(s,min(over,s[-1]*.45))); t=np.array([g.interpolate(g.length-x if e else x).coords[0] for x in s[:m+1]]); f=np.clip(1-s[:m+1]/s[m],0,1); f=f*f*(3-2*f); C[:m+1]=C[:m+1]*(1-f[:,None])+t*f[:,None]; done.append(round(float(d)))
        if done: L.append((max(done),n,i,done)); q=TR.resample(LineString(c)); s0=np.linspace(0,1,len(c)); s1=np.linspace(0,1,len(q)); v={a:(np.interp(s1,s0,b) if getattr(b,'ndim',0)==1 and len(b)==len(c) else b) for a,b in v.items()}; v['c']=q
        out[k]=v
    L.sort(reverse=True); print('ends led back:',len(L),L[:16]); return out
# x, y (metres from the resort's origin, y pointing south) and half-width, read off the satellite pictures of last winter and this one
HAND={
 ('Prospect',0):[(5672,2790,12),(5695,2784,16),(5720,2778,20),(5770,2763,25),(5820,2745,28),(5870,2729,30),(5920,2714,30),(5970,2702,26),(6015,2697,18)],
 ('Lucky Find',0):[(5692,2815,11),(5712,2827,14),(5735,2838,17),(5765,2846,20),(5820,2850,20),(5880,2848,20),(5940,2843,20),(5990,2834,20),(6032,2824,17)],
 ('Green Monster',0):[(5565,2724,11),(5590,2706,12),(5612,2684,12),(5655,2646,14),(5700,2627,16),(5750,2620,17),(5800,2621,17),(5850,2628,17),(5900,2638,17),(5940,2649,15),(5970,2661,12),(5990,2671,9)],
 ('Evening Star',0):[(5537,2890,15),(5556,2862,14),(5583,2846,13),(5620,2842,12),(5660,2842,13),(5700,2843,15),(5732,2843,15)],
 ('McHenry',1):[(4965,2366,13),(5000,2345,13),(5030,2320,13),(5060,2305,13),(5110,2312,14),(5160,2322,14),(5205,2334,15),(5245,2346,18),(5290,2352,15),(5340,2361,14),(5400,2374,14),(5440,2377,13)],
 ('Pirate King',0):[(5500,1812,20),(5522,1794,18),(5545,1784,16),(5580,1780,15),(5617,1776,14),(5640,1762,13),(5656,1744,13),(5672,1725,13),(5690,1711,13)],
 ('Homeward Bound',0):[(1965,3817,9),(1930,3834,9),(1900,3846,9),(1872,3856,9),(1848,3863,9),(1831,3868,8),(1836,3858,7),(1856,3845,7),(1872,3833,7),(1890,3812,7),(1908,3790,7)],
 # the bowl is the open slope under the ridge, not the edge of the forest beside it; Thunderer keeps to its left
 ('Perseverance Bowl',0):[(2977,3981,37),(2986,3956,36),(2997,3931,28),(3009,3907,18),(3025,3883,14),(3046,3860,14),(3078,3831,17),(3101,3812,17),(3126,3794,13)],
 ('Thunderer',0):[(2897,3957,12),(2925,3940,14),(2959,3918,14),(2989,3890,12),(3013,3864,11),(3034,3840,12),(3055,3820,14),(3083,3799,14),(3118,3779,12)],
 ('Solace',0):[(-1139,3537,15),(-1116,3566,20),(-1085,3600,23),(-1046,3626,25),(-1000,3638,26),(-950,3644,26),(-900,3650,26),(-855,3655,25),(-815,3654,21),(-785,3641,17),(-760,3617,15),(-737,3592,14),(-716,3567,16),(-692,3541,20)],
 ('Lost Boulder',0):[(941,3235,22),(932,3185,22),(922,3130,20),(915,3085,17),(915,3040,15),(914,2990,14),(908,2940,14),(900,2890,14),(893,2845,14),(884,2795,15),(880,2755,15),(872,2722,15),(856,2700,15),(836,2683,15),(818,2670,15)],
 ('Solace',1):[(-256,3384,8),(-236,3374,7),(-217,3362,7),(-207,3354,7),(-199,3348,7)],
 ('Domingo',0):[(-1108,3530,9),(-1060,3523,12),(-1000,3515,14),(-930,3508,14),(-860,3510,14),(-800,3522,14),(-745,3538,14),(-695,3546,12)],
 ('Empire Bowl',0):[(-1082,3474,14),(-1030,3462,26),(-970,3456,29),(-915,3456,22),(-870,3458,14),(-800,3459,10),(-720,3458,9),(-650,3464,10),(-598,3486,10)],
 ('Solid Muldoon',0):[(2921,1206,11),(2921,1165,13),(2919,1126,14),(2919,1073,15),(2921,1014,15),(2929,973,13),(2940,926,11),(2943,873,11),(2940,832,11),(2945,800,11),(2958,762,11)],
 ('Bluebell',1):[(1026,2917,15),(1021,2880,15),(1017,2840,15),(1005,2785,15),(985,2748,13),(955,2718,11),(915,2692,10),(870,2670,10),(838,2661,10)],
 ('Pinafore',0):[(4822,3662,17),(4846,3636,16),(4875,3624,15),(4912,3603,15),(4948,3582,13)],
 ('Tug of War',0):[(5973,2985,15),(5982,2960,14),(5988,2936,13),(5994,2905,13),(6002,2875,14),(6010,2846,14)],
 ('Daly Bowl',0):[(-337,3674,14),(-302,3640,12),(-270,3632,8),(-243,3628,7),(-203,3605,7),(-176,3586,7),(-112,3569,7),(-75,3541,7),(-36,3487,7)],
 ('Black Forest',0):[(3372,3549,13),(3395,3505,13),(3400,3480,12),(3394,3461,10),(3382,3448,8)],
 ('Minnow',0):[(5550,1728,15),(5580,1720,14),(5610,1712,14),(5640,1705,14),(5668,1701,14),(5693,1703,14)],
}
E0,N0=456500.0,4499400.0
def splice(T):
    for k,pts in HAND.items():
        v=dict(T[k]); c,w=v['c'],v['w']; P=np.array([(E0+x,N0-y,h) for x,y,h in pts]); near=lambda p:int(np.argmin(np.hypot(*(c-p[:2]).T))); a,b=near(P[0]),near(P[-1]); assert a<b,(k,a,b)
        s=np.r_[0,np.cumsum(np.hypot(*np.diff(P[:,:2],axis=0).T))]; t=np.linspace(0,s[-1],max(4,int(round(s[-1]/4))+1)); n=len(t); q=np.stack([np.interp(t,s,P[:,j]) for j in range(3)],1); q[:,:2]=TR.smooth(q[:,:2],1.6 if k[0]=='Homeward Bound' else 3.0); q[:,2]=gaussian_filter1d(q[:,2],3.0,mode='nearest')
        whole=k[0] in('Perseverance Bowl','Domingo','Empire Bowl') or k==('Solace',1); last=whole or len(c)-1-b<22; first=whole or a<8; head=slice(0,0) if first else slice(0,a); tail_=slice(0,0) if last else slice(b+1,None)
        C=np.r_[c[head],q[:,:2],c[tail_]]; W=np.r_[w[head],q[:,2],w[tail_]]; lo,hi=(0 if first else a),(0 if first else a)+n
        for j in ([] if first else [lo])+([] if last else [hi]):       # the seams are smoothed over
            u=np.arange(len(C)); f=np.exp(-((u-j)/5.0)**2); C=C*(1-f[:,None])+gaussian_filter1d(C,3.0,axis=0,mode='nearest')*f[:,None]; W=W*(1-f)+gaussian_filter1d(W,3.0,mode='nearest')*f
        T[k]=dict(c=C,w=W,conf=np.zeros(len(C))); print('by hand',k,'steps',a,'to',b,'of',len(c))
    return T
def unfold(T,most=.8,hair=65):
    """Where a bend is tighter than the run is wide, the inner edge would cross itself. A wiggle of the middle is smoothed away. In a true hairpin the middle
    moves out and the run gets narrower there by as much, so its outer edge stays where it is."""
    n=[0,0]
    for k,v in T.items():
        c,w=v['c'].copy(),v['w'].copy(); m=len(c); hit=[0,0]
        if m<9: continue
        for _ in range(160):
            d=np.gradient(c,axis=0); a=np.unwrap(np.arctan2(d[:,1],d[:,0])); st=np.hypot(*d.T)+1e-9; kap=gaussian_filter1d(np.gradient(a)/st,1.0,mode='nearest'); bad=(np.abs(kap)*w>most)&(w>4); bad[:2]=bad[-2:]=False
            if not bad.any(): break
            i=np.arange(m); q=np.degrees(np.abs(a[np.minimum(m-1,i+7)]-a[np.maximum(0,i-7)])); tight=maximum_filter1d((bad&(q>hair)).astype(float),3); soft=maximum_filter1d((bad&(q<=hair)).astype(float),5)
            if tight.any(): hit[1]=1; f=np.clip(gaussian_filter1d(tight,1.0),0,1); f[0]=f[-1]=0; way=np.sign(gaussian_filter1d(kap,2.0,mode='nearest')); step=.35*f*(w>4); c=c-TR.normals(c)*(way*step)[:,None]; w=w-step; p=c.copy(); p[1:-1]=(c[:-2]+2*c[1:-1]+c[2:])/4; c=c+(p-c)*(.12*f)[:,None]
            if soft.any(): hit[0]=1; f=np.clip(gaussian_filter1d(soft,1.0),0,1)*.6*(1-np.clip(gaussian_filter1d(tight,1.5)*2,0,1)); f[0]=f[-1]=0; p=c.copy(); p[1:-1]=(c[:-2]+2*c[1:-1]+c[2:])/4; c=c+(p-c)*f[:,None]
        if sum(hit): n[0]+=hit[0]; n[1]+=hit[1]; T[k]=dict(v,c=c,w=w)
    print('wiggles smoothed in',n[0],'lines, hairpins opened in',n[1]); return T
def even(T,narrow=10.5,wide=1.5):
    """A narrow way through the trees is cut by a machine: about as wide everywhere, in smooth curves. Openings beside it and scraps of shade made it swell and wobble."""
    L=[]
    for k,v in T.items():
        c,w=v['c'],v['w']; m=len(c); md=float(np.median(w))
        if m<60 or md>narrow or k[0] in RC.LOOSE: continue
        u=median_filter(w,size=21,mode='nearest'); u=np.minimum(u,wide*gaussian_filter1d(np.minimum(u,wide*md),45,mode='nearest')); u=gaussian_filter1d(u,10.0,mode='nearest'); tail=np.minimum(np.arange(m),np.arange(m)[::-1]); f=np.clip(tail/10.0,0,1)
        if k in HAND: g=np.array([(E0+x,N0-y) for x,y,_ in HAND[k]]); far=np.min(np.hypot(c[:,None,0]-g[None,:,0],c[:,None,1]-g[None,:,1]),1); f=f*np.clip((far-40)/60,0,1)
        q=gaussian_filter1d(c,2.6,axis=0,mode='nearest'); T[k]=dict(v,c=c+(q-c)*f[:,None],w=w+(u-w)*f); L.append((k[0],round(md,1),round(float(np.abs(u-w).max()),1)))
    print('evened',len(L),L); return T
def area(v):
    c,w=v['c'],v['w']; nv=TR.normals(TR.smooth(c,2.0)); l=c+nv*w[:,None]; r=c-nv*w[:,None]; return unary_union([Polygon([l[i],l[i+1],r[i+1],r[i]]).buffer(0) for i in range(len(c)-1)])
def reach(T,most=70.):
    """A run that is mapped as joining another one is drawn all the way to it."""
    A={k:area(v) for k,v in T.items()}; keys=list(A); tree=STRtree([A[k] for k in keys]); L=[]
    for k,v in list(T.items()):
        n,i=k; g=R[n]['lines'][i]
        for e in (0,1):
            v=T[k]; a=np.array(g.coords[-1 if e else 0]); c=v['c']; p=c[-1 if e else 0]; w0=float(v['w'][-1 if e else 0]); hit=[keys[j] for j in tree.query(Point(a).buffer(4)) if keys[j]!=k and A[keys[j]].distance(Point(a))<4]
            if not hit: continue
            gap=min(A[h].distance(Point(p)) for h in hit); d=float(np.hypot(*(a-p)))
            if gap<=3 or d>most or d<4 or (k in HAND and e and np.hypot(*(np.array([E0+HAND[k][-1][0],N0-HAND[k][-1][1]])-p))<12): continue
            m=max(2,int(round(d/4))); f=np.linspace(0,1,m+1)[1:]; q=p+(a-p)*f[:,None]; w=np.full(m,max(5.,min(w0,14.))); C=np.r_[c,q] if e else np.r_[q[::-1],c]; W=np.r_[v['w'],w] if e else np.r_[w[::-1],v['w']]; j=len(c) if e else m; u=np.arange(len(C)); s_=np.exp(-((u-j)/4.0)**2); C=C*(1-s_[:,None])+gaussian_filter1d(C,2.0,axis=0,mode='nearest')*s_[:,None]; W=W*(1-s_)+gaussian_filter1d(W,2.0,mode='nearest')*s_
            T[k]=dict(c=C,w=W,conf=np.zeros(len(C))); L.append((round(gap),n,'end' if e else 'start',hit[0][0]))
    L.sort(reverse=True); print('drawn on to the run they join:',len(L),L); return T
if __name__=='__main__':
    from steady import steady, load, wavy
    from edges import refine
    from score_blind import score
    img=load(); F=pickle.load(open('/home/claude/data/final.pkl','rb'))
    a,b=F[('Solace',0)],F.pop(('Solace',1)); j=E0-775,N0-3642; near=lambda c:int(np.argmin(np.hypot(*(c-j).T))); p,q=near(a['c']),near(b['c']); na,nb=len(a['c']),len(b['c']); F[('Solace',0)]={k:np.r_[a[k][:p],b[k][q:]] for k in a if k in b and getattr(a[k],'ndim',0) and len(a[k])==na and len(b[k])==nb}   # traced as two lines, skied as one
    at=lambda k,x,y:int(np.argmin(np.hypot(*(F[k]['c']-(E0+x,N0-y)).T))); part=lambda v,a=None,b=None:(lambda n:{q:z[a:b] for q,z in v.items() if getattr(z,'ndim',0) and len(z)==n})(len(v['c']))
    line=lambda n,i:(lambda g:dict(c=g[:,:2],w=g[:,2],conf=np.zeros(len(g))))(np.array([(E0+x,N0-y,h) for x,y,h in HAND[n,i]],float))
    F[('Boulder Bumps',0)]=part(F[('Lost Boulder',0)],at(('Lost Boulder',0),918,3165)); F[('Rosebud',0)]=part(F[('Rosebud',0)],None,at(('Rosebud',0),2912,1075)); F.pop(('Magnolia',1)); F[('Gilt Edge',0)]=part(F[('Gilt Edge',0)],at(('Gilt Edge',0),2350,2933)); F[('Solace',1)]=line('Solace',1)   # how the runs meet on the resort's own map
    S,_=steady(F,img,3.0); P=ends(lean(S,.06,stray=True)); Q=refine(P,img,reach=11)
    for k,v in Q.items():      # no bulges into clearings beside the run
        if k[0] not in RC.LOOSE and k[0] not in RC.FIXED: v['w']=gaussian_filter1d(np.minimum(v['w'],1.55*np.median(v['w'])+3),1.2,mode='nearest')
    G,_=steady(Q,img,10.0); G=reach(unfold(even(splice(G)))); pickle.dump(G,open('/home/claude/data/shape.pkl','wb')); print('waviness',np.percentile(list(wavy(G).values()),[25,50,75,95]).round(2))
    for s in 'WABC': score(G,f'/home/claude/data/blind_key{s}.json',f'/home/claude/data/blind_read{s}.json',show=99)
