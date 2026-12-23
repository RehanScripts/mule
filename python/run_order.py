"""Does checking payment order remove false loops? Same ledgers, same amount rule, same 48 h limit; the only difference is whether each
payment must come after the previous one. A loop counts as 'real' only if every payment in it was planted for one mule ring."""
import json
from collections import defaultdict
from sim import make; from network import cycles
def unordered(rows,min_amt=5000,gap=48*3600,maxhop=5,lo=.005,hi=1.1):
    out=defaultdict(list)
    for i,(t,s,d,a) in enumerate(rows):
        if a>=min_amt*.05: out[s].append((t,d,a,i))
    found=set()
    for i,(t0,s,d,a) in enumerate(rows):
        if a<min_amt: continue
        stack=[(d,t0,a,1,(s,d))]
        while stack:
            u,t,v,n,seen=stack.pop()
            if n>=maxhop: continue
            for tt,w,x,j in out.get(u,()):
                if abs(tt-t)>gap or not lo*v<=x<=hi*v: continue
                if w==s: found.add(frozenset(seen))
                elif w not in seen: stack.append((w,tt,x,n+1,seen+(w,)))
    return found
R=[]
for seed in (101,102,103):
    df,bal,kind,rings=make(seed); rows=list(df[["t","src","dst","amt"]].itertuples(index=False,name=None))
    A=set(cycles(rows)); B=unordered(rows); mem=[set(r["members"]) for r in rings]
    ring=lambda S:sum(any(x<=m for m in mem) for x in S)
    R.append(dict(ledger=seed,loops_with_order_check=len(A),loops_without_order_check=len(B),inside_one_ring_with=ring(A),inside_one_ring_without=ring(B),missed_by_order_check=len(A-B))); print(R[-1],flush=True)
json.dump(R,open("results/order_check.json","w"),indent=1)
