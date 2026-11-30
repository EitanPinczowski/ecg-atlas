// fix/c: Atlas accessibility on every condition page: axe (no serious/critical), one h1, no skipped heading levels,
// visible focus, labelled icon buttons
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const H = require('./helpers/browser.js');

const IDS = JSON.parse(fs.readFileSync(path.join(H.ROOT, 'data', 'conditions.index.json'), 'utf8')).conditions.map(c => c.id);
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
let browser;
before(async () => { H.build(); browser = await H.launch(); });
after(async () => { if (browser) await browser.close(); });
const init = s => { localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.theme', JSON.stringify(s.theme)); localStorage.setItem('ecg.lang', JSON.stringify(s.lang)); };

for (const [theme, lang, width] of [['light', 'en', 390], ['dark', 'he', 1024]]) {
  test(`axe on all Atlas pages (${theme}, ${lang}, ${width} px): no serious or critical issues`, async t => {
    if (!browser) return t.skip('chromium not installed');
    const { page, context } = await H.open(browser, { viewport: { width, height: 900 }, reducedMotion: 'reduce', init, initArg: { theme, lang }, hash: 'atlas-' + IDS[0] });
    try {
      await page.evaluate(AXE);
      const bad = [];
      for (const id of IDS) {
        await H.go(page, 'atlas-' + id);
        const v = await page.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations
          .filter(x => x.impact === 'serious' || x.impact === 'critical').map(x => x.id + ': ' + x.nodes.slice(0, 2).map(n => n.target.join(' ')).join(', ')));
        v.forEach(x => bad.push(id + ' ' + x));
      }
      assert.deepEqual(bad, []);
    } finally { await context.close(); }
  });
}

test('Atlas: one h1, no skipped heading levels, visible focus ring, icon buttons named', async t => {
  if (!browser) return t.skip('chromium not installed');
  const { page, context } = await H.open(browser, { viewport: { width: 1024, height: 900 }, init: H.noTour, hash: 'atlas-stemi_inf_rv' });
  try {
    await page.waitForSelector('#panel h1');
    const r = await page.evaluate(() => {
      const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(h => h.checkVisibility()).map(h => +h.tagName[1]);
      let skip = false; for (let i = 1; i < hs.length; i++) if (hs[i] > hs[i - 1] + 1) skip = true;
      const unnamed = ['bTheme', 'bTs', 'bHelp'].map(id => document.getElementById(id)).filter(b => b && !b.getAttribute('aria-label')).length;
      return { h1: hs.filter(x => x === 1).length, skip, unnamed };
    });
    assert.deepEqual(r, { h1: 1, skip: false, unnamed: 0 });
    for (const sel of ['[data-xtab="quick"]', '#tabs button.on', '#panel button.n']) {
      await page.focus(sel); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
      const ring = await page.evaluate(() => { const e = document.activeElement, cs = getComputedStyle(e); return e.matches(':focus-visible') && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2; });
      assert.ok(ring, 'no visible focus ring on ' + sel);
    }
  } finally { await context.close(); }
});
