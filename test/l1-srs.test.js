'use strict';
const test = require('node:test'), assert = require('node:assert');
const S = require('../src/srs.js');
const MIN = 60e3, DAY = 864e5;
const NOW = new Date('2026-11-20T10:00:00').getTime();
const FAR = { examAt: 0 }; // no exam cap, to check the raw scheduler

test('table: new card, each grade', () => {
  const p = S.preview(S.newCard(), NOW, Object.assign({ id: 'x' }, FAR));
  assert.equal(p[0].delay, 1 * MIN);            // Again → step 1 (1m)
  assert.equal(p[1].delay, 5.5 * MIN);          // Hard → between steps
  assert.equal(p[2].delay, 10 * MIN);           // Good → step 2 (10m)
  assert.ok(p[3].delay >= DAY);                 // Easy → graduates
  const r = S.answer(S.newCard(), 3, NOW, FAR);
  assert.equal(r.card.state, 'learning'); assert.equal(r.card.step, 1); assert.equal(r.card.reps, 1);
});

test('table: learning (last step) → Good graduates, Again restarts', () => {
  const c = S.answer(S.newCard(), 3, NOW, FAR).card, t = NOW + 10 * MIN;
  assert.equal(S.answer(c, 1, t, FAR).card.delay, undefined);
  assert.equal(S.answer(c, 1, t, FAR).card.step, 0);
  assert.equal(S.answer(c, 1, t, FAR).card.due - t, MIN);
  assert.equal(S.answer(c, 2, t, FAR).card.due - t, 10 * MIN);
  const g = S.answer(c, 3, t, FAR).card; assert.equal(g.state, 'review'); assert.ok(g.ivl >= 1);
  assert.ok(S.answer(c, 4, t, FAR).card.ivl > g.ivl);
});

test('table: review → Again is a lapse into relearning; relearning Good returns to review', () => {
  let c = S.answer(S.answer(S.newCard(), 3, NOW, FAR).card, 3, NOW + 10 * MIN, FAR).card;
  const t = c.due, a = S.answer(c, 1, t, FAR).card;
  assert.equal(a.state, 'relearning'); assert.equal(a.lapses, 1); assert.equal(a.due - t, 10 * MIN);
  assert.ok(a.S < c.S);
  const back = S.answer(a, 3, a.due, FAR).card; assert.equal(back.state, 'review'); assert.ok(back.ivl >= 1);
  for (const g of [2, 3, 4]) assert.equal(S.answer(c, g, t, FAR).card.state, 'review');
});

test('table: Hard < Good < Easy on reviews without the exam cap', () => {
  let c = S.answer(S.newCard(), 4, NOW, FAR).card;
  for (let i = 0; i < 4; i++) {
    const p = S.preview(c, c.due, FAR).map(x => x.delay);
    assert.ok(p[0] < p[1] && p[1] < p[2] && p[2] < p[3], JSON.stringify(p));
    c = S.answer(c, 3, c.due, FAR).card;
  }
});

test('retention setting changes intervals and is clamped', () => {
  assert.ok(S.ivlFor(10, 0.8) > S.ivlFor(10, 0.9));
  assert.ok(Math.abs(S.ivlFor(10, 0.9) - 10) < 1e-9);
  assert.equal(S.opts({ retention: 2 }).retention, 0.99);
});

test('daily limits, learning first, last 2 days review only', () => {
  const ids = Array.from({ length: 300 }, (_, i) => 'c' + i), cards = {};
  for (let i = 0; i < 250; i++) cards['c' + i] = Object.assign(S.newCard(), { state: 'review', ivl: 1, S: 1, D: 5, due: NOW - DAY, last: NOW - 2 * DAY });
  cards.c0 = Object.assign(S.newCard(), { state: 'learning', due: NOW - MIN, last: NOW - 2 * MIN, S: 1, D: 5 });
  const q = S.queue(ids, cards, [], NOW, {});
  assert.equal(q.review.length, 200); assert.equal(q.new.length, 40); assert.equal(q.next, 'c0');
  const late = S.EXAM_AT - DAY;
  assert.equal(S.queue(ids, cards, [], late, {}).new.length, 0);
  assert.equal(S.isNewAllowed(late, {}), false);
  const log = Array.from({ length: 15 }, () => ({ t: NOW, from: 'new' }));
  assert.equal(S.queue(ids, cards, log, NOW, {}).new.length, 25);
});

test('suspended cards never appear; forecast spans to the exam', () => {
  const cards = { a: Object.assign(S.newCard(), { state: 'review', due: NOW, suspended: true }), b: Object.assign(S.newCard(), { state: 'review', due: NOW + 2 * DAY }) };
  assert.deepEqual(S.queue(['a', 'b'], cards, [], NOW, {}).review, []);
  const f = S.forecast(cards, NOW, {});
  assert.equal(f.reduce((s, x) => s + x.n, 0), 1);
  assert.equal(f[f.length - 1].day, S.dayKey(S.EXAM_AT, S.opts()));
});

