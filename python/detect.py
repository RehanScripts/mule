"""Mule scoring without any complaint: threshold rules vs LightGBM on account features vs + graph/time features.
Train on worlds 1-4, test on unseen worlds 101-103. Synthetic data only."""
import numpy as np,pandas as pd,igraph as ig,leidenalg,lightgbm as lgb,json,math
from collections import defaultdict
from sklearn.metrics import average_precision_score as AP
from sim import make
def feats(df,bal,kind):
    df=df[df.dst!="CASH_OUT"].copy() if False else df
    acc=sorted(set(df.src)|set(df.dst)-{"CASH_OUT"}); acc=[a for a in acc if a!="CASH_OUT"]; ix={a:i for i,a in enumerate(acc)}
    I=defaultdict(list);O=defaultdict(list)
    for t,s,d,a,_ in df.itertuples(index=False,name=None): O[s].append((t,d,a)); I[d].append((t,s,a))
    X=[]
    for a in acc:
        i,o=I[a],O[a]; ia=[x[2] for x in i]; oa=[x[2] for x in o]; si,so=sum(ia),sum(oa)
        base=[len(i),len(o),si,so,max(ia,default=0),max(oa,default=0),np.mean(ia) if ia else 0,np.mean(oa) if oa else 0,so/(si+1),bal[a]]
        # graph/time: biggest share of a credit forwarded within 2h / 24h, dwell, fan
        f2=f24=0; dwell=1e7; big=0; j=0
        for t,s,v in sorted(i,key=lambda x:-x[2])[:5]:
            w2=sum(x[2] for x in o if t<x[0]<=t+7200); w24=sum(x[2] for x in o if t<x[0]<=t+86400)
            f2=max(f2,min(w2/v,1.5)*math.log1p(v)); f24=max(f24,min(w24/v,1.5)*math.log1p(v))
            nx=[x[0]-t for x in o if x[0]>t and x[2]>.2*v]
            if nx: dwell=min(dwell,min(nx))
        X.append(base+[f2,f24,dwell,len({x[1] for x in i}),len({x[1] for x in o})])
    X=np.array(X,float)
    e=df[(df.dst!="CASH_OUT")].groupby(["src","dst"]).amt.sum().reset_index()
    g=ig.Graph(n=len(acc),edges=[(ix[s],ix[d]) for s,d in zip(e.src,e.dst)],directed=True); w=e.amt.tolist()
    pr=np.array(g.pagerank(weights=w)); core=np.array(g.coreness())
    nb=X[:,[10,11,12]]; nin=np.zeros((len(acc),3)); nout=nin.copy(); sw=np.zeros(len(acc)); tw=sw.copy()
    for s,d,v in zip(e.src,e.dst,w):
        s,d=ix[s],ix[d]; nin[d]+=v*nb[s]; sw[d]+=v; nout[s]+=v*nb[d]; tw[s]+=v
    G=np.c_[X[:,10:],pr,core,nin/(sw[:,None]+1),nout/(tw[:,None]+1)]
    y=np.array([kind[a]=="mule" for a in acc]).astype(int)
    rule=((X[:,4]>50000)&(X[:,8]>.8)).astype(float)*X[:,4]
    fast=((X[:,4]>50000)).astype(float)*X[:,11]
    return acc,X[:,:10],G,y,rule,fast
def pk(y,s,k): return y[np.argsort(-s)[:k]].sum()/k
tr=[feats(*make(s)[:3]) for s in (1,2,3,4)]
P=dict(n_estimators=250,learning_rate=.05,num_leaves=31,min_child_samples=30,verbose=-1,n_jobs=2,random_state=0)
Y=np.concatenate([t[3] for t in tr])
m1=lgb.LGBMClassifier(**P).fit(np.concatenate([t[1] for t in tr]),Y)
m2=lgb.LGBMClassifier(**P).fit(np.concatenate([np.c_[t[1],t[2]] for t in tr]),Y)
R=[]; TOP=[]
for s in (101,102,103):
    df,bal,kind,rg=make(s); acc,A,G,y,rule,fast=feats(df,bal,kind)
    S=dict(rule=rule,rule_fast=fast,account=m1.predict_proba(A)[:,1],graph=m2.predict_proba(np.c_[A,G])[:,1])
    n=int(y.sum())
    from collections import Counter
    TOP.append(dict(ledger=s,mules=n,**{'top200_'+a:c for a,c in Counter(kind[acc[i]] for i in np.argsort(-S['graph'])[:200]).items()},first_non_mule_rank=int(next(j+1 for j,i in enumerate(np.argsort(-S['graph'])) if y[i]==0))))
    for k,v in S.items():
        o=np.argsort(-v)[:200]; R.append(dict(seed=s,model=k,ap=AP(y,v),p100=pk(y,v,100),p200=pk(y,v,200),r200=y[o].sum()/n,mules=n,accts=len(y)))
R=pd.DataFrame(R); print(R.round(3).to_string()); M=R.groupby("model")[["ap","p100","p200","r200"]].mean(); print(M.round(3)); M.to_json("results/detect_results.json")

R.to_csv("results/detect_by_ledger.csv",index=False); print(TOP); json.dump(TOP,open("results/detect_top200.json","w"),indent=1)
