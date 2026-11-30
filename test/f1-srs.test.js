'use strict';
// fix/f1: scheduler and merge fixes (C2 undo by entry, C4 exam cap at the eve, C12 one "last 2 days" boundary,
// C14 per-record merge, C22 undo/quiz/merge interleaving property test).
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/srs.js');
const QC = require('../src/quizcore.js');
const { DAY, MIN } = S;
const at = s => new Date(s).getTime(); // local time, like the device

// ---------------- C2: undo removes its own log entry, never a quiz/merged one ----------------
test('C2: undo after a quiz answer removes only the reviewed entry (not the quiz one)', () => {
  const t0 = at('2026-12-01T10:00:00');
  let cards = {}, log = [], stack = [];
  // review card a
  const r = S.answer(cards.a, 3, t0, { id: 'a', examAt: 0 });
  stack = S.pushUndo(stack, 'a', r.prev, r.log); cards.a = r.card; log = log.concat([r.log]);
  // quiz answers (ECGReview.fromQuiz) append to the log with no undo record
  const q1 = S.answer(cards['q:x'], 1, t0 + MIN, { id: 'q:x', examAt: 0 }), q2 = S.answer(cards['q:y'], 4, t0 + 2 * MIN, { id: 'q:y', examAt: 0 });
  cards['q:x'] = q1.card; cards['q:y'] = q2.card; log = log.concat([Object.assign(q1.log, { src: 'quiz' }), Object.assign(q2.log, { src: 'quiz' })]);
  const u = S.undo(cards, log, stack);
  assert.deepEqual(u.log.map(e => e.id), ['q:x', 'q:y'], 'the two quiz answers survive the undo');
  assert.ok(!('a' in u.cards), 'card a is back to new');
  assert.ok(u.cards['q:x'] && u.cards['q:y']);
});

test('C2: undo after a merge that sorted extra entries in front keeps them', () => {
  const t0 = at('2026-12-01T10:00:00');
  const r = S.answer(undefined, 3, t0, { id: 'a', examAt: 0 });
  const stack = S.pushUndo([], 'a', r.prev, r.log);
  // the log got two older entries merged in from another device (log grows, undo record's old length is stale)
  const log = [{ t: t0 - 5 * MIN, id: 'b', g: 3 }, { t: t0 - 4 * MIN, id: 'c', g: 3 }, r.log];
  const u = S.undo({ a: r.card }, log, stack);
  assert.deepEqual(u.log.map(e => e.id), ['b', 'c']);
});

test('C2: an old-format stack entry (logLen) removes only an entry of that card', () => {
  const log = [{ t: 1, id: 'x' }, { t: 2, id: 'q:z', src: 'quiz' }, { t: 3, id: 'q:w', src: 'quiz' }];
  const u = S.undo({ x: { state: 'review', reps: 1, last: 1 } }, log, [{ id: 'x', prev: S.newCard(), logLen: 0 }]);
  assert.deepEqual(u.log.map(e => e.id), ['q:z', 'q:w']);
});

test('C2: the undo stack is cleared by a merge of review data', () => {
  const a = { cards: {}, log: [], undo: [{ id: 'x', prev: S.newCard(), key: { t: 1, id: 'x' } }] };
  const m = QC.mergeStored('ecg.srs', a, { cards: {}, log: [{ t: 5, id: 'y', g: 3 }], undo: [{ id: 'y' }] });
  assert.deepEqual(m.undo, []);
});

// ---------------- C4: exam cap lands on the eve, spread, and is in the "Due before exam" deck ----------------
test('C4: a long interval graded early December comes back before the exam, not at 08:00 on exam day', () => {
  const examAt = at('2026-12-13T08:00:00'), eve = S.dayStart(examAt, S.opts()) - DAY;
  const now = at('2026-12-05T10:00:00');
  const card = { state: 'review', step: 0, S: 40, D: 4, due: now, last: now - 20 * DAY, reps: 6, lapses: 0, ivl: 20 };
  const r = S.answer(card, 3, now, { id: 'term:x:0:he2en', examAt });
  assert.ok(r.card.due < examAt, 'due before the exam starts');
  assert.ok(r.card.due <= eve, 'due on or before the eve');
  const list = [{ id: 'term:x:0:he2en' }];
  assert.deepEqual(S.deckIds(list, 'exam', { 'term:x:0:he2en': r.card }, now, { examAt }), ['term:x:0:he2en']);
});

