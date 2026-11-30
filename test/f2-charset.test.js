// C1: the offline file must declare its charset itself. A file:// page has no Content-Type header; WebKit/Safari then decodes it
// as windows-1252, the script hits a SyntaxError and the app never starts. The shared test harness serves a utf-8 header, so
// this test opens the BUILT file through a real file:// URL.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const H = require('./helpers/browser.js');
const DIST = H.build();

test('C1 template: <meta charset="utf-8"> is the first thing in the built file, inside the first 1024 bytes', () => {
  const html = fs.readFileSync(DIST, 'utf8');
  assert.ok(/^\s*<meta charset="utf-8">/i.test(html), 'built file starts with the charset meta');
  assert.ok(html.indexOf('<meta charset') < 1024);
});

for (const engine of ['webkit', 'chromium']) test(`C1 file:// URL in ${engine}: app starts, Hebrew renders, charset UTF-8`, async t => {
  const b = await H.launch(engine); if (!b) return t.skip(engine + ' not installed');
  try {
    const ctx = await b.newContext(), page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.addInitScript(() => { try { localStorage.setItem('ecg.lang', '"he"'); } catch (e) { /* storage blocked */ } });
    await page.goto(pathToFileURL(DIST).href);
    await page.waitForFunction(() => window.ECGUI && document.querySelector('button'), null, { timeout: 15000 });
    const r = await page.evaluate(() => ({ cs: document.characterSet, text: document.body.innerText }));
    assert.equal(r.cs, 'UTF-8');
    assert.ok(/[֐-׿]{3,}/.test(r.text), 'Hebrew text rendered');
    assert.ok(!/[ÃÂ×]{2}|â€|×©|×ª/.test(r.text), 'no mojibake');
    assert.deepEqual(errors, []);
  } finally { await b.close(); }
});
