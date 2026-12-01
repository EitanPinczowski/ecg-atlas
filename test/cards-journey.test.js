// In-app journey for the new cards: day 1, the difficulty ladder, the Terms switch, and ECG / compare / dilemma cards in Hebrew at phone and laptop width.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers/browser.js');

const START = new Date('2026-12-01T10:00:00');
let browser;
before(async () => { H.build(); browser = await H.launch(); });
after(async () => { if (browser) await browser.close(); });
const need = t => { if (!browser) { t.skip('Chromium not installed'); return false; } return true; };
const he = () => { localStorage.setItem('ecg.lang', '"he"'); localStorage.setItem('ecg.tourDone', 'true'); };
const open = (o = {}) => H.open(browser, Object.assign({ init: he, clock: START }, o));

test('day 1 offers only High-yield level 1-2 cards, spread over many conditions; level 3 and Terms stay closed', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ viewport: { width: 390, height: 844 } });
  try {
    const r = await page.evaluate(() => { const R = ECGReview, by = Object.fromEntries(R.allCards().map(c => [c.id, c])), q = R.newQueue('all'); return q.map(id => ({ id, level: by[id].level, hy: by[id].hy, type: by[id].type, cond: by[id].cond })); });
    assert.equal(r.length, 40, 'new cards per day');
    assert.ok(r.every(c => c.hy && c.level <= 2), 'only High-yield L1/L2 on day 1');
    assert.ok(new Set(r.map(c => c.cond)).size >= 25);
    assert.ok(r.every(c => c.type !== 'term'), 'no Terms cards by default');
    // the first card on screen is one of them, with its level chip, in Hebrew
    await H.go(page, 'review-all');
    await page.locator('.rv-card .rv-meta .chip.lv1').waitFor();
    assert.match(await page.locator('.rv-card .rv-front').innerText(), /[֐-׿]/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('difficulty ladder: level 2 opens after a condition\'s level-1 cards were seen, level 3 after level-2 got Good', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open();
  try {
    const info = await page.evaluate(() => { const cs = ECGReview.allCards().filter(c => c.cond === 'mobitz1' && c.level && c.type !== 'quiz'); return { l1: cs.filter(c => c.level === 1).map(c => c.id), l2: cs.filter(c => c.level === 2).map(c => c.id), l3: cs.filter(c => c.level === 3).map(c => c.id) }; });
    assert.ok(info.l1.length && info.l2.length && info.l3.length);
    const locked = (ids) => page.evaluate(ids => ids.map(id => ECGReview.locked(id)), ids);
    assert.ok((await locked(info.l2)).every(Boolean), 'L2 locked at the start');
    assert.ok((await locked(info.l3)).every(Boolean), 'L3 locked at the start');
    const seen = (ids, g) => page.evaluate(({ ids, g }) => { const now = Date.now(), s = ECGReview.load(); ids.forEach(id => { s.cards[id] = { state: 'review', step: 0, S: 2, D: 5, due: now + 864e5, last: now, reps: 1, lapses: 0, ivl: 2 }; if (g) s.log.push({ t: now, id, g, from: 'new', to: 'review' }); }); ECGReview.save(s); }, { ids, g });
    await seen(info.l1, 0);
    assert.ok((await locked(info.l2)).every(x => !x), 'L2 open after L1 was seen once');
    assert.ok((await locked(info.l3)).every(Boolean), 'L3 still closed');
    await seen(info.l2, 3);
    assert.ok((await locked(info.l3)).every(x => !x), 'L3 open after L2 was Good');
    // the new queue follows
    const q = await page.evaluate(() => ECGReview.newQueue('all'));
    assert.equal(q.length, 34, '40 a day minus the 6 cards counted as new today'); assert.ok(q.every(id => !id.startsWith('term:')));
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('Terms deck: off by default, a switch on the decks page turns it on', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ viewport: { width: 390, height: 844 } });
  try {
    await H.go(page, 'decks');
    assert.equal(await page.locator('a[href="#review-terms"]').count(), 0);
    assert.ok(await page.locator('a[href="#review-lv1"]').count() && await page.locator('a[href="#review-ty-dilemma"]').count(), 'level and type decks');
    await page.locator('[data-rv="terms"]').click();
    await page.locator('a[href="#review-terms"]').waitFor();
    await H.go(page, 'review-terms');
    await page.locator('.rv-card .rv-big').waitFor();
    const q = await page.evaluate(() => ({ terms: ECGReview.newQueue('terms'), all: ECGReview.newQueue('all') }));
    assert.equal(q.terms.length, 40); assert.ok(q.terms.every(id => id.startsWith('term:')));
    assert.ok(q.all.every(id => !id.startsWith('term:')), 'the daily queue starts with the real cards');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

for (const vp of [{ width: 390, height: 844 }, { width: 1366, height: 768 }]) {
  test(`ECG, compare and dilemma cards render in Hebrew at ${vp.width}px without errors`, async t => {
    if (!need(t)) return;
    const { page, context, errors } = await open({ viewport: vp });
    try {
      const ids = await page.evaluate(() => { const cs = ECGReview.allCards(), f = p => (cs.find(p) || {}).id; return { ecg: f(c => c.type === 'ecg' && c.image && c.hy), cmp: f(c => c.type === 'compare' && c.hy), dil: f(c => c.type === 'dilemma' && c.hy), heart: f(c => c.type === 'terr' && c.image) }; });
      for (const [k, id] of Object.entries(ids)) assert.ok(id, 'no ' + k + ' card');
      for (const [k, id] of Object.entries(ids)) {
        await page.evaluate(({ id }) => { const now = Date.now(), s = ECGReview.load(); s.cards = { [id]: { state: 'learning', step: 0, S: 1, D: 5, due: now - 1000, last: now - 60000, reps: 1, lapses: 0, ivl: 0 } }; ECGReview.save(s); }, { id });
        await H.go(page, 'decks'); await H.go(page, 'review-all');
        await page.locator('.rv-card').waitFor();
        assert.match(await page.locator('.rv-card .rv-front').innerText(), /[֐-׿]/, k + ' front is Hebrew');
        if (k !== 'dil') { await page.locator('.rv-img canvas').waitFor(); assert.ok(await page.locator('.rv-img canvas').evaluate(c => c.width > 100 && c.height > 50), k + ' picture on the front'); }
        await page.locator('[data-rv="show"]').click();
        await page.locator('.rv-back').waitFor();
        assert.match(await page.locator('.rv-back').innerText(), /[֐-׿]/, k + ' back is Hebrew');
        if (k === 'dil' || k === 'ecg' || k === 'cmp' || k === 'heart') { await page.locator('.rv-img canvas').waitFor(); }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), k + ' overflows horizontally');
        await page.locator('[data-rv="grade"][data-g="3"]').click(); // answer it, so the next card replaces it
        if (k === 'ecg') await page.screenshot({ path: require('path').join(require('os').tmpdir(), 'ecg-card-' + vp.width + '.png') });
      }
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  });
}
