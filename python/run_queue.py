"""Busy-desk experiment: many complaints open at once, one analyst, each hold takes a few minutes, money keeps moving.
Which account should be actioned next? Policies fixed before running. Synthetic rings; follows ring money only."""
import random,statistics as st,json,sys
from collections import defaultdict
from sim import make
def cases(seeds):
    C=[]
    for s in seeds:
        df,_,_,rings=make(s); by=defaultdict(list)
        for t,a,b,v,k in df[df.ring>=0].itertuples(index=False,name=None): by[k].append((t,a,b,v))
        for R in rings:
            f=sorted(by[R["ring"]]); t0=f[0][0]; C.append([(t-t0,(s,R["ring"],a),(s,R["ring"],b),v) for t,a,b,v in f])
    return C
def shift(cs,delays,policy,act,horizon=8*3600):
    """delays: time since payment when each complaint lands; all are open at clock 0."""
    ev=sorted((t-d,a,b,v,i) for i,(c,d) in enumerate(zip(cs,delays)) for t,a,b,v in c)
    planned=defaultdict(float); held=defaultdict(float); recv=defaultdict(float); sent=defaultdict(float); last={}; hop={}; case={}; dw=defaultdict(list)
    frozen=set(); p=0; secured=0
    def run(T):
        nonlocal p
        while p<len(ev) and ev[p][0]<=T:
            t,a,b,v,i=ev[p]; p+=1
            plan_in[b]+=v                                     # what b would have got by now with no holds
            if a in victims: hop[a]=0; q=v
            else:
                if a in frozen or plan_in[a]<=0: continue
                q=min(held[a],v*recv[a]/plan_in[a])           # scale down if upstream was held
                if q<=1: continue
                held[a]-=q; sent[a]+=q; dw[i].append(max(60,t-last.get(a,t)))
            if q<=1: continue
            held[b]+=q; recv[b]+=q; last[b]=t; hop[b]=min(hop.get(b,99),hop[a]+1); case[b]=i
    plan_in=defaultdict(float); victims={c[0][1] for c in cs}
    run(0); ex=lambda a:a[2]=="CASH_OUT"
    start=sum(v for a,v in held.items() if not ex(a)); T=0
    while T<horizon:
        L=[a for a,v in held.items() if v>100 and a not in frozen and not ex(a) and a in recv]
        if not L: T+=act; run(T); continue
        def drain(a):                                     # observable only: speed of this trail so far, share already forwarded
            d=dw[case[a]]; pace=st.median(d) if d else 3600.
            return (1-min(.98,sent[a]/recv[a]))/pace
        key=dict(complaint=lambda a:(-case[a],-hop[a]),received=lambda a:recv[a],recoverable=lambda a:held[a],
                 urgency=lambda a:held[a]*drain(a),random=lambda a:rnd.random())[policy]
        a=max(L,key=key); T+=act; run(T); frozen.add(a)    # money may leave while the hold is being placed
    run(horizon); assert abs(sum(held.values())-sum(c[0][3] for c in cs))<len(ev)+1,'money not conserved'
    assert sum(held[a] for a in frozen)<=start+1
    return sum(held[a] for a in frozen),start,sum(c[0][3] for c in cs)
C=cases([201,202,203,204]); out={}; raw=[]; gap={}
for act in (5,10,20):
  for ncase in (5,20):
    r=random.Random(7); rnd=random.Random(1); D=defaultdict(list); 
    for _ in range(300):
        cs=r.sample(C,ncase); de=[r.uniform(20*60,4*3600) for _ in cs]
        for pol in ("random","complaint","received","recoverable","urgency"):
            s,start,tot=shift(cs,de,pol,act*60); D[pol].append(s/start); raw.append([act,ncase,_+1,pol,round(start,2),round(s,2),round(s/start,4)])
    u=D["urgency"]
    for pol,v in D.items():
        diff=[a-b for a,b in zip(u,v)]; se=st.stdev(diff)/len(diff)**.5
        print(f"{act:2}min {ncase:2} cases {pol:12} secured {st.mean(v):.3f}  urgency minus this {st.mean(diff):+.3f} ±{1.96*se:.3f}")
        out[f"{act}_{ncase}_{pol}"]=st.mean(v); gap[f"{act}_{ncase}_{pol}"]=[st.mean(diff),1.96*se]
json.dump(out,open("results/queue_results.json","w"),indent=1)

json.dump(gap,open("results/queue_gaps.json","w"),indent=1)
import csv
with open("results/queue_shifts.csv","w",newline="") as f:
    w=csv.writer(f); w.writerow("minutes_per_hold open_cases shift method ring_money_at_start_rs secured_rs share_secured".split()); w.writerows(raw)
