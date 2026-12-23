import json,statistics as st,time,csv
from sim import make; from trace import trace
HRS=[1,3,6,12,24,48]; res={}; raw=[]
for seed in (101,102,103):
    df,bal,kind,rings=make(seed); rows=list(df[["t","src","dst","amt"]].itertuples(index=False,name=None)); rg=df.ring.tolist()
    print(seed,len(df),"tx",sum(k=="mule" for k in kind.values()),"mules")
    for R in rings:
        s=next(i for i,(x,g) in enumerate(zip(rows,rg)) if g==R["ring"])
        for h in HRS:
            u=R["t0"]+h*3600
            truth={}                                       # ring money really still in each mule: ring in - ring out
            for i in range(s,len(rows)):
                t,a,b,v=rows[i]
                if t>u: break
                if rg[i]==R["ring"]:
                    truth[b]=truth.get(b,0)+v
                    if a in truth: truth[a]-=v
            truth={k:v for k,v in truth.items() if v>1 and k!="CASH_OUT"}; T=sum(truth.values())
            for m in ("lifo","fifo","prorata"):
                t1=time.time(); held,trail,b=trace(rows,bal,s,u,m); dt=time.time()-t1
                H={k:v for k,v in held.items() if k!="CASH_OUT"}
                touched={rows[i][2] for i,_ in trail}-{"CASH_OUT"}
                full=sum(b[k] for k in touched); rcv={}
                for i,_ in trail:
                    if rows[i][2]!='CASH_OUT': rcv[rows[i][2]]=rcv.get(rows[i][2],0)+rows[i][3]
                cap={k:min(v,b[k]) for k,v in rcv.items()}; capover=sum(cap.values())-sum(min(v,truth.get(k,0)) for k,v in cap.items()); hit=sum(min(v,truth.get(k,0)) for k,v in H.items())
                mul=R["members"]; inn=[k for k in touched if k not in mul]
                raw.append([seed,R['ring'],round(R['amount'],2),h,m,round(T,2),round(sum(H.values()),2),round(hit,2),round(sum(H.values())-hit,2),round(capover,2),round(full-min(full,T),2),len(inn),round(dt*1000,1)])
                res.setdefault((m,h),[]).append(dict(left=T/R["amount"],rec=hit/T if T>1 else None,held=sum(H.values()),capover=capover,hit=hit,full=full,T=T,
                    inn=len(inn),muleF=len(touched&mul),muleN=len({k for k in truth}|set()),dt=dt))
print("method h | still in system | ring money covered | wrongly held Rs: targeted vs whole-account | innocent accts touched")
out={}
for (m,h),L in sorted(res.items(),key=lambda x:(x[0][0],x[0][1])):
    T=sum(x["T"] for x in L); hit=sum(x["hit"] for x in L); over=sum(x["held"]-x["hit"] for x in L); fo=sum(x["full"]-min(x["full"],x["T"]) for x in L)
    o=dict(left=st.mean(x["left"] for x in L),cover=hit/T,over=over/len(L),fullover=fo/len(L),capover=sum(x['capover'] for x in L)/len(L),inn=st.mean(x["inn"] for x in L),ms=1000*st.mean(x["dt"] for x in L),n=len(L))
    out[f"{m}_{h}"]=o; print(f"{m:8}{h:3} | {o['left']:.2f} | {o['cover']:.3f} | {o['over']:10.0f} vs {o['capover']:9.0f} (amount-received) / {o['fullover']:9.0f} (whole) | {o['inn']:.1f} | {o['ms']:.0f}ms n={o['n']}")
json.dump(out,open("results/trace_results.json","w"),indent=1)
with open("results/trace_cases.csv","w",newline="") as f:
    w=csv.writer(f); w.writerow("ledger ring stolen_rs hours method ring_money_left_rs hold_rs hold_correct_rs wrongly_held_prorata_or_method_rs wrongly_held_amount_received_rs wrongly_held_whole_account_rs innocent_accounts_touched trace_ms".split()); w.writerows(raw)
