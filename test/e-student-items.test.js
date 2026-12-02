// Agent E (student items): the mistakes loop, mock per-topic result, compare/dilemma card backs, the default card queue,
// short exam options, the review-pending questions, quiz resume after a reload.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const QC = require('../src/quizcore.js'), B = require('../src/cards.js'), SRS = require('../src/srs.js'), MK = require('../src/ui/mock.js');
const L = require('../tools/lint-content.js');
const H = require('./helpers/browser.js');

const DD = path.join(__dirname, '..', 'data'), DAY = 864e5, HOUR = 36e5;
const conditions = fs.readdirSync(path.join(DD, 'conditions')).filter(f => f.endsWith('.json')).sort().map(f => JSON.parse(fs.readFileSync(path.join(DD, 'conditions', f), 'utf8')));
const questions = JSON.parse(fs.readFileSync(path.join(DD, 'questions.json'), 'utf8')).questions;
const explain = {}; for (const f of fs.readdirSync(path.join(DD, 'explain')).filter(f => f.endsWith('.json'))) { const x = JSON.parse(fs.readFileSync(path.join(DD, 'explain', f), 'utf8')); explain[x.id] = x; }
const byId = Object.fromEntries(conditions.map(c => [c.id, c]));
const all = B.buildCards({ conditions, questions, explain });

// ---------------- 1. the mistakes loop ----------------
const att = (qid, t, frac) => ({ qid, t, frac, steps: [{ ok: frac === 1 }], mode: 'practice', hints: 0, tags: [] });
const NOW = new Date('2026-12-01T10:00:00').getTime();

test('mistakes: a wrong or partly wrong answer opens a mistake; a right one does not', () => {
  const m = QC.mistakes({ attempts: [att('A', NOW - HOUR, 0), att('B', NOW - HOUR, 0.5), att('C', NOW - HOUR, 1)], sr: {} }, NOW);
  assert.deepEqual(m.map(x => x.qid).sort(), ['A', 'B']);
});
test('mistakes: leaves the list after 2 right answers IN A ROW; a wrong answer in between restarts the count', () => {
  const t = k => NOW - (10 - k) * HOUR;
  let db = { attempts: [att('A', t(1), 0), att('A', t(2), 1)], sr: {} };
  assert.equal(QC.mistakes(db, NOW).length, 1, 'one right answer is not enough');
  assert.equal(QC.mistakes(db, NOW)[0].streak, 1);
  db.attempts.push(att('A', t(3), 0));
  assert.equal(QC.mistakes(db, NOW)[0].streak, 0, 'wrong again: restarts');
  db.attempts.push(att('A', t(4), 1), att('A', t(5), 1));
  assert.equal(QC.mistakes(db, NOW).length, 0, 'two in a row: gone');
  db.attempts.push(att('A', t(6), 0)); // and a new wrong answer opens it again
  assert.equal(QC.mistakes(db, NOW).length, 1);
});
test('mistakes: an open mistake is due within 2 days even when its schedule says later; it jumps the queue', () => {
  const qs = questions.slice(0, 12), id = qs[3].id, last = NOW - 3 * DAY;
  const db = { attempts: [att(id, last, 0)], sr: { [id]: { box: 5, due: NOW + 30 * DAY, n: 1, ok: 0, last } } };
  const m = QC.mistakes(db, NOW)[0];
  assert.ok(m.due <= m.last + 2 * DAY && m.isDue, 'due at most 2 days after the last answer');
  assert.ok(QC.queue(qs, db, { now: NOW }).includes(id), 'in the spaced queue although sr.due is a month away');
  assert.equal(QC.queue(qs, db, { now: NOW })[0], id, 'first');
  assert.equal(QC.todayQueue(qs, db, { now: NOW, n: 5, r: () => 0.5, daysLeft: 12 })[0], id, "first in the Today plan's questions");
  const fresh = { attempts: [att(id, NOW - HOUR, 0)], sr: { [id]: QC.srUpdate(null, 0, NOW - HOUR, 12) } };
  const m2 = QC.mistakes(fresh, NOW)[0]; assert.ok(m2.due <= NOW - HOUR + 2 * DAY);
});
test('mistakes: the merge of two devices keeps the mistakes of both, and a fix on one device wins when it is the later one', () => {
  const a = { v: 1, attempts: [att('A', NOW - 5 * HOUR, 0)], sr: {} }, b = { v: 1, attempts: [att('B', NOW - 4 * HOUR, 0.5)], sr: {} };
  for (const m of [QC.merge(a, b), QC.merge(b, a), QC.mergeStored('ecg.quiz', a, b), QC.mergeStored('ecg.quiz', b, a)]) assert.deepEqual(QC.mistakes(m, NOW).map(x => x.qid).sort(), ['A', 'B']);
  const fixed = { v: 1, attempts: [att('A', NOW - 3 * HOUR, 1), att('A', NOW - 2 * HOUR, 1)], sr: {} };
  assert.deepEqual(QC.mistakes(QC.mergeStored('ecg.quiz', a, fixed), NOW), [], 'device B answered it right twice after device A got it wrong');
  assert.equal(QC.mergeStored('ecg.quiz', null, a), a);
  assert.equal(QC.validDb(QC.merge(a, b)), true);
});
test('mistakes: old progress (no extra fields, attempts without frac) still loads', () => {
  const old = { v: 1, attempts: [{ qid: 'A', t: NOW - HOUR, steps: [{ ok: false }, { ok: true }] }, { qid: 'B', t: NOW - HOUR, steps: [{ ok: true }] }], sr: {} };
  assert.deepEqual(QC.mistakes(old, NOW).map(x => x.qid), ['A']);
  assert.deepEqual(QC.mistakes(null, NOW), []);
});

