// fix/c: Atlas tracings are cached per generation options (condition, stage, morph, seed): a revisit does not regenerate
// or re-measure. Caliper legs are grab handles.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers/browser.js');

let browser;
before(async () => { H.build(); browser = await H.launch(); });
after(async () => { if (browser) await browser.close(); });
const settle = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30)))));

test('revisiting an Atlas page reuses the cached tracing and measurement', async t => {
  if (!browser) return t.skip('chromium not installed');
  const { page, context, errors } = await H.open(browser, { init: H.noTour, hash: 'atlas-af' });
  try {
    for (const h of ['atlas-lbbb', 'atlas-af']) { await H.go(page, h); await settle(page); }
    const s0 = await page.evaluate(() => Object.assign({}, ECGAtlasFix.stats));
    await H.go(page, 'atlas-lbbb'); await settle(page);
    const s = await page.evaluate(() => Object.assign({}, ECGAtlasFix.stats));
    assert.equal(s.genMiss, s0.genMiss, 'generate() ran again for a cached page');
    assert.ok(s.genHit > s0.genHit && s.measHit > s0.measHit, JSON.stringify(s));
    await page.evaluate(() => { ECGApp.S.seed += 1; ECGApp.route(); }); // a new example is a new tracing
    await settle(page);
    assert.ok((await page.evaluate(() => ECGAtlasFix.stats.genMiss)) > s.genMiss);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('unseeded or noisy generation is never cached', async t => {
  if (!browser) return t.skip('chromium not installed');
  const { page, context } = await H.open(browser, { init: H.noTour, hash: 'atlas-af' });
  try {
    const r = await page.evaluate(() => {
      const g = o => ECGEngine.generate(o);
      return [g({ conditions: ['af'] }) === g({ conditions: ['af'] }), g({ seed: 5, conditions: ['af'], noise: 0.5 }) === g({ seed: 5, conditions: ['af'], noise: 0.5 }), g({ seed: 5, conditions: ['af'] }) === g({ seed: 5, conditions: ['af'] })];
    });
    assert.deepEqual(r, [false, false, true]);
  } finally { await context.close(); }
});

test('caliper legs are 44 px grab handles for a finger: dragging near a leg moves only that leg', async t => {
  if (!browser) return t.skip('chromium not installed');
  const { page, context } = await H.open(browser, { viewport: { width: 1280, height: 900 }, hasTouch: true, init: H.noTour, hash: 'atlas-normal' });
  try {
    await page.waitForFunction(() => document.querySelector('#ov').clientWidth > 0);
    await page.evaluate(() => document.querySelector('#paperwrap').scrollIntoView());
    const box = await page.evaluate(() => { ECGApp.S.tool = 'cal'; ECGApp.S.cal = { x1: 200, x2: 300, y: 40 }; ECGApp.drawAll(); const r = document.querySelector('#ov').getBoundingClientRect(); return { x: r.left, y: r.top }; });
    const cdp = await context.newCDPSession(page);
    const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x: box.x + x, y: box.y + 40, id: 1 }] });
    const swipe = async (a, b) => { await touch('touchStart', a); for (let i = 1; i <= 4; i++) await touch('touchMove', a + (b - a) * i / 4); await touch('touchEnd'); };
    await swipe(318, 360);
    const cal = await page.evaluate(() => ECGApp.S.cal);
    assert.equal(cal.x1, 200); assert.ok(Math.abs(cal.x2 - 342) <= 1, JSON.stringify(cal));
    await swipe(600, 650);
    assert.ok(Math.abs((await page.evaluate(() => ECGApp.S.cal.x1)) - 600) <= 1, 'far from the legs a new caliper starts');
  } finally { await context.close(); }
});
