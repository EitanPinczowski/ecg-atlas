// Agent J (built file, Chromium): the Mid-way state (clock 2 Dec 2026) shows ONE "cards today" number everywhere, the weak-subject new condition
// is the same on Today and Learn, the mistakes deck follows the quiz's list, no Tier 3 opens a session, the quiz home is tidy.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const H = require('./helpers/browser.js');

const STATE = JSON.parse(fs.readFileSync(path.join(__dirname, 'helpers', 'midway-2026-12-02.json'), 'utf8'));
const NOW = new Date('2026-12-02T15:00:00');
let browser;
before(async () => { H.build(); browser = await H.launch(); });
after(async () => { if (browser) await browser.close(); });
const need = t => { if (!browser) { t.skip('Chromium not installed'); return false; } return true; };
const seed = ([st]) => { try { if (!localStorage.getItem('__seeded')) { localStorage.setItem('__seeded', '1'); for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v); } } catch (e) { /* blocked */ } };
const open = (state, o) => H.open(browser, Object.assign({ viewport: { width: 1366, height: 768 }, clock: NOW, init: seed, initArg: [state || STATE] }, o));
const text = (page, sel) => page.locator(sel).first().innerText();
const num = s => +(String(s).match(/\d+/) || [NaN])[0];

test('J1: the plan, the catch-up line and the Cards tab give the same card numbers; the ring and the quiz home say what they count', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open();
  try {
    await page.waitForSelector('.plan');
    const due = +(await page.getAttribute('.plan [data-today-due]', 'data-today-due')), tot = +(await page.getAttribute('.plan [data-today-due]', 'data-today-total'));
    assert.ok(due > 0 && tot > due, `plan due ${due} total ${tot}`);
    const row = await text(page, '.plan [data-today-due]');
    assert.ok(row.includes(String(due)), row);
    const bl = await page.getAttribute('[data-today-backlog]', 'data-today-backlog');
    assert.equal(+bl, due, 'the catch-up line counts the same cards as the plan (no cap set: backlog = due today)');
    assert.ok(num(await text(page, '[data-today-backlog]')) === due);
    const ring = await text(page, '[data-ring-conditions]'); // a count of conditions, not cards
    assert.match(ring, /מצבים|conditions/);
    await H.go(page, 'decks');
    await page.waitForSelector('[data-today-total]');
    assert.equal(+(await page.getAttribute('[data-today-total]', 'data-today-total')), tot, 'the Cards tab header = the plan total');
    const head = await text(page, '[data-today-total]');
    assert.ok(head.includes(String(tot)) && head.includes(String(due)), head);
    // the session itself serves exactly that many
    const c = await page.evaluate(() => ECGReview.counts('all'));
    assert.equal(c.new + c.learning + c.review, tot);
    // the quiz home counts questions, and says so
    await H.go(page, 'quiz');
    const q = await text(page, '[data-q-due]');
    assert.match(q, /שאלות/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('J2: Today\'s new condition and the Learn tab\'s next condition are the same one, from the weakest subject; Learn lists that subject first', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open();
  try {
    await page.waitForSelector('.plan');
    const planId = await page.getAttribute('.plan [data-home="newcond"]', 'data-id');
    const weakCat = await page.evaluate(() => ECGApp.weakCat());
    assert.equal(weakCat, 'ischemia');
    assert.equal(await page.evaluate(id => ECGApp.COND[id].category, planId), weakCat, 'the new condition is in the weakest subject');
    await H.go(page, 'learn');
    const href = await page.getAttribute('a.lrn-next', 'href');
    assert.equal(href, '#atlas-' + planId);
    const first = await page.getAttribute('#lrnList h2', 'data-weak-group');
    assert.equal(first, weakCat, 'the weak subject is the first group');
    const cats = await page.$$eval('#lrnList .lrn-weak + ul [data-cond-row]', els => els.map(e => e.dataset.condRow));
    assert.ok(cats.length > 3);
    for (const id of cats) assert.equal(await page.evaluate(id => ECGApp.COND[id].category, id), weakCat);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('J2b: with no quiz data the new condition is the first in the Learn list, on both screens', async t => {
  if (!need(t)) return;
  const { page, context } = await open({ 'ecg.tourDone': 'true', 'ecg.lang': '"he"' });
  try {
    await page.waitForSelector('.plan');
    const planId = await page.getAttribute('.plan [data-home="newcond"]', 'data-id');
    assert.equal(await page.evaluate(() => ECGApp.weakCat()), null);
    assert.equal(planId, await page.evaluate(() => ECGApp.listOrder().find(id => ECGApp.COND[id].category !== 'ref')));
    await H.go(page, 'learn');
    assert.equal(await page.getAttribute('a.lrn-next', 'href'), '#atlas-' + planId);
    assert.equal(await page.locator('.lrn-weak').count(), 0);
    assert.deepEqual(await page.evaluate(() => ECGApp.listOrder()), await page.evaluate(() => ECGHub.order()), 'one list order');
  } finally { await context.close(); }
});

test('J3: "My mistakes" cards come from the quiz list: no MCQ case cards, same count as the quiz home', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open();
  try {
    await page.waitForSelector('.plan');
    const info = await page.evaluate(() => {
      const R = ECGReview, st = R.load(), cs = R.allCards(), by = Object.fromEntries(cs.map(c => [c.id, c]));
      const ids = SRS.deckIds(cs, 'mistakes', st.cards, Date.now(), Object.assign({}, st.settings, { mistakeConds: ECGQuiz.mistakesList().map(m => ECG_DATA.questions.find(q => q.id === m.qid).conditions[0]) }));
      const c = R.counts('mistakes');
      return { n: ECGQuiz.mistakesCount(), ids: ids.length, types: [...new Set(ids.map(i => by[i].type))], served: c.new + c.learning + c.review };
    });
    assert.ok(info.n > 0 && info.ids > 0, JSON.stringify(info));
    assert.ok(!info.types.includes('quiz'), 'no quiz-case card in the deck: ' + info.types);
    assert.ok(info.served > 0 && info.served <= info.ids);
    await H.go(page, 'review-mistakes');
    await page.waitForSelector('.rv');
    assert.doesNotMatch(await page.locator('.rv').innerText(), /רמה 3 מקרה מהחידון|Quiz case/);
    // the Cards tab and the quiz home name the same number of open mistakes
    await H.go(page, 'decks');
    assert.equal(+(await page.getAttribute('[data-mistakes-open]', 'data-mistakes-open')), info.n);
    await H.go(page, 'quiz');
    assert.equal(+(await page.getAttribute('[data-mistakes]', 'data-mistakes')), info.n);
    assert.equal(await page.locator('#qMist > .mlist li').count(), Math.min(5, info.n));
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('J3b: a wrong (or missing) mock answer becomes an open mistake and a card in the deck', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ 'ecg.tourDone': 'true', 'ecg.lang': '"he"' });
  try {
    await H.go(page, 'mock');
    await page.locator('[data-mk="start"]').click();
    await page.locator('[data-mk="pick"]').first().waitFor();
    // always pick option 1 (some are wrong), and leave the last two unanswered (also misses); finish
    for (let i = 0; i < 8; i++) { await page.keyboard.press('1'); await page.keyboard.press('Enter'); }
    await page.locator('[data-mk="finish"]').click();
    await page.locator('.notice [data-na="0"]').click();
    await page.waitForSelector('[data-mkbd]');
    const wrong = await page.$$eval('[data-mkrev] summary', s => s.filter(x => x.textContent.trim().startsWith('✗')).length);
    assert.ok(wrong >= 2, "wrong or missing: " + wrong);
    const r = await page.evaluate(() => {
      const R = ECGReview, st = R.load(), cs = R.allCards(), by = Object.fromEntries(cs.map(c => [c.id, c]));
      const conds = ECGQuiz.mistakesList().map(m => ECG_DATA.questions.find(q => q.id === m.qid).conditions[0]);
      const ids = SRS.deckIds(cs, 'mistakes', st.cards, Date.now(), { mistakeConds: conds });
      return { n: ECGQuiz.mistakesCount(), cards: ids.length, quiz: ids.filter(i => by[i].type === 'quiz').length };
    });
    assert.ok(r.n >= 1 && r.n <= wrong && r.n >= Math.min(wrong, 6) - 1, 'open mistakes ' + r.n + ' for ' + wrong + ' wrong items');
    assert.ok(r.cards >= r.n && r.quiz === 0, JSON.stringify(r));
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('J4: no weak-subject, Today or practice-by-subject session opens with a Tier 3 item', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open();
  try {
    await page.waitForSelector('.plan');
    const bad = await page.evaluate(() => {
      const QI = Object.fromEntries(ECG_DATA.questions.map(q => [q.id, q])), out = [];
      for (let k = 0; k < 40; k++) for (const [mode, o] of [['practice', { cat: 'ischemia', len: 10 }], ['practice', { cat: 'brady', len: 10 }], ['practice', { cat: 'tachy', len: 10 }], ['today', { n: 5 }], ['today', {}], ['drill', {}]]) {
        ECGQuiz.start(mode, o); const ids = ECGQuiz._session().ids.slice(0, 3);
        if (ids.some(id => QI[id].tier === 3)) out.push(mode + ':' + ids.map(id => QI[id].tier).join(''));
      }
      return out;
    });
    assert.deepEqual(bad, []);
    // through the buttons: the weak subject first question needs no typed reading
    await H.go(page, 'quiz');
    for (let k = 0; k < 6; k++) {
      await H.go(page, 'quiz'); await page.locator('.qsub.weak').click();
      await page.locator('.qopt').first().waitFor({ timeout: 3000 });
      assert.equal(await page.locator('#qReadOk').count(), 0);
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('J5: quiz home: no duplicate "Today\'s session" card, tidy mistakes rows, sprint and flash are reachable and their routes start them', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open();
  try {
    await H.go(page, 'quiz');
    await page.waitForSelector('#qMist');
    assert.equal(await page.locator('#quizView [data-home="today"]').count(), 0);
    assert.doesNotMatch(await page.locator('.qhome').innerText(), /הסשן של היום|Today's session/);
    // each mistakes row is on one line on a laptop: name, date and "try again" share the same top
    const rows = await page.$$eval('#qMist .mlist li', lis => lis.map(li => [...li.children].map(c => Math.round(c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2))));
    assert.ok(rows.length >= 5);
    for (const r of rows) assert.ok(Math.max(...r) - Math.min(...r) <= 6, 'one line: ' + r);
    // visible entries under "more modes"
    await page.locator('#qMore summary').click();
    assert.equal(await page.locator('#qMore [data-qstart="sprint"]').isVisible(), true);
    assert.equal(await page.locator('#qMore [data-qstart="flash"]').isVisible(), true);
    for (const mode of ['sprint', 'flash']) {
      await H.go(page, 'quiz'); await H.go(page, 'quiz-' + mode);
      assert.equal(await page.evaluate(() => ECGQuiz._session() && ECGQuiz._session().mode), mode, '#quiz-' + mode + ' starts the mode');
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
