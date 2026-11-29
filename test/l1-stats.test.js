'use strict';
const test = require('node:test');
const assert = require('node:assert');
const SRS = require('../src/srs.js');

const day = (y, m, d, h) => new Date(y, m - 1, d, h || 12).getTime();
const logOn = days => days.map(t => ({ t, from: 'review', g: 3 }));

test('heatmap counts per (04:00-rollover) day', () => {
  const hm = SRS.heatmap([{ t: day(2026, 11, 20, 10) }, { t: day(2026, 11, 20, 23) }, { t: day(2026, 11, 21, 2) }, { t: day(2026, 11, 21, 5) }]);
  assert.deepStrictEqual(hm, { 20261120: 3, 20261121: 1 });
});

test('streak: consecutive days, today optional, one freeze per week', () => {
  const now = day(2026, 11, 26); // Thursday
  assert.deepStrictEqual(SRS.streak([], now), { days: 0, freezes: 0 });
  assert.deepStrictEqual(SRS.streak(logOn([day(2026, 11, 24), day(2026, 11, 25), day(2026, 11, 26)]), now), { days: 3, freezes: 0 });
  assert.deepStrictEqual(SRS.streak(logOn([day(2026, 11, 24), day(2026, 11, 25)]), now), { days: 2, freezes: 0 }); // not studied today yet
  // Tue 24 missed, bridged by this week's freeze
  assert.deepStrictEqual(SRS.streak(logOn([day(2026, 11, 22), day(2026, 11, 23), day(2026, 11, 25), day(2026, 11, 26)]), now), { days: 4, freezes: 1 });
  // two misses in the same week → the streak breaks at the second
  assert.deepStrictEqual(SRS.streak(logOn([day(2026, 11, 21), day(2026, 11, 23), day(2026, 11, 26)]), now), { days: 1, freezes: 0 });
});

test('true retention ignores learning-step answers', () => {
  const log = [{ t: 1, from: 'review', g: 3 }, { t: 2, from: 'review', g: 1 }, { t: 3, from: 'learning', g: 1 }, { t: 4, from: 'review', g: 4 }, { t: 5, from: 'review', g: 2 }];
  assert.deepStrictEqual(SRS.trueRetention(log), { n: 4, pct: 75 });
  assert.deepStrictEqual(SRS.trueRetention([]), { n: 0, pct: null });
  assert.deepStrictEqual(SRS.trueRetention(log, 4), { n: 2, pct: 100 });
});

test('search: Hebrew and English, ignores niqqud and case', () => {
  const list = [{ id: 'a', front: { en: 'Left ventricular hypertrophy', he: 'היפרטרופיה של חדר שמאל' }, back: { en: 'LVH', he: 'LVH' } },
    { id: 'b', front: { en: 'Mobitz I', he: 'מוביץ' }, back: { en: 'Wenckebach', he: 'ונקבך' } }];
  assert.deepStrictEqual(SRS.search(list, 'ventricular').map(c => c.id), ['a']);
  assert.deepStrictEqual(SRS.search(list, 'חֶדֶר').map(c => c.id), ['a']);
  assert.deepStrictEqual(SRS.search(list, 'WENCK').map(c => c.id), ['b']);
  assert.deepStrictEqual(SRS.search(list, 'strain', { a: 'strain pattern' }).map(c => c.id), ['a']);
  assert.strictEqual(SRS.search(list, '').length, 2);
});
