// E10: the content sign-off sheet and the "Report a problem" button.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), cp = require('child_process'), url = require('url');
const H = require('./helpers/browser.js');

const SHEET = path.join(H.ROOT, 'review', 'high-yield-check.html');
const index = JSON.parse(fs.readFileSync(path.join(H.ROOT, 'data', 'conditions.index.json'), 'utf8')).conditions;
let browser;
before(async () => { H.build(); browser = await H.launch(); });
after(async () => { if (browser) await browser.close(); });
const need = t => { if (!browser) { t.skip('Chromium not installed'); return false; } return true; };

test('review sheet: one row per High-yield condition, ticks persist, ✗ list is copied', async t => {
  cp.execFileSync(process.execPath, [path.join(H.ROOT, 'review', 'gen-high-yield-check.js')], { stdio: 'pipe' });
  const html = fs.readFileSync(SHEET, 'utf8');
  const high = index.filter(c => c.yield === 'High');
  for (const c of high) assert.ok(html.includes(`<tr id="${c.id}">`), 'missing row ' + c.id);
  if (!need(t)) return;
  const context = await browser.newContext();
  try {
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(url.pathToFileURL(SHEET).href);
    await page.locator('.vote button[data-v="no"]').first().click();
    await page.reload();
    assert.equal(await page.locator('.vote button[data-v="no"]').first().getAttribute('aria-pressed'), 'true');
    await page.locator('#copy').click();
    assert.match(await page.locator('#out').inputValue(), /\.(claim|thr)1: \S/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('Report a problem: text carries screen, device, language and version, in he and en', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await H.open(browser, { viewport: { width: 390, height: 844 }, init: H.noTour });
  try {
    await H.go(page, 'atlas-af');
    await page.locator('#bReport').scrollIntoViewIfNeeded();
    await page.locator('#bReport').click();
    const text = await page.locator('.reportbox textarea').inputValue();
    for (const re of [/screen: #atlas-af/, /device: 390×844/, /language: (he|en)/, /version: \S+/, /Mozilla/]) assert.match(text, re);
    await page.evaluate(() => document.documentElement.setAttribute('lang', 'he'));
    await page.waitForFunction(() => document.querySelector('#bReport').textContent === 'דיווח על תקלה');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
