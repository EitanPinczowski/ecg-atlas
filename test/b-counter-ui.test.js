// fix/b: every screen shows the same Hebrew day count, an old quiz-db date can't disagree, and the header turns over at midnight.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers/browser.js');

let browser;
before(async () => { browser = await H.launch(); });
after(async () => { if (browser) await browser.close(); });

const init = () => {
  localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.lang', '"he"');
  if (!localStorage.getItem('ecg.examDate')) { localStorage.setItem('ecg.examDate', '"2026-12-13"'); localStorage.setItem('ecg.examDateSet', 'true'); }
  // a stale mirror in the quiz db (the old 12 Dec default) must not win anywhere
  if (!localStorage.getItem('ecg.quiz')) localStorage.setItem('ecg.quiz', JSON.stringify({ v: 1, attempts: [], sr: {}, examDate: '2026-12-12' }));
};
const txt = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.trim() : null; }, sel);

test('header, home and quiz show the same Hebrew count; it changes at midnight, not at 08:00', async t => {
  if (!browser) return t.skip('Chromium not installed');
  const { page, errors, context } = await H.open(browser, { init, clock: new Date('2026-11-30T07:30:00'), hash: 'home', viewport: { width: 1024, height: 800 } });
  assert.equal(await txt(page, '#countdown'), 'עוד 13 ימים למבחן');
  const home = await page.evaluate(() => [...document.querySelectorAll('#pageView .chip.big')].map(e => e.textContent.trim()));
  assert.ok(home.length && home.every(s => s === 'עוד 13 ימים למבחן'), JSON.stringify(home));
  await H.go(page, 'quiz');
  const quiz = await page.evaluate(() => [...document.querySelectorAll('#quizView .chip')].map(e => e.textContent.trim()).filter(s => /מבחן/.test(s)));
  assert.ok(quiz.length && quiz.every(s => s === 'עוד 13 ימים למבחן'), JSON.stringify(quiz));
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('ecg.quiz')).examDate), '2026-12-13', 'quiz db mirror re-synced');
  // 08:01 the same day: unchanged
  await page.clock.fastForward('00:31:00'); assert.equal(await txt(page, '#countdown'), 'עוד 13 ימים למבחן');
  // past midnight: the header turns over by itself (minute tick)
  await page.clock.fastForward('16:00:00'); await page.clock.runFor(61000);
  assert.equal(await txt(page, '#countdown'), 'עוד 12 ימים למבחן');
  assert.deepEqual(errors, []);
  await context.close();
});

test('exam day and the eve read naturally', async t => {
  if (!browser) return t.skip('Chromium not installed');
  for (const [when, want] of [['2026-12-12T22:00:00', 'המבחן מחר'], ['2026-12-13T06:00:00', 'המבחן היום']]) {
    const { page, context } = await H.open(browser, { init, clock: new Date(when), hash: 'home' });
    assert.equal(await txt(page, '#countdown'), want, when);
    await context.close();
  }
});

test('changing the date on Home updates every counter and survives a reload', async t => {
  if (!browser) return t.skip('Chromium not installed');
  const { page, context } = await H.open(browser, { init, clock: new Date('2026-11-30T12:00:00'), hash: 'home' });
  await page.evaluate(() => { const i = document.querySelector('#hExam'); i.value = '2026-12-15'; i.dispatchEvent(new Event('change', { bubbles: true })); });
  assert.equal(await txt(page, '#countdown'), 'עוד 15 ימים למבחן');
  await page.reload(); await page.waitForFunction(() => window.ECGUI && document.querySelector('#countdown'));
  assert.equal(await txt(page, '#countdown'), 'עוד 15 ימים למבחן');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('ecg.quiz')).examDate), '2026-12-15');
  await context.close();
});