test('C4: capped cards are spread over the last days before the exam, not piled on one moment', () => {
  const examAt = at('2026-12-13T08:00:00'), now = at('2026-12-04T09:00:00'), days = new Set();
  for (let i = 0; i < 60; i++) {
    const card = { state: 'review', step: 0, S: 60, D: 4, due: now, last: now - 30 * DAY, reps: 6, lapses: 0, ivl: 30 };
    const r = S.answer(card, 4, now, { id: 'c' + i, examAt });
    assert.ok(r.card.due < examAt && r.card.due > now);
    days.add(S.dayKey(r.card.due, S.opts()));
  }
  assert.ok(days.size >= 2, 'more than one day used: ' + [...days]);
  // the grade order still holds with the cap (Again ≤ Hard ≤ Good ≤ Easy)
  const card = { state: 'review', step: 0, S: 9, D: 5, due: now, last: now - 5 * DAY, reps: 4, lapses: 0, ivl: 5 };
  const d = [1, 2, 3, 4].map(g => S.answer(card, g, now, { id: 'mono', examAt }).card.due);
  assert.ok(d[0] <= d[1] && d[1] <= d[2] && d[2] <= d[3], d.join());
});

test('C4: on the eve itself the cap falls back to the exam start', () => {
  const examAt = at('2026-12-13T08:00:00'), now = at('2026-12-12T20:00:00');
  const card = { state: 'review', step: 0, S: 60, D: 4, due: now, last: now - 30 * DAY, reps: 6, lapses: 0, ivl: 30 };
  const r = S.answer(card, 3, now, { id: 'e', examAt });
  assert.ok(r.card.due > now && r.card.due <= examAt);
});

// ---------------- C12: one calendar-day "last 2 days" boundary ----------------
test('C12: review deck and quiz agree on the last-2-days boundary (calendar day, 11 Dec 00:00)', () => {
  const examAt = at('2026-12-13T08:00:00'), E = '2026-12-13';
  const QS = [{ id: 'q1', tier: 1, category: 'brady', conditions: ['sinus_brady'] }, { id: 'q2', tier: 1, category: 'brady', conditions: ['cavb'] }];
  const yieldOf = () => 'High';
  for (const [t, allowed] of [['2026-12-10T23:30:00', true], ['2026-12-11T00:30:00', false], ['2026-12-11T07:59:00', false], ['2026-12-12T12:00:00', false]]) {
    const now = at(t), d = QC.daysLeft(E, now);
    assert.equal(S.isNewAllowed(now, { examAt }), allowed, 'srs ' + t);
    assert.equal(!QC.reviewOnly(d), allowed, 'quiz ' + t);
    // todayQueue: no unseen question when review-only
    const q = QC.todayQueue(QS, { attempts: [], sr: {} }, { yieldOf, r: QC.rng(1), now, daysLeft: d });
    assert.equal(q.length > 0, allowed, 'todayQueue ' + t);
  }
});

// ---------------- C14: merge per record, newest wins ----------------
test('C14: Hebrew term boxes from the other device are kept when they are newer', () => {
  const t1 = at('2026-12-01T10:00:00'), t2 = at('2026-12-02T10:00:00');
  const here = { 'lbbb:0': { box: 1, due: t1 + 60e3 }, 'af:0': { box: 4, due: t2 + 3 * DAY } };
  const there = { 'lbbb:0': { box: 4, due: t2 + 3 * DAY }, 'af:0': { box: 0, due: t1 }, 'rbbb:1': { box: 2, due: t1 + 600e3 } };
  const m = QC.mergeStored('ecg.terms', here, there);
  assert.equal(m['lbbb:0'].box, 4, 'the newer answer (other device) wins');
  assert.equal(m['af:0'].box, 4, 'the newer answer (this device) wins');
  assert.equal(m['rbbb:1'].box, 2);
  assert.deepEqual(QC.mergeStored('ecg.terms', there, here), m, 'order-independent');
  // an explicit answer time wins over the estimate
  const n = QC.mergeStored('ecg.terms', { k: { box: 4, due: 9e12, t: 5 } }, { k: { box: 0, due: 1, t: 6 } });
  assert.equal(n.k.box, 0);
});

