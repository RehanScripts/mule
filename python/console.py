"""Investigator console: open cases -> traced pro-rata -> one ranked action queue + trail + evidence card. Writes console.html"""
import random,statistics as st,html
from collections import defaultdict
from sim import make; from trace import trace; from network import cycles
df,bal,kind,rings=make(101); rows=list(df[["t","src","dst","amt"]].itertuples(index=False,name=None)); rg=df.ring.tolist()
def nm(a): return "AC-"+str(10000+int(a[1:])) if a[0] in "PMSE" else "Cash / ATM"
def L(v): return f"₹{v/1e5:.2f} L" if v>=1e5 else f"₹{v/1e3:.1f}k"
for sd in range(400):
    r=random.Random(sd); Q=[]; T={}
    for R in r.sample(rings,20):
        s=next(i for i,g in enumerate(rg) if g==R["ring"]); dl=r.uniform(20*60,4*3600); u=R["t0"]+dl
        H,tr,b=trace(rows,bal,s,u,"prorata"); T[R["ring"]]=(H,tr,u,s)
        last={};rec=defaultdict(float);sent=defaultdict(float);dw=[]
        for i,q in tr:
            t,a,d,_=rows[i]
            if a in last: dw.append(max(60,t-last[a])); sent[a]+=q
            rec[d]+=q; last[d]=t
        pace=st.median(dw) if dw else 3600
        for a,v in H.items():
            if a!="CASH_OUT" and v>100: Q.append(dict(a=a,case=R["ring"],v=v,score=v*(1-min(.98,sent[a]/rec[a]))/pace,pace=pace,known=bool(dw),rec=rec[a],sent=sent[a],last=u-last[a],dl=dl))
    Q.sort(key=lambda x:-x["score"])
    cand=[k for k in T if 7<=len({rows[i][2] for i,_ in T[k][1]})<=9 and len({kind[rows[i][2]] for i,_ in T[k][1]}-{'mule','exit'})<=1]
    pos=[(i,x) for i,x in enumerate(Q[:5]) if x['case'] in cand and x['known']]
    if pos: break
pi,sel=pos[0] if pos else (0,Q[0]); case=sel["case"]; H,tr,u,s=T[case]
print("queue",len(Q),"selected",sel,"nodes",len({rows[i][2] for i,_ in tr}))
hop={rows[s][1]:0}; E=defaultdict(float)
for i,q in tr:
    t,a,d,_=rows[i]; hop.setdefault(d,hop[a]+1); E[a,d]+=q
if "CASH_OUT" in hop: hop["CASH_OUT"]=max(hop.values()) if max(v for k,v in hop.items() if k!="CASH_OUT")<hop["CASH_OUT"] else max(hop.values())+1
cols=defaultdict(list); [cols[h].append(a) for a,h in hop.items()]
W,Ht=560,440; n=max(cols); P={a:(54+h*(W-118)/n,46+(k+.5)*(Ht-60)/len(c)) for h,c in cols.items() for k,a in enumerate(c)}
mx=max(E.values()); g=""
for (a,d),q in E.items():
    x1,y1=P[a];x2,y2=P[d]; back=hop[d]<=hop[a]; c="#D9480F" if back else "#5B7C99"; m=(x1+x2)/2
    path=f"M{x1},{y1} C{m},{y1-(90 if back else 0)} {m},{y2-(90 if back else 0)} {x2},{y2}"
    g+=f'<path d="{path}" fill="none" stroke="{c}" stroke-opacity=".55" stroke-width="{1.5+9*q/mx:.1f}"/>'
for a,(x,y) in P.items():
    v=H.get(a,0); on=a==sel["a"]; col="#12324A" if hop[a]==0 else "#8A8F98" if a=="CASH_OUT" else "#D9480F" if on else "#2F8F83" if v>20000 else "#9DB8C7"
    g+=f'<circle cx="{x}" cy="{y}" r="{19 if on else 14}" fill="{col}" stroke="#fff" stroke-width="3"/><text x="{x}" y="{y+34}" text-anchor="middle" font-size="14" font-weight="600" fill="#12324A" stroke="#fff" stroke-width="4" paint-order="stroke">{"Victim" if hop[a]==0 else nm(a)}</text><text x="{x}" y="{y+50}" text-anchor="middle" font-size="14" fill="#4A5B68" stroke="#fff" stroke-width="4" paint-order="stroke">{L(E[a,[d for (z,d) in E if z==a][0]]) if False else (L(rows[s][3])+" lost" if hop[a]==0 else (L(v)+" out" if a=="CASH_OUT" else L(v)+""))}</text>'
