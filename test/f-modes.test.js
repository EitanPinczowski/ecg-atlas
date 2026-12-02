// Agent F: blind reading drill (#quiz-read) and look-alike duels (#quiz-duel).
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const E = require('../src/engine.js'), M = require('../src/measure.js');
const { loadConds } = require('./helpers/presets-run.js');
const RD = require('../src/ui/drill-read.js'), DD = require('../src/ui/duels.js');
const H = require('./helpers/browser.js');

const conds = loadConds(); E.registerPresets(conds);
const byId = Object.fromEntries(conds.map(c => [c.id, c]));
const IDS = ['normal', 'af', 'avnrt', 'lbbb', 'stemi_inf_rv', 'vpaced', 'avb1', 'sinus_brady', 'lvh', 'pvc', 'vf', 'wpw', 'hypok', 'pericarditis'];
const steps = (id, seed) => { const m = M.measure(E.generate({ seed, conditions: [{ id }] })); return { m, st: RD.buildSteps(m, M, RD.mulberry(seed)) }; };

test('steps: six steps, 2-5 options each, the correct one is among them and matches the measured values', () => {
  for (const id of IDS) for (const seed of [3, 11, 29]) {
    const { m, st } = steps(id, seed);
    assert.deepEqual(st.map(s => s.key), RD.KEYS);
    for (const s of st) { assert.ok(s.options.length >= 2 && s.options.length <= 5, id + ' ' + s.key); assert.ok(s.options.some(o => o.id === s.correct), id + ' ' + s.key + ' correct missing'); assert.equal(new Set(s.options.map(o => o.id)).size, s.options.length); }
    const g = k => st.find(s => s.key === k);
    assert.equal(g('rate').correct, RD.rateState(m.hr));
    if (m.hr != null) assert.ok(g('rate').measured.en.includes(String(Math.round(m.hr))), id + ' rate text');
    assert.equal(g('axis').correct, RD.axisState(m.axis));
    assert.equal(g('intervals').correct, RD.intervalKey(m));
    assert.equal(g('st').correct, RD.stInfo(m, M).key);
  }
});
test('steps: known measured values land in the right band', () => {
  assert.equal(RD.rateState(59.6), 'n'); assert.equal(RD.rateState(44), 'lt60'); assert.equal(RD.rateState(100.4), 'n'); assert.equal(RD.rateState(101), 't'); assert.equal(RD.rateState(190), 'gt150'); assert.equal(RD.rateState(null), 'na');
  assert.equal(RD.axisState(-30), 'n'); assert.equal(RD.axisState(-45), 'l'); assert.equal(RD.axisState(110), 'r'); assert.equal(RD.axisState(-120), 'x');
  const a = steps('sinus_brady', 3).m; assert.equal(RD.rateState(a.hr), 'lt60');
  const b = steps('avb1', 3).m; assert.equal(RD.intervalKey(b)[0], 'L', 'PR > 200 in first-degree block');
  const c = steps('lbbb', 3).m; assert.equal(RD.intervalKey(c)[1], 'W', 'QRS >= 120 in LBBB');
});
test('diagnosis options: 4, the right one included, no duplicates', () => {
  const r = RD.mulberry(5);
  for (const id of IDS) { const o = RD.dxOptions(id, byId, r); assert.equal(o.length, 4); assert.ok(o.includes(id)); assert.equal(new Set(o).size, 4); }
});
test('pickConds: 5 distinct conditions, High-yield most often, weak subject and mistakes weigh more', () => {
  const r = RD.mulberry(1), n = {}, list = conds.map(c => ({ id: c.id, category: c.category, examYield: c.examYield }));
  for (let i = 0; i < 400; i++) for (const id of RD.pickConds(list, { n: 5, rnd: r })) n[id] = (n[id] || 0) + 1;
  const avg = lv => { const l = list.filter(c => c.examYield.level === lv); return l.reduce((s, c) => s + (n[c.id] || 0), 0) / l.length; };
  assert.ok(avg('High') > avg('Low') * 2, 'High ' + avg('High') + ' Low ' + avg('Low'));
  const p = RD.pickConds(list, { n: 5, rnd: r }); assert.equal(new Set(p).size, 5);
  const low = list.find(c => c.examYield.level === 'Low').id, w = {}; for (let i = 0; i < 300; i++) for (const id of RD.pickConds(list, { n: 5, rnd: r, mistakeConds: [low] })) w[id] = (w[id] || 0) + 1;
  assert.ok(w[low] > (n[low] || 0) * 1.3, 'an open mistake comes back more often');
});

