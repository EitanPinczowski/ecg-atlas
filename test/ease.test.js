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

test('write-your-reading: field-by-field scoring (rate ±10%, rhythm, axis ±30°, PR/QRS/QTc ±20 ms or category, findings, dx; Hebrew too)', () => {
  const tr = { hr: 80, pr: 160, qrs: 150, qtc: 470, axis: -45, rhythm: 'sinus', kw: ['LBBB', 'STE', 'discordant'], dx: ['Left bundle branch block', 'LBBB', 'חסם ענף שמאלי'] };
  const a = QC.scoreReading('sinus 84, PR 170, QRS 160 LBBB, axis -30, QTc 480, discordant STE V1-V3', tr);
  assert.deepEqual([a.rate, a.rhythm, a.axis, a.pr, a.qrs, a.qtc, a.findings.ok, a.dx], [true, true, true, true, true, true, true, true]);
  const b = QC.scoreReading('AF 120, PR 250, QRS 90, axis +120, QTc 400', tr);
  assert.deepEqual([b.rate, b.rhythm, b.axis, b.pr, b.qrs, b.qtc, b.dx], [false, false, false, false, false, false, false]);
  const h = QC.scoreReading('סינוס 76, QRS רחב, ציר שמאלי, QT ארוך, עליית ST דיסקורדנטית, חסם ענף שמאלי', tr);
  assert.deepEqual([h.rate, h.rhythm, h.axis, h.qrs, h.qtc, h.findings.ok, h.dx, h.pr], [true, true, true, true, true, true, true, null]);
  assert.equal(QC.rhythmOf(['lbbb', 'af']), 'af'); assert.equal(QC.rhythmOf(['stemi_antsep']), 'sinus');
  assert.equal(QC.scoreReading('no P waves, irregular', { pr: null, kw: [] }).pr, true);
});

test('question bank: hand-written Tier 1 wired in, no lint warnings, coverage minimums', () => {
  const G = require('../tools/gen-questions.js');
  assert.deepEqual(G.problems, []); assert.deepEqual(G.warn, []);
  const t1 = G.all.filter(q => q.tier === 1);
  assert.ok(t1.length >= 12 && t1.every(q => !q.auto && q.hints.length === 3 && q.stem.he && q.steps.every(s => s.ask.he)), 'Tier 1 hand-written, 3 hints, bilingual stem/ask');
  assert.ok(G.all.filter(q => q.tier === 1).every(q => q.chain && q.chain.length === 3), 'causal chain on every Tier-1 item');
});

test('exam 13 Dec 2026: High-yield items get ≥ 3 reviews before the exam; last 2 days are review only', () => {
  assert.equal(QC.EXAM_DEFAULT, '2026-12-13');
  const exam = QC.examAt('2026-12-13'), H = 3600e3;
  for (const start of [exam - 10 * 864e5, exam - 3 * 864e5, exam - 20 * H]) {
    let r = null, t = start, n = 0;
    while (t < exam) { r = QC.srUpdate(r, 1, t, QC.daysLeft('2026-12-13', t), { examAt: exam, high: true }); n++; if (r.due >= exam) break; t = r.due; }
    assert.ok(n >= 3, `only ${n} reviews when first seen ${(exam - start) / H} h before`);
  }
  const yieldOf = () => 'High', sr = { [QS[0].id]: { box: 2, due: 0, n: 1, ok: 1, last: 1 }, [QS[1].id]: { box: 2, due: 0, n: 1, ok: 0, last: 1 } };
  const seenConds = new Set([...QS[0].conditions, ...QS[1].conditions]);
  const t2 = QC.todayQueue(QS, { attempts: [], sr }, { yieldOf, daysLeft: 2, r: QC.rng(3) });
  assert.ok(t2.length > 0 && t2.every(id => sr[id] || QS.find(q => q.id === id).conditions.every(c => seenConds.has(c))), 'no new conditions in the last 2 days');
  const t9 = QC.todayQueue(QS, { attempts: [], sr }, { yieldOf, daysLeft: 9, r: QC.rng(3) });
  assert.ok(t9.some(id => !sr[id]), 'new items earlier on');
});
