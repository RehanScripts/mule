/* Reading a person's own payments file, finding groups in it, and the tamper check for the audit log. */
const COLS = { time: ['timestamp', 'time', 'date', 'datetime', 'date time', 'transaction timestamp', 'transaction time', 'txn time', 'ts', 'step'], from: ['from', 'src', 'sender', 'from account', 'sender account', 'source', 'nameorig', 'debit account'], to: ['to', 'dst', 'receiver', 'to account', 'receiver account', 'beneficiary', 'beneficiary account', 'target', 'namedest', 'credit account'], amount: ['amount', 'amt', 'amount paid', 'transaction amount', 'value', 'amount inr'], id: ['payment id', 'transaction id', 'txn id', 'tx id', 'utr', 'id'], reported: ['reported', 'is reported', 'fraud report', 'complaint'], fb: ['from balance before', 'oldbalanceorg'], tb: ['to balance before', 'oldbalancedest'], cur: ['payment currency', 'currency'] };
const MAX_ROWS = 300000;

function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false; text = text.replace(/^\ufeff/, '');
  for (let i = 0; i < text.length && rows.length <= MAX_ROWS; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); if (row.some(x => x.trim())) rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c; }
  if (cell || row.length) { row.push(cell); if (row.some(x => x.trim())) rows.push(row); } return rows;
}
function parseTime(s, step) {
  s = s.trim(); if (/^\d+(\.\d+)?$/.test(s)) { const v = +s; return step ? v * 36e5 : v > 1e11 ? v : v * 1000; }
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?/); if (m) return Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?/); return m && +m[2] <= 12 ? Date.UTC(+m[3], m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) : NaN;
}

// Turn a CSV into the same shape as the built-in ledger. Throws a plain message when it cannot.
function readLedger(text, file) {
  const R = parseCsv(text); if (R.length < 2) throw Error('The file has no payment rows.');
  const H = R[0].map(h => h.trim().toLowerCase().replace(/[_\s]+/g, ' ')), at = k => H.findIndex(h => COLS[k].includes(h)), c = {}; for (const k in COLS) c[k] = at(k);
  const acc = H.map((h, i) => /^account(\.1)?$/.test(h) ? i : -1).filter(i => i >= 0), fbk = H.indexOf('from bank'), tbk = H.indexOf('to bank'); if (c.from < 0 && acc.length === 2) { c.from = acc[0]; c.to = acc[1]; }
  const miss = ['time', 'from', 'to', 'amount'].filter(k => c[k] < 0); if (miss.length) throw Error(`Missing column${miss.length > 1 ? 's' : ''}: ${miss.join(', ')}. The first row must name the columns.`);
  const rows = R.slice(1, MAX_ROWS + 1), bad = [], out = []; let main = null, other = 0;
  if (c.cur >= 0) { const n = {}; for (const r of rows) n[r[c.cur]] = (n[r[c.cur]] || 0) + 1; main = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; }
  const clean = s => s.trim().replace(/[^\w .@:/-]/g, '_').slice(0, 40), step = H[c.time] === 'step';
  rows.forEach((r, i) => { const t = parseTime(r[c.time] || '', step), a = +String(r[c.amount] || '').replace(/[₹$,\s]/g, ''), f = clean((fbk >= 0 && fbk !== c.from ? (r[fbk] || '').trim() + ':' : '') + (r[c.from] || '')), d = clean((tbk >= 0 && tbk !== c.to ? (r[tbk] || '').trim() + ':' : '') + (r[c.to] || ''));
    if (main != null && r[c.cur] !== main) { other++; return; }
    const why = !f || !d ? 'an account is missing' : !Number.isFinite(t) ? 'the time cannot be read' : !(a > 0) || a > 1e12 ? 'the amount is not a positive number' : ''; if (why) { if (bad.push(`Row ${i + 2}: ${why}`) > 1e5) throw Error('Too many rows cannot be read.'); return; }
    out.push({ t, f, d, a, id: c.id >= 0 ? clean(r[c.id] || '') : '', rep: c.reported >= 0 && /^(1|true|yes|y)$/i.test((r[c.reported] || '').trim()), fb: c.fb >= 0 && r[c.fb] !== '' ? +r[c.fb] : NaN, tb: c.tb >= 0 && r[c.tb] !== '' ? +r[c.tb] : NaN }); });
  if (!out.length) throw Error('No row could be read. ' + (bad[0] || ''));
  out.sort((a, b) => a.t - b.t);
  const ix = new Map(), names = [], cash = /^(cash[ _-]?out|cash|atm|cash ?\/ ?atm)$/i, id = n => { if (cash.test(n)) return -1; if (!ix.has(n)) { ix.set(n, names.length); names.push(n); } return ix.get(n); };
  const n = out.length, src = new Uint32Array(n), dst = new Uint32Array(n); out.forEach((r, i) => { src[i] = id(r.f); dst[i] = id(r.d); }); const CASH = names.length; names.push('Cash / ATM');
  out.forEach((r, i) => { if (id(r.f) < 0) src[i] = CASH; if (id(r.d) < 0) dst[i] = CASH; });
  const t0 = out[0].t, t = Float64Array.from(out, r => Math.round((r.t - t0) / 1000)), amt = Float64Array.from(out, r => r.a), run = new Float64Array(CASH + 1), low = new Float64Array(CASH + 1), open = new Float64Array(CASH + 1).fill(NaN);
  for (let i = 0; i < n; i++) { const a = src[i], d = dst[i]; if (Number.isNaN(open[a]) && out[i].fb >= 0) open[a] = Math.max(0, out[i].fb - run[a]); if (Number.isNaN(open[d]) && out[i].tb >= 0) open[d] = Math.max(0, out[i].tb - run[d]); run[a] -= amt[i]; if (run[a] < low[a]) low[a] = run[a]; run[d] += amt[i]; }
  let guess = 0; for (let a = 0; a < CASH; a++) if (Number.isNaN(open[a])) { open[a] = -low[a]; guess++; } else if (open[a] < -low[a]) open[a] = -low[a]; open[CASH] = 0;
  const db = { n, t, src, dst, amt, open, CASH, own: true, win: {}, pid: c.id >= 0 ? out.map(r => r.id) : null };
  db.M = { own: true, kinds: 'p'.repeat(CASH) + 'x', cases: [], desk: [], score: new Float64Array(CASH + 1), why: {}, group: louvain(db) };
  return { db, names, t0, t1: out[n - 1].t, reported: out.map((r, i) => r.rep ? i : -1).filter(i => i >= 0 && dst[i] !== CASH).slice(0, 50), file: clean(file), read: n, bad, other, main, guess, cut: R.length > MAX_ROWS + 1 || rows.length === MAX_ROWS };
}

