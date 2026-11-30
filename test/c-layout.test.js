// fix/c: phone layout at 390 px and A++ text (150%): no sideways page scroll, every control ≥44×44 px.
// Chromium and WebKit (WebKit is skipped when not installed).
'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers/browser.js');

const LAB = ['lab', ...['heart', 'vector', 'ap', 'artifact', 'draw', 'serial', 'teach', 'ready'].map(t => 'lab-' + t)];
const ATLAS = ['af', 'normal', 'stemi_inf_rv', 'stemi_ext_ant', 'avrt_anti', 'pericarditis', 'lbbb', 'mobitz1', 'hyperk', 'wpw'].map(id => 'atlas-' + id);
const browsers = {};
after(async () => { for (const b of Object.values(browsers)) if (b) await b.close(); });
const scan = () => {
  const shown = el => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[hidden]') && el.checkVisibility(); };
  const small = [];
  for (const el of document.querySelectorAll('button, select, input:not([type=hidden]), summary, textarea, a[href]')) {
    if (!shown(el) || el.classList.contains('skip')) continue;
    const box = (/checkbox|radio/.test(el.type) && el.closest('label')) || el, r = box.getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5) small.push((el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + el.className) + ` ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  return { h: document.documentElement.scrollWidth - document.documentElement.clientWidth, small };
};

for (const engine of ['chromium', 'webkit']) for (const lang of ['en', 'he']) {
  test(`${engine} ${lang}: 390 px phone, A++ text: Lab and Atlas fit, touch targets ≥44 px`, async t => {
    const b = engine in browsers ? browsers[engine] : (browsers[engine] = await H.launch(engine));
    if (!b) return t.skip(engine + ' not installed');
    const { page, context, errors } = await H.open(b, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
      init: l => { localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.lang', JSON.stringify(l)); localStorage.setItem('ecg.ts', '2'); }, initArg: lang });
    try {
      const wide = [], small = new Set();
      for (const r of [...LAB, ...ATLAS]) {
        await H.go(page, r);
        const o = await page.evaluate(scan);
        if (o.h > 1) wide.push(`${r} +${o.h}px`);
        o.small.forEach(s => small.add(`${r} ${s}`));
      }
      assert.deepEqual(wide, [], 'horizontal page scroll');
      assert.deepEqual([...small], [], 'touch targets');
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}
