// agent K: the condition hub on a phone (steps above the tracing, no label breaks mid-word) and Hebrew/English isolation (U10).
'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers/browser.js');

const browsers = {};
after(async () => { for (const b of Object.values(browsers)) if (b) await b.close(); });
const get = async e => (e in browsers ? browsers[e] : (browsers[e] = await H.launch(e).catch(() => null)));
const init = a => { try { localStorage.setItem('ecg.lang', JSON.stringify(a.lang)); localStorage.setItem('ecg.ts', String(a.ts || 0)); localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.tourV', '3'); } catch (e) { /* blocked */ } };
const open = async (o = {}) => {
  const b = await get('chromium'); if (!b) return null;
  return H.open(b, { viewport: o.viewport || { width: 390, height: 844 }, init, initArg: { lang: o.lang || 'he', ts: o.ts || 0 }, hash: o.hash || '', clock: new Date('2026-12-01T09:00:00') });
};

// ---------------- the hub on a phone ----------------
const probe = () => {
  // every wrapped line of a text node must break at a space: character i and i+1 on different lines -> one of them is whitespace
  const midWord = el => {
    const out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const t = n.textContent, r = document.createRange(); let prev = null;
      for (let i = 0; i < t.length; i++) {
        r.setStart(n, i); r.setEnd(n, i + 1); const q = r.getClientRects()[0]; if (!q) continue;
        if (prev && !/\s/.test(t[i]) && !/\s/.test(prev.ch) && Math.abs(q.top - prev.top) > q.height / 2) out.push(t.slice(Math.max(0, i - 3), i + 3));
        prev = { top: q.top, ch: t[i] };
      }
    }
    return out;
  };
  const hs = [...document.querySelectorAll('.hs')], nb = document.querySelector('.hub-next').getBoundingClientRect();
  return {
    vh: innerHeight, over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    firstTop: hs[0].getBoundingClientRect().top + scrollY, n: hs.length,
    mid: hs.flatMap(e => [...e.querySelectorAll('.hs-t,.hs-s')].flatMap(midWord)),
    clipped: hs.filter(e => e.scrollWidth > e.clientWidth + 1).length, small: hs.filter(e => e.getBoundingClientRect().height < 44).length,
    nextBottom: nb.bottom + scrollY, nextH: nb.height,
    tracing: document.querySelector('#paperwrap').getBoundingClientRect().top + scrollY,
    title: document.querySelector('#panel .ph-title').getBoundingClientRect().top + scrollY,
    names: [...document.querySelectorAll('#panel .ph-title h1, #panel .ph-title .he')].map(e => e.textContent.trim()),
    slider: document.querySelector('#morph').nextElementSibling.textContent.trim()
  };
};
for (const [lang, ts, vp] of [['he', 0, { width: 390, height: 844 }], ['en', 0, { width: 390, height: 844 }], ['he', 2, { width: 390, height: 844 }], ['en', 2, { width: 412, height: 915 }], ['he', 0, { width: 412, height: 915 }]]) {
  test(`hub on a phone (${vp.width}x${vp.height}, ${lang}, text ${[100, 125, 150][ts]}%): steps above the tracing, in the first screen, no mid-word break`, async t => {
    const x = await open({ lang, ts, viewport: vp, hash: 'atlas-avnrt' }); if (!x) return t.skip('chromium not installed');
    const { page, errors, context } = x;
    try {
      await page.waitForSelector('.hs');
      const m = await page.evaluate(probe);
      assert.ok(m.n >= 4);
      assert.ok(m.firstTop < m.vh, 'the step row starts inside the first screen: ' + Math.round(m.firstTop) + ' of ' + m.vh);
      assert.ok(m.nextBottom <= m.vh, 'the next-step button ends inside the first screen: ' + Math.round(m.nextBottom) + ' of ' + m.vh);
      assert.ok(m.nextH >= 44, 'the next-step button is at least 44 px high');
      assert.ok(m.tracing > m.nextBottom, 'the tracing comes after the hub');
      assert.ok(m.title < m.firstTop, 'the condition title is above the steps');
      assert.deepEqual(m.mid, [], 'no label breaks mid-word');
      assert.equal(m.clipped, 0, 'no step overflows its cell');
      assert.equal(m.small, 0, 'every step is at least 44 px high');
      assert.equal(m.over, 0, 'no sideways scroll');
      assert.equal(new Set(m.names).size, m.names.length, 'the title is not doubled: ' + m.names);
      assert.doesNotMatch(m.slider, /^avnrt$/, 'the slider label is a name, not the raw id: ' + m.slider);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}

// ---------------- Hebrew / English isolation ----------------
// every text node that holds a Latin letter or digit must sit inside <bdi> or an element with dir=ltr, and the block around it must be RTL
const bidiCheck = el => {
  const bad = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!/[A-Za-z0-9]/.test(n.textContent)) continue;
    const p = n.parentElement;
    if (!p.closest('bdi, [dir=ltr]')) bad.push(n.textContent.trim());
  }
  let blk = el; while (blk && getComputedStyle(blk).display.startsWith('inline')) blk = blk.parentElement;
  return { bad, dir: getComputedStyle(el).direction, blockDir: getComputedStyle(blk).direction, html: el.innerHTML };
};
const host = (strs) => {
  const d = document.createElement('div'); d.id = 'bidiHost'; d.dir = 'rtl'; d.lang = 'he'; document.body.appendChild(d);
  return strs.map(s => { const p = document.createElement('p'); p.dir = 'rtl'; p.innerHTML = ECGUI.bidi(s, true); d.appendChild(p); return p; });
};
test('bidi: the helper isolates every Latin run in 5 known mixed strings, brackets and 2:1 included', async t => {
  const x = await open({ hash: 'home' }); if (!x) return t.skip('chromium not installed');
  const { page, errors, context } = x;
  try {
    await page.waitForFunction(() => window.ECGUI && window.ECGSearch);
    const strs = [
      'השלם: חסם הסיב הקדמי השמאלי (המיבלוק קדמי שמאלי) — Axis: −[…]° to −90°', // cloze axis card
      'V1 ↓, RAD, TWI ב-V1–V3', // a quiz option
      'אוטם תחתון (IWMI) עם RV', // duel line: brackets stay outside the run
      '2. חסם AV 2:1', // mock result line
      'סימן: V1 down.' // search line, the full stop stays out of the run
    ];
    const r = await page.evaluate(`(() => { const host = ${host}, check = ${bidiCheck}; return host(${JSON.stringify(strs)}).map(check); })()`);
    r.forEach((c, i) => {
      assert.deepEqual(c.bad, [], 'Latin outside an isolate in string ' + i + ': ' + c.html);
      assert.equal(c.dir, 'rtl'); assert.equal(c.blockDir, 'rtl');
    });
    assert.match(r[0].html, /<bdi dir="ltr">Axis: −\[…\]° to −90°<\/bdi>/, 'the cloze blank stays inside one run');
    assert.match(r[2].html, /\(<bdi dir="ltr">IWMI<\/bdi>\)/, 'brackets stay outside the run: (IWMI) not (IWMI))');
    assert.match(r[3].html, /<bdi dir="ltr">AV 2:1<\/bdi>/, '2:1 stays one run');
    assert.match(r[4].html, /<bdi dir="ltr">V1 down<\/bdi>\./, 'the full stop is outside the run');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
test('bidi: the search preview, the duel discriminators (in Hebrew) and the mock result list are isolated and RTL', async t => {
  const x = await open({ hash: 'home' }); if (!x) return t.skip('chromium not installed');
  const { page, errors, context } = x;
  try {
    await page.waitForFunction(() => window.ECGUI && window.ECGSearch);
    // search line
    await page.evaluate(() => { ECGSearch.open(); });
    await page.fill('#srchQ', 'LBBB'); await page.click('.srch-row'); await page.waitForSelector('.srch-prev li');
    const s = await page.evaluate(`(() => { const check = ${bidiCheck}; return { ov: getComputedStyle(document.querySelector('#srchOv')).direction, rows: [...document.querySelectorAll('.srch-prev li')].map(check) }; })()`);
    assert.equal(s.ov, 'rtl'); assert.ok(s.rows.length > 2);
    for (const c of s.rows) { assert.deepEqual(c.bad, [], 'search: ' + c.html); assert.equal(c.blockDir, 'rtl'); }
    await page.evaluate(() => ECGSearch.close());
    // duel: the Hebrew tell, Latin runs in bdi
    await H.go(page, 'quiz-duel-avnrt_vs_avrt_ortho'); await page.waitForSelector('[data-du-pick]');
    await page.click('[data-du-pick="0"]'); await page.waitForSelector('.du-tell li');
    const d2 = await page.evaluate(`(() => { const check = ${bidiCheck}; return [...document.querySelector('.du-tell').querySelectorAll('li')].map(li => { const c = check(li); c.text = li.textContent; return c; }); })()`);
    assert.equal(d2.length, 2);
    for (const c of d2) { assert.match(c.text, /[֐-׿]{3}/, 'the discriminator is in Hebrew: ' + c.text); assert.deepEqual(c.bad, [], 'duel: ' + c.html); assert.equal(c.blockDir, 'rtl'); }
    assert.ok(d2.some(c => /<bdi/.test(c.html)), 'Latin names sit in bdi');
    // mock result list: the item number is its own LTR run, the text a RTL span with isolated runs
    await H.go(page, 'mock'); await page.click('[data-mk="start"]'); await page.waitForSelector('#mkCv');
    for (let i = 0; i < 10; i++) { await page.click('.mk [data-mk="pick"] >> nth=0'); if (i < 9) await page.click('[data-mk="next"]'); }
    await page.click('[data-mk="finish"]'); await page.waitForSelector('[data-mkrev="0"]');
    const mk = await page.evaluate(`(() => { const check = ${bidiCheck}; return [...document.querySelectorAll('[data-mkrev] > summary')].map(s => { const c = check(s); c.text = s.textContent; return c; }); })()`);
    assert.equal(mk.length, 10);
    for (const c of mk) { assert.deepEqual(c.bad, [], 'mock result: ' + c.html); assert.equal(c.blockDir, 'rtl'); assert.match(c.html, /<bdi dir="ltr">\d+\.<\/bdi>/, 'item number is isolated'); }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
