// agent H: Learn list with progress dots, the condition hub (5 steps + one next-step button), the Cards tab (queue first),
// the Practice home (subjects first, "עוד מצבים", one-sentence tracker), and that every old route still loads.
'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers/browser.js');

const browsers = {};
after(async () => { for (const b of Object.values(browsers)) if (b) await b.close(); });
const get = async e => (e in browsers ? browsers[e] : (browsers[e] = await H.launch(e).catch(() => null)));
const he = new Function(`try { localStorage.setItem('ecg.lang', '"he"'); localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.tourV', '3'); } catch (e) { /* blocked */ }`);
const en = new Function(`try { localStorage.setItem('ecg.lang', '"en"'); localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.tourV', '3'); } catch (e) { /* blocked */ }`);
const PHONE = { width: 390, height: 844 };
const CLOCK = new Date('2026-12-01T09:00:00');
const open = async (o = {}) => { const b = await get('chromium'); if (!b) return null; return H.open(b, Object.assign({ viewport: PHONE, init: he, clock: CLOCK }, o)); };
const COND = 'wellens'; // Medium yield, has a story, cards and 2 questions

// ---- Learn list ----
test('Learn list: ordered by exam weight, 3 progress dots per condition, a next-condition line, search works', async t => {
  const x = await open({ hash: 'learn' }); if (!x) return t.skip('chromium not installed');
  const { page, errors, context } = x;
  await page.waitForSelector('.lrn-row');
  const rows = await page.evaluate(() => [...document.querySelectorAll('.lrn-row')].map(r => ({ id: r.dataset.condRow, dots: r.querySelectorAll('.lrn-dots .dot').length, on: r.querySelectorAll('.lrn-dots .dot.on').length })));
  assert.equal(rows.length, 54);
  assert.ok(rows.every(r => r.dots === 3), 'three dots on every row');
  const yl = await page.evaluate(() => [...document.querySelectorAll('.lrn-row')].map(r => ECG_DATA.conditions.find(c => c.id === r.dataset.condRow).examYield.level));
  const rank = { High: 0, Med: 1, Low: 2 };
  for (let i = 1; i < yl.length; i++) assert.ok(rank[yl[i]] >= rank[yl[i - 1]], 'High yield first, then Medium, then Low (row ' + i + ')');
  assert.equal(yl[0], 'High');
  const heads = await page.locator('.lrn-h').allInnerTexts();
  assert.deepEqual(heads, ['תשואה גבוהה', 'תשואה בינונית', 'תשואה נמוכה']);
  assert.ok(/המצב הבא/.test(await page.locator('.lrn-next').innerText()), 'the "next condition" line is at the top');
  assert.equal(rows.reduce((a, r) => a + r.on, 0), 0, 'a fresh device: every dot empty');

  // progress: open a condition, review one of its cards, answer one of its questions -> three dots on that row
  await page.evaluate(id => {
    const sn = JSON.parse(localStorage.getItem('ecg.seen') || '{}'); sn[id] = Date.now(); localStorage.setItem('ecg.seen', JSON.stringify(sn));
    const st = ECGReview.load(), c = ECGReview.allCards().find(k => ECGReview.inCond(k, id)); st.cards[c.id] = { state: 'review', due: Date.now() + 3 * 864e5, stability: 5, difficulty: 5, reps: 2, lapses: 0, last: Date.now() }; ECGReview.save(st);
    const db = ECGQuiz._db(), q = ECG_DATA.questions.find(k => k.conditions.includes(id)); db.attempts.push({ qid: q.id, t: Date.now(), mode: 'practice', steps: [{ ok: true }], frac: 1, tags: [] }); ECGQuiz._setDb(db); ECGApp.route();
  }, COND);
  await page.waitForSelector('.lrn-row');
  assert.equal(await page.locator(`.lrn-row[data-cond-row="${COND}"] .dot.on`).count(), 3);
  assert.equal(await page.locator('.lrn-dots .dot.on').count(), 3, 'no other row changed');

  // search keeps working (Hebrew, English, abbreviation)
  for (const [q, want] of [['WPW', 'wpw'], ['וולנס', COND], ['lbbb', 'lbbb']]) {
    await page.fill('#lrnQ', q);
    const ids = await page.evaluate(() => [...document.querySelectorAll('.lrn-row')].map(r => r.dataset.condRow));
    assert.ok(ids.includes(want) && ids.length < 12, q + ' finds ' + want + ' (' + ids.length + ' rows)');
  }
  await page.fill('#lrnQ', ''); assert.equal(await page.locator('.lrn-row').count(), 54);
  await page.locator(`.lrn-row[data-cond-row="${COND}"]`).click();
  await page.waitForFunction(h => location.hash === h, '#atlas-' + COND);
  assert.deepEqual(errors, []);
  await context.close();
});

