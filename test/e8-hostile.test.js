// E8: robustness and security of the built single-HTML file in hostile environments (Chromium).
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), url = require('url');
const QC = require('../src/quizcore.js');
const H = require('./helpers/browser.js');

let browser;
before(async () => { H.build(); browser = await H.launch(); });
after(async () => { if (browser) await browser.close(); });
const need = t => { if (!browser) { t.skip('Chromium not installed'); return false; } return true; };

const QUESTIONS = JSON.parse(fs.readFileSync(path.join(H.ROOT, 'data', 'questions.json'), 'utf8'));
const QID = (Array.isArray(QUESTIONS) ? QUESTIONS : QUESTIONS.questions)[0].id;

const tour = async page => { for (const r of H.ROUTES) await H.go(page, r); };
const visibleText = page => page.evaluate(() => document.body.innerText.length);
async function openWith(o) {
  const x = await H.open(browser, Object.assign({ viewport: { width: 1024, height: 800 } }, o));
  return x;
}

const THROWING = () => {
  for (const m of ['getItem', 'setItem', 'removeItem', 'key', 'clear']) Storage.prototype[m] = () => { throw new DOMException('blocked', 'SecurityError'); };
  Object.defineProperty(Storage.prototype, 'length', { get() { throw new DOMException('blocked', 'SecurityError'); } });
};
const GETTER_THROWS = () => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }); };
const FULL = () => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; };

