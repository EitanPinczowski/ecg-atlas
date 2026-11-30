// Fair options: the length of an option must not give the answer away.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const L = require('../tools/lint-content.js');

const qs = L.bank();
const { errors, stats } = L.fairness(qs);

test('every step: correct option length / mean distractor length is within 0.8-1.25 (en and he)', () => {
  assert.deepEqual(errors.filter(e => /correct\/mean-distractor/.test(e)), []);
});
test('correct option is strictly the longest in <= 35% of steps, bank-wide and per tier (en and he)', () => {
  const bad = Object.entries(stats).filter(([, b]) => b.longest / b.steps > 0.35).map(([k, b]) => `${k}: ${b.longestPct.toFixed(0)}%`);
  assert.deepEqual(bad, []);
});
test('correct option is strictly the shortest in <= 35% of steps, bank-wide and per tier (en and he)', () => {
  const bad = Object.entries(stats).filter(([, b]) => b.shortest / b.steps > 0.35).map(([k, b]) => `${k}: ${b.shortestPct.toFixed(0)}%`);
  assert.deepEqual(bad, []);
});
test('the gate covers every tier in both languages', () => {
  for (const lang of ['en', 'he']) for (const t of [1, 2, 3]) assert.ok(stats[`${lang} T${t}`] && stats[`${lang} T${t}`].steps > 0, `${lang} T${t}`);
  assert.equal(stats['en all'].steps, qs.reduce((n, q) => n + q.steps.length, 0));
});
test('every option has a Hebrew text', () => {
  const miss = [];
  for (const q of qs) q.steps.forEach((s, i) => s.options.forEach(o => { if (!o.text_he) miss.push(`${q.id} s${i + 1} ${o.id}`); }));
  assert.deepEqual(miss, []);
});
