// Shared Playwright harness for the e*.test.js files: builds once, serves the single HTML from a fake https origin.
'use strict';
const path = require('path'), fs = require('fs'), cp = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const DIST = path.join(ROOT, 'dist', 'ecg-study.html');
const URL0 = 'https://ecg.test/';
const ROUTES = ['home', 'atlas-af', 'quiz', 'traps', 'trees', 'sandbox', 'ref', 'terms', 'lab', 'help'];

let built = false;
function build() {
  if (built || process.env.NO_BUILD) return DIST;
  cp.execFileSync(process.execPath, [path.join(ROOT, 'tools', 'build.js')], { cwd: ROOT, stdio: 'pipe' });
  built = true; return DIST;
}
async function launch(engine = 'chromium') {
  const pw = require('playwright');
  try { return await pw[engine].launch(); } catch (e) {
    if (process.env.CI) throw e;
    return null; // browser not installed on this machine
  }
}
// new context + page on the built file; o: context options, plus init (script), hash, clock (Date), html, headers
async function open(browser, o = {}) {
  const { init, initArg, hash = '', clock, headers, ...ctxOpts } = o;
  const context = await browser.newContext(ctxOpts);
  const html = fs.readFileSync(build(), 'utf8');
  const requests = [], errors = [];
  await context.route('**/*', r => {
    const u = r.request().url();
    if (u.split('#')[0] === URL0) return r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', headers, body: html });
    requests.push(u); return r.abort();
  });
  if (init) await context.addInitScript(init, initArg);
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(m.text()); });
  if (clock) await page.clock.install({ time: clock });
  await page.goto(URL0 + (hash ? '#' + hash : ''));
  await page.waitForFunction(() => window.ECGUI && document.querySelector('button'));
  return { context, page, requests, errors };
}
const go = async (page, hash) => { await page.evaluate(h => { location.hash = h; }, hash); await page.evaluate(() => new Promise(r => setTimeout(r, 60))); };
// start every page past the first-run tour
const noTour = () => { try { if (!localStorage.getItem('ecg.tourDone')) localStorage.setItem('ecg.tourDone', 'true'); } catch (e) { /* blocked */ } };

module.exports = { ROOT, DIST, URL0, ROUTES, build, launch, open, go, noTour };
