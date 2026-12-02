// Agent J (pure logic, no browser): one definition of "today's cards", the weak-subject picker, no Tier 3 first, the mistakes deck.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const SRS = require('../src/srs.js'), QC = require('../src/quizcore.js');

const DAY = 864e5, NOW = new Date('2026-12-02T15:00:00').getTime();
const O = { examAt: new Date('2026-12-13T08:00:00').getTime() };
// 60 new cards, 30 review cards due today, 5 learning cards due today
function deck() {
  const ids = [], cards = {};
  for (let i = 0; i < 60; i++) ids.push('n' + i);
  for (let i = 0; i < 30; i++) { ids.push('r' + i); cards['r' + i] = Object.assign(SRS.newCard(), { state: 'review', due: NOW - 1000 * i, last: NOW - 5 * DAY, S: 5, D: 5, ivl: 5, reps: 3 }); }
  for (let i = 0; i < 5; i++) { ids.push('l' + i); cards['l' + i] = Object.assign(SRS.newCard(), { state: 'learning', due: NOW - 1000, last: NOW - 1000, S: 1, D: 5, reps: 1 }); }
  return { ids, cards };
}

test('todayCounts: new cards are capped at the plan size, reviews at reviewsPerDay, learning cards are never capped', () => {
  const { ids, cards } = deck();
  let t = SRS.todayCounts(ids, cards, [], NOW, O);
  assert.equal(t.new, SRS.PLAN_NEW); assert.equal(t.learning, 5); assert.equal(t.review, 30);
  assert.equal(t.due, 35); assert.equal(t.total, 35 + SRS.PLAN_NEW); assert.equal(t.backlog, 35);
  assert.ok(t.minutes >= 1);
  t = SRS.todayCounts(ids, cards, [], NOW, Object.assign({ reviewsPerDay: 10 }, O)); // the catch-up cap
  assert.equal(t.review, 10); assert.equal(t.due, 15); assert.equal(t.backlog, 35, 'the backlog ignores the cap');
  t = SRS.todayCounts(ids, cards, [], NOW, Object.assign({ newPerDay: 4 }, O));
  assert.equal(t.new, 4, 'a lower newPerDay wins');
});

test('todayCounts: what was done today is subtracted, and the last days allow no new cards', () => {
  const { ids, cards } = deck();
  const log = []; for (let i = 0; i < 6; i++) log.push({ t: NOW - 1000, id: 'x' + i, g: 3, from: 'new', to: 'learning' });
  assert.equal(SRS.todayCounts(ids, cards, log, NOW, O).new, SRS.PLAN_NEW - 6);
  const eve = new Date('2026-12-12T15:00:00').getTime();
  assert.equal(SRS.todayCounts(ids, cards, [], eve, O).new, 0);
});

test('todayCounts equals the queue the Cards tab serves (same ids, same options)', () => {
  const { ids, cards } = deck();
  const t = SRS.todayCounts(ids, cards, [], NOW, O), q = SRS.queue(ids, cards, [], NOW, SRS.planOpts(O));
  assert.deepEqual([t.new, t.learning, t.review], [q.counts.new, q.counts.learning, q.counts.review]);
});

const QS = [
  { id: 'a1', category: 'brady', tier: 1, steps: [{}] }, { id: 'a2', category: 'brady', tier: 1, steps: [{}] },
  { id: 'a3', category: 'brady', tier: 2, steps: [{}] }, { id: 'b1', category: 'ischemia', tier: 1, steps: [{}] },
  { id: 'b2', category: 'ischemia', tier: 1, steps: [{}] }, { id: 'b3', category: 'ischemia', tier: 2, steps: [{}] }
];
const att = (qid, ok) => ({ qid, t: 1, steps: [{ ok }] });

test('weakCategory: the lowest accuracy with at least 3 answers; null without data', () => {
  assert.equal(QC.weakCategory([], QS), null);
  assert.equal(QC.weakCategory([att('a1', true), att('a2', false)], QS), null, 'two answers are not enough');
  const w = QC.weakCategory([att('a1', true), att('a2', true), att('a3', true), att('b1', false), att('b2', true), att('b3', false)], QS);
  assert.equal(w.cat, 'ischemia'); assert.ok(Math.abs(w.acc - 1 / 3) < 1e-9);
});

