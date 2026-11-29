// Group C: real QRS detector, physiological AV-node model under autonomic tone.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const E = require('../src/engine.js'), M = require('../src/measure.js');
E.registerPresets(fs.readdirSync(path.join(__dirname, '..', 'data', 'conditions')).map(f => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'conditions', f), 'utf8'))));

test('QRS detector finds every QRS within ±20 ms with no extra beats (sinus, AF, VT, paced, LBBB, CAVB, hyperK, WPW, noisy)', () => {
  for (const [id, noise] of [['normal'], ['normal', 0.3], ['sinus_tach', 0.3], ['af'], ['af', 0.3], ['vt_mono'], ['vpaced'], ['lbbb'], ['cavb'], ['hyperk'], ['wpw'], ['stemi_antsep']]) {
    for (let s = 1; s <= 12; s++) {
      const e = E.generate({ seed: s * 101, conditions: [id], noise }), d = M.detectQRS(e), ref = e.beats.filter(b => b.q != null && b.q > 0.2 && b.q < e.dur - 0.2);
      for (const b of ref) { const m = d.reduce((a, x) => (Math.abs(x.t - b.q) < Math.abs(a.t - b.q) ? x : a), { t: 1e9 }); assert.ok(Math.abs(m.t - b.q) <= 0.02, `${id}${noise ? ' noisy' : ''} seed ${s}: QRS at ${b.q.toFixed(3)} detected ${m.t.toFixed(3)}`); }
      const extra = d.filter(x => x.t > 0.2 && x.t < e.dur - 0.2 && !ref.some(b => Math.abs(b.q - x.t) < 0.08));
      assert.equal(extra.length, 0, `${id} seed ${s}: extra detections`);
    }
  }
  assert.equal(M.detectQRS(E.generate({ seed: 3, conditions: ['vf'] })).length < 40, true);
});

test('AV-node model: atropine/exercise fix Mobitz I and nodal 2:1 but worsen infra-nodal block; vagal does the opposite', () => {
  const r = (id, k, s, stage) => { const e = E.generate({ seed: s, conditions: [stage ? { id, stage } : id], autonomic: k }); return e.beats.length / e.beats.filter(b => b.q != null).length; };
  for (let s = 1; s <= 15; s++) {
    assert.ok(r('mobitz1', 'atropine', s) < 1.05 && r('mobitz1', null, s) > 1.1, 'mobitz1 atropine → 1:1, seed ' + s);
    assert.ok(r('avb21', 'atropine', s, 'type1') < r('avb21', null, s, 'type1'), 'nodal 2:1 improves, seed ' + s);
    assert.ok(r('avb21', 'atropine', s, 'type2') > r('avb21', null, s, 'type2') + 0.3, 'infra-nodal 2:1 worsens, seed ' + s);
    assert.ok(r('avb21', 'vagal', s, 'type2') < 1.2, 'infra-nodal conducts 1:1 when slower, seed ' + s);
    assert.ok(r('mobitz2', 'vagal', s) < r('mobitz2', null, s), 'mobitz2 vagal, seed ' + s);
  }
  // Wenckebach emerges from the recovery curve: PR lengthens beat to beat before a drop
  const m = E.avModel({ atrial: { rate: 75 }, av: { mode: 'wenckebach', ratio: '4:3', pr0: 180 } }, 0, 0.8), b = [];
  for (let k = 0; k < 12; k++) b.push(m.step(k * 0.8));
  const i = b.findIndex((x, k) => k > 1 && !x.cond && b[k - 1].cond && b[k - 2].cond);
  assert.ok(i > 0 && b[i - 1].pr > b[i - 2].pr, 'PR lengthens before the dropped beat: ' + b.map(x => x.pr || 'x').join(' '));
});

test('readiness = retrievability × unaided accuracy × calibration', () => {
  const QC = require('../src/quizcore.js'), qs = [{ id: 'a', conditions: ['x'] }, { id: 'b', conditions: ['x'] }], now = 1e12;
  assert.equal(QC.readiness({ attempts: [], sr: {} }, qs, 'x', now).score, 0);
  const at = (ok, conf, t) => ({ qid: 'a', t, frac: ok ? 1 : 0, hints: 0, steps: [{ ok, conf }] });
  const db = { attempts: [at(true, 'sure', 1), at(true, 'sure', 2), at(true, 'sure', 3)], sr: { a: { box: 3, last: now - 3600e3, due: now + 3600e3, n: 3, ok: 3 } } };
  const fresh = QC.readiness(db, qs, 'x', now), later = QC.readiness(db, qs, 'x', now + 30 * 864e5);
  assert.ok(fresh.R > 0.9 && fresh.acc === 1 && fresh.cal > 0.98 && fresh.score > 0.88, JSON.stringify(fresh));
  assert.ok(later.R < fresh.R && later.score < fresh.score, 'memory fades after the due time');
  const over = QC.readiness({ attempts: [at(false, 'sure', 1), at(true, 'sure', 2)], sr: db.sr }, qs, 'x', now);
  assert.ok(over.cal < fresh.cal && over.score < fresh.score * 0.6, 'over-confidence and errors lower readiness');
});

