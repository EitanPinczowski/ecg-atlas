// fix/b: one calendar-day exam counter + a lossless two-device merge of the progress code.
const test = require('node:test'), assert = require('node:assert');
const QC = require('../src/quizcore.js');
const at = s => new Date(s).getTime(); // local time, like the device

test('day counter counts calendar days and changes at midnight, not at 08:00', () => {
  const E = '2026-12-13';
  for (const t of ['T00:01:00', 'T07:59:00', 'T08:01:00', 'T23:59:00']) assert.strictEqual(QC.daysLeft(E, at('2026-11-30' + t)), 13, t);
  assert.strictEqual(QC.daysLeft(E, at('2026-12-12T00:00:30')), 1);
  assert.strictEqual(QC.daysLeft(E, at('2026-12-12T23:59:00')), 1);
  assert.strictEqual(QC.daysLeft(E, at('2026-12-13T07:00:00')), 0);
  assert.strictEqual(QC.daysLeft(E, at('2026-12-13T20:00:00')), 0);
  assert.strictEqual(QC.daysLeft(E, at('2026-12-14T00:10:00')), -1);
  // across a month and a DST-free span, any time of day gives the same number
  for (let h = 0; h < 24; h++) assert.strictEqual(QC.daysLeft('2027-01-05', new Date(2026, 11, 20, h, 30).getTime()), 16);
});

test('counter text is the same wording everywhere, Hebrew and English', () => {
  assert.strictEqual(QC.countdownText(13, true), 'עוד 13 ימים למבחן');
  assert.strictEqual(QC.countdownText(13, false), '13 days to the exam');
  assert.strictEqual(QC.countdownText(1, true), 'המבחן מחר');
  assert.strictEqual(QC.countdownText(0, true), 'המבחן היום');
  assert.strictEqual(QC.countdownText(-2, true), 'תאריך המבחן עבר');
});

test('exam date from a pasted code: a date set by hand wins over a default, then the newer one wins', () => {
  const D = QC.EXAM_DEFAULT;
  assert.strictEqual(QC.pickExamDate({ date: '2026-12-14', set: true, at: 5 }, { date: '2026-12-12' }), '2026-12-14'); // old code, 12 Dec default
  assert.strictEqual(QC.pickExamDate({ date: D }, { date: '2026-12-14', set: true, at: 9 }), '2026-12-14');
  assert.strictEqual(QC.pickExamDate({ date: '2026-12-14', set: true, at: 9 }, { date: '2026-12-15', set: true, at: 3 }), '2026-12-14');
  assert.strictEqual(QC.pickExamDate({ date: '2026-12-14', set: true, at: 3 }, { date: '2026-12-15', set: true, at: 9 }), '2026-12-15');
  assert.strictEqual(QC.pickExamDate({ date: D }, {}), D);
});

// two devices, each with its own review history
const card = (last, reps, extra) => Object.assign({ state: 'review', due: last + 864e5, last, reps, lapses: 0, S: 3, D: 5 }, extra);
const devA = { cards: { a: card(100, 2), both: card(500, 4) }, log: [{ t: 100, id: 'a', g: 3 }, { t: 500, id: 'both', g: 3 }], undo: [{ id: 'a' }], notes: { a: 'mine A' }, mine: [{ id: 1, front: 'x', back: 'y' }], settings: { newPerDay: 15 } };
const devB = { cards: { b: card(200, 1), both: card(900, 5) }, log: [{ t: 200, id: 'b', g: 4 }, { t: 900, id: 'both', g: 2 }, { t: 500, id: 'both', g: 3 }], undo: [], notes: { b: 'mine B' }, mine: [{ id: 2, front: 'p', back: 'q' }], settings: { newPerDay: 30 } };

test('review cards from both devices survive a merge (the morning-summary bug)', () => {
  const m = QC.mergeStored('ecg.srs', devA, devB);
  assert.deepStrictEqual(Object.keys(m.cards).sort(), ['a', 'b', 'both']);
  assert.strictEqual(m.cards.both.last, 900, 'the newer review of a shared card wins');
  assert.deepStrictEqual(m.log.map(e => e.t), [100, 200, 500, 900], 'logs unioned, no duplicates, in time order');
  assert.deepStrictEqual(m.notes, { a: 'mine A', b: 'mine B' });
  assert.strictEqual(m.mine.length, 2);
  assert.strictEqual(m.settings.newPerDay, 15, 'this device keeps its own settings');
  assert.deepStrictEqual(m.undo, [], 'a merge clears the undo stack (fix/f1 C2)');
});

test('merge is idempotent and order-independent for cards and logs', () => {
  const ab = QC.mergeStored('ecg.srs', devA, devB), ba = QC.mergeStored('ecg.srs', devB, devA);
  assert.deepStrictEqual(ab.cards, ba.cards);
  assert.deepStrictEqual(ab.log, ba.log);
  assert.deepStrictEqual(QC.mergeStored('ecg.srs', ab, devB), ab);
  assert.deepStrictEqual(QC.mergeStored('ecg.srs', ab, ab), ab);
});

test('other stored values merge deeply without losing entries', () => {
  assert.deepStrictEqual(QC.mergeStored('ecg.mock', [{ t: 1, score: 5 }], [{ t: 1, score: 5 }, { t: 2, score: 7 }]), [{ t: 1, score: 5 }, { t: 2, score: 7 }]);
  assert.deepStrictEqual(QC.mergeStored('ecg.flags', { x: { a: 1 } }, { x: { b: 2 }, y: 1 }), { x: { a: 1, b: 2 }, y: 1 });
  assert.strictEqual(QC.mergeStored('ecg.theme', 'dark', 'light'), 'dark');
  assert.deepStrictEqual(QC.mergeStored('ecg.srs', null, devB), devB);
});

test('a full progress code round trip keeps both devices\' history', () => {
  const code = QC.encodeProgress({ quiz: { v: 1, attempts: [], sr: {}, examDate: '2026-12-13' }, extra: { 'ecg.srs': devB }, at: 1 });
  const x = QC.decodeProgress(code), m = QC.mergeStored('ecg.srs', devA, x.extra['ecg.srs']);
  assert.strictEqual(Object.keys(m.cards).length, 3);
});
