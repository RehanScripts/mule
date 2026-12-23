"""Prepares ledger 101 and the Python model outputs for the web app in ../web/data/. The tracing, ranking, holds and loop search run in the browser."""
import base64,json,random,struct,numpy as np,leidenalg as la,lightgbm as lgb
from sim import make
import detect as D
from network import graph
df,bal,kind,rings=make(101)
order=sorted((a for a in kind if a!="CASH_OUT"),key=lambda a:("PMES".index(a[0]),int(a[1:])))+["CASH_OUT"]; ix={a:i for i,a in enumerate(order)}
pa=(df.amt*100).round().astype("int64"); assert pa.max()<2**32 and len(order)<65536
b64=lambda x:base64.b64encode(x.tobytes()).decode()
open("../web/data/ledger.js","w").write("window.LEDGER="+json.dumps(dict(n=len(df),t=b64(df.t.to_numpy().astype("<u4")),src=b64(df.src.map(ix).to_numpy().astype("<u2")),dst=b64(df.dst.map(ix).to_numpy().astype("<u2")),paise=b64(pa.to_numpy().astype("<u4")),opening=b64(np.array([round(bal[a]*100) for a in order],dtype="<f8"))))+";\n")
# same 20 open cases as console.py (sample seed found there)
rg=df.ring.tolist(); first={}
for i,g in enumerate(rg):
    if g>=0: first.setdefault(g,i)
q=json.load(open("results/sample_seed.json")); r=random.Random(q); desk=[]
for R in r.sample(rings,20): desk.append([R["ring"],r.uniform(20*60,4*3600)])
acc,A,G,y,_,_=D.feats(df,bal,kind); X=np.c_[A,G]; p=D.m2.predict_proba(X)[:,1]; C=D.m2.booster_.predict(X,pred_contrib=True)[:,:-1]
top=np.argsort(-p)[:400]; pos={a:i for i,a in enumerate(acc)}
g,gi=graph(list(df[["t","src","dst","amt"]].itertuples(index=False,name=None))); P=la.find_partition(g,la.ModularityVertexPartition,weights="weight",seed=1)
m=dict(kinds="".join({"person":"p","mule":"m","merchant":"s","employer":"e","supplier":"u","exit":"x"}[kind[a]] for a in order),
 cases=[[R["ring"],first[R["ring"]]] for R in rings],desk=desk,score=[round(float(p[pos[a]]),4) if a in pos else 0 for a in order],
 why={ix[acc[i]]:[[int(f),float(np.format_float_positional(X[i,f],4,fractional=False)),round(float(C[i,f]),2)] for f in np.argsort(-C[i])[:7] if C[i,f]>0] for i in top},
 group=[P.membership[gi[a]] if a in gi else -1 for a in order])
open("../web/data/model.js","w").write("window.MODEL="+json.dumps(m,separators=(",",":"))+";\n")
print(len(df),len(order),pa.max()/100,len(P))
