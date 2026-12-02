/* Shell: "Start here" home (#home), help + cheat sheet (#help), first-run tour, text size (Aa), Advanced tools toggle,
   language switch, bottom navigation, in-page notices (no alert()), copy/paste progress code. */
(function () {
  'use strict';
  const A = window.ECGApp, QC = ECGQuizCore, I = window.ECGI18n, { COND, ORDER, esc, store } = A;
  const $ = (s, el) => (el || document).querySelector(s);
  const he = () => A.S.lang === 'he';
  const P2 = (en, hb) => (he() ? hb : en); // text written in both languages here
  const Q = () => window.ECGQuiz;

  // ---------------- notices (replace alert/confirm) ----------------
  let box = null;
  function notice(msg, o) {
    o = o || {};
    if (!box) { box = document.createElement('div'); box.className = 'notices'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const n = document.createElement('div'); n.className = 'notice ' + (o.kind || 'info');
    n.innerHTML = `<div class="nmsg">${msg}</div><div class="seg">${(o.actions || []).map((a, i) => `<button class="btn ${i ? '' : 'on'}" data-na="${i}">${esc(a.label)}</button>`).join('')}<button class="btn" data-na="x" aria-label="Close">✕</button></div>`;
    box.appendChild(n);
    const close = () => n.remove();
    n.addEventListener('click', e => { const b = e.target.closest('[data-na]'); if (!b) return; e.stopPropagation(); const a = (o.actions || [])[+b.dataset.na]; close(); if (a && a.run) a.run(); });
    if (!o.actions || !o.actions.length) setTimeout(close, o.ms || 7000);
    return close;
  }
  // Escape dismisses the newest notice or confirm prompt (a prompt is a cancel); the menu and the tour have their own Escape
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented || document.getElementById('moreMenu') || document.getElementById('srchOv') || (typeof tourI === 'number' && tourI >= 0)) return;
    const ns = document.querySelectorAll('.notices .notice'); if (!ns.length) return;
    ns[ns.length - 1].remove(); e.preventDefault();
  });
  function ask(msg, okLabel, cb) { notice(msg, { kind: 'warn', actions: [{ label: okLabel, run: cb }, { label: P2('Cancel', 'ביטול') }] }); }
  // storage full or blocked (quiz.js save; app.js store.set should call it too): say it once per page load
  let fullSaid = false;
  function storageFull() {
    if (fullSaid) return; fullSaid = true;
    notice(esc(P2('This device could not save your progress (storage full or blocked). You can keep studying, but new answers are lost when the page closes: copy the progress code or save it as a file now.',
      'המכשיר לא הצליח לשמור את ההתקדמות (האחסון מלא או חסום). אפשר להמשיך ללמוד, אבל תשובות חדשות יאבדו כשהדף ייסגר: העתיקי עכשיו את קוד ההתקדמות או שמרי אותו כקובץ.')), { kind: 'bad', ms: 20000 });
  }
  window.ECGUI = Object.assign(window.ECGUI || {}, { notice, ask, storageFull });

  // ---------------- preferences: text size, advanced, language ----------------
  const TS = [1, 1.25, 1.5];
  function applyTs(i) { i = Math.max(0, Math.min(2, i | 0)); document.documentElement.style.setProperty('--ts', TS[i]); document.documentElement.dataset.ts = i; store.set('ts', i);
    document.querySelectorAll('[data-ts]').forEach(b => { if (b !== document.documentElement) { b.classList.toggle('on', +b.dataset.ts === i); b.setAttribute('aria-pressed', String(+b.dataset.ts === i)); } });
    const b = $('#bTs'); if (b) b.setAttribute('aria-label', P2('Text size: ', 'גודל טקסט: ') + ['100%', '125%', '150%'][i]); }
  function applyAdv(on) { document.body.classList.toggle('adv', !!on); store.set('adv', !!on); const b = $('#bAdv'); if (b) b.setAttribute('aria-pressed', String(!!on)); }
  applyTs(store.get('ts', 0)); applyAdv(store.get('adv', false));

  // ---------------- progress code ----------------
  const PREF = /^ecg\.(quiz|quizRun|mockRun|uiLang|lang|theme|ts|adv|tourDone|tourV|lastSync)$/;
  function collect() {
    const extra = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^ecg\./.test(k) && !PREF.test(k)) extra[k] = JSON.parse(localStorage.getItem(k)); } } catch (e) { /* storage blocked */ }
    return { quiz: Q()._db(), extra, at: Date.now() };
  }
  const EXAMK = /^ecg\.examDate(Set|At)?$/; // resolved by mergeExamDate, never blindly merged
  function mergeExtra(extra) {
    for (const [k, v] of Object.entries(extra || {})) {
      if (!/^ecg\./.test(k) || PREF.test(k) || EXAMK.test(k)) continue;
      let cur = null; try { cur = JSON.parse(localStorage.getItem(k)); } catch (e) { cur = null; }
      const out = QC.mergeStored(k, cur, v); // deep merge: review cards, logs, notes, flags from both devices are kept
      try { localStorage.setItem(k, JSON.stringify(out)); } catch (e) { /* storage blocked */ }
    }
  }
  // the exam date the person set last wins; an old code (or a default) never overrides a date set by hand
  function mergeExamDate(x) {
    const ex = x.extra || {}, inc = { date: ex['ecg.examDate'] || (x.quiz && x.quiz.examDate), set: !!ex['ecg.examDateSet'], at: ex['ecg.examDateAt'] || 0 };
    const cur = { date: A.examDate(), set: !!store.get('examDateSet', false), at: store.get('examDateAt', 0) };
    const win = QC.pickExamDate(cur, inc);
    if (win !== cur.date) A.setExamDate(win, inc.set ? { at: inc.at || Date.now() } : { auto: true }); else A.setExamDate(win, { auto: true }); // also re-mirrors the quiz db
  }
  const synced = () => { const t = store.get('lastSync', 0); if (!t) return P2('never', 'אף פעם'); const d = Math.floor((Date.now() - t) / 864e5); return d <= 0 ? P2('today', 'היום') : d === 1 ? P2('yesterday', 'אתמול') : P2(d + ' days ago', 'לפני ' + d + ' ימים'); };
  function syncHtml() {
    const ls = store.get('lastSync', 0);
    return `<section class="sync quiet"><h2 class="sec">${P2('Move progress between devices', 'העברת התקדמות בין מכשירים')}</h2>
      <p class="note">${P2('Progress is saved on this device only. To continue on another device, copy the code, send it to yourself and paste it there.', 'ההתקדמות נשמרת במכשיר הזה בלבד. כדי להמשיך במכשיר אחר: מעתיקים את הקוד, שולחים לעצמך ומדביקים שם.')}${ls ? ' ' + P2('Last synced: ', 'סונכרן לאחרונה: ') + '<b>' + synced() + '</b>' : ''}</p>
      <div class="seg"><button class="btn" data-sync="copy">⧉ ${P2('Copy progress code', 'העתקת קוד התקדמות')}</button><button class="btn" data-sync="paste">⇩ ${P2('Paste progress code', 'הדבקת קוד התקדמות')}</button><button class="btn" data-sync="file">💾 ${P2('Save as file', 'שמירה כקובץ')}</button><label class="btn" for="syncFile">📂 ${P2('Open progress file', 'פתיחת קובץ התקדמות')}</label><input type="file" id="syncFile" accept=".txt,.json,text/plain,application/json" hidden></div>
      <textarea id="syncOut" class="code" rows="3" readonly hidden aria-label="${P2('Progress code', 'קוד התקדמות')}" data-noi18n></textarea>
      <div id="syncPaste" hidden><textarea id="syncIn" class="code" rows="3" aria-label="${P2('Paste the progress code here', 'הדביקו כאן את קוד ההתקדמות')}" placeholder="ECG2.…" data-noi18n></textarea><button class="btn on" data-sync="merge">${P2('Merge', 'מיזוג')}</button></div></section>`;
  }
  const LONG = 20000; // characters: above this, chat apps may cut the code; suggest the file
  const badCode = e => notice(e && e.message === 'unsupported'
    ? P2('This browser cannot open compressed progress codes. Update it, or open the progress file on a newer browser.', 'הדפדפן הזה לא יכול לפתוח קוד התקדמות דחוס. עדכני אותו, או פתחי את קובץ ההתקדמות בדפדפן חדש יותר.')
    : P2('That does not look like a progress code. Copy the whole code (it starts with ECG2. or ECG1.) and try again.', 'זה לא נראה כמו קוד התקדמות. העתיקו את כל הקוד (מתחיל ב-ECG2. או ECG1.) ונסו שוב.'), { kind: 'bad' });
  // merge a decoded code {quiz, extra} into this device; the quiz db is re-read from storage first (another tab may be newer)
  function mergeCode(x) {
    const nC = () => Object.keys((store.get('srs', {}) || {}).cards || {}).length, c0 = nC(), db0 = Q()._db(), a0 = db0.attempts.length, ex0 = A.examDate();
    const db = QC.merge(db0, x.quiz); Q()._setDb(db); mergeExtra(x.extra); mergeExamDate(x); store.set('lastSync', Date.now());
    const dc = Math.max(0, nC() - c0), da = Math.max(0, db.attempts.length - a0), ex = A.examDate(), exs = ex.slice(8) + '.' + ex.slice(5, 7);
    notice(P2(`Merged: ${dc} new cards, ${da} new quiz answers, exam date ${exs}${ex !== ex0 ? ' (updated)' : ''}. Now ${nC()} cards and ${db.attempts.length} answers on this device.`,
      `מוזג: נוספו ${dc} כרטיסים ו-${da} תשובות בבוחן, תאריך המבחן ${exs}${ex !== ex0 ? ' (עודכן)' : ''}. עכשיו במכשיר: ${nC()} כרטיסים ו-${db.attempts.length} תשובות.`), { kind: 'ok' }); A.countdown(); A.route();
  }
  async function mergeText(text) {
    let x;
    try { x = await QC.decodeProgressAsync(text); }
    catch (e) { // a quiz "Export progress (JSON)" file works too
      let j = null; try { j = JSON.parse(String(text || '')); } catch (e2) { j = null; }
      if (j && QC.validDb(j)) x = { quiz: j, extra: {} }; else { badCode(e); return false; }
    }
    try { mergeCode(x); return true; } catch (e) { badCode(e); return false; }
  }
  const fileName = () => `ecg-progress-${new Date().toISOString().slice(0, 10)}.txt`;
  async function syncClick(k, root) {
    if (k === 'copy') {
      const out = $('#syncOut', root), p = QC.encodeProgressAsync(collect());
      let ok = false;
      // Safari only allows the clipboard inside the tap: hand it a promise now, the code follows when it is ready
      try { if (navigator.clipboard && navigator.clipboard.write && typeof ClipboardItem !== 'undefined') { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': p.then(c => new Blob([c], { type: 'text/plain' })) })]); ok = true; } } catch (e) { ok = false; }
      const code = await p; out.hidden = false; out.value = code; out.focus(); out.select();
      if (!ok) { try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } } }
      store.set('lastSync', Date.now());
      const long = code.length > LONG ? ' ' + P2(`The code is long (${code.length} characters): if the chat app cuts it, use “Save as file” and send the file instead.`, `הקוד ארוך (${code.length} תווים): אם אפליקציית הצ׳אט קוטעת אותו, השתמשי ב„שמירה כקובץ” ושלחי את הקובץ.`) : '';
      notice(esc((ok ? P2('Copied. Paste it on the other device (Today, bottom → Paste progress code).', 'הועתק. הדביקו אותו במכשיר השני (היום, בתחתית המסך ← הדבקת קוד התקדמות).') : P2('The code is selected below: copy it by hand (long-press → Copy).', 'הקוד מסומן למטה: העתיקו אותו ידנית (לחיצה ארוכה ← העתק).')) + long), { kind: 'ok', ms: long ? 15000 : 7000 });
    } else if (k === 'file') {
      const code = await QC.encodeProgressAsync(collect());
      if (window.ECGSave) { await window.ECGSave(fileName(), code, 'text/plain'); store.set('lastSync', Date.now()); } // ECGSave reports its own problems
    } else if (k === 'paste') { const p = $('#syncPaste', root); p.hidden = !p.hidden; if (!p.hidden) $('#syncIn', root).focus(); }
    else if (k === 'merge') await mergeText($('#syncIn', root).value);
  }
  function openFile(file) {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => { mergeText(String(r.result || '')); };
    r.onerror = () => badCode(null);
    r.readAsText(file);
  }

  // ---------------- home: ONE Today screen ----------------
  const HY = ORDER.filter(id => COND[id].examYield.level === 'High');
  function mastery(db) {
    const qs = (window.ECG_DATA.questions || []), now = Date.now();
    const done = HY.filter(id => QC.readiness(db, qs, id, now).score >= 0.6).length; return { done, n: HY.length, p: HY.length ? done / HY.length : 0 };
  }
  function ring(p) { const r = 34, c = 2 * Math.PI * r; return `<svg class="ring" viewBox="0 0 80 80" role="img" aria-label="${Math.round(p * 100)}%"><circle cx="40" cy="40" r="${r}" class="rbg"/><circle cx="40" cy="40" r="${r}" class="rfg" stroke-dasharray="${(p * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 40 40)"/><text x="40" y="46" text-anchor="middle">${Math.round(p * 100)}%</text></svg>`; }

  const PLAN_Q = 5, COMFORT = 30, DEF_PACE = 25;
  const dayStartOf = now => { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const RV = () => window.ECGReview, SR = () => window.SRS;
  const fmtDM = ms => { const d = new Date(ms); return d.getDate() + '.' + (d.getMonth() + 1); };

  // cards: the true counts from ECGReview (the same queue the Review screen serves), capped to a comfortable number of new cards
  function cardsPlan(now, reviewOnly) {
    if (!RV() || !SR() || !RV().counts) return null;
    const t = RV().todayCounts(now), st = RV().load(), o = SR().opts(st.settings); // ONE definition of "today": ECGReview.todayCounts (caps included)
    const due = t.due, newLeft = reviewOnly ? 0 : t.new, total = due + newLeft;
    return { key: 'cards', due, newLeft, total, mins: Math.max(1, t.minutes), done: total === 0, backlog: t.backlog, st, o };
  }
  // catch-up line: "116 cards waiting in all · at 25 a day you finish by 9.12"; the finish is always at least 2 days before the exam.
  // The count is the backlog of the same deck as today's plan (every due card, ignoring the review cap).
  function catchUp(cp, d, now) {
    if (!cp || d < 3) return null;
    const bl = cp.backlog, capSet = cp.st.settings && cp.st.settings.reviewsPerDay && cp.st.settings.reviewsPerDay < 200 ? cp.st.settings.reviewsPerDay : 0;
    if (bl <= COMFORT && !capSet) return null;
    let pace = capSet || DEF_PACE, days = Math.ceil(bl / pace); const room = Math.max(1, d - 2);
    if (days > room) { pace = Math.ceil(bl / room); days = room; }
    const fin = now + (days - 1) * 864e5;
    return { bl, pace, capSet, fin };
  }
  function quizPlan(now, db, reviewOnly) {
    const t0 = dayStartOf(now), n = (db.attempts || []).filter(a => a.t >= t0).length, w = weakest(db);
    let mist = 0; try { mist = Q().mistakesDue ? Q().mistakesDue() : 0; } catch (e) { mist = 0; }
    return { key: 'quiz', n, done: n >= PLAN_Q, weak: w, reviewOnly, mins: PLAN_Q, mist };
  }
  function weakest(db) {
    try {
      const w = QC.weakCategory(db.attempts || [], window.ECG_DATA.questions || []); if (!w) return null;
      const cat = (A.CATS || []).find(x => x[0] === w.cat); return { cat: w.cat, name: cat ? (he() ? cat[2] : cat[1]) : w.cat, pct: Math.round(w.acc * 100), n: w.n };
    } catch (e) { return null; }
  }
  // list order of the Learn tab: yield (High, Med, Low), then subject (the order of the subject strip), then data order
  const YR = { High: 0, Med: 1, Low: 2 };
  A.listOrder = () => { const ci = (A.CATS || []).map(c => c[0]); return ORDER.slice().sort((a, b) => YR[COND[a].examYield.level] - YR[COND[b].examYield.level] || ci.indexOf(COND[a].category) - ci.indexOf(COND[b].category) || ORDER.indexOf(a) - ORDER.indexOf(b)); };
  A.weakCat = () => { try { const w = weakest(Q()._db()); return w ? w.cat : null; } catch (e) { return null; } };
  // ONE picker for "the new condition": Today's "one new condition" and the Learn tab's "next condition" both call it.
  // The highest-yield condition she has not opened (and has not answered questions on) in her weakest subject; no data: the first in list order.
  // Today's choice is kept all day (and carried over until it was opened). peek: do not store it; and once today's was opened, give the one after it.
  A.nextNewCondition = (now, peek) => {
    now = now || Date.now(); const db = Q()._db(), seen = store.get('seen', {}) || {}, t0 = dayStartOf(now);
    const p = store.get('plan', null), keep = p && p.id && COND[p.id] && (!seen[p.id] || seen[p.id] >= t0);
    if (keep && !(peek && seen[p.id])) return p.id;
    const tried = new Set(); for (const q of window.ECG_DATA.questions || []) { if ((db.sr || {})[q.id]) for (const c of q.conditions || []) tried.add(c); }
    const w = weakest(db), id = QC.pickNewCondition({ order: A.listOrder(), cat: x => COND[x].category, level: x => COND[x].examYield.level, skip: x => COND[x].category === 'ref' || seen[x] || tried.has(x), weakCat: w && w.cat });
    if (id && !peek) store.set('plan', { day: new Date(now).toDateString(), id });
    return id;
  };
  function newPlan(now, db) {
    const seen = store.get('seen', {}) || {}, t0 = dayStartOf(now), id = A.nextNewCondition(now, false);
    if (!id) return null;
    return { key: 'new', id, done: !!seen[id] && seen[id] >= t0, mins: 10 };
  }
  const condName = id => { const c = COND[id], hb = window.ECG_DATA.index && window.ECG_DATA.index[id] && window.ECG_DATA.index[id].he; return he() ? (hb || c.names.en) : c.names.en; };
  const mockHist = () => { const h = store.get('mock', []); return Array.isArray(h) ? h.filter(x => x && typeof x === 'object') : []; };
  function firstUse(now, db) {
    let f = store.get('firstUse', 0);
    if (!f) { const ts = []; try { ts.push(...(db.attempts || []).slice(0, 1).map(a => a.t)); const l = RV() ? RV().load().log : []; if (l && l[0]) ts.push(l[0].t); } catch (e) { /* none */ } f = ts.filter(Boolean).length ? Math.min(...ts.filter(Boolean)) : now; store.set('firstUse', f); }
    return f;
  }
  function storageBlocked() {
    if (store.failed) return true;
    try { localStorage.setItem('ecg.__probe', '1'); localStorage.removeItem('ecg.__probe'); return false; } catch (e) { return true; }
  }
  let curPlan = [];
  function home(el) {
    const now = Date.now(), db = Q()._db(), d = A.daysToExam(), m = mastery(db), reviewOnly = QC.reviewOnly(d);
    const chip = `<span class="chip big dleft">${esc(QC.countdownText(d, he()))}</span>`;
    const banner = storageBlocked() ? `<div class="remind bad" role="alert" id="storeBanner"><b>${P2('Your progress is not being saved in this browser.', 'ההתקדמות לא נשמרת בדפדפן הזה.')}</b> ${P2('Do not close the tab. Copy the progress code below now, and check that private browsing is off and the device has free space.', 'אל תסגרי את הלשונית. העתיקי עכשיו את קוד ההתקדמות שלמטה, ובדקי שמצב גלישה פרטית כבוי ושיש מקום פנוי במכשיר.')}</div>` : '';
    const whatsnew = d > 0 && store.get('tourDone', false) && store.get('tourV', 1) < TOUR_V ? `<p class="remind whatsnew">✨ ${P2('New: one Today screen with a single start button, five tabs (Today / Learn / Cards / Practice / Exam) and a ⋯ menu for everything else.', 'חדש: מסך "היום" אחד עם כפתור התחלה, חמש לשוניות (היום / ללמוד / כרטיסים / תרגול / מבחן) ותפריט ⋯ לכל השאר.')} <button class="linkbtn" data-home="tour">${P2('Take the 1-minute tour', 'לסיור של דקה')}</button> · <button class="linkbtn" data-home="tourno">${P2('Not now', 'לא עכשיו')}</button></p>` : '';
    let main = '', plan = [];
    if (d === 0) {
      main = `<section class="hdone"><h2>${P2('Good luck! No studying today.', 'בהצלחה! היום לא לומדים.')}</h2><p>${P2('You are ready. Eat, breathe, walk in calm.', 'את מוכנה. לאכול, לנשום ולהגיע רגועה.')}</p></section>`;
    } else if (d < 0) {
      main = `<section class="hdone"><h2>${P2('The exam is over', 'המבחן עבר')}</h2><p>${P2('Your progress stays on this device. Pick a new date to keep studying, or save your progress first.', 'ההתקדמות נשמרת במכשיר הזה. קבעי תאריך חדש כדי להמשיך ללמוד, או שמרי קודם את ההתקדמות.')}</p>
        <div class="seg"><button class="btn on" data-home="newdate">${P2('Set a new date', 'קבעי תאריך חדש')}</button><button class="btn" data-sync="file">${P2('Save progress', 'שמרי התקדמות')}</button></div>
        <label class="hexam" id="newDateRow" hidden><b>${P2('Exam date', 'תאריך המבחן')}</b> <input type="date" id="hExam" data-examdate value="${esc(A.examDate())}"></label></section>`;
    } else {
      const cp = cardsPlan(now, reviewOnly), qp = quizPlan(now, db, reviewOnly), np = reviewOnly ? null : newPlan(now, db);
      if (cp) plan.push(cp); plan.push(qp); if (np) plan.push(np);
      const row = (it, i) => {
        let title, detail, attr;
        if (it.key === 'cards') {
          title = P2('Cards', 'כרטיסים'); attr = 'data-home="cards"';
          detail = it.done ? P2('Nothing left today', 'אין עוד להיום') : P2(`${it.due} to review${it.newLeft ? ' + ' + it.newLeft + ' new' : ''} · about ${it.mins} min`, `${it.due} לחזרה${it.newLeft ? ' + ' + it.newLeft + ' חדשים' : ''} · כ-${it.mins} דק׳`);
        } else if (it.key === 'quiz') {
          attr = 'data-home="today"';
          title = it.reviewOnly ? P2('Review questions', 'שאלות לחזרה') : P2('Questions on your weakest topic', 'שאלות בנושא החלש');
          detail = P2(`${PLAN_Q} questions · about ${it.mins} min`, `${PLAN_Q} שאלות · כ-${it.mins} דק׳`) + (it.mist ? P2(` · ${it.mist} from your mistakes are due`, ` · ${it.mist} מהטעויות שלך ממתינות לחזרה`) : '');
        } else {
          attr = `data-home="newcond" data-id="${esc(it.id)}"`; title = P2('One new condition', 'מצב חדש אחד');
          detail = `${esc(condName(it.id))} · ${P2('about ' + it.mins + ' min', 'כ-' + it.mins + ' דק׳')}`;
        }
        return `<li class="pi ${it.done ? 'done' : ''}"><span class="tick" aria-hidden="true">${it.done ? '✓' : (i + 1)}</span><button class="prow" ${attr}><b>${title}</b><small${it.key === 'cards' ? ` data-today-due="${it.due}" data-today-total="${it.total}"` : ''}>${it.key === 'new' ? detail : esc(detail)}</small></button>${it.done ? `<span class="vh">${P2('done today', 'הושלם היום')}</span>` : ''}</li>`;
      };
      const first = plan.find(x => !x.done), left = plan.filter(x => !x.done).reduce((s, x) => s + x.mins, 0);
      const heroT = first ? (first.key === 'cards' ? P2('Start: cards', 'התחילי: כרטיסים') : first.key === 'quiz' ? P2('Start: questions', 'התחילי: שאלות') : P2('Start: a new condition', 'התחילי: מצב חדש')) : P2('Today\'s plan is done', 'התוכנית של היום הושלמה');
      const heroS = first ? P2(`Today's plan, about ${left} min left`, `התוכנית של היום, נשארו כ-${left} דקות`) : P2('Nice work. One more round of cards?', 'כל הכבוד. עוד סבב כרטיסים?');
      const w = qp.weak;
      const weak = w ? (w.pct < 85 ? P2(`Weakest: ${w.name}, ${w.pct}% correct.`, `החלש ביותר: ${w.name}, ${w.pct}% נכון.`) : P2('No weak topic right now: every topic is above 85%.', 'אין כרגע נושא חלש: כל הנושאים מעל 85%.')) : P2('Your weakest topic shows up here after a few answers.', 'הנושא החלש שלך יופיע כאן אחרי כמה תשובות.');
      const cu = catchUp(cp, d, now);
      const cuHtml = cu ? `<div class="catchup"><span data-today-backlog="${cu.bl}">${P2(`${cu.bl} cards waiting in all · at ${cu.pace} a day you finish by ${fmtDM(cu.fin)}`, `${cu.bl} כרטיסים לחזרה בסך הכול · בקצב של ${cu.pace} ביום תסיימי עד ${fmtDM(cu.fin)}`)}</span><span class="stepper" role="group" aria-label="${P2('Daily cap', 'מכסה יומית')}"><button class="btn" data-home="cap-" aria-label="${P2('Fewer per day', 'פחות ביום')}">−</button><b dir="ltr">${cu.pace}</b><button class="btn" data-home="cap+" aria-label="${P2('More per day', 'יותר ביום')}">+</button></span></div>` : '';
      main = `<button class="hero" data-home="plan"><span class="hico" aria-hidden="true">▶</span><span><b>${heroT}</b><small>${heroS}</small></span></button>
        <ol class="plan" aria-label="${P2("Today's plan", 'התוכנית של היום')}">${plan.map(row).join('')}</ol>
        <p class="weak">${weak}</p>${cuHtml}`;
    }
    curPlan = plan;
    // the mock card: from day 7 of use, or when fewer than 7 days are left; with the last score
    const days = Math.floor((now - firstUse(now, db)) / 864e5) + 1, hist = mockHist(), lastM = hist.length ? hist[hist.length - 1] : null;
    const cards = window.ECGUI.homeCards || [], showMock = d > 0 && (days >= 7 || d < 7);
    const extra = d <= 0 ? '' : cards.filter(c => c.id !== 'l1-today' && (c.id !== 'l4-mock' || showMock)).map(c => { try { return `<div class="hside" data-card="${esc(c.id)}">${c.render()}${c.id === 'l4-mock' && lastM ? `<p class="note">${P2('Last score', 'הציון האחרון')}: <span dir="ltr">${+lastM.score || 0}/${+lastM.n || 0}</span></p>` : ''}</div>`; } catch (e) { return ''; } }).join('');
    el.innerHTML = `<div class="home">
      <h1>${P2('Today', 'היום')} ${chip}</h1>
      ${banner}${main}
      ${d > 0 ? `<section class="hside hprogw"><section class="hprog">${ring(m.p)}<div><b>${P2('High-yield conditions mastered', 'מצבים בתשואה גבוהה שנשלטו')}</b><p class="note" data-ring-conditions>${P2(`${m.done} of ${m.n} conditions (not cards) are ready.`, `${m.done} מתוך ${m.n} מצבים (לא כרטיסים) מוכנים.`)}</p></div></section></section>` : ''}
      ${whatsnew}
      ${extra ? `<div class="hcards hextra">${extra}</div>` : ''}
      ${d >= 0 ? `<section class="hexam"><label for="hExam"><b>${P2('Exam date', 'תאריך המבחן')}</b></label><input type="date" id="hExam" data-examdate value="${esc(A.examDate())}"></section>` : ''}
      ${syncHtml()}
      <p class="note"><button class="linkbtn" data-home="tour">${P2('Show the 1-minute tour again', 'להציג שוב את הסיור הקצר')}</button> · <button class="linkbtn" data-hgo="help">${P2('Help and controls', 'עזרה ומקשים')}</button></p></div>`;
    applyTs(store.get('ts', 0));
  }
  function startPlan() {
    const first = curPlan.find(x => !x.done);
    if (!first) { location.hash = 'review-all'; return; }
    if (first.key === 'cards') location.hash = 'review-all'; else if (first.key === 'quiz') Q().start('today', { n: PLAN_Q }); else location.hash = 'atlas-' + first.id;
  }
  function setCap(delta) {
    const R = RV(); if (!R) return; const st = R.load(), cur = st.settings && st.settings.reviewsPerDay && st.settings.reviewsPerDay < 200 ? st.settings.reviewsPerDay : DEF_PACE;
    st.settings = Object.assign({}, st.settings, { reviewsPerDay: Math.max(10, Math.min(200, cur + delta)) }); R.save(st); home($('#pageView'));
  }

  // ---------------- main navigation labels, the ⋯ menu and the Extras page ----------------
  const SLOTS = [['today', 'home', '⌂', 'Today', 'היום'], ['learn', 'learn', '♥', 'Learn', 'ללמוד'], ['cards', 'decks', '▤', 'Cards', 'כרטיסים'], ['practice', 'quiz', '✎', 'Practice', 'תרגול'], ['exam', 'mock', '⏱', 'Exam', 'מבחן']];
  function navRefresh() {
    const top = $('#mainTabs'), bot = $('#bnav'); if (!top || !bot) return;
    top.innerHTML = SLOTS.map(s => `<button class="btn" data-hgo="${s[1]}" data-slot="${s[0]}">${P2(s[3], s[4])}</button>`).join('');
    bot.innerHTML = SLOTS.map(s => `<button data-hgo="${s[1]}" data-slot="${s[0]}"><span aria-hidden="true">${s[2]}</span>${P2(s[3], s[4])}</button>`).join('');
    const slot = document.body.dataset.slot;
    document.querySelectorAll('#mainTabs [data-slot], #bnav [data-slot]').forEach(x => { const on = x.dataset.slot === slot; x.classList.toggle('on', on); x.setAttribute('aria-current', on ? 'page' : 'false'); });
    const mb = $('#bMore'); if (mb) mb.setAttribute('aria-label', P2('Menu', 'תפריט'));
    if (menuEl) closeMenu();
  }
  let menuEl = null;
  function closeMenu(focus) { if (menuEl) { menuEl.remove(); menuEl = null; } const b = $('#bMore'); if (b) { b.setAttribute('aria-expanded', 'false'); if (focus) b.focus(); } }
  function openMenu() {
    closeMenu(); const L = (h, en, hb) => `<a class="mitem" href="#${h}">${P2(en, hb)}</a>`;
    const ts = store.get('ts', 0), adv = document.body.classList.contains('adv');
    menuEl = document.createElement('div'); menuEl.id = 'moreMenu'; menuEl.className = 'moremenu'; menuEl.setAttribute('role', 'dialog'); menuEl.setAttribute('aria-label', P2('Menu', 'תפריט')); menuEl.setAttribute('data-noi18n', '');
    menuEl.innerHTML = `${L('ref', 'Reference (tables and numbers)', 'עזר (טבלאות ומספרים)')}${L('terms', 'Hebrew terms deck', 'מונחים בעברית')}${L('anki', 'Anki export', 'ייצוא ל-Anki')}${L('extras', 'Extras', 'תוספות')}${L('help', 'Help', 'עזרה')}
      <button class="mitem" data-home="tour">${P2('Tour', 'סיור')}</button><button class="mitem" data-home="sync">${P2('Progress code / sync', 'קוד התקדמות / סנכרון')}</button>
      <div class="mrow"><b>${P2('Language', 'שפה')}</b><span class="seg" role="group" aria-label="${P2('Language', 'שפה')}"><button class="btn ${he() ? 'on' : ''}" data-lang="he" lang="he">עברית</button><button class="btn ${he() ? '' : 'on'}" data-lang="en">English</button></span></div>
      <div class="mrow"><b>${P2('Text size', 'גודל טקסט')}</b><span class="seg" role="group" aria-label="${P2('Text size', 'גודל טקסט')}">${['A', 'A+', 'A++'].map((l, i) => `<button class="btn ${i === ts ? 'on' : ''}" data-ts="${i}" aria-pressed="${i === ts}" style="font-size:${14 + i * 3}px">${l}</button>`).join('')}</span></div>
      <div class="mrow"><button class="btn" id="bTheme">◐ ${P2('Light / dark', 'בהיר / כהה')}</button><button class="btn" id="bAdv" aria-pressed="${adv}">⚙ ${P2('Advanced tools', 'כלים מתקדמים')}</button></div>`;
    document.body.appendChild(menuEl); const b = $('#bMore'); if (b) b.setAttribute('aria-expanded', 'true');
    const f = menuEl.querySelector('.mitem'); if (f) f.focus();
  }
  document.addEventListener('click', e => {
    if (!menuEl) return; const t = e.target;
    if (t.closest('#bMore')) return;
    if (t.closest('#moreMenu')) { if (t.closest('a.mitem, [data-home=tour], [data-home=sync]')) setTimeout(() => closeMenu(), 0); return; }
    closeMenu();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menuEl) closeMenu(true); });
  window.addEventListener('hashchange', () => closeMenu());
  const LABTOOLS = [['heart', 'Slow heart', 'לב בהילוך איטי'], ['vector', 'Vectors and VCG', 'וקטורים ו-VCG'], ['ap', 'Action potential', 'פוטנציאל פעולה'], ['artifact', 'Artifact lab', 'מעבדת ארטיפקטים'], ['draw', 'Draw-it', 'לצייר בעצמך'], ['teach', 'Teach-back', 'להסביר בחזרה'], ['ready', 'Readiness', 'מוכנות'], ['anki', 'Anki CSV (lab)', 'ייצוא Anki (מעבדה)']];
  function extras(el) {
    const a = (h, en, hb) => `<a class="btn" href="#${h}">${P2(en, hb)}</a>`;
    el.innerHTML = `<div class="helpp"><h1>${P2('Extras', 'תוספות')}</h1><p class="note">${P2('More tools, mostly for after the exam. Nothing was removed: every link here still works.', 'כלים נוספים, בעיקר לאחרי המבחן. שום דבר לא נמחק: כל הקישורים כאן עובדים.')}</p>
      <h2 class="sec">${P2('Study', 'לימוד')}</h2><div class="seg">${a('trees', 'Decision trees', 'עצי החלטה')}${a('sandbox', 'Break the Heart', 'לשבור את הלב')}${a('ref', 'Reference', 'עזר')}${a('terms', 'Hebrew terms', 'מונחים בעברית')}</div>
      <h2 class="sec">${P2('Lab tools', 'כלי מעבדה')}</h2><div class="seg">${a('lab-serial', 'Serial ECGs', 'אק"גים עוקבים')}${LABTOOLS.map(t => a('lab-' + t[0], t[1], t[2])).join('')}</div>
      <h2 class="sec">${P2('Cards: details', 'כרטיסים: פרטים')}</h2><div class="seg">${a('decks', 'Decks', 'חבילות')}${a('stats', 'Statistics', 'סטטיסטיקה')}${a('browse', 'Browse cards', 'עיון בכרטיסים')}${a('drill', 'Drill', 'תרגול הבחנות')}${a('anki', 'Anki export', 'ייצוא ל-Anki')}</div></div>`;
  }

  // ---------------- help + cheat sheet ----------------
  const CHEAT = [
    ['▶ Today', 'היום', 'Home screen. One start button for the day\'s plan: cards, a few questions on your weakest topic, one new condition. Each step gets a tick.', 'במסך הבית. כפתור אחד מתחיל את התוכנית של היום: כרטיסים, כמה שאלות בנושא החלש ומצב חדש אחד. כל שלב מקבל וי.'],
    ['⋯ Menu', 'תפריט ⋯', 'Reference, Hebrew terms, Anki export, Extras, tour, language, text size, theme and the progress code.', 'עזר, מונחים בעברית, ייצוא ל-Anki, תוספות, סיור, שפה, גודל טקסט, מצב כהה וקוד ההתקדמות.'],
    ['Atlas', 'אטלס', 'Learn tab. Pick a category, then a condition. Look at the tracing, go through the checklist (Normal / Abnormal), the answer is revealed.', 'בוחרים קטגוריה ואז מצב. מסתכלים על האק"ג, עוברים על הצ׳ק-ליסט (תקין / לא תקין) והתשובה נחשפת.'],
    ['↻ New example', 'דוגמה חדשה', 'The same condition in a new synthetic patient.', 'אותו מצב אצל מטופל סינתטי חדש.'],
    ['📏 Calipers', 'מחוגה', 'Tap, then drag a finger or the Pencil across an interval: ms and rate appear under the paper.', 'לוחצים ואז גוררים אצבע או עט לאורך מרווח: המילישניות והדופק מופיעים מתחת לנייר.'],
    ['Pinch / ＋ −', 'צביטה / ＋ −', 'Zoom the ECG paper; swipe inside it to move. On a phone pick a lead group (I II III, V1–V3…).', 'הגדלה של נייר האק"ג; החלקה בתוכו כדי לזוז. בטלפון בוחרים קבוצת חיבורים (I II III,‏ V1–V3…).'],
    ['Spotlight', 'הדגשה', 'Red frame = affected leads, blue = reciprocal, amber = the leads for this checklist step.', 'מסגרת אדומה = חיבורים מעורבים, כחולה = הדדיים, כתומה = החיבורים לשלב הנוכחי בצ׳ק-ליסט.'],
    ['Hint', 'רמז', 'In the quiz each hint lights up the leads to look at (3 per question). Unaided answers count more.', 'בבוחן כל רמז מדגיש את החיבורים שצריך להסתכל עליהם (3 לשאלה). תשובה בלי רמזים שווה יותר.'],
    ['Confidence', 'ביטחון', 'Sure / Think so / Guess before submitting: it trains calibration.', 'בטוחה / חושבת / ניחוש לפני השליחה: זה מאמן כיול.'],
    ['Aa', 'Aa', 'Text size 100% / 125% / 150%.', 'גודל טקסט 100% / 125% / 150%.'],
    ['⚙ Advanced tools (menu)', 'כלים מתקדמים (בתפריט ⋯)', 'Shows Lead Zoom, Comparator, Diff table, Lab, sandbox and extra toolbar buttons.', 'מציג זום חיבור, משווה, טבלת הבדלים, מעבדה, ארגז חול וכפתורים נוספים.'],
    ['Progress', 'התקדמות', 'Saved automatically on this device. Move it with Copy / Paste progress code at the bottom of Today.', 'נשמרת אוטומטית במכשיר. מעבירים אותה עם העתקה / הדבקה של קוד התקדמות בתחתית מסך היום.'],
    ['Keyboard (optional)', 'מקלדת (לא חובה)', '1–4 answer · S/T/G confidence · Enter next · H hint · Space reveal · N new · C calipers · ←/→ condition.', '1–4 תשובה · S/T/G ביטחון · Enter הבא · H רמז · רווח חשיפה · N חדש · C מחוגה · ←/→ מצב.']];
  function help(el) {
    el.innerHTML = `<div class="helpp"><h1>${P2('Help and controls', 'עזרה ומקשים')}</h1>
      <div class="seg"><button class="btn on" data-home="tour">▶ ${P2('Replay the tour', 'להפעיל שוב את הסיור')}</button><button class="btn" data-hgo="home">⌂ ${P2('Home', 'בית')}</button></div>
      <table class="meas cheat" data-noi18n><tbody>${CHEAT.map(r => `<tr><th scope="row">${esc(he() ? r[1] : r[0])}</th><td class="wrapcell">${esc(he() ? r[3] : r[2])}</td></tr>`).join('')}</tbody></table>
      <p class="note">${P2('Everything works by touch; the keyboard is optional. Medical terms (PR, QRS, STEMI, lead names) stay in English, like on the exam.', 'הכול עובד במגע; המקלדת לא חובה. מונחים רפואיים (PR,‏ QRS,‏ STEMI ושמות החיבורים) נשארים באנגלית, כמו במבחן.')}</p></div>`;
  }
  Object.assign(A.views, { home: { render: el => home(el), click: () => false }, help: { render: el => help(el), click: () => false }, extras: { render: el => extras(el), click: () => false } });
  window.ECGUI.navRefresh = navRefresh;

  // ---------------- tour ----------------
  // [route, selectors (first visible one is highlighted; none visible → the card sits mid-screen), English, Hebrew]
  const TOUR_V = 3; // raise when the tour changes: people who saw an older one get a small "what's new" banner on Home
  const TOUR = [
    ['home', '.hero', 'Start here every day: one button starts today\'s plan, cards, a few questions and one new condition (about 20-25 minutes). Each step gets a tick when it is done. The counter at the top shows the days left to the exam.', 'מתחילים כאן כל יום: כפתור אחד מתחיל את התוכנית של היום, כרטיסים, כמה שאלות ומצב חדש אחד (בערך 20-25 דקות). כל שלב מקבל וי כשהוא הושלם. המונה למעלה מראה כמה ימים נשארו למבחן.'],
    ['home', '#bnav, #mainTabs', 'Five tabs: Today, Learn (the Atlas), Cards (review), Practice (questions) and Exam (the mock exam).', 'חמש לשוניות: היום, ללמוד (האטלס), כרטיסים (חזרה), תרגול (שאלות) ומבחן (מבחן דמה).'],
    ['home', '#bMore', 'The ⋯ menu holds the rest: Reference, Hebrew terms, Help and tour, Anki export, language, text size, dark mode, the progress code and Extras (more tools, optional).', 'בתפריט ⋯ יש את כל השאר: עזר, מונחים בעברית, עזרה וסיור, ייצוא ל-Anki, שפה, גודל טקסט, מצב כהה, קוד התקדמות ותוספות (כלים נוספים, לא חובה).'],
    ['review', '#rvCard, .rv', 'Review cards, like Anki: think of the answer, tap Show answer, then grade yourself. Again = soon, Hard = a bit later, Good = in a few days, Easy = much later. Each button shows when the card comes back.', 'כרטיסיות חזרה, כמו באנקי: חושבים על התשובה, לוחצים "הצג תשובה" ומדרגים: שוב = עוד מעט, קשה = קצת אחר כך, טוב = בעוד כמה ימים, קל = הרבה יותר מאוחר. על כל כפתור כתוב מתי הכרטיס יחזור.'],
    ['atlas-normal', '#paperwrap', 'This is the ECG tracing. Swipe inside it to move, pinch or use ＋/− to zoom. Tap any wave to have it explained, with its value on this tracing.', 'זה האק"ג. מחליקים בתוכו כדי לזוז, צובטים או לוחצים ＋/− כדי להגדיל. נגיעה בכל גל מסבירה אותו, עם הערך שלו באק"ג הזה.'],
    ['atlas-normal', '#bCal', 'To measure, tap Calipers and drag a finger (or the Pencil) across an interval. The ms and the rate appear under the paper.', 'כדי למדוד, לוחצים על מחוגה וגוררים אצבע (או עט) לאורך מרווח. המילישניות והדופק מופיעים מתחת לנייר.'],
    ['atlas-normal', '[data-tourstop="explain"], a[href^="#story-"], #panel', 'Every condition is explained three ways: 30 seconds, the exam answer, and a deep dive, plus the common trap. "Watch it happen" shows it step by step.', 'כל מצב מוסבר בשלוש רמות: 30 שניות, תשובת מבחן, ולעומק, ועוד המלכודת הנפוצה. "לראות את זה קורה" מראה אותו שלב אחרי שלב.'],
    ['atlas-normal', '#panel', 'The checklist: for each step say Normal or Abnormal and the answer appears. In the quiz, after a wrong answer, "Why not?" shows the difference on the same tracing.', 'הצ׳ק-ליסט: בכל שלב אומרים תקין או לא תקין והתשובה מופיעה. בבוחן, אחרי תשובה שגויה, "למה לא?" מראה את ההבדל על אותו אק"ג.'],
    ['home', '.sync', 'Progress is saved on this device. To continue on the iPad or phone, copy the progress code (menu, Progress code) and paste it there: both devices\' reviews are kept.', 'ההתקדמות נשמרת במכשיר הזה. כדי להמשיך באייפד או בטלפון, מעתיקים את קוד ההתקדמות (תפריט ⋯, קוד התקדמות) ומדביקים שם: החזרות משני המכשירים נשמרות.']];
  let tourI = -1;
  const visible = el => !!el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';
  const tourTarget = sel => sel.split(',').map(s => document.querySelector(s.trim())).find(visible) || null;
  function tourShow() {
    document.querySelectorAll('.tourhl').forEach(x => x.classList.remove('tourhl'));
    let ov = $('#tour'); if (tourI < 0 || tourI >= TOUR.length) { if (ov) ov.remove(); tourI = -1; store.set('tourDone', true); store.set('tourV', TOUR_V); return; }
    const [route, sel, en, hb] = TOUR[tourI];
    if (location.hash.slice(1) !== route) location.hash = route;
    setTimeout(() => {
      const t = tourTarget(sel); if (t) { t.classList.add('tourhl'); t.scrollIntoView({ block: 'nearest', behavior: 'auto' }); }
      const lower = !!t && (() => { const r = t.getBoundingClientRect(); return r.top + r.height / 2 > innerHeight / 2; })(); // a target in the lower half: the card goes to the top
      if (!ov) { ov = document.createElement('div'); ov.id = 'tour'; ov.className = 'tour'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'false'); document.body.appendChild(ov); }
      ov.classList.toggle('mid', !t); // nothing to point at on this screen: show the card in the middle instead of skipping the step
      ov.classList.toggle('top', lower); Object.assign(ov.style, !t ? { top: '50%', bottom: 'auto', transform: 'translateY(-50%)' } : lower ? { top: 'max(12px, env(safe-area-inset-top, 0px))', bottom: 'auto', transform: '' } : { top: '', bottom: '', transform: '' }); // inline so it doesn't depend on the stylesheet
      ov.setAttribute('aria-label', P2('Tour', 'סיור'));
      ov.innerHTML = `<p class="tstep"><span dir="ltr">${tourI + 1} / ${TOUR.length}</span></p><p>${esc(P2(en, hb))}</p><div class="seg"><button class="btn on" data-tour="next">${tourI === TOUR.length - 1 ? P2('Done', 'סיום') : P2('Next', 'הבא')}</button>${tourI ? `<button class="btn" data-tour="back">${P2('Back', 'הקודם')}</button>` : ''}<button class="btn" data-tour="skip">${P2('Skip tour', 'דילוג על הסיור')}</button></div>`;
      const b = ov.querySelector('[data-tour=next]'); if (b) b.focus({ preventScroll: true });
    }, 120);
  }
  function tour(i) { tourI = i; tourShow(); }

  // ---------------- global controls ----------------
  document.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const ds = t.dataset;
    if (ds.lang) { A.setLang(ds.lang); applyTs(store.get('ts', 0)); }
    else if (t.id === 'bTs' || 'ts' in ds) { applyTs(t.id === 'bTs' ? (store.get('ts', 0) + 1) % 3 : +ds.ts); A.drawAll(); window.dispatchEvent(new Event('resize')); }
    else if (t.id === 'bAdv') { applyAdv(!document.body.classList.contains('adv')); A.drawAll(); notice(document.body.classList.contains('adv') ? P2('Advanced tools are on: Lead Zoom (tap a lead), Comparator, Diff table, Lab, sandbox.', 'כלים מתקדמים פעילים: זום חיבור (הקשה על חיבור), משווה, טבלת הבדלים, מעבדה, ארגז חול.') : P2('Advanced tools hidden.', 'הכלים המתקדמים הוסתרו.')); }
    else if (t.id === 'bHelp') location.hash = 'help';
    else if (t.id === 'bMore') { if (menuEl) closeMenu(); else openMenu(); }
    else if (ds.hgo) location.hash = ds.hgo === 'atlas' ? 'atlas-' + A.S.id : ds.hgo;
    else if (ds.tour) { if (ds.tour === 'next') tour(tourI + 1); else if (ds.tour === 'back') tour(tourI - 1); else tour(-1); }
    else if (ds.sync) syncClick(ds.sync, t.closest('main') || document);
    else if (ds.home) {
      const k = ds.home;
      if (k === 'plan') startPlan(); else if (k === 'cards') location.hash = 'review-all'; else if (k === 'newcond') location.hash = 'atlas-' + ds.id;
      else if (k === 'cap+') setCap(5); else if (k === 'cap-') setCap(-5);
      else if (k === 'newdate') { const r = $('#newDateRow'); if (r) { r.hidden = false; const i = r.querySelector('input'); if (i) i.focus(); } }
      else if (k === 'sync') { const go = () => { const sy = $('.sync'); if (sy) sy.scrollIntoView({ block: 'center' }); }; if (location.hash.slice(1) === 'home' || !location.hash) go(); else { location.hash = 'home'; setTimeout(go, 200); } }
      else if (k === 'today') Q().start('today', { n: PLAN_Q }); else if (k === 'exam') Q().start('exam');
      else if (k === 'practice') location.hash = 'quiz'; else if (k === 'learn') location.hash = 'atlas-' + A.S.id; else if (k === 'tour') tour(0); else if (k === 'tourno') { store.set('tourV', TOUR_V); home($('#pageView')); }
    } else return;
    e.stopPropagation();
  }, true);
  document.addEventListener('change', e => {
    if (e.target.matches && e.target.matches('[data-examdate]') && e.target.value) { A.setExamDate(e.target.value); home($('#pageView')); }
    if (e.target.id === 'syncFile' && e.target.files && e.target.files[0]) { openFile(e.target.files[0]); e.target.value = ''; }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && tourI >= 0) tour(-1); });
  if (!store.get('tourDone', false)) setTimeout(() => { if (!/^#(quiz|lab|atlas)/.test(location.hash) || location.hash === '' ) tour(0); }, 400);
  // pinch-zoom on every other ECG paper (quiz, pages): scales the canvases inside their own scroll box
  let pz = null;
  const dist2 = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  document.addEventListener('touchstart', e => { const w = e.target.closest && e.target.closest('.paperwrap'); if (!w || w.id === 'paperwrap' || e.touches.length !== 2) return; e.preventDefault();
    const cs = [...w.querySelectorAll('canvas')]; cs.forEach(c => { if (!c.dataset.bw || c.dataset.src !== c.width + 'x' + c.height) { c.dataset.bw = parseFloat(c.style.width) || c.clientWidth; c.dataset.bh = parseFloat(c.style.height) || c.clientHeight; c.dataset.src = c.width + 'x' + c.height; c.dataset.z = 1; } });
    pz = { w, cs, d: dist2(e), z: +(cs[0] && cs[0].dataset.z) || 1 }; }, { passive: false });
  document.addEventListener('touchmove', e => { if (!pz || e.touches.length < 2) return; e.preventDefault(); const z = Math.max(1, Math.min(4, pz.z * dist2(e) / pz.d));
    pz.cs.forEach(c => { c.style.width = (c.dataset.bw * z) + 'px'; c.style.height = (c.dataset.bh * z) + 'px'; c.dataset.z = z; }); }, { passive: false });
  document.addEventListener('touchend', e => { if (e.touches.length < 2) pz = null; });
  document.addEventListener('gesturestart', e => { if (e.target.closest && e.target.closest('.paperwrap')) e.preventDefault(); });
  A.syncHtml = syncHtml; A.mergeProgressText = mergeText; navRefresh();
})();
