"""Follow one disputed payment forward through the ledger, in time order, conserving money."""
from collections import defaultdict
def trace(rows, bal0, start, until, method="lifo", eps=1.0):
    """rows: time-sorted (t,src,dst,amt). start: index of disputed payment. Returns {acct: disputed money still held}, trail edges."""
    bal=dict(bal0); lots=defaultdict(list); trail=[]      # lots: [amount, tainted] in arrival order
    for i,(t,s,d,a) in enumerate(rows):
        if t>until: break
        if i==start: q=a
        elif i>start and s in lots: q=spend(lots[s],a,method)
        else: q=0.0
        if d in lots: lots[d].append([a,q])
        elif q>eps: lots[d]=[[bal[d],0.0],[a,q]]
        bal[s]-=a; bal[d]+=a
        if q>eps: trail.append((i,q))
    return {k:sum(x[1] for x in v) for k,v in lots.items() if sum(x[1] for x in v)>eps}, trail, bal
def spend(l,a,method):
    if method=="prorata":
        T=sum(x[0] for x in l); f=min(1,a/T) if T else 0; q=0
        for x in l: q+=x[1]*f; x[0]*=1-f; x[1]*=1-f
        return q
    q=0
    while a>1e-6 and l:
        x=l[-1] if method=="lifo" else l[0]; u=min(a,x[0]); f=u/x[0] if x[0] else 1
        q+=x[1]*f; x[1]*=1-f; x[0]-=u; a-=u
        if x[0]<=1e-6: l.pop(-1 if method=="lifo" else 0)
    return q
