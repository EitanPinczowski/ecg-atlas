// The first-run tour (v2): every step shows its card, highlights something visible, never scrolls the page sideways,
// works in Chromium and WebKit at phone and laptop size; people who saw the old tour get a "what's new" banner, not a pop-up.
'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers/browser.js');

const browsers = {};
after(async () => { for (const b of Object.values(browsers)) if (b) await b.close(); });
const get = async e => (e in browsers ? browsers[e] : (browsers[e] = await H.launch(e).catch(() => null)));
const he = () => { localStorage.setItem('ecg.lang', '"he"'); };

for (const engine of ['chromium', 'webkit']) for (const [label, viewport] of [['phone', { width: 390, height: 844 }], ['laptop', { width: 1366, height: 768 }]]) {
  test(`tour walks all steps (${engine}, ${label})`, async t => {
    const b = await get(engine); if (!b) return t.skip(engine + ' not installed');
    const { page, errors, context } = await H.open(b, { viewport, init: he, clock: new Date('2026-11-30T10:00:00') });
    await page.waitForSelector('#tour', { timeout: 5000 }); // first visit: the tour starts by itself
    const n = await page.evaluate(() => +document.querySelector('#tour .tstep').textContent.split('/')[1]);
    assert.ok(n >= 8, 'tour has the new steps: ' + n);
    for (let i = 0; i < n; i++) {
      await page.waitForFunction(i => { const s = document.querySelector('#tour .tstep'); return s && s.textContent.trim().startsWith((i + 1) + ' '); }, i, { timeout: 5000 });
      await page.waitForTimeout(250);
      const st = await page.evaluate(() => {
        const hl = document.querySelector('.tourhl'), ov = document.querySelector('#tour'), r = ov.getBoundingClientRect();
        return { hl: !!hl && hl.getClientRects().length > 0, mid: ov.classList.contains('mid'), text: ov.textContent.trim().length,
          inView: r.top >= 0 && r.bottom <= innerHeight + 1, scrollX: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      assert.ok(st.hl || st.mid, `step ${i + 1}: highlights an element or sits mid-screen`);
      assert.ok(st.text > 20, `step ${i + 1}: has text`);
      assert.ok(st.inView, `step ${i + 1}: card fully on screen`);
      assert.ok(st.scrollX <= 1, `step ${i + 1}: no sideways scroll (${st.scrollX}px)`);
      await page.click('#tour [data-tour=next]');
    }
    await page.waitForFunction(() => !document.querySelector('#tour'));
    assert.deepEqual(await page.evaluate(() => [localStorage.getItem('ecg.tourDone'), localStorage.getItem('ecg.tourV')]), ['true', '2']);
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test('someone who saw the old tour gets a small banner, not a forced tour', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const init = () => { localStorage.setItem('ecg.lang', '"he"'); if (!localStorage.getItem('ecg.tourV')) localStorage.setItem('ecg.tourDone', 'true'); };
  const { page, context } = await H.open(b, { init, hash: 'home' });
  await page.waitForTimeout(600);
  assert.equal(await page.$('#tour'), null, 'no automatic tour');
  assert.ok(await page.$('.whatsnew [data-home=tour]'), 'banner with a tour button');
  await page.click('.whatsnew [data-home=tourno]');
  assert.equal(await page.$('.whatsnew'), null, 'banner gone after "Not now"');
  await page.reload(); await page.waitForTimeout(400);
  assert.equal(await page.$('.whatsnew'), null, 'and stays gone');
  await context.close();
});