test('the Learn and Cards slots go to the Learn list and the queue-first Cards tab', async t => {
  const x = await open({ hash: 'home' }); if (!x) return t.skip('chromium not installed');
  const { page, context } = x;
  await page.click('#bnav [data-slot=learn]'); await page.waitForFunction(() => location.hash === '#learn'); await page.waitForSelector('.lrn-row');
  await page.waitForSelector('#bnav [data-slot=learn][aria-current=page]');
  await page.click('#bnav [data-slot=cards]'); await page.waitForFunction(() => location.hash === '#decks'); await page.waitForSelector('.dk-queue');
  await page.waitForSelector('#bnav [data-slot=cards][aria-current=page]');
  await context.close();
});

// ---- the hub ----
test('hub: 5 steps, and the one next-step button follows story -> cards -> questions -> next condition', async t => {
  const x = await open({ hash: 'atlas-' + COND }); if (!x) return t.skip('chromium not installed');
  const { page, errors, context } = x;
  await page.waitForSelector('.hub .hs');
  assert.equal(await page.locator('.hub .hs').count(), 5, 'five steps');
  const steps = await page.locator('.hub .hs .hs-t').allInnerTexts();
  assert.deepEqual(steps, ['לראות', 'סיפור', 'לשנן', 'ליישם', 'לא להתבלבל עם']);
  assert.equal(await page.locator('.hub .hs').first().evaluate(e => e.classList.contains('on') && e.classList.contains('done')), true, 'step 1 (see) is open by default');
  const next = () => page.locator('.hub-next').innerText();
  assert.match(await next(), /הצעד הבא: לראות איך זה קורה/);
  assert.equal(await page.locator('.hub-next').getAttribute('href'), '#story-' + COND);

  // story seen
  await H.go(page, 'story-' + COND);
  for (let i = 0; i < 12 && await page.locator('[data-st=next]:not([disabled])').count(); i++) await page.click('[data-st=next]');
  await H.go(page, 'atlas-' + COND);
  const n = await page.evaluate(id => ECGReview.counts('cond-' + id).new, COND);
  assert.ok(n > 0);
  assert.match(await next(), new RegExp('הצעד הבא: לשנן: ' + n + ' כרטיסים'), await next());
  assert.equal(await page.locator('.hub-next').getAttribute('href'), '#review-cond-' + COND);
  assert.match(await page.locator('.hub .hs').nth(1).innerText(), /נצפה ✓/);

  // its cards reviewed
  await page.evaluate(id => { const st = ECGReview.load(), now = Date.now(); ECGReview.allCards().filter(k => ECGReview.inCond(k, id)).forEach(c => { st.cards[c.id] = { state: 'review', due: now + 4 * 864e5, stability: 5, difficulty: 5, reps: 2, lapses: 0, last: now }; }); ECGReview.save(st); ECGApp.route(); }, COND);
  await page.waitForSelector('.hub-next');
  assert.match(await next(), /הצעד הבא: ליישם: 2 שאלות/, await next());
  assert.match(await page.locator('.hub .hs').nth(2).innerText(), /\d+\/\d+ כרטיסים/);

  // its questions answered -> the next condition
  await page.evaluate(id => { const db = ECGQuiz._db(); ECG_DATA.questions.filter(k => k.conditions.includes(id)).forEach(q => db.attempts.push({ qid: q.id, t: Date.now(), mode: 'practice', steps: [{ ok: true }], frac: 1, tags: [] })); ECGQuiz._setDb(db); ECGApp.route(); }, COND);
  await page.waitForSelector('.hub-next');
  assert.match(await next(), /הצעד הבא: המצב הבא: /, await next());
  const href = await page.locator('.hub-next').getAttribute('href');
  assert.ok(/^#atlas-/.test(href) && href !== '#atlas-' + COND, href);
  assert.deepEqual(errors, []);
  await context.close();
});

test('hub step 3 opens only this condition\'s cards; step 4 starts only its questions; a condition without questions says so', async t => {
  const x = await open({ hash: 'atlas-' + COND }); if (!x) return t.skip('chromium not installed');
  const { page, errors, context } = x;
  await page.waitForSelector('.hub .hs');
  await page.click('a[data-hubstep=cards]');
  await page.waitForFunction(h => location.hash === h, '#review-cond-' + COND);
  await page.waitForSelector('.rv-card');
  const q = await page.evaluate(id => { const all = ECGReview.newQueue('cond-' + id), every = ECGReview.newQueue('all'); return { n: all.length, only: all.every(c => ECGReview.byId(c) && ECGReview.byId(c).cond === id), allN: every.length, shownCond: null }; }, COND);
  assert.ok(q.n > 0 && q.n < q.allN && q.only, JSON.stringify(q));
  // the card on screen is one of them: answer 3 and check every one belonged to the condition
  const seen = [];
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press(' '); await page.waitForSelector('.rv-g.g3');
    seen.push(await page.evaluate(() => { const st = ECGReview.load(); return st.log.length; }));
    await page.keyboard.press('3'); await page.waitForTimeout(80);
  }
  const used = await page.evaluate(id => ECGReview.load().log.map(e => ECGReview.byId(e.id) && ECGReview.byId(e.id).cond), COND);
  assert.equal(used.length, 3); assert.ok(used.every(c => c === COND), 'every graded card is ' + COND + ': ' + used);
  assert.ok(await page.locator('a.btn[href="#atlas-' + COND + '"]').count(), 'the way back to the condition is in the header');

  // step 4: a quiz with this condition's questions only
  await H.go(page, 'atlas-' + COND); await page.waitForSelector('.hub .hs');
  await page.click('.hub button[data-hub=quiz]');
  await page.waitForFunction(() => location.hash === '#quiz-practice'); await page.waitForSelector('.qopt, #qReading');
  const s = await page.evaluate(id => { const S = ECGQuiz._session(); return { n: S.ids.length, ok: S.ids.every(q => ECG_DATA.questions.find(k => k.id === q).conditions.includes(id)) }; }, COND);
  assert.ok(s.n >= 1 && s.ok, JSON.stringify(s));

  // a condition with no questions
  await H.go(page, 'atlas-normal'); await page.waitForSelector('.hub .hs');
  const none = await page.evaluate(() => ECG_DATA.questions.filter(q => q.conditions.includes('normal')).length);
  if (none === 0) { assert.equal(await page.locator('.hub .hs').nth(3).isDisabled(), true); assert.match(await page.locator('.hub .hs').nth(3).innerText(), /אין עדיין שאלות/); }
  assert.deepEqual(errors, []);
  await context.close();
});

