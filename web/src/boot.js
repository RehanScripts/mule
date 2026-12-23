/* Navigation, events and start-up. */
{
const NAV = [['Monitor', [['overview', 'Overview', 'grid'], ['alerts', 'Alerts', 'bell', () => alerts().filter(x => x.sev === 'High' && alertState(x.a) === 'New').length], ['queue', 'Priority queue', 'list', () => Q.length]]], ['Investigate', [['cases', 'Cases', 'file', () => C.length], ['accounts', 'Accounts', 'user'], ['networks', 'Networks', 'net'], ['loops', 'Circular flows', 'loop']]], ['Control', [['approvals', 'Hold approvals', 'check', () => S.holds.filter(h => h.status === 'pending').length], ['holds', 'Hold register', 'lock'], ['audit', 'Audit log', 'log']]], ['Configure', [['validation', 'Validation', 'chart'], ['rules', 'Detection rules', 'sliders'], ['import', 'Import data', 'up'], ['data', 'Data and methods', 'db']]]];
let shown = '', timer = 0;
const hash = () => { const [v, ...x] = (location.hash.slice(1) || 'overview').split('-'); return v === 'group' ? ['networks', ...x] : V[v] ? [v, ...x] : ['overview']; };

function render(keepTop = true) {
  const [v, ...x] = hash(), f = document.activeElement, id = f?.id, pos = f?.selectionStart, sc = {}; document.querySelectorAll('#view .scroll[id]').forEach(e => sc[e.id] = e.scrollLeft);
  calc(); ui.w = $('view').clientWidth || 900; $('view').innerHTML = V[v](...x);
  for (const k in sc) if ($(k)) $(k).scrollLeft = sc[k];
  if (id && $(id) && $('view').contains($(id))) { $(id).focus({ preventScroll: true }); try { if (pos != null) $(id).setSelectionRange(pos, pos); } catch { } }
  if (!keepTop) $('main').scrollTop = 0;
  const cur = { case: 'cases', account: 'accounts' }[v] || v;
  $('nav').innerHTML = NAV.map(([h, L]) => `<h3>${h}</h3>${L.map(([k, l, i, n]) => `<a href="#${k}" ${k === cur ? 'aria-current="page"' : ''} title="${l}">${ic(i)}<span>${l}</span>${n ? `<b>${num(n())}</b>` : ''}</a>`).join('')}`).join('');
  $('clock').textContent = stamp(at(S.el)) + tz(); $('role').value = S.role; $('p10').disabled = $('p60').disabled = $('play').disabled = S.el >= 2880;
}
const setData = (o, state) => { own = o; db = o ? o.db : sample; M = db.M; [SHIFT, LEDGER0] = o ? [o.t1, o.t0] : SAMPLE; index(); cache = {}; ui = { t: {}, f: {}, pick: null }; S = state; play(false); };
function loadFile(text, name) {
  ui.imp = null; let o; try { o = readLedger(text, name); } catch (e) { ui.imp = e.message; render(); return; }
  if (!own) save(); setData(o, blank()); S.set = 'own'; log('File imported', o.file, `${num(o.read)} payments, ${num(o.bad.length)} rows skipped`);
  o.reported.forEach(i => openCase(i, 0, true)); render(); toast(`Read ${num(o.read)} payments.`);
}
function openCase(i, h, quiet) { const id = 201 + S.extra.length; S.extra.push({ id, i, delay: M.own ? (SHIFT - LEDGER0) / 1000 - db.t[i] : h * 3600 - S.el * 60 }); log('Case opened', 'Case ' + id, `${rs(db.amt[i])}, payment ${txid(i)}`); if (!quiet) S.owner[id] = S.role; return id; }
function sampleFile() {
  const rows = new Set(), rep = new Set(), bal = Float64Array.from(sample.open), out = [], z = sample, two = n => String(n).padStart(2, '0'); for (const ring of [15, 30, 58, 45]) { const d = z.M.desk.find(x => x[0] === ring), w = z.win[ring], r = UG.trace(z, ring, d[1] + 21600), A = new Set([...r.hop.keys()].filter(a => a !== z.CASH)); rep.add(w.s); for (let i = 0; i < z.n; i++) if (z.t[i] <= z.t[w.s] + d[1] + 21600 && z.t[i] > z.t[w.s] - 6 * 86400 && (A.has(z.src[i]) || A.has(z.dst[i]))) rows.add(i); }
  const nm = i => { const n = z.names[i]; return i === z.CASH ? 'CASH_OUT' : n; };
  for (let i = 0; i < z.n; i++) { const a = z.src[i], b = z.dst[i]; if (rows.has(i)) { const t = new Date(SAMPLE[1] + z.t[i] * 1000); out.push([`${t.getUTCFullYear()}-${two(t.getUTCMonth() + 1)}-${two(t.getUTCDate())} ${two(t.getUTCHours())}:${two(t.getUTCMinutes())}:${two(t.getUTCSeconds())}`, nm(a), nm(b), z.amt[i], 'TX' + String(i).padStart(7, '0'), rep.has(i) ? 1 : 0, bal[a].toFixed(2), bal[b].toFixed(2)].join(',')); } bal[a] -= z.amt[i]; bal[b] += z.amt[i]; }
  return 'timestamp,from_account,to_account,amount,payment_id,reported,from_balance_before,to_balance_before\n' + out.join('\n') + '\n';
}
function replayTo(c, v) { v = Math.min(v, c.r.until); ui.rp = v >= c.r.until ? null : { id: c.id, v }; const r = v >= c.r.until ? c.r : traceAt(c, v), a = +ui.pick.split(':')[1]; $('rp-svg').innerHTML = trail(c, a, trailW(), r).svg; $('rp').value = v; $('rp-t').textContent = rpText(c, v, r); }
const step = m => { S.el = Math.min(2880, S.el + m); if (S.el >= 2880) play(false); save(); render(); };
function play(on) { clearInterval(timer); timer = on ? setInterval(() => { const e = document.activeElement; if (!$('dlg').open && !(e && /SELECT|TEXTAREA/.test(e.tagName))) step(1); }, 1000) : 0; $('play').textContent = on ? 'Pause' : 'Run clock'; $('play').setAttribute('aria-pressed', on); }
const go = h => { if (location.hash === h) render(false); else location.hash = h; };

function newCase(pre) {
  $('dlg').innerHTML = `<form id="nc"><div class="bh"><h2>New case</h2></div><div><p class="soft">Report a payment as fraud. UniGraph traces the money from there.</p><label for="nc-tx">Payment ID<input id="nc-tx" value="${esc(pre || '')}" placeholder="TX0132575" autocomplete="off" required></label><label for="nc-ac">Or find a payment by receiving account<input id="nc-ac" placeholder="12712" inputmode="numeric" autocomplete="off"></label><div id="nc-hits" style="display:grid;gap:4px"></div>${M.own ? '' : '<label for="nc-h">Time since the payment (hours)<input id="nc-h" type="number" min="0.1" max="8" step="0.1" value="2" required></label>'}<p id="nc-err" class="crit" role="alert"></p></div><footer><button type="button" data-act="close">Cancel</button><button class="pri">Open case</button></footer></form>`;
  $('dlg').showModal();
  $('nc-ac').oninput = e => { const v = e.target.value.trim(), a = M.own ? names.findIndex((n, i) => i !== db.CASH && n.toLowerCase() === v.toLowerCase()) : ids[v.replace(/\D/g, '')] ?? -1; $('nc-hits').innerHTML = a < 0 ? '' : inn[a].slice().sort((x, y) => db.amt[y] - db.amt[x]).slice(0, 5).map(i => `<button type="button" data-tx="${txid(i)}" style="text-align:left">${txid(i)}: ${rs(db.amt[i])} from ${names[db.src[i]]}</button>`).join('') || '<span class="soft">This account has received no payments.</span>'; };
  $('nc-hits').onclick = e => { const b = e.target.closest('[data-tx]'); if (b) $('nc-tx').value = b.dataset.tx; };
  $('nc').onsubmit = e => { e.preventDefault(); const tx = $('nc-tx').value.trim(), i = db.pid ? db.pid.indexOf(tx) : /\d/.test(tx) ? +tx.replace(/\D/g, '') : -1, h = +($('nc-h')?.value || 0), bad = i < 0 || i >= db.n ? 'No payment has that ID.' + (db.pid ? '' : ' IDs run from TX0000000 to ' + txid(db.n - 1) + '.') : db.dst[i] === db.CASH ? 'That is a cash withdrawal. Choose a payment to an account.' : C.some(c => db.win[c.key].s === i) ? 'A case is already open for that payment.' : ''; if (bad) { $('nc-err').textContent = bad; return; }
    const id = openCase(i, h); save(); $('dlg').close(); go('#case-' + id); };
}
const repText = c => { const t = reportText(c), r = c.r; return [`Draft case report: Case ${c.id} (synthetic data)`, '', t.sum, '', 'Accounts', ...t.A.map(([a, g]) => `${names[a]}: layer ${r.hop.get(a)}, received ${rs(g)}, here now ${rs(r.held.get(a) || 0)}, held ${rs(r.secured.get(a) || 0)}`), '', 'Indicators', ...t.ind, '', 'Action taken', ...(t.H.map(h => `${rs(h.got)} held in ${names[h.acct]} on ${stamp(at(h.decAt))}. Reason: ${h.why}.${h.status === 'released' ? ' Released later.' : ''}`).concat(t.H.length ? [] : ['No holds have been placed.'])), '', 'Method and limits', t.lim].join('\n'); };

const ACT = {
  newcase: () => newCase(), close: () => $('dlg').close(),
  alcase: a => { const i = inn[a].slice().sort((x, y) => db.amt[y] - db.amt[x])[0]; newCase(txid(i)); },
  al: (a, st) => { st === 'New' ? delete S.alerts[a] : S.alerts[a] = st; log({ New: 'Alert reopened', Closed: 'Alert closed', 'Under review': 'Alert review started' }[st], names[a]); toast(`${names[a]}: ${{ New: 'reopened', Closed: 'closed', 'Under review': 'moved to Under review' }[st]}`); },
  own: c => { S.owner[c] = S.role; log('Case assigned', 'Case ' + c, 'To ' + S.role); },
  note: c => { const t = F('note').trim(); if (!t) return toast('Write a note first.'); log('Note added', 'Case ' + c, t); ui.f.note = ''; },
  req: (c, a) => { a = +a; const v = byId.get(+c).r.held.get(a) || 0, id = S.seq++, why = F('why', 'Stolen money from reported payment'); S.holds.push({ id, case: +c, acct: a, status: 'pending', reqAt: S.el, amt: v, why }); S.owner[c] ??= S.role; log('Hold requested', `${names[a]}, Case ${c}`, `${rs(v)}. ${why}.`); toast(`Hold request H-${id} sent. <a href="#approvals">Go to approvals</a>`); },
  skip: (c, a) => { S.skip.push(c + ':' + a); log('Marked genuine', `${names[a]}, Case ${c}`, 'Removed from the queue'); }, unskip: (c, a) => { S.skip = S.skip.filter(k => k !== c + ':' + a); log('Put back in queue', `${names[a]}, Case ${c}`); },
  deliv: (c, a) => { S.skip.push(c + ':' + a); log('Delivery recorded, no hold', `${names[a]}, Case ${c}`, 'Goods or services were already delivered'); toast(`${names[a]} removed from the queue.`); },
  plan: c => { const t = byId.get(+c), off = ui.plan[c], R = Q.filter(q => q.case === +c && !pend(+c, q.acct) && !off.has(q.acct)); for (const q of R) { const id = S.seq++; S.holds.push({ id, case: +c, acct: q.acct, status: 'pending', reqAt: S.el, amt: q.v, why: 'Stolen money from reported payment' }); log('Hold requested', `${names[q.acct]}, Case ${c}`, `${rs(q.v)}. Part of a hold plan.`); } S.owner[c] ??= S.role; toast(`${R.length} hold requests sent. <a href="#approvals">Go to approvals</a>`); },
  replay: id => { const c = byId.get(+id); if (ui.rpt) { clearInterval(ui.rpt); ui.rpt = 0; $('rp-play').textContent = 'Replay'; return; } play(false); let v = ui.rp ? ui.rp.v : 0; $('rp-play').textContent = 'Stop'; ui.rpt = setInterval(() => { if (!$('rp') || $('rp').dataset.case !== id) { clearInterval(ui.rpt); ui.rpt = 0; return; } replayTo(c, v); if (v >= c.r.until) { clearInterval(ui.rpt); ui.rpt = 0; $('rp-play').textContent = 'Replay'; } v += c.r.until / 60; }, 90); },
  notice: id => { const h = S.holds.find(h => h.id === +id), t = noticeText(h); $('dlg').innerHTML = `<div class="bh"><h2>Customer notice, H-${h.id}</h2></div><pre class="nt">${esc(t)}</pre><footer><button data-act="close">Close</button><button data-act="copy-nt:${id}">Copy text</button><button class="pri" data-act="save-nt:${id}">Save as text file</button></footer>`; $('dlg').showModal(); },
  'copy-nt': async id => { try { await navigator.clipboard.writeText(noticeText(S.holds.find(h => h.id === +id))); toast('Notice copied.'); } catch { toast('The browser blocked copying. Use Save as text file.'); } }, 'save-nt': id => file(`unigraph-notice-H-${id}.txt`, noticeText(S.holds.find(h => h.id === +id)), 'text/plain'),
  verify: () => { const i = checkLog(S.log); toast(!S.log.length ? 'The log is empty.' : i < 0 ? `No tampering found in ${S.log.length} entries. Last seal ${S.log.at(-1).h.slice(0, 10)}.` : `Entry ${i + 1} does not match its seal. It or an earlier entry was changed.`); },
  sample: () => { let old; try { old = JSON.parse(localStorage.getItem(KEY)); } catch { } setData(null, old && old.cfg ? { ...blank(), ...old } : blank()); toast('Back on the sample ledger.'); }, samplefile: () => file('unigraph-sample-payments.csv', sampleFile(), 'text/csv'), tryfile: () => loadFile(sampleFile(), 'unigraph-sample-payments.csv'),
  ok: id => { const h = S.holds.find(h => h.id === +id); h.status = 'approved'; h.decAt = S.el; calc(); log('Hold approved', `${names[h.acct]}, Case ${h.case}`, h.got > 1 ? `${rs(h.got)} held` : 'Too late. The money had already moved.'); toast(h.got > 1 ? `${rs(h.got)} is now held in ${names[h.acct]}. <a href="#holds">Hold register</a>` : `Too late. The money in ${names[h.acct]} had already moved.`); },
  no: id => { const h = S.holds.find(h => h.id === +id); h.status = 'rejected'; h.decAt = S.el; log('Hold rejected', `${names[h.acct]}, Case ${h.case}`); }, wd: id => { const h = S.holds.find(h => h.id === +id); h.status = 'withdrawn'; h.decAt = S.el; log('Request withdrawn', `${names[h.acct]}, Case ${h.case}`); },
  rel: id => { const h = S.holds.find(h => h.id === +id); h.status = 'released'; h.relAt = S.el; log('Hold released', `${names[h.acct]}, Case ${h.case}`, rs(h.got)); },
  race: () => { const d = desk().filter(c => !c.own).map(c => [c.key, c.delay]), R = [['unigraph', 'UniGraph'], ['money', 'Most money left'], ['case', 'Case by case']].map(([p, n]) => [n, UG.shift(db, d, p, S.cfg.method)]); cache.race = { r: R.map(([n, x]) => [n, 100 * x.share]), start: R[0][1].start }; },
  defaults: () => { S.cfg = { ...CFG }; cache = {}; log('Rules restored', 'Detection rules', 'Default values'); toast('Default rules restored.'); },
  reset: () => { const s = S.set; S = blank(); S.set = s; cache = {}; ui = { t: {}, f: {}, pick: null }; play(false); toast('Workspace reset.'); },
  'copy-rep': async c => { try { await navigator.clipboard.writeText(repText(byId.get(+c))); toast('Report copied.'); } catch { toast('The browser blocked copying. Use Save as text file.'); } }, 'save-rep': c => file(`unigraph-case-${c}.txt`, repText(byId.get(+c)), 'text/plain'),
  'csv-queue': () => csv('unigraph-queue.csv', ['Rank', 'Account', 'Case', 'Layer', 'Stolen money here', 'Share sent on', 'Pace minutes', 'Pace seen', 'At risk per minute'], Q.map((q, i) => [i + 1, names[q.acct], q.case, q.hop, q.v.toFixed(2), q.sent.toFixed(4), (q.pace / 60).toFixed(1), q.paceSeen ? 'Yes' : 'No', q.perMin.toFixed(2)])),
  'csv-alerts': () => csv('unigraph-alerts.csv', ['Severity', 'Account', 'Type', 'Risk score', 'Rules', 'Status'], alerts().map(x => [x.sev, names[x.a], kind(x.a), x.s, Object.keys(x.f).map(k => RULE[k]).join('; '), alertState(x.a)])),
  'csv-cases': () => csv('unigraph-cases.csv', ['Case', 'Payment ID', 'Stolen', 'In accounts', 'Held', 'Cashed out', 'Accounts', 'At risk per minute', 'Status'], C.map(c => [c.id, txid(db.win[c.key].s), c.stolen, c.left.toFixed(2), c.held.toFixed(2), c.cash.toFixed(2), c.live, c.perMin.toFixed(2), c.status])),
  'csv-pay': id => { const c = byId.get(+id); csv(`unigraph-case-${id}-payments.csv`, ['Time', 'Payment ID', 'From', 'To', 'Payment', 'Stolen share'], c.r.trail.map(x => [stamp(caseTime(c, x.dt)), txid(x.i), names[x.a], names[x.d], x.v, x.q.toFixed(2)])); },
  'csv-acc': a => csv(`unigraph-${names[a]}.csv`, ['Payment ID', 'From', 'To', 'Amount'], inn[a].concat(out[a]).sort((x, y) => x - y).filter(i => { const c = caseOf(+a)[0]; return !c || db.t[i] <= db.t[db.win[c.key].s] + c.r.until; }).map(i => [txid(i), names[db.src[i]], names[db.dst[i]], db.amt[i]])),
  'csv-loops': () => csv('unigraph-loops.csv', ['Path', 'First payment', 'Last payment', 'Order'], [...loopSet(F('lp', true))].map(([k, p]) => [p.map(i => names[db.src[i]]).join(' > '), db.amt[p[0]], db.amt[p[p.length - 1]], loopSet(true).has(k) ? 'Valid' : 'Impossible'])),
  'csv-holds': () => csv('unigraph-holds.csv', ['Hold', 'Account', 'Case', 'Amount held', 'Placed', 'Status', 'Reason'], S.holds.filter(h => h.got > 1).map(h => ['H-' + h.id, names[h.acct], h.case, h.got.toFixed(2), stamp(at(h.decAt)), h.status, h.why])),
  'csv-audit': () => csv('unigraph-audit.csv', ['Time', 'Role', 'Action', 'Record', 'Detail'], S.log.map(l => [stamp(at(l.t)), l.role, l.act, l.obj, l.detail])),
};
const QUIET = /^(csv|copy|save|samplefile|tryfile|newcase|close|alcase|notice|verify|replay)/;

function bind() {
  document.addEventListener('click', e => {
    const t = e.target, b = t.closest('[data-act]'); if (b) { const [k, ...x] = b.dataset.act.split(':'); if (k === 'race') { b.disabled = true; b.textContent = 'Running…'; setTimeout(() => { ACT.race(); render(); }, 30); return; } ACT[k](...x); if (!QUIET.test(k)) { save(); render(); } return; }
    const s = t.closest('[data-sort]'); if (s) { const [id, k] = s.dataset.sort.split(':'), o = ui.t[id]; o.d = o.k === k ? -o.d : 1; if (o.k !== k && s.closest('th').classList.contains('r')) o.d = -1; o.k = k; o.p = 0; render(); return; }
    const p = t.closest('[data-page]'); if (p) { const [id, d] = p.dataset.page.split(':'); ui.t[id].p += +d; render(); return; }
    if (t.closest('a,button,input,select,label') && !t.closest('g')) { if (!t.closest('.find')) $('hits').hidden = true; if (t.closest('.side a')) $('side').classList.remove('open'); return; }
    const k = t.closest('[data-pick]'); if (k) { ui.pick = k.dataset.pick; render(); return; }
    const g = t.closest('[data-go]'); if (g) { if (g.dataset.sel) ui.pick = g.dataset.sel; go(g.dataset.go); return; }
    if (!t.closest('.find')) $('hits').hidden = true; if (!t.closest('.side,#menu')) $('side').classList.remove('open');
  });
  document.addEventListener('click', e => { const g = e.target.closest('button[data-go]'); if (g) { if (g.dataset.sel) ui.pick = g.dataset.sel; go(g.dataset.go); } });
  document.addEventListener('keydown', e => { const k = e.target.closest?.('[data-pick]'); if (k && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ui.pick = k.dataset.pick; render(); } if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('find').focus(); } if (e.key === 'Escape') $('hits').hidden = true; });
  const flt = e => { const i = e.target; if (i.dataset?.f) { ui.f[i.dataset.f] = i.type === 'checkbox' ? i.checked : i.value; if (i.id !== 'note' && i.id !== 'why') { for (const k in ui.t) ui.t[k].p = 0; render(); } } };
  document.addEventListener('input', e => { if (e.target.id === 'rp') { if (ui.rpt) { clearInterval(ui.rpt); ui.rpt = 0; $('rp-play').textContent = 'Replay'; } replayTo(byId.get(+e.target.dataset.case), +e.target.value); } else flt(e); }); document.addEventListener('change', async e => {
    const p = e.target.dataset?.plan; if (p) { const [c, a] = p.split(':'), s = ui.plan[c]; e.target.checked ? s.delete(+a) : s.add(+a); render(); return; }
    if (e.target.id === 'csv' && e.target.files[0]) { const f = e.target.files[0]; if (f.size > 6e7) { ui.imp = 'The file is larger than 60 MB. Cut it down first.'; render(); return; } loadFile(await f.text(), f.name); return; }
    if (e.target.id === 'set') { S.set = e.target.value; ACT.reset(); save(); render(); } });
  document.addEventListener('submit', e => { if (e.target.id !== 'rules') return; e.preventDefault(); const c = {}; for (const [k, v] of new FormData(e.target)) c[k] = k === 'method' ? v : +v; const ch = Object.keys(c).filter(k => c[k] !== S.cfg[k]); S.cfg = { ...S.cfg, ...c }; cache = {}; if (ch.length) log('Rules changed', 'Detection rules', ch.map(k => `${k}: ${c[k]}`).join(', ')); save(); render(); toast(ch.length ? 'Rules saved.' : 'Nothing changed.'); });
  $('find').oninput = $('find').onfocus = () => { const q = $('find').value.trim().toUpperCase(), n = q.replace(/\D/g, ''), H = []; if (M.own) { for (const c of C) if (('CASE ' + c.id).includes(q)) H.push(['#case-' + c.id, 'Case ' + c.id, c.status]); for (let a = 0; a < db.CASH && H.length < 8; a++) if (names[a].toUpperCase().includes(q)) H.push(['#account-' + key(a), names[a], `${inn[a].length + out[a].length} payments`]); } else if (n) { if (/^TX/.test(q) || n.length > 5) { const i = +n; if (i < db.n) { const c = C.find(c => c.r.trail.some(x => x.i === i)); H.push([c ? `#case-${c.id}-payments` : `#account-${key(db.dst[i] === db.CASH ? db.src[i] : db.dst[i])}`, txid(i), `${rs(db.amt[i])}${c ? ', Case ' + c.id : ''}`]); } } else { if (!/^AC/.test(q)) for (const c of C) if (String(c.id).startsWith(n)) H.push(['#case-' + c.id, 'Case ' + c.id, c.status]); if (!/^CASE/.test(q)) for (const k in ids) { if (H.length > 7) break; if (k.startsWith(n)) H.push(['#account-' + k, 'AC-' + k, 'Risk ' + score(M.score[ids[k]])]); } } }
    $('hits').hidden = !q; $('hits').innerHTML = H.slice(0, 8).map(([h, a, b]) => `<li><a href="${h}"><span>${a}</span><span class="soft">${b}</span></a></li>`).join('') || '<li class="soft" style="padding:7px 8px">No match</li>'; };
  $('find').onkeydown = e => { if (e.key === 'Enter') { const a = $('hits').querySelector('a'); if (a) { go(a.hash); $('hits').hidden = true; $('find').value = ''; $('find').blur(); } } };
  $('hits').onclick = () => { $('hits').hidden = true; $('find').value = ''; };
  $('play').onclick = () => play(!timer); $('p10').onclick = () => step(10); $('p60').onclick = () => step(60);
  $('role').onchange = e => { S.role = e.target.value; log('Role changed', S.role); save(); render(); }; $('menu').onclick = () => $('side').classList.toggle('open');
  addEventListener('hashchange', () => { $('side').classList.remove('open'); render(false); });
  let w = innerWidth; const ro = new ResizeObserver(() => { if (innerWidth !== w) { w = innerWidth; render(); } }); ro.observe(document.body);
}

const script = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = f; s.onload = ok; s.onerror = no; document.body.append(s); });
async function start(saved) {
  try { await Promise.all([script('data/ledger.js'), script('data/model.js')]); M = window.MODEL; db = UG.load(window.LEDGER, M); window.LEDGER = null; } catch (e) { $('view').innerHTML = '<p>The payment data did not load. Reload the page to try again.</p>'; console.error(e); return; }
  index(); db.names = names; sample = db; let old = saved?.S; if (!old) try { old = JSON.parse(localStorage.getItem(KEY)); } catch { }
  if (old && Array.isArray(old.holds) && old.cfg) S = { ...blank(), ...old, cfg: { ...CFG, ...old.cfg } }; if (S.log.some(l => !l.h)) { let p = ''; for (const l of S.log) p = l.h = seal(p, l); }
  bind(); render(false); document.body.dataset.ready = 1;
}
window.claude?.hot?.snapshot?.(() => own ? {} : { S });
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