// Louvain communities on total money moved between accounts. Used for uploaded files; the sample ledger uses Leiden from Python.
function louvain(db) {
  let N = db.CASH, W = Array.from({ length: N }, () => new Map()); const add = (a, b, v) => W[a].set(b, (W[a].get(b) || 0) + v), who = Array.from({ length: N }, (_, i) => i);
  for (let i = 0; i < db.n; i++) { const a = db.src[i], b = db.dst[i]; if (a !== b && a < N && b < N) { add(a, b, db.amt[i]); add(b, a, db.amt[i]); } }
  let self = new Float64Array(N);
  for (let lvl = 0; lvl < 8; lvl++) {
    const deg = W.map((m, i) => { let s = 2 * self[i]; for (const v of m.values()) s += v; return s; }), m2 = deg.reduce((a, b) => a + b, 0); if (!m2) break;
    const com = W.map((_, i) => i), tot = deg.slice(); let moved = false;
    for (let pass = 0; pass < 12; pass++) { let any = false; for (let i = 0; i < W.length; i++) { const k = new Map(); for (const [j, v] of W[i]) k.set(com[j], (k.get(com[j]) || 0) + v); const c0 = com[i]; tot[c0] -= deg[i]; let best = c0, g = (k.get(c0) || 0) - tot[c0] * deg[i] / m2; for (const [c, v] of k) { const x = v - tot[c] * deg[i] / m2; if (x > g + 1e-9) { g = x; best = c; } } tot[best] += deg[i]; if (best !== c0) { com[i] = best; any = moved = true; } } if (!any) break; }
    if (!moved) break; const id = new Map(); com.forEach(c => { if (!id.has(c)) id.set(c, id.size); }); const W2 = Array.from({ length: id.size }, () => new Map()), s2 = new Float64Array(id.size);
    W.forEach((m, i) => { const a = id.get(com[i]); s2[a] += self[i]; for (const [j, v] of m) { const b = id.get(com[j]); if (a === b) s2[a] += v / 2; else W2[a].set(b, (W2[a].get(b) || 0) + v); } }); for (let i = 0; i < N; i++) who[i] = id.get(com[who[i]]); W = W2; self = s2;
  }
  const size = new Map(); who.forEach(g => size.set(g, (size.get(g) || 0) + 1)); return who.map(g => size.get(g) > 2 ? g : -1).concat(-1);
}

// SHA-256 (FIPS 180-4), written out so it also works when the page is opened from a folder.
const sha256 = (() => {
  const K = [], H0 = []; for (let n = 2; K.length < 64; n++) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; } if (p) { if (H0.length < 8) H0.push((Math.sqrt(n) % 1) * 2 ** 32 | 0); K.push((Math.cbrt(n) % 1) * 2 ** 32 | 0); } }
  const rr = (x, n) => x >>> n | x << 32 - n;
  return s => { const b = new TextEncoder().encode(s), l = b.length, d = new DataView(new ArrayBuffer(((l + 8 >> 6) + 1) * 64)); b.forEach((x, i) => d.setUint8(i, x)); d.setUint8(l, 128); d.setUint32(d.byteLength - 4, l * 8); const h = H0.slice(), w = new Int32Array(64);
    for (let o = 0; o < d.byteLength; o += 64) { for (let i = 0; i < 64; i++) w[i] = i < 16 ? d.getInt32(o + i * 4) : (rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ w[i - 2] >>> 10) + w[i - 7] + (rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 16] | 0; let [A, B, C, D, E, F, G, I] = h;
      for (let i = 0; i < 64; i++) { const x = I + (rr(E, 6) ^ rr(E, 11) ^ rr(E, 25)) + (E & F ^ ~E & G) + K[i] + w[i] | 0, y = (rr(A, 2) ^ rr(A, 13) ^ rr(A, 22)) + (A & B ^ A & C ^ B & C) | 0; I = G; G = F; F = E; E = D + x | 0; D = C; C = B; B = A; A = x + y | 0; } [A, B, C, D, E, F, G, I].forEach((v, i) => h[i] = h[i] + v | 0); }
    return h.map(v => (v >>> 0).toString(16).padStart(8, '0')).join(''); };
})();
const seal = (prev, l) => sha256(prev + JSON.stringify([l.t, l.role, l.act, l.obj, l.detail]));
function checkLog(L) { let p = ''; for (let i = 0; i < L.length; i++) { if (L[i].h !== seal(p, L[i])) return i; p = L[i].h; } return -1; }