test('hub step 5: 2-3 look-alikes side by side with the tell, each linked to its hub and to the pair', async t => {
  const x = await open({ hash: 'atlas-lbbb' }); if (!x) return t.skip('chromium not installed');
  const { page, context } = x;
  await page.waitForSelector('.hub .hs');
  await page.click('.hub button[data-hub=alike]');
  await page.waitForSelector('#hubAlike[open]');
  const want = await page.evaluate(() => ECG_DATA.conditions.find(c => c.id === 'lbbb').lookAlikes.slice(0, 3).map(l => l.id));
  const links = await page.locator('.hub-pair .hp-b').evaluateAll(a => a.map(x => x.getAttribute('href')));
  assert.deepEqual(links, want.map(i => '#atlas-' + i));
  assert.ok(links.length >= 2 && links.length <= 3);
  assert.equal(await page.locator('.hub-pair .hp-tell').count(), links.length);
  assert.equal(await page.locator('.hub-pair a[href^="#traps-lbbb_vs_"]').count(), links.length);
  await page.locator('.hub-pair .hp-b').first().click();
  await page.waitForFunction(h => location.hash === h, links[0]);
  await context.close();
});

test('story end: the last frame links to its cards and back to the hub', async t => {
  const x = await open({ hash: 'story-' + COND }); if (!x) return t.skip('chromium not installed');
  const { page, errors, context } = x;
  await page.waitForSelector('[data-st=next]');
  assert.equal(await page.locator('#stOnward').count(), 0, 'not on the first frame');
  for (let i = 0; i < 12 && await page.locator('[data-st=next]:not([disabled])').count(); i++) await page.click('[data-st=next]');
  await page.waitForSelector('#stOnward');
  assert.equal(await page.locator('#stOnward a[href="#review-cond-' + COND + '"]').count(), 1, 'step 3 link');
  assert.equal(await page.locator('#stOnward a[href="#atlas-' + COND + '"]').count(), 1, 'back to the hub');
  assert.ok(await page.evaluate(id => !!JSON.parse(localStorage.getItem('ecg.storyDone') || '{}')[id], COND), 'story is remembered as seen');
  await page.click('#stOnward a[href="#review-cond-' + COND + '"]');
  await page.waitForFunction(h => location.hash === h, '#review-cond-' + COND);
  assert.deepEqual(errors, []);
  await context.close();
});

