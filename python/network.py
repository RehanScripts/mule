"""Circular flows (time-ordered), communities (Leiden) and risk spread (personalised PageRank)."""
import igraph as ig,leidenalg as la,time,json,sys
from collections import defaultdict
from bisect import bisect_right
def cycles(rows,min_amt=5000,gap=48*3600,maxhop=5,lo=.005,hi=1.1):
    out=defaultdict(list)
    for i,(t,s,d,a) in enumerate(rows):
        if a>=min_amt*.05: out[s].append((t,d,a,i))
    found={}
    for i,(t0,s,d,a) in enumerate(rows):
        if a<min_amt: continue
        stack=[(d,t0,a,(i,),(s,d))]
        while stack:
            u,t,v,path,seen=stack.pop(); L=out.get(u)
            if not L or len(path)>=maxhop: continue
            for tt,w,x,j in L[bisect_right(L,(t,"",0,0)):]:
                if tt>t+gap: break
                if not lo*v<=x<=hi*v: continue
                if w==s: found.setdefault(frozenset(seen),path+(j,))
                elif w not in seen: stack.append((w,tt,x,path+(j,),seen+(w,)))
    return found
def graph(rows,min_amt=5000,skip=("CASH_OUT",)):
    e=defaultdict(float)
    for t,s,d,a in rows:
        if a>=min_amt and s not in skip and d not in skip and s[0]=="P" and d[0]=="P": e[s,d]+=a
    V=sorted({x for k in e for x in k}); ix={v:i for i,v in enumerate(V)}
    g=ig.Graph(n=len(V),edges=[(ix[s],ix[d]) for s,d in e],directed=True); g.vs["name"]=V; g.es["weight"]=list(e.values()); return g,ix
if __name__=="__main__":
    from sim import make
    tot=defaultdict(float); per=[]
    for seed in (101,102,103):
        df,bal,kind,rings=make(seed); rows=list(df[["t","src","dst","amt"]].itertuples(index=False,name=None)); rg=df.ring.tolist()
        t=time.time(); C=cycles(rows); tc=time.time()-t
        planted=set()                                            # rings that truly contain a loop
        byr=defaultdict(list)
        for r,g in zip(rows,rg):
            if g>=0: byr[g].append(r)
        for k,L in byr.items():
            if cycles(L,min_amt=5000,gap=30*86400,lo=0,hi=9): planted.add(k)
        hitr={next(iter({rg[j] for j in p})) for p in C.values() if len({rg[j] for j in p})==1 and rg[p[0]]>=0}
        ben=sum(1 for p in C.values() if all(rg[j]<0 for j in p))
        g,ix=graph(rows); P=la.find_partition(g,la.ModularityVertexPartition,weights="weight",seed=1); mem=P.membership
        co=[]
        for R in rings:
            m=[mem[ix[a]] for a in R["members"] if a in ix]
            if m: co.append(max(m.count(x) for x in set(m))/len(m))
        seeds={next(d for (t_,s,d,a),k in zip(rows,rg) if k==R["ring"]) for R in rings}
        w=[0]*g.vcount()
        for a in seeds: w[ix[a]]=1
        pr=g.personalized_pagerank(reset=w,weights="weight",directed=True); rest=[(pr[i],v) for v,i in ix.items() if v not in seeds]; rest.sort(reverse=True)
        mul={a for R in rings for a in R["members"]}-seeds; top=[v for _,v in rest[:200]]
        o=dict(tx=len(rows),cyc=len(C),cyc_ring=len(hitr&planted),planted=len(planted),benign=ben,cyc_s=tc,comm=len(P),coh=sum(co)/len(co),p200=sum(v in mul for v in top)/200,base=len(mul)/len(rest))
        print(seed,{k:round(v,3) for k,v in o.items()})
        per.append(dict(ledger=seed,**o))
        for k,v in o.items(): tot[k]+=v/3
    json.dump(tot,open("results/network_results.json","w"),indent=1)
    json.dump(per,open("results/network_by_ledger.json","w"),indent=1)