for (const [name, init] of [['localStorage methods throw', THROWING], ['localStorage access itself throws', GETTER_THROWS], ['localStorage is full', FULL]]) {
  test(`${name}: every route renders and a quiz answer does not crash`, async t => {
    if (!need(t)) return;
    const { page, context, errors } = await openWith({ init });
    try {
      await tour(page);
      await H.go(page, 'home');
      assert.ok(await visibleText(page) > 100, 'home is empty');
      await page.locator('[data-home="today"]:visible').first().click();
      await page.keyboard.press('1');
      await page.keyboard.press('Enter');
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}

test('file:// works offline with no errors and no network requests', async t => {
  if (!need(t)) return;
  const context = await browser.newContext();
  const external = [], errors = [];
  try {
    await context.route(/^https?:|^wss?:/, r => { external.push(r.request().url()); return r.abort(); });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(url.pathToFileURL(H.DIST).href);
    await page.waitForFunction(() => window.ECGUI && document.querySelector('button'));
    await tour(page);
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
  } finally { await context.close(); }
});

test('zero external requests while visiting every route', async t => {
  if (!need(t)) return;
  const { page, context, requests } = await openWith({ init: H.noTour });
  try {
    await tour(page);
    assert.deepEqual(requests.filter(u => !/^(data|blob):/.test(u) && !/\/favicon\.ico$/.test(u)), []);
  } finally { await context.close(); }
});

test('sandboxed iframe with an artifact-like CSP: renders, no errors, no CSP violations that break it', async t => {
  if (!need(t)) return;
  const context = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  const errors = [];
  const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'";
  try {
    const app = fs.readFileSync(H.DIST, 'utf8');
    await context.route('**/*', r => {
      const u = r.request().url();
      if (u === 'https://host.test/') return r.fulfill({ contentType: 'text/html', body: '<iframe sandbox="allow-scripts" src="https://app.test/" style="width:100%;height:800px"></iframe>' });
      if (u === 'https://app.test/') return r.fulfill({ contentType: 'text/html; charset=utf-8', headers: { 'content-security-policy': csp }, body: app });
      return r.abort();
    });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(m.text()); });
    await page.goto('https://host.test/');
    // the iframe handle gives the child frame directly; no polling of page.frames() (flaky under full-suite load)
    const handle = await page.waitForSelector('iframe', { timeout: 60000 });
    const frame = await handle.contentFrame();
    await frame.waitForURL('https://app.test/', { timeout: 60000 });
    await frame.waitForFunction(() => window.ECGUI && document.querySelector('button'), null, { timeout: 60000 });
    for (const r of H.ROUTES) { await frame.evaluate(h => { location.hash = h; }, r); await page.waitForTimeout(60); }
    assert.ok(await frame.evaluate(() => document.body.innerText.length) > 100);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('artifact host without the downloads capability: export shows a friendly notice', async t => {
  if (!need(t)) return;
  const init = () => { window.claude = { use: () => Promise.reject(new Error('unavailable')) }; localStorage.setItem('ecg.tourDone', 'true'); };
  const { page, context, errors } = await openWith({ init });
  try {
    await page.evaluate(() => window.ECGSave('x.json', '{}', 'application/json'));
    await page.getByText(/Saving files is not available|שמירת קבצים לא זמינה/).first().waitFor({ timeout: 3000 });
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

const b64 = s => 'ECG1.' + Buffer.from(s, 'utf8').toString('base64');
const good = QC.encodeProgress({ quiz: { v: 1, attempts: [{ t: 1, qid: QID, steps: [{ ok: true, kind: 'dx' }] }], sr: {} }, extra: {} });
const BAD = {
  empty: '', garbage: 'hello world', 'wrong version': good.replace('ECG1.', 'ECG0.'), truncated: good.slice(0, Math.floor(good.length / 2)),
  'not JSON': b64('{oops'), 'JSON null': b64('null'), 'no quiz': b64('{"extra":{}}'), 'attempts not a list': b64('{"quiz":{"attempts":5,"sr":{}}}'),
  'null attempt': b64('{"quiz":{"attempts":[null],"sr":{}}}')
};

async function paste(page, code) {
  await H.go(page, 'home');
  await page.locator('[data-sync="paste"]').click();
  await page.locator('#syncIn').fill(code);
  await page.locator('[data-sync="merge"]').click();
}
const seedStore = () => {
  if (localStorage.getItem('ecg.tourDone')) return;
  localStorage.setItem('ecg.tourDone', 'true');
  localStorage.setItem('ecg.quiz', JSON.stringify({ v: 1, attempts: [], sr: {}, examDate: '2026-12-13' }));
};
const snapshot = page => page.evaluate(() => JSON.stringify([localStorage.getItem('ecg.quiz'), localStorage.getItem('ecg.examDate'), localStorage.getItem('ecg.lastSync')]));

test('corrupted / old / truncated progress codes: clear error, data untouched', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await openWith({ init: seedStore });
  try {
    const problems = [];
    for (const [name, code] of Object.entries(BAD)) {
      const before = await snapshot(page);
      await paste(page, code);
      const said = await page.getByText(/does not look like a progress code/).count();
      if (!said) problems.push(`${name}: no error message`);
      if (await snapshot(page) !== before) problems.push(`${name}: data changed`);
      await page.reload(); await page.waitForFunction(() => window.ECGUI && document.querySelector('button'));
    }
    assert.deepEqual(problems, []);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

const X = '"><img src=x onerror="window.__xss=1">';
const xssChecks = {
  'quiz tracker, confusion matrix': { attempts: [{ t: 2, qid: QID, steps: [{ ok: false, kind: 'dx', trueCond: 'af' + X, chosenCond: 'lbbb' + X }], tags: [X] }], sr: {} },
  'home and tracker, ids / step kind / tags / exam date': { attempts: [{ t: 3, qid: X, steps: [{ ok: false, kind: X }], tags: [X] }, { t: 4, qid: QID, steps: [{ ok: true, kind: X, conf: X }], tags: [X] }], sr: { [X]: { n: 1, ok: 0, due: 0, last: 1 } }, examDate: X }
};
const KNOWN_XSS = new Set(); // known XSS gaps (none)

for (const [name, quiz] of Object.entries(xssChecks)) {
  test(`XSS payload in a pasted progress code renders as text: ${name}`, { todo: KNOWN_XSS.has(name) ? 'product bug: unescaped ids in the tracker' : false }, async t => {
    if (!need(t)) return;
    const { page, context } = await openWith({ init: seedStore });
    try {
      await paste(page, QC.encodeProgress({ quiz: Object.assign({ v: 1 }, quiz), extra: { 'ecg.note': X } }));
      for (const r of ['home', 'quiz', 'help']) await H.go(page, r);
      await H.go(page, 'quiz');
      const tracker = page.locator('[data-qgo="tracker"]');
      if (await tracker.count()) await tracker.first().click(); else await H.go(page, 'quiz-tracker');
      await page.locator('.tracker').waitFor({ timeout: 3000 });
      await page.waitForTimeout(200);
      assert.equal(await page.evaluate(() => window.__xss || 0), 0, 'payload executed');
      assert.equal(await page.locator('img[src="x"]').count(), 0, 'payload became an element');
    } finally { await context.close(); }
  });
}
