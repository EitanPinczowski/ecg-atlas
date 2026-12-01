// E4: end-to-end user journeys on the built file with a fake clock (Chromium).
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const H = require('./helpers/browser.js');
const SRS = require('../src/srs.js');

let browser;
before(async () => { H.build(); browser = await H.launch(); });
after(async () => { if (browser) await browser.close(); });
const need = t => { if (!browser) { t.skip('Chromium not installed'); return false; } return true; };

const raw = JSON.parse(fs.readFileSync(path.join(H.ROOT, 'data', 'questions.json'), 'utf8'));
const QS = Array.isArray(raw) ? raw : raw.questions;
const QI = Object.fromEntries(QS.map(q => [q.id, q]));
const START = new Date('2026-11-29T18:00:00'); // two weeks before the 13 Dec exam

const open = o => H.open(browser, Object.assign({ viewport: { width: 1024, height: 800 }, clock: START }, o));
const db = page => page.evaluate(() => JSON.parse(localStorage.getItem('ecg.quiz') || 'null'));

// Answer whatever quiz is on screen (first option, "sure") until it ends or `max` questions are done.
// Runs inside the page: element.click() goes through the same delegated handlers as a tap.
function answer(page, max = 99) {
  return page.evaluate(async max => {
    const $ = s => document.querySelector('#quizView ' + s);
    const settle = () => Promise.resolve();
    let done = 0;
    for (let i = 0; i < 600 && done < max; i++) {
      if ($('#qNextQ')) { $('#qNextQ').click(); done++; }
      else if ($('#qReading')) { const x = $('#qReading'); x.value = 'sinus rhythm, rate 70, narrow QRS'; x.dispatchEvent(new Event('input', { bubbles: true })); $('#qReadOk').click(); }
      else if ($('#qNext')) $('#qNext').click();
      else if ($('.qopt:not([disabled])')) { $('.qopt:not([disabled])').click(); $('#qSubmit').click(); }
      else if ($('[data-qstop]')) $('[data-qstop]').click(); // right answer: the 1.5 s auto-advance would move on by itself
      else break;
      await settle();
    }
    return { done, title: (document.querySelector('#quizView h1') || {}).textContent || '' };
  }, max);
}
async function today(page) {
  await H.go(page, 'home');
  await page.locator('[data-home="today"]:visible').first().click();
  await page.locator('#quizView .qrun').waitFor();
}

test('first visit: tour → today\'s session → answers survive a reload', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open();
  try {
    await page.clock.runFor(500);
    await page.locator('#tour').waitFor();
    for (let i = 0; i < 12 && await page.locator('#tour').count(); i++) { await page.locator('#tour [data-tour="next"]').click(); await page.clock.runFor(300); }
    assert.equal(await page.locator('#tour').count(), 0, 'tour did not finish');
    await today(page);
    const r = await answer(page);
    assert.equal(r.title, 'Session done');
    const before = (await db(page)).attempts.length;
    assert.ok(before >= 5, `${before} attempts`);
    await page.reload();
    await page.waitForFunction(() => window.ECGUI && document.querySelector('button'));
    await page.clock.runFor(500);
    assert.equal((await db(page)).attempts.length, before);
    assert.equal(await page.locator('#tour').count(), 0, 'tour came back after reload');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('flashcard session: 10 cards, Show answer → grade 1–4', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ init: H.noTour });
  try {
    await H.go(page, 'review-all');
    for (let i = 0; i < 10; i++) {
      await page.locator('[data-rv="show"]').click();
      assert.equal(await page.locator('[data-rv="grade"]').count(), 4, `card ${i + 1}`);
      await page.locator(`[data-rv="grade"][data-g="${(i % 4) + 1}"]`).click();
    }
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem('ecg.srs')));
    assert.equal(st.log.length, 10);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('two-device sync: copy the code on A, paste on B, identical due counts', async t => {
  if (!need(t)) return;
  const a = await open({ init: H.noTour }), b = await open({ init: H.noTour });
  try {
    await today(a.page);
    await answer(a.page);
    await H.go(a.page, 'home');
    await a.page.locator('[data-sync="copy"]').click();
    await a.page.waitForFunction(() => /^ECG[12]\./.test(document.querySelector('#syncOut').value)); // compressed asynchronously (fix/f1 C7)
    const code = await a.page.locator('#syncOut').inputValue();
    assert.match(code, /^ECG2\./);
    await H.go(b.page, 'home');
    await b.page.locator('[data-sync="paste"]').click();
    await b.page.locator('#syncIn').fill(code);
    await b.page.locator('[data-sync="merge"]').click();
    await b.page.getByText(/Merged|מוזג/).first().waitFor({ timeout: 5000 });
    // an hour later on both devices
    for (const x of [a, b]) { await x.page.clock.setSystemTime(new Date(START.getTime() + 3600e3)); await H.go(x.page, 'quiz'); await H.go(x.page, 'home'); }
    const view = async x => ({ hero: await x.page.locator('.hero:visible').first().innerText(), db: await db(x.page) });
    const va = await view(a), vb = await view(b);
    assert.equal(vb.hero, va.hero);
    assert.deepEqual(vb.db.attempts, va.db.attempts);
    assert.deepEqual(vb.db.sr, va.db.sr);
    assert.deepEqual([...a.errors, ...b.errors], []);
  } finally { await a.context.close(); await b.context.close(); }
});

