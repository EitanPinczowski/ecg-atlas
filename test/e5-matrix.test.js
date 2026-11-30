// E5: engines × devices × he/en × text size × theme × motion. MATRIX=1 for the full run, ENGINE=webkit to shard.
'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers/browser.js');
const X = require('./helpers/matrix.js');

const LAB = 'no horizontal scroll on the Lab';
const ATLAS150 = 'no horizontal scroll on the Atlas at 150% text'; // seen with Linux fonts (CI)
const soft = { 'touch targets ≥44 px': new Map(), 'no clipped text': new Map(), [LAB]: new Map(), [ATLAS150]: new Map() };
// Product gaps found on 29 Nov; see night/state/L3.requests.md. Remove a name once the product is fixed.
const KNOWN = new Set([]); // fixed in fix/c (touch targets, Lab and Atlas overflow)

const browsers = {};
const get = async engine => (engine in browsers ? browsers[engine] : (browsers[engine] = await H.launch(engine)));
after(async () => { for (const b of Object.values(browsers)) if (b) await b.close(); });

function inspect(touch) {
  const label = el => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.classList[0] ? '.' + el.classList[0] : ''));
  const shown = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && !el.closest('[hidden]') && el.checkVisibility(); };
  const out = { hscroll: document.documentElement.scrollWidth - document.documentElement.clientWidth, small: [], clipped: [] };
  if (out.hscroll > 1) { const W = document.documentElement.clientWidth; out.over = [...document.querySelectorAll('body *')].filter(el => { const r = el.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1) && !el.closest('[hidden]') && !el.matches('.skip') && !(function up(p) { for (; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true; return false; })(el.parentElement); }).slice(0, 4).map(el => label(el) + ' ' + Math.round(el.getBoundingClientRect().left) + '..' + Math.round(el.getBoundingClientRect().right)); } // names the element that sticks out
  if (touch) for (const el of document.querySelectorAll('button, select, input:not([type=hidden]), summary, textarea, a[href]')) {
    if (!shown(el) || el.classList.contains('skip')) continue; // the skip link is a keyboard-only control
    // a checkbox / radio inside a label is tapped through the label
    const box = (/checkbox|radio/.test(el.type) && el.closest('label')) || el, r = box.getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5) out.small.push(label(el));
  }
  for (const el of document.querySelectorAll('body *')) {
    if (!el.clientWidth || !shown(el) || !Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const o = getComputedStyle(el).overflowX;
    if (el.scrollWidth > el.clientWidth + 1 && o !== 'auto' && o !== 'scroll' && !/^(SELECT|OPTION|TEXTAREA|INPUT)$/.test(el.tagName)) out.clipped.push(label(el));
  }
  return out;
}

for (const engine of X.ENGINES) for (const device of X.NAMES) for (const s of X.SETTINGS) {
  const name = `${engine} · ${device} · ${s.lang} · text ${[100, 125, 150][s.ts]} · ${s.theme} · motion ${s.reducedMotion}`;
  test(name + ': no errors, no horizontal scroll', async t => {
    const b = await get(engine); if (!b) return t.skip(engine + ' not installed');
    const o = X.contextOptions(engine, device, s);
    const { page, context, errors } = await H.open(b, Object.assign(o, { init: X.preset, initArg: s }));
    try {
      const wide = [];
      for (const route of H.ROUTES) {
        await H.go(page, route);
        const r = await page.evaluate(inspect, !!o.hasTouch);
        if (r.hscroll > 1 && route === 'lab') soft[LAB].set(`lab on ${device} text ${s.ts}: +${r.hscroll}px`, name);
        else if (r.hscroll > 1 && route.startsWith('atlas-') && s.ts === 2) soft[ATLAS150].set(`${route} on ${device}: +${r.hscroll}px`, name);
        else if (r.hscroll > 1) wide.push(`${route} +${r.hscroll}px` + (r.over && r.over.length ? ' [' + r.over.join(', ') + ']' : ''));
        for (const [rule, list] of [['touch targets ≥44 px', r.small], ['no clipped text', r.clipped]]) for (const el of list) {
          const k = `${route} ${el}`; if (!soft[rule].has(k)) soft[rule].set(k, name);
        }
      }
      assert.deepEqual(errors, [], 'console errors');
      assert.deepEqual(wide, [], 'horizontal page scroll');
    } finally { await context.close(); }
  });
}

for (const [rule, map] of Object.entries(soft)) {
  test(`every route in the matrix: ${rule}`, { todo: KNOWN.has(rule) ? 'known product gap' : false }, t => {
    const list = [...map].map(([k, where]) => `${k}  (${where})`);
    list.slice(0, 40).forEach(l => t.diagnostic(l));
    assert.equal(list.length, 0, `${list.length} offending elements`);
  });
}

// ---------- touch calipers and pinch zoom (real touch events need Chromium's protocol) ----------
async function touchPage(t) {
  const b = await get('chromium'); if (!b) { t.skip('chromium not installed'); return null; }
  const s = { lang: 'en', ts: 0, theme: 'light', reducedMotion: 'no-preference' };
  const x = await H.open(b, Object.assign(X.contextOptions('chromium', 'iPad 10', s), { init: X.preset, initArg: s, hash: 'atlas-normal' }));
  await x.page.waitForFunction(() => document.querySelector('#ecg').clientWidth > 0);
  x.cdp = await x.context.newCDPSession(x.page);
  x.touch = (type, points) => x.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([px, py], id) => ({ x: px, y: py, id })) });
  return x;
}

test('touch calipers: dragging a finger across the paper reads ms and bpm', async t => {
  const x = await touchPage(t); if (!x) return;
  try {
    await x.page.locator('#bCal').tap();
    await x.page.locator('#ov').scrollIntoViewIfNeeded();
    const box = await x.page.locator('#paperwrap').boundingBox(), y = box.y + 40, x0 = box.x + 100;
    await x.touch('touchStart', [[x0, y]]);
    for (let i = 1; i <= 5; i++) await x.touch('touchMove', [[x0 + i * 30, y]]);
    await x.touch('touchEnd', []);
    assert.match(await x.page.locator('#readout').innerText(), /Calipers: [1-9]\d* ms .* bpm/);
    assert.deepEqual(x.errors, []);
  } finally { await x.context.close(); }
});

test('pinch zoom enlarges the ECG paper', async t => {
  const x = await touchPage(t); if (!x) return;
  try {
    await x.page.locator('#paperwrap').scrollIntoViewIfNeeded();
    const box = await x.page.locator('#paperwrap').boundingBox(), cx = box.x + box.width / 2, cy = box.y + Math.min(box.height, 400) / 2;
    const width = () => x.page.evaluate(() => document.querySelector('#ecg').clientWidth);
    const before = await width();
    await x.touch('touchStart', [[cx - 40, cy], [cx + 40, cy]]);
    for (let i = 1; i <= 5; i++) await x.touch('touchMove', [[cx - 40 - i * 20, cy], [cx + 40 + i * 20, cy]]);
    await x.touch('touchEnd', []);
    await x.page.waitForTimeout(200);
    assert.ok(await width() > before * 1.3, `width ${before} → ${await width()}`);
    assert.deepEqual(x.errors, []);
  } finally { await x.context.close(); }
});