def dur(x): return f"{x/60:.0f} min" if x<5400 else f"{x/3600:.1f} h"
q="".join(f'<tr class="{"on" if x is sel else ""}"><td>{i+1}</td><td><b>{nm(x["a"])}</b><small>Case {100+x["case"]}</small></td><td>{L(x["v"])}</td><td>{dur(x["pace"]) if x["known"] else "Not yet"}</td><td><b>₹{x["score"]*60:,.0f}</b></td></tr>' for i,x in enumerate(Q[:6]))
f=sel["sent"]/sel["rec"]
ev=[f'Received {L(sel["rec"])} of the reported money, {hop[sel["a"]]} hop{"s" if hop[sel["a"]]>1 else ""} from the victim',f'{f*100:.0f}% already sent onward' if f>0.005 else 'Nothing sent onward yet',f'Accounts in this trail pass money on in about {dur(sel["pace"])}',f'Last credit {dur(sel["last"])} ago']
doc=f'''<!doctype html><meta charset=utf-8><style>*{{box-sizing:border-box}}body{{margin:0;font:16px Inter;background:#EEF2F4;color:#12324A;width:1240px;height:640px}}
header{{background:#12324A;color:#fff;padding:14px 24px;display:flex;justify-content:space-between;align-items:center}}header b{{font-size:21px}}main{{display:grid;grid-template-columns:432px 1fr 232px;gap:10px;padding:10px}}section{{background:#fff;border-radius:8px;padding:13px;height:555px}}
h2{{font-size:18px;margin:0 0 10px}}table{{border-collapse:collapse;width:100%}}th{{text-align:left;font-size:13px;color:#4A5B68;padding:6px;font-weight:600}}td{{padding:10px 6px;border-top:1px solid #DCE4E8;font-variant-numeric:tabular-nums}}td b{{white-space:nowrap}}td{{white-space:nowrap}}small{{display:block;color:#4A5B68;font-size:13px}}.on td{{background:#FDEBE1}}li{{margin:0 0 12px;line-height:1.35}}ul{{padding-left:18px}}.big{{font-size:34px;font-weight:700;color:#D9480F}}button{{width:100%;padding:10px;border-radius:6px;border:1px solid #12324A;font:600 15px Inter;background:#fff;color:#12324A;margin-top:8px}}.p{{background:#12324A;color:#fff}}.n{{font-size:13px;color:#4A5B68;line-height:1.4;margin:12px 6px}}</style>
<header><b>UniGraph</b><span>20 open cases · {len(Q)} accounts holding money · synthetic data</span></header><main>
<section><h2>Act on these first</h2><table><tr><th>#</th><th>Account</th><th>Stolen money<br>still here</th><th>Pace</th><th>₹ at risk<br>per minute</th></tr>{q}</table><p class=n>Pace = median time accounts in that trail took to pass money on. "Not yet" means no onward payment has been seen, so 60 min is assumed.</p></section>
<section><h2>Case {100+case}: where the money is, {dur(sel["dl"])} after payment</h2><svg width="100%" viewBox="0 0 {W} {Ht+30}">{g}</svg></section>
<section><h2>{nm(sel["a"])}</h2><div>Suggested hold</div><div class=big>{L(sel["v"])}</div><div style="margin:12px 0 0">₹ at risk per minute</div><div class=big style="font-size:26px">₹{sel["score"]*60:,.0f}</div><ul>{"".join(f"<li>{e}</li>" for e in ev)}</ul><button class=p>Send for approval</button><button>Mark as genuine</button><p class=n>Buttons are not connected yet.</p></section></main>'''
open("console.html","w").write(doc)

import csv,json
json.dump(sd,open("results/sample_seed.json","w"))
with open("results/sample_case_trail.csv","w",newline="") as f:
    w=csv.writer(f); w.writerow(["minutes_after_payment","from","to","payment_rs","stolen_share_rs"])
    for i,qv in tr:
        t,a,d,v=rows[i]; w.writerow([round((t-rows[s][0])/60,1),"Victim" if hop[a]==0 else nm(a),nm(d),round(v,2),round(qv,2)])
with open("results/sample_queue.csv","w",newline="") as f:
    w=csv.writer(f); w.writerow(["rank","account","case","stolen_money_still_here_rs","share_already_forwarded","pace_minutes","pace_known","rs_at_risk_per_minute"])
    for i,x in enumerate(Q): w.writerow([i+1,nm(x["a"]),100+x["case"],round(x["v"],2),round(x["sent"]/x["rec"],4),round(x["pace"]/60,4),x["known"],round(x["score"]*60,2)])
bal_now=trace(rows,bal,s,u,"prorata")[2]
json.dump(dict(case=100+case,lost=rows[s][3],hours=(u-rows[s][0])/3600,held={nm(k):v for k,v in H.items()},balance={nm(k):bal_now[k] for k in H if k!="CASH_OUT"},received={nm(a):sum(q for i,q in tr if rows[i][2]==a) for a in H},kinds={nm(k):kind[k] for k in H},hops={("Victim" if h==0 else nm(k)):h for k,h in hop.items()},pace_min=sel["pace"]/60,selected=nm(sel["a"]),per_min=sel["score"]*60),open("results/sample_case.json","w"),indent=1)
