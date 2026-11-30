// E2: engine and measurement accuracy: ground truth, QRS detector, calibration at DPR 1/2/3, calipers vs measure.js.
'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const E = require('../src/engine.js'), M = require('../src/measure.js'), P = require('../src/paper.js');
const { loadConds, SEEDS } = require('./helpers/presets-run.js');
const H = require('./helpers/browser.js');
E.registerPresets(loadConds());

test(`ground truth: measured PR/QRS/QTc/axis vs engine values on sinus presets × ${SEEDS} seeds`, t => {
  const tol = { pr: 10, qrs: 10, qtc: 15, axis: 10, hr: 3 };
  const truth = { pr: e => e.params.pr, qrs: e => e.params.qrsDur, qtc: e => e.params.qtc, axis: e => e.params.axis, hr: e => e.rhythm.atrial.rate };
  const strict = [], report = [];
  for (const id of ['normal', 'sinus_brady', 'sinus_tach', 'avb1', 'lbbb']) {
    const bad = {}, worst = {};
    for (let s = 1; s <= SEEDS; s++) {
      const e = E.generate({ seed: s, conditions: [id] }), m = M.measure(e);
      for (const k of Object.keys(tol)) {
        const want = truth[k](e), got = m[k];
        if (typeof want !== 'number') continue;
        // PR of avb1 comes from the AV model, not params.pr
        if (id === 'avb1' && k === 'pr') continue;
        const d = got == null ? Infinity : Math.abs(got - want);
        worst[k] = Math.max(worst[k] || 0, d);
        if (d > tol[k]) bad[k] = (bad[k] || 0) + 1;
      }
    }
    for (const k of Object.keys(worst)) {
      const rate = (bad[k] || 0) / SEEDS;
      report.push(`${id}.${k}: ${(rate * 100).toFixed(0)}% over ${tol[k]} (max ${worst[k].toFixed(0)})`);
      // No failures allowed for PR / QRS / HR anywhere, nor for anything on the normal heart.
      // (QTc and axis of LBBB are report-only: params.qtc / params.axis are pre-block inputs, not the drawn truth.)
      if ((id === 'normal' || ['pr', 'qrs', 'hr'].includes(k)) && rate > 0) strict.push(report[report.length - 1]);
    }
  }
  report.forEach(l => t.diagnostic(l));
  assert.deepEqual(strict, []);
});

test('QRS detector: sensitivity and PPV ≥99% on ≥2,000 synthetic beats (AF, VT, paced, noisy)', t => {
  const mix = [['af', 0], ['vt_mono', 0], ['vpaced', 0], ['normal', 0.5], ['af', 0.5], ['vt_mono', 0.5], ['vpaced', 0.5], ['sinus_tach', 0.5]];
  let beats = 0, tp = 0, fn = 0, fp = 0;
  for (let s = 1; beats < 2000; s++) {
    for (const [id, noise] of mix) {
      const e = E.generate({ seed: s * 37 + 1, conditions: [id], noise });
      const inWin = x => x > 0.2 && x < e.dur - 0.2;
      const ref = e.beats.filter(b => b.q != null && inWin(b.q)).map(b => b.q), det = M.detectQRS(e).map(d => d.t);
      const used = new Set();
      for (const q of ref) {
        const i = det.findIndex((d, j) => !used.has(j) && Math.abs(d - q) <= 0.075);
        if (i >= 0) { used.add(i); tp++; } else fn++;
      }
      fp += det.filter((d, j) => !used.has(j) && inWin(d) && !ref.some(q => Math.abs(q - d) <= 0.075)).length;
      beats += ref.length;
    }
  }
  const se = tp / (tp + fn), ppv = tp / (tp + fp);
  t.diagnostic(`${beats} beats, sensitivity ${(se * 100).toFixed(2)}%, PPV ${(ppv * 100).toFixed(2)}%`);
  assert.ok(se >= 0.99, `sensitivity ${se}`);
  assert.ok(ppv >= 0.99, `PPV ${ppv}`);
});

test('calibration geometry: 1 mV = 10 mm, 1 s = 25 mm, caliper maths', () => {
  for (const mmPx of [1.2, 3, 4, 5, 9]) {
    const g = P.geom(mmPx);
    assert.ok(Math.abs(g.tToX(1) - 25 * mmPx) < 1e-9);
    assert.ok(Math.abs(g.vToY(1) + 10 * mmPx) < 1e-9);
    const c = P.caliper(0, 25 * mmPx, mmPx);
    assert.ok(Math.abs(c.ms - 1000) < 1e-6 && Math.abs(c.mm - 25) < 1e-6 && Math.abs(c.bpm - 60) < 1e-6);
  }
});

let browser;
const getBrowser = async () => (browser === undefined ? (browser = await H.launch()) : browser);
after(async () => { if (browser) await browser.close(); });