// ---------------- 2. mock result: per-topic breakdown ----------------
test('mock result: per-topic right/total and the 3 weakest topics (only topics with a miss)', () => {
  const rows = [['tachy', 1], ['tachy', 0], ['tachy', 0], ['ischemia', 1], ['ischemia', 1], ['brady', 0], ['brady', 1], ['conduction', 0], ['chambers', 1], ['electrolytes', 1]].map(([cat, ok]) => ({ cat, ok: !!ok }));
  const bd = MK.breakdown(rows);
  assert.deepEqual(bd.by.tachy, { right: 1, n: 3 }); assert.deepEqual(bd.by.ischemia, { right: 2, n: 2 });
  assert.equal(Object.values(bd.by).reduce((s, v) => s + v.n, 0), 10);
  assert.deepEqual(bd.weakest, ['conduction', 'tachy', 'brady']);
  assert.deepEqual(MK.breakdown([{ cat: 'a', ok: true }]).weakest, [], 'all right: no weak topic');
});

// ---------------- 3. compare / dilemma backs describe the ASKED condition ----------------
test('compare card: the back describes the asked condition (its own first lecture bullet), never the foil', () => {
  const cmp = all.filter(c => c.type === 'compare'); assert.ok(cmp.length >= 40);
  for (const c of cmp) {
    const cond = byId[c.cond], other = byId[c.id.split(':')[2]], own = cond.defaultBullets[0];
    assert.ok(c.back.en.includes(own.en), `${c.id}: back (en) shows ${c.cond}'s own bullet`);
    assert.ok(c.back.he.includes(own.he), `${c.id}: back (he) uses the Hebrew text of the field`);
    assert.equal(c.heReal, true, c.id);
    const foilTell = (cond.lookAlikes.find(l => l.id === other.id) || {}).tell;
    assert.ok(foilTell && !c.back.en.includes(foilTell), `${c.id}: the foil's tell is not the answer`);
    assert.match(c.back.en, new RegExp('^Answer: ' + c.answer + '\\. '), c.id);
  }
});
test('dilemma card: the back names both conditions with their own text', () => {
  const dil = all.filter(c => c.type === 'dilemma'); assert.ok(dil.length >= 40);
  for (const c of dil) {
    const cond = byId[c.cond], other = byId[c.id.split(':')[2]];
    assert.ok(c.back.en.startsWith(cond.names.en + ': ' + cond.defaultBullets[0].en), c.id);
    assert.ok(c.back.en.includes('\n' + other.names.en + ': ' + (cond.lookAlikes.find(l => l.id === other.id)).tell), c.id);
    assert.ok(c.back.he.startsWith(cond.names.he + ': ' + cond.defaultBullets[0].he), c.id);
  }
});

