// Fix agent B: mock exam survives a reload (U2), quiz session survives navigation (U3), fewer taps per question and
// a "finish now" summary (U16), clear names (U14). Built file, Chromium, fake clock.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers/browser.js');

let browser;
before(async () => { H.build(); browser = await H.launch(); });
after(async () => { if (browser) await browser.close(); });
const need = t => { if (!browser) { t.skip('Chromium not installed'); return false; } return true; };
const START = new Date('2026-12-01T09:00:00');
const open = o => H.open(browser, Object.assign({ viewport: { width: 1024, height: 800 }, clock: START, init: H.noTour }, o));
// seeded Math.random so the question mix is the same on every run
const seeded = seed => ({ initArg: [seed], init: ([s]) => {
  try { if (!localStorage.getItem('ecg.tourDone')) localStorage.setItem('ecg.tourDone', 'true'); } catch (e) { /* blocked */ }
  let a = s >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
} });
const lsGet = (page, k) => page.evaluate(k => localStorage.getItem(k), k);

// ---- U2: mock exam ----
test('U2: the mock exam resumes after a reload, with the time left, and keeps the picks', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({});
  try {
    await H.go(page, 'mock');
    await page.locator('[data-mk="start"]').click();
    await page.locator('[data-mk="pick"]').first().waitFor();
    await page.keyboard.press('2'); await page.locator('[data-mk="next"]').click();
    await page.keyboard.press('3'); await page.locator('[data-mk="next"]').click();
    const saved = JSON.parse(await lsGet(page, 'ecg.mockRun'));
    assert.equal(saved.items.length, 10); assert.equal(saved.i, 2); assert.ok(saved.picks[0] && saved.picks[1] && !saved.picks[2]);
    await page.clock.runFor(60e3); // one minute passes while she works, then the tab is discarded
    await page.reload(); await page.waitForFunction(() => window.ECGUI && document.querySelector('button'));
    await page.locator('#pageView [data-mk="resume"]').waitFor();
    assert.match(await page.locator('[data-mk="resume"]').innerText(), /Continue\s*\(\s*\d+:\d\d\s*left\)/);
    await page.locator('[data-mk="resume"]').click();
    await page.locator('[data-mk="pick"]').first().waitFor();
    assert.match(await page.locator('.qbar').innerText(), /3\/10/);
    await page.locator('[data-mk="prev"]').click();
    assert.equal(await page.locator('[data-mk="pick"].on').count(), 1, 'the pick of question 2 is back');
    assert.match(await page.locator('#mkTimer').innerText(), /1[34]:\d\d/);
    // finishing clears the saved run
    await page.locator('[data-mk="finish"]').click(); await page.locator('.notice [data-na="0"]').click();
    await page.locator('#pageView h1').waitFor();
    assert.equal(await lsGet(page, 'ecg.mockRun'), null);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('U2 (v26): time that ran out while she was away keeps the exam open with the extra time shown; "discard" clears the run', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({});
  try {
    await H.go(page, 'mock');
    await page.locator('[data-mk="start"]').click(); await page.locator('[data-mk="pick"]').first().waitFor();
    await page.keyboard.press('1');
    await page.reload(); await page.waitForFunction(() => window.ECGUI && document.querySelector('button'));
    await page.locator('[data-mk="discard"]').click();
    await page.locator('#pageView h1').waitFor();
    assert.equal(await lsGet(page, 'ecg.mockRun'), null);
    assert.equal(await page.locator('[data-mk="resume"]').count(), 0);
    // a run whose deadline passed while the tab was gone
    await page.locator('[data-mk="start"]').click(); await page.locator('[data-mk="pick"]').first().waitFor();
    await page.keyboard.press('1');
    await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('ecg.mockRun')); r.deadline = Date.now() - 5000; localStorage.setItem('ecg.mockRun', JSON.stringify(r)); });
    await page.reload(); await page.waitForFunction(() => window.ECGUI && document.querySelector('button'));
    await page.locator('#pageView [data-mk="resume"]').waitFor(); // the exam is still open, not finished
    assert.match(await page.locator('[data-mk="resume"]').innerText(), /time is up/);
    await page.locator('[data-mk="resume"]').click();
    await page.locator('[data-mk="pick"]').first().waitFor(); // still the exam, not the results
    assert.equal(await page.locator('[data-mk="pick"].on').count(), 1, 'her answer is kept');
    await page.locator('#mkTimer.over').waitFor(); assert.match(await page.locator('#mkTimer').innerText(), /\+\d+:\d\d/);
    assert.equal(await page.locator('#mkOver').isVisible(), true);
    assert.ok(await lsGet(page, 'ecg.mockRun'), 'the run is still saved');
    await page.clock.runFor(120e3); assert.match(await page.locator('#mkTimer').innerText(), /\+2:\d\d/, 'extra time keeps counting, the exam does not end');
    await page.locator('[data-mk="finish"]').click(); await page.locator('.notice [data-na="0"]').click();
    await page.locator('#pageView h1').filter({ hasText: 'results' }).waitFor();
    assert.match(await page.locator('.qbig').innerText(), /^\d+\/10$/);
    assert.match(await page.locator('#pageView').innerText(), /extra time: \+2:\d\d/);
    assert.equal(await lsGet(page, 'ecg.mockRun'), null);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('v26: a finished mock stays viewable after she leaves and reloads', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({});
  try {
    await H.go(page, 'mock');
    await page.locator('[data-mk="start"]').click(); await page.locator('[data-mk="pick"]').first().waitFor();
    await page.keyboard.press('2'); await page.locator('[data-mk="next"]').click(); await page.keyboard.press('1');
    await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('ecg.mockRun')); r.deadline = Date.now() - 5000; localStorage.setItem('ecg.mockRun', JSON.stringify(r)); });
    await page.reload(); await page.waitForFunction(() => window.ECGUI && document.querySelector('button'));
    await page.locator('#pageView [data-mk="resume"]').click();
    await page.locator('[data-mk="finish"]').click(); await page.locator('.notice [data-na="0"]').click();
    await page.locator('#pageView h1').filter({ hasText: 'results' }).waitFor();
    const first = await page.locator('.qbig').innerText(), list = await page.locator('[data-mkrev]').allInnerTexts();
    // she leaves, the tab is reloaded later: the history links to the same result
    await H.go(page, 'today'); await page.reload(); await page.waitForFunction(() => window.ECGUI && document.querySelector('button'));
    await H.go(page, 'mock');
    const link = page.locator('#pageView a[href^="#mock-res-"]'); assert.equal(await link.count(), 1, 'the finished mock has a results link');
    await link.click();
    await page.locator('#pageView h1').filter({ hasText: 'results' }).waitFor();
    assert.equal(await page.locator('.qbig').innerText(), first);
    assert.deepEqual(await page.locator('[data-mkrev]').allInnerTexts(), list);
    // #mock-run after a reload shows the latest result, not the start page
    await page.reload(); await H.go(page, 'mock-run');
    await page.locator('#pageView h1').filter({ hasText: 'results' }).waitFor();
    assert.equal(await page.locator('.qbig').innerText(), first);
    // the saved result does not reopen as a running exam
    assert.equal(await page.locator('[data-mk="pick"]').count(), 0);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('v26: practice does not end when its time is up (timed round counts extra time; the sprint lets her finish the ECG on screen)', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({});
  try {
    // timed round: the deadline passes, the question stays, the timer counts the extra time in red
    await H.go(page, 'quiz');
    await page.evaluate(() => ECGQuiz.start('exam'));
    await page.locator('#quizView .qstem').first().waitFor();
    const qn = async () => (await page.locator('#quizView .qbar').innerText()).match(/Question \d+\/\d+/)[0];
    const q1 = await qn();
    await page.evaluate(() => { ECGQuiz._session().deadline = Date.now() - 5000; });
    await page.clock.runFor(2000);
    await page.locator('#qTimer.over').waitFor();
    assert.match(await page.locator('#qTimer').innerText(), /\+0:0\d/);
    assert.ok(await page.locator('#quizView .qstem').count() > 0, 'the question is still there');
    assert.equal(await qn(), q1, 'still on the same question');
    await page.clock.runFor(90e3);
    assert.match(await page.locator('#qTimer').innerText(), /\+1:3\d/, 'extra time keeps counting');
    await page.locator('[data-qfinish]').click();
    await page.locator('#quizView .qsum').waitFor();
    assert.match(await page.locator('#quizView .qsum').innerText(), /extra time: \+1:3\d/);
    // sprint: time is up while an ECG is on screen; she can still answer it and see the feedback, the score comes on Next
    await page.evaluate(() => ECGQuiz.start('sprint'));
    await page.locator('[data-qsp]').first().waitFor();
    await page.evaluate(() => { ECGQuiz._session().deadline = Date.now() - 1000; });
    await page.clock.runFor(2000);
    assert.ok(await page.locator('[data-qsp]').count() > 0, 'the ECG on screen can still be answered');
    assert.match(await page.locator('#qTimer').innerText(), /time is up/);
    await page.locator('[data-qsp]').first().click();
    assert.equal(await page.locator('#quizView h1').filter({ hasText: 'Sprint over' }).count(), 0, 'no score before she has seen the feedback');
    await page.keyboard.press('Enter');
    await page.locator('#quizView h1').filter({ hasText: 'Sprint over' }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

// ---- U3: quiz session survives navigation ----
async function startPractice(page, tier = '1', cat = '') {
  await H.go(page, 'quiz');
  await page.evaluate(() => { const d = document.querySelector('.qopts'); if (d) d.open = true; }); // the options sit under a disclosure now
  if (cat) await page.selectOption('#qCat', cat);
  await page.selectOption('#qTier', tier);
  await page.locator('[data-qstart="practice"]').click();
  await page.locator('.qopt').first().waitFor();
}
const answer = async (page, wrong) => {
  const id = await page.evaluate(w => { const S = ECGQuiz._session(), c = S.cur, st = c.q.steps[c.step]; return (w ? st.options.find(o => !o.correct) : st.options.find(o => o.correct)).id; }, !!wrong);
  await page.locator(`[data-qopt="${id}"]`).click(); await page.locator('#qSubmit').click();
};

test('U3: the quiz session survives #atlas-… → #quiz, the home offers "Continue question X/Y", the chip leads back', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({});
  try {
    await startPractice(page);
    await answer(page, false); await page.locator('.qauto [data-qstop]').click(); // look at question 1's feedback
    await page.locator('#qNextQ').click(); // now on question 2
    assert.deepEqual(await page.evaluate(() => { const s = ECGQuiz.openSession(); return { i: s.i, n: s.n, route: s.route }; }), { i: 2, n: 10, route: 'quiz-practice' });
    await H.go(page, 'atlas-af');
    const chip = page.locator('#qResumeChip');
    assert.match(await chip.innerText(), /Back to question 2\/10/);
    await H.go(page, 'quiz');
    assert.match(await page.locator('.qresume').innerText(), /Continue question 2\/10/);
    assert.equal(await page.locator('#quizView h1').innerText(), 'Practice');
    await page.locator('[data-qresume]').click();
    await page.locator('.qopt').first().waitFor();
    assert.match(await page.locator('.qbar').innerText(), /Question 2\/10/);
    assert.equal(await page.locator('#qResumeChip').count(), 0, 'no chip inside the quiz');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('U3: browser Back from the Atlas keeps the full feedback of a wrong answer', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({});
  try {
    await startPractice(page);
    await answer(page, true);
    await page.locator('.qfull .qbanner').waitFor();
    await page.locator('[data-qatlas]').click();
    await page.waitForFunction(() => /^#atlas-/.test(location.hash));
    await page.goBack();
    await page.locator('.qfull .qbanner').waitFor();
    assert.equal(await page.locator('#qNextQ').count(), 1, 'the way forward is there');
    assert.equal(await page.locator('.qfull canvas').count() >= 1, true);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

// ---- U16: taps ----
// Plays 10 practice questions like the UX journey: right answers, every third one wrong; counts every tap (option, submit,
// reading focus + lock, Next…). Waiting for the 1.5 s auto-advance costs no tap.
async function play(page, n = 10) {
  let taps = 0, q = 0;
  for (let guard = 0; guard < 400; guard++) {
    const s = await page.evaluate(() => {
      const $ = x => document.querySelector('#quizView ' + x);
      return { sum: !!$('.qsum'), read: !!$('#qReading'), opt: !!$('.qopt:not([disabled])'), auto: !!$('.qauto'), next: !!$('#qNext'), nextQ: !!$('#qNextQ') };
    });
    if (s.sum) break;
    if (s.read) { await page.locator('#qReading').fill('sinus rhythm rate 80 normal axis normal QRS'); await page.locator('#qReadOk').click(); taps += 2; }
    else if (s.opt) { await answer(page, q % 3 === 1); taps += 2; }
    else if (s.auto) await page.clock.runFor(1600);
    else if (s.next) { await page.locator('#qNext').click(); taps++; }
    else if (s.nextQ) { await page.locator('#qNextQ').click(); taps++; }
    else await page.clock.runFor(100);
    q = await page.evaluate(() => (ECGQuiz._session() ? ECGQuiz._session().i : 99));
  }
  return taps;
}

test('U16: 10 practice questions take ≤ 40 taps (before: 81 in the UX journey), single-step questions with every third answer wrong', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open(seeded(7));
  try {
    await H.go(page, 'quiz');
    await page.evaluate(() => { const d = document.querySelector('.qopts'); if (d) d.open = true; }); await page.selectOption('#qTier', '1'); // tier 1 + tier 2 are single-step; the four-step tier-3 cases are measured below
    await page.locator('[data-qstart="practice"]').click(); await page.locator('.qopt').first().waitFor();
    assert.equal(await page.evaluate(() => ECGQuiz._session().ids.length), 10, 'practice defaults to 10 questions');
    const taps = await play(page);
    console.log('  taps for 10 tier-1 questions (every 3rd wrong):', taps);
    assert.ok(taps <= 40, `taps: ${taps}`);
    assert.match(await page.locator('#quizView h1').innerText(), /Session done/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('U16: ischaemia incl. its six four-step cases, 10 questions: taps measured over three seeded draws (typically 40-65, was 81)', async t => {
  if (!need(t)) return;
  const res = [];
  for (const seed of [3, 11, 29]) {
    const { page, context } = await open(seeded(seed));
    try {
      await page.evaluate(() => 0);
      await H.go(page, 'quiz');
      await page.evaluate(() => { const d = document.querySelector('.qopts'); if (d) d.open = true; }); await page.selectOption('#qCat', 'ischemia');
      await page.locator('[data-qstart="practice"]').click(); await page.locator('.qopt, #qReading').first().waitFor();
      res.push(await play(page));
    } finally { await context.close(); }
  }
  console.log('  taps for 10 ischaemia questions, seeds 3/11/29:', res.join(' / '));
  assert.ok(res.reduce((a, b) => a + b, 0) / res.length <= 60, `average ${res}`);
});

test('U16: confidence is optional (a plain Submit counts as "sure") and a confidence tap submits', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open(seeded(5));
  try {
    await startPractice(page);
    await answer(page, true); // plain Submit
    await page.locator('#qNextQ').waitFor();
    assert.equal(await page.evaluate(() => ECGQuiz._session().results[0].steps[0].conf), 'sure');
    await page.locator('#qNextQ').click();
    const id = await page.evaluate(() => ECGQuiz._session().cur.q.steps[0].options.find(o => !o.correct).id);
    await page.locator(`[data-qopt="${id}"]`).click(); await page.locator('[data-qconf="guess"]').click();
    await page.locator('#qNextQ').waitFor();
    assert.equal(await page.evaluate(() => ECGQuiz._session().results[1].steps[0].conf), 'guess');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('U16: a right answer moves on after 1.5 s, "Stop" keeps the feedback', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open(seeded(5));
  try {
    await startPractice(page);
    await answer(page, false);
    await page.locator('.qauto').waitFor();
    await page.clock.runFor(1000);
    assert.match(await page.locator('.qbar').innerText(), /Question 1\/10/);
    await page.clock.runFor(700);
    assert.match(await page.locator('.qbar').innerText(), /Question 2\/10/);
    await answer(page, false);
    await page.locator('.qauto [data-qstop]').click();
    await page.clock.runFor(3000);
    assert.match(await page.locator('.qbar').innerText(), /Question 2\/10/, 'stopped');
    assert.equal(await page.locator('#qNextQ').count(), 1);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('U16: "Finish now" shows score, mistakes with links and the weakest topic', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open(seeded(5));
  try {
    await startPractice(page);
    await answer(page, false); await page.clock.runFor(1600);
    await answer(page, true); await page.locator('#qNextQ').click();
    await page.locator('.qopt').first().waitFor();
    await page.locator('.qbar [data-qfinish]').click();
    const sum = page.locator('.qsum');
    await sum.waitFor();
    const txt = await sum.innerText();
    assert.match(txt, /Session summary/);
    assert.match(txt, /Fully correct:\s*1\/2/);
    assert.match(txt, /Answered 2 of 10 questions/);
    assert.match(txt, /Weakest topic:/);
    assert.equal(await sum.locator('[data-qreview]').count(), 1);
    await sum.locator('[data-qatlas]').first().click();
    await page.waitForFunction(() => /^#atlas-/.test(location.hash));
    assert.equal(await page.evaluate(() => ECGQuiz.openSession()), null, 'a finished session is gone');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

// ---- U14: names, Hebrew ----
test('U14 (he): quiz h1 is "תרגול", the timed round is not called a mock exam, today has an honest length, resume reads naturally', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ init: () => { try { localStorage.setItem('ecg.lang', '"he"'); localStorage.setItem('ecg.tourDone', 'true'); } catch (e) { /* blocked */ } } });
  try {
    await H.go(page, 'quiz');
    assert.equal(await page.locator('#quizView h1').innerText(), 'תרגול');
    const home = await page.locator('#quizView').innerText();
    assert.doesNotMatch(home, /הסשן של היום/, 'the Today plan covers the day: no second "today" card on the quiz home');
    assert.match(await page.locator('#quizView .qmore').textContent(), /סבב מתוזמן/); // under "עוד מצבים"
    assert.doesNotMatch(home, /סימולציית מבחן/);
    assert.equal(await page.locator('#quizView a[href="#mock"]').count(), 1, 'one way to the mock exam');
    assert.doesNotMatch(await page.locator('#quizView').innerText(), /[A-Za-z]{4,}\s+[A-Za-z]{4,}\s+[A-Za-z]{4,}/, 'no English sentences on the Hebrew home');
    await page.evaluate(() => { const d = document.querySelector('.qopts'); if (d) d.open = true; }); await page.selectOption('#qTier', '1'); await page.locator('[data-qstart="practice"]').click(); await page.locator('.qopt').first().waitFor();
    await H.go(page, 'atlas-af');
    assert.match(await page.locator('#qResumeChip').innerText(), /חזרה לשאלה 1\/10/);
    await H.go(page, 'quiz');
    assert.match(await page.locator('.qresume').innerText(), /המשך שאלה 1\/10/);
    assert.match(await page.locator('.qresume [data-qfinish]').innerText(), /סיום עכשיו/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
