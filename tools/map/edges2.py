import pickle,sys,numpy as np
import edges as E
from score_blind import score
from runs_cfg import *
img=E.load(); T=pickle.load(open('/home/claude/data/trace1.pkl','rb'))
for it in range(3):
    T=E.refine(T,img,reach=14 if it==0 else 11)
    pickle.dump(T,open(f'/home/claude/data/trace_r{it+1}.pkl','wb')); w=np.concatenate([2*v['w'] for k,v in T.items() if k[0] not in LOOSE]); print('pass',it+1,'width pct',np.percentile(w,[5,25,50,75,95]).round())
    score(T,'/home/claude/data/blind_keyA.json','/home/claude/data/blind_readA.json',show=99 if it<2 else 8)

from scipy.ndimage import gaussian_filter1d
for k,v in T.items():     # no bulges into clearings beside the run
    if k[0] in LOOSE or k[0] in FIXED: continue
    m=np.median(v['w']); cap=1.55*m+3; v['w']=gaussian_filter1d(np.minimum(v['w'],cap),1.2,mode='nearest')
pickle.dump(T,open('/home/claude/data/final.pkl','wb')); print('final'); 
for s in 'AB': score(T,f'/home/claude/data/blind_key{s}.json',f'/home/claude/data/blind_read{s}.json',show=11)
