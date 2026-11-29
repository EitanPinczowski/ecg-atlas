// Build dist/ecg-study.html and open it headless: every route + every Atlas page must load with no console errors.
// Skips (with a note) when Playwright/Chromium is not installed.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path'), cp = require('child_process'), fs = require('fs');
let pw = null; try { pw = require('playwright'); } catch (e) { /* optional */ }

test('dist builds as one self-contained file (no external scripts/styles)', () => {
  const r = cp.spawnSync(process.execPath, [path.join(__dirname, '..', 'tools', 'build.js')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const html = fs.readFileSync(path.join(__dirname, '..', 'dist', 'ecg-study.html'), 'utf8');
  assert.ok(!/<script[^>]+src=|<link[^>]+href=["']?https?:/i.test(html), 'external resource');
});

test('dist: all routes and all 54 Atlas pages render without console errors', { skip: !pw && 'playwright not installed' }, async () => {
  const conds = fs.readdirSync(path.join(__dirname, '..', 'data', 'conditions')).map(f => f.replace('.json', ''));
  const b = await pw.chromium.launch(); const pg = await b.newPage({ viewport: { width: 1300, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const url = 'file://' + path.join(__dirname, '..', 'dist', 'ecg-study.html');
  const routes = ['#traps', '#trees', '#trees-ste', '#sandbox', '#ref', '#terms', '#quiz', '#quiz-tracker', ...['heart', 'vector', 'ap', 'artifact', 'draw', 'serial', 'teach', 'ready', 'anki'].map(t => '#lab-' + t), ...conds.map(c => '#atlas-' + c)];
  await pg.goto(url + '#atlas-normal'); await pg.waitForTimeout(200);
  for (const h of routes) { await pg.evaluate(x => { location.hash = x; }, h); await pg.waitForTimeout(40); }
  const csv = await pg.evaluate(() => ECGApp.labCsv('all'));
  const lines = csv.trim().split('\n');
  await b.close();
  assert.deepEqual(errs, []);
  assert.ok(/^#separator:Comma/.test(lines[0]) && lines.length > 54 + 250, 'Anki CSV rows ' + lines.length);
  for (const l of lines.slice(3)) assert.equal((l.match(/","/g) || []).length, 2, 'CSV row has 3 quoted fields: ' + l.slice(0, 80));
});

// Group A: home screen, both languages, iPad + phone viewports, extra-large text: no console errors, no horizontal page scroll.
test('dist: home + Hebrew/English + iPad/phone viewports + XL text, no errors, no horizontal page scroll', { skip: !pw && 'playwright not installed' }, async () => {
  const b = await pw.chromium.launch(); const url = 'file://' + path.join(__dirname, '..', 'dist', 'ecg-study.html');
  const errs = [], wide = [];
  const views = [[1024, 768, true], [768, 1024, true], [1366, 1024, true], [390, 844, true], [844, 390, true]];
  for (const lang of ['he', 'en']) for (const [w, h, touch] of views) for (const ts of (w === 390 ? [0, 2] : [0])) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: w < 600 });
    const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(`${lang} ${w}x${h}: ${e.message}`)); pg.on('console', m => { if (m.type() === 'error') errs.push(`${lang} ${w}x${h}: ${m.text()}`); });
    await pg.addInitScript(([l, t]) => { try { localStorage.setItem('ecg.lang', JSON.stringify(l)); localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.ts', String(t)); } catch (e) {} }, [lang, ts]);
    await pg.goto(url); await pg.waitForTimeout(250);
    assert.ok(await pg.$('.hero'), 'home screen is the first screen');
    if (lang === 'he') assert.equal(await pg.evaluate(() => document.documentElement.dir), 'rtl');
    for (const hsh of ['#home', '#atlas-stemi_antsep', '#atlas-af', '#quiz', '#quiz-tracker', '#help', '#traps', '#ref', '#terms']) {
      await pg.evaluate(x => { location.hash = x; }, hsh); await pg.waitForTimeout(120);
      const sw = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (sw > 1) wide.push(`${lang} ${w}x${h} ts${ts} ${hsh}: +${sw}px`);
    }
    await pg.evaluate(() => ECGQuiz.start('today')); await pg.waitForTimeout(200);
    const sw = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (sw > 1) wide.push(`${lang} ${w}x${h} ts${ts} today: +${sw}px`);
    await ctx.close();
  }
  await b.close();
  assert.deepEqual(errs, []); assert.deepEqual(wide, []);
});

test('dist: extension API — a registered route, home card and Hebrew strings render', { skip: !pw && 'playwright not installed' }, async () => {
  const b = await pw.chromium.launch(), pg = await b.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.addInitScript(() => { try { localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.lang', '"he"'); } catch (e) {} });
  await pg.goto('file://' + path.join(__dirname, '..', 'dist', 'ecg-study.html') + '#home'); await pg.waitForTimeout(200);
  await pg.evaluate(() => { ECGUI.registerI18n('he', { 'Dummy page': 'דף בדיקה' }); ECGUI.registerRoute('dummy', el => { el.innerHTML = '<h1 id="dummyok">Dummy page</h1>'; }, { label: 'Dummy page' }); ECGUI.registerHomeCard('dc', () => '<p id="dummycard">card</p>', 5); });
  await pg.waitForTimeout(100);
  assert.ok(await pg.$('#dummycard'), 'home card rendered');
  await pg.evaluate(() => { location.hash = 'dummy'; }); await pg.waitForTimeout(150);
  assert.equal(await pg.textContent('#dummyok'), 'דף בדיקה');
  assert.ok(await pg.$('#views [data-view="dummy"]'), 'nav entry added');
  await b.close(); assert.deepEqual(errs, []);
});
