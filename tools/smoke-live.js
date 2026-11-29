// E9 post-publish smoke test of the LIVE shared link: home screen + one quiz item + version tag.
//   node tools/smoke-live.js [url]      exit 0 = ok, 1 = rollback
// The version tag is <meta name="ecg-version" content="…">; it is compared with the one in dist/.
'use strict';
const fs = require('fs'), path = require('path');
const URL0 = process.argv[2] || 'https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr';
const dist = path.join(__dirname, '..', 'dist', 'ecg-study.html');
const tag = html => (/<meta name="ecg-version" content="([^"]+)"/.exec(html) || [])[1];
const want = fs.existsSync(dist) ? tag(fs.readFileSync(dist, 'utf8')) : undefined;

// the app may be the page itself or inside the host's (nested) iframe
async function appFrame(page) {
  for (let i = 0; i < 120; i++) {
    for (const f of page.frames()) if (await f.evaluate(() => !!(window.ECGUI && document.querySelector('button'))).catch(() => false)) return f;
    await page.waitForTimeout(500);
  }
  throw new Error('the app did not appear within 60 s (title: ' + await page.title() + ')');
}

async function check(pw, engine, device) {
  const browser = await pw[engine].launch();
  try {
    const context = await browser.newContext(device);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const f = await appFrame(page);
    const skip = f.locator('#tour [data-tour="skip"]');
    if (await skip.waitFor({ timeout: 3000 }).then(() => true, () => false)) await skip.click();
    await f.evaluate(() => { location.hash = 'home'; });
    await f.locator('.hero:visible').first().waitFor();
    await f.locator('.hero:visible').first().click();
    await f.locator('#quizView .qopt, #quizView #qReading').first().waitFor();
    const live = await f.evaluate(() => { const m = document.querySelector('meta[name="ecg-version"]'); return m ? m.content : undefined; });
    if (want && live !== want) throw new Error(`version tag: live ${live}, dist ${want}`);
    if (!want) console.log('note: dist/ has no ecg-version tag; version not checked');
    if (errors.length) throw new Error('page errors: ' + errors.join(' | '));
  } finally { await browser.close(); }
}

(async () => {
  const pw = require('playwright');
  const runs = [['webkit', pw.devices['iPhone 14'], 'WebKit iPhone'], ['chromium', { viewport: { width: 1366, height: 768 } }, 'Chromium desktop']];
  let bad = 0;
  for (const [engine, device, name] of runs) {
    try { await check(pw, engine, device); console.log('ok   ' + name); }
    catch (e) { bad++; console.log('FAIL ' + name + ': ' + e.message.split('\n')[0]); }
  }
  process.exit(bad ? 1 : 0);
})();
