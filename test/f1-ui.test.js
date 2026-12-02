'use strict';
// fix/f1: quiz.js + home.js against a tiny fake DOM (no browser): C3 stale tab, C7 progress code UI, C8 exam score,
// C11 due count, C13 adenosine measured, C21 storage full notice, plus a localStorage that throws.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const QC = require('../src/quizcore.js');

const ROOT = path.join(__dirname, '..');
const conditions = fs.readdirSync(path.join(ROOT, 'data/conditions')).filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/conditions', f), 'utf8')));
const questions = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/questions.json'), 'utf8')).questions;
const COND = Object.fromEntries(conditions.map(c => [c.id, c]));

function storage(o) {
  o = o || {}; const m = new Map(o.init || []);
  return {
    m, fail: !!o.failSet, block: !!o.block,
    getItem(k) { if (this.block) throw new Error('SecurityError'); return m.has(k) ? m.get(k) : null; },
    setItem(k, v) { if (this.block) throw new Error('SecurityError'); if (this.fail) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } m.set(k, String(v)); },
    removeItem(k) { m.delete(k); }, key(i) { return [...m.keys()][i]; }, get length() { if (this.block) throw new Error('SecurityError'); return m.size; }
  };
}
const stub = extra => Object.assign({ innerHTML: '', value: '', hidden: false, checked: false, clientWidth: 800, disabled: false, dataset: {}, files: null,
  style: { setProperty() {} }, classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, remove() {}, focus() {}, select() {}, scrollIntoView() {},
  setAttribute() {}, appendChild() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getClientRects: () => [] }, extra || {});