test('pickNewCondition: highest yield in the weakest subject; list order without data', () => {
  const order = ['n1', 'n2', 'n3', 'n4'], cat = { n1: 'brady', n2: 'brady', n3: 'ischemia', n4: 'ischemia' }, lvl = { n1: 'High', n2: 'High', n3: 'Med', n4: 'High' };
  const base = { order, cat: id => cat[id], level: id => lvl[id], skip: () => false };
  assert.equal(QC.pickNewCondition(Object.assign({}, base, { weakCat: null })), 'n1', 'no data: list order');
  assert.equal(QC.pickNewCondition(Object.assign({}, base, { weakCat: 'ischemia' })), 'n4', 'weak subject, highest yield first');
  assert.equal(QC.pickNewCondition(Object.assign({}, base, { weakCat: 'ischemia', skip: id => id === 'n4' })), 'n3');
  assert.equal(QC.pickNewCondition(Object.assign({}, base, { weakCat: 'ischemia', skip: id => cat[id] === 'ischemia' })), 'n1', 'nothing left there: the rest in list order');
  assert.equal(QC.pickNewCondition(Object.assign({}, base, { skip: () => true })), null);
});

test('noTier3First: positions 1-3 are never Tier 3 while a lower tier exists; nothing is lost', () => {
  const tier = { a: 3, b: 3, c: 3, d: 1, e: 2, f: 3, g: 1 };
  const out = QC.noTier3First(['a', 'b', 'c', 'd', 'e', 'f', 'g'], id => tier[id], 3);
  assert.deepEqual(out.slice().sort(), ['a', 'b', 'c', 'd', 'e', 'f', 'g']);
  assert.ok(out.slice(0, 3).every(id => tier[id] !== 3), out.join());
  assert.deepEqual(QC.noTier3First(['d', 'e', 'a'], id => tier[id], 3), ['d', 'e', 'a'], 'already fine: untouched');
  assert.deepEqual(QC.noTier3First(['a', 'b'], id => tier[id], 3), ['a', 'b'], 'only Tier 3 left: kept');
  for (let s = 1; s <= 200; s++) { // random lists
    const r = SRS.rng(s), ids = Array.from({ length: 10 }, (_, i) => 'q' + i), tr = {}; ids.forEach(i => (tr[i] = 1 + Math.floor(r() * 3)));
    const o = QC.noTier3First(ids, id => tr[id], 3), others = ids.filter(i => tr[i] !== 3).length;
    assert.equal(o.length, ids.length);
    assert.ok(o.slice(0, Math.min(3, others)).every(id => tr[id] !== 3));
  }
});

test('mistakes deck: cards of the mistake conditions, never quiz-case, terms or own cards', () => {
  const list = [
    { id: 'e1', cond: 'af', type: 'ecg', level: 1 }, { id: 'e2', cond: 'af', type: 'cloze', level: 1 }, { id: 'e3', cond: 'af', type: 'trap', level: 2 }, { id: 'e4', cond: 'af', type: 'why', level: 3 },
    { id: 'q:X', cond: 'af', type: 'quiz', level: 3 }, { id: 't1', cond: 'af', type: 'term', deck: 'terms', level: 1 }, { id: 'o1', cond: 'lbbb', type: 'cloze', level: 1 }, { id: 'o2', cond: 'rbbb', type: 'cloze', level: 1 }
  ];
  const ids = SRS.deckIds(list, 'mistakes', {}, NOW, Object.assign({ mistakeConds: ['af', 'af', 'lbbb'] }, O));
  assert.deepEqual(ids, ['e1', 'e2', 'e3', 'o1']);
  assert.deepEqual(SRS.deckIds(list, 'mistakes', {}, NOW, O), [], 'no open mistakes: an empty deck');
  assert.ok(!ids.some(id => /^q:/.test(id)));
});