test('hub works in English too', async t => {
  const x = await open({ hash: 'atlas-' + COND, init: en }); if (!x) return t.skip('chromium not installed');
  const { page, errors, context } = x;
  await page.waitForSelector('.hub .hs');
  assert.deepEqual(await page.locator('.hub .hs .hs-t').allInnerTexts(), ['See', 'Story', 'Memorise', 'Apply', 'Do not confuse with']);
  assert.match(await page.locator('.hub-next').innerText(), /Next step: Watch how it happens/);
  assert.deepEqual(errors, []);
  await context.close();
});

// ---- Cards tab ----
test('Cards tab: the queue and one start button first, the deck picker second, Drill/Browse/Stats under "פרטים", Terms off', async t => {
  const x = await open({ hash: 'decks' }); if (!x) return t.skip('chromium not installed');
  const { page, errors, context } = x;
  await page.waitForSelector('.dk-queue');
  const order = await page.evaluate(() => { const s = document.querySelector('.dk'), kids = [...s.children].map(c => c.className || c.tagName); return { q: kids.findIndex(k => /dk-queue/.test(k)), list: kids.findIndex(k => /dk-list/.test(k)) }; });
  assert.ok(order.q >= 0 && order.list > order.q, 'queue before the deck picker: ' + JSON.stringify(order));
  assert.match(await page.locator('.dk-qline').innerText(), /חזרה: \d+ כרטיסים לפניך/);
  assert.equal(await page.locator('a.dk-start[href="#review-all"]').count(), 1);
  const sum = page.locator('.dk-more summary'); assert.equal((await sum.innerText()).trim(), 'פרטים');
  assert.equal(await page.locator('.dk-more').evaluate(d => d.open), false, 'closed by default');
  for (const h of ['#browse', '#stats']) assert.equal(await page.locator('.dk-more a[href="' + h + '"]').count(), 1, h + ' is under Details');
  assert.equal(await page.locator('.dk-more a[href="#browse"]').isVisible(), false);
  await sum.click(); assert.equal(await page.locator('.dk-more a[href="#browse"]').isVisible(), true);
  assert.equal(await page.locator('a[href="#review-terms"]').count(), 0, 'Terms deck is off by default');
  assert.equal(await page.locator('[data-rv="terms"]').count(), 1, 'and can be switched on');
  await page.click('a.dk-start'); await page.waitForFunction(() => location.hash === '#review-all');
  assert.deepEqual(errors, []);
  await context.close();
});