test('look-alike morph interpolates parameters and regenerates (normal → LBBB, sinus → AF, inferior STEMI → pericarditis)', () => {
  const qrs = f => M.measure(E.generate({ seed: 5, conditions: ['normal'], blend: { conditions: ['lbbb'], f } })).qrs;
  const q0 = qrs(0), q5 = qrs(0.5), q1 = qrs(1), qb = M.measure(E.generate({ seed: 5, conditions: ['lbbb'] })).qrs;
  assert.ok(q0 < q5 && q5 < q1 && Math.abs(q1 - qb) < 12, `QRS ${q0} → ${q5} → ${q1} (LBBB ${qb})`);
  const a0 = E.generate({ seed: 2, conditions: ['normal'], blend: { conditions: ['af'], f: 0.2 } }), a1 = E.generate({ seed: 2, conditions: ['normal'], blend: { conditions: ['af'], f: 0.8 } });
  assert.equal(a0.rhythm.atrial.type, 'sinus'); assert.equal(a1.rhythm.atrial.type, 'af');
  const st = f => M.measure(E.generate({ seed: 3, conditions: ['stemi_inf_rv'], blend: { conditions: ['pericarditis'], f } })).stMm.aVL;
  assert.ok(st(0) < st(0.5) && st(0.5) < st(1) + 0.3, 'reciprocal aVL depression fades toward pericarditis');
});

test('continuous MI time axis: STE peaks in the first hour, resolves over days; Q waves stay; aneurysm keeps STE', () => {
  for (const [id, l] of [['stemi_antsep', 'V2'], ['stemi_inf_rv', 'III'], ['stemi_antlat', 'V4']]) {
    const st = m => M.measure(E.generateMI({ id, seed: 4, miTime: m })).stMm[l];
    assert.ok(st(60) > 1.5 && st(60) > st(4320) + 1 && st(30240) < 1, `${id}: ST ${st(10)} → ${st(60)} → ${st(4320)} → ${st(30240)}`);
    const e = E.generateMI({ id, seed: 4, miTime: 200 }); assert.ok(e.mi.f > 0 && e.mi.f < 1 && e.mi.from === 'acute' && e.mi.to === 'hours');
  }
  const post = m => M.measure(E.generateMI({ id: 'stemi_post', seed: 4, miTime: m })).stMm.V2;
  assert.ok(post(60) < -1 && post(30240) > post(60) + 1, 'posterior: V1–V3 depression resolves');
  assert.ok(M.measure(E.generateMI({ id: 'stemi_antsep', seed: 4, miTime: 40000, aneurysm: true })).stMm.V2 > 1, 'aneurysm: persistent STE');
});

test('AF f waves: several drifting wavelets, coarsest in V1, lead-dependent and non-repeating; Ashman beats vary', () => {
  const rms = x => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
  const cor = (a, b) => { let sa = 0, sb = 0, sab = 0; for (let i = 0; i < a.length; i++) { sa += a[i] * a[i]; sb += b[i] * b[i]; sab += a[i] * b[i]; } return sab / Math.sqrt(sa * sb); };
  for (let s = 1; s <= 8; s++) {
    const F = E.fWaves(E.rng(s), 5000, 500, 0.06);
    assert.ok(rms(F.V1) >= rms(F.V6) && rms(F.V1) >= rms(F.I), 'V1 coarsest, seed ' + s);
    assert.ok(cor(F.V1, F.II) < 0.97 && cor(F.V1, F.V6) < 0.97, 'different waveform in different leads, seed ' + s);
    const x = F.V1, lagCor = L => cor(x.slice(0, 4000), x.slice(L, 4000 + L));
    assert.ok(Math.max(...[60, 70, 80, 90, 100, 110, 120].map(lagCor)) < 0.9, 'not a fixed periodic wave, seed ' + s);
  }
  const ab = []; for (let s = 1; s <= 200 && ab.length < 6; s++) E.generate({ seed: s, conditions: ['af'] }).beats.filter(b => b.aberrant).forEach(b => ab.push(b));
  assert.ok(ab.length >= 3 && new Set(ab.map(b => b.abDeg.toFixed(2))).size >= 3, 'graded aberrancy');
});
