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
  const routes = ['#traps', '#trees', '#trees-ste', '#sandbox', '#ref', '#terms', '#quiz', '#lab', ...conds.map(c => '#atlas-' + c)];
  await pg.goto(url + '#atlas-normal'); await pg.waitForTimeout(200);
  for (const h of routes) { await pg.evaluate(x => { location.hash = x; }, h); await pg.waitForTimeout(40); }
  await b.close();
  assert.deepEqual(errs, []);
});