// ---- Practice home ----
test('Practice home: subjects on top (10 each), my mistakes slot, "עוד מצבים", one-sentence tracker + פרטים', async t => {
  const x = await open({ hash: 'quiz' }); if (!x) return t.skip('chromium not installed');
  const { page, errors, context } = x;
  await page.waitForSelector('.qprac');
  const pos = await page.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect().top; return { prac: y('.qprac'), mist: y('.qmist'), more: y('.qmore'), track: y('.qtrack') }; });
  assert.ok(pos.prac < pos.mist && pos.mist < pos.more && pos.more < pos.track, JSON.stringify(pos));
  assert.equal(await page.locator('.qsubj [data-qpractice]').count(), 6);
  assert.equal(await page.locator('.qmore summary').innerText(), 'עוד מצבים');
  assert.equal(await page.locator('.qmore').evaluate(d => d.open), false);
  for (const m of ['exam', 'sprint', 'flash']) assert.equal(await page.locator(`.qmore [data-qstart="${m}"]`).count(), 1, m + ' is under More modes');
  assert.equal(await page.locator('.qmist').count(), 1);
  assert.equal(await page.evaluate(() => typeof ECGQuiz.mistakesCount()), 'number');
  assert.equal(await page.evaluate(() => ECGQuiz.mistakesCount()), 0, 'no data -> 0');
  assert.match(await page.locator('.qtrack-s').innerText(), /אין מספיק תשובות/);

  // weakest sentence once there is data: ischaemia answered wrong 4 times
  await page.evaluate(() => { const db = ECGQuiz._db(), qs = ECG_DATA.questions.filter(q => q.category === 'ischemia').slice(0, 4); qs.forEach(q => db.attempts.push({ qid: q.id, t: Date.now(), mode: 'practice', steps: [{ ok: false }], frac: 0, tags: [] })); ECGQuiz._setDb(db); ECGApp.route(); });
  await page.waitForSelector('.qtrack-s');
  assert.match(await page.locator('.qtrack-s').innerText(), /^החלש ביותר: איסכמיה, 0%$/);
  assert.equal(await page.evaluate(() => ECGQuiz.mistakesCount()), 4);
  assert.match(await page.locator('.qmist .chip').innerText(), /^4$/);
  assert.equal(await page.locator('.qsub.weak').count(), 1);

  // one tap on a subject starts 10 questions
  await page.click('.qsub[data-qpractice="tachy"]');
  await page.waitForFunction(() => location.hash === '#quiz-practice'); await page.waitForSelector('.qopt, #qReading');
  assert.equal(await page.evaluate(() => ECGQuiz._session().ids.length), 10);
  assert.ok(await page.evaluate(() => ECGQuiz._session().ids.every(id => ECG_DATA.questions.find(q => q.id === id).category === 'tachy')));
  // פרטים opens the old tracker
  await H.go(page, 'quiz'); await page.waitForSelector('.qtrack');
  await page.click('.qtrack [data-qgo=tracker]'); await page.waitForSelector('.tracker');
  assert.deepEqual(errors, []);
  await context.close();
});

// ---- old routes ----
test('every old route still loads (and the new ones)', async t => {
  const x = await open({ hash: 'home' }); if (!x) return t.skip('chromium not installed');
  const { page, errors, context } = x;
  const routes = ['learn', 'atlas', 'atlas-af', 'atlas-wellens-evolving', 'quiz', 'quiz-tracker', 'quiz-today', 'review', 'review-all', 'review-hy', 'review-cond-wellens', 'decks', 'drill-mobitz1', 'stats', 'browse', 'story-wellens', 'traps', 'trees', 'sandbox', 'ref', 'terms', 'lab', 'mock', 'anki', 'help', 'extras', 'home'];
  for (const r of routes) {
    await H.go(page, r);
    const n = await page.evaluate(() => (document.querySelector('main:not([hidden])') || { innerText: '' }).innerText.length);
    assert.ok(n > 15, r + ' renders (' + n + ')');
  }
  assert.deepEqual(errors, []);
  await context.close();
});