for (const dpr of [1, 2, 3]) {
  test(`browser calibration at DPR ${dpr}: the drawn pulse is 10 mm tall and 5 mm wide`, async t => {
    const b = await getBrowser(); if (!b) return t.skip('Chromium not installed');
    const { page, context, errors } = await H.open(b, { viewport: { width: 1280, height: 900 }, deviceScaleFactor: dpr, init: H.noTour, hash: 'atlas-normal' });
    try {
      await page.waitForFunction(() => { const c = document.querySelector('#ecg'); return c && c.width > 0 && c.clientWidth > 0; });
      const r = await page.evaluate(() => {
        const cv = document.querySelector('#ecg'), lay = ECGPaper.layout();
        const cssW = parseFloat(cv.style.width), cssH = parseFloat(cv.style.height), mmPx = cssW / lay.width;
        const cell = lay.cells[0], k = mmPx * (cv.width / cssW);
        // the calibration pulse starts at x = 2 mm on the baseline of each left-margin cell
        const x0 = Math.floor(0.2 * k), y0 = Math.floor((cell.y - 13) * k), w = Math.ceil(8.8 * k), h = Math.ceil(15 * k);
        const img = cv.getContext('2d').getImageData(x0, y0, w, h).data;
        const css = getComputedStyle(document.documentElement).getPropertyValue('--trace').trim();
        const probe = document.createElement('canvas').getContext('2d'); probe.fillStyle = css; probe.fillRect(0, 0, 1, 1);
        const ink = probe.getImageData(0, 0, 1, 1).data;
        const on = (x, y) => { const i = (y * w + x) * 4; return Math.abs(img[i] - ink[0]) + Math.abs(img[i + 1] - ink[1]) + Math.abs(img[i + 2] - ink[2]) < 90; };
        // vertical edge near x = 2 mm; top edge = the row where the pulse plateau runs
        const col = Math.round(2 * k) - x0;
        let top = Infinity, bot = -Infinity;
        for (let x = col - 1; x <= col + 1; x++) for (let y = 0; y < h; y++) if (on(x, y)) { top = Math.min(top, y); bot = Math.max(bot, y); }
        let left = Infinity, right = -Infinity;
        for (let y = top; y <= top + 2; y++) for (let x = 0; x < w; x++) if (on(x, y)) { left = Math.min(left, x); right = Math.max(right, x); }
        return { ratio: cv.width / cssW, dpr: window.devicePixelRatio, iso: (cssH / lay.height) / mmPx, tall: (bot - top) / k, wide: (right - left) / k };
      });
      assert.equal(r.dpr, dpr);
      assert.ok(Math.abs(r.ratio - dpr) < 0.01, `backing store ratio ${r.ratio}`);
      assert.ok(Math.abs(r.iso - 1) < 0.005, `x/y scale ${r.iso}`);
      assert.ok(Math.abs(r.tall - 10) <= 0.8, `pulse height ${r.tall.toFixed(2)} mm`);
      assert.ok(Math.abs(r.wide - 5) <= 0.8, `pulse width ${r.wide.toFixed(2)} mm`);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });

  test(`browser calipers agree with measure.js within one small box (DPR ${dpr})`, async t => {
    const b = await getBrowser(); if (!b) return t.skip('Chromium not installed');
    const { page, context, errors } = await H.open(b, { viewport: { width: 1280, height: 900 }, deviceScaleFactor: dpr, init: H.noTour, hash: 'atlas-normal' });
    try {
      // the app draws the normal condition with seed 1, morph 1
      const m = M.measure(E.generate({ seed: 1, conditions: ['normal'], morph: 1 }));
      const beats = m.beats.filter(x => x.complete);
      await page.keyboard.press('c');
      await page.locator('#ov').scrollIntoViewIfNeeded();
      const lay = P.layout(), strip = lay.cells.find(c => c.rhythm);
      const box = await page.locator('#ov').boundingBox(), mmPx = box.width / lay.width;
      const y = box.y + strip.y * mmPx;
      const drag = async (t0, t1) => {
        await page.locator('#ov').scrollIntoViewIfNeeded();
        const x = s => box.x + (strip.x + s * P.SPEED) * mmPx;
        await page.mouse.move(x(t0), y); await page.mouse.down(); await page.mouse.move(x(t1), y, { steps: 4 }); await page.mouse.up();
        const txt = await page.locator('#readout').textContent();
        const got = /Calipers:\s*(\d+) ms/.exec(txt);
        assert.ok(got, 'no caliper readout: ' + txt);
        return +got[1];
      };
      const q = beats[1];
      const qrs = await drag(q.on, q.off);
      assert.ok(Math.abs(qrs - m.qrs) <= 40, `QRS calipers ${qrs} vs measured ${m.qrs}`);
      const rr = await drag(beats[1].on, beats[2].on);
      assert.ok(Math.abs(rr - 60000 / m.hr) <= 40, `RR calipers ${rr} vs measured ${(60000 / m.hr).toFixed(0)}`);
      const withPr = beats.find((x, i) => i > 0 && x.pOn != null);
      const pr = await drag(withPr.pOn, withPr.on);
      assert.ok(Math.abs(pr - m.pr) <= 40, `PR calipers ${pr} vs measured ${m.pr}`);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}
