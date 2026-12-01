// F2 measurement fixes (review 30 Nov): C5 QT / ST against the TP baseline, C22 QTc on presets without QT pathology,
// C6 bifascicular / trifascicular axis, C15 no-beat tracings. Seeds: ECG_SEEDS or 50.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const E = require('../src/engine.js'), M = require('../src/measure.js');
const { loadConds } = require('./helpers/presets-run.js');
E.registerPresets(loadConds());
const SEEDS = +(process.env.ECG_SEEDS || 50);
const gen = (s, c) => E.generate({ seed: s, conditions: [c] });
const sweep = (fn) => { const bad = []; for (let s = 1; s <= SEEDS; s++) { const r = fn(s); if (r) bad.push(`seed ${s}: ${r}`); } return bad; };
const at = (e, l, t) => e.leads[l][Math.max(0, Math.min(e.leads[l].length - 1, Math.round(t * e.fs)))];

// C5: pericarditis has PR depression; QT and ST measured from that depressed PR segment came out long (QTc median 523)
// and ST elevation too large. The engine builds the TP segment at 0 mV, so true ST = the signal at J+20 ms itself.
test('C5 pericarditis: QTc < 440 ms in every seed (QT measured against the TP baseline)', () => {
  const bad = sweep(s => { const m = M.measure(gen(s, 'pericarditis')); return m.qtc < 440 ? null : `QTc ${m.qtc | 0}`; });
  assert.deepEqual(bad, []);
});
test('C5 pericarditis: ST elevation is measured against TP (±0.3 mm of the true J+20 level), not against the depressed PR', () => {
  const bad = sweep(s => {
    const e = gen(s, 'pericarditis'), m = M.measure(e), out = [];
    const bs = m.beats.filter(b => b.complete && !b.ectopic);
    for (const l of ['I', 'II', 'aVF', 'V4', 'V5', 'V6', 'aVR']) {
      const truth = bs.map(b => at(e, l, b.off + 0.02) * 10).sort((a, b) => a - b)[bs.length >> 1];
      if (Math.abs(m.stMm[l] - truth) > 0.3) out.push(`${l} ${m.stMm[l]} vs ${truth.toFixed(2)}`);
    }
    return out.length ? out.join(', ') : null;
  });
  assert.deepEqual(bad, []);
});
test('C5 biatrial / LAE / RAE / apical HCM: QT is not carried into the next P wave (QTc < 440 and within ±25 ms of the engine QTc)', () => {
  const bad = [];
  for (const id of ['biatrial', 'lae', 'rae', 'apical_hcm']) bad.push(...sweep(s => { const e = gen(s, id), m = M.measure(e); return m.qtc < 440 && Math.abs(m.qtc - e.params.qtc) <= 25 ? null : `${id} QTc ${m.qtc | 0} vs ${e.params.qtc | 0}`; }));
  assert.deepEqual(bad, []);
});
// LAE: the long P wave's tail still has slope at the 5% threshold, so the QRS onset used to land inside the P wave (≈ 25 ms early on
// 2 of 50 seeds). The onset is refined past the measured P end; no preset with P waves may measure an onset before its P end.
test('QRS onset is never before the measured P end on any preset with P waves × 30 seeds', () => {
  const bad = [];
  for (const c of loadConds()) {
    for (let s = 1; s <= 30; s++) {
      const e = gen(s, c.id);
      if (!e.beats.some(b => b.p != null && b.q != null)) continue; // AF, flutter, VF, VT, complete AV block: no conducted P waves
      const m = M.measure(e), b = m.beats.find(b => b.pEnd != null && b.on < b.pEnd - 1e-9);
      if (b) bad.push(`${c.id} seed ${s}: onset ${(b.on * 1000) | 0} ms < P end ${(b.pEnd * 1000) | 0} ms`);
    }
  }
  assert.deepEqual(bad, []);
});
test('C5 paced rhythms: T end found (JT-based modified QTc ≤ 440, no runaway into the next beat)', () => {
  const bad = [];
  for (const st of ['vvi', 'aai', 'ddd']) bad.push(...sweep(s => { const e = gen(s, { id: 'vpaced', stage: st }), m = M.measure(e), v = st === 'aai' ? m.qtc : m.qtcMod; return v <= 440 && m.qt < 0.75 * 60000 / m.hr ? null : `${st} QT ${m.qt | 0} QTc ${m.qtc | 0} mod ${m.qtcMod | 0}`; }));
  assert.deepEqual(bad, []);
});

