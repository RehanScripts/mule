"""Do pro-rata, FIFO and LIFO tracing point to the same first account? Synthetic data."""
import random,statistics as st,json
from collections import defaultdict
from sim import make; from trace import trace
M=("prorata","fifo","lifo"); r=random.Random(5)
def score(rows,bal,s,u,m):
    H,tr,_=trace(rows,bal,s,u,m); last={};rec=defaultdict(float);sent=defaultdict(float);dw=[]
    for i,q in tr:
        t,a,d,_a=rows[i]
        if a in last: dw.append(max(60,t-last[a])); sent[a]+=q
        rec[d]+=q; last[d]=t
    p=st.median(dw) if dw else 3600.
    return {a:v*(1-min(.98,sent[a]/rec[a]))/p for a,v in H.items() if a!="CASH_OUT" and v>100}
case=defaultdict(list); desk=[]; multi=defaultdict(list)
for seed in (101,102,103):
    df,bal,kind,rings=make(seed); rows=list(df[["t","src","dst","amt"]].itertuples(index=False,name=None)); rg=df.ring.tolist(); S=[]
    for R in rings:
        s=next(i for i,g in enumerate(rg) if g==R["ring"])
        for h in (1,3,6,24):
            d={m:score(rows,bal,s,R["t0"]+h*3600,m) for m in M}
            if not all(d.values()): continue
            top=[max(d[m],key=d[m].get) for m in M]; ok=len(set(top))==1; case[h].append(ok)
            if len(set().union(*d.values()))>1: multi[h].append(ok)
        dl=r.uniform(1200,4*3600); S.append({m:score(rows,bal,s,R["t0"]+dl,m) for m in M})
    for _ in range(100):
        cs=r.sample(range(len(S)),20); tops=[]
        for m in M:
            q=sorted(((v,(c,a)) for c in cs for a,v in S[c][m].items()),reverse=True); tops.append([x[1] for x in q[:5]])
        desk.append((len({t[0] for t in tops})==1,len(set(tops[0])&set(tops[1])&set(tops[2]))/5))
for h in case: print(f"{h:2}h same top account: {st.mean(case[h]):.3f} (n={len(case[h])}); cases with >1 account: {st.mean(multi[h]) if multi[h] else 0:.3f} (n={len(multi[h])})")
a=[x for v in case.values() for x in v]; b=[x for v in multi.values() for x in v]
print("all",round(st.mean(a),3),len(a),"| >1 account",round(st.mean(b),3),len(b)); print("desk of 20 cases: same #1",round(st.mean(x[0] for x in desk),3),"top-5 shared",round(st.mean(x[1] for x in desk),3),len(desk))

json.dump(dict(by_hour={h:[st.mean(case[h]),len(case[h])] for h in case},all_cases=[st.mean(a),len(a)],desk_same_top=st.mean(x[0] for x in desk),desk_top5=st.mean(x[1] for x in desk),desks=len(desk)),open("results/agree_results.json","w"),indent=1)