test('14-day simulation to 13 Dec: sessions run every day, the last 2 days add no new condition', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ init: H.noTour });
  try {
    const exam = new Date('2026-12-13T08:00:00');
    const seen = new Set();
    let total = 0;
    for (let day = 0; day < 14; day++) {
      const now = new Date(START.getTime() + day * 864e5);
      if (now >= exam) break;
      await page.clock.setSystemTime(now);
      await today(page);
      const r = await answer(page);
      assert.equal(r.title, 'Session done', `day ${day}`);
      const att = (await db(page)).attempts.slice(total);
      total += att.length;
      assert.ok(att.length >= 1 && att.length <= 8, `day ${day}: ${att.length} questions`);
      const left = Math.ceil((exam - now) / 864e5);
      if (left <= 2) {
        const fresh = att.flatMap(a => QI[a.qid].conditions).filter(c => !seen.has(c));
        assert.deepEqual(fresh, [], `new conditions with ${left} days left`);
      }
      att.forEach(a => QI[a.qid].conditions.forEach(c => seen.add(c)));
    }
    const state = await db(page);
    for (const [id, rec] of Object.entries(state.sr)) assert.ok(rec.due <= exam.getTime(), `${id} scheduled after the exam`);
    t.diagnostic(`${total} answers, ${Object.keys(state.sr).length} distinct questions, ${seen.size} conditions`);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

// the study engine over 14 days, in Node: study the whole queue each evening, about 1 answer in 7 is "Again"
function simulate(ids, high, onDay) {
  const cards = {}, r = SRS.rng(7); let log = [];
  const exam = SRS.EXAM_AT;
  for (let day = 0; day < 14; day++) {
    let now = START.getTime() + day * SRS.DAY;
    if (now >= exam) break;
    const due = SRS.queue(ids, cards, log, now).review.length;
    for (let i = 0; i < 2000; i++) {
      const q = SRS.queue(ids, cards, log, now);
      const id = q.next || (q.learning[0] || null);
      if (!id) break;
      if (cards[id] && cards[id].due > now && (cards[id].state === 'learning' || cards[id].state === 'relearning')) now = cards[id].due;
      const a = SRS.answer(cards[id], r() < 0.15 ? 1 : 3, now, { id, high, load: SRS.loadMap(cards) });
      cards[id] = a.card; log.push(a.log); now += 5000;
    }
    if (onDay) onDay({ day, now, due, cards, log });
  }
  return { cards, log };
}
const ids = n => Array.from({ length: n }, (_, i) => 'c' + i);

test('14-day simulation: daily due count stays under the load-balancer cap', () => {
  let max = 0;
  simulate(ids(400), false, d => { max = Math.max(max, d.due); });
  assert.ok(max > 0 && max <= SRS.DEFAULTS.reviewsPerDay, `max due ${max}`);
});
test('14-day simulation: every High-yield item gets ≥3 reviews', () => {
  const list = ids(120), { cards } = simulate(list, true);
  const few = list.filter(id => !cards[id] || cards[id].reps < 3);
  assert.deepEqual(few, []);
});
test('14-day simulation: the forecast matches reality', () => {
  const list = ids(200);
  simulate(list, false, ({ day, now, cards, log }) => {
    if (now + SRS.DAY >= SRS.EXAM_AT) return;
    const f = SRS.forecast(cards, now), q = SRS.queue(list, cards, log, now + SRS.DAY, { reviewsPerDay: 1e6 });
    assert.equal(f[0].n + f[1].n, q.review.length + q.learning.length, `day ${day}`);
  });
});
test('14-day simulation: leeches open the contrast drill', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ init: H.noTour });
  try {
    const now = START.getTime();
    await page.evaluate(now => localStorage.setItem('ecg.srs', JSON.stringify({ cards: { 'ecg:mobitz1': { state: 'review', step: 0, S: 2, D: 8, due: now - 1000, last: now - 3 * 864e5, reps: 12, lapses: 5, ivl: 2 } }, log: [], undo: [], notes: {}, mine: [], flags: {}, settings: { newPerDay: 0 } })), now);
    await H.go(page, 'review-brady');
    await page.locator('[data-rv="show"]').click();
    await page.locator('[data-rv="grade"][data-g="1"]').click();
    await page.locator('[data-rv="drill"]').click();
    await page.locator('.dr-pick').first().waitFor();
    assert.match(page.url(), /#drill-mobitz1$/);
    assert.equal(await page.locator('.dr-pick').count(), 4);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

async function startExam(page) {
  await H.go(page, 'quiz');
  await page.evaluate(() => { const d = document.querySelector('.qmore'); if (d) d.open = true; }); // the timed round is under "עוד מצבים"
  await page.locator('[data-qstart="exam"]').click();
  await page.locator('#quizView .qrun').waitFor();
}

test('exam simulation: 12 questions, no hints or feedback until the end, then a score', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ init: H.noTour });
  try {
    await startExam(page);
    assert.match(await page.locator('.qbar').innerText(), /Question 1\/12/);
    assert.equal(await page.locator('#qHint').count(), 0, 'hint button in exam mode');
    const feedback = await page.evaluate(async () => {
      let shown = 0;
      const $ = s => document.querySelector('#quizView ' + s);
      for (let i = 0; i < 300; i++) {
        if ($('.qfb, .qfull .qbanner')) shown++;
        if ($('#qReading')) { const x = $('#qReading'); x.value = 'sinus rhythm, rate 70, narrow QRS'; x.dispatchEvent(new Event('input', { bubbles: true })); $('#qReadOk').click(); }
        else if ($('.qopt:not([disabled])')) { $('.qopt:not([disabled])').click(); $('#qSubmit').click(); }
        else break;
      }
      return shown;
    });
    assert.equal(feedback, 0, 'feedback shown during the exam');
    assert.equal(await page.locator('#quizView h1').innerText(), 'Timed round: results');
    assert.match(await page.locator('.qbig').innerText(), /^\d+%\s+\(12 questions/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('exam simulation: the 18-minute timer ends the exam', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ init: H.noTour });
  try {
    await startExam(page);
    await page.clock.runFor(1000);
    assert.match(await page.locator('#qTimer').innerText(), /1[78]:\d\d/);
    await page.clock.fastForward('18:00');
    await page.clock.runFor(1000);
    assert.equal(await page.locator('#quizView h1').innerText(), 'Timed round: results');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
