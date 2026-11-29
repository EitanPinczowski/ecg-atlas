// E4: end-to-end user journeys on the built file with a fake clock (Chromium).
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const H = require('./helpers/browser.js');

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
      else if ($('.qopt:not([disabled])')) { $('.qopt:not([disabled])').click(); $('[data-qconf="sure"]').click(); $('#qSubmit').click(); }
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
    for (let i = 0; i < 6 && await page.locator('#tour').count(); i++) { await page.locator('#tour [data-tour="next"]').click(); await page.clock.runFor(300); }
    assert.equal(await page.locator('#tour').count(), 0, 'tour did not finish');
    await today(page);
    const r = await answer(page);
    assert.equal(r.title, 'Session done');
    const before = (await db(page)).attempts.length;
    assert.ok(before >= 8, `${before} attempts`);
    await page.reload();
    await page.waitForFunction(() => window.ECGUI && document.querySelector('button'));
    await page.clock.runFor(500);
    assert.equal((await db(page)).attempts.length, before);
    assert.equal(await page.locator('#tour').count(), 0, 'tour came back after reload');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('flashcard session: 10 cards, Show answer → grade 1–4', { skip: 'awaiting L1/L4' }, () => {});

test('two-device sync: copy the code on A, paste on B, identical due counts', async t => {
  if (!need(t)) return;
  const a = await open({ init: H.noTour }), b = await open({ init: H.noTour });
  try {
    await today(a.page);
    await answer(a.page);
    await H.go(a.page, 'home');
    await a.page.locator('[data-sync="copy"]').click();
    const code = await a.page.locator('#syncOut').inputValue();
    assert.match(code, /^ECG1\./);
    await H.go(b.page, 'home');
    await b.page.locator('[data-sync="paste"]').click();
    await b.page.locator('#syncIn').fill(code);
    await b.page.locator('[data-sync="merge"]').click();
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

test('14-day simulation: daily due count stays under the load-balancer cap', { skip: 'awaiting L1/L4' }, () => {});
test('14-day simulation: every High-yield item gets ≥3 reviews', { skip: 'awaiting L1/L4' }, () => {});
test('14-day simulation: the forecast matches reality', { skip: 'awaiting L1/L4' }, () => {});
test('14-day simulation: leeches open the contrast drill', { skip: 'awaiting L1/L4' }, () => {});

async function startExam(page) {
  await H.go(page, 'quiz');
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
        else if ($('.qopt:not([disabled])')) { $('.qopt:not([disabled])').click(); $('[data-qconf="sure"]').click(); $('#qSubmit').click(); }
        else break;
      }
      return shown;
    });
    assert.equal(feedback, 0, 'feedback shown during the exam');
    assert.equal(await page.locator('#quizView h1').innerText(), 'Exam simulation: results');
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
    assert.equal(await page.locator('#quizView h1').innerText(), 'Exam simulation: results');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
