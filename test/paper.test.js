// Calibration (1 mV = 10 mm, 1 s = 25 mm at the rendered pixel scale) and caliper ↔ measure agreement.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const P = require('../src/paper.js'), E = require('../src/engine.js'), M = require('../src/measure.js');
const dir = path.join(__dirname, '..', 'data', 'conditions');
E.registerPresets(fs.readdirSync(dir).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))));

// Fake 2D context recording path vertices in device pixels (after ctx.scale(dpr)).
function fakeCtx(dpr) {
  const pts = []; let k = dpr;
  return { pts, scale: s => { k *= s; }, beginPath() { pts.length = 0; }, moveTo: (x, y) => pts.push([x * k, y * k]), lineTo: (x, y) => pts.push([x * k, y * k]),
    stroke() {}, fill() {}, arc() {}, setLineDash() {}, fillRect() {}, fillText() {} };
}

for (const mmPx of [3, 3.78, 4.5]) for (const dpr of [1, 1.5, 2]) {
  test(`calibration pulse mmPx=${mmPx} dpr=${dpr}`, () => {
    const ctx = fakeCtx(dpr), r = P.drawCal(ctx, 2, 20, mmPx, '#000');
    const ys = ctx.pts.map(p => p[1]), xs = ctx.pts.map(p => p[0]);
    const h = Math.max(...ys) - Math.min(...ys);
    assert.ok(Math.abs(h - 10 * mmPx * dpr) < 1e-6, `1 mV = ${h} device px, want ${10 * mmPx * dpr}`);
    assert.ok(Math.abs((xs[4] - xs[1]) - 0.2 * 25 * mmPx * dpr) < 1e-6, '200 ms width');
    assert.equal(r.h, -10 * mmPx);
  });
}

test('trace: 1 s spans 25 mm and 1 mV spans 10 mm in device pixels', () => {
  const fs_ = 500, x = new Float32Array(fs_ * 3); for (let i = 0; i < x.length; i++) x[i] = i / fs_; // ramp 1 mV/s
  for (const [mmPx, dpr] of [[3.78, 1], [4, 2]]) {
    const ctx = fakeCtx(dpr); P.drawTrace(ctx, x, fs_, { x: 0, y: 50, t0: 0, t1: 2 }, mmPx, { color: '#000' });
    const a = ctx.pts[0], b = ctx.pts[fs_];
    assert.ok(Math.abs((b[0] - a[0]) - 25 * mmPx * dpr) < 1e-6, '1 s');
    assert.ok(Math.abs((a[1] - b[1]) - 10 * mmPx * dpr) < 1e-3, '1 mV');
  }
});

test('calipers agree with measure.js within one small box (40 ms) across presets and seeds', () => {
  const bad = [];
  for (const c of [[], ['mobitz1'], ['af'], ['lbbb'], ['stemi_inf_rv'], [{ id: 'hyperk', stage: 'mild' }]]) for (let s = 1; s <= 20; s++) {
    const m = M.measure(E.generate({ seed: s, conditions: c }));
    for (const [mmPx, dpr] of [[3.2, 1], [3.78, 1.25], [4.4, 2]]) {
      const g = P.geom(mmPx), X = t => P.snap(g.tToX(t), dpr);
      const b0 = m.beats[1], b1 = m.beats[2], cal = P.caliper(X(b0.on), X(b1.on), mmPx);
      if (Math.abs(cal.ms - (b1.on - b0.on) * 1000) > 40) bad.push(`RR ${JSON.stringify(c)} s${s}`);
      if (Math.abs(P.caliper(X(b0.on), X(b0.off), mmPx).ms - b0.qrs) > 40) bad.push(`QRS s${s}`);
      if (Math.abs(P.caliper(X(b0.on), X(b0.tEnd), mmPx).ms - b0.qt) > 40) bad.push(`QT s${s}`);
      if (Math.abs(cal.bpm - 60000 / ((b1.on - b0.on) * 1000)) > 6) bad.push(`bpm s${s}`);
    }
  }
  assert.equal(bad.length, 0, bad.slice(0, 5).join(', '));
});

test('engine determinism and Einthoven (I + III = II)', () => {
  const a = E.generate({ seed: 9, conditions: ['stemi_inf_rv'] }), b = E.generate({ seed: 9, conditions: ['stemi_inf_rv'] });
  assert.deepEqual(Array.from(a.leads.V4R.slice(0, 500)), Array.from(b.leads.V4R.slice(0, 500)));
  for (let i = 0; i < a.leads.II.length; i += 7) assert.ok(Math.abs(a.leads.I[i] + a.leads.III[i] - a.leads.II[i]) < 1e-5);
});
