// F2 UI fixes: C9 text-first race, C15 no-beat tracings, C18 URL hash. Chromium on the built file.
'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers/browser.js');
let browser; after(async () => { if (browser) await browser.close(); });
const get = async () => browser || (browser = await H.launch('chromium'));
const skipTour = () => { try { localStorage.setItem('ecg.lang', '"en"'); } catch (e) { /* blocked */ } };

test('C9 a tap on the tracing within two frames of a condition switch does not throw; tracing-wait never sticks', async t => {
  const b = await get(); if (!b) return t.skip('chromium not installed');
  const { page, errors, context } = await H.open(b, { viewport: { width: 1366, height: 768 }, init: skipTour, hash: 'atlas-af' });
  try {
    await page.waitForSelector('#ecg');
    await page.evaluate(() => new Promise(res => {
      document.body.classList.add('adv');
      window.addEventListener('hashchange', () => {
        // runs right after the app's own route(): the text is painted, the tracing is not (ecg / meas are null)
        const ex = document.querySelector('#extra'), r = ex.getBoundingClientRect();
        ex.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + r.width * 0.4, clientY: r.top + 10 }));
        const st = document.querySelector('[data-stage]'); if (st) st.click(); // a synchronous re-render while the rAFs are pending
        res();
      }, { once: true });
      location.hash = 'atlas-flutter';
    }));
    await page.waitForTimeout(600);
    assert.deepEqual(errors, []);
    assert.equal(await page.evaluate(() => document.querySelector('#atlasView').classList.contains('tracing-wait')), false, 'tracing-wait stuck');
  } finally { await context.close(); }
});

test('C15 a tracing without beats (VF) shows "—" for the rhythm regularity and the axis, not "regular" / "0° normal"', async t => {
  const b = await get(); if (!b) return t.skip('chromium not installed');
  const { page, errors, context } = await H.open(b, { viewport: { width: 1366, height: 768 }, init: skipTour, hash: 'atlas-vf' });
  try {
    await page.waitForFunction(() => document.querySelector('#atlasView') && !document.querySelector('#atlasView').classList.contains('tracing-wait') && /Frontal axis/.test(document.body.innerText + document.body.textContent), null, { timeout: 8000 }).catch(() => {});
    const txt = await page.evaluate(() => { const rows = [...document.querySelectorAll('tr')].filter(r => /Heart rate|Frontal axis/.test(r.textContent)); return rows.map(r => r.textContent.replace(/\s+/g, ' ').trim()); });
    assert.ok(txt.length >= 2, 'measurement rows present: ' + JSON.stringify(txt));
    for (const r of txt) { assert.ok(!/regular|normal|0°/.test(r), r); assert.ok(r.includes('—'), r); }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('C18 the flutter stage "4:1" survives the URL hash; a malformed hash does not throw', async t => {
  const b = await get(); if (!b) return t.skip('chromium not installed');
  const { page, errors, context } = await H.open(b, { viewport: { width: 1366, height: 768 }, init: skipTour, hash: 'atlas-flutter-4:1' });
  try {
    await page.waitForSelector('[data-stage="4:1"].on');
    assert.equal(await page.evaluate(() => location.hash), '#atlas-flutter-4:1');
    for (const h of ['atlas-%E0%A4%A', '%', 'quiz-%', 'atlas-flutter-%zz']) {
      await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(150);
    }
    assert.deepEqual(errors, []);
    assert.equal(await page.evaluate(() => !!document.querySelector('#atlasView, #pageView, #quizView')), true);
  } finally { await context.close(); }
});
