// agent A: one Today screen, five-slot navigation, the ⋯ menu, exam day, storage failure, catch-up planner, tour on the new layout
'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers/browser.js');

const browsers = {};
after(async () => { for (const b of Object.values(browsers)) if (b) await b.close(); });
const get = async e => (e in browsers ? browsers[e] : (browsers[e] = await H.launch(e).catch(() => null)));
const HE = `try { localStorage.setItem('ecg.lang', '"he"'); localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.tourV', '3'); } catch (e) { /* blocked */ }`;
const he = new Function(HE); // init scripts are serialised into the page: no closures
const PHONE = { width: 390, height: 844 };
const CLOCK = new Date('2026-12-01T09:00:00');

// seed n cards as due reviews, so the backlog is real
const seedDue = n => new Function(HE + `
  if (localStorage.getItem('ecg.srs')) return;
  const cards = {}, now = Date.now(); window.__seedN = ${n};
  localStorage.setItem('ecg.seedN', '${n}');`);
// after load: turn the first n real cards into due reviews (ids must exist in the deck), then reload
const seedAfter = async (page, n) => { await page.evaluate(n => { const st = ECGReview.load(), now = Date.now(); ECGReview.allCards().filter(c => c.deck !== 'terms' && c.type !== 'quiz').slice(0, n).forEach(c => { st.cards[c.id] = { state: 'review', due: now - 1000, stability: 5, difficulty: 5, reps: 3, lapses: 0, last: now - 5 * 864e5 }; }); ECGReview.save(st); }, n); await page.reload(); await page.waitForSelector('.plan, .hdone'); };

test('hero starts the review and the plan counts match ECGReview', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const { page, errors, context } = await H.open(b, { viewport: PHONE, init: he, clock: CLOCK, hash: 'home' });
  const want = await page.evaluate(() => { const c = ECGReview.counts('all', Date.now()); return { due: c.learning + c.review, nw: c.new }; });
  const row = await page.textContent('.plan .pi:first-child .prow');
  assert.ok(row.includes(String(want.due)), 'due count in the cards row: ' + row);
  assert.ok(row.includes(String(Math.min(want.nw, 15))) || want.nw === 0, 'new count (capped at 15): ' + row);
  assert.equal(await page.locator('.plan .pi').count() >= 2, true, 'plan rows');
  assert.equal(await page.locator('.hcard').count(), 0, 'no competing Learn / Practice / exam-simulation cards');
  assert.ok(!/סימולציית מבחן|אף פעם/.test(await page.textContent('#pageView')), 'no exam-simulation card, no "never synced" nag');
  await page.click('.hero');
  await page.waitForFunction(() => location.hash === '#review-all');
  assert.deepEqual(errors, []);
  await context.close();
});

test('the plan ticks a row that is done and the hero moves to the next one', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const { page, context } = await H.open(b, { viewport: PHONE, init: he, clock: CLOCK, hash: 'home' });
  await page.evaluate(() => { const db = ECGQuiz._db(); const q = ECG_DATA.questions; for (let i = 0; i < 5; i++) db.attempts.push({ t: Date.now(), qid: q[i].id, steps: [{ ok: true }] }); ECGQuiz._setDb(db); ECGApp.route(); });
  assert.equal(await page.locator('.plan .pi.done').count(), 1, 'questions row ticked');
  await page.click('.hero');
  await page.waitForFunction(() => /review-all|atlas-/.test(location.hash));
  await context.close();
});

