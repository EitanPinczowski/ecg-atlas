// E6: accessibility. axe-core on every route, keyboard-only journey, contrast of the theme colours, icon-button labels.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const H = require('./helpers/browser.js');

// "route:rule" gaps found on 29 Nov (night/state/L3.requests.md). Remove entries once the product is fixed.
const KNOWN = new Set(['light:atlas-af:aria-required-children', 'dark:atlas-af:aria-required-children', 'light:atlas-af:color-contrast', 'dark:atlas-af:color-contrast', 'dark:lab:color-contrast']);

let browser;
before(async () => { H.build(); browser = await H.launch(); });
after(async () => { if (browser) await browser.close(); });
const need = t => { if (!browser) { t.skip('Chromium not installed'); return false; } return true; };
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const init = s => { try { localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.theme', JSON.stringify(s.theme)); localStorage.setItem('ecg.lang', JSON.stringify(s.lang)); } catch (e) { /* blocked */ } };

for (const theme of ['light', 'dark']) for (const lang of ['en', 'he']) {
  for (const route of H.ROUTES) {
    const key = `${theme}:${route}`;
    test(`axe ${theme} ${lang} #${route}: no serious or critical violations`, async t => {
      if (!need(t)) return;
      const { page, context } = await H.open(browser, { viewport: { width: 1024, height: 900 }, reducedMotion: 'reduce', init, initArg: { theme, lang }, hash: route });
      try {
        await page.evaluate(AXE);
        const bad = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations
          .filter(v => v.impact === 'serious' || v.impact === 'critical')
          .map(v => ({ id: v.id, n: v.nodes.length, eg: v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ') })));
        const fresh = bad.filter(v => !KNOWN.has(`${key}:${v.id}`) && !KNOWN.has(v.id));
        bad.forEach(v => t.diagnostic(`${v.id} ×${v.n}: ${v.eg}`));
        assert.deepEqual(fresh.map(v => `${v.id} ×${v.n}: ${v.eg}`), []);
      } finally { await context.close(); }
    });
  }
}

test('keyboard only: reach Today\'s session by Tab, answer a question, get feedback, move on', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await H.open(browser, { viewport: { width: 1024, height: 900 }, init: H.noTour });
  try {
    const focused = () => page.evaluate(() => { const e = document.activeElement; return e ? { today: e.dataset.home === 'today', visible: e.matches(':focus-visible'), ring: getComputedStyle(e).outlineStyle !== 'none' || getComputedStyle(e).boxShadow !== 'none' } : null; });
    let f;
    for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); f = await focused(); if (f && f.today) break; }
    assert.ok(f && f.today, 'Today\'s session is not reachable with Tab');
    assert.ok(f.ring, 'no visible focus indicator');
    await page.keyboard.press('Enter');
    await page.locator('#quizView .qrun').waitFor();
    if (await page.locator('#qReading').count()) {
      await page.locator('#qReading').focus();
      await page.keyboard.type('sinus rhythm rate 70 narrow QRS');
      await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
    }
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press('1');
    await page.keyboard.press('s');
    await page.keyboard.press('Enter');
    await page.locator('#quizView .qfb').first().waitFor({ timeout: 3000 });
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

// WCAG relative luminance contrast
const CONTRAST = () => {
  const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d');
  const rgb = v => { g.clearRect(0, 0, 1, 1); g.fillStyle = v; g.fillRect(0, 0, 1, 1); return Array.from(g.getImageData(0, 0, 1, 1).data).slice(0, 3); };
  const lum = a => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(a[0]) + 0.7152 * f(a[1]) + 0.0722 * f(a[2]); };
  const css = getComputedStyle(document.documentElement), v = n => css.getPropertyValue(n).trim();
  const ratio = (a, b) => { const [x, y] = [lum(rgb(v(a))), lum(rgb(v(b)))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  return ['--ink', '--muted', '--danger', '--recip', '--inspect', '--trace'].filter(n => v(n)).map(n => ({ n, r: +ratio(n, '--paper').toFixed(2) }));
};
for (const theme of ['light', 'dark']) {
  test(`contrast ≥4.5:1 for semantic colours on the paper (${theme})`, async t => {
    if (!need(t)) return;
    const { page, context } = await H.open(browser, { init, initArg: { theme, lang: 'en' } });
    try {
      const list = await page.evaluate(CONTRAST);
      assert.ok(list.length >= 4, 'theme variables not found');
      t.diagnostic(list.map(x => `${x.n} ${x.r}`).join(' · '));
      assert.deepEqual(list.filter(x => x.r < 4.5).map(x => `${x.n} ${x.r}`).filter(x => !KNOWN.has(`${theme}:contrast`)), []);
    } finally { await context.close(); }
  });
}

test('every visible button has an accessible name with letters (icon buttons are labelled)', async t => {
  if (!need(t)) return;
  const { page, context } = await H.open(browser, { init: H.noTour });
  try {
    const bad = new Set();
    for (const route of H.ROUTES) {
      await H.go(page, route);
      (await page.evaluate(() => Array.from(document.querySelectorAll('button, [role=button]')).filter(b => b.checkVisibility())
        .filter(b => !/\p{L}|\p{N}/u.test(b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || ''))
        .map(b => b.id || b.className || b.outerHTML.slice(0, 60)))).forEach(x => bad.add(`${route} ${x}`));
    }
    assert.deepEqual([...bad], []);
  } finally { await context.close(); }
});
