/* State, formatting, tables and actions shared by every page. Pages are in views.js. */
const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rs = v => '₹' + Math.round(v).toLocaleString('en-IN'), L = v => v >= 1e7 ? `₹${(v / 1e7).toFixed(2)} Cr` : v >= 1e5 ? `₹${(v / 1e5).toFixed(2)} L` : v >= 1e4 ? `₹${(v / 1e3).toFixed(1)}k` : rs(v);
const num = v => v.toLocaleString('en-IN'), pct = (v, d = 0) => (100 * v).toFixed(d) + '%';
const dur = s => s < 5400 ? `${Math.max(0, Math.round(s / 60))} min` : s < 172800 ? `${(s / 3600).toFixed(1)} h` : `${(s / 86400).toFixed(1)} d`;
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), two = n => String(n).padStart(2, '0');
const SAMPLE = [Date.UTC(2026, 11, 24, 9, 0), Date.UTC(2026, 10, 24)]; let [SHIFT, LEDGER0] = SAMPLE; // wall-clock time kept as UTC so every viewer sees the same time
const day = ms => { const d = new Date(ms); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; }, hhmm = ms => { const d = new Date(ms); return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`; };
const stamp = ms => { const d = new Date(ms); return `${two(d.getUTCDate())} ${MON[d.getUTCMonth()]} ${hhmm(ms)}`; }, at = el => SHIFT + el * 60000;
const score = s => s >= .995 ? '0.99+' : s.toFixed(2), txid = i => db.pid?.[i] || 'TX' + String(i).padStart(7, '0');
const risk = a => M.own ? '–' : score(M.score[a]), hot = a => M.own ? !!flags().get(a)?.pass : M.score[a] >= S.cfg.score, key = a => M.own ? 'i' + a : names[a].slice(3), tz = () => M.own ? '' : ' IST';
const ICON = { up: 'M10 13V3M6 7l4-4 4 4M3 13v4h14v-4', grid: 'M3 3h6v6H3zM11 3h6v6h-6zM3 11h6v6H3zM11 11h6v6h-6z', bell: 'M5 14V9a5 5 0 0 1 10 0v5l1.5 1.5h-13zM8.5 17.5h3', list: 'M7 5h10M7 10h10M7 15h10M3 5h.01M3 10h.01M3 15h.01', file: 'M5 2.5h7l3.5 3.5v11.500H5zM12 2.500V6h3.500M7.500 10h5M7.500 13h5', user: 'M10 10a3.200 3.200 0 1 0 0-6.400A3.200 3.200 0 0 0 10 10zM3.500 17a6.500 6.500 0 0 1 13 0', net: 'M5 6.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM15 8.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 17.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6.900 5l6.200 1.200M5.600 6.400l1.800 7.200M13.700 8l-4.300 6', loop: 'M4 8a6.500 6.500 0 0 1 11.500-1.500M16 3v4h-4M16 12a6.500 6.500 0 0 1-11.500 1.500M4 17v-4h4', check: 'M3 10l4.500 4.500L17 5', lock: 'M5 9h10v8H5zM7 9V6.500a3 3 0 0 1 6 0V9', log: 'M4 3h12v14H4zM7 7h6M7 10h6M7 13h3', chart: 'M3 17V3M3 17h14M7 14v-4M11 14V6M15 14V9', sliders: 'M3 6h8M15 6h2M3 14h2M9 14h8M13 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 16a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', db: 'M3.500 5c0-3 13-3 13 0v10c0 3-13 3-13 0zM3.500 5c0 3 13 3 13 0M3.500 10c0 3 13 3 13 0' };
const ic = n => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

const KEY = 'unigraph-workstation-v2', CFG = { method: 'prorata', score: .5, share: 80, mins: 120, credit: 25000, minQ: 100, noPace: 60, loopMin: 5000, loopGap: 48, loopMax: 5 };
const blank = () => ({ set: 'sample', el: 0, role: 'Analyst', cfg: { ...CFG }, extra: [], holds: [], skip: [], alerts: {}, owner: {}, log: [], seq: 1 });
let db, M, S = blank(), C = [], byId = new Map(), Q = [], cache = {}, ui = { t: {}, f: {}, pick: null };
let names = [], ids = {}, inn = [], out = [], own = null, sample = null;

function index() {
  names = own ? own.names : []; ids = {}; inn = []; out = [];
  const base = { p: 10000, s: 30000, e: 40000, u: 50000 }, first = {};
  for (let i = 0; i < M.kinds.length; i++) { const c = M.kinds[i] === 'm' ? 'p' : M.kinds[i]; inn[i] = []; out[i] = []; if (own) { if (i !== db.CASH) ids['i' + i] = i; continue; } if (c === 'x') { names[i] = 'Cash / ATM'; continue; } first[c] ??= i; names[i] = 'AC-' + (base[c] + i - first[c]); ids[names[i].slice(3)] = i; }
  for (let i = 0; i < db.n; i++) { out[db.src[i]].push(i); inn[db.dst[i]].push(i); }
}
const kind = a => M.own ? a === db.CASH ? 'Cash / ATM' : 'Account' : ({ p: 'Personal', m: 'Personal', s: 'Merchant', e: 'Employer', u: 'Supplier', x: 'Cash / ATM' })[M.kinds[a]];
const nice = (a, r) => r && a === r.victim ? 'Victim ' + names[a] : names[a];
const acLink = a => a === db.CASH ? 'Cash / ATM' : `<a href="#account-${key(a)}">${names[a]}</a>`, caLink = c => `<a href="#case-${c}">Case ${c}</a>`;

function desk() {
  let d; if (M.own) d = []; else if (S.set === 'sample') d = M.desk; else { let x = +S.set * 7919; const r = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }, c = M.cases.map(v => v[0]); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } d = c.slice(0, 20).map(v => [v, 1200 + r() * 13200]); }
  return d.map(([ring, delay]) => ({ id: 100 + ring, key: ring, delay })).concat(S.extra.map(e => ({ id: e.id, key: 'x' + e.id, delay: e.delay, i: e.i, own: true })));
}
const events = c => { const ev = []; for (const h of S.holds) if (h.case === c.id && h.decAt != null && (h.status === 'approved' || h.status === 'released')) { ev.push({ id: h.id, acct: h.acct, at: c.delay + h.decAt * 60 }); if (h.status === 'released') ev.push({ id: h.id, acct: h.acct, at: c.delay + h.relAt * 60, release: true }); } return ev; };
const traceAt = (c, until, method = S.cfg.method) => UG.trace(db, c.key, until, method, events(c), S.cfg.noPace * 60);
function calc() {
  C = desk().map(c => {
    if (c.own && !db.win[c.key]) UG.addCase(db, c.key, c.i);
    const r = traceAt(c, c.delay + S.el * 60); let left = 0, held = 0, live = 0;
    for (const [a, v] of r.held) if (a !== db.CASH) { left += v; if (v > S.cfg.minQ) live++; } for (const v of r.secured.values()) held += v;
    for (const t of r.taken) if (!t.release) { const h = S.holds.find(h => h.id === t.id); if (h) h.got = t.got; }
    const act = S.owner[c.id] || S.holds.some(h => h.case === c.id && h.status !== 'rejected');
    return { ...c, r, left, held, live, cash: r.cash, stolen: r.stolen, status: left < 1000 ? held > 1 ? 'Contained' : 'Funds gone' : act ? 'In progress' : 'New', perMin: 0 };
  });
  byId = new Map(C.map(c => [c.id, c])); const skip = new Set(S.skip.map(k => { const [c, a] = k.split(':'); return (byId.get(+c)?.key) + ':' + a; }));
  Q = UG.queue(db, C.map(c => c.r), skip, S.cfg.minQ).map(q => { const c = C[q.order]; c.perMin += q.perMin; return { ...q, case: c.id, sent: (c.r.sent.get(q.acct) || 0) / c.r.recv.get(q.acct), last: c.r.until - c.r.last.get(q.acct) }; });
}
const caseTime = (c, dt) => SHIFT - c.delay * 1000 + dt * 1000, caseOf = a => C.filter(c => c.r.recv.has(a) || c.r.victim === a);
const linked = c => C.filter(o => o !== c && [...c.r.recv.keys()].some(a => a !== db.CASH && o.r.recv.has(a)));
const pend = (c, a) => S.holds.find(h => h.case === c && h.acct === a && h.status === 'pending');

function loopSet(ordered) { const c = S.cfg, k = 'loop' + ordered; return cache[k] ??= UG.loops(db, ordered, c.loopMin, c.loopGap * 3600, c.loopMax); }
function flags() {
  if (cache.flags) return cache.flags; const F = new Map(), c = S.cfg, put = (a, k, v) => { if (!F.has(a)) F.set(a, {}); F.get(a)[k] = v; };
  for (let a = 0; a < db.CASH; a++) { if (!M.own && M.score[a] >= c.score) put(a, 'model', M.score[a]);
    for (const i of inn[a]) { if (db.amt[i] < c.credit) continue; let s = 0; for (const j of out[a]) if (db.t[j] > db.t[i] && db.t[j] <= db.t[i] + c.mins * 60) s += db.amt[j]; if (s >= c.share / 100 * db.amt[i]) { put(a, 'pass', [db.amt[i], Math.min(1, s / db.amt[i])]); break; } } }
  for (const [, p] of loopSet(true)) for (const i of p) { const a = db.src[i], f = F.get(a); put(a, 'loop', (f?.loop || 0) + 1); }
  return cache.flags = F;
}
const RULE = { model: 'High risk score', pass: 'Sends credits on quickly', loop: 'Part of a payment loop' };
const sevOf = f => { const n = (f.model ? 1 : 0) + (f.pass ? 1 : 0) + (f.loop ? 1 : 0); return n > 1 ? 'High' : f.model || f.pass ? 'Medium' : 'Low'; };
function alerts() { return cache.alerts ??= [...flags()].map(([a, f]) => ({ a, f, sev: sevOf(f), n: Object.keys(f).length, s: M.score[a] })).sort((x, y) => 'HML'.indexOf(x.sev[0]) - 'HML'.indexOf(y.sev[0]) || y.n - x.n || y.s - x.s); }
const alertState = a => S.alerts[a] || (caseOf(a).length ? 'In a case' : 'New');
const sevTag = s => `<span class="tag ${{ High: 'crit', Medium: 'warn', Low: 'soft' }[s]}"><i>${s}</i></span>`, stTag = s => `<span class="tag ${{ New: 'warn', 'In progress': '', 'Funds gone': 'crit', Contained: 'ok', Pending: 'warn', Approved: 'ok', Active: 'ok', Rejected: 'crit', Released: 'soft', 'Too late': 'crit', Withdrawn: 'soft', Valid: 'ok', Impossible: 'crit', Open: 'warn', 'Under review': '', Closed: 'soft', 'In a case': '' }[s] ?? ''}" ${['In progress', 'Under review', 'In a case'].includes(s) ? 'style="color:var(--pri)"' : ''}><i>${s}</i></span>`;

const FEAT = { 0: ['Payments received', num], 1: ['Payments sent', num], 2: ['Total received', L], 3: ['Total sent', L], 4: ['Largest credit', L], 5: ['Largest payment out', L], 6: ['Average credit', L], 7: ['Average payment out', L], 8: ['Share of credits sent on', v => pct(Math.min(v, 9.99))], 9: ['Opening balance', L], 10: ['Large credits sent on within 2 h'], 11: ['Large credits sent on within 24 h'], 12: ['Fastest onward payment', v => v < 9e6 ? dur(v) : 'none'], 13: ['Different senders', num], 14: ['Different receivers', num], 15: ['Position in the payment network'], 16: ['Tightly linked group'], 17: ['Speed of the accounts that pay it, 2 h'], 18: ['Speed of the accounts that pay it, 24 h'], 19: ['Onward delay of the accounts that pay it'], 20: ['Speed of the accounts it pays, 2 h'], 21: ['Speed of the accounts it pays, 24 h'], 22: ['Onward delay of the accounts it pays'] };

// Sortable, paged table. cols: [key, label, {r, v, h}] where v gives the sort value and h the cell HTML.
function table(id, cols, rows, o = {}) {
  const t = ui.t[id] ??= { k: o.sort, d: o.dir || -1, p: 0 }, size = o.size || 20, col = cols.find(c => c[0] === t.k);
  let R = rows; if (col) { const v = col[2]?.v || (x => x[t.k]); R = rows.slice().sort((a, b) => { const x = v(a), y = v(b); return (x < y ? -1 : x > y ? 1 : 0) * t.d; }); }
  const pages = Math.max(1, Math.ceil(R.length / size)); t.p = Math.min(t.p, pages - 1); const from = t.p * size, part = R.slice(from, from + size);
  if (!rows.length) return `<p class="empty">${o.empty || 'Nothing to show.'}</p>`;
  return `<div class="scroll" id="sc-${id}"><table><thead><tr>${cols.map(([k, l, x = {}]) => `<th class="${x.r ? 'r' : ''}" ${t.k === k ? `aria-sort="${t.d > 0 ? 'ascending' : 'descending'}"` : ''}>${x.no ? l : `<button data-sort="${id}:${k}" id="s-${id}-${k}">${l}${t.k === k ? t.d > 0 ? ' ↑' : ' ↓' : ''}</button>`}</th>`).join('')}</tr></thead><tbody>${part.map((x, i) => `<tr ${o.row ? o.row(x) : ''}>${cols.map(([k, , y = {}]) => `<td class="${y.r ? 'r' : ''} ${y.w ? '' : 'nw'}">${y.h ? y.h(x, from + i) : esc(x[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${pages > 1 ? `<div class="pg">${num(from + 1)}–${num(from + part.length)} of ${num(R.length)}<button data-page="${id}:-1" ${t.p ? '' : 'disabled'}>Previous</button><button data-page="${id}:1" ${t.p < pages - 1 ? '' : 'disabled'}>Next</button></div>` : ''}`;
}
const bar3 = c => { const w = v => 100 * v / c.stolen; return `<div class="stack3" title="Held ${rs(c.held)}, in accounts ${rs(c.left)}, cashed out ${rs(c.cash)}"><i class="f-held" style="width:${w(c.held)}%"></i><i class="f-in" style="width:${w(c.left)}%"></i><i class="f-out" style="width:${w(c.cash)}%"></i></div>`; };
const KEY3 = '<div class="key"><span style="--c:var(--f-held)">Held</span><span style="--c:var(--f-in)">Still in accounts</span><span style="--c:var(--f-out)">Cashed out</span></div>';

const save = () => { if (!own) try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };
const log = (act, obj, detail = '') => { const l = { t: S.el, role: S.role, act, obj, detail }; l.h = seal(S.log.at(-1)?.h || '', l); S.log.push(l); };
let tt; function toast(html) { const e = $('toast'); e.innerHTML = html; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, 6000); }
function csv(name, head, rows) {
  const q = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }; file(name, '\ufeff' + [head, ...rows].map(r => r.map(q).join(',')).join('\n'), 'text/csv');
}
async function file(name, data, type) {
  try { if (window.claude?.use) { const d = await claude.use('downloads'); if (!d) throw 0; await d.save({ filename: name, data }); }
    else { const u = URL.createObjectURL(new Blob([data], { type })), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); } toast(`Saved ${esc(name)}`); }
  catch { toast('The file was not saved. Use Copy instead, or open the offline version.'); }
}