// ---------------- 4. the default card queue ----------------
test('default queue: no term, quiz, ap, axis or range-measure cards; they stay in Decks > details; ids are unchanged', () => {
  const st = {}, ids = SRS.deckIds(all, 'all', st, NOW), by = Object.fromEntries(all.map(c => [c.id, c]));
  const hidden = c => c.type === 'term' || c.type === 'quiz' || c.type === 'ap' || c.type === 'axis' || (c.type === 'measure' && c.range === true);
  assert.ok(all.some(c => c.type === 'quiz') && all.some(c => c.type === 'ap') && all.some(c => c.type === 'axis') && all.some(c => c.type === 'measure' && c.range));
  assert.deepEqual(ids.filter(id => hidden(by[id])), []);
  assert.ok(ids.some(id => by[id].type === 'measure' && !by[id].range), 'a measure card with a single value stays');
  assert.equal(ids.length, all.filter(c => !hidden(c)).length);
  for (const d of ['hy', 'brady', 'tachy', 'ischemia', 'lv1', 'lv2', 'lv3']) assert.deepEqual(SRS.deckIds(all, d, st, NOW).filter(id => hidden(by[id])), [], d);
  for (const ty of ['quiz', 'ap', 'axis', 'measure']) assert.equal(SRS.deckIds(all, 'ty-' + ty, st, NOW).length, all.filter(c => c.type === ty).length, 'still in Decks > details: ' + ty);
  const back = B.buildCards({ conditions, questions, explain });
  assert.deepEqual(back.map(c => c.id), all.map(c => c.id), 'ids are stable');
});

// ---------------- 5. short exam options ----------------
test('short names: every option has an en and he short name, unique within the step; the name is the part before the colon', () => {
  for (const q of questions) q.steps.forEach((s, i) => {
    for (const lang of ['en', 'he']) { const sh = s.options.map(o => o.short && o.short[lang]); assert.ok(sh.every(Boolean), `${q.id} s${i + 1} ${lang}`); assert.equal(new Set(sh).size, 4, `${q.id} s${i + 1} ${lang} unique`); }
    for (const o of s.options) if (/^[^:]{1,60}:/.test(o.text) && !/ → /.test(o.text.split(':')[0])) assert.ok(o.short.en === o.text.split(':')[0].trim() || o.short.en.length < o.text.length, q.id);
  });
});
test('short names: the criterion stays out of what the exam shows, and the fair-option gate holds on what is shown', () => {
  let cut = 0, n = 0;
  for (const q of questions) for (const s of q.steps) for (const o of s.options) { n++; if (o.short.en.length < o.text.length) cut++; }
  assert.ok(cut / n > 0.8, 'most options are shortened: ' + cut + '/' + n);
  const f = L.fairnessShort(questions); assert.deepEqual(f.errors, []);
  for (const lang of ['en', 'he']) for (const t of [1, 2, 3]) assert.ok(f.stats[`${lang} T${t}`].steps > 0);
  assert.ok(f.stats['en all'].longest / f.stats['en all'].steps <= 0.35);
});

// ---------------- 6. the review-pending questions ----------------
test('new questions: unique ids, sources on every option, tagged pending, every topic covered, listed for the doctor', () => {
  const ids = questions.map(q => q.id); assert.equal(new Set(ids).size, ids.length);
  const pend = questions.filter(q => q.review === 'pending'); assert.ok(pend.length >= 18 && pend.length <= 24, 'about 20: ' + pend.length);
  assert.ok(pend.every(q => /^E-/.test(q.id)) && questions.filter(q => /^E-/.test(q.id)).length === pend.length, 'exactly the new ones are pending');
  for (const q of pend) for (const s of q.steps) for (const o of s.options) assert.ok((o.src && o.src.length) || o.external, `${q.id} ${o.id}: src`);
  for (const q of pend) { assert.ok(/[֐-׿]/.test(q.stem.he), q.id + ' stem he'); for (const s of q.steps) { assert.ok(/[֐-׿]/.test(s.ask.he), q.id + ' ask he'); for (const o of s.options) assert.ok(/[֐-׿]/.test(o.text_he) && /[֐-׿]/.test(o.why_he), q.id + ' option he'); } }
  const covers = c => pend.filter(q => q.conditions.includes(c)).length;
  for (const [c, min] of [['af', 2], ['flutter', 2], ['avrt_ortho', 2], ['sinus_brady', 2], ['avb1', 2], ['pac', 1], ['pvc', 2], ['normal', 2], ['vt_mono', 1], ['avrt_anti', 1], ['af_bbb', 1]]) assert.ok(covers(c) >= min, `${c}: ${covers(c)} < ${min}`);
  const doc = fs.readFileSync(path.join(__dirname, '..', 'review', 'new-questions-2026-12.md'), 'utf8');
  for (const q of pend) assert.ok(doc.includes('## ' + q.id), q.id + ' is in the reviewer list');
  assert.deepEqual(L.lint({ seeds: 3 }).errors, [], 'content lint, wording lint and fair-option gates pass');
});