// C22: every preset whose QT is not pathological and whose QRS is narrow must measure a normal QTc (male cut-off 440;
// engine QTc 380–420 for all of them). Excluded and why: tdp (long QT), hypok (U wave fused with T, QU), hyperk (short QT),
// VF (no beats), and wide-QRS presets (QT contains the wide QRS: they are checked with QT − ½QRS below).
const NARROW = ['normal', 'sinus_brady', 'sinus_tach', 'sss', 'avb1', 'mobitz1', 'avb21', 'cavb', 'pac', 'pvc', 'af', 'mat',
  'lahb', 'lphb', 'nstemi', 'stemi_inf_rv', 'stemi_antsep', 'stemi_antlat', 'stemi_ext_ant', 'stemi_post', 'lmca', 'wellens',
  'pericarditis', 'ber', 'brugada', 'old_mi', 'hyperacute', 'rae', 'lae', 'biatrial', 'lvh', 'rvh', 'apical_hcm'];
// Bazett over-corrects above ~140/min (QTc 450–500 for a normal QT): the supraventricular tachycardias are held to Fridericia
const TACHY = ['flutter', 'atrial_tach', 'avnrt', 'avrt_ortho'];
const WIDE = ['lbbb', 'rbbb', 'ivcd', 'bifasc', 'trifasc', 'mobitz2', 'af_bbb', 'svt_aberr', 'wpw', 'af_wpw'];
const WIDE_TACHY = ['avrt_anti', 'vt_mono'];
test(`C22 QTc stays normal (350–440 ms) on every narrow-QRS preset without QT pathology × ${SEEDS} seeds`, () => {
  const all = loadConds().map(c => c.id);
  for (const id of NARROW.concat(WIDE, TACHY, WIDE_TACHY)) assert.ok(all.includes(id), 'unknown preset ' + id);
  const bad = [];
  for (const id of NARROW) bad.push(...sweep(s => { const m = M.measure(gen(s, id)); return m.qtc >= 350 && m.qtc <= 440 ? null : `${id} QTc ${m.qtc | 0} (HR ${m.hr | 0})`; }));
  assert.deepEqual(bad, []);
});
test(`C22 supraventricular tachycardias: Fridericia QTc stays 320–440 ms × ${SEEDS} seeds`, () => {
  const bad = [];
  for (const id of TACHY) bad.push(...sweep(s => { const m = M.measure(gen(s, id)); return m.qtcF >= 320 && m.qtcF <= 440 ? null : `${id} QTcF ${m.qtcF | 0} (HR ${m.hr | 0})`; }));
  assert.deepEqual(bad, []);
});
test(`C22 wide-QRS tachycardias: modified QTc with Fridericia correction stays ≤ 440 ms × ${SEEDS} seeds`, () => {
  const bad = [];
  for (const id of WIDE_TACHY) bad.push(...sweep(s => { const m = M.measure(gen(s, id)), v = (m.qt - 0.5 * m.qrs) / Math.cbrt(60 / m.hr); return v <= 440 ? null : `${id} modified QTcF ${v | 0} (HR ${m.hr | 0})`; }));
  assert.deepEqual(bad, []);
});
test(`C22 wide-QRS presets: modified QTc (QT − ½QRS, Bazett) stays ≤ 440 ms × ${SEEDS} seeds`, () => {
  const bad = [];
  for (const id of WIDE) bad.push(...sweep(s => { const m = M.measure(gen(s, id)); return m.qtcMod <= 440 ? null : `${id} QTc mod ${m.qtcMod | 0} (QT ${m.qt | 0} QRS ${m.qrs} HR ${m.hr | 0})`; }));
  assert.deepEqual(bad, []);
});

// C6: RBBB + LAHB (bifascicular, and trifascicular with long PR) must read as LAD, not "extreme" (T3-COND-TRIFASC key)
test('C6 bifascicular (RBBB + LAHB) and trifascicular axis within −50…−80°', () => {
  const bad = [];
  for (const c of [{ id: 'bifasc', stage: 'rbbb_lahb' }, 'trifasc']) bad.push(...sweep(s => { const a = M.measure(gen(s, c)).axis; return a <= -50 && a >= -80 ? null : `${c.id || c} axis ${a}`; }));
  assert.deepEqual(bad, []);
});

// C15: VF has no beats: R–R regularity and axis are undefined, not "regular" / 0°
test('C15 no-beat tracing (VF): R–R variability and axis are null, not 0', () => {
  for (let s = 1; s <= 5; s++) {
    const m = M.measure(gen(s, 'vf'));
    assert.equal(m.beats.length, 0);
    assert.equal(m.rrCV, null, 'rrCV');
    assert.equal(m.axis, null, 'axis');
    assert.equal(m.hr, null, 'hr');
  }
});
