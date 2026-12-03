/* Mock exam (#mock) modelled on the real one (HS p.213: ~10 ECG items, some with a vignette, some plain "what's on the ECG?")
   and exam-eve mode (#mock-eve): a one-page high-yield sheet + only the cards that were ever answered "Again" / wrong.
   Pure helpers are exported for Node tests; the screen registers itself through ECGUI. */
(function () {
  'use strict';
  const UI = { arrowHtml: (k, c) => (window.ECGUI && window.ECGUI.arrowHtml ? window.ECGUI.arrowHtml(k, c) : ''), arrow: (k, c) => (window.ECGUI && window.ECGUI.arrow ? window.ECGUI.arrow(k, c) : ''), bidi: (s, f) => (window.ECGUI && window.ECGUI.bidi ? window.ECGUI.bidi(s, f) : String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m])), dirAttr: () => (window.ECGUI && window.ECGUI.dirAttr ? window.ECGUI.dirAttr() : '') }; // tolerate pages where app.js did not run
  const DAY = 864e5, N_VIG = 4, N_PLAIN = 6, MINUTES = 15;

  // ---------------- pure ----------------
  function shuffle(a, r) { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
  const lvl = c => (c.examYield && c.examYield.level) || c.yield || '';

  // conditions that contain each other (a superset/subset territory, or an early stage of the same STEMI): on a plain
  // "what's on the ECG?" item a sibling would also be a correct reading, so it is never offered as a wrong answer
  const FAMILIES = [['stemi_antsep', 'stemi_antlat', 'stemi_ext_ant', 'hyperacute']];
  const sameFamily = (a, b) => FAMILIES.some(f => f.includes(a) && f.includes(b));
  // 3 wrong diagnoses: declared look-alikes first, then the same category, then anything
  function distractors(c, byId, r) {
    const fine = id => byId[id] && id !== c.id && !sameFamily(id, c.id);
    const la = (c.lookAlikes || []).map(x => x.id || x).filter(fine);
    const cat = shuffle(Object.keys(byId).filter(id => byId[id].category === c.category), r);
    const rest = shuffle(Object.keys(byId), r), out = [];
    for (const id of [...shuffle(la, r), ...cat, ...rest]) { if (fine(id) && !out.includes(id)) out.push(id); if (out.length === 3) break; }
    return out;
  }

  /* data = {conditions, questions}. Returns 10 items, vignette and plain mixed.
     vignette: {type:'vig', qid, seed, order:[optionId]} (first step of a tier 2/3 question)
     plain:    {type:'plain', cond, seed, order:[conditionId]} */
  function buildExam(data, r) {
    const byId = Object.fromEntries(data.conditions.map(c => [c.id, c]));
    const seed = () => 1 + Math.floor(r() * 999999);
    const pool = shuffle((data.questions || []).filter(q => q.tier >= 2), r), vig = [], used = new Set(), cats = {};
    for (const strict of [true, false]) for (const q of pool) {
      if (vig.length >= N_VIG) break;
      if (vig.some(v => v.qid === q.id) || (strict && (cats[q.category] || q.conditions.some(c => used.has(c))))) continue;
      cats[q.category] = 1; q.conditions.forEach(c => used.add(c));
      vig.push({ type: 'vig', qid: q.id, seed: seed(), order: shuffle(q.steps[0].options.map(o => o.id), r) });
    }
    const ok = c => c.id !== 'normal' && !used.has(c.id);
    const cand = [...shuffle(data.conditions.filter(c => ok(c) && lvl(c) === 'High'), r), ...shuffle(data.conditions.filter(c => ok(c) && lvl(c) !== 'High'), r)];
    const plain = cand.slice(0, N_PLAIN + 4 - vig.length).map(c => ({ type: 'plain', cond: c.id, seed: seed(), order: shuffle([c.id, ...distractors(c, byId, r)], r) }));
    return shuffle([...vig, ...plain], r);
  }

  // exam eve = from 00:00 of the day before the exam, until the exam day ends
  function isExamEve(examDate, now) { const p = String(examDate).split('-').map(Number), n = new Date(now), d = Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / DAY); return d === 0 || d === 1; } // same calendar-day count as ECGQuizCore.daysLeft

  // cards ever answered Again (review log grade 1, or lapses) and quiz questions ever answered wrong
  function againIds(srs, quizDb) {
    const out = new Set();
    for (const e of (srs && srs.log) || []) if (e.g === 1) out.add(e.id);
    for (const [id, c] of Object.entries((srs && srs.cards) || {})) if (c && c.lapses > 0) out.add(id);
    for (const a of (quizDb && quizDb.attempts) || []) if (a.frac < 0.999) out.add('q:' + a.qid);
    return [...out];
  }

  // one line per High-yield condition (its first lecture bullet, with source)
  function sheet(conditions) {
    return conditions.filter(c => lvl(c) === 'High' && c.id !== 'normal').map(c => {
      const b = (c.defaultBullets || [])[0] || {};
      return { id: c.id, cat: c.category, name: c.names || { en: c.id, he: c.id }, en: b.en || '', he: b.he || b.en || '', src: b.src || [] };
    });
  }
  // course thresholds (lecture values win)
  const RULES = [
    { en: 'QTc long: > 440 ms (men), > 460 ms (women)', he: 'QTc ארוך: ‏> 440 ms (גברים), ‏> 460 ms (נשים)', src: ['HS p.37', 'HS p.43'] },
    { en: 'STE: ≥ 1 mm in 2 contiguous leads; ≥ 2 mm in V2–V3', he: 'עליית ST: ‏≥ 1 מ"מ ב-2 לידים רציפים; ‏≥ 2 מ"מ ב-V2–V3', src: ['AB p.11'] },
    { en: 'LVH Cornell: S V3 + R aVL > 24 mm (men), > 20 mm (women)', he: 'LVH לפי Cornell: ‏S ב-V3 + R ב-aVL ‏> 24 מ"מ (גברים), ‏> 20 מ"מ (נשים)', src: ['HS p.72'] },
    { en: 'Sgarbossa C: discordant STE ≥ 25% of the S depth', he: 'Sgarbossa C: עליית ST דיסקורדנטית ‏≥ 25% מעומק ה-S', src: ['HS p.68', 'HS p.69'] }
  ];

  /* Per-topic result of a finished mock. rows: [{ cat, ok }] (one per item, ok = answered right).
     Returns { by: { cat: { right, n } }, order: [cat, …] (topics by accuracy, worst first), weakest: [cat, …] (up to 3 topics with at least one miss) } */
  function breakdown(rows) {
    const by = {};
    for (const r of rows || []) { if (!r || !r.cat) continue; const v = (by[r.cat] = by[r.cat] || { right: 0, n: 0 }); v.n++; if (r.ok) v.right++; }
    const order = Object.keys(by).sort((a, b) => by[a].right / by[a].n - by[b].right / by[b].n || (by[b].n - by[b].right) - (by[a].n - by[a].right) || (a < b ? -1 : 1));
    return { by, order, weakest: order.filter(k => by[k].right < by[k].n).slice(0, 3) };
  }

  const api = { buildExam, breakdown, distractors, FAMILIES, sameFamily, isExamEve, againIds, sheet, RULES, N_ITEMS: N_VIG + N_PLAIN };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // ---------------- screen ----------------
  const root = window.ECGMock = Object.assign(window.ECGMock || {}, api);
  let A, SS = null, tick = null; // SS = {items, i, picks, deadline, done}
  const $ = s => document.querySelector(s);
  const he = () => A.S.lang === 'he';
  const T = (en, hb) => (he() ? hb : en);
  const esc = s => A.esc(String(s == null ? '' : s));
  const num = v => (Number.isFinite(+v) ? Math.max(0, Math.round(+v)) : 0); // stored values may come from a pasted code
  const data = () => window.ECG_DATA;
  const qById = id => data().questions.find(q => q.id === id);
  const cond = id => A.COND[id];
  const cname = id => { const n = cond(id) && cond(id).names; return n ? (he() ? n.he : n.en) : id; };
  const examDate = () => (A.examDate ? A.examDate() : A.store.get('examDate', window.ECGQuizCore.EXAM_DEFAULT));
  const chips = src => (src && src.length ? A.srcChips(src) : '');
  const wrap = html => `<section class="mk" data-noi18n dir="${he() ? 'rtl' : 'ltr'}" lang="${he() ? 'he' : 'en'}" style="max-width:1100px;margin:0 auto;padding:0 8px">${html}</section>`;
  const paper = id => `<div class="paperwrap" dir="ltr"><canvas id="${id}"></canvas></div>`;

  // an item as {prompt, stem, options:[{id,text,short,why,correct}], spec, link, cat}
  // text = the full option (criterion included, shown in the feedback); short = the name only (shown while the exam runs, so she has to read the tracing)
  function view(it) {
    if (it.type === 'vig') {
      const q = qById(it.qid), st = q.steps[0];
      return { stem: he() ? q.stem.he || q.stem.en : q.stem.en, prompt: he() ? st.ask.he || st.ask.en : st.ask.en, spec: st.ecg || q.ecg, link: q.atlas, src: [], cat: q.category, cond: q.conditions[0],
        options: it.order.map(id => { const o = st.options.find(x => x.id === id), full = (he() && o.text_he) || o.text, sh = o.short && ((he() && o.short.he) || o.short.en); return { id, text: full, short: sh || full, why: (he() && o.why_he) || o.why, correct: !!o.correct, cond: o.cond, src: o.src }; }) };
    }
    const c = cond(it.cond), b = (c.defaultBullets || [])[0] || {};
    return { stem: '', prompt: T("What's on the ECG?", 'מה רואים ב-ECG?'), spec: { c: [it.cond] }, link: it.cond, src: [], cat: c.category, cond: it.cond,
      options: it.order.map(id => ({ id, text: cname(id), short: cname(id), why: id === it.cond ? (he() ? b.he || b.en : b.en) || '' : '', correct: id === it.cond, cond: id, src: id === it.cond ? b.src : [] })) };
  }
  function draw(cvId, v, seed, extraId) {
    const cv = document.getElementById(cvId); if (!cv) return;
    const e = ECGEngine.generate(Object.assign({ seed, conditions: v.spec.c }, v.spec.o || {}));
    const maxW = Math.min(1080, cv.closest('.mk').clientWidth - 16);
    A.sheet(cv, e, { maxW, ladder: false });
    const x = extraId && document.getElementById(extraId); if (x) A.sheet(x, e, { extra: ECGEngine.EXTRA, maxW });
  }
  const score = () => SS.items.reduce((n, it, i) => { const o = view(it).options.find(x => x.id === SS.picks[i]); return n + (o && o.correct ? 1 : 0); }, 0);

  function stopTimer() { if (tick) { clearInterval(tick); tick = null; } }
  function timer() {
    stopTimer();
    const upd = () => {
      if (!SS || SS.done) { stopTimer(); return; }
      const d = SS.deadline - Date.now(), t = $('#mkTimer');
      // the exam never ends by itself: when the time is up the timer turns red and counts the extra time, and she finishes when she is ready
      if (t) { t.textContent = d > 0 ? `⏱ ${mmss(d)}` : `⏱ +${mmss(-d)}`; t.classList.toggle('over', d <= 0); t.title = d > 0 ? '' : T('Time is up: finish when you are ready', 'הזמן נגמר: אפשר לסיים כשתהיי מוכנה'); }
      const n = $('#mkOver'); if (n) n.hidden = d > 0;
    };
    upd(); if (SS && !SS.done) tick = setInterval(upd, 500);
  }
  // ---- the run survives a reload or a discarded tab: localStorage 'ecg.mockRun' = {v, items, picks, i, deadline}; cleared on finish or discard
  const RUN_KEY = 'mockRun';
  const mmss = ms => { const l = Math.max(0, ms); return `${Math.floor(l / 60000)}:${String(Math.floor(l / 1000) % 60).padStart(2, '0')}`; };
  function persist() {
    if (!SS || SS.done) return;
    A.store.set(RUN_KEY, { v: 1, items: SS.items, picks: SS.items.map((_, i) => SS.picks[i] || null), i: SS.i, deadline: SS.deadline });
  }
  function clearRun() { try { localStorage.removeItem('ecg.' + RUN_KEY); } catch (e) { /* storage unavailable */ } }
  // a stored run, validated (an old or pasted value must never break the screen), or null
  function savedRun() { return validRun(A.store.get(RUN_KEY, null)); }
  function validRun(r) {
    if (!r || typeof r !== 'object' || !Array.isArray(r.items) || !r.items.length || r.items.length > 30 || !Number.isFinite(+r.deadline)) return null;
    const ok = r.items.every(it => it && Array.isArray(it.order) && Number.isFinite(+it.seed) && (it.type === 'vig' ? !!qById(it.qid) : it.type === 'plain' && !!cond(it.cond)));
    if (!ok) return null;
    const picks = r.items.map((it, i) => (r.picks && it.order.includes(r.picks[i]) ? r.picks[i] : undefined));
    return { items: r.items, picks, i: Math.min(num(r.i), r.items.length - 1), deadline: +r.deadline, done: false };
  }
  // the run that is open now (in memory) or waiting in storage
  const openRun = () => (SS && !SS.done ? SS : savedRun());
  // a finished mock from the history (by its time, or the latest), ready for results(); null when it was saved before v26 without its answers
  function pastRun(t) {
    const h0 = A.store.get('mock', []), h = (Array.isArray(h0) ? h0 : []).filter(x => x && typeof x === 'object');
    const x = t == null ? h.slice().reverse().find(y => validRun(y)) : h.find(y => +y.t === t);
    const r = x && validRun(Object.assign({ deadline: 0 }, x)); return r ? Object.assign(r, { done: true, t: +x.t }) : null;
  }
  function start() { SS = { items: buildExam(data(), Math.random), i: 0, picks: [], deadline: Date.now() + MINUTES * 60e3, done: false }; persist(); if (location.hash === '#mock-run') A.route(); else location.hash = 'mock-run'; }
  function resume() { const r = openRun(); if (!r) return; SS = r; if (location.hash === '#mock-run') A.route(); else location.hash = 'mock-run'; }
  function discard() { SS = null; stopTimer(); clearRun(); A.route(); }

  // every mock answer feeds the quiz history and its spaced repetition, so a wrong (or missing) answer becomes an entry in "My mistakes" (ECGQuizCore.mistakes):
  // - a vignette item is its question (a right first step of a multi-step case proves nothing about the whole case, so only a wrong one is recorded);
  // - a plain "what is on the ECG?" item is recorded on the first Tier-1 question of that condition, so the mistake is linked to a question and to its condition.
  function record() {
    const Q = window.ECGQuiz; if (!Q || !Q._db) return;
    const db = Q._db(), now = Date.now(), QC = window.ECGQuizCore, qs = data().questions;
    const rep = c => qs.find(q => q.tier === 1 && q.conditions[0] === c) || qs.find(q => q.conditions.includes(c));
    SS.items.forEach((it, i) => {
      let q, step, f, seed = it.seed;
      if (it.type === 'vig') {
        q = qById(it.qid); const st = q.steps[0], pick = st.options.find(o => o.id === SS.picks[i]), cor = st.options.find(o => o.correct); f = pick === cor ? 1 : 0;
        if (q.steps.length !== 1 && f) return;
        step = { ok: !!f, chosen: pick ? pick.id : null, chosenCond: (pick && pick.cond) || null, trueCond: cor.cond || null, kind: st.kind };
      } else {
        q = rep(it.cond); if (!q) return; const pc = SS.picks[i]; f = pc === it.cond ? 1 : 0;
        step = { ok: !!f, chosen: null, chosenCond: pc || null, trueCond: it.cond, kind: 'dx' };
      }
      db.attempts.push({ qid: q.id, t: now, mode: 'mock', steps: [step], frac: f, hints: 0, tags: [], seed, plain: it.type !== 'vig' || undefined });
      db.sr[q.id] = QC.srUpdate(db.sr[q.id], f, now, QC.daysLeft(examDate(), now), { examAt: QC.examAt(examDate()) });
      const m = QC.mistakes(db, now).find(x => x.qid === q.id); if (m && db.sr[q.id].due > m.due) db.sr[q.id].due = m.due; // an open mistake is due again within 2 days
    });
    Q._setDb(db);
  }
  function finish(quiet) {
    if (!SS || SS.done) return;
    SS.done = true; stopTimer(); clearRun(); record();
    const h0 = A.store.get('mock', []), h = Array.isArray(h0) ? h0 : []; SS.t = Date.now(); h.push({ t: SS.t, score: score(), n: SS.items.length, deadline: SS.deadline, items: SS.items, picks: SS.items.map((_, i) => SS.picks[i] || null) }); A.store.set('mock', h.slice(-30));
    if (!quiet && A.S.view === 'mock') A.route();
  }

  function intro(el) {
    const h0 = A.store.get('mock', []), h = (Array.isArray(h0) ? h0 : []).filter(x => x && typeof x === 'object').slice(-5).reverse(), run = openRun();
    el.innerHTML = wrap(`<h1>${T('Mock exam', 'מבחן דמה')}</h1>
      <p>${T(`10 ECG items like the real exam: some with a short case, some just "what's on the ECG?". ${MINUTES} minutes (practice pace), no feedback until the end.`, `10 שאלות ECG כמו במבחן: חלקן עם סיפור קצר וחלקן רק "מה רואים ב-ECG?". ‏${MINUTES} דקות (קצב לתרגול), בלי משוב עד הסוף.`)} ${chips(['HS p.213'])}</p>
      ${run ? `<div class="mkresume" role="group" aria-label="${T('Unfinished mock exam', 'מבחן דמה פתוח')}"><p><b>${T('You have an unfinished mock exam.', 'יש לך מבחן דמה שלא הסתיים.')}</b></p><div class="seg"><button class="btn on" data-mk="resume">${T('Continue', 'המשך')} (${run.deadline > Date.now() ? `<span dir="ltr">${mmss(run.deadline - Date.now())}</span> ${T('left', 'נותרו')}` : T('time is up', 'הזמן נגמר')})</button><button class="btn" data-mk="discard">${T('Discard it', 'בטלי')}</button></div></div>` : ''}
      <div class="seg"><button class="btn ${run ? '' : 'on'}" data-mk="start">${T('Start a mock exam', 'להתחיל מבחן דמה')}</button><a class="btn" href="#mock-eve">${T('Exam-eve page', 'דף ערב המבחן')}</a></div>
      ${h.length ? `<h2 class="sec">${T('Last results', 'תוצאות אחרונות')}</h2><ul class="bul">${h.map(x => `<li><span dir="ltr">${esc(new Date(+x.t || 0).toLocaleDateString('en-GB'))} · ${num(x.score)}/${num(x.n)}</span>${validRun(x) ? ` <a href="#mock-res-${num(x.t)}">${T('See the results', 'לתוצאות')}</a>` : ''}</li>`).join('')}</ul>` : ''}`);
  }
  function runView(el) {
    const it = SS.items[SS.i], v = view(it), n = SS.items.length, answered = SS.items.filter((_, i) => SS.picks[i]).length;
    el.innerHTML = wrap(`<div class="qbar"><a class="linkbtn" href="#mock">${T('Mock exam', 'מבחן דמה')}</a><span dir="ltr">${SS.i + 1}/${n}</span><span id="mkTimer" class="qtimer" dir="ltr"></span></div><p id="mkOver" class="mkover" role="status" hidden>${T('Time is up. You can keep going and finish when you are ready; the result shows how long it took.', 'הזמן נגמר. אפשר להמשיך ולסיים כשתהיי מוכנה; בתוצאות יופיע כמה זמן זה לקח.')}</p>
      ${v.stem ? `<p class="qstem">${esc(v.stem)}</p>` : ''}
      ${paper('mkCv')}
      <details class="mini"><summary>${T('Extra leads V4R · V7–V9', 'לידים נוספים V4R · V7–V9')}</summary>${paper('mkCvX')}</details>
      <p class="qask"><b>${esc(v.prompt)}</b></p>
      <div class="qopts">${v.options.map((o, k) => `<button class="qopt ${SS.picks[SS.i] === o.id ? 'on' : ''}" data-mk="pick" data-val="${esc(o.id)}" aria-pressed="${SS.picks[SS.i] === o.id}"><kbd>${k + 1}</kbd><span ${UI.dirAttr()}>${UI.bidi(o.short)}</span></button>`).join('')}</div>
      <div class="seg"><button class="btn" data-mk="prev" ${SS.i ? '' : 'disabled'}>${T('Back', 'הקודם')}</button><button class="btn on" data-mk="next" ${SS.i < n - 1 ? '' : 'disabled'}>${T('Next', 'הבא')}</button><button class="btn ${answered === n ? 'on' : ''}" data-mk="finish">${T('Finish', 'לסיים')} (${answered}/${n})</button></div>`);
    draw('mkCv', v, it.seed, 'mkCvX'); timer();
  }
  function results(el) {
    const s = score(), n = SS.items.length, vs = SS.items.map(it => view(it));
    const rows = vs.map((v, i) => { const pick = v.options.find(o => o.id === SS.picks[i]); return { cat: v.cat, ok: !!(pick && pick.correct) }; });
    const bd = breakdown(rows), catName = k => { const c = (A.CATS || []).find(x => x[0] === k); return c ? (he() ? c[2] : c[1]) : k; };
    const topics = bd.order.map(k => `<tr><td>${esc(catName(k))}</td><td dir="ltr">${bd.by[k].right}/${bd.by[k].n}</td></tr>`).join('');
    const weak = bd.weakest.length ? `<p class="qweak"><b>${T('Your weakest topics', 'הנושאים החלשים שלך')}:</b> ${bd.weakest.map(k => `${esc(catName(k))} <span dir="ltr">(${bd.by[k].right}/${bd.by[k].n})</span>`).join(' · ')}</p>
      <div class="seg"><button class="btn on" data-mk="practice" data-val="${esc(bd.weakest.join(','))}">${T('Practise these topics: 10 questions', 'לתרגל את הנושאים האלה: 10 שאלות')}</button></div>` : `<p class="qweak">${T('Every item was right: no weak topic this time.', 'כל התשובות נכונות: אין נושא חלש הפעם.')}</p>`;
    el.innerHTML = wrap(`<h1>${T('Mock exam: results', 'מבחן דמה: תוצאות')}</h1><p class="qbig" dir="ltr">${s}/${n}</p>${SS.t && SS.deadline && SS.t > SS.deadline ? `<p class="mkover">${T('Finished after the time was up, extra time:', 'הסתיים אחרי שהזמן נגמר, זמן נוסף:')} <span dir="ltr">+${mmss(SS.t - SS.deadline)}</span></p>` : ''}
      <h2 class="sec">${T('By topic', 'לפי נושא')}</h2><table class="meas" data-mkbd><tbody>${topics}</tbody></table>${weak}
      <div class="seg"><button class="btn" data-mk="start">${T('New mock exam', 'מבחן דמה חדש')}</button><a class="btn" href="#mock-eve">${T('Exam-eve page', 'דף ערב המבחן')}</a></div>
      <h2 class="sec">${T('Item by item', 'שאלה אחר שאלה')}</h2>
      ${SS.items.map((it, i) => {
        const v = vs[i], cor = v.options.find(o => o.correct), pick = v.options.find(o => o.id === SS.picks[i]), good = pick && pick.correct;
        return `<details class="mini" data-mkrev="${i}"><summary><span class="mk-n">${good ? '✓' : '✗'} <bdi dir="ltr">${i + 1}.</bdi></span> <span ${UI.dirAttr()}>${UI.bidi(cor.text)}</span></summary>
          ${v.stem ? `<p>${esc(v.stem)}</p>` : ''}${paper('mkR' + i)}
          ${good ? '' : `<p><b>${T('Your answer', 'התשובה שלך')}:</b> <span ${UI.dirAttr()}>${pick ? UI.bidi(pick.text) : T('none', 'אין')}</span>${pick && pick.why ? ' · <span ' + UI.dirAttr() + '>' + UI.bidi(pick.why) + '</span>' : ''}</p>`}
          <p><b>${T('Correct', 'נכון')}:</b> <span ${UI.dirAttr()}>${UI.bidi(cor.text)}</span>. <span ${UI.dirAttr()}>${UI.bidi(cor.why)}</span> ${chips(cor.src)}</p>
          <a class="btn${good ? '' : ' on'}" href="#atlas-${esc(v.link)}">${good ? T('Open the Atlas page', 'לפתוח את דף האטלס') : T('Open the condition page', 'לדף המצב') + ' · ' + esc(cname(v.cond))}</a></details>`;
      }).join('')}`);
    el.querySelectorAll('[data-mkrev]').forEach(d => d.addEventListener('toggle', () => { const i = +d.dataset.mkrev; if (d.open) draw('mkR' + i, view(SS.items[i]), SS.items[i].seed); }));
  }

  function againList() {
    const srs = window.ECGReview && ECGReview.load ? ECGReview.load() : null, db = window.ECGQuiz && ECGQuiz._db ? ECGQuiz._db() : null;
    const cards = window.ECGReview && ECGReview.allCards ? Object.fromEntries(ECGReview.allCards().map(c => [c.id, c])) : {};
    const L = o => (o ? (he() ? o.he || o.en : o.en || o.he) || '' : '');
    return againIds(srs, db).map(id => {
      const q = id.startsWith('q:') ? qById(id.slice(2)) : null;
      if (q) { const st = q.steps; return { front: L(q.stem), back: st.map(s => { const o = s.options.find(x => x.correct); return (he() && o.text_he) || o.text; }).join(' → '), link: q.atlas, ecg: true }; }
      const c = cards[id]; if (!c) return null;
      return { front: L(c.front), back: L(c.back), link: c.cond, ecg: c.type === 'ecg' || c.type === 'occl' };
    }).filter(Boolean);
  }
  function eve(el) {
    const rows = sheet(data().conditions), again = againList();
    el.innerHTML = wrap(`<div class="qbar"><a class="linkbtn" href="#mock">${T('Mock exam', 'מבחן דמה')}</a></div>
      <h1>${T('Exam eve', 'ערב המבחן')}</h1><p>${T('Read the sheet once, redo only what you once missed, and sleep.', 'לקרוא את הדף פעם אחת, לחזור רק על מה שטעית בו, ולישון.')}</p>
      <h2 class="sec">${T('Numbers', 'מספרים')}</h2><ul class="bul">${RULES.map(r => `<li>${esc(he() ? r.he : r.en)} ${chips(r.src)}</li>`).join('')}</ul>
      <h2 class="sec">${T('High-yield sheet', 'דף High-yield')}</h2>
      <div style="columns:2 340px;column-gap:16px">${rows.map(r => `<p style="break-inside:avoid;margin:0 0 10px"><a href="#atlas-${esc(r.id)}"><b>${esc(he() ? r.name.he : r.name.en)}</b></a><br>${esc(he() ? r.he : r.en)} ${chips(r.src)}</p>`).join('')}</div>
      <h2 class="sec">${T('Only what you answered "Again" or got wrong', 'רק מה שסימנת "שוב" או טעית בו')} <span dir="ltr">(${again.length})</span></h2>
      ${again.length ? again.map(x => `<details class="mini"><summary dir="auto">${esc(x.front)}</summary><p dir="auto"><b>${esc(x.back)}</b></p>${x.link ? `<a class="btn" href="#atlas-${esc(x.link)}">${x.ecg ? T('See the tracing', 'לראות את הרישום') : T('Open the Atlas page', 'לפתוח את דף האטלס')}</a>` : ''}</details>`).join('') : `<p>${T('Nothing yet.', 'אין עדיין כלום.')}</p>`}`);
  }

  function render(el, sub) {
    if (sub === 'eve') { eve(el); return; }
    if (sub === 'run' && SS) { if (SS.done) results(el); else runView(el); return; }
    if (sub === 'run' || /^res-\d+$/.test(sub || '')) { const r = pastRun(sub === 'run' ? null : +sub.slice(4)); if (r) { stopTimer(); SS = r; results(el); return; } }
    intro(el);
  }
  function click(t, ds) {
    if (!ds.mk) return false;
    if (ds.mk === 'start') start();
    else if (ds.mk === 'resume') resume();
    else if (ds.mk === 'discard') discard();
    else if (ds.mk === 'practice') { const cats = String(ds.val || '').split(',').filter(Boolean); if (window.ECGQuiz && ECGQuiz.start) ECGQuiz.start('practice', { cats, len: 10 }); }
    else if (SS && !SS.done) {
      if (ds.mk === 'pick') SS.picks[SS.i] = ds.val;
      else if (ds.mk === 'prev') SS.i = Math.max(0, SS.i - 1);
      else if (ds.mk === 'next') SS.i = Math.min(SS.items.length - 1, SS.i + 1);
      else if (ds.mk === 'finish') {
        const left = SS.items.length - SS.items.filter((_, i) => SS.picks[i]).length;
        if (left && window.ECGUI.ask) window.ECGUI.ask(T(`${left} items are unanswered. Finish anyway?`, `${left} שאלות בלי תשובה. לסיים בכל זאת?`), T('Finish', 'לסיים'), finish); else finish();
        return true;
      }
      persist(); A.route();
    }
    return true;
  }
  function key(e) {
    if (!SS || SS.done || location.hash !== '#mock-run' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[1-4]$/.test(e.key)) { SS.picks[SS.i] = SS.items[SS.i].order[+e.key - 1]; persist(); A.route(); }
    else if (e.key === 'Enter' && SS.i < SS.items.length - 1) { e.preventDefault(); SS.i++; persist(); A.route(); }
  }
  function homeCard() {
    const eveNow = isExamEve(examDate(), Date.now()), run = openRun(), left = run ? run.deadline - Date.now() : 0;
    const open = run ? `<p><b>${left > 0 ? T('A mock exam is open', 'מבחן דמה פתוח') : T('The mock exam time is up', 'הזמן במבחן הדמה נגמר')}</b></p><a class="btn on" href="#mock">${left > 0 ? `${T('Continue', 'המשך')} (<span dir="ltr">${mmss(left)}</span> ${T('left', 'נותרו')})` : T('Continue and finish', 'להמשיך ולסיים')}</a> ` : '';
    return `<h3>${eveNow ? T('Exam eve', 'ערב המבחן') : T('Mock exam', 'מבחן דמה')}</h3><p>${eveNow ? T('One page + only what you missed.', 'דף אחד + רק מה שטעית בו.') : T('10 ECGs, like the real thing.', '10 רישומי ECG, כמו במבחן.')}</p>` + open +
      (eveNow ? `<a class="btn primary" href="#mock-eve">${T('Open', 'לפתוח')}</a> ` : '') + `<a class="btn" href="#mock">${T('Mock exam', 'מבחן דמה')}</a>`;
  }
  root.init = function () {
    A = window.ECGApp; const U = window.ECGUI; if (!A || !U || !U.registerRoute) return false;
    U.registerRoute('mock', render, { click, key, label: 'Mock exam' });
    if (U.registerI18n) U.registerI18n('he', { 'Mock exam': 'מבחן דמה' });
    if (U.registerHomeCard) U.registerHomeCard('l4-mock', homeCard, 20);
    return true;
  };
  root.start = () => start();
  root.init();
})();
