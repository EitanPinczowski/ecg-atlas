// Content lint: Hebrew wording (ectopic, sine wave) and strict ">" thresholds from the lecture notes
const { test } = require('node:test');
const assert = require('node:assert/strict');
const L = require('../tools/lint-content.js');

const rules = (value, id = 'x') => L.checkWording([{ where: 'test', id, value }]).map(e => e.split(' ')[1]);

test('wording lint flags the bad forms', () => {
  assert.deepEqual(rules({ he: 'מוקד עלייתי חוץ-רחמי' }), ['ectopic-he']);
  assert.deepEqual(rules({ he: 'QRS רחב מאוד ← גל סינוס ← VF' }), ['sine-he']);
  assert.deepEqual(rules({ he: 'דפוס גל ‏סינוס' }), ['sine-he']);
  assert.deepEqual(rules(['סינוס חלק בלי QRS/T נפרדים']), ['sine-he']);
  assert.deepEqual(rules('STE in aVR (≥ 1 mm, ± V1)'), ['avr-strict']);
  assert.deepEqual(rules('עליית ST ב-aVR (≥ 1 מ"מ)'), ['avr-strict']);
  assert.deepEqual(rules('STE aVR ≥ 1 mm'), ['avr-strict']);
  assert.deepEqual(rules('diffuse STD ≥ 0.5 mm in I, II'), ['std-strict']);
  assert.deepEqual(rules('Horizontal/downsloping STD ≥ 0.5 mm'), ['std-strict']);
  assert.deepEqual(rules('Tall R in V1–V2 (R/S ≥ 1)'), ['rs-strict']);
  assert.deepEqual(rules('P ≥ 120 ms, notched'), ['laep-strict']);
  assert.deepEqual(rules('P ‏≥ 120 מ"ש'), ['laep-strict']);
});

test('wording lint accepts the correct forms', () => {
  for (const ok of ['גל סינוסואידלי (sine wave)', 'קצב סינוס', 'STE in aVR > 1 mm', 'aVR ≥ 10 mm', 'STD > 0.5 mm', 'STE ≥ 0.5 mm in V7–V9 (posterior)',
    'Horizontal STD V1–V3 with upright T; STE ≥ 0.5 mm in V7–V9', 'R/S > 1', 'R/S ≥ 1.5', 'P > 120 ms', 'QRS ≥ 120 ms', 'STE ≥ 1 mm in ≥ 2 contiguous leads'])
    assert.deepEqual(rules(ok), [], ok);
  assert.deepEqual(rules('P ≥ 120 ms and > 2.5 mm', 'biatrial'), [], 'biatrial keeps ≥ 120 (AB p.27)');
  assert.deepEqual(rules({ acceptance: ['STD ≥ 0.5 mm'], preset: { note: 'aVR ≥ 1' } }), [], 'engine acceptance checks are not teaching text');
});

const real = () => L.checkWording(L.wordingItems(L.conditions(), L.bank()));
test('content: no sine-wave mistranslation and no "≥" where the notes give ">"', () => {
  assert.deepEqual(real().filter(e => !/^wording ectopic-he /.test(e)), []);
});
test('content: no "חוץ-רחמי" for an ectopic focus', { todo: 'the PAC entry is rewritten on fix/f3 (T3); passes once fix/f3 is merged' }, () => {
  assert.deepEqual(real().filter(e => /^wording ectopic-he /.test(e)), []);
});