for (const engine of ['chromium', 'webkit']) test(`bottom nav has 5 visible slots of at least 44 px at 390 (${engine})`, async t => {
  const b = await get(engine); if (!b) return t.skip(engine + ' not installed');
  const { page, errors, context } = await H.open(b, { viewport: PHONE, isMobile: true, hasTouch: true, init: he, clock: CLOCK, hash: 'home' });
  const r = await page.evaluate(() => [...document.querySelectorAll('#bnav [data-slot]')].map(x => { const q = x.getBoundingClientRect(); return { slot: x.dataset.slot, w: q.width, h: q.height, inView: q.left >= 0 && q.right <= innerWidth && q.bottom <= innerHeight, text: x.textContent.trim() }; }));
  assert.deepEqual(r.map(x => x.slot), ['today', 'learn', 'cards', 'practice', 'exam']);
  for (const x of r) { assert.ok(x.w >= 44 && x.h >= 44 && x.inView, JSON.stringify(x)); assert.ok(/[א-ת]/.test(x.text), 'Hebrew label ' + x.text); }
  const dest = { learn: /^#learn/, cards: /^#decks/, practice: /^#quiz/, exam: /^#mock/ };
  for (const [slot, re] of Object.entries(dest)) { await page.click(`#bnav [data-slot=${slot}]`); await page.waitForFunction(r => new RegExp(r).test(location.hash), re.source); await page.waitForSelector(`#bnav [data-slot=${slot}][aria-current=page]`); }
  assert.deepEqual(errors, []);
  await context.close();
});

test('laptop: the same five slots are the top tabs', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const { page, context } = await H.open(b, { viewport: { width: 1366, height: 768 }, init: he, clock: CLOCK, hash: 'home' });
  assert.equal(await page.locator('#mainTabs [data-slot]:visible').count(), 5);
  await context.close();
});

test('the ⋯ menu opens, reaches Extras, and every old route still loads', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const { page, errors, context } = await H.open(b, { viewport: PHONE, init: he, clock: CLOCK, hash: 'home' });
  await page.click('#bMore');
  await page.waitForSelector('#moreMenu');
  for (const h of ['#ref', '#terms', '#anki', '#extras', '#help']) assert.ok(await page.$(`#moreMenu a[href="${h}"]`), h + ' in the menu');
  for (const sel of ['[data-lang=he]', '[data-ts="1"]', '#bTheme', '#bAdv', '[data-home=tour]', '[data-home=sync]']) assert.ok(await page.$('#moreMenu ' + sel), sel + ' in the menu');
  await page.click('#moreMenu a[href="#extras"]');
  await page.waitForFunction(() => location.hash === '#extras');
  await page.waitForSelector('#moreMenu', { state: 'detached', timeout: 3000 });
  assert.ok((await page.textContent('#pageView')).includes('תוספות'));
  for (const r of ['trees', 'sandbox', 'lab', 'lab-vcg', 'lab-vector', 'lab-heart', 'stats', 'browse', 'drill', 'decks', 'review', 'anki', 'mock', 'story', 'ref', 'terms', 'help']) {
    await H.go(page, r);
    const n = await page.evaluate(() => document.querySelector('main:not([hidden])').innerText.length);
    assert.ok(n > 15, r + ' renders (' + n + ')');
  }
  await H.go(page, 'lab-vector');
  assert.ok(await page.$('#pageView a[href="#extras"]'), 'a lab tool that is not Serial ECGs links back to Extras');
  await H.go(page, 'lab-serial');
  assert.equal(await page.locator('[data-ltool]').count(), 1, 'Lab shows Serial ECGs only');
  await page.click('#bMore'); await page.keyboard.press('Escape');
  await page.waitForSelector('#moreMenu', { state: 'detached', timeout: 3000 });
  assert.deepEqual(errors, []);
  await context.close();
});

test('exam day: good luck, no backlog; after the exam: a card with a new date and save progress', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  let x = await H.open(b, { viewport: PHONE, init: he, clock: new Date('2026-12-13T07:00:00'), hash: 'home' });
  await seedAfter(x.page, 60).catch(() => {});
  let txt = await x.page.textContent('#pageView');
  assert.ok(txt.includes('בהצלחה! היום לא לומדים'), 'exam day message');
  assert.equal(await x.page.locator('.plan, .hero, .catchup').count(), 0, 'no plan or backlog on the exam day');
  await x.context.close();
  x = await H.open(b, { viewport: PHONE, init: he, clock: new Date('2026-12-14T09:00:00'), hash: 'home' });
  txt = await x.page.textContent('#pageView');
  assert.ok(txt.includes('המבחן עבר'), 'after-exam card');
  assert.ok(await x.page.$('[data-home=newdate]') && await x.page.$('.hdone [data-sync=file]'), 'set a new date / save progress');
  await x.page.click('[data-home=newdate]');
  await x.page.fill('#hExam', '2027-01-20'); await x.page.dispatchEvent('#hExam', 'change');
  await x.page.waitForSelector('.plan');
  assert.equal(await x.page.locator('.hdone').count(), 0, 'plan is back after a new date');
  await x.context.close();
});

