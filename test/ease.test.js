// Group A: copy/paste progress code round trip + "Today's session" queue.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const QC = require('../src/quizcore.js');
const QS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'questions.json'), 'utf8')).questions;

test('progress code round-trips (Hebrew text included) and merges', () => {
  const db = { v: 1, attempts: [{ qid: QS[0].id, t: 5, steps: [{ ok: true }], frac: 1, reading: 'סינוס 80, PR 160' }], sr: { [QS[0].id]: { box: 2, due: 9, n: 1, ok: 1, last: 5 } }, examDate: '2026-12-12' };
  const code = QC.encodeProgress({ quiz: db, extra: { 'ecg.terms': { a: 1 } } });
  assert.match(code, /^ECG1\.[A-Za-z0-9+/=]+$/);
  const back = QC.decodeProgress('  ' + code.slice(0, 20) + '\n' + code.slice(20) + ' ');
  assert.deepEqual(back.quiz, db); assert.deepEqual(back.extra, { 'ecg.terms': { a: 1 } });
  const merged = QC.merge({ v: 1, attempts: [], sr: {} }, back.quiz);
  assert.equal(merged.attempts.length, 1);
  assert.throws(() => QC.decodeProgress('hello'), /bad-code/);
  assert.throws(() => QC.decodeProgress('ECG1.' + btoa('{"x":1}')), /bad-code/);
});

test("today's session mixes reviews, weak topics and new High-yield items", () => {
  const yieldOf = q => q.yield || (/stemi|hyperk|vt|cavb|af/.test(q.conditions.join()) ? 'High' : 'Med');
  const fresh = QC.todayQueue(QS, { attempts: [], sr: {} }, { yieldOf, r: QC.rng(1) });
  assert.equal(fresh.length, 8); assert.equal(new Set(fresh).size, 8);
  const now = Date.now(), sr = {};
  QS.slice(0, 6).forEach((q, i) => { sr[q.id] = { box: 1, due: now - 1000, n: 2, ok: i % 2, last: now - 5000 }; });
  const t = QC.todayQueue(QS, { attempts: [], sr }, { yieldOf, r: QC.rng(2), now });
  assert.ok(t.filter(id => sr[id]).length >= 3, 'due reviews come first');
  assert.ok(t.some(id => !sr[id] && yieldOf(QS.find(q => q.id === id)) === 'High'), 'a new High-yield item is included');
});