const list = conds.map(c => ({ id: c.id, category: c.category, examYield: c.examYield, lookAlikes: c.lookAlikes }));
test('duels: pairs come from the confusion data when present', () => {
  const p = DD.pickPairs({ conds: list, confusion: { avnrt: { avrt_ortho: 4 } }, n: 8, rnd: RD.mulberry(2) });
  assert.equal(p.length, 8); assert.equal(DD.pkey(p[0].a, p[0].b), DD.pkey('avnrt', 'avrt_ortho')); assert.equal(p[0].src, 'confusion');
  assert.equal(new Set(p.map(x => DD.pkey(x.a, x.b))).size, 8);
});
test('duels: pairs missed in earlier duels and open mistakes rank above the plain yield list', () => {
  const p = DD.pickPairs({ conds: list, duelMiss: { [DD.pkey('rbbb', 'rvh')]: { n: 2, wrong: 2 } }, n: 8, rnd: RD.mulberry(2) });
  assert.equal(p[0].src, 'duel'); assert.equal(DD.pkey(p[0].a, p[0].b), DD.pkey('rbbb', 'rvh'));
});
test('duels: without any data it falls back to High-yield look-alike pairs', () => {
  const p = DD.pickPairs({ conds: list, confusion: {}, n: 8, rnd: RD.mulberry(3) });
  assert.equal(p.length, 8); assert.ok(p.every(x => x.src === 'yield'));
  const lv = id => byId[id].examYield.level;
  assert.ok(p.every(x => lv(x.a) === 'High' || lv(x.b) === 'High'), 'High-yield first');
  for (const x of p) assert.ok((byId[x.a].lookAlikes || []).some(l => l.id === x.b) || (byId[x.b].lookAlikes || []).some(l => l.id === x.a), 'a declared look-alike pair');
});
test('duels: tellOf reads the tell from the look-alike list', () => {
  const by = Object.fromEntries(list.map(c => [c.id, c])); assert.match(DD.tellOf(by, 'avnrt', 'avrt_ortho'), /retrograde P/);
});

// ---------------- browser ----------------
let browser;
before(async () => { H.build(); browser = await H.launch(); });
after(async () => { if (browser) await browser.close(); });
const need = t => { if (!browser) { t.skip('Chromium not installed'); return false; } return true; };
const open = (o, hash) => H.open(browser, Object.assign({ viewport: { width: 1280, height: 800 }, init: H.noTour, hash }, o));
const wait = (page, ms = 120) => page.waitForTimeout(ms);

