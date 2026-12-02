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
    assert.equal(r.length, 15, 'new cards in the daily queue: the plan size, the same number the Today plan shows');
    assert.ok(r.every(c => c.hy && c.level <= 2), 'only High-yield L1/L2 on day 1');
    assert.ok(new Set(r.map(c => c.cond)).size >= 10);
    const hy = await page.evaluate(() => ECGReview.newQueue('hy').map(id => ECGReview.byId(id).cond)); // the High-yield deck keeps 40 a day
    assert.equal(hy.length, 40); assert.ok(new Set(hy).size >= 25);
    assert.ok(r.every(c => c.type !== 'term'), 'no Terms cards by default');
    // the first card on screen is one of them, with its level chip, in Hebrew
    await H.go(page, 'review-all');
    await page.locator('.rv-card .rv-meta .chip.lv1, .rv-card .rv-meta .chip.lv2').first().waitFor();
    assert.match(await page.locator('.rv-card .rv-front').innerText(), /[֐-׿]/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

const FAR = new Date('2026-11-10T10:00:00'); // 33 days to the exam: the strict ladder
test('difficulty ladder (more than 14 days left): level 2 opens after a condition\'s level-1 cards were seen, level 3 after level-2 got Good', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ clock: FAR });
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
    assert.equal(q.length, 9, '15 in the plan minus the 6 cards counted as new today'); assert.ok(q.every(id => !id.startsWith('term:')));
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

const seenIn = (page, ids, g) => page.evaluate(({ ids, g }) => { const now = Date.now(), s = ECGReview.load(); ids.forEach(id => { s.cards[id] = { state: 'review', step: 0, S: 2, D: 5, due: now + 864e5, last: now, reps: 1, lapses: 0, ivl: 2 }; if (g) s.log.push({ t: now, id, g, from: 'new', to: 'review' }); }); ECGReview.save(s); }, { ids, g });
const levelsOf = (page, cond) => page.evaluate(c => { const cs = ECGReview.allCards().filter(x => x.cond === c && x.level && x.type !== 'quiz'); return [1, 2, 3].map(l => cs.filter(x => x.level === l).map(x => x.id)); }, cond);
const lockedIn = (page, ids) => page.evaluate(ids => ids.map(id => ECGReview.locked(id)), ids);

