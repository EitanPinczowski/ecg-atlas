'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const SRS = require('../src/srs.js');

const DD = path.join(__dirname, '..', 'data', 'conditions');
const conditions = fs.readdirSync(DD).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(DD, f), 'utf8')));
const T0 = new Date('2026-11-20T10:00:00').getTime();

test('6 lapses → leech tag', () => {
  let c = SRS.newCard(), t = T0;
  c = SRS.answer(c, 4, t, { id: 'x' }).card; // straight to review
  for (let i = 0; i < 6; i++) {
    t = Math.max(t + 60e3, c.due); c = SRS.answer(c, 1, t, { id: 'x' }).card; assert.strictEqual(!!c.leech, i === 5, 'lapse ' + (i + 1));
    t = Math.max(t + 60e3, c.due); c = SRS.answer(c, 3, t, { id: 'x' }).card;
    if (c.state !== 'review') { t = Math.max(t + 60e3, c.due); c = SRS.answer(c, 4, t, { id: 'x' }).card; }
  }
  assert.deepStrictEqual(SRS.leeches({ x: c, y: SRS.newCard() }), ['x']);
});

test('contrast drill: 4 distinct options with the target, confusion first', () => {
  const d = SRS.contrastDrill('mobitz1', conditions, { mobitz1: { pvc: 3 } }, SRS.rng(1));
  assert.strictEqual(d.options.length, 4); assert.strictEqual(new Set(d.options).size, 4);
  assert.ok(d.options.includes('mobitz1') && d.options.includes('pvc'));
  assert.ok(d.options.includes('mobitz2')); // first look-alike
  assert.ok(d.tells.mobitz2);
  const d2 = SRS.contrastDrill('mobitz1', conditions, {}, SRS.rng(1));
  assert.deepStrictEqual(d2.options.slice().sort(), ['avb21', 'mobitz1', 'mobitz2', 'pac'].sort());
  assert.strictEqual(SRS.contrastDrill('nope', conditions, {}), null);
});

test('cram: only the last 3 days; weakest and high-yield first', () => {
  const ex = SRS.EXAM_AT;
  assert.ok(SRS.isCram(ex - 2 * SRS.DAY)); assert.ok(!SRS.isCram(ex - 4 * SRS.DAY)); assert.ok(!SRS.isCram(ex + 1));
  const now = ex - 2 * SRS.DAY, mk = (S, ago) => Object.assign(SRS.newCard(), { state: 'review', S, D: 5, last: now - ago * SRS.DAY, due: now + SRS.DAY });
  const st = { a: mk(10, 1), b: mk(1, 5), c: mk(5, 2), n: SRS.newCard(), s: Object.assign(mk(1, 9), { suspended: true }) };
  assert.deepStrictEqual(SRS.cramQueue(Object.keys(st), st, now), ['b', 'c', 'a']);
  assert.deepStrictEqual(SRS.cramQueue(Object.keys(st), st, now, id => id === 'a'), ['a', 'b', 'c']);
  st.c.lapses = 2; // missed cards first
  assert.deepStrictEqual(SRS.cramQueue(Object.keys(st), st, now, id => id === 'a'), ['c', 'a', 'b']);
});
