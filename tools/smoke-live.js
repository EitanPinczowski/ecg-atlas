// E9 post-publish smoke test of the LIVE shared link: home screen + one quiz item + version tag.
//   node tools/smoke-live.js [url]
//   exit 0 = ok, 1 = real app failure (rollback), 2 = inconclusive (bot check / interstitial, or playwright or a browser
//   that cannot be loaded or launched here: that says nothing about the live app, so it must never trigger a rollback)
// The version tag is <meta name="ecg-version" content="…">; it is compared with the one in dist/.
'use strict';
const fs = require('fs'), path = require('path');
const URL0 = process.argv[2] || 'https://claude.ai/artifact/4B4h8Kmy4oLuKxj9WtBqkr';
const dist = path.join(__dirname, '..', 'dist', 'ecg-study.html');
const tag = html => (/<meta name="ecg-version" content="([^"]+)"/.exec(html) || [])[1];
const want = fs.existsSync(dist) ? tag(fs.readFileSync(dist, 'utf8')) : undefined;

class Inconclusive extends Error {}
// the host's bot check ("Just a moment...", challenge iframe, cf-* markers) instead of the app
async function hostCheck(page) {
  return page.evaluate(() => {
    const t = (document.title || '') + ' ' + ((document.body && document.body.innerText) || '').slice(0, 2000);
    if (/just a moment|checking your browser|verify you are human|attention required/i.test(t)) return true;
    if (document.querySelector('iframe[src*="challenges.cloudflare.com"], iframe[title*="challenge" i], #challenge-form, #cf-challenge-running, [id^="cf-"], [class*="cf-chl"], script[src*="/cdn-cgi/challenge-platform"]')) return !window.ECGUI;
    return false;
  }).catch(() => false);
}

// the app may be the page itself or inside the host's (nested) iframe
async function appFrame(page) {
  for (let i = 0; i < 120; i++) {
    for (const f of page.frames()) if (await f.evaluate(() => !!(window.ECGUI && document.querySelector('button'))).catch(() => false)) return f;
    if (i % 4 === 3 && await hostCheck(page)) throw new Inconclusive('host check page ("Just a moment...") instead of the app');
    await page.waitForTimeout(500);
  }
  if (await hostCheck(page)) throw new Inconclusive('host check page instead of the app');
  throw new Error('the app did not appear within 60 s (title: ' + await page.title() + ')');
}

async function check(pw, engine, device) {
  let browser; try { browser = await pw[engine].launch(); } catch (e) { throw new Inconclusive('cannot launch ' + engine + ': ' + String(e.message).split('\n')[0]); }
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
    await f.locator('#rvCard, #quizView .qopt, #quizView #qReading').first().waitFor();
    const live = await f.evaluate(() => { const m = document.querySelector('meta[name="ecg-version"]'); return m ? m.content : undefined; });
    if (want && live !== want) throw new Error(`version tag: live ${live}, dist ${want}`);
    if (!want) console.log('note: dist/ has no ecg-version tag; version not checked');
    if (errors.length) throw new Error('page errors: ' + errors.join(' | '));
  } finally { await browser.close(); }
}

(async () => {
  let pw; try { pw = require(process.env.SMOKE_PW_MODULE || 'playwright'); } catch (e) { console.log('INCONCLUSIVE playwright is not installed: ' + String(e.message).split('\n')[0]); process.exit(2); }
  const runs = [['webkit', pw.devices['iPhone 14'], 'WebKit iPhone'], ['chromium', { viewport: { width: 1366, height: 768 } }, 'Chromium desktop']];
  let bad = 0, inc = 0;
  for (const [engine, device, name] of runs) {
    try { await check(pw, engine, device); console.log('ok   ' + name); }
    catch (e) {
      // a host bot check only makes the desktop run inconclusive; WebKit iPhone must really pass
      if (e instanceof Inconclusive && (engine !== 'webkit' || /^cannot launch/.test(e.message))) { inc++; console.log('INCONCLUSIVE ' + name + ': ' + e.message.split('\n')[0]); }
      else { bad++; console.log('FAIL ' + name + ': ' + e.message.split('\n')[0]); }
    }
  }
  process.exit(bad ? 1 : inc ? 2 : 0);
})();
