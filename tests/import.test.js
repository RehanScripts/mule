// Checks file import and the audit log seal.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), crypto = require('node:crypto');
const src = fs.readFileSync(path.join(__dirname, '../web/src/import.js'), 'utf8');
vm.runInThisContext(src + '\nObject.assign(globalThis, { readLedger, sha256, seal, checkLog });');

test('reads the sample payments file', () => {
  const o = readLedger(fs.readFileSync(path.join(__dirname, '../web/data/sample_payments.csv'), 'utf8'), 'sample.csv');
  assert.equal(o.read, 293); assert.equal(o.bad.length, 0); assert.equal(o.reported.length, 4);
});

test('skips bad rows and cleans unsafe account names', () => {
  const o = readLedger('time,from,to,amount\n2026-12-01 10:00,A<b>,B,100\nxx,B,C,5\n2026-12-01 11:00,B,C,-3\n', 'x.csv');
  assert.equal(o.read, 1); assert.equal(o.bad.length, 2); assert.ok(!o.names.some(n => /[<>]/.test(n)));
});

test('explains missing columns', () => assert.throws(() => readLedger('a,b\n1,2\n', 'x.csv'), /Missing columns/));

test('SHA-256 matches the Node implementation', () => {
  for (const s of ['', 'abc', 'a'.repeat(55), 'a'.repeat(64), '₹4,72,366 held '.repeat(40)]) assert.equal(sha256(s), crypto.createHash('sha256').update(s).digest('hex'));
});

test('a changed log entry is found', () => {
  const log = []; for (let i = 0; i < 4; i++) { const l = { t: i, role: 'Analyst', act: 'Hold requested', obj: 'Case ' + i, detail: '' }; l.h = seal(log.at(-1)?.h || '', l); log.push(l); }
  assert.equal(checkLog(log), -1); log[2].detail = 'edited'; assert.equal(checkLog(log), 2);
});
