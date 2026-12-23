/* UniGraph engine. Runs fully in the browser on the synthetic ledger in data/ledger.js.
   Same rules as trace.py, network.py and console.py in the Python prototype. */
(function (root) {
  const HOLD_MIN = 10, WINDOW_H = 56, EPS = 1;
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;

  function load(L, M) {
    const db = { n: L.n, t: new Uint32Array(bytes(L.t)), src: new Uint16Array(bytes(L.src)), dst: new Uint16Array(bytes(L.dst)), amt: Float64Array.from(new Uint32Array(bytes(L.paise)), v => v / 100), open: Float64Array.from(new Float64Array(bytes(L.opening)), v => v / 100), M };
    db.CASH = M.kinds.length - 1;
    // For each case, keep the receiver's balance just before every payment in its time window.
    const bal = Float64Array.from(db.open), starts = M.cases.map(c => c[1]).sort((a, b) => a - b), snap = {};
    let k = 0;
    for (let i = 0; i < db.n; i++) {
      while (starts[k] === i) snap[starts[k++]] = Float64Array.from(bal);
      bal[db.src[i]] -= db.amt[i]; bal[db.dst[i]] += db.amt[i];
    }
    db.win = {};
    for (const [ring, s] of M.cases) {
      const b = snap[s], before = [], end = db.t[s] + WINDOW_H * 3600; let i = s;
      for (; i < db.n && db.t[i] <= end; i++) { before.push(b[db.dst[i]]); b[db.src[i]] -= db.amt[i]; b[db.dst[i]] += db.amt[i]; }
      db.win[ring] = { s, e: i, before: Float64Array.from(before), snap: null };
    }
    return db;
  }

  // Take amount a out of an account's lots; return the stolen part that leaves.
  function spend(lots, a, method) {
    let q = 0;
    if (method === 'prorata') {
      let T = 0; for (const x of lots) T += x[0];
      const f = T ? Math.min(1, a / T) : 0;
      for (const x of lots) { q += x[1] * f; x[0] *= 1 - f; x[1] *= 1 - f; }
      return q;
    }
    while (a > 1e-6 && lots.length) {
      const x = method === 'lifo' ? lots[lots.length - 1] : lots[0], u = Math.min(a, x[0]), f = x[0] ? u / x[0] : 1;
      q += x[1] * f; x[1] *= 1 - f; x[0] -= u; a -= u;
      if (x[0] <= 1e-6) method === 'lifo' ? lots.pop() : lots.shift();
    }
    return q;
  }

  // Open a new case on any payment in the ledger.
  function addCase(db, id, i0) {
    const b = Float64Array.from(db.open), before = [], end = db.own ? Infinity : db.t[i0] + WINDOW_H * 3600; let i = 0;
    for (; i < db.n && db.t[i] <= end; i++) { if (i >= i0) before.push(b[db.dst[i]]); b[db.src[i]] -= db.amt[i]; b[db.dst[i]] += db.amt[i]; }
    db.win[id] = { s: i0, e: i, before: Float64Array.from(before) };
  }

  /* Follow one stolen payment in time order until `until` seconds after it was made.
     holds: [{id, acct, at, release}] with `at` in seconds after the payment. A hold locks only the stolen share; a release puts it back. */
  function trace(db, ring, until, method = 'prorata', holds = [], noPace = 3600) {
    const { s, e, before } = db.win[ring], t0 = db.t[s], lots = new Map(), trail = [], hop = new Map([[db.src[s], 0]]);
    const recv = new Map(), sent = new Map(), last = new Map(), dwell = [], secured = new Map(), taken = [];
    const hs = holds.slice().sort((a, b) => a.at - b.at); let h = 0;
    const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
    const apply = to => { while (h < hs.length && hs[h].at <= to) { const l = lots.get(hs[h].acct); let q = 0; if (hs[h].release) { const g = secured.get(hs[h].acct) || 0; secured.set(hs[h].acct, 0); if (l && g) l.push([g, g]); } else if (l) for (const x of l) { q += x[1]; x[0] -= x[1]; x[1] = 0; } if (q > 0) add(secured, hs[h].acct, q); taken.push({ ...hs[h], got: q }); h++; } };
    for (let i = s; i < e; i++) {
      const dt = db.t[i] - t0; if (dt > until) break;
      if (h < hs.length) apply(dt - 1e-9);
      const a = db.src[i], d = db.dst[i], v = db.amt[i];
      const q = i === s ? v : lots.has(a) ? spend(lots.get(a), v, method) : 0;
      if (lots.has(d)) lots.get(d).push([v, q]); else if (q > EPS) lots.set(d, [[before[i - s], 0], [v, q]]);
      if (q > EPS) {
        trail.push({ i, dt, a, d, v, q });
        if (last.has(a)) { dwell.push(Math.max(60, dt - last.get(a))); add(sent, a, q); }
        add(recv, d, q); last.set(d, dt); if (!hop.has(d)) hop.set(d, hop.get(a) + 1);
      }
    }
    apply(until);
    const held = new Map();
    for (const [k, l] of lots) { let q = 0; for (const x of l) q += x[1]; if (q > EPS) held.set(k, q); }
    dwell.sort((a, b) => a - b); const m = dwell.length >> 1;
    const pace = dwell.length ? (dwell.length % 2 ? dwell[m] : (dwell[m - 1] + dwell[m]) / 2) : noPace;
    return { ring, stolen: db.amt[s], victim: db.src[s], held, trail, recv, sent, last, hop, secured, taken, pace, paceSeen: dwell.length > 0, until, cash: held.get(db.CASH) || 0 };
  }

  const drain = (r, a) => (1 - Math.min(.98, (r.sent.get(a) || 0) / r.recv.get(a))) / r.pace;

  // One list across all open cases. `perMin` is rupees at risk per minute.
  function queue(db, results, skip = new Set(), min = 100) {
    const Q = [];
    results.forEach((r, order) => r.held.forEach((v, a) => {
      if (a === db.CASH || v <= min || skip.has(r.ring + ':' + a)) return;
      Q.push({ ring: r.ring, order, acct: a, v, perMin: v * drain(r, a) * 60, pace: r.pace, paceSeen: r.paceSeen, hop: r.hop.get(a) });
    }));
    return Q.sort((a, b) => b.perMin - a.perMin);
  }

  const run = (db, desk, elapsed, method, holds) => desk.map(([ring, delay]) => trace(db, ring, delay + elapsed * 60, method, holds.filter(h => h.ring === ring).map(h => ({ acct: h.acct, at: delay + h.at * 60 }))));

  // Play one 8-hour shift with a fixed way of choosing the next account.
  function shift(db, desk, policy, method = 'prorata', minutes = 480) {
    const holds = []; let res = run(db, desk, 0, method, holds), start = 0;
    for (const r of res) for (const [a, v] of r.held) if (a !== db.CASH) start += v;
    for (let el = 0; el < minutes; el += HOLD_MIN) {
      const Q = queue(db, res);
      if (Q.length) {
        const best = policy === 'unigraph' ? Q[0] : policy === 'money' ? Q.reduce((x, y) => y.v > x.v ? y : x) : Q.reduce((x, y) => y.order < x.order || (y.order === x.order && y.hop < x.hop) ? y : x);
        holds.push({ ring: best.ring, acct: best.acct, at: el + HOLD_MIN });
      }
      res = run(db, desk, el + HOLD_MIN, method, holds);
    }
    let got = 0; for (const r of res) for (const v of r.secured.values()) got += v;
    return { share: got / start, got, start };
  }

  // Bank balance of an account at a point in a case.
  function balance(db, ring, acct, until) {
    const { s } = db.win[ring], t = db.t[s] + until; let b = db.open[acct];
    for (let i = 0; i < db.n && db.t[i] <= t; i++) { if (db.src[i] === acct) b -= db.amt[i]; if (db.dst[i] === acct) b += db.amt[i]; }
    return b;
  }

  // Circular flows: up to 5 payments, each within 48 h of the one before. ordered=false ignores payment order.
  function loops(db, ordered = true, min = 5000, gap = 48 * 3600, maxhop = 5, lo = .005, hi = 1.1) {
    const N = db.M.kinds.length, out = Array.from({ length: N }, () => []), found = new Map();
    for (let i = 0; i < db.n; i++) if (db.amt[i] >= min * .05) out[db.src[i]].push(i);
    for (let i = 0; i < db.n; i++) {
      if (db.amt[i] < min) continue;
      const s = db.src[i], stack = [[db.dst[i], db.t[i], db.amt[i], [i], [s, db.dst[i]]]];
      while (stack.length) {
        const [u, t, v, path, seen] = stack.pop(), L = out[u];
        if (!L.length || path.length >= maxhop) continue;
        let k = 0;
        if (ordered) { let a = 0, b = L.length; while (a < b) { const m = (a + b) >> 1; db.t[L[m]] < t ? a = m + 1 : b = m; } k = a; }
        for (; k < L.length; k++) {
          const j = L[k], tt = db.t[j], x = db.amt[j], w = db.dst[j];
          if (ordered ? tt > t + gap : Math.abs(tt - t) > gap) { if (ordered) break; continue; }
          if (x < lo * v || x > hi * v) continue;
          if (w === s) { const key = seen.slice().sort((a, b) => a - b).join(); if (!found.has(key)) found.set(key, path.concat(j)); }
          else if (!seen.includes(w)) stack.push([w, tt, x, path.concat(j), seen.concat(w)]);
        }
      }
    }
    return found;
  }

  // Risk spread: personalised PageRank from reported accounts over person-to-person payments of 5,000 or more.
  function spread(db, seeds, min = 5000, d = .85, iters = 60) {
    const N = db.M.kinds.length, person = a => db.M.kinds[a] === 'p' || db.M.kinds[a] === 'm', W = new Float64Array(N), E = [];
    for (let i = 0; i < db.n; i++) { const a = db.src[i], b = db.dst[i], v = db.amt[i]; if (v >= min && person(a) && person(b)) { E.push([a, b, v]); W[a] += v; } }
    let p = new Float64Array(N); for (const s of seeds) p[s] = 1 / seeds.length;
    const base = Float64Array.from(p);
    for (let k = 0; k < iters; k++) {
      const q = new Float64Array(N); let moved = 0;
      for (const [a, b, v] of E) { const x = d * p[a] * v / W[a]; q[b] += x; moved += x; }
      for (const s of seeds) q[s] += (1 - moved) * base[s];
      p = q;
    }
    return p;
  }
  root.UG = { load, addCase, trace, queue, run, shift, balance, loops, spread, HOLD_MIN };
})(typeof window === 'undefined' ? globalThis : window);
