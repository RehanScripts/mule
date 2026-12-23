"""Synthetic bank ledger: ordinary customers, legitimate look-alikes, planted mule rings.
All data is artificial. Mule accounts also carry ordinary activity and their own savings."""
import random, math
import pandas as pd
DAY=86400
def make(seed, n_people=12000, n_merch=700, n_emp=40, n_rings=60, days=30):
    r=random.Random(seed); tx=[]; kind={}
    P=[f"P{i}" for i in range(n_people)]; M=[f"M{i}" for i in range(n_merch)]
    E=[f"E{i}" for i in range(n_emp)]; S=[f"S{i}" for i in range(60)]
    for a in P: kind[a]="person"
    for a in M: kind[a]="merchant"
    for a in E: kind[a]="employer"
    for a in S: kind[a]="supplier"
    bal={a:round(math.exp(r.gauss(9.6,1.1)),2) for a in P}
    bal.update({a:round(math.exp(r.gauss(11,1)),2) for a in M+S}); bal.update({a:5e7 for a in E})
    friends={a:r.sample(P,4) for a in P}
    def day_t(d): return d*DAY+int(min(max(r.gauss(14.5,4),0.1),23.8)*3600)
    def add(t,s,d,amt,ring=-1): tx.append([int(t),s,d,round(float(amt),2),ring])
    for i,p in enumerate(P):
        sal=math.exp(r.gauss(10.2,.5))
        if r.random()<.7: add(1*DAY+9*3600+i%7200,E[i%n_emp],p,sal)
        for d in range(days):
            if r.random()<.35: add(day_t(d),p,r.choice(M),math.exp(r.gauss(5.8,1)))
            if r.random()<.10: add(day_t(d),p,r.choice(friends[p]),math.exp(r.gauss(6.8,1)))
    # look-alikes: merchants sweep takings daily; agents/treasurers collect then forward; shared-bill circles
    for m in M:
        s=r.sample(S,2)
        for d in range(days): add(d*DAY+86000,m,r.choice(s),-r.uniform(.75,.97))      # share of balance
    for k in range(150):                                                     # committee / rent collectors
        c=r.choice(P); d=r.randrange(2,days-1); amt=math.exp(r.gauss(8.6,.5)); t=day_t(d); n=r.randint(5,14)
        for g in r.sample(P,n): add(t+r.randrange(0,6*3600),g,c,amt)
        add(t+r.randrange(6*3600,12*3600),c,r.choice(P+S),amt*n*r.uniform(.93,1))
    for k in range(150):                                                     # genuine circular payments
        g=r.sample(P,r.randint(3,5)); amt=math.exp(r.gauss(8.3,.6)); t=day_t(r.randrange(2,days-3))
        for a,b in zip(g,g[1:]+g[:1]): add(t,a,b,amt*r.uniform(.9,1.05)); t+=r.randrange(3600,30*3600)
    rings=[]; pool=r.sample(P,n_rings*16); used=set()
    for k in range(n_rings):
        mem=pool[k*16:(k+1)*16]; vic=mem[0]; ms=mem[1:]
        amt=math.exp(r.gauss(12.2,.6)); bal[vic]+=amt*1.1
        fast=r.random()<.7; lo,hi=(4*60,70*60) if fast else (2*3600,20*3600)
        layers=[[ms[0]],ms[1:1+r.randint(2,3)],ms[4:4+r.randint(3,5)],ms[9:9+r.randint(2,4)]][:r.randint(3,4)]
        t0=day_t(r.randrange(8,days-4)); cid=len(tx); add(t0,vic,layers[0][0],amt,k)
        got={layers[0][0]:[(t0,amt)]}; members=set()
        for L,layer in enumerate(layers):
            nxt=layers[L+1] if L+1<len(layers) else None
            for a in layer:
                if a not in got: continue
                members.add(a); kind[a]="mule"; bal[a]=min(bal[a],r.uniform(500,40000))
                tot=sum(x for _,x in got[a]); tt=max(x for x,_ in got[a]); keep=r.uniform(.02,.12)
                if nxt is None or r.random()<.12:                             # exit
                    parts=r.randint(1,4)
                    for _ in range(parts):
                        tt+=r.randint(lo,hi); add(tt,a,"CASH_OUT",tot*(1-keep)/parts,k)
                else:
                    tg=r.sample(nxt,min(len(nxt),r.randint(1,3))); w=[r.uniform(.5,1.5) for _ in tg]
                    for b,x in zip(tg,w):
                        tt+=r.randint(lo,hi); v=tot*(1-keep)*x/sum(w); add(tt,a,b,v,k); got.setdefault(b,[]).append((tt,v))
                    if L>=1 and r.random()<.25:                               # loop back to an earlier layer
                        tt+=r.randint(lo,hi); add(tt,a,layers[0][0],tot*keep*.5,k)
        rings.append(dict(ring=k,victim=vic,members=members,amount=amt,t0=t0,fast=fast))
    kind["CASH_OUT"]="exit"; bal["CASH_OUT"]=0
    tx.sort(key=lambda x:x[0]); out=[]; b=dict(bal)
    for t,s,d,a,k in tx:                                                     # settle in time order, no overdrafts
        if a<0: a=round(b[s]*-a,2)
        if a>b[s]:
            if k<0: continue
            a=round(b[s]*.98,2)
        if a<1: continue
        b[s]-=a; b[d]+=a; out.append((t,s,d,a,k))
    df=pd.DataFrame(out,columns=["t","src","dst","amt","ring"])
    return df,bal,kind,rings