// ---------------- 7. Hebrew "Back" ----------------
test('i18n: "Back" is navigation ("חזרה"); the card side is "Back side" (צד אחורי)', () => {
  const l1 = fs.readFileSync(path.join(__dirname, '..', 'src/ui/i18n/l1.js'), 'utf8'), he = fs.readFileSync(path.join(__dirname, '..', 'src/ui/i18n-he.js'), 'utf8'), rv = fs.readFileSync(path.join(__dirname, '..', 'src/ui/review.js'), 'utf8');
  assert.ok(!/'Back': 'צד אחורי'/.test(l1) && /'Back': 'חזרה'/.test(l1) && /'Back side': 'צד אחורי'/.test(l1));
  assert.ok(/'Back': 'חזרה'/.test(he));
  assert.ok(/placeholder="Back side"/.test(rv), 'the add-a-card field uses the card-side wording');
});

// ---------------- browser tests ----------------
let browser;
before(async () => { H.build(); browser = await H.launch(); });
after(async () => { if (browser) await browser.close(); });
const need = t => { if (!browser) { t.skip('Chromium not installed'); return false; } return true; };
const START = new Date('2026-12-01T09:00:00');
const open = o => H.open(browser, Object.assign({ viewport: { width: 1024, height: 800 }, clock: START, init: H.noTour }, o));
// a 10-question practice session made of single-step Tier-1 questions (so every answer ends with the full feedback)
const startPractice = async page => {
  await H.go(page, 'quiz'); await page.evaluate(() => ECGQuiz.start('practice', { cat: 'tachy', len: 10 })); await page.locator('.qopt, .qread').first().waitFor();
  await page.evaluate(() => { const S = ECGQuiz._session(); S.ids = ECG_DATA.questions.filter(q => q.tier === 1 && q.steps.length === 1 && q.category === 'tachy').slice(0, 10).map(q => q.id); S.cur = null; ECGQuiz.render(document.querySelector('#quizView'), 'practice'); });
  await page.locator('.qopt').first().waitFor();
};
// a Tier-3 question asks for a written reading first: write one and lock it
const ready = async page => { await page.locator('.qopt, #qReading').first().waitFor(); if (await page.locator('#qReading').count()) { await page.fill('#qReading', 'sinus rhythm rate 80 normal axis normal QRS'); await page.click('#qReadOk'); } await page.locator('.qopt').first().waitFor(); };
const answer = async (page, wrong) => {
  const id = await page.evaluate(w => { const S = ECGQuiz._session(), c = S.cur, st = c.q.steps[c.step]; return (w ? st.options.find(o => !o.correct) : st.options.find(o => o.correct)).id; }, !!wrong);
  await page.locator(`[data-qopt="${id}"]`).click(); await page.locator('#qSubmit').click();
  if (!wrong) await page.locator('.qauto [data-qstop]').click(); // a right answer moves on by itself after 1.5 s: hold it
};

