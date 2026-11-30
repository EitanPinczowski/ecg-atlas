// fix/c: the L2 explanation panel on Atlas condition pages
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const H = require('./helpers/browser.js');

const IDS = fs.readdirSync(path.join(H.ROOT, 'data', 'explain')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
let browser;
before(async () => { H.build(); browser = await H.launch(); });
after(async () => { if (browser) await browser.close(); });

test('every condition page shows analogy, 3 depth tabs, trap card and sources', async t => {
  if (!browser) return t.skip('chromium not installed');
  const { page, context, errors } = await H.open(browser, { init: H.noTour, hash: 'atlas-af' });
  try {
    for (const id of IDS) {
      await H.go(page, 'atlas-' + id);
      const r = await page.evaluate(() => {
        const x = document.querySelector('#panel .xp'); if (!x) return null;
        return { tabs: [...x.querySelectorAll('[role=tab]')].map(b => b.dataset.xtab), sel: x.querySelector('[aria-selected=true]').dataset.xtab,
          analogy: !!x.querySelector('.xp-analogy .xp-t').textContent.trim(), trap: !!x.querySelector('.xp-trap .xp-t').textContent.trim(),
          src: x.querySelectorAll('.xp-panel .chip').length, trapSrc: x.querySelectorAll('.xp-trap .chip').length, panels: x.querySelectorAll('[role=tabpanel]').length };
      });
      assert.ok(r, id + ': no explanation panel');
      assert.deepEqual(r.tabs, ['quick', 'exam', 'deep'], id);
      assert.equal(r.sel, 'quick', id); assert.equal(r.panels, 1, id + ': one panel at a time');
      assert.ok(r.analogy && r.trap && r.src > 0 && (r.trapSrc > 0) === !!(require('../data/explain/' + id + '.json').trap.src || []).length, id + ' ' + JSON.stringify(r));
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('tabs switch the panel, survive a re-render, and work by keyboard', async t => {
  if (!browser) return t.skip('chromium not installed');
  const { page, context } = await H.open(browser, { init: H.noTour, hash: 'atlas-af' });
  try {
    await page.waitForSelector('#panel .xp');
    await page.click('[data-xtab="deep"]');
    const deep = await page.textContent('#xpP-deep');
    const want = require('../data/explain/af.json').deep.en.slice(0, 30);
    assert.ok(deep.includes(want), deep.slice(0, 80));
    await page.evaluate(() => ECGApp.route()); // panel rebuilt by app.js
    assert.equal(await page.getAttribute('#panel .xp [aria-selected=true]', 'data-xtab'), 'deep');
    await page.focus('[data-xtab="deep"]'); await page.keyboard.press('Home');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.xtab), 'quick');
    assert.equal(await page.getAttribute('#panel .xp [aria-selected=true]', 'data-xtab'), 'quick');
  } finally { await context.close(); }
});

test('Hebrew mode: Hebrew labels and Hebrew content', async t => {
  if (!browser) return t.skip('chromium not installed');
  const { page, context } = await H.open(browser, { init: () => { localStorage.setItem('ecg.lang', '"he"'); localStorage.setItem('ecg.tourDone', 'true'); }, hash: 'atlas-af' });
  try {
    await page.waitForSelector('#panel .xp');
    const r = await page.evaluate(() => ({ tabs: [...document.querySelectorAll('#panel .xp [role=tab]')].map(b => b.textContent.trim()), trap: document.querySelector('.xp-trap > b').textContent, body: document.querySelector('.xp-panel .xp-t').lang }));
    assert.deepEqual(r.tabs, ['30 שניות', 'תשובת מבחן', 'לעומק']);
    assert.match(r.trap, /מלכודת נפוצה/); assert.equal(r.body, 'he');
  } finally { await context.close(); }
});

test('the blind case does not give the answer away', async t => {
  if (!browser) return t.skip('chromium not installed');
  const { page, context } = await H.open(browser, { init: H.noTour, hash: 'atlas-af' });
  try {
    await page.waitForSelector('#panel .xp');
    await page.evaluate(() => { ECGApp.S.blind = true; ECGApp.S.blindGuess = null; ECGApp.route(); });
    assert.equal(await page.$('#panel .xp'), null);
  } finally { await context.close(); }
});
