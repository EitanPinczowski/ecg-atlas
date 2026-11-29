// Group C #17: Lab maths — electrode reversals, precordial misplacement, speed/gain, Draw-it scoring, parametric AP, activation front.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const E = require('../src/engine.js'), M = require('../src/measure.js'), LB = require('../src/labmath.js');
E.registerPresets(fs.readdirSync(path.join(__dirname, '..', 'data', 'conditions')).map(f => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'conditions', f), 'utf8'))));
const sum = x => x.reduce((a, v) => a + v, 0), area = (e, l) => sum(e.leads[l]) / e.fs;

test('limb-electrode reversals follow Einthoven (LA↔RA inverts I; RA↔LL inverts II; LA↔LL swaps II/III; RL↔RA flattens II; RL↔LA flattens III)', () => {
  const e = E.generate({ seed: 4, conditions: ['normal'] }), A = k => LB.applyArtifact(e, k);
  const near = (x, y) => Math.abs(x - y) < 1e-4;
  const la = A('rev_la_ra'); assert.ok(near(area(la, 'I'), -area(e, 'I')) && near(area(la, 'II'), area(e, 'III')) && near(area(la, 'aVR'), area(e, 'aVL')));
  const rl = A('rev_ra_ll'); assert.ok(near(area(rl, 'II'), -area(e, 'II')));
  const ll = A('rev_la_ll'); assert.ok(near(area(ll, 'II'), area(e, 'I') + area(e, 'III') - area(e, 'III')) && near(area(ll, 'III'), -area(e, 'III')) && near(area(ll, 'I'), area(e, 'II')));
  const g1 = A('rev_rl_ra'), g2 = A('rev_rl_la'), amp = x => Math.max(...x) - Math.min(...x);
  assert.ok(amp(g1.leads.II) < 1e-6 && amp(g2.leads.III) < 1e-6, 'a lead between the two leg potentials is flat');
  for (const k of Object.keys(LB.SWAP)) { const x = A(k); for (let i = 0; i < x.leads.I.length; i += 97) assert.ok(Math.abs(x.leads.I[i] + x.leads.III[i] - x.leads.II[i]) < 1e-5, k + ': Einthoven I + III = II'); }
});

test('precordial misplacement, wrong speed and gain are detectable', () => {
  const e = E.generate({ seed: 4, conditions: ['normal'] });
  const p = LB.applyArtifact(e, 'precordial'); assert.deepEqual(Array.from(p.leads.V1.slice(0, 50)), Array.from(e.leads.V3.slice(0, 50)));
  const s = LB.applyArtifact(e, 'speed50'); assert.equal(s.speed, 50); assert.ok(M.measure(Object.assign({}, s, { beats: e.beats.map(b => Object.assign({}, b, { q: b.q != null ? b.q * 2 : null, p: b.p != null ? b.p * 2 : null })).filter(b => (b.q || 0) < 9.8) })).qrs > 1.5 * M.measure(e).qrs, 'QRS looks twice as wide');
  const g = LB.applyArtifact(e, 'gain20'); assert.equal(g.gain, 2); assert.ok(Math.abs(Math.max(...g.leads.II) - 2 * Math.max(...e.leads.II)) < 1e-6);
});

test('Draw-it scores shape, amplitude and timing', () => {
  const e = E.generate({ seed: 3, conditions: ['normal'] }), t0 = 1.0, fs = e.fs, x = e.leads.II;
  const exact = [], half = [], late = [];
  for (let i = 0; i <= 100; i++) { const t = t0 + i / 100, v = x[Math.round(t * fs)]; exact.push([t, v]); half.push([t, v / 2]); late.push([t, x[Math.round(Math.max(0, t - 0.08) * fs)]]); }
  const a = LB.drawScore(exact, x, fs, t0), b = LB.drawScore(half, x, fs, t0), c = LB.drawScore(late, x, fs, t0);
  assert.ok(a.total > 0.95, JSON.stringify(a)); assert.ok(b.shape > 0.95 && b.amp < 0.6, 'amplitude error is scored ' + JSON.stringify(b)); assert.ok(c.timing < a.timing - 0.4, 'timing error is scored ' + JSON.stringify(c));
});

test('parametric AP: K⁺ and ischaemia drive RMP, upstroke and duration (lecture values)', () => {
  const n = LB.apModel({ k: 4 }), lo = LB.apModel({ k: 2.5 }), hi = LB.apModel({ k: 7 }), is = LB.apModel({ k: 4, isch: 1 });
  assert.ok(Math.abs(n.rmp + 90) < 1 && Math.abs(lo.rmp + 100) < 4 && Math.abs(hi.rmp + 75) < 2 && Math.abs(is.rmp + 70) < 1);
  assert.ok(hi.peak < n.peak - 15 && hi.up > n.up && hi.re < n.re * 0.8, 'hyperK: small slow upstroke, short AP');
  assert.ok(lo.re > n.re * 1.2 && lo.u, 'hypoK: long phase 3 + U');
  assert.ok(is.re < n.re && is.plat < n.plat, 'ischaemia: short AP, low plateau');
  assert.equal(n.phases.length, 5);
});

test('activation front moves along the conduction path', () => {
  const poly = [[0, 0], [10, 0], [10, 10]];
  assert.deepEqual(LB.pointAlong(poly, 0), [0, 0]); assert.deepEqual(LB.pointAlong(poly, 0.5), [10, 0]); assert.deepEqual(LB.pointAlong(poly, 1), [10, 10]);
});