test('mistakes UI: a wrong answer lands in "My mistakes" with its condition and date; the button re-asks it; two right answers clear it', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({});
  try {
    await startPractice(page);
    const q1 = await page.evaluate(() => ECGQuiz._session().cur.q.id);
    await answer(page, true); await page.locator('.qfull .qbanner').waitFor();
    assert.equal(await page.evaluate(() => ECGQuiz.mistakesCount()), 1);
    await page.locator('[data-qgo="home"]').first().click();
    const sec = page.locator('#qMist'); await sec.waitFor();
    assert.equal(await sec.locator('[data-mistakes]').innerText(), '1');
    assert.equal(await sec.locator(`[data-mq="${q1}"]`).count(), 1);
    assert.match(await sec.locator('li').first().innerText(), /\d+\/\d+|\d+\.\d+/, 'date shown');
    assert.ok((await sec.locator('li a').first().getAttribute('href')).startsWith('#atlas-'), 'links to the condition');
    await sec.locator('[data-qstart="mistakes"]').click(); await page.locator('.qopt').first().waitFor();
    assert.deepEqual(await page.evaluate(() => ECGQuiz._session().ids), [q1]);
    assert.equal(await page.evaluate(() => ECGQuiz._session().mode), 'mistakes');
    await answer(page, false); await page.locator('.qfull .qbanner').waitFor();
    assert.equal(await page.evaluate(() => ECGQuiz.mistakesCount()), 1, 'one right answer: still open');
    await page.evaluate(q => { ECGQuiz.start('practice', { len: 1 }); const S = ECGQuiz._session(); S.ids = [q]; }, q1);
    await page.waitForSelector('.qopt'); await answer(page, false); await page.locator('.qfull .qbanner').waitFor();
    assert.equal(await page.evaluate(() => ECGQuiz.mistakesCount()), 0, 'two right answers in a row: gone');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('mistakes UI: the Today plan counts the mistakes that are due, and the mistake is due within 2 days', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({});
  try {
    await startPractice(page); const q1 = await page.evaluate(() => ECGQuiz._session().cur.q.id);
    await answer(page, true); await page.locator('.qfull .qbanner').waitFor();
    const due = await page.evaluate(q => { const db = ECGQuiz._db(); return db.sr[q].due - Date.now(); }, q1);
    assert.ok(due <= 2 * DAY, 'the stored due time is within 2 days');
    await page.clock.runFor(3 * HOUR);
    await H.go(page, 'home'); await page.locator('.plan').waitFor();
    assert.match(await page.locator('.plan').innerText(), /1 from your mistakes are due/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('mock: the exam shows short names only; the results show the full criterion, a per-topic table, the 3 weakest topics, and a 10-question practice button', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({});
  try {
    await H.go(page, 'mock'); await page.locator('[data-mk="start"]').click(); await page.locator('[data-mk="pick"]').first().waitFor();
    const run = JSON.parse(await page.evaluate(() => localStorage.getItem('ecg.mockRun')));
    const vigIdx = run.items.findIndex(it => it.type === 'vig'), it = run.items[vigIdx];
    for (let i = 0; i < vigIdx; i++) await page.locator('[data-mk="next"]').click();
    const shown = await page.locator('[data-mk="pick"] span').allInnerTexts();
    const q = questions.find(x => x.id === it.qid), want = it.order.map(id => q.steps[0].options.find(o => o.id === id).short.en);
    assert.deepEqual(shown.map(s => s.trim()), want, 'only the short names are shown');
    const full = it.order.map(id => q.steps[0].options.find(o => o.id === id).text);
    assert.ok(shown.some((s, i) => s.trim().length < full[i].length), 'at least one name is shorter than its full text');
    for (let i = 0; i < vigIdx; i++) await page.locator('[data-mk="prev"]').click();
    for (let i = 0; i < run.items.length; i++) { await page.keyboard.press(i % 3 === 0 ? '1' : '2'); if (i < run.items.length - 1) await page.locator('[data-mk="next"]').click(); }
    await page.evaluate(() => { document.querySelector('[data-mk="finish"]').click(); });
    await page.locator('[data-mkbd]').waitFor();
    const rows = await page.locator('[data-mkbd] tr').allInnerTexts();
    assert.equal(rows.reduce((s, r) => s + (+(/(\d+)\/(\d+)\s*$/.exec(r) || [])[2] || 0), 0), 10, 'per-topic totals add up to 10');
    const btn = page.locator('[data-mk="practice"]');
    const total = await page.evaluate(() => document.querySelector('.qbig').innerText);
    if (!/^10\/10$/.test(total.trim())) {
      await btn.waitFor();
      const cats = (await btn.getAttribute('data-val')).split(',');
      assert.ok(cats.length >= 1 && cats.length <= 3);
      const sum = await page.locator('details[data-mkrev] summary').first().innerText();
      assert.ok(/✓|✗/.test(sum));
      await page.locator('details[data-mkrev]').evaluateAll(ds => ds.forEach(d => { d.open = true; }));
      assert.ok(await page.locator('a.btn.on[href^="#atlas-"]').count() >= 1, 'a wrong item links to its condition page');
      await btn.click(); await ready(page);
      const S = await page.evaluate(() => { const s = ECGQuiz._session(); return { mode: s.mode, n: s.ids.length, cats: [...new Set(s.ids.map(id => ECG_DATA.questions.find(q => q.id === id).category))] }; });
      assert.equal(S.mode, 'practice'); assert.ok(S.n <= 10 && S.n >= 5); assert.ok(S.cats.every(c => cats.includes(c)), 'only the weakest topics');
    }
    const hist = await page.evaluate(() => ECGQuiz._db().attempts.filter(a => a.mode === 'mock').length);
    assert.ok(hist >= 6 && hist <= 10, 'the mock answers are recorded (a right first step of a multi-step case is not): ' + hist);
    const wrongN = 10 - +total.trim().split('/')[0], mist = await page.evaluate(() => ECGQuiz.mistakesCount());
    assert.ok(wrongN === 0 ? mist === 0 : mist >= 1 && mist <= wrongN, 'wrong answers became mistakes: ' + mist + ' of ' + wrongN);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('timed round: options show short names; the summary shows the full text of what she missed', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({});
  try {
    await H.go(page, 'quiz'); await page.evaluate(() => ECGQuiz.start('exam')); await ready(page);
    const r = await page.evaluate(() => { const S = ECGQuiz._session(), c = S.cur, st = c.q.steps[c.step]; return { shown: [...document.querySelectorAll('.qopt span')].map(s => s.innerText.trim()), want: c.order[c.step].map(id => st.options.find(o => o.id === id).short.en), full: c.order[c.step].map(id => st.options.find(o => o.id === id).text) }; });
    assert.deepEqual(r.shown, r.want);
    const first = await page.evaluate(() => ECGQuiz._session().ids[0]);
    // answer the first question wrong, step by step (a multi-step case is only recorded after its last step)
    for (let k = 0; k < 6 && (await page.evaluate(() => ECGQuiz._session().i)) === 0; k++) {
      const w = await page.evaluate(() => { const c = ECGQuiz._session().cur, st = c.q.steps[c.step]; return st.options.find(o => !o.correct).id; });
      await page.locator(`[data-qopt="${w}"]`).click(); await page.locator('#qSubmit').click();
    }
    await ready(page);
    await page.locator('[data-qfinish]').first().click(); await page.locator('.qsum').waitFor();
    const txt = await page.locator('.qsum table').innerText();
    const norm = s => s.replace(/[\s‎‏]+/g, ' ').trim(), q0 = questions.find(q => q.id === first);
    assert.ok(norm(txt).includes(norm(q0.steps.map(s => s.options.find(o => o.correct).text).join(' → '))), 'the full text of the correct options (criterion included) is in the feedback');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('quiz resume: a reload mid-session keeps the question, the home offers "המשך שאלה X/Y", and the session carries on', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({});
  try {
    await startPractice(page);
    const ids = await page.evaluate(() => ECGQuiz._session().ids);
    await answer(page, false); await page.locator('#qNextQ').click(); // on question 2
    await page.locator('.qopt').first().waitFor();
    const stem2 = await page.locator('.qstem').innerText();
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('ecg.quizRun')));
    assert.equal(saved.i, 1); assert.deepEqual(saved.ids, ids); assert.equal(saved.mode, 'practice');
    await page.reload(); await page.waitForFunction(() => window.ECGUI && document.querySelector('button'));
    await page.locator('.qresume').waitFor();
    assert.match(await page.locator('.qresume').innerText(), /Continue question 2\/10/);
    await page.locator('[data-qresume]').click(); await page.locator('.qopt').first().waitFor();
    assert.equal(await page.locator('.qstem').innerText(), stem2, 'the same question');
    assert.match(await page.locator('.qbar').innerText(), /2\/10/);
    assert.equal(await page.evaluate(() => ECGQuiz._session().results.length), 1, 'the first answer is still counted');
    await answer(page, false); await page.locator('.qfull .qbanner').waitFor();
    await page.locator('#qNextQ').click(); await page.locator('.qopt').first().waitFor();
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('ecg.quizRun'))).i, 2);
    await page.locator('[data-qfinish]').first().click(); await page.locator('.qsum').waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('ecg.quizRun')), null, 'finished: nothing left to resume');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('quiz resume: in Hebrew the home says "המשך שאלה X/Y"; a corrupt stored session is ignored', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({ init: () => { try { localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.lang', JSON.stringify('he')); localStorage.setItem('ecg.uiLang', JSON.stringify('he')); } catch (e) { /* blocked */ } } });
  try {
    await startPractice(page); await answer(page, false); await page.locator('#qNextQ').click(); await page.locator('.qopt').first().waitFor();
    await page.reload(); await page.waitForFunction(() => window.ECGUI && document.querySelector('button'));
    await page.locator('.qresume').waitFor();
    assert.match(await page.locator('.qresume').innerText(), /המשך שאלה 2\/10/);
    await page.evaluate(() => localStorage.setItem('ecg.quizRun', '{"v":1,"mode":"practice","ids":["nope"],"i":0}'));
    await page.reload(); await page.waitForFunction(() => window.ECGUI && document.querySelector('button'));
    await H.go(page, 'quiz'); assert.equal(await page.locator('.qresume').count(), 0);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

// ---------------- 7. short labels never cut a ratio; practice shows names, the criterion is in the feedback ----------------
test('short labels: "2:1 AV block" is never cut to "2"; the lint rejects stubs and ratio cuts', () => {
  const ids = ['T1-BRADY-21', 'T1-BRADY-MOBITZ1', 'T1-BRADY-MOBITZ2', 'T1-BRADY-CAVB', 'T1-BRADY-RATE', 'T1-CHAMB-LAE', 'T3-BRADY-CAVB78', 'E-BRADY-AVB1-LOOK'];
  for (const id of ids) {
    const o = questions.find(q => q.id === id).steps[0].options.find(o => /^2:1 /.test(o.text) || /^חסם 2:1/.test(o.text_he || '') || /^2:1 /.test(o.text_he || ''));
    assert.ok(o, id); assert.equal(o.short.en, '2:1 AV block', id); assert.equal(o.short.he, 'חסם AV 2:1', id);
  }
  assert.deepEqual(L.shortLabels(questions), [], 'the shipped bank has no stub labels');
  assert.ok(questions.some(q => q.steps.some(s => s.options.some(o => o.short.en === 'Atrial flutter 2:1'))), 'a ratio inside the name stays whole');
  const mk = (en, text) => [{ id: 'X', steps: [{ options: [{ text, text_he: text, short: { en, he: 'חסם AV' } }] }] }];
  assert.equal(L.shortLabels(mk('2', '2:1 AV block: every second P')).length, 1, 'under 3 characters');
  assert.equal(L.shortLabels(mk('12', '12: x')).length, 1, 'digits only');
  assert.equal(L.shortLabels(mk('--', '-- x')).length, 1, 'punctuation only');
  assert.equal(L.shortLabels(mk('Atrial flutter 2', 'Atrial flutter 2:1: sawtooth')).length, 1, 'ends in a digit before ":1"');
  assert.deepEqual(L.shortLabels(mk('Brugada type 1', 'Brugada type 1: coved STE')), [], 'a label that ends in a digit before ": text" is fine');
  assert.deepEqual(L.shortLabels(mk('VT', 'VT: wide regular')), [], 'a 2-letter abbreviation is fine');
});

test('practice looks like the exam: tracing questions show the short name, the criterion appears in the feedback', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({});
  try {
    await H.go(page, 'quiz'); await page.evaluate(() => ECGQuiz.start('practice', { cat: 'brady', len: 10 })); await page.locator('.qopt, .qread').first().waitFor();
    await page.evaluate(() => { const S = ECGQuiz._session(); S.ids = ['T1-BRADY-21']; S.cur = null; ECGQuiz.render(document.querySelector('#quizView'), 'practice'); });
    await page.locator('.qopt').first().waitFor();
    const r = await page.evaluate(() => { const S = ECGQuiz._session(), c = S.cur, st = c.q.steps[c.step]; return { shown: [...document.querySelectorAll('.qopt span')].map(s => s.innerText.trim()), want: c.order[c.step].map(id => st.options.find(o => o.id === id).short.en), full: c.order[c.step].map(id => st.options.find(o => o.id === id).text) }; });
    assert.deepEqual(r.shown, r.want); assert.ok(r.shown.includes('2:1 AV block'));
    assert.ok(r.shown.every((s, i) => s.length < r.full[i].length), 'the criterion is not in the option');
    await answer(page, true);
    const crit = await page.locator('.qcrit').innerText(), norm = s => s.replace(/[\s‎‏]+/g, ' ').trim();
    for (const f of r.full) assert.ok(norm(crit).includes(norm(f)), 'criterion line: ' + f);
    assert.equal(await page.locator('.qcrit li').count(), 4, 'one line per option');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
