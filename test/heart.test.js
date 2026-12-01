// Clickable heart-territory diagram: walls respond to mouse and keyboard on #ref and on an ischemia Atlas page, in English and Hebrew.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers/browser.js');

const WALLS = {
  septal: ['V1, V2', 'LAD'], anterior: ['V3, V4 (V1–V4)', 'LAD'], lateral: ['I, aVL (high) · V5, V6 (low)', 'LCx / diagonals'],
  inferior: ['II, III, aVF', 'RCA (≈80%) or LCx'], rv: ['V4R (V3R–V6R)', 'proximal RCA'], posterior: ['V7–V9; mirror in V1–V3', 'LCx (or RCA)']
};
const NAMES_EN = { septal: 'Septal', anterior: 'Anterior', lateral: 'Lateral', inferior: 'Inferior', rv: 'Right ventricle', posterior: 'Posterior (behind)' };
const HASHES = ['ref', 'atlas-stemi_antsep'];
const browsers = {};
before(async () => { H.build(); for (const e of ['chromium', 'webkit']) browsers[e] = await H.launch(e); });
after(async () => { for (const b of Object.values(browsers)) if (b) await b.close(); });
const init = lang => { localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.lang', JSON.stringify(lang)); };
const box = page => page.locator('.heartbox').first().locator('> div').last();

// a viewport point that really hits the wall (so labels or neighbouring walls on top would make the test fail)
async function clickWall(page, k) {
  const pt = await page.evaluate(key => {
    const w = document.querySelector(`.heartbox [data-terr="${key}"]`); w.scrollIntoView({ block: 'center' });
    const r = w.getBoundingClientRect();
    for (let y = r.top + 1; y < r.bottom; y += 2) for (let x = r.left + 1; x < r.right; x += 2) { const hit = (a, b) => { const e = document.elementFromPoint(a, b); return !!e && e.closest('[data-terr]') === w; };
      if ([[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([dx, dy]) => hit(x + dx, y + dy))) return { x, y }; }
    return null;
  }, k);
  assert.ok(pt, `wall ${k} has a hittable point`);
  await page.mouse.click(pt.x, pt.y);
}

for (const engine of ['chromium', 'webkit']) for (const width of [390, 1366]) for (const hash of HASHES) {
  test(`heart walls respond to click and keyboard: ${engine} ${width}px #${hash}`, async t => {
    const browser = browsers[engine]; if (!browser) return t.skip(engine + ' not installed');
    const { page, context, errors } = await H.open(browser, { viewport: { width, height: 900 }, init, initArg: 'en', hash });
    try {
      await page.waitForSelector('.heartbox [data-terr]');
      for (const [k, [leads, art]] of Object.entries(WALLS)) {
        await clickWall(page, k);
        const txt = await box(page).innerText();
        assert.ok(txt.includes(NAMES_EN[k]), `${k}: name in "${txt}"`);
        assert.ok(txt.includes('Leads: ' + leads), `${k}: leads in "${txt}"`);
        assert.ok(txt.includes('Artery: ' + art), `${k}: artery in "${txt}"`);
        assert.equal(await page.locator('.heartbox [data-terr].on').count(), 1);
      }
      // keyboard: focus a wall, Enter (and Space) select it
      for (const [key, k] of [['Enter', 'lateral'], [' ', 'septal']]) {
        await page.locator(`.heartbox [data-terr="${k}"]`).focus();
        await page.keyboard.press(key);
        const txt = await box(page).innerText();
        assert.ok(txt.includes('Leads: ' + WALLS[k][0]), `${k} via "${key}": "${txt}"`);
      }
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });

  test(`heart labels are Hebrew in Hebrew mode: ${engine} ${width}px #${hash}`, async t => {
    const browser = browsers[engine]; if (!browser) return t.skip(engine + ' not installed');
    const { page, context, errors } = await H.open(browser, { viewport: { width, height: 900 }, init, initArg: 'he', hash });
    try {
      await page.waitForSelector('.heartbox [data-terr]');
      assert.match(await box(page).innerText(), /[֐-׿]/, 'prompt is Hebrew');
      assert.ok(!/Click a wall/.test(await box(page).innerText()));
      for (const k of Object.keys(WALLS)) {
        await clickWall(page, k);
        const txt = await box(page).innerText();
        assert.ok(txt.includes('חיבורים:') && txt.includes('עורק:') && txt.includes('לפתוח:'), `${k}: Hebrew labels in "${txt}"`);
        assert.ok(!/Leads:|Artery:|Open /.test(txt), `${k}: no English labels in "${txt}"`);
        const first = txt.split('\n')[0];
        assert.ok(!first.includes(NAMES_EN[k]) && /[֐-׿]/.test(first), `${k}: Hebrew wall name in "${txt}"`);
        assert.ok(txt.includes(WALLS[k][1]), `${k}: artery name stays Latin`);
      }
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}