test('relaxed ladder (fewer than 14 days left): level 3 opens after one Good or three seen level-2 cards, not before', async t => {
  if (!need(t)) return;
  for (const [clock, relaxed] of [[START, true], [FAR, false]]) {
    const { page, context, errors } = await open({ clock });
    try {
      const L = await page.evaluate(() => { const by = {}; ECGReview.allCards().forEach(c => { if (c.cond && c.level && c.type !== 'quiz' && c.deck !== 'terms') ((by[c.cond] = by[c.cond] || {})[c.level] = by[c.cond][c.level] || []).push(c.id); }); const k = Object.keys(by).find(c => (by[c][1] || []).length && (by[c][2] || []).length >= 4 && (by[c][3] || []).length); return k && [1, 2, 3].map(l => by[k][l]); });
      assert.ok(L, 'a condition with 4+ level-2 cards');
      await seenIn(page, L[0], 0);                                     // all its level-1 cards seen (fewer than 5 of them exist)
      assert.ok((await lockedIn(page, L[1])).every(x => !x), 'L2 open');
      assert.ok((await lockedIn(page, L[2])).every(Boolean), 'L3 closed while level 2 is unseen');
      await seenIn(page, L[1].slice(0, 3), 0);                         // three level-2 cards seen, none Good
      assert.equal((await lockedIn(page, L[2])).every(Boolean), !relaxed, relaxed ? 'L3 open after 3 level-2 cards seen' : 'L3 still closed (strict ladder)');
      if (relaxed) {                                                   // one Good opens level 3 as well
        const p2 = await open({ clock });
        try { await seenIn(p2.page, L[0], 0); await seenIn(p2.page, L[1].slice(0, 1), 3); assert.ok((await lockedIn(p2.page, L[2])).every(x => !x), 'L3 open after one Good'); } finally { await p2.context.close(); }
      }
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});

test('12 days to the exam, fresh state: a picture card is among the first 3 new cards', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ clock: START }); // 1 Dec, exam 13 Dec
  try {
    const r = await page.evaluate(() => { const R = ECGReview, by = Object.fromEntries(R.allCards().map(c => [c.id, c])), pic = c => !!c.image || c.type === 'ecg' || c.type === 'occl';
      return { days: ECGApp.daysToExam(), pics: R.newQueue('all').map(id => pic(by[id])), hy: R.newQueue('all').every(id => by[id].hy) }; });
    assert.equal(r.days, 12);
    assert.ok(r.pics.slice(0, 3).some(Boolean), 'a picture among the first 3');
    assert.ok(r.pics.slice(0, 15).filter(Boolean).length >= 5, 'every picture that is open (the 5 heart cards) comes early, one in 3');
    assert.ok(r.hy, 'High-yield still comes first');
    await H.go(page, 'review-all');
    await page.locator('.rv-card').waitFor();
    assert.ok(await page.locator('#rvImg canvas').count() || await page.locator('#rvCv').count(), 'the first card on screen has a picture');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('12 days left, fresh state: an ECG tracing is among the first 3 new cards (High-yield ECG cards open from day 1)', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ clock: START });
  try {
    const r = await page.evaluate(() => { const R = ECGReview, by = Object.fromEntries(R.allCards().map(c => [c.id, c])); return R.newQueue('all').slice(0, 3).map(id => by[id].type); });
    assert.ok(r.includes('ecg'), 'first 3 new: ' + r.join(','));
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('mid-way session (due and learning cards waiting), 12 days left: at least 5 of the first 20 cards shown are pictures, new cards are woven in', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ viewport: { width: 412, height: 915 } , clock: START });
  try {
    // 50 text cards already started: 30 due, 20 in learning (the order of study is the only thing under test)
    await page.evaluate(() => { const R = ECGReview, s = R.load(), now = Date.now(), ids = R.newQueue('all').filter(id => !R.byId(id).image && R.byId(id).type !== 'ecg').slice(0, 50);
      ids.forEach((id, i) => { s.cards[id] = i < 30 ? { state: 'review', step: 0, S: 3, D: 5, due: now - 36e5 * (i + 1), last: now - 864e5 * 3, reps: 2, lapses: 0, ivl: 3 } : { state: 'learning', step: 0, S: 1, D: 5, due: now - 6e4, last: now - 6e5, reps: 1, lapses: 0, ivl: 0 }; }); R.save(s); });
    await H.go(page, 'review-all');
    let pics = 0, news = 0;
    for (let i = 0; i < 20; i++) {
      await page.locator('.rv-show').waitFor();
      if (await page.locator('#rvImg canvas, #rvCv').count()) pics++;
      const isNew = await page.evaluate(() => 0); void isNew;
      await page.locator('.rv-show').click(); await page.locator('.rv-g.g3').click();
    }
    assert.ok(pics >= 5, 'pictures among the first 20: ' + pics);
    const log = await page.evaluate(() => ECGReview.load().log.filter(e => e.from === 'new').length);
    assert.ok(log >= 5, 'new cards woven in: ' + log);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('phone: tap a picture to open it full-screen, pinch/zoom works, ✕ / Escape / Back close it, the card is not revealed', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ viewport: { width: 412, height: 915 } });
  try {
    await H.go(page, 'review-ty-terr');
    await page.locator('#rvImg canvas').waitFor();
    await page.locator('#rvImg canvas').click();
    await page.locator('.rvz .rvz-cv').waitFor();
    assert.equal(await page.locator('.rv-grades').count(), 0, 'opening the picture does not show the answer');
    const t0 = await page.locator('.rvz-cv').evaluate(e => e.style.transform);
    await page.mouse.move(200, 400); await page.mouse.wheel(0, -400);
    assert.notEqual(await page.locator('.rvz-cv').evaluate(e => e.style.transform), t0, 'zoomed');
    await page.locator('.rvz-x').click(); assert.equal(await page.locator('.rvz').count(), 0, '✕ closes');
    await page.locator('#rvImg .rv-zoombtn').click(); await page.locator('.rvz').waitFor();
    await page.keyboard.press('Escape'); assert.equal(await page.locator('.rvz').count(), 0, 'Escape closes');
    await page.locator('#rvImg canvas').click(); await page.locator('.rvz').waitFor();
    const hash = await page.evaluate(() => location.hash); await page.goBack(); await page.waitForTimeout(150);
    assert.equal(await page.locator('.rvz').count(), 0, 'Back closes'); assert.equal(await page.evaluate(() => location.hash), hash, 'and stays on the review');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('review screen: Hebrew interval labels, "בטלי דירוג", the counts legend, deck switch drops the old card, a failing save tells her', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ viewport: { width: 412, height: 915 } });
  try {
    await H.go(page, 'review-ty-cloze');
    await page.locator('.rv-show').click();
    const labels = await page.locator('.rv-g small').allInnerTexts();
    assert.ok(labels.every(x => /[֐-׿]/.test(x)) && labels.some(x => /דק׳/.test(x)), 'Hebrew units: ' + labels.join(' / '));
    assert.ok(!labels.some(x => /\d(m|d|h)$/.test(x)), 'no English units');
    assert.match(await page.locator('[data-rv=undo]').innerText(), /בטלי דירוג/);
    assert.match(await page.locator('.rv-legend').innerText(), /חדשים\s*·\s*בלמידה\s*·\s*לחזרה/);
    // deck switch: the shown card (answer open) is not in the type deck "order": it must not be carried over
    await H.go(page, 'review-ty-order');
    await page.locator('.rv-card').waitFor();
    assert.equal(await page.locator('.rv-grades').count(), 0, 'no answer carried over');
    assert.doesNotMatch(await page.locator('.rv-card').innerText(), /ערך סף/, 'not the cloze card');
    // a failing save → the storage notice
    await H.go(page, 'review-ty-cloze'); await page.locator('.rv-show').click();
    await page.evaluate(() => { const orig = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }; window.__orig = orig; });
    await page.locator('.rv-g.g3').click();
    await page.locator('.notice').first().waitFor();
    assert.ok(/אחסון|לשמור/.test(await page.locator('.notice').first().innerText()));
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