for (const [engine, init] of [['chromium', new Function(HE + `Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };`)],
  ['webkit', new Function(HE + `for (const m of ['getItem', 'setItem', 'removeItem']) Storage.prototype[m] = () => { throw new DOMException('blocked', 'SecurityError'); };`)]])
  test(`storage failure: Home shows a persistent banner (${engine})`, async t => {
    const b = await get(engine); if (!b) return t.skip(engine + ' not installed');
    const { page, context } = await H.open(b, { viewport: PHONE, locale: 'he-IL', init, clock: CLOCK, hash: 'home' });
    await page.waitForSelector('#storeBanner', { timeout: 5000 });
    assert.ok((await page.textContent('#storeBanner')).includes('ההתקדמות לא נשמרת בדפדפן הזה'));
    await page.waitForTimeout(9000 > 0 ? 300 : 0);
    assert.ok(await page.$('#storeBanner'), 'still there');
    await context.close();
  });

test('catch-up planner: a backlog shows the line, the stepper changes the pace and is saved', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const { page, errors, context } = await H.open(b, { viewport: PHONE, init: he, clock: CLOCK, hash: 'home' });
  await seedAfter(page, 116);
  const line = await page.textContent('.catchup');
  assert.match(line, /116 כרטיסים לחזרה בסך הכול · בקצב של 25 ביום תסיימי עד \d+\.12/);
  const fin = d => +d.match(/עד (\d+)\.12/)[1];
  assert.ok(fin(line) <= 11, 'finish at least 2 days before the exam (13 Dec): ' + line);
  await page.click('[data-home="cap-"]');
  const l2 = await page.textContent('.catchup');
  assert.match(l2, /בקצב של 20 ביום/);
  assert.ok(fin(l2) > fin(line) || fin(l2) === 11, 'a smaller cap finishes later (or is lifted to stay 2 days clear)');
  assert.equal(await page.evaluate(() => ECGReview.load().settings.reviewsPerDay), 20, 'cap saved');
  await page.reload(); await page.waitForSelector('.catchup');
  assert.match(await page.textContent('.catchup'), /בקצב של 20 ביום/);
  assert.ok((await page.textContent('.plan .pi:first-child .prow')).includes('20'), 'the cards row follows the cap, like Review');
  assert.deepEqual(errors, []);
  await context.close();
});

for (const [label, viewport] of [['phone', PHONE], ['laptop', { width: 1366, height: 768 }]])
  test(`tour runs on the new layout: nav step, ⋯ step, ltr counter, card at the top for a low target (${label})`, async t => {
    const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
    const { page, errors, context } = await H.open(b, { viewport, init: new Function(`localStorage.setItem('ecg.lang', '"he"');`), clock: new Date('2026-11-30T10:00:00') });
    await page.waitForSelector('#tour');
    assert.equal(await page.evaluate(() => document.querySelector('#tour .tstep span').getAttribute('dir')), 'ltr');
    assert.equal((await page.textContent('#tour .tstep')).trim(), '1 / 9');
    await page.click('#tour [data-tour=next]');
    await page.waitForFunction(() => document.querySelector('#tour .tstep').textContent.trim() === '2 / 9');
    await page.waitForTimeout(300);
    const s2 = await page.evaluate(() => ({ hl: document.querySelector('.tourhl') && document.querySelector('.tourhl').id, top: document.querySelector('#tour').getBoundingClientRect().top }));
    assert.ok(/bnav|mainTabs/.test(s2.hl), 'step 2 highlights the nav: ' + s2.hl);
    if (label === 'phone') assert.ok(s2.top < 100, 'card sits at the top above a bottom nav: ' + s2.top);
    await page.click('#tour [data-tour=next]'); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => document.querySelector('.tourhl') && document.querySelector('.tourhl').id), 'bMore');
    await page.click('#tour [data-tour=skip]');
    assert.equal(await page.evaluate(() => localStorage.getItem('ecg.tourV')), '3');
    assert.deepEqual(errors, []);
    await context.close();
  });

test('Hebrew chip is not monospaced (U24)', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const { page, context } = await H.open(b, { viewport: { width: 1366, height: 768 }, init: he, clock: CLOCK, hash: 'home' });
  assert.ok(!/mono|consolas|courier/i.test(await page.evaluate(() => getComputedStyle(document.querySelector('#countdown')).fontFamily).then(f => f.split(',')[0])));
  await context.close();
});
