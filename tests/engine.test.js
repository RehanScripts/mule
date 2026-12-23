// Checks that the browser engine gives the same results as the Python prototype.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
globalThis.window = globalThis;
for (const f of ['web/data/ledger.js', 'web/data/model.js', 'web/src/engine.js']) vm.runInThisContext(read(f), { filename: f });
const db = UG.load(LEDGER, MODEL), sum = m => [...m.values()].reduce((a, b) => a + b, 0);

test('priority queue matches the Python results', () => {
  const rows = read('python/results/sample_queue.csv').trim().split(/\r?\n/).slice(1).map(l => l.split(','));
  const queue = UG.queue(db, UG.run(db, MODEL.desk, 0, 'prorata', []));
  assert.equal(queue.length, rows.length);
  queue.forEach((q, i) => { assert.equal(100 + q.ring, +rows[i][2]); assert.ok(Math.abs(q.v - rows[i][3]) < 0.02); assert.ok(Math.abs(q.perMin - rows[i][7]) < 0.02); });
});

test('no money is created or lost, with or without holds', () => {
  for (const method of ['prorata', 'fifo', 'lifo']) for (const [ring, delay] of MODEL.desk) {
    const free = UG.trace(db, ring, delay + 3600, method), top = [...free.held.keys()].find(a => a !== db.CASH);
    const held = UG.trace(db, ring, delay + 3600, method, [{ id: 1, acct: top, at: delay }]);
    for (const r of [free, held]) assert.ok(Math.abs(sum(r.held) + sum(r.secured) - r.stolen) < 30, `case ${ring}, ${method}`);
  }
});

test('checking payment order removes 8 impossible loops', () => {
  assert.equal(UG.loops(db, true).size, 75);
  assert.equal(UG.loops(db, false).size, 83);
});
