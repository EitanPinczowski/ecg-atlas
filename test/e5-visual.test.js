// E5 visual regression: ~25 key screens per device class, ≤0.2% differing pixels.
// Baselines are written only by the release run (UPDATE_BASELINES=1); without a baseline a screen is skipped.
'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const H = require('./helpers/browser.js');
const X = require('./helpers/matrix.js');

const DIR = path.join(__dirname, 'helpers', 'baselines');
const UPDATE = !!process.env.UPDATE_BASELINES;
// Baselines are rendered on the Windows release laptop; Linux CI renders fonts differently, so pixel diffs there are noise.
const OTHER_OS = process.platform !== 'win32' && !UPDATE && !process.env.VISUAL_ANY_OS;
const CLASSES = { phone: 'iPhone 14', tablet: 'iPad 10', desktop: 'laptop 1366' };
const SCREENS = [];
for (const lang of ['he', 'en']) {
  for (const route of ['home', 'atlas-af', 'atlas-normal', 'quiz', 'traps', 'trees', 'ref', 'terms', 'lab', 'help']) SCREENS.push({ route, lang, theme: 'light' });
  SCREENS.push({ route: 'atlas-lbbb', lang, theme: 'light' });
}
for (const route of ['home', 'atlas-af', 'quiz']) SCREENS.push({ route, lang: 'he', theme: 'dark' });

let browser, differ;
after(async () => { if (browser) await browser.close(); });

// deterministic Math.random so quiz seeds and shuffles do not move between runs
const stable = s => {
  let a = 12345; Math.random = () => { a = (a * 48271) % 2147483647; return a / 2147483647; };
  try { localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.lang', JSON.stringify(s.lang)); localStorage.setItem('ecg.theme', JSON.stringify(s.theme)); } catch (e) { /* blocked */ }
};

// fraction of pixels that differ visibly between two PNG buffers, computed in a blank page
async function diff(a, b) {
  if (!differ) differ = await (await browser.newContext()).newPage();
  return differ.evaluate(async ([a, b]) => {
    const load = d => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/png;base64,' + d; });
    const [x, y] = await Promise.all([load(a), load(b)]);
    if (x.width !== y.width || x.height !== y.height) return 1;
    const px = img => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const p = px(x), q = px(y); let n = 0;
    for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 24) n++;
    return n / (p.length / 4);
  }, [a.toString('base64'), b.toString('base64')]);
}

for (const [cls, device] of Object.entries(CLASSES)) for (const sc of SCREENS) {
  const file = path.join(DIR, `${cls}-${sc.route}-${sc.lang}-${sc.theme}.png`);
  test(`visual ${cls} ${sc.route} ${sc.lang} ${sc.theme}`, async t => {
    if (OTHER_OS) return t.skip('baselines are from Windows; visual regression runs on the release laptop');
    if (!UPDATE && !fs.existsSync(file)) return t.skip('no baseline (the release run creates them with UPDATE_BASELINES=1)');
    if (browser === undefined) browser = await H.launch();
    if (!browser) return t.skip('Chromium not installed');
    const o = X.contextOptions('chromium', device, { theme: sc.theme, reducedMotion: 'reduce' });
    o.deviceScaleFactor = 1; // smaller baselines, same layout
    const { page, context } = await H.open(browser, Object.assign(o, { init: stable, initArg: sc, hash: sc.route, clock: new Date('2026-11-29T18:00:00') }));
    try {
      await page.clock.runFor(1000);
      const shot = await page.screenshot({ animations: 'disabled', caret: 'hide' });
      if (UPDATE) { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(file, shot); return; }
      const d = await diff(fs.readFileSync(file), shot);
      if (d > 0.002) { fs.mkdirSync(path.join(DIR, 'diff'), { recursive: true }); fs.writeFileSync(path.join(DIR, 'diff', path.basename(file)), shot); }
      assert.ok(d <= 0.002, `${(d * 100).toFixed(2)}% of pixels differ`);
    } finally { await context.close(); }
  });
}