test('load balancer prefers the emptier day; easy days get less', () => {
  const o = S.opts({}); const base = S.balance(10, 'x', NOW, o, {});
  const load = {}; load[S.dayKey(NOW + base * DAY, o)] = 50;
  assert.notEqual(S.balance(10, 'x', NOW, o, load), base);
  const wd = new Date(NOW + base * DAY).getDay();
  const ez = S.opts({ easyDays: [wd] }), fill = {};
  for (let d = 8; d <= 12; d++) fill[S.dayKey(NOW + d * DAY, ez)] = 5;
  assert.notEqual(new Date(NOW + S.balance(10, 'x', NOW, ez, fill) * DAY).getDay(), wd);
});

test('leech tag after 6 lapses', () => {
  let c = Object.assign(S.newCard(), { state: 'review', ivl: 3, S: 3, D: 5, last: NOW - 3 * DAY, due: NOW, lapses: 5 });
  assert.equal(S.answer(c, 1, NOW, FAR).card.leech, true);
});

test('Leitner migration is lossless (counts and last-seen kept)', () => {
  const sr = { q1: { box: 3, due: 111, n: 5, ok: 4, last: 99 }, q2: { box: 1, due: 5, n: 2, ok: 0, last: 3 }, q3: { box: 0, due: 0, n: 0, ok: 0 } };
  const m = S.migrate(sr);
  for (const [k, r] of Object.entries(sr)) { assert.deepEqual(m[k].leitner, r); assert.equal(m[k].reps, r.n); assert.equal(m[k].last, r.last || 0); assert.equal(m[k].reps - m[k].lapses, r.ok); }
  assert.equal(m.q1.state, 'review'); assert.equal(m.q2.state, 'relearning'); assert.equal(m.q3.state, 'new');
  assert.deepEqual(S.migrate(m), m); // idempotent
});

test('quiz grade mapping', () => {
  assert.equal(S.gradeFromQuiz(false, 'sure'), 1); assert.equal(S.gradeFromQuiz(true, 'guess'), 2);
  assert.equal(S.gradeFromQuiz(true, 'think'), 2); assert.equal(S.gradeFromQuiz(true), 3); assert.equal(S.gradeFromQuiz(true, 'sure'), 4);
});

// --- property tests: 10,000 random histories, seeded ---
function history(seed) {
  const r = S.rng(seed), id = 'p' + seed; let now = NOW - Math.floor(r() * 20) * DAY, c = S.newCard();
  const out = []; const n = 1 + Math.floor(r() * 12);
  for (let i = 0; i < n; i++) {
    now = Math.max(now, c.due) + Math.floor(r() * 3 * DAY * r());
    if (now >= S.EXAM_AT) break;
    const g = 1 + Math.floor(r() * 4), res = S.answer(c, g, now, { id, high: r() < 0.3 });
    out.push({ before: c, now, g, after: res.card, id }); c = res.card;
  }
  return out;
}

test('property: 10,000 histories — monotonic in grade, exam cap, no new late, deterministic, undo exact', () => {
  for (let s = 1; s <= 10000; s++) {
    const h = history(s);
    for (const st of h) {
      const o = { id: st.id };
      const d = [1, 2, 3, 4].map(g => S.answer(st.before, g, st.now, o).card.due);
      assert.ok(d[0] <= d[1] && d[1] <= d[2] && d[2] <= d[3], `seed ${s}: ${d}`);
      assert.ok(st.after.due <= S.EXAM_AT, `seed ${s}: due after exam`);
      assert.ok(Number.isFinite(st.after.S) && st.after.D >= 1 && st.after.D <= 10, `seed ${s}: S/D`);
      const snap = JSON.stringify(st.before), u = S.pushUndo([], st.id, st.before, 0);
      const back = S.undo({ [st.id]: st.after }, [{ t: st.now }], u);
      if (st.before.reps) assert.equal(JSON.stringify(back.cards[st.id]), snap); else assert.ok(!(st.id in back.cards));
      assert.equal(JSON.stringify(st.before), snap, 'answer must not mutate');
    }
    if (s % 1000 === 0) assert.deepEqual(history(s), h, `seed ${s}: not deterministic`);
  }
  // nothing new in the last 2 days, for any seeded deck
  const r = S.rng(7);
  for (let i = 0; i < 200; i++) { const t = S.EXAM_AT - Math.floor(r() * 2 * DAY); assert.equal(S.queue(['a', 'b'], {}, [], t, {}).new.length, 0); }
});
