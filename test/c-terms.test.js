// fix/c: the flashcard screen (#terms) in Hebrew, front and back of a card
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers/browser.js');

const OK = new Set('PR QRS QT QTc ST STEMI AV AF VT WPW LBBB RBBB ECG English BR TA AB HS'.split(' '));
let browser;
before(async () => { H.build(); browser = await H.launch(); });
after(async () => { if (browser) await browser.close(); });
const stray = page => page.evaluate(() => {
  const out = [], w = document.createTreeWalker(document.querySelector('#pageView'), NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const el = n.parentElement; if (el.closest('.he,[lang=he],.chip,option:not(:checked),[data-noi18n]') || !el.getClientRects().length) continue;
    // the card face itself is the English term being learned
    if (el.closest('#termFlip > span:not(.legend)')) continue;
    out.push(...(n.nodeValue.match(/[A-Za-z]{3,}/g) || [])); }
  return out;
});

test('flashcard screen is fully Hebrew in Hebrew mode (front and back)', async t => {
  if (!browser) return t.skip('chromium not installed');
  const { page, context, errors } = await H.open(browser, { init: () => { localStorage.setItem('ecg.lang', '"he"'); localStorage.setItem('ecg.tourDone', 'true'); }, hash: 'terms' });
  try {
    await page.waitForSelector('#termFlip');
    assert.equal(await page.textContent('.terms h1'), 'מונחים מההרצאות');
    let w = (await stray(page)).filter(x => !OK.has(x)); assert.deepEqual(w, [], 'front');
    await page.click('#termFlip');
    await page.waitForSelector('[data-tgrade]');
    w = (await stray(page)).filter(x => !OK.has(x)); assert.deepEqual(w, [], 'back');
    assert.match(await page.textContent('[data-tgrade="1"]'), /טוב/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
