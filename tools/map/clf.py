import numpy as np, cv2, json, sys, time
from geo import *
from feats import NB,R2,W,H
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import roc_auc_score
def rast(lines,width):
    m=np.zeros((H,W),'uint8')
    for L in lines:
        p=np.array([[(x-NB[0])/R2-.5,(NB[3]-y)/R2-.5] for x,y in L.coords]); cv2.polylines(m,[np.round(p*16).astype('int32')],False,1,max(1,int(round(width/R2))),cv2.LINE_8,4)
    return m
if __name__=='__main__':
    base=json.load(open('/home/claude/data/osm/osm_base.json'))['elements']
    roads=[LineString(xy(e)) for e in base if e['type']=='way' and 'highway' in e['tags'] and len(e.get('geometry',[]))>1]
    print('roads',len(roads))
    allp=[]
    for e in OSM:
        if e['type']=='way' and (e['tags'].get('piste:type') or 'aerialway' in e['tags']) and len(e['geometry'])>1: allp.append(LineString(xy(e)))
    from runs_cfg import runs
    bad={'hellcat','nemesis','ophelia','papajoe','deepenuf','catchall'}
    # leave out tree runs: they are not cleared
    good=[w['L'] for w in WAYS if w['key'] not in bad and w['tags'].get('piste:grooming')!='backcountry' and 'tree' not in w['key'] and 'glade' not in w['key'] and 'chute' not in w['key'] and 'bowl' not in w['key']]
    R=runs(); good+=[L for n in ['Hellcat','Nemesis','Papa Joe','Ophelia','Deep Enuf','Catch All'] for L in R[n]['lines']]
    pos=rast(good,8)>0
    near=rast(allp+roads+[w['L'] for w in WAYS],90)>0
    dv=np.zeros((H,W),'uint8'); p=np.array([[(x-NB[0])/R2,(NB[3]-y)/R2] for x,y in DV.buffer(150).exterior.coords]).astype('int32'); cv2.fillPoly(dv,[p],1)
    neg=(~near)&(dv>0)
    print('pos',pos.sum(),'neg',neg.sum())
    A=np.load('/home/claude/data/feats.npy',mmap_mode='r'); names=json.load(open('/home/claude/data/feats.json'))
    rng=np.random.default_rng(1)
    pi=np.flatnonzero(pos); ni=np.flatnonzero(neg); n=220000
    pi=rng.choice(pi,min(n,len(pi)),False); ni=rng.choice(ni,min(n,len(ni)),False)
    idx=np.concatenate([pi,ni]); y=np.r_[np.ones(len(pi)),np.zeros(len(ni))]
    B=np.array(A).reshape(len(names),-1)
    X=B[:,idx].T.astype('float32')
    r,c=np.divmod(idx,W); block=(r//150)*100+(c//150); fold=np.array([hash((int(v)*7919)%10007)%4 for v in block])
    oof=np.zeros(len(y))
    for k in range(4):
        m=HistGradientBoostingClassifier(max_iter=250,learning_rate=.08,max_leaf_nodes=31,l2_regularization=1.0).fit(X[fold!=k],y[fold!=k]); oof[fold==k]=m.predict_proba(X[fold==k])[:,1]
    print('AUC held-out blocks',roc_auc_score(y,oof),'acc',((oof>.5)==y).mean())
    m=HistGradientBoostingClassifier(max_iter=250,learning_rate=.08,max_leaf_nodes=31,l2_regularization=1.0).fit(X,y)
    out=np.zeros(H*W,'float32'); st=400000
    for i in range(0,H*W,st): out[i:i+st]=m.predict_proba(B[:,i:i+st].T.astype('float32'))[:,1]
    P=out.reshape(H,W); np.save('/home/claude/data/prob.npy',P.astype('float16')); cv2.imwrite('/home/claude/shots/prob.jpg',cv2.resize((P*255).astype('uint8'),(1700,1530),interpolation=cv2.INTER_AREA))