test('C14: suspending a card on one device survives a merge with the same review history', () => {
  const base = { state: 'review', due: 5e12, last: 1e12, reps: 3, lapses: 0, S: 3, D: 5 };
  const susp = Object.assign({}, base, { suspended: true, suspAt: 2e12 }), plain = Object.assign({}, base);
  for (const [a, b] of [[susp, plain], [plain, susp]]) {
    const m = QC.mergeStored('ecg.srs', { cards: { x: a }, log: [] }, { cards: { x: b }, log: [] });
    assert.equal(m.cards.x.suspended, true);
  }
  // un-suspended later on the other device: the later toggle wins, the newer review is kept
  const un = Object.assign({}, base, { suspended: false, suspAt: 3e12, last: 0.5e12, reps: 2 });
  const m = QC.mergeStored('ecg.srs', { cards: { x: susp }, log: [] }, { cards: { x: un }, log: [] });
  assert.equal(m.cards.x.suspended, false); assert.equal(m.cards.x.reps, 3);
  // legacy (no suspAt): a suspension wins over a card that never had the flag, either order
  const leg = Object.assign({}, base, { suspended: true });
  assert.equal(QC.mergeStored('ecg.srs', { cards: { x: leg } }, { cards: { x: plain } }).cards.x.suspended, true);
  assert.equal(QC.mergeStored('ecg.srs', { cards: { x: plain } }, { cards: { x: leg } }).cards.x.suspended, true);
});

// ---------------- C22: property test, reviews + quiz answers + merges + undos interleaved ----------------
test('C22: property: undo never removes a quiz or merged entry; merge clears the stack', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const r = S.rng(seed); let t = at('2026-12-01T09:00:00');
    let st = { cards: {}, log: [], undo: [] }; const expect = []; // expect = the log we should have (by t|id)
    const key = e => e.t + '|' + e.id;
    for (let step = 0; step < 40; step++) {
      t += Math.floor(r() * 30) * MIN + 1000; const k = r();
      if (k < 0.45) { // review
        const id = 'c' + Math.floor(r() * 6), x = S.answer(st.cards[id], 1 + Math.floor(r() * 4), t, { id, examAt: 0 });
        st.undo = S.pushUndo(st.undo, id, x.prev, x.log); st.cards[id] = x.card; st.log = st.log.concat([x.log]); expect.push({ e: x.log, review: true });
      } else if (k < 0.7) { // quiz answer: no undo record
        const id = 'q:' + Math.floor(r() * 4), x = S.answer(st.cards[id], 1 + Math.floor(r() * 4), t, { id, examAt: 0 });
        st.cards[id] = x.card; st.log = st.log.concat([Object.assign(x.log, { src: 'quiz' })]); expect.push({ e: x.log });
      } else if (k < 0.8) { // merge with an older entry from another device
        const e = { t: t - Math.floor(r() * 1e6), id: 'other' + step, g: 3 };
        st = QC.mergeStored('ecg.srs', st, { cards: {}, log: [e], undo: [] }); expect.push({ e });
        assert.deepEqual(st.undo, [], 'merge clears the undo stack');
      } else { // undo
        const u = S.undo(st.cards, st.log, st.undo); if (!u) continue;
        const top = expect.map(x => x.review).lastIndexOf(true);
        const gone = new Set(st.log.map(key)); u.log.forEach(e => gone.delete(key(e)));
        assert.ok(gone.size <= 1, `seed ${seed}: undo removed ${gone.size} entries`);
        for (const g of gone) { const i = expect.findIndex(x => key(x.e) === g); assert.ok(i >= 0 && expect[i].review, `seed ${seed}: undo removed a non-review entry`); expect.splice(i, 1); }
        assert.ok(top >= 0);
        st.cards = u.cards; st.log = u.log; st.undo = u.stack;
      }
      const have = new Set(st.log.map(key));
      for (const x of expect) assert.ok(have.has(key(x.e)), `seed ${seed}: entry lost`);
    }
  }
});