test('read drill: no condition name anywhere in the DOM before the diagnosis, in he and en', async t => {
  if (!need(t)) return;
  for (const lang of ['he', 'en']) {
    const { page, context, errors } = await open({ init: () => { try { localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.lang', JSON.stringify(lang)); } catch (e) { /* */ } }, initArg: undefined }, 'quiz-read');
    try {
      await page.locator('[data-rd-opt]').first().waitFor();
      for (let k = 0; k < 6; k++) {
        const leak = await page.evaluate(() => {
          const id = ECGReadDrill._cur().cond, c = ECGApp.COND[id], names = [c.names.en, c.names.he].concat(c.names.aka || []).filter(x => x && x.length > 3);
          const root = document.querySelector('#quizView'), txt = root.innerText + ' ' + [...root.querySelectorAll('*')].map(e => (e.getAttribute('aria-label') || '') + (e.title || '') + (e.getAttribute('alt') || '')).join(' ') + root.innerHTML.replace(/<[^>]+>/g, ' ');
          const own = [...root.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).join(' ');
          return { hit: names.filter(n => txt.toLowerCase().includes(n.toLowerCase())), href: own.includes(id) };
        });
        assert.deepEqual(leak.hit, [], lang + ' step ' + k + ' leaks a name'); assert.equal(leak.href, false, 'no link carries the id');
        await page.locator('[data-rd-opt]').first().click(); await page.locator('.rd-next').click(); await wait(page, 60);
      }
      assert.equal(await page.locator('[data-rd-dx]').count(), 4);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
});
test('read drill: the offered diagnosis includes the right one; a wrong one is recorded in "My mistakes"; summary after 5', async t => {
  if (!need(t)) return;
  const { page, context, errors } = await open({}, 'quiz-read');
  try {
    await page.locator('[data-rd-opt]').first().waitFor();
    const before = await page.evaluate(() => ECGQuiz.mistakesCount());
    let wrongs = 0;
    for (let i = 0; i < 5; i++) {
      for (let k = 0; k < 6; k++) { await page.locator('[data-rd-opt]').first().click(); await page.locator('.rd-next').click(); }
      const cond = await page.evaluate(() => ECGReadDrill._cur().cond);
      const ids = await page.locator('[data-rd-dx]').evaluateAll(e => e.map(x => x.dataset.rdDx));
      assert.ok(ids.includes(cond), 'right answer offered');
      const pick = i % 2 ? cond : ids.find(x => x !== cond); if (pick !== cond) wrongs++;
      await page.locator(`[data-rd-dx="${pick}"]`).click();
      assert.equal(await page.locator('.rd-reveal a[href="#atlas-' + cond + '"]').count(), 1, 'link to the hub');
      if (pick !== cond) assert.equal(await page.locator('.rd-reveal a[href^="#quiz-duel-"]').count(), 1);
      await page.locator('.rd-next').click();
    }
    assert.ok(await page.locator('.rd-sum').count(), 'summary');
    const after = await page.evaluate(() => ({ n: ECGQuiz.mistakesCount(), att: ECGQuiz._db().attempts.filter(a => a.mode === 'read').length }));
    assert.equal(after.att, wrongs); assert.ok(after.n >= before + 1 || wrongs === 0, 'mistakes grew');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
test('duels: pairs from the confusion data, the tell shows after answering, summary after 8', async t => {
  if (!need(t)) return;
  const db = { v: 1, attempts: [], sr: {}, examDate: '2026-12-13' };
  const qs = JSON.parse(fs.readFileSync(path.join(H.ROOT, 'data', 'questions.json'), 'utf8')).questions, q = qs.find(x => x.conditions[0] === 'avnrt') || qs[0];
  db.attempts.push({ qid: q.id, t: Date.now() - 1e5, mode: 'practice', hints: 0, tags: [], frac: 0, steps: [{ ok: false, trueCond: 'avnrt', chosenCond: 'avrt_ortho', kind: 'dx' }] });
  const { page, context, errors } = await open({ init: d => { try { localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.quiz', JSON.stringify(d)); } catch (e) { /* */ } }, initArg: db }, 'quiz-duel');
  try {
    await page.locator('[data-du-pick]').first().waitFor();
    const first = await page.evaluate(() => { const d = ECGDuels._cur(); return [d.a, d.b].sort().join('|'); });
    assert.equal(first, 'avnrt|avrt_ortho');
    for (let i = 0; i < 8; i++) {
      assert.equal(await page.locator('.du-tell').count(), 0, 'no tell before answering');
      assert.equal(await page.locator('.du-fig canvas').count(), 2);
      await page.locator('[data-du-pick]').nth(i % 2).click();
      assert.equal(await page.locator('.du-tell').count() > 0, true, 'tell after answering');
      await page.locator('.rd-next').click();
    }
    assert.ok(await page.locator('h1').innerText().then(x => /דו-קרבות|Duels/.test(x)));
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
for (const [name, vp] of [['phone', { width: 390, height: 844, isMobile: true, hasTouch: true }], ['laptop', { width: 1366, height: 768 }]]) for (const lang of ['he', 'en']) {
  test(`routes load: ${name} ${lang}, no overflow, touch targets 44px`, async t => {
    if (!need(t)) return;
    for (const hash of ['quiz-read', 'quiz-duel', 'quiz-duel-avnrt_vs_avrt_ortho']) {
      const { page, context, errors } = await open({ viewport: vp, init: () => { try { localStorage.setItem('ecg.tourDone', 'true'); } catch (e) { /* */ } } }, hash);
      try {
        await page.evaluate(l => { localStorage.setItem('ecg.lang', JSON.stringify(l)); location.reload(); }, lang);
        await page.waitForFunction(() => window.ECGUI && document.querySelector('#quizView canvas')); await wait(page, 200);
        const r = await page.evaluate(() => {
          const de = document.documentElement, small = [];
          document.querySelectorAll('#quizView button, #quizView a[href]').forEach(e => { const b = e.getBoundingClientRect(); if (b.width && (b.height < 43.5 || b.width < 43.5)) small.push((e.className || e.tagName) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height)); });
          return { over: de.scrollWidth - de.clientWidth, small, lang: ECGApp.S.lang };
        });
        assert.equal(r.lang, lang); assert.ok(r.over <= 1, hash + ' overflow ' + r.over); assert.deepEqual(r.small, [], hash);
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
  });
}
test('entry points: Practice home lists both modes first; the hub links the duel of each pair', async t => {
  if (!need(t)) return;
  const { page, context } = await open({}, 'quiz');
  try {
    const hrefs = await page.locator('#qMore .qcard a.btn').evaluateAll(e => e.map(x => x.getAttribute('href')));
    assert.deepEqual(hrefs.slice(0, 2), ['#quiz-read', '#quiz-duel']);
    await page.evaluate(() => { location.hash = 'atlas-avnrt'; }); await wait(page, 300);
    const d = await page.locator('a[data-hubduel]').evaluateAll(e => e.map(x => x.getAttribute('href')));
    assert.ok(d.includes('#quiz-duel-avnrt_vs_avrt_ortho'), d.join());
  } finally { await context.close(); }
});
