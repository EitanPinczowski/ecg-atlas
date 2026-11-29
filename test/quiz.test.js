// Phase 3: question bank lint + quiz logic (shuffling, proof templating, per-step scoring, spaced repetition, tracker stats, import merge).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const E = require('../src/engine.js'), M = require('../src/measure.js'), QC = require('../src/quizcore.js');
const G = require('../tools/gen-questions.js');
const disk = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'questions.json'), 'utf8')).questions;

test('question bank lint passes (≥45, ≥7/category, ≥12/tier, one correct per step, sources exist, High-yield covered, lecture vignettes)', () => {
  assert.deepEqual(G.problems, []);
});
test('data/questions.json is in sync with the generator', () => {
  assert.equal(JSON.stringify(disk), JSON.stringify(G.all));
});
test('Tier 3 is multi-step; every dx step of an auto Tier-1 item has a look-alike distractor', () => {
  for (const q of disk.filter(q => q.tier === 3)) assert.ok(q.steps.length >= 3, q.id);
  const conds = Object.fromEntries(fs.readdirSync(path.join(__dirname, '..', 'data', 'conditions')).map(f => { const c = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'conditions', f), 'utf8')); return [c.id, c]; }));
  for (const q of disk.filter(q => q.auto)) { const st = q.steps[0], cor = st.options.find(o => o.correct), la = conds[cor.cond].lookAlikes.map(l => l.id); if (la.some(id => conds[id])) assert.ok(st.options.some(o => !o.correct && la.includes(o.cond)), q.id); }
});
test('every question ECG generates, measures and fills its proof templates (5 fresh seeds)', () => {
  E.registerPresets(fs.readdirSync(path.join(__dirname, '..', 'data', 'conditions')).map(f => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'conditions', f), 'utf8'))));
  for (const q of disk) for (let s = 11; s < 16; s++) {
    const m = M.measure(E.generate({ seed: s * 7919, conditions: q.ecg.c }));
    for (const p of q.proof) { const out = QC.fill(p, m); assert.ok(!/\{[A-Z]/.test(out), `${q.id}: unfilled ${out}`); }
  }
});
test('shuffled options keep exactly one correct answer and vary between attempts', () => {
  const q = disk.find(x => x.tier === 3); const a = QC.shuffleOptions(q, 1), b = QC.shuffleOptions(q, 2);
  for (const ord of [a, b]) ord.forEach((o, i) => { assert.equal(new Set(o).size, 4); assert.equal(q.steps[i].options.filter(x => o.includes(x.id) && x.correct).length, 1); });
  let differ = false; for (let s = 1; s < 20; s++) if (JSON.stringify(QC.shuffleOptions(q, s)) !== JSON.stringify(a)) differ = true; assert.ok(differ);
});
test('per-step scoring, SR intervals (short, capped by the exam), weakest-first queue', () => {
  assert.equal(QC.frac([{ ok: true }, { ok: false }, { ok: true }, { ok: true }]), 0.75);
  const now = Date.parse('2026-12-01T10:00:00Z');
  let r = QC.srUpdate(null, 1, now, 11); assert.equal(r.box, 1); assert.equal(r.due - now, 10 * 60e3);
  r = QC.srUpdate(r, 1, now, 11); r = QC.srUpdate(r, 1, now, 11); r = QC.srUpdate(r, 1, now, 11); r = QC.srUpdate(r, 1, now, 11);
  assert.ok(r.due - now <= 11 * 864e5 / 3 + 1, 'never past the exam');
  r = QC.srUpdate(r, 0, now, 11); assert.equal(r.box, 1);
  const qs = [{ id: 'a', category: 'brady', tier: 1, conditions: [] }, { id: 'b', category: 'brady', tier: 1, conditions: [] }, { id: 'c', category: 'brady', tier: 1, conditions: [] }];
  const db = { sr: { a: { box: 1, due: now - 1, n: 4, ok: 4 }, b: { box: 1, due: now - 1, n: 4, ok: 0 }, c: { box: 3, due: now + 864e5, n: 1, ok: 1 } } };
  assert.deepEqual(QC.queue(qs, db, { now }), ['b', 'a']);
});
test('tracker stats: heatmap, hinted vs unaided, calibration, confusion matrix, tags; import merge', () => {
  const qs = [{ id: 'x', category: 'brady', tier: 2 }];
  const at = [{ qid: 'x', t: 1, hints: 0, steps: [{ ok: false, conf: 'sure', trueCond: 'mobitz1', chosenCond: 'mobitz2', kind: 'dx' }], tags: ['trap'] }, { qid: 'x', t: 2, hints: 1, steps: [{ ok: true, conf: 'think', kind: 'dx' }], tags: [] }];
  const st = QC.stats(at, qs);
  assert.deepEqual(st.heat.brady[2], [1, 2]); assert.equal(st.unaided.acc, 0); assert.equal(st.hinted.acc, 1);
  assert.equal(st.calibration.sure.acc, 0); assert.equal(st.confusion.mobitz1.mobitz2, 1); assert.equal(st.tags.trap, 1);
  const m = QC.merge({ attempts: [at[0]], sr: {} }, { attempts: at, sr: { x: { box: 2, last: 5 } } }); assert.equal(m.attempts.length, 2); assert.equal(m.sr.x.box, 2);
  assert.equal(QC.keywords('Wide QRS with concordant STE', ['concordant', 'aVR']).hit.length, 1);
});
