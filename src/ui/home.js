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
  const PREF = /^ecg\.(quiz|uiLang|lang|theme|ts|adv|tourDone|tourV|lastSync)$/;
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
    return `<section class="sync"><h2 class="sec">${P2('Move progress between devices', 'העברת התקדמות בין מכשירים')}</h2>
      <p class="note">${P2('Progress is saved automatically on this device. To continue on the iPad or phone: copy the code here, send it to yourself (WhatsApp, mail) and paste it there. Last synced: ', 'ההתקדמות נשמרת אוטומטית במכשיר הזה. כדי להמשיך באייפד או בטלפון: מעתיקים את הקוד כאן, שולחים לעצמך (וואטסאפ, מייל) ומדביקים שם. סונכרן לאחרונה: ')}<b>${synced()}</b></p>
      <div class="seg"><button class="btn on" data-sync="copy">⧉ ${P2('Copy progress code', 'העתקת קוד התקדמות')}</button><button class="btn" data-sync="paste">⇩ ${P2('Paste progress code', 'הדבקת קוד התקדמות')}</button><button class="btn" data-sync="file">💾 ${P2('Save as file', 'שמירה כקובץ')}</button><label class="btn" for="syncFile">📂 ${P2('Open progress file', 'פתיחת קובץ התקדמות')}</label><input type="file" id="syncFile" accept=".txt,.json,text/plain,application/json" hidden></div>
      <textarea id="syncOut" class="code" rows="3" readonly hidden aria-label="${P2('Progress code', 'קוד התקדמות')}" data-noi18n></textarea>
      <div id="syncPaste" hidden><textarea id="syncIn" class="code" rows="3" aria-label="${P2('Paste the progress code here', 'הדביקו כאן את קוד ההתקדמות')}" placeholder="ECG2.…" data-noi18n></textarea><button class="btn on" data-sync="merge">${P2('Merge', 'מיזוג')}</button></div></section>`;
  }
  const LONG = 20000; // characters: above this, chat apps may cut the code; suggest the file
  const badCode = e => notice(e && e.message === 'unsupported'
    ? P2('This browser cannot open compressed progress codes. Update it, or open the progress file on a newer browser.', 'הדפדפן הזה לא יכול לפתוח קוד התקדמות דחוס. עדכני אותו, או פתחי את קובץ ההתקדמות בדפדפן חדש יותר.')
    : P2('That does not look like a progress code. Copy the whole code (it starts with ECG2. or ECG1.) and try again.', 'זה לא נראה כמו קוד התקדמות. העתיקו את כל הקוד (מתחיל ב-ECG2. או ECG1.) ונסו שוב.'), { kind: 'bad' });
  // merge a decoded code {quiz, extra} into this device; the quiz db is re-read from storage first (another tab may be newer)
  function mergeCode(x) {
    const db = QC.merge(Q()._db(), x.quiz); Q()._setDb(db); mergeExtra(x.extra); mergeExamDate(x); store.set('lastSync', Date.now());
    notice(P2(`Merged. ${db.attempts.length} answers in total on this device.`, `מוזג. בסך הכול ${db.attempts.length} תשובות במכשיר הזה.`), { kind: 'ok' }); A.countdown(); A.route();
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
      notice(esc((ok ? P2('Copied. Paste it on the other device (Home → Paste progress code).', 'הועתק. הדביקו אותו במכשיר השני (בית ← הדבקת קוד התקדמות).') : P2('The code is selected below: copy it by hand (long-press → Copy).', 'הקוד מסומן למטה: העתיקו אותו ידנית (לחיצה ארוכה ← העתק).')) + long), { kind: 'ok', ms: long ? 15000 : 7000 });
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

  // ---------------- home ----------------
  const HY = ORDER.filter(id => COND[id].examYield.level === 'High');
  function mastery(db) {
    const qs = (window.ECG_DATA.questions || []), now = Date.now();
    const done = HY.filter(id => QC.readiness(db, qs, id, now).score >= 0.6).length; return { done, n: HY.length, p: HY.length ? done / HY.length : 0 };
  }
  function ring(p) { const r = 34, c = 2 * Math.PI * r; return `<svg class="ring" viewBox="0 0 80 80" role="img" aria-label="${Math.round(p * 100)}%"><circle cx="40" cy="40" r="${r}" class="rbg"/><circle cx="40" cy="40" r="${r}" class="rfg" stroke-dasharray="${(p * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 40 40)"/><text x="40" y="46" text-anchor="middle">${Math.round(p * 100)}%</text></svg>`; }
  function home(el) {
    const db = Q()._db(), d = A.daysToExam(), m = mastery(db);
    const due = QC.dueNow(window.ECG_DATA.questions, db, {}), last2 = QC.reviewOnly(d); // same boundary as the quiz and the review deck (C12)
    const last = store.get('lastSync', 0), stale = db.attempts.length && (!last || Date.now() - last > 2 * 864e5);
    el.innerHTML = `<div class="home">
      <h1>${P2('Start here', 'מתחילים כאן')} <span class="chip big dleft">${esc(QC.countdownText(d, he()))}</span></h1>
      <button class="hero" data-home="today"><span class="hico" aria-hidden="true">▶</span><span><b>${P2("Today's session (15 min)", 'הסשן של היום (15 דק׳)')}</b><small>${last2 ? P2(`${due} reviews due · last days before the exam: review only, no new conditions`, `${due} חזרות ממתינות · הימים האחרונים לפני המבחן: רק חזרה, בלי מצבים חדשים`) : P2(`${due} reviews due · your weakest topic · new High-yield cases`, `${due} חזרות ממתינות · הנושא החלש שלך · מקרים חדשים בתשואה גבוהה`)}</small></span></button>
      <div class="hcards">
        <button class="hcard" data-home="learn"><span class="hico" aria-hidden="true">♥</span><b>${P2('Learn', 'ללמוד')}</b><small>${P2('Atlas: pick a condition, look, go through the checklist, reveal.', 'אטלס: בוחרים מצב, מסתכלים, עוברים על הצ׳ק-ליסט וחושפים.')}</small></button>
        <button class="hcard" data-home="practice"><span class="hico" aria-hidden="true">✎</span><b>${P2('Practice', 'לתרגל')}</b><small>${P2('Quiz with hints and full explanations.', 'שאלות עם רמזים והסברים מלאים.')}</small></button>
        <button class="hcard" data-home="exam"><span class="hico" aria-hidden="true">⏱</span><b>${P2('Exam simulation', 'סימולציית מבחן')}</b><small>${P2('12 questions, 18 minutes, no hints.', '12 שאלות, 18 דקות, בלי רמזים.')}</small></button>
      </div>
      <div class="hside">
        <section class="hprog">${ring(m.p)}<div><b>${P2('High-yield mastered', 'נושאים בתשואה גבוהה שנשלטו')}</b><p class="note">${P2(`${m.done} of ${m.n} conditions ready (memory × accuracy × calibration ≥ 60%). ${db.attempts.length} answers so far.`, `${m.done} מתוך ${m.n} מצבים מוכנים (זיכרון × דיוק × כיול ≥ 60%). ${db.attempts.length} תשובות עד עכשיו.`)}</p></div></section>
        <section class="hexam"><label for="hExam"><b>${P2('Exam date', 'תאריך המבחן')}</b></label><input type="date" id="hExam" value="${esc(A.examDate())}"><span class="chip big">${esc(QC.countdownText(d, he()))}</span></section>
        <section class="hts"><b>${P2('Text size', 'גודל טקסט')}</b><div class="seg" role="group" aria-label="${P2('Text size', 'גודל טקסט')}">${['A', 'A+', 'A++'].map((l, i) => `<button class="btn" data-ts="${i}" style="font-size:${14 + i * 3}px">${l}</button>`).join('')}</div></section>
      </div>
      ${store.get('tourDone', false) && store.get('tourV', 1) < TOUR_V ? `<p class="remind whatsnew">✨ ${P2('New: review cards like Anki, explanations, mock exam.', 'חדש: כרטיסיות חזרה כמו באנקי, הסברים, מבחן לדוגמה.')} <button class="linkbtn" data-home="tour">${P2('Take the 1-minute tour', 'לסיור של דקה')}</button> · <button class="linkbtn" data-home="tourno">${P2('Not now', 'לא עכשיו')}</button></p>` : ''}
      ${stale ? `<p class="remind">☁ ${P2('Last synced: ', 'סונכרן לאחרונה: ')}${synced()}. ${P2('Studying on another device too? Copy your progress code below.', 'לומדת גם במכשיר אחר? העתיקי את קוד ההתקדמות למטה.')}</p>` : ''}
      ${(window.ECGUI.homeCards || []).length ? `<div class="hcards hextra">${window.ECGUI.homeCards.map(c => { try { return `<div class="hside" data-card="${esc(c.id)}">${c.render()}</div>`; } catch (e) { return ''; } }).join('')}</div>` : ''}
      ${syncHtml()}
      <p class="note"><button class="linkbtn" data-home="tour">${P2('Show the 1-minute tour again', 'להציג שוב את הסיור הקצר')}</button> · <button class="linkbtn" data-hgo="help">${P2('Help and controls', 'עזרה ומקשים')}</button></p></div>`;
    applyTs(store.get('ts', 0));
  }

  // ---------------- help + cheat sheet ----------------
  const CHEAT = [
    ['▶ Today\'s session', 'הסשן של היום', 'Home screen. A 15-minute mix of reviews, weak topics and new High-yield cases.', 'במסך הבית. תערובת של 15 דקות: חזרות, נושאים חלשים ומקרים חדשים בתשואה גבוהה.'],
    ['Atlas', 'אטלס', 'Pick a category, then a condition. Look at the tracing, go through the checklist (Normal / Abnormal), the answer is revealed.', 'בוחרים קטגוריה ואז מצב. מסתכלים על האק"ג, עוברים על הצ׳ק-ליסט (תקין / לא תקין) והתשובה נחשפת.'],
    ['↻ New example', 'דוגמה חדשה', 'The same condition in a new synthetic patient.', 'אותו מצב אצל מטופל סינתטי חדש.'],
    ['📏 Calipers', 'מחוגה', 'Tap, then drag a finger or the Pencil across an interval: ms and rate appear under the paper.', 'לוחצים ואז גוררים אצבע או עט לאורך מרווח: המילישניות והדופק מופיעים מתחת לנייר.'],
    ['Pinch / ＋ −', 'צביטה / ＋ −', 'Zoom the ECG paper; swipe inside it to move. On a phone pick a lead group (I II III, V1–V3…).', 'הגדלה של נייר האק"ג; החלקה בתוכו כדי לזוז. בטלפון בוחרים קבוצת חיבורים (I II III,‏ V1–V3…).'],
    ['Spotlight', 'הדגשה', 'Red frame = affected leads, blue = reciprocal, amber = the leads for this checklist step.', 'מסגרת אדומה = חיבורים מעורבים, כחולה = הדדיים, כתומה = החיבורים לשלב הנוכחי בצ׳ק-ליסט.'],
    ['Hint', 'רמז', 'In the quiz each hint lights up the leads to look at (3 per question). Unaided answers count more.', 'בבוחן כל רמז מדגיש את החיבורים שצריך להסתכל עליהם (3 לשאלה). תשובה בלי רמזים שווה יותר.'],
    ['Confidence', 'ביטחון', 'Sure / Think so / Guess before submitting: it trains calibration.', 'בטוחה / חושבת / ניחוש לפני השליחה: זה מאמן כיול.'],
    ['Aa', 'Aa', 'Text size 100% / 125% / 150%.', 'גודל טקסט 100% / 125% / 150%.'],
    ['⚙ Advanced tools', 'כלים מתקדמים', 'Shows Lead Zoom, Comparator, Diff table, Lab, sandbox and extra toolbar buttons.', 'מציג זום חיבור, משווה, טבלת הבדלים, מעבדה, ארגז חול וכפתורים נוספים.'],
    ['Progress', 'התקדמות', 'Saved automatically on this device. Move it with Copy / Paste progress code on the home screen.', 'נשמרת אוטומטית במכשיר. מעבירים אותה עם העתקה / הדבקה של קוד התקדמות במסך הבית.'],
    ['Keyboard (optional)', 'מקלדת (לא חובה)', '1–4 answer · S/T/G confidence · Enter next · H hint · Space reveal · N new · C calipers · ←/→ condition.', '1–4 תשובה · S/T/G ביטחון · Enter הבא · H רמז · רווח חשיפה · N חדש · C מחוגה · ←/→ מצב.']];
  function help(el) {
    el.innerHTML = `<div class="helpp"><h1>${P2('Help and controls', 'עזרה ומקשים')}</h1>
      <div class="seg"><button class="btn on" data-home="tour">▶ ${P2('Replay the tour', 'להפעיל שוב את הסיור')}</button><button class="btn" data-hgo="home">⌂ ${P2('Home', 'בית')}</button></div>
      <table class="meas cheat" data-noi18n><tbody>${CHEAT.map(r => `<tr><th scope="row">${esc(he() ? r[1] : r[0])}</th><td class="wrapcell">${esc(he() ? r[3] : r[2])}</td></tr>`).join('')}</tbody></table>
      <p class="note">${P2('Everything works by touch; the keyboard is optional. Medical terms (PR, QRS, STEMI, lead names) stay in English, like on the exam.', 'הכול עובד במגע; המקלדת לא חובה. מונחים רפואיים (PR,‏ QRS,‏ STEMI ושמות החיבורים) נשארים באנגלית, כמו במבחן.')}</p></div>`;
  }
  Object.assign(A.views, { home: { render: el => home(el), click: () => false }, help: { render: el => help(el), click: () => false } });

  // ---------------- tour ----------------
  // [route, selectors (first visible one is highlighted; none visible → the card sits mid-screen), English, Hebrew]
  const TOUR_V = 2; // raise when the tour changes: people who saw an older one get a small "what's new" banner on Home
  const TOUR = [
    ['home', '.hero', 'Start here every day: Today\'s session picks what to study (about 15 minutes). The counter at the top shows the days left to the exam.', 'מתחילים כאן כל יום: הסשן של היום בוחר בשבילך מה ללמוד (בערך 15 דקות). המונה למעלה מראה כמה ימים נשארו למבחן.'],
    ['review', '#rvCard, .rv', 'Review cards, like Anki: think of the answer, tap Show answer, then grade yourself. Again = soon, Hard = a bit later, Good = in a few days, Easy = much later. Each button shows when the card comes back.', 'כרטיסיות חזרה, כמו באנקי: חושבים על התשובה, לוחצים "הצג תשובה" ומדרגים: שוב = עוד מעט, קשה = קצת אחר כך, טוב = בעוד כמה ימים, קל = הרבה יותר מאוחר. על כל כפתור כתוב מתי הכרטיס יחזור.'],
    ['decks', '.dk-list, .rv', 'Decks by topic. Blue = new cards, red = in learning, green = due today. "My mistakes" and "High-yield" are ready-made decks.', 'חבילות לפי נושא. כחול = כרטיסים חדשים, אדום = בלמידה, ירוק = לחזרה היום. "הטעויות שלי" ו"תשואה גבוהה" הן חבילות מוכנות.'],
    ['atlas-normal', '#paperwrap', 'This is the ECG tracing. Swipe inside it to move, pinch or use ＋/− to zoom. Tap any wave to have it explained, with its value on this tracing.', 'זה האק"ג. מחליקים בתוכו כדי לזוז, צובטים או לוחצים ＋/− כדי להגדיל. נגיעה בכל גל מסבירה אותו, עם הערך שלו באק"ג הזה.'],
    ['atlas-normal', '#bCal', 'To measure, tap Calipers and drag a finger (or the Pencil) across an interval. The ms and the rate appear under the paper.', 'כדי למדוד, לוחצים על מחוגה וגוררים אצבע (או עט) לאורך מרווח. המילישניות והדופק מופיעים מתחת לנייר.'],
    ['atlas-normal', '[data-tourstop="explain"], a[href^="#story-"], #panel', 'Every condition is explained three ways: 30 seconds, the exam answer, and a deep dive, plus the common trap. "Watch it happen" shows it step by step.', 'כל מצב מוסבר בשלוש רמות: 30 שניות, תשובת מבחן, ולעומק, ועוד המלכודת הנפוצה. "לראות את זה קורה" מראה אותו שלב אחרי שלב.'],
    ['atlas-normal', '#panel', 'The checklist: for each step say Normal or Abnormal and the answer appears. In the quiz, after a wrong answer, "Why not?" shows the difference on the same tracing.', 'הצ׳ק-ליסט: בכל שלב אומרים תקין או לא תקין והתשובה מופיעה. בבוחן, אחרי תשובה שגויה, "למה לא?" מראה את ההבדל על אותו אק"ג.'],
    ['home', '[data-card="l4-mock"], [data-home="exam"]', 'Exam practice: a mock exam like the real one (about 10 ECGs). From the day before the exam, exam-eve mode shows a one-page summary and only the cards you got wrong.', 'תרגול מבחן: מבחן לדוגמה כמו האמיתי (בערך 10 אק"גים). מהיום שלפני המבחן, מצב ערב מבחן מראה דף סיכום אחד ורק את הכרטיסים שטעית בהם.'],
    ['home', '.sync', 'Progress is saved on this device. To continue on the iPad or phone, copy the progress code and paste it there: both devices\' reviews are kept. The Anki screen exports the cards to the Anki app.', 'ההתקדמות נשמרת במכשיר הזה. כדי להמשיך באייפד או בטלפון, מעתיקים את קוד ההתקדמות ומדביקים שם: החזרות משני המכשירים נשמרות. במסך אנקי אפשר לייצא את הכרטיסים לאפליקציית Anki.']];
  let tourI = -1;
  const visible = el => !!el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';
  const tourTarget = sel => sel.split(',').map(s => document.querySelector(s.trim())).find(visible) || null;
  function tourShow() {
    document.querySelectorAll('.tourhl').forEach(x => x.classList.remove('tourhl'));
    let ov = $('#tour'); if (tourI < 0 || tourI >= TOUR.length) { if (ov) ov.remove(); tourI = -1; store.set('tourDone', true); store.set('tourV', TOUR_V); return; }
    const [route, sel, en, hb] = TOUR[tourI];
    if (location.hash.slice(1) !== route) location.hash = route;
    setTimeout(() => {
      const t = tourTarget(sel); if (t) { t.classList.add('tourhl'); t.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      if (!ov) { ov = document.createElement('div'); ov.id = 'tour'; ov.className = 'tour'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'false'); document.body.appendChild(ov); }
      ov.classList.toggle('mid', !t); // nothing to point at on this screen: show the card in the middle instead of skipping the step
      Object.assign(ov.style, t ? { top: '', bottom: '', transform: '' } : { top: '50%', bottom: 'auto', transform: 'translateY(-50%)' }); // inline so it doesn't depend on the stylesheet
      ov.setAttribute('aria-label', P2('Tour', 'סיור'));
      ov.innerHTML = `<p class="tstep">${tourI + 1} / ${TOUR.length}</p><p>${esc(P2(en, hb))}</p><div class="seg"><button class="btn on" data-tour="next">${tourI === TOUR.length - 1 ? P2('Done', 'סיום') : P2('Next', 'הבא')}</button>${tourI ? `<button class="btn" data-tour="back">${P2('Back', 'הקודם')}</button>` : ''}<button class="btn" data-tour="skip">${P2('Skip tour', 'דילוג על הסיור')}</button></div>`;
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
    else if (ds.hgo) location.hash = ds.hgo === 'atlas' ? 'atlas-' + A.S.id : ds.hgo;
    else if (ds.tour) { if (ds.tour === 'next') tour(tourI + 1); else if (ds.tour === 'back') tour(tourI - 1); else tour(-1); }
    else if (ds.sync) syncClick(ds.sync, t.closest('main') || document);
    else if (ds.home) {
      const k = ds.home;
      if (k === 'today') Q().start('today'); else if (k === 'exam') Q().start('exam');
      else if (k === 'practice') location.hash = 'quiz'; else if (k === 'learn') location.hash = 'atlas-' + A.S.id; else if (k === 'tour') tour(0); else if (k === 'tourno') { store.set('tourV', TOUR_V); home($('#pageView')); }
    } else return;
    e.stopPropagation();
  }, true);
  document.addEventListener('change', e => {
    if (e.target.id === 'hExam' && e.target.value) { A.setExamDate(e.target.value); home($('#pageView')); }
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
  A.syncHtml = syncHtml; A.mergeProgressText = mergeText;
})();
