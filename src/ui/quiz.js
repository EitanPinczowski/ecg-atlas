/* Quiz mode (#quiz…): Practice, Exam simulation, Spot-the-Trap Sprint, Flash, Drill My Weakest, Tracker.
   Questions: ECG_DATA.questions (data/questions.json). Logic: ECGQuizCore. Storage: localStorage 'ecg.quiz' (try/catch) + Export/Import JSON. */
(function () {
  'use strict';
  const UI = { arrowHtml: (k, c) => (window.ECGUI && window.ECGUI.arrowHtml ? window.ECGUI.arrowHtml(k, c) : ''), arrow: (k, c) => (window.ECGUI && window.ECGUI.arrow ? window.ECGUI.arrow(k, c) : ''), bidi: (s, f) => (window.ECGUI && window.ECGUI.bidi ? window.ECGUI.bidi(s, f) : String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m])), dirAttr: () => (window.ECGUI && window.ECGUI.dirAttr ? window.ECGUI.dirAttr() : '') }; // tolerate pages where app.js did not run
  const A = window.ECGApp, E = ECGEngine, M = ECGMeasure, QC = ECGQuizCore, D = ECG_DATA;
  const { COND, esc, store, srcChips } = A, name = id => (A.cname || A.name)(id);
  const QS = D.questions || [], QI = Object.fromEntries(QS.map(q => [q.id, q]));
  const $ = (s, el) => (el || document).querySelector(s);
  const CATS = [['brady', 'Brady / AV block'], ['tachy', 'Tachy'], ['conduction', 'Conduction'], ['ischemia', 'Ischaemia'], ['electrolytes', 'Electrolytes'], ['chambers', 'Chambers']];
  const CONF = [['sure', 'Sure', 'S'], ['think', 'Think so', 'T'], ['guess', 'Guess', 'G']];
  const SPC = [['guess', 'Guess'], ['think', 'Shaky'], ['sure', 'Solid']];
  const MODES = { practice: 'Practice', drill: 'Drill my weakest', exam: 'Timed round', today: "Today's session", mistakes: 'My mistakes', sprint: 'Spot-the-Trap Sprint', flash: 'Flash' };
  const TAGS = [['gap', 'Knowledge gap'], ['misread', 'Misread the tracing'], ['trap', 'Fell for a look-alike'], ['measure', 'Measurement error'], ['rushed', 'Rushed']];
  const yieldOf = q => { const ys = q.conditions.map(id => COND[id] && COND[id].examYield.level); return ys.includes('High') ? 'High' : ys.includes('Med') ? 'Med' : 'Low'; };
  const rnd = () => 1 + Math.floor(Math.random() * 999999);

  // ---------------- storage ----------------
  // read() → {ok, db}: ok false = storage blocked; db null = nothing (valid) stored
  function read() { try { const raw = localStorage.getItem('ecg.quiz'); if (raw == null) return { ok: true, db: null }; const db = JSON.parse(raw); return { ok: true, db: QC.validDb(db) ? db : null }; } catch (e) { return { ok: false, db: null }; } }
  const empty = () => ({ v: 1, attempts: [], sr: {}, examDate: store.get('examDate', ECGQuizCore.EXAM_DEFAULT) });
  function load() { return read().db || empty(); }
  // storage full or blocked: keep working in memory and say so once (ECGUI.storageFull, home.js)
  function save(db) { try { localStorage.setItem('ecg.quiz', JSON.stringify(db)); return true; } catch (e) { try { if (window.ECGUI && ECGUI.storageFull) ECGUI.storageFull(e); } catch (e2) { /* never block */ } return false; } }
  let DB = load();
  // another tab (or a merge) may have saved newer progress: fold it in before every change, so an older tab never
  // overwrites it. Union, so answers kept only in memory (storage full) are not lost either.
  function fresh() { const r = read(); if (r.ok && r.db && r.db !== DB) DB = QC.merge(r.db, DB); return DB; }
  window.addEventListener('storage', e => { if (!e || !e.key || e.key === 'ecg.quiz') fresh(); });
  const examDate = () => A.examDate(); // one source for every screen (store); DB.examDate is only a mirror
  if (DB.examDate !== examDate()) { DB.examDate = examDate(); save(DB); } // keep the mirror in step (old 12-Dec default is migrated in A.examDate)
  const dLeft = () => A.daysToExam();

  // ---------------- session ----------------
  let SS = null; // { mode, ids, i, results, cur, timer… }
  let tick = null, autoT = null;
  function stopTimer() { if (tick) { clearInterval(tick); tick = null; } }
  function clearAuto() { if (autoT) { clearTimeout(autoT); autoT = null; } if (SS && SS.cur) SS.cur.auto = false; }
  const AUTO_MS = 1500, PRACTICE_N = 10, TODAY_N = 8;
  // the exam views (the timed round; the mock uses the same short names) show the short name only, so she has to read the tracing; the full criterion is in the feedback
  const shortName = o => (HE() ? (o.short && o.short.he) || (o.short && o.short.en) : o.short && o.short.en) || OT(o);
  // practice looks like the exam: on the questions decided by reading the tracing (these step kinds) every mode shows the short name; the criterion moves into the feedback (critHtml)
  const TRACE_KINDS = ['dx', 'finding', 'rhythm', 'conduction', 'territory'];
  const isTrace = st => TRACE_KINDS.includes(st.kind);
  const optLabel = (o, st) => (SS && (SS.mode === 'exam' || (st && isTrace(st))) ? shortName(o) : OT(o));
  // ---- the open session survives a reload or a discarded tab: localStorage 'ecg.quizRun'; cleared when the session ends. Sprint and Flash do not wait.
  const RUN_KEY = 'quizRun';
  function clearSession() { try { localStorage.removeItem('ecg.' + RUN_KEY); } catch (e) { /* storage unavailable */ } }
  function persistSession() {
    try {
      if (!SS || SS.mode === 'sprint' || SS.mode === 'flash' || SS.i >= SS.ids.length) { clearSession(); return; }
      const c = SS.cur && SS.cur.q ? SS.cur : null;
      store.set(RUN_KEY, { v: 1, mode: SS.mode, ids: SS.ids, i: SS.i, readAll: !!SS.readAll, t0: SS.t0 || Date.now(), cond: SS.cond || null, deadline: SS.deadline || null, results: (SS.results || []).map(a => ({ qid: a.qid, t: a.t })),
        cur: c ? { qid: c.q.id, seed: c.seed, step: c.step, pick: c.pick, conf: c.conf, submitted: !!c.submitted, hints: c.hints, reading: c.reading, readingDone: !!c.readingDone, steps: c.steps, attempt: c.attempt ? { qid: c.attempt.qid, t: c.attempt.t } : null } : null });
    } catch (e) { /* never block the quiz */ }
  }
  // a stored session, validated (an old or pasted value must never break the screen), rebuilt; or null
  function savedSession() {
    const r = store.get(RUN_KEY, null);
    if (!r || typeof r !== 'object' || !Array.isArray(r.ids) || !r.ids.length || r.ids.length > 500 || !['practice', 'drill', 'exam', 'today', 'mistakes'].includes(r.mode) || !r.ids.every(id => QI[id])) return null;
    const i = Math.floor(+r.i); if (!Number.isFinite(i) || i < 0 || i >= r.ids.length) return null;
    const find = x => (x && DB.attempts.find(a => a.t === x.t && a.qid === x.qid)) || null;
    const ss = { mode: r.mode, ids: r.ids.slice(), i, results: (Array.isArray(r.results) ? r.results : []).filter(x => x && QI[x.qid]).map(x => find(x) || { qid: x.qid, t: x.t, frac: 0, steps: [], hints: 0, tags: [] }), readAll: !!r.readAll, t0: +r.t0 || Date.now(), score: 0, n: 0, cond: r.cond || null, restored: true };
    if (Number.isFinite(+r.deadline) && r.deadline) ss.deadline = +r.deadline;
    const k = r.cur && QI[r.cur.qid] && r.ids[i] === r.cur.qid ? r.cur : null;
    if (k) {
      const q = QI[k.qid], seed = Math.floor(+k.seed) || rnd(), step = Math.max(0, Math.min(q.steps.length - 1, Math.floor(+k.step) || 0));
      const order = QC.shuffleOptions(q, seed), st = q.steps[step], ok = id => st.options.some(o => o.id === id);
      ss.cur = { q, seed, order, step, picks: [], conf: k.conf || null, pick: ok(k.pick) ? k.pick : null, submitted: !!k.submitted && ok(k.pick), hints: Math.max(0, Math.min(q.hints.length, k.hints | 0)), reading: String(k.reading || ''), readingDone: !!k.readingDone || (q.tier < 3 && !ss.readAll), steps: Array.isArray(k.steps) ? k.steps.slice(0, q.steps.length) : [], tags: [], ecg: null, meas: null, attempt: find(k.attempt) };
      if (!ss.cur.attempt && ss.cur.submitted && step === q.steps.length - 1) { ss.cur.submitted = false; ss.cur.steps = ss.cur.steps.slice(0, step); } // the attempt was never saved: ask the last step again
    }
    return ss;
  }
  // the session that is still open (kept while she looks something up in the Atlas or opens the quiz home), or null.
  // i is the 1-based number of the question she is on; route is the hash to return to (without the '#').
  // Sprint and Flash are 60-second sprints, not resumable.
  function openSession() {
    if (!SS || SS.mode === 'sprint' || SS.mode === 'flash' || SS.i >= SS.ids.length) return null;
    return { i: SS.i + 1, n: SS.ids.length, mode: SS.mode, route: 'quiz-' + SS.mode };
  }
  // a small "back to question" chip on every page outside the quiz while a session is open
  function chip() {
    const os = openSession(), on = !/^#quiz/.test(location.hash), c = document.getElementById ? document.getElementById('qResumeChip') : null;
    if (!os || !on) { if (c && c.remove) c.remove(); return; }
    const cc = c || document.createElement('a');
    cc.id = 'qResumeChip'; cc.className = 'qresumechip'; cc.href = '#' + os.route;
    const txt = `Back to question ${os.i}/${os.n}`, key = txt + '|' + (window.ECGI18n ? ECGI18n.lang : '');
    if (cc.dataset && cc.dataset.k !== key) { cc.innerHTML = UI.arrowHtml('back') + ' ' + txt; cc.dataset.k = key; } // the Hebrew translator rewrites the text node, so compare with what we last wrote
    if (!c && document.body) document.body.appendChild(cc);
  }

  function newCur(q) {
    const seed = rnd();
    return { q, seed, order: QC.shuffleOptions(q, seed), step: 0, picks: [], conf: null, pick: null, submitted: false, hints: 0, reading: '', readingDone: q.tier < 3 && !SS.readAll, steps: [], tags: [], ecg: null, meas: null };
  }
  function ecgFor(cur) {
    const st = cur.q.steps[cur.step], spec = (st && st.ecg) || cur.q.ecg;
    const key = JSON.stringify(spec);
    if (cur.ecgKey !== key) { cur.ecg = E.generate(Object.assign({ seed: cur.seed, conditions: spec.c }, spec.o || {})); cur.ecgKey = key; if (!cur.meas) cur.meas = M.measure(E.generate(Object.assign({ seed: cur.seed, conditions: cur.q.ecg.c }, cur.q.ecg.o || {}))); }
    return cur.ecg;
  }

  // ---------------- render: home ----------------
  const P2 = (en, hb) => (HE() ? hb : en);
  const catLabel = k => { const c = (A.CATS || []).find(x => x[0] === k); return c ? (HE() ? c[2] : c[1]) : k; };
  // accuracy by subject (all tiers together) from the tracker data: { cat: {acc, n} }; weak = the lowest with at least 3 answers
  function bySubject() {
    const heat = QC.stats(DB.attempts, QS).heat || {}, out = {}, w = QC.weakCategory(DB.attempts, QS); // the same weakest subject as Today's plan and the Learn tab
    for (const [k, tiers] of Object.entries(heat)) { let a = 0, n = 0; for (const v of Object.values(tiers)) { a += v[0]; n += v[1]; } out[k] = { acc: n ? a / n : null, n }; }
    return { by: out, weak: w ? w.cat : null };
  }
  function home(el) {
    stopTimer(); clearAuto(); fresh();
    if (SS && !openSession()) { SS = null; clearSession(); } // sprint / flash do not wait
    const due = QC.dueNow(QS, DB, { yieldOf }), d = dLeft(), os = openSession();
    const byTier = t => QS.filter(q => q.tier === t).length;
    const sj = bySubject(), mlist = mistakesList(), mist = mlist.length;
    const dayFmt = t => { try { return new Date(t).toLocaleDateString(HE() ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'numeric' }); } catch (e) { return ''; } };
    const mrow = m => { const q = QI[m.qid], c = q.conditions[0]; return `<li data-mq="${esc(m.qid)}"><a class="linkbtn" href="#atlas-${esc(c)}">${esc(name(c))}</a> <span class="legend" dir="ltr">${esc(dayFmt(m.last))}${m.streak ? ' · ' + m.streak + '/' + QC.MISTAKE_OUT : ''}</span> <button class="linkbtn" data-qreview="${esc(m.qid)}">${P2('Try again', 'לנסות שוב')}</button></li>`; };
    const subj = CATS.map(([k]) => { const x = sj.by[k]; return `<button class="btn qsub${sj.weak === k ? ' weak' : ''}" data-qpractice="${k}"><b>${esc(catLabel(k))}</b><small dir="ltr">${x && x.n ? Math.round(100 * x.acc) + '%' : '–'}</small></button>`; }).join('');
    const track = sj.weak ? P2(`Weakest: ${catLabel(sj.weak)}, ${Math.round(100 * sj.by[sj.weak].acc)}%`, `החלש ביותר: ${catLabel(sj.weak)}, ${Math.round(100 * sj.by[sj.weak].acc)}%`) : P2('Not enough answers yet to tell which subject is weakest.', 'עוד אין מספיק תשובות כדי לדעת מה הנושא החלש.');
    el.innerHTML = `<div class="qhome"><h1 data-noi18n>${HE() ? 'תרגול' : 'Practice'}</h1>${os ? `<div class="qresume" role="group" aria-label="${HE() ? 'סשן פתוח' : 'Open session'}"><button class="hero" data-qresume="${os.route}"><span class="hico" aria-hidden="true">▶</span><span><b>Continue question ${os.i}/${os.n}</b><small>${esc(MODES[os.mode] || os.mode)}</small></span></button><button class="btn" data-qfinish>Finish now</button></div>` : ''}
      <section class="qprac"><h2>${P2('Practice by subject', 'תרגול לפי נושא')}</h2><p class="legend">${P2('Tap a subject: 10 questions start at once. The weakest one is marked.', 'לוחצים על נושא ומתחילים: 10 שאלות. הנושא החלש מסומן.')}</p>
        <div class="qsubj">${subj}</div>
        <details class="qopts"><summary>${P2('Options: tier, length, all subjects', 'אפשרויות: דרגה, אורך, כל הנושאים')}</summary><div class="qopts-body">
          <div class="seg"><select id="qCat" aria-label="Category"><option value="">All categories</option>${CATS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><select id="qTier" aria-label="Tier"><option value="">All tiers</option><option value="1">Tier 1 · spot it</option><option value="2">Tier 2 · vignette</option><option value="3">Tier 3 · multi-step case</option></select></div>
          <label class="chk"><input type="checkbox" id="qRead"> Write-your-reading for every question (always on in Tier 3)</label>
          <div class="seg"><select id="qLen" aria-label="Length"><option value="10" selected>10 questions</option><option value="20">20 questions</option><option value="0">All of them</option></select></div>
          <button class="btn on" data-qstart="practice">Start practice</button></div></details></section>
      <section class="qmist" id="qMist"><h2>${P2('My mistakes', 'הטעויות שלי')} <span class="chip" data-mistakes="${mist}">${mist}</span></h2>
        <p class="legend">${mist ? P2(mist + ' questions you got wrong or only partly right. Each one comes back within 2 days and leaves the list after 2 right answers in a row.', mist + ' שאלות שטעית בהן או שענית נכון רק בחלק. כל אחת חוזרת תוך יומיים ויוצאת מהרשימה אחרי 2 תשובות נכונות ברצף.') : P2('No open mistakes right now. A wrong answer will show up here.', 'אין טעויות פתוחות כרגע. תשובה שגויה תופיע כאן.')} <span data-q-due="${due}">${P2('<b>' + due + '</b> questions (not cards) are due for a repeat now.', '<b>' + due + '</b> שאלות (לא כרטיסים) ממתינות עכשיו לחזרה.')}</span></p>
        ${mist ? `<ul class="mlist">${mlist.slice(0, 5).map(mrow).join('')}</ul>${mlist.length > 5 ? `<details class="mini"><summary>${P2('Show all ' + mlist.length, 'הצגת כל ' + mlist.length)}</summary><ul class="mlist">${mlist.slice(5).map(mrow).join('')}</ul></details>` : ''}` : ''}
        <div class="seg">${mist ? `<button class="btn on" data-qstart="mistakes">${P2('Practise my mistakes', 'לתרגל את הטעויות')} (<span dir="ltr">${Math.min(mist, PRACTICE_N)}</span>)</button>` : ''}<a class="btn" href="#review-mistakes">${P2('Mistake cards', 'כרטיסי הטעויות')}</a></div></section>
      <details class="qmore" id="qMore"><summary>${P2('More modes', 'עוד מצבים')}</summary><div class="qcards">
        <div class="qcard" data-xmode="read"><h2>${P2('Blind read', 'קריאה עיוורת')}</h2><p>${P2('A tracing with no name. Walk rate, rhythm, axis, intervals, ST/T and other, then name it. 5 tracings.', 'אק״ג בלי שם. עוברים על קצב, מקצב, ציר, מרווחים, ST/T ואחר, ורק בסוף מנחשים את האבחנה. 5 אק״גים.')}</p><a class="btn on" href="#quiz-read">${P2('Start blind read', 'להתחיל קריאה עיוורת')}</a></div>
        <div class="qcard" data-xmode="duel"><h2>${P2('Look-alike duel', 'דו-קרב דומים')}</h2><p>${P2('Two tracings from conditions you tend to mix up: which one is which? 8 duels, starting with your most confusing pairs.', 'שני אק״גים של מצבים שמתבלבלים ביניהם: מי מהם מי? 8 דו-קרבות, מתחילים מהזוגות שהכי מבלבלים אותך.')}</p><a class="btn on" href="#quiz-duel">${P2('Start duels', 'להתחיל דו-קרבות')}</a></div>
        <div class="qcard"><h2>Timed round</h2><p>12 mixed questions with multi-step cases, 18 minutes, no hints, feedback at the end.</p><p class="legend">Want the exam format itself (10 ECGs, 15 minutes)? That is the Mock exam.</p><div class="seg"><button class="btn on" data-qstart="exam">Start round</button><a class="btn" href="#mock">Mock exam</a></div></div>
        <div class="qcard"><h2>Spot-the-Trap Sprint</h2><p>60 seconds. One ECG, two look-alike answers. How many can you get?</p><button class="btn on" data-qstart="sprint">Start sprint</button></div>
        <div class="qcard"><h2>Flash</h2><p>The ECG shows for 4 seconds, then disappears. Train the gestalt.</p><button class="btn on" data-qstart="flash">Start flash</button></div></div></details>
      <p class="qtrack" id="qTrack"><span class="qtrack-s">${esc(track)}</span> <button class="btn" data-qgo="tracker">${P2('Details', 'פרטים')}</button></p>
      <p class="legend">${QS.length} questions · Tier 1 ${byTier(1)} · Tier 2 ${byTier(2)} · Tier 3 ${byTier(3)} (multi-step, scored per step). Every attempt draws a fresh ECG. Keys: 1–4 answer · S/T/G confidence · Enter submit/next · H hint.</p>
      <div class="qfoot"><label>Exam date <input type="date" id="qExam" value="${esc(examDate())}"></label> <span class="chip">${esc(QC.countdownText(d, A.S.lang === 'he'))}</span>
        <button class="btn" id="qExport">Export progress (JSON)</button><label class="btn" for="qImport">Import…</label><input type="file" id="qImport" accept="application/json,.json" hidden></div></div>`;
  }

  // o.cat: practise one category (from a summary); o.len: how many questions (default 10; 0 = all)
  function start(mode, o) {
    o = o || {}; clearAuto();
    const catList = Array.isArray(o.cats) && o.cats.length ? o.cats : null; // several subjects at once (the mock's "practise your weakest topics")
    const cat = catList ? '' : o.cat != null ? o.cat : ($('#qCat') || {}).value || '', tier = catList || o.cat != null ? '' : ($('#qTier') || {}).value || '', readAll = !!($('#qRead') || {}).checked;
    const lenSel = o.len != null ? +o.len : +(($('#qLen') || {}).value || PRACTICE_N), len = Number.isFinite(lenSel) ? lenSel : PRACTICE_N;
    let ids;
    if (mode === 'practice') { ids = QC.shuffle(QS.filter(q => (!cat || q.category === cat) && (!catList || catList.includes(q.category)) && (!tier || q.tier === +tier) && (!o.cond || (q.conditions || []).includes(o.cond))).map(q => q.id), Math.random); if (len > 0) ids = ids.slice(0, len); }
    else if (mode === 'drill') { ids = QC.queue(QS, DB, { yieldOf, n: PRACTICE_N, r: Math.random }); if (!ids.length) ids = QC.shuffle(QS.map(q => q.id), Math.random).slice(0, PRACTICE_N); }
    else if (mode === 'mistakes') ids = mistakesList().sort((a, b) => (b.isDue - a.isDue) || a.due - b.due).slice(0, PRACTICE_N).map(m => m.qid); // due first, then the soonest due
    else if (mode === 'today') ids = QC.todayQueue(QS, DB, { yieldOf, n: (o && o.n) || TODAY_N, r: Math.random, daysLeft: dLeft() });
    else if (mode === 'exam') { const pick = (t, n) => QC.shuffle(QS.filter(q => q.tier === t), Math.random).slice(0, n).map(q => q.id); ids = QC.shuffle([...pick(1, 5), ...pick(2, 4), ...pick(3, 3)], Math.random); }
    else ids = QC.shuffle(QS.filter(q => q.tier === 1).map(q => q.id), Math.random);
    if (mode === 'practice' || mode === 'drill' || mode === 'today') ids = QC.noTier3First(ids, id => (QI[id] || {}).tier, 3); // positions 1-3 are never a Tier 3 item (it forces a typed reading first)
    SS = { mode, ids, i: 0, results: [], readAll, t0: Date.now(), score: 0, n: 0, cond: o.cond || null };
    if (!ids.length) { ECGUI.notice(mode === 'mistakes' ? (HE() ? 'אין טעויות פתוחות כרגע.' : 'No open mistakes right now.') : HE() ? 'אין עדיין שאלות על המצב הזה.' : 'No questions on this condition yet.', { kind: 'info' }); SS = null; clearSession(); return; }
    if (mode === 'exam') SS.deadline = Date.now() + 18 * 60e3;
    if (mode === 'sprint') SS.deadline = Date.now() + 60e3;
    persistSession();
    if (location.hash === '#quiz-' + mode) render($('#quizView')); else location.hash = 'quiz-' + mode;
  }

  // ---------------- render: question ----------------
  function render(el) {
    if (!SS) { home(el); return; }
    if (SS.i >= SS.ids.length || (SS.deadline && Date.now() > SS.deadline && SS.mode !== 'exam' ? true : false)) { finish(el); return; }
    if (SS.mode === 'sprint' || SS.mode === 'flash') { renderSpeed(el); return; }
    const q = QI[SS.ids[SS.i]]; if (!SS.cur || SS.cur.q !== q) SS.cur = newCur(q);
    const cur = SS.cur, st = q.steps[cur.step], he = A.S.lang === 'he';
    if (!cur.auto) clearAuto();
    const showFb = cur.submitted && SS.mode !== 'exam', last = cur.step === q.steps.length - 1;
    const needRead = !cur.readingDone, opts = cur.order[cur.step].map(id => st.options.find(o => o.id === id));
    const hintTxt = q.hints.slice(0, cur.hints).map(h => `<li ${UI.dirAttr()}>${UI.bidi(HT(h))}</li>`).join('');
    el.innerHTML = `<div class="qrun">
      <div class="qbar"><button class="linkbtn" data-qgo="home">${UI.arrowHtml('back')} Quiz home</button><span class="chip">${esc(MODES[SS.mode] || SS.mode)}</span><span>Question ${SS.i + 1}/${SS.ids.length}</span><span class="chip">Tier ${q.tier}</span><span class="chip">${esc(q.category)}</span>${q.lecture ? `<span class="chip yield">Lecture case: ${esc(q.lecture)}</span>` : ''}<span id="qTimer" class="qtimer"></span><button class="btn qfin" data-qfinish>Finish now</button></div>
      <div class="qstem">${he && q.stem.he ? `<p class="he" lang="he" dir="rtl">${esc(q.stem.he)}</p>` : `<p>${esc(q.stem.en)}</p>${q.stem.he && !q.auto ? `<details class="mini"><summary>עברית</summary><p class="he" lang="he" dir="rtl">${esc(q.stem.he)}</p></details>` : ''}`}</div>
      <div class="paperwrap"><canvas id="qCv"></canvas></div>
      <details class="mini"><summary>Extra leads V4R · V7–V9</summary><div class="paperwrap"><canvas id="qCvX"></canvas></div></details>
      ${SS.mode !== 'exam' && q.hints.length ? `<div class="qhints"><button class="btn" id="qHint" ${cur.hints >= q.hints.length || cur.submitted ? 'disabled' : ''}>Hint ${cur.hints + 1 > q.hints.length ? '' : cur.hints + 1}/${q.hints.length} <kbd>H</kbd></button>${hintTxt ? `<ol>${hintTxt}</ol>` : ''}</div>` : ''}
      ${needRead ? `<div class="qread"><label for="qReading"><b>Write your reading first</b> ${q.tier === 3 ? '(mandatory in Tier 3)' : ''}: rate, rhythm, intervals, axis, QRS, ST/T, diagnosis.</label><textarea id="qReading" rows="3" placeholder="e.g. sinus 80, PR 160, QRS 150 LBBB, concordant STE V5–V6 …">${esc(cur.reading)}</textarea><button class="btn on" id="qReadOk" ${cur.reading.trim().length < 15 ? 'disabled' : ''}>Lock my reading and show the question</button></div>` : `
      <div class="qstep"><h2 class="sec">${q.steps.length > 1 ? `Step ${cur.step + 1} of ${q.steps.length}` : 'Question'}</h2><p class="qask">${esc(he && st.ask.he ? st.ask.he : st.ask.en)}</p>
        <div class="qopts">${opts.map((o, k) => { const cls = showFb ? (o.correct ? 'right' : cur.pick === o.id ? 'wrong' : '') : (cur.pick === o.id ? 'on' : ''); return `<button class="qopt ${cls}" data-qopt="${o.id}" ${cur.submitted ? 'disabled' : ''}><kbd>${k + 1}</kbd><span ${UI.dirAttr()}>${UI.bidi(optLabel(o, st))}</span></button>`; }).join('')}</div>
        ${!cur.submitted ? `<div class="seg qconf"><button class="btn on" id="qSubmit" ${cur.pick ? '' : 'disabled'}>Submit <kbd>↵</kbd></button><span class="legend">Or send with how sure you are (optional):</span>${CONF.map(([k, l, key]) => `<button class="btn" data-qconf="${k}" ${cur.pick ? '' : 'disabled'}>${l} <kbd>${key}</kbd></button>`).join('')}</div>` : ''}
        ${showFb ? stepFeedback(cur, st) : ''}
        ${cur.submitted && cur.auto ? `<div class="qauto" role="status"><span>${last ? 'Next question in a moment…' : 'Next step in a moment…'}</span><button class="btn" data-qstop>Stop</button><i class="qbarfill" aria-hidden="true"></i></div>` : ''}
        ${cur.submitted && !last ? `<button class="btn on" id="qNext">Next step <kbd>↵</kbd></button>` : ''}</div>`}
      <div id="qFull"></div></div>`;
    drawQ(cur);
    // a finished question shows its full feedback again whenever the screen is rebuilt (browser Back from the Atlas, resume from the quiz home)
    if (cur.submitted && last && cur.attempt && !cur.auto && SS.mode !== 'exam') full(cur, { scroll: !cur.full });
    if (SS.deadline) startTimer();
    persistSession();
    chip();
  }
  const HE = () => A.S.lang === 'he';
  const OT = o => (HE() && o.text_he) || o.text;
  const OW = o => (HE() && o.why_he) || o.why;
  const HT = h => (HE() && h.he) || h.text;
  function readingHtml(cur, model) {
    const q = cur.q, m = cur.meas || {}, names = q.conditions.flatMap(id => COND[id] ? [COND[id].names.en, COND[id].names.he, ...(COND[id].names.aka || [])] : []);
    const tr = { hr: m.hr, pr: m.pWaves && m.pWaves.present ? m.pr : null, qrs: m.qrs, qtc: m.qtc, axis: m.axis, rhythm: QC.rhythmOf(q.ecg.c.map(c => c.id || c)), kw: q.kw, dx: names };
    const r = QC.scoreReading(cur.reading, tr), f0 = v => (v == null || !isFinite(v) ? '–' : Math.round(v));
    const RN = { sinus: 'sinus', af: 'AF', flutter: 'flutter', vt: 'VT', vf: 'VF', paced: 'paced', cavb: 'complete AV block', block2: '2nd-degree AV block', svt: 'SVT (re-entry)', atrial: 'atrial tachycardia', junctional: 'junctional' };
    const rows = [['Rate', r.rate, f0(tr.hr) + ' bpm (±10%)'], ['Rhythm', r.rhythm, RN[tr.rhythm]], ['Axis', r.axis, f0(tr.axis) + '° (±30°)'], ['PR', r.pr, tr.pr == null ? 'no measurable P' : f0(tr.pr) + ' ms (±20)'], ['QRS', r.qrs, f0(tr.qrs) + ' ms (±20)'], ['QTc', r.qtc, f0(tr.qtc) + ' ms (±20)'],
      ['Findings', r.findings ? r.findings.ok : null, r.findings ? r.findings.hit.map(k => '✓ ' + k).concat(r.findings.miss.map(k => '✗ ' + k)).join(' · ') : ''], ['Diagnosis', r.dx, q.conditions.map(name).join(', ')]];
    const mark = v => (v === true ? '<span class="rk ok">✓</span>' : v === false ? '<span class="rk bad">✗</span>' : '<span class="rk na" title="not written">–</span>');
    return `<h2 class="sec">Your reading vs the model</h2><div class="twocol"><div><b>You wrote</b><p class="reading">${esc(cur.reading)}</p><p class="legend">Reading score: <b>${Math.round(r.score * 100)}%</b> (– = not written)</p></div>
      <div><table class="meas"><tbody>${rows.map(([k, v, t]) => `<tr><td>${mark(v)}</td><td>${k}</td><td class="wrapcell" data-noi18n>${esc(t)}</td></tr>`).join('')}</tbody></table><p class="note">Model: ${esc(model)}</p></div></div>`;
  }
  // the options were shown by name only: list each with its full criterion, one line per option (the correct one is marked)
  function critHtml(st) {
    if (!isTrace(st) || !st.options.some(o => OT(o) !== shortName(o))) return '';
    return `<div class="qcrit"><b>The criteria</b><ul class="bul">${st.options.map(o => `<li ${UI.dirAttr()}>${o.correct ? '✓ ' : ''}${UI.bidi(OT(o))}</li>`).join('')}</ul></div>`;
  }
  function stepFeedback(cur, st) {
    const pick = st.options.find(o => o.id === cur.pick), cor = st.options.find(o => o.correct), ok = pick === cor;
    return `<div class="qfb ${ok ? 'ok' : 'bad'}"><b>${ok ? '✓ Correct' : '✗ Not this one'}</b>
      ${ok ? '' : `<p ${UI.dirAttr()}><b>Your answer:</b> ${UI.bidi(OT(pick))}. ${UI.bidi(OW(pick))} ${srcChips(pick.src)}${pick.external ? '<span class="chip ext">external</span>' : ''}</p>`}
      <p ${UI.dirAttr()}><b>${UI.bidi(OT(cor))}:</b> ${UI.bidi(OW(cor))} ${srcChips(cor.src)}${cor.external ? '<span class="chip ext">external</span>' : ''}</p>
      ${!ok && pick.cond && cor.cond && pick.cond !== cor.cond ? `<button class="btn" data-qwhy="${esc(pick.cond)}|${esc(cor.cond)}">Why not?</button>` : ''}
      ${critHtml(st)}
      <details class="mini"><summary>Why the other options are wrong</summary><ul class="bul">${st.options.filter(o => o !== cor && o !== pick).map(o => `<li ${UI.dirAttr()}><b>${UI.bidi(OT(o))}:</b> ${UI.bidi(OW(o))} ${srcChips(o.src)}</li>`).join('')}</ul></details></div>`;
  }
  function drawQ(cur) {
    const cv = $('#qCv'); if (!cv) return;
    const e = ecgFor(cur), spot = new Set(); cur.q.hints.slice(0, cur.hints).forEach(h => h.spotlight.forEach(l => spot.add(l)));
    A.sheet(cv, e, { maxW: Math.min(1100, $('.qrun').clientWidth), mark: spot, ladder: false });
    const x = $('#qCvX'); if (x) A.sheet(x, e, { extra: E.EXTRA, maxW: Math.min(1100, $('.qrun').clientWidth), mark: spot });
  }
  function startTimer() {
    stopTimer();
    const mm = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
    const upd = () => {
      if (!SS || !SS.deadline) { stopTimer(); return; }
      const t = $('#qTimer'), d = SS.deadline - Date.now();
      // nothing ends by itself when the time is up: the timed round keeps going and counts the extra time in red, she finishes when she is ready;
      // the sprint lets her answer the ECG on screen and see its feedback, and the score comes on "Next" (render() finishes a sprint past its deadline)
      if (SS.mode === 'exam') { if (t) { t.textContent = d > 0 ? `⏱ ${mm(d)}` : `⏱ +${mm(-d)}`; t.classList.toggle('over', d <= 0); t.title = d > 0 ? '' : (HE() ? 'הזמן נגמר: אפשר לסיים כשתהיי מוכנה' : 'Time is up: finish when you are ready'); } return; }
      if (t) { t.textContent = d > 0 ? `⏱ ${mm(d)}` : (HE() ? '⏱ 0:00 · הזמן נגמר: עוד התשובה הזאת' : '⏱ 0:00 · time is up: finish this one'); t.classList.toggle('over', d <= 0); }
      if (d <= 0) stopTimer();
    };
    upd(); tick = setInterval(upd, 500);
  }

  // ---------------- actions ----------------
  // conf is optional: tapping a confidence button submits with it, plain Submit counts as "sure"
  function submit(conf) {
    const cur = SS.cur; if (!cur || cur.submitted || !cur.pick) return;
    if (conf) cur.conf = conf; cur.conf = cur.conf || 'sure';
    const st = cur.q.steps[cur.step], pick = st.options.find(o => o.id === cur.pick), cor = st.options.find(o => o.correct);
    cur.steps.push({ ok: pick === cor, chosen: pick.id, chosenCond: pick.cond || null, trueCond: cor.cond || null, kind: st.kind, conf: cur.conf });
    cur.submitted = true;
    if (SS.mode === 'exam') { next(); return; }
    const lastStep = cur.step === cur.q.steps.length - 1;
    if (lastStep) record(cur); // last step: save the attempt now; the full feedback follows below the step feedback
    // a right single-step answer (or a right step before the last of a case) moves on by itself after 1.5 s unless she taps Stop
    if (pick === cor && (!lastStep || cur.q.steps.length === 1)) { cur.auto = true; autoT = setTimeout(autoAdvance, AUTO_MS, cur); }
    render($('#quizView'));
  }
  // 1.5 s after a right answer: next step / next question (only if she is still looking at this one)
  function autoAdvance(cur) {
    autoT = null;
    if (!SS || SS.cur !== cur || !cur.auto) return;
    cur.auto = false;
    if (location.hash !== '#quiz-' + SS.mode) { return; } // she left: the feedback is waiting for her when she comes back
    if (cur.step < cur.q.steps.length - 1) next(); else nextQuestion();
  }
  function nextQuestion() { clearAuto(); SS.i++; SS.cur = null; render($('#quizView')); window.scrollTo(0, 0); }
  function next() {
    clearAuto();
    const cur = SS.cur, q = cur.q;
    if (cur.step < q.steps.length - 1) { cur.step++; cur.pick = null; cur.conf = null; cur.submitted = false; render($('#quizView')); return; }
    if (!cur.attempt) record(cur);
    if (SS.mode === 'exam') { SS.i++; SS.cur = null; render($('#quizView')); return; }
    full(cur, { scroll: true });
  }
  function record(cur) {
    const f = QC.frac(cur.steps);
    const a = { qid: cur.q.id, t: Date.now(), mode: SS.mode, steps: cur.steps, frac: f, hints: cur.hints, reading: cur.reading || undefined, tags: [], seed: cur.seed };
    fresh(); DB.attempts.push(a); DB.sr[cur.q.id] = QC.srUpdate(DB.sr[cur.q.id], f, Date.now(), dLeft(), { examAt: QC.examAt(examDate()), high: yieldOf(cur.q) === 'High' }); capMistakeDue(cur.q.id); save(DB);
    if (window.ECGReview && ECGReview.fromQuiz) ECGReview.fromQuiz(cur.q.id, cur.steps);
    SS.results.push(a); cur.attempt = a;
  }
  // full feedback after the last step: banner, visual diff, proof with measured values, Do/Never, Atlas link, error tags, reading compare
  function full(cur, o) {
    const q = cur.q, a = cur.attempt, f = a.frac, el = $('#qFull'), m = cur.meas;
    const wrongDx = cur.steps.map((s, i) => ({ s, st: q.steps[i] })).find(x => !x.s.ok && x.s.chosenCond && COND[x.s.chosenCond]);
    const kw = QC.keywords(cur.reading, q.kw);
    const model = q.steps.map(s => s.options.find(o => o.correct).text).join(' → ');
    el.innerHTML = `<div class="qfull">
      <div class="qbanner ${f === 1 ? 'ok' : f >= 0.5 ? 'mid' : 'bad'}"><b>${f === 1 ? '✓ All steps correct' : f >= 0.5 ? '◐ Partly correct' : '✗ Missed'}</b> ${cur.steps.filter(s => s.ok).length}/${cur.steps.length} steps${cur.hints ? ` · ${cur.hints} hint(s) used` : ' · unaided'}</div>
      <h2 class="sec">Visual diff</h2>${wrongDx ? `<div class="twocol"><div><b>${HE() ? 'האק"ג הזה' : 'This ECG'} (${esc(name(q.ecg.c.map(c => c.id || c).slice(-1)[0]))})</b><div class="paperwrap"><canvas id="qDiffA"></canvas></div></div><div><b>${HE() ? 'איך ייראה האק"ג של התשובה שלך' : 'What your answer'} (${esc(name(wrongDx.s.chosenCond))})${HE() ? '' : ' would look like'}</b><div class="paperwrap"><canvas id="qDiffB"></canvas></div></div></div>` : '<p class="legend">Green dashed = the same patient without the pathology. Red frames = the leads that carry the answer.</p><div class="paperwrap"><canvas id="qDiffA"></canvas></div>'}
      <h2 class="sec">Proof from this tracing (measured)</h2><ul class="bul">${q.proof.map(p => `<li>${esc(QC.fill(p, m))}</li>`).join('')}</ul>
      ${q.management ? `<div class="twocol"><div><h2 class="sec">Do</h2><ul class="bul">${(HE() && q.management.doHe ? q.management.doHe : q.management.do).map(x => `<li${HE() && q.management.doHe ? ' class="he" lang="he"' : ''}>${esc(x)}</li>`).join('')}</ul></div><div><h2 class="sec">Never do</h2><ul class="bul nev">${(HE() && q.management.neverDoHe ? q.management.neverDoHe : q.management.neverDo).map(x => `<li${HE() && q.management.neverDoHe ? ' class="he" lang="he"' : ''}>${esc(x)}</li>`).join('')}</ul></div></div><div class="chips">${srcChips(q.management.src)}</div>` : ''}
      ${q.chain ? `<h2 class="sec">Causal chain</h2><div class="causal">${q.chain.map((c, i) => `${i ? '<span class="arr" aria-hidden="true">→</span>' : ''}<div class="box"><b>${['What breaks', 'Vector effect', 'On paper'][i]}</b>${HE() && c.he ? `<span class="he" lang="he">${esc(c.he)}</span>` : esc(c.en)}</div>`).join('')}</div>` : ''}
      ${cur.reading ? readingHtml(cur, model) : ''}
      ${f < 1 ? `<h2 class="sec">What went wrong? (tag it, the tracker counts them)</h2><div class="seg">${TAGS.map(([k, l]) => `<button class="btn ${a.tags.includes(k) ? 'on' : ''}" data-qtag="${k}">${l}</button>`).join('')}</div>` : ''}
      ${q.external.length ? `<p class="legend">${q.external.map(x => `<span class="chip ext">${esc(x)}</span>`).join(' ')}</p>` : ''}
      <div class="seg"><button class="btn" data-qatlas="${esc(q.atlas)}">Open the Atlas page ${UI.arrowHtml('next')}</button><button class="btn on" id="qNextQ">Next question <kbd>↵</kbd></button></div></div>`;
    const base = E.generate({ seed: cur.seed, conditions: q.ecg.c, normalMorph: true });
    const aff = new Set(q.conditions.flatMap(id => (COND[id] && COND[id].leads.affected) || []));
    A.sheet($('#qDiffA'), cur.ecg, { ghost: wrongDx ? null : base, mark: aff, maxW: wrongDx ? $('#qFull').clientWidth / 2 - 10 : Math.min(1000, $('#qFull').clientWidth), ladder: false });
    if (wrongDx) A.sheet($('#qDiffB'), E.generate({ seed: cur.seed, conditions: [wrongDx.s.chosenCond] }), { maxW: $('#qFull').clientWidth / 2 - 10, ladder: false });
    const n = $('#qNext'); if (n) n.remove(); const sub = $('.qconf'); if (sub) sub.remove();
    cur.full = true;
    if (o && o.scroll) { const fb = $('.qfb'); (fb || el).scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }

  // ---------------- speed modes: sprint (2 options) + flash (4 options, ECG hides) ----------------
  function renderSpeed(el) {
    if (!SS.cur || SS.cur.done) {
      const q = QI[SS.ids[SS.i % SS.ids.length]], st = q.steps[0], cor = st.options.find(o => o.correct);
      let opts = st.options.map(o => o.id);
      if (SS.mode === 'sprint') { const trap = st.options.find(o => !o.correct && /Look-alike/.test(o.why)) || st.options.find(o => !o.correct); opts = QC.shuffle([cor.id, trap.id], Math.random); } else opts = QC.shuffle(opts, Math.random);
      SS.cur = { q, seed: rnd(), opts, pick: null, done: false, shownAt: Date.now() };
    }
    const cur = SS.cur, st = cur.q.steps[0];
    const hidden = SS.mode === 'flash' && !cur.pick && Date.now() - cur.shownAt > 4000;
    el.innerHTML = `<div class="qrun"><div class="qbar"><button class="linkbtn" data-qgo="home">${UI.arrowHtml('back')} Quiz home</button><span class="chip">${SS.mode === 'sprint' ? 'Spot-the-Trap Sprint' : 'Flash'}</span><span>Score ${SS.score}/${SS.n}</span><span id="qTimer" class="qtimer"></span><button class="btn qfin" data-qfinish>Finish now</button></div>
      <div class="paperwrap ${hidden ? 'flashhide' : ''}"><canvas id="qCv"></canvas></div>
      <div class="qopts">${cur.opts.map((id, k) => { const o = st.options.find(x => x.id === id); const cls = cur.pick ? (o.correct ? 'right' : cur.pick === id ? 'wrong' : '') : ''; return `<button class="qopt ${cls}" data-qsp="${id}" ${cur.pick ? 'disabled' : ''}><kbd>${k + 1}</kbd><span ${UI.dirAttr()}>${UI.bidi(OT(o))}</span></button>`; }).join('')}</div>
      ${cur.pick ? `<div class="qfb ${st.options.find(o => o.id === cur.pick).correct ? 'ok' : 'bad'}"><b>${st.options.find(o => o.id === cur.pick).correct ? '✓ Correct' : '✗ Not this one'}</b> ${esc(OW(st.options.find(o => o.correct)))}<div class="seg qspconf"><span class="legend">How sure were you? (tap = next)</span>${SPC.map(([k, l]) => `<button class="btn" data-qspc="${k}">${l}</button>`).join('')}<button class="btn on" id="qSpNext">Next <kbd>↵</kbd></button></div></div>` : ''}</div>`;
    const e = E.generate({ seed: cur.seed, conditions: cur.q.ecg.c });
    A.sheet($('#qCv'), e, { maxW: Math.min(1100, $('.qrun').clientWidth), ladder: false });
    if (SS.deadline) startTimer();
    if (SS.mode === 'flash' && !cur.pick && !hidden) setTimeout(() => { if (SS && SS.cur === cur && !cur.pick) renderSpeed($('#quizView')); }, 4050);
  }
  function speedPick(id) {
    const cur = SS.cur; if (cur.pick) return; cur.pick = id; const st = cur.q.steps[0], o = st.options.find(x => x.id === id), cor = st.options.find(x => x.correct);
    SS.n++; if (o.correct) SS.score++;
    const a = { qid: cur.q.id, t: Date.now(), mode: SS.mode, steps: [{ ok: o.correct, chosen: id, chosenCond: o.cond, trueCond: cor.cond, kind: 'dx' }], frac: o.correct ? 1 : 0, hints: 0, tags: [] };
    fresh(); DB.attempts.push(a); if (!o.correct) DB.sr[cur.q.id] = QC.srUpdate(DB.sr[cur.q.id], 0, Date.now(), dLeft(), { examAt: QC.examAt(examDate()), high: yieldOf(cur.q) === 'High' }); capMistakeDue(cur.q.id); save(DB);
    if (!o.correct && window.ECGReview && ECGReview.fromQuiz) ECGReview.fromQuiz(cur.q.id, [{ ok: false }]);
    cur.attempt = a; renderSpeed($('#quizView'));
  }

  function finish(el) {
    stopTimer(); clearAuto();
    const rs = SS.results, mode = SS.mode;
    if (mode === 'sprint' || mode === 'flash') { el.innerHTML = `<div class="qrun"><h1>${mode === 'sprint' ? 'Sprint over' : 'Flash done'}</h1><p class="qbig">${SS.score} / ${SS.n}</p><div class="seg"><button class="btn on" data-qstart="${mode}">Again</button><button class="btn" data-qgo="home">Quiz home</button><button class="btn" data-qgo="tracker">Tracker</button></div></div>`; SS = null; clearSession(); return; }
    const tot = rs.reduce((s, a) => s + a.frac, 0), planned = SS.ids.length, all = mode === 'exam' ? planned : rs.length, skipped = all - rs.length, early = mode !== 'exam' && rs.length < planned;
    const miss = rs.filter(a => a.frac < 1), catOf = a => QI[a.qid].category, catName = k => (CATS.find(c => c[0] === k) || [k, k])[1];
    const by = {}; rs.forEach(a => { const v = (by[catOf(a)] = by[catOf(a)] || [0, 0]); v[0] += a.frac; v[1]++; });
    // weakest topic of this session: lowest accuracy among the categories with a mistake (most mistakes breaks a tie)
    const weak = Object.entries(by).filter(([, v]) => v[0] < v[1]).sort((x, y) => x[1][0] / x[1][1] - y[1][0] / y[1][1] || (y[1][1] - y[1][0]) - (x[1][1] - x[1][0]))[0];
    const row = a => { const q = QI[a.qid]; return `<tr><td>${a.frac >= 0.5 ? '◐' : '✗'}</td><td>${esc(q.id)}</td><td class="wrapcell" ${UI.dirAttr()}>${UI.bidi(q.steps.map(s => OT(s.options.find(o => o.correct))).join(' → '))}</td><td><button class="linkbtn" data-qreview="${esc(a.qid)}">Try again</button> <button class="linkbtn" data-qatlas="${esc(q.atlas)}">Atlas page</button></td></tr>`; };
    const over = mode === 'exam' && SS.deadline && Date.now() > SS.deadline ? Date.now() - SS.deadline : 0, mmo = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
    el.innerHTML = `<div class="qrun qsum"><h1>${mode === 'exam' ? 'Timed round: results' : early ? 'Session summary' : 'Session done'}</h1>${over ? `<p class="mkover">${HE() ? 'הסתיים אחרי שהזמן נגמר, זמן נוסף:' : 'Finished after the time was up, extra time:'} <span dir="ltr">+${mmo(over)}</span></p>` : ''}<p class="qbig">${(100 * tot / Math.max(1, all)).toFixed(0)}% <span class="legend">(${all} questions${skipped > 0 ? `, ${skipped} not answered (count as 0)` : ''}, multi-step scored per step)</span></p>
      ${rs.length ? `<p>Fully correct: <b dir="ltr">${rs.filter(a => a.frac === 1).length}/${rs.length}</b></p>${early ? `<p class="legend">Answered ${rs.length} of ${planned} questions</p>` : ''}` : '<p>No questions answered yet.</p>'}
      ${rs.length ? (weak ? `<p class="qweak">Weakest topic: <b>${catName(weak[0])}</b> <span class="legend" dir="ltr">${Math.round(100 * weak[1][0] / weak[1][1])}%</span> <button class="btn" data-qweak="${weak[0]}">Practise this topic</button></p>` : '<p>No weak topic this time: every answer was right.</p>') : ''}
      ${miss.length ? `<h2 class="sec">Mistakes</h2><table class="meas"><tbody>${miss.map(row).join('')}</tbody></table>` : ''}
      ${SS.cond && window.ECGHub ? ECGHub.afterHtml(SS.cond, 'quiz') : ''}
      <div class="seg"><button class="btn on" data-qgo="home">Quiz home</button><button class="btn" data-qgo="tracker">Tracker</button></div></div>`;
    SS = null; clearSession(); chip();
  }

  // ---------------- tracker ----------------
  function tracker(el) {
    stopTimer();
    fresh(); const st = QC.stats(DB.attempts, QS), pc = v => (v == null ? '–' : Math.round(v * 100) + '%');
    const heatCell = x => { if (!x) return '<td class="hm">–</td>'; const acc = x[0] / x[1]; return `<td class="hm" style="--a:${acc.toFixed(2)}" title="${x[1]} attempts">${pc(acc)}<span>${x[1]}</span></td>`; };
    const confRows = Object.entries(st.confusion).flatMap(([t, r]) => Object.entries(r).map(([c, n]) => [t, c, n])).sort((a, b) => b[2] - a[2]);
    const tagRows = Object.entries(st.tags).sort((a, b) => b[1] - a[1]);
    const wk = QC.queue(QS, DB, { yieldOf, n: 8 });
    el.innerHTML = `<div class="qrun tracker"><div class="qbar"><button class="linkbtn" data-qgo="home">${UI.arrowHtml('back')} Quiz home</button><span>${st.n} attempts · ${esc(QC.countdownText(dLeft(), A.S.lang === 'he'))}</span></div>
      <section><h2 class="sec">Heatmap: accuracy by category × tier</h2><table class="meas heat"><thead><tr><th></th><th>Tier 1</th><th>Tier 2</th><th>Tier 3</th></tr></thead><tbody>${CATS.map(([k, l]) => `<tr><td>${l}</td>${[1, 2, 3].map(t => heatCell(st.heat[k] && st.heat[k][t])).join('')}</tr>`).join('')}</tbody></table></section>
      <section class="twocol"><div><h2 class="sec">Hinted vs unaided</h2><table class="meas"><tbody><tr><td>Unaided</td><td>${pc(st.unaided.acc)}</td><td>${st.unaided.n}</td></tr><tr><td>With hints</td><td>${pc(st.hinted.acc)}</td><td>${st.hinted.n}</td></tr></tbody></table><p class="legend">Only unaided accuracy predicts the exam.</p></div>
        <div><h2 class="sec">Calibration (per step)</h2><table class="meas"><tbody>${CONF.map(([k, l]) => { const c = st.calibration[k]; const gap = c.acc == null ? '' : c.acc < QC.CAL_TARGET[k] - 0.15 ? '<span class="flag">over-confident</span>' : c.acc > QC.CAL_TARGET[k] + 0.25 ? 'under-confident' : 'calibrated'; return `<tr><td>${l}</td><td>${pc(c.acc)}</td><td>${c.n}</td><td>${gap}</td></tr>`; }).join('')}</tbody></table><p class="legend">Target: Sure ≥ 90%, Think so ≈ 70%, Guess ≈ 35%.</p></div></section>
      <section class="twocol"><div><h2 class="sec">Confusion matrix (true → your answer)</h2>${confRows.length ? `<table class="meas"><tbody>${confRows.slice(0, 15).map(([t, c, n]) => `<tr><td><button class="linkbtn" data-cond="${esc(t)}">${esc(name(t))}</button></td><td>${UI.arrow('next')} ${esc(name(c))}</td><td>${n}×</td><td><button class="linkbtn" data-qtrap="${esc(t)}|${esc(c)}">trap page</button></td></tr>`).join('')}</tbody></table>` : '<p class="legend">No confusions yet.</p>'}</div>
        <div><h2 class="sec">Error types</h2>${tagRows.length ? `<table class="meas"><tbody>${tagRows.map(([k, n]) => `<tr><td>${esc((TAGS.find(t => t[0] === k) || [k, k])[1])}</td><td>${n}</td></tr>`).join('')}</tbody></table>` : '<p class="legend">Tag your mistakes after a wrong answer.</p>'}
          <h2 class="sec">By step type</h2><table class="meas"><tbody>${Object.entries(st.kinds).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${pc(v.acc)}</td><td>${v.n}</td></tr>`).join('')}</tbody></table></div></section>
      <section><h2 class="sec">Weakest right now (drill queue)</h2><ol class="bul">${wk.map(id => `<li>${esc(id)} · ${esc(QI[id].conditions.map(name).join(', '))}</li>`).join('') || '<li>Nothing due.</li>'}</ol><button class="btn on" data-qstart="drill">Drill these</button></section>
      <section class="seg"><button class="btn" id="qExport">Export progress (JSON)</button><label class="btn" for="qImport">Import…</label><input type="file" id="qImport" accept="application/json,.json" hidden><button class="btn wrong" id="qReset">Reset all progress</button></section>${A.syncHtml ? A.syncHtml() : ''}</div>`;
  }

  // ---------------- export / import ----------------
  function exportDb() {
    window.ECGSave(`ecg-quiz-progress-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(DB, null, 1), "application/json");
  }
  function importDb(file) {
    const r = new FileReader();
    r.onload = () => { try { const x = JSON.parse(r.result); if (!QC.validDb(x)) throw new Error('not a progress file'); DB = QC.merge(fresh(), x); save(DB); ECGUI.notice(`Imported: ${DB.attempts.length} attempts in total.`, { kind: 'ok' }); A.route(); } catch (e) { ECGUI.notice('This file is not a progress file. Try the progress code on the home screen instead.', { kind: 'bad' }); } };
    r.readAsText(file);
  }

  // ---------------- router entry + events ----------------
  const MODES_X = {}; let EXT = null; // EXT: the extra mode on screen (it handles its own keys; the session keys below stay quiet)
  function renderRoute(el, sub) {
    if (sub === 'tracker') { EXT = null; tracker(el); chip(); return; }
    // extra practice modes in their own files (blind reading #quiz-read, look-alike duels #quiz-duel[-a_vs_b]): registerMode(name, render(el, rest))
    const xm = sub && MODES_X[sub.split('-')[0]];
    if (xm) { EXT = sub.split('-')[0]; xm(el, sub.slice(EXT.length + 1)); chip(); return; }
    EXT = null;
    // #quiz-sprint and #quiz-flash start their own mode (60-second sprints are not resumable, so a fresh one begins unless one is running)
    if ((sub === 'sprint' || sub === 'flash') && !(SS && SS.mode === sub && !SS.restored)) { start(sub); chip(); return; }
    // the quiz home keeps an open session ("Continue question 4/10"); a mode route without a session falls back to the home
    // a session found in storage after a reload waits on the home until she taps "Continue question X/Y"
    if (!sub || !SS || SS.restored || !['practice', 'drill', 'exam', 'sprint', 'flash', 'today', 'mistakes'].includes(sub)) { home(el); chip(); return; }
    render(el);
  }
  window.addEventListener('hashchange', () => setTimeout(chip, 0));
  restoreSession();
  // an attempt changed after it was saved (tags, sprint confidence): change the stored copy too
  function editAttempt(a, fn) { fn(a); fresh(); const x = DB.attempts.find(y => y.t === a.t && y.qid === a.qid); if (x && x !== a) fn(x); save(DB); }
  // The mistakes loop (QC.mistakes): questions answered wrong or partly wrong stay in "My mistakes" until two right answers in a row; due again within 2 days.
  function mistakesList() { try { fresh(); return QC.mistakes(DB, Date.now()).filter(m => QI[m.qid]); } catch (e) { return []; } }
  // used by the Practice home, the Today plan and tests: the number of open mistakes (0 when there is no data)
  function mistakesCount() { return mistakesList().length; }
  function mistakesDue() { return mistakesList().filter(m => m.isDue).length; }
  // an open mistake is never scheduled later than 2 days after its last answer (the spaced queue also enforces it)
  function capMistakeDue(qid) { try { const m = QC.mistakes(DB, Date.now()).find(x => x.qid === qid), r = DB.sr[qid]; if (m && r && r.due > m.due) r.due = m.due; } catch (e) { /* never block */ } }
  // a session saved by a previous page load, offered as "Continue question X/Y" on the quiz home (never opened by itself)
  function restoreSession() { if (SS) return; const s = savedSession(); if (s) SS = s; else if (store.get(RUN_KEY, null)) clearSession(); }
  // a wrong diagnosis made in another mode (the blind-reading drill): saved as a missed attempt of one of that condition's questions (the one answered least),
  // so it joins "My mistakes" and the confusion matrix. Returns the question id, or null when the condition has no question.
  function recordMiss(trueCond, chosenCond, mode) {
    fresh(); const pool = QS.filter(x => (x.conditions || [])[0] === trueCond), qs = pool.length ? pool : QS.filter(x => (x.conditions || []).includes(trueCond));
    if (!qs.length) return null;
    const n = id => DB.attempts.filter(a => a.qid === id).length, q = qs.slice().sort((a, b) => n(a.id) - n(b.id) || a.tier - b.tier || (a.id < b.id ? -1 : 1))[0];
    const a = { qid: q.id, t: Date.now(), mode: mode || 'read', steps: [{ ok: false, chosen: null, chosenCond: chosenCond || null, trueCond, kind: 'dx' }], frac: 0, hints: 0, tags: ['misread'] };
    DB.attempts.push(a); DB.sr[q.id] = QC.srUpdate(DB.sr[q.id], 0, Date.now(), dLeft(), { examAt: QC.examAt(examDate()), high: yieldOf(q) === 'High' }); capMistakeDue(q.id); save(DB);
    if (window.ECGReview && ECGReview.fromQuiz) { try { ECGReview.fromQuiz(q.id, [{ ok: false }]); } catch (e) { /* cards are optional */ } }
    return q.id;
  }
  window.ECGQuiz = { recordMiss, registerMode: (name, fn) => { MODES_X[name] = fn; }, mistakesCount, mistakesList, mistakesDue, render: renderRoute, _db: () => fresh(), _setDb: x => { DB = x; save(DB); }, _session: () => SS, start, openSession, setExamDate: d => { fresh(); DB.examDate = d; save(DB); } };

  document.addEventListener('click', e => {
    const t = e.target.closest('button,[data-qgo]'); if (!t || $('#quizView').hidden) return;
    const ds = t.dataset, el = $('#quizView');
    if (ds.qstart) start(ds.qstart);
    else if (ds.qpractice !== undefined) start('practice', { cat: ds.qpractice, len: PRACTICE_N });
    else if (ds.qgo) { stopTimer(); if (ds.qgo === 'home') location.hash = 'quiz'; else location.hash = 'quiz-' + ds.qgo; } // the session stays open: the home offers "Continue"
    else if (ds.qresume) { if (SS) SS.restored = false; if (location.hash === '#' + ds.qresume) render(el); else location.hash = ds.qresume; }
    else if (ds.qfinish !== undefined) { if (SS) finish(el); else home(el); }
    else if (ds.qstop !== undefined && SS && SS.cur) { clearAuto(); render(el); } // stop the auto-advance: the full feedback stays
    else if (ds.qweak) start('practice', { cat: ds.qweak, len: PRACTICE_N });
    else if (ds.qopt && SS && SS.cur && !SS.cur.submitted) { SS.cur.pick = ds.qopt; render(el); }
    else if (ds.qconf && SS && SS.cur) { if (SS.cur.pick) submit(ds.qconf); else { SS.cur.conf = ds.qconf; render(el); } }
    else if (ds.qwhy && SS && SS.cur) { const [a, b] = ds.qwhy.split('|'); if (window.ECGUI && ECGUI.replayWrong) ECGUI.replayWrong(a, b, { seed: SS.cur.seed }); }
    else if (t.id === 'qSubmit') submit();
    else if (t.id === 'qNext') next();
    else if (t.id === 'qNextQ') nextQuestion();
    else if (t.id === 'qHint' && SS && SS.cur) { SS.cur.hints = Math.min(SS.cur.q.hints.length, SS.cur.hints + 1); render(el); }
    else if (t.id === 'qReadOk' && SS && SS.cur) { SS.cur.readingDone = true; render(el); }
    else if (ds.qtag && SS && SS.cur && SS.cur.attempt) { const tg = ds.qtag, on = !SS.cur.attempt.tags.includes(tg); editAttempt(SS.cur.attempt, a => { a.tags = (a.tags || []).filter(x => x !== tg).concat(on ? [tg] : []); }); t.classList.toggle('on'); }
    else if (ds.qsp && SS) speedPick(ds.qsp);
    else if (ds.qspc && SS && SS.cur && SS.cur.attempt) { const c = ds.qspc; editAttempt(SS.cur.attempt, a => { a.steps[0].conf = c; }); SS.cur.done = true; SS.i++; render(el); }
    else if (t.id === 'qSpNext' && SS) { SS.cur.done = true; SS.i++; render(el); }
    else if (t.id === 'qExport') exportDb();
    else if (t.id === 'qReset') { ECGUI.ask('Delete all quiz progress on this device? Copy your progress code first if you want a backup.', 'Delete', () => { DB = { v: 1, attempts: [], sr: {}, examDate: examDate() }; save(DB); tracker(el); }); }
    else if (ds.qreview) { const q = QI[ds.qreview]; SS = { mode: 'practice', ids: [q.id], i: 0, results: [], readAll: false }; location.hash = 'quiz-practice'; render(el); }
    else if (ds.qatlas) { stopTimer(); location.hash = 'atlas-' + ds.qatlas; }
    else if (ds.qtrap) { const [a, b] = ds.qtrap.split('|'); location.hash = 'traps-' + a + '_vs_' + b; }
    else return;
    e.stopPropagation();
  }, true);
  document.addEventListener('input', e => {
    if (e.target.id === 'qReading' && SS && SS.cur) { SS.cur.reading = e.target.value; const b = $('#qReadOk'); if (b) b.disabled = SS.cur.reading.trim().length < 15; }
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'qExam') { A.setExamDate(e.target.value); home($('#quizView')); }
    if (e.target.id === 'qImport' && e.target.files[0]) importDb(e.target.files[0]);
  });
  document.addEventListener('keydown', e => {
    if ($('#quizView').hidden || EXT || !SS || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const el = $('#quizView'), cur = SS.cur, k = e.key;
    if (SS.mode === 'sprint' || SS.mode === 'flash') { if (cur && !cur.pick && /^[1-4]$/.test(k) && cur.opts[+k - 1]) speedPick(cur.opts[+k - 1]); else if (k === 'Enter' && cur && cur.pick) { cur.done = true; SS.i++; render(el); } return; }
    if (!cur) return;
    if (/^[1-4]$/.test(k) && !cur.submitted && cur.readingDone) { cur.pick = cur.order[cur.step][+k - 1]; render(el); }
    else if (/^[stg]$/i.test(k) && !cur.submitted) { const c = { s: 'sure', t: 'think', g: 'guess' }[k.toLowerCase()]; if (cur.pick) submit(c); else { cur.conf = c; render(el); } }
    else if (k === 'h' || k === 'H') { if (SS.mode !== 'exam' && !cur.submitted) { cur.hints = Math.min(cur.q.hints.length, cur.hints + 1); render(el); } }
    else if (k === 'Enter') { e.preventDefault(); if (!cur.submitted) submit(); else if ($('#qNextQ') || (cur.auto && cur.step === cur.q.steps.length - 1)) nextQuestion(); else next(); }
  });
  window.addEventListener('resize', () => { if (!$('#quizView').hidden && !EXT && SS && SS.cur && SS.cur.q && SS.cur.ecg) drawQ(SS.cur); });
})();