// boot quiz.js (and optionally home.js) in one fake window. ls = shared storage (two boots on one ls = two tabs)
function boot(o) {
  o = o || {};
  const ls = o.ls || storage(), clock = { t: o.now || new Date('2026-12-01T10:00:00').getTime() }, timers = [], notices = [], gens = [], measured = [], saved = [];
  class FDate extends Date { constructor(...a) { super(...(a.length ? a : [clock.t])); } static now() { return clock.t; } }
  const handlers = {}, els = {}, quizView = stub();
  const $ = sel => { if (sel === '#quizView') return quizView; if (o.noCanvas && /^#qCv/.test(sel)) return null; return els[sel] || (els[sel] = stub()); };
  const ctx = {
    console, Math, JSON, Object, Array, Set, Map, String, Number, Promise, Error, RegExp, Uint8Array, isFinite, parseFloat,
    TextEncoder, TextDecoder, btoa, atob, Blob, CompressionStream: o.noCompression ? undefined : CompressionStream, DecompressionStream,
    Date: FDate, localStorage: ls, location: { hash: '' },
    setTimeout: () => 0, clearTimeout() {}, setInterval: fn => { timers.push(fn); return timers.length; }, clearInterval() {},
    navigator: { clipboard: { writeText: async t => { saved.push(['clip', t]); } } },
    getComputedStyle: () => ({ visibility: 'visible' }), scrollTo() {}, addEventListener() {},
    document: {
      documentElement: stub(), body: stub(), querySelector: $, querySelectorAll: () => [], execCommand: () => false,
      createElement: () => { const n = stub(); Object.defineProperty(n, 'innerHTML', { set(v) { notices.push(v); }, get() { return ''; } }); return n; },
      addEventListener: (type, fn) => { (handlers[type] = handlers[type] || []).push(fn); }
    }
  };
  ctx.window = ctx;
  const store = { get(k, d) { try { const v = ls.getItem('ecg.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { ls.setItem('ecg.' + k, JSON.stringify(v)); } catch (e) { /* blocked */ } } };
  ctx.ECGApp = {
    S: { lang: o.lang || 'en', id: 'normal' }, COND, ORDER: conditions.map(c => c.id), CATS: [], esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    name: id => (COND[id] ? COND[id].names.en : id), store, srcChips: () => '', sheet: () => null, route() {}, countdown() {}, drawAll() {}, views: {},
    examDate: () => store.get('examDate', '2026-12-13'), setExamDate: d => store.set('examDate', d), daysToExam: () => QC.daysLeft(store.get('examDate', '2026-12-13'), clock.t)
  };
  ctx.ECGEngine = { generate: x => { gens.push(x); return { opts: x, leads: {} }; }, EXTRA: [] };
  ctx.ECGMeasure = { measure: e => { measured.push(e.opts); return { hr: 70, leads: {}, stMm: {} }; } };
  ctx.ECGQuizCore = QC; ctx.ECG_DATA = { questions, conditions };
  ctx.ECGSave = async (name, text, type) => { saved.push(['file', name, text, type]); };
  ctx.FileReader = class { readAsText(f) { this.result = f.text; Promise.resolve().then(() => this.onload()); } };
  ctx.ECGUI = { notice: m => notices.push(m), homeCards: [] };
  if (o.storageFull) ctx.ECGUI.storageFull = () => notices.push('storage-full');
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/ui/quiz.js'), 'utf8'), ctx, { filename: 'quiz.js' });
  if (o.home) { try { ls.setItem('ecg.tourDone', 'true'); } catch (e) { /* blocked */ } vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/ui/home.js'), 'utf8'), ctx, { filename: 'home.js' }); }
  const click = (ds, id, root) => {
    const btn = stub({ dataset: ds, id: id || '', closest: s => (s === 'main' ? root || null : btn) });
    for (const h of handlers.click || []) h({ target: btn, stopPropagation() {} });
  };
  const change = target => { for (const h of handlers.change || []) h({ target }); };
  return { ctx, ls, clock, timers, notices, gens, measured, saved, els, el: quizView, click, change, Q: ctx.ECGQuiz };
}
const waitFor = async (fn, ms) => { const end = Date.now() + (ms || 3000); while (!fn() && Date.now() < end) await new Promise(r => setTimeout(r, 5)); };

// answer the current question of a running session with the right options (every step)
function answerCurrent(b, right) {
  const SS = b.Q._session(), q = SS.cur.q;
  for (let i = 0; i < q.steps.length; i++) {
    if (!SS.cur.readingDone) b.click({}, 'qReadOk');
    const st = q.steps[SS.cur.step], o = st.options.find(x => (right === false ? !x.correct : x.correct));
    b.click({ qopt: o.id }); b.click({}, 'qSubmit');
    if (SS.mode !== 'exam') b.click({}, 'qNext');
  }
}

test('C8: exam simulation scores against all 12 questions (unanswered = 0)', () => {
  const b = boot();
  b.click({ qstart: 'exam' }); b.Q.render(b.el, 'exam');
  assert.equal(b.Q._session().ids.length, 12);
  answerCurrent(b, true); // 1 of 12 right, then time runs out
  b.clock.t += 19 * 60e3; b.timers[b.timers.length - 1]();
  assert.match(b.el.innerHTML, /Timed round: results/);
  assert.match(b.el.innerHTML, /class="qbig">8%/, 'one right answer out of 12 is 8%, not 100%');
  assert.match(b.el.innerHTML, /11 not answered/);
});

test('C11: quiz home "due now" does not count never-seen questions', () => {
  const b = boot();
  b.Q.render(b.el, '');
  assert.match(b.el.innerHTML, /<b>0<\/b> questions \(not cards\) are due/);
  // one question seen and due
  const ls = storage({ init: [['ecg.quiz', JSON.stringify({ v: 1, attempts: [], sr: { [questions[0].id]: { box: 1, due: 1, n: 1, ok: 0, last: 1 } } })]] });
  const b2 = boot({ ls }); b2.Q.render(b2.el, '');
  assert.match(b2.el.innerHTML, /<b>1<\/b> questions \(not cards\) are due/);
  assert.equal(QC.dueNow(questions, { attempts: [], sr: {} }, {}), 0);
});

test('C13: questions given with adenosine are measured on the adenosine tracing', () => {
  const q = questions.find(x => x.ecg && x.ecg.o && x.ecg.o.adenosine); assert.ok(q, 'an adenosine question exists');
  const b = boot();
  b.click({ qreview: q.id }); b.Q.render(b.el, 'practice');
  const SS = b.Q._session(); if (!SS.cur.readingDone) b.click({}, 'qReadOk');
  assert.ok(b.measured.length >= 1, 'measured');
  assert.deepEqual(b.measured[0].adenosine, q.ecg.o.adenosine);
});

test('C3: an older tab does not overwrite answers saved by a newer tab', () => {
  const ls = storage({ init: [['ecg.quiz', JSON.stringify({ v: 1, attempts: [], sr: {}, examDate: '2026-12-13' })]] });
  const a = boot({ ls }), b = boot({ ls }); // both tabs loaded the same (empty) progress
  const [q1, q2] = questions.filter(q => q.tier === 1 && q.steps.length === 1);
  a.click({ qreview: q1.id }); a.Q.render(a.el, 'practice'); answerCurrent(a, true);
  b.clock.t += 60e3; b.click({ qreview: q2.id }); b.Q.render(b.el, 'practice'); answerCurrent(b, false);
  const db = JSON.parse(ls.getItem('ecg.quiz'));
  assert.deepEqual(db.attempts.map(x => x.qid).sort(), [q1.id, q2.id].sort(), 'both tabs\' answers are kept');
  assert.ok(db.sr[q1.id] && db.sr[q2.id]);
  // tagging an attempt in the old tab keeps the other tab's answer too
  b.click({ qtag: 'gap' });
  const db2 = JSON.parse(ls.getItem('ecg.quiz'));
  assert.equal(db2.attempts.length, 2); assert.deepEqual(db2.attempts.find(x => x.qid === q2.id).tags, ['gap']);
  // the setter used by the exam date and the mock exam also re-reads first
  a.Q.setExamDate('2026-12-14');
  assert.equal(JSON.parse(ls.getItem('ecg.quiz')).attempts.length, 2);
});

test('C21: storage full: the answer is kept in memory and the user is told (once per page in home.js)', () => {
  const ls = storage({ failSet: true }), b = boot({ ls, storageFull: true });
  const q = questions.find(x => x.tier === 1 && x.steps.length === 1);
  b.click({ qreview: q.id }); b.Q.render(b.el, 'practice'); answerCurrent(b, true);
  assert.ok(b.notices.includes('storage-full'), 'storageFull was called');
  assert.equal(b.Q._db().attempts.length, 1, 'kept in memory');
  // home.js: the notice is shown once, in the current language
  const h = boot({ ls: storage({ init: [['ecg.lang', '"he"']] }), home: true, lang: 'he' });
  h.ctx.ECGUI.storageFull(); h.ctx.ECGUI.storageFull();
  const said = h.notices.filter(n => /storage full|האחסון מלא/.test(n));
  assert.equal(said.length, 1); assert.match(said[0], /האחסון מלא/);
});

test('localStorage that throws everywhere: quiz and home still render and record', () => {
  const ls = storage({ block: true }), b = boot({ ls, home: true });
  b.Q.render(b.el, '');
  const q = questions.find(x => x.tier === 1 && x.steps.length === 1);
  b.click({ qreview: q.id }); b.Q.render(b.el, 'practice'); answerCurrent(b, true);
  assert.equal(b.Q._db().attempts.length, 1);
  const page = stub(); b.ctx.ECGApp.views.home.render(page);
  assert.match(page.innerHTML, /Move progress between devices/);
});

// ---------------- C7: progress code ----------------
function bigProgress(days) {
  const qs = questions.slice(0, 120), t0 = new Date('2026-11-16T08:00:00').getTime(), attempts = [], sr = {}, log = [], cards = {};
  for (let d = 0; d < days; d++) for (let i = 0; i < 60; i++) {
    const q = qs[(d * 7 + i) % qs.length], t = t0 + d * 864e5 + i * 61e3;
    attempts.push({ qid: q.id, t, mode: 'today', steps: q.steps.map((s, k) => ({ ok: (i + k) % 3 > 0, chosen: s.options[0].id, chosenCond: s.options[0].cond || null, trueCond: null, kind: s.kind, conf: 'think' })), frac: 0.67, hints: 0, tags: [], seed: 1000 + i });
    sr[q.id] = { box: 2, due: t + 36e5, n: d + 1, ok: d, last: t };
    const id = 'term:' + conditions[i % conditions.length].id + ':' + (i % 3) + ':he2en';
    for (let r = 0; r < 4; r++) log.push({ t: t + r * 1000, id, g: 3, from: 'review', to: 'review', ivl: 3, R: 0.9012, delay: 259200000 });
    cards[id] = { state: 'review', step: 0, S: 3.2, D: 5.1, due: t + 3 * 864e5, last: t, reps: d + 1, lapses: 0, ivl: 3 };
  }
  const undo = Array.from({ length: 50 }, (_, i) => ({ id: 'x' + i, prev: Object.assign({}, cards[Object.keys(cards)[0]]), key: { t: i, id: 'x' + i } }));
  return { quiz: { v: 1, attempts, sr, examDate: '2026-12-13' }, extra: { 'ecg.srs': { cards, log, undo, notes: { a: 'הערה' }, mine: [], flags: {}, settings: {} }, 'ecg.terms': { 'af:0': { box: 2, due: 5 } } }, at: 1 };
}

test('C7: compressed ECG2 code is much shorter, drops undo, and round-trips; ECG1 codes still read', async () => {
  const p = bigProgress(14), old = QC.encodeProgress(p), code = await QC.encodeProgressAsync(p);
  assert.match(code, /^ECG2\.[A-Za-z0-9+/=]+$/);
  const legacyLen = 'ECG1.'.length + Buffer.from(JSON.stringify(p)).toString('base64').length; // what the old code (with undo) was
  assert.ok(code.length * 5 < legacyLen, `compressed ${code.length} vs old ${legacyLen}`);
  const back = await QC.decodeProgressAsync(code.slice(0, 30) + '\n ' + code.slice(30));
  assert.deepEqual(back.quiz, p.quiz);
  assert.equal(back.extra['ecg.srs'].undo, undefined, 'undo is not in the code');
  assert.deepEqual(back.extra['ecg.srs'].log, p.extra['ecg.srs'].log);
  assert.equal(back.extra['ecg.srs'].notes.a, 'הערה');
  // the sync code also drops undo, and old ECG1 codes are read by both decoders
  assert.equal(QC.decodeProgress(old).extra['ecg.srs'].undo, undefined);
  const legacy = 'ECG1.' + Buffer.from(JSON.stringify(p)).toString('base64');
  assert.deepEqual((await QC.decodeProgressAsync(legacy)).quiz, p.quiz);
  await assert.rejects(QC.decodeProgressAsync(code.slice(0, code.length >> 1)), /bad-code/);
  await assert.rejects(QC.decodeProgressAsync('ECG2.' + Buffer.from('{"x":1}').toString('base64')), /bad-code/);
  assert.throws(() => QC.decodeProgress(code), /bad-code/, 'the sync decoder does not pretend to read ECG2');
});

test('C7: without CompressionStream the code falls back to ECG1 (sync path)', async () => {
  const keep = global.CompressionStream; global.CompressionStream = undefined;
  try { const c = await QC.encodeProgressAsync({ quiz: { v: 1, attempts: [], sr: {} }, extra: {} }); assert.match(c, /^ECG1\./); }
  finally { global.CompressionStream = keep; }
});

test('C7: home: copy gives an ECG2 code, Save as file uses ECGSave, paste and open-file merge it (he + en labels)', async () => {
  const a = boot({ home: true, ls: storage({ init: [['ecg.srs', JSON.stringify(bigProgress(2).extra['ecg.srs'])]] }) });
  const q = questions.find(x => x.tier === 1 && x.steps.length === 1);
  a.click({ qreview: q.id }); a.Q.render(a.el, 'practice'); answerCurrent(a, true);
  const page = stub(); a.ctx.ECGApp.views.home.render(page);
  assert.match(page.innerHTML, /data-sync="file"/); assert.match(page.innerHTML, /Save as file/); assert.match(page.innerHTML, /id="syncFile"/);
  const out = stub({ hidden: true }), inp = stub(), pasteBox = stub({ hidden: true });
  const root = stub({ querySelector: s => ({ '#syncOut': out, '#syncIn': inp, '#syncPaste': pasteBox })[s] || null });
  a.click({ sync: 'copy' }, '', root); await waitFor(() => out.value);
  assert.match(out.value, /^ECG2\./); assert.equal(out.hidden, false);
  assert.ok(a.saved.some(x => x[0] === 'clip' && x[1] === out.value), 'copied to the clipboard');
  a.click({ sync: 'file' }, '', root); await waitFor(() => a.saved.some(x => x[0] === 'file'));
  const f = a.saved.find(x => x[0] === 'file'); assert.ok(f, 'ECGSave called'); assert.match(f[1], /^ecg-progress-\d{4}-\d{2}-\d{2}\.txt$/); assert.match(f[2], /^ECG2\./);
  // device B (Hebrew) pastes the code
  const b = boot({ home: true, lang: 'he' });
  const pb = stub(); b.ctx.ECGApp.views.home.render(pb);
  assert.match(pb.innerHTML, /שמירה כקובץ/); assert.match(pb.innerHTML, /פתיחת קובץ התקדמות/);
  const inB = stub({ value: out.value }), rootB = stub({ querySelector: s => ({ '#syncIn': inB })[s] || null });
  b.click({ sync: 'merge' }, '', rootB); await waitFor(() => b.ls.getItem('ecg.lastSync'));
  assert.equal(b.Q._db().attempts.length, 1);
  assert.ok(JSON.parse(b.ls.getItem('ecg.srs')).log.length > 0, 'review log merged');
  assert.ok(b.notices.some(n => /מוזג/.test(n)));
  // device C opens the saved file
  const c = boot({ home: true });
  c.change({ id: 'syncFile', files: [{ text: f[2] }], value: 'x' });
  await waitFor(() => c.ls.getItem('ecg.lastSync'));
  assert.equal(c.Q._db().attempts.length, 1);
  // a broken code: clear message, nothing changed
  const d = boot({ home: true }), inD = stub({ value: 'ECG2.AAAA' });
  d.click({ sync: 'merge' }, '', stub({ querySelector: () => inD })); await waitFor(() => d.notices.length, 1000);
  assert.ok(d.notices.some(n => /does not look like a progress code/.test(n)));
  assert.equal(d.ls.getItem('ecg.quiz'), null);
});
