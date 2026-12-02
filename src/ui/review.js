/* Review screen (the Anki loop): #review[-<deck>]. Front → Show answer (Space/tap) → back → Again/Hard/Good/Easy
   with next-interval labels; keys 1–4, Z undo; swipe left = Again, right = Good, up = Easy.
   State lives in store 'srs' = {cards:{id:rec}, log:[], undo:[], notes:{}, mine:[], settings:{}}. Needs window.SRS (src/srs.js). */
(function () {
  'use strict';
  const UI = { arrowHtml: (k, c) => (window.ECGUI && window.ECGUI.arrowHtml ? window.ECGUI.arrowHtml(k, c) : ''), arrow: (k, c) => (window.ECGUI && window.ECGUI.arrow ? window.ECGUI.arrow(k, c) : ''), bidi: (s, f) => (window.ECGUI && window.ECGUI.bidi ? window.ECGUI.bidi(s, f) : String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m])), dirAttr: () => (window.ECGUI && window.ECGUI.dirAttr ? window.ECGUI.dirAttr() : '') }; // tolerate pages where app.js did not run
  const R = window.ECGReview = window.ECGReview || {};
  let A, list = null, byId = {}, cur = null, shown = false, deck = 'all', seed = 1, el = null;

  const S0 = () => ({ cards: {}, log: [], undo: [], notes: {}, mine: [], flags: {}, settings: {} });
  function load() { const s = Object.assign(S0(), A.store.get('srs', null) || {}); return s; }
  // store.set swallows errors, so write straight to localStorage when there is one (same key) and tell her when it fails (U11)
  function save(s) {
    let ok = true;
    try { if (typeof localStorage !== 'undefined' && localStorage) localStorage.setItem('ecg.srs', JSON.stringify(s)); else A.store.set('srs', s); } catch (e) { ok = false; }
    if (!ok) try { if (window.ECGUI && typeof ECGUI.storageFull === 'function') ECGUI.storageFull(); } catch (e2) { /* never block reviewing */ }
    return ok;
  }
  R.load = () => (A ? load() : S0()); R.save = s => A && save(s);
  const lang = () => (A && A.S.lang) || 'en';
  const txt = o => (o ? (lang() === 'he' ? o.he || o.en : o.en || o.he) || '' : '');
  const esc = s => (A && A.esc ? A.esc(String(s)) : String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]));
  const isHe = s => /[֐-׿]/.test(s);
  // card text (U10): Hebrew text is RTL with its Latin runs isolated; in the Hebrew UI an English-only text is a right-aligned RTL line with one isolated run
  const bidi = (s, force) => UI.bidi(s, force);
  const span = s => (isHe(s) ? '<span class="he" lang="he" dir="rtl">' + bidi(s, true) + '</span>' : '<span' + (lang() === 'he' ? ' dir="rtl"' : '') + ' data-noi18n>' + bidi(s) + '</span>');

  // the conditions of the open mistakes: the quiz's own list (ECGQuiz.mistakesList), so the Cards tab and the quiz home agree
  function mistakeConds() {
    try {
      const Q = window.ECGQuiz, QI = {}; for (const q of (window.ECG_DATA || {}).questions || []) QI[q.id] = q;
      return Q && Q.mistakesList ? Q.mistakesList().map(m => QI[m.qid] && (QI[m.qid].conditions || [])[0]).filter(Boolean) : [];
    } catch (e) { return []; }
  }
  function settings(st) {
    const ex = A.examDate ? A.examDate() : A.store.get('examDate', null), o = Object.assign({}, st.settings || {});
    if (ex) o.examAt = new Date(ex + 'T08:00:00').getTime();
    return o;
  }
  function allCards(st) {
    if (!list) { const D = window.ECG_DATA || {}; list = window.SRS.cards({ conditions: D.conditions, questions: D.questions, explain: window.ECG_EXPLAIN || {} }); }
    const mine = (st.mine || []).map(m => ({ id: 'mine:' + m.id, type: 'mine', cond: null, cat: 'mine', hy: false, front: { en: m.front, he: m.front }, back: { en: m.back, he: m.back }, src: [] }));
    const out = list.concat(mine); byId = {}; out.forEach(c => (byId[c.id] = c)); return out;
  }
  R.allCards = () => allCards(load());
  R.byId = id => byId[id];
  // a card of one condition for the hub: the real cards (no Hebrew-term deck, no quiz-case cards, no cards of her own)
  R.inCond = (c, id) => !!c && !!id && c.cond === id && c.deck !== 'terms' && c.type !== 'quiz' && c.type !== 'mine';

  // a card with a picture on its front (ECG, zoom, compare, ladder, heart, axis, action potential, hidden leads)
  const isPic = c => !!c && (!!c.image || c.type === 'ecg' || c.type === 'occl');
  // picture quota (U5): among the NEW cards a picture comes first and then at least one in every three, while pictures last.
  // Each group keeps its own order (High-yield first, lower level first); only the interleaving changes.
  // picture-first interleave: perPic pictures then (3 - perPic) others, repeated; groups keep their own order
  function weave(pic, txt, perPic) {
    const out = []; let i = 0, j = 0;
    while (i < pic.length || j < txt.length) {
      for (let k = 0; k < perPic && i < pic.length; k++) out.push(pic[i++]);
      for (let k = 0; k < 3 - perPic && j < txt.length; k++) out.push(txt[j++]);
      if (i >= pic.length) while (j < txt.length) out.push(txt[j++]);
      if (j >= txt.length) while (i < pic.length) out.push(pic[i++]);
    }
    return out;
  }
  // within 14 days of the exam: ECG tracings first among the pictures, and two pictures in every three new cards
  function mixPictures(ids, cards, rx) {
    const fresh = [], rest = [];
    for (const id of ids) { const r = cards[id]; (!r || r.state === 'new' ? fresh : rest).push(id); }
    let pic = fresh.filter(id => isPic(byId[id])); const txt = fresh.filter(id => !isPic(byId[id]));
    if (!pic.length || !txt.length) return ids;
    if (rx) pic = pic.filter(id => byId[id].type === 'ecg').concat(pic.filter(id => byId[id].type !== 'ecg'));
    return rest.concat(weave(pic, txt, rx ? 2 : 1));
  }
  // session rhythm: after every 2 due/learning cards one new card (picture-first), as long as today's new limit lasts
  let sinceNew = 0;
  function interleave(q, st, now, rx) {
    if (rx && q.review.length > 2) { const p = q.review.filter(id => isPic(byId[id])), t = q.review.filter(id => !isPic(byId[id])); if (p.length && t.length) q.review = weave(p, t, 1); }
    const dueLearn = q.learning.filter(id => st.cards[id] && st.cards[id].due <= now);
    q.next = sinceNew >= 2 && q.new.length ? q.new[0] : dueLearn[0] || q.review[0] || q.new[0] || null;
    return q;
  }
  function pick(st, now) {
    // the queue of "all" is today's plan: new cards capped like the Today plan (SRS.todayCounts); the other decks keep newPerDay
    let o = settings(st); const cs = allCards(st);
    if (deck === 'all') o = window.SRS.planOpts(o);
    if (deck === 'mistakes') o.mistakeConds = mistakeConds();
    if (deck === 'cram') {
      const c = window.SRS.cramQueue(cs.filter(x => x.hy).map(x => x.id), st.cards, now, id => byId[id] && byId[id].hy); // PLAN suggestion 4: High-yield only
      return { q: { learning: [], review: c, new: [], next: c[0] || null, counts: { new: 0, learning: 0, review: c.length } }, o, inDeck: new Set(c) };
    }
    const lock = lockFn(st, cs, now), all = /^cond-/.test(deck) ? cs.filter(c => R.inCond(c, deck.slice(5))).map(c => c.id) : window.SRS.deckIds(cs, deck, st.cards, now, o); // cond-<id>: this condition's cards (the hub's step 3)
    const ids = all.filter(id => !(st.cards[id] && st.cards[id].suspended) && !lock(id));
    const rx = relaxed(now);
    return { q: interleave(window.SRS.queue(mixPictures(ids, st.cards, rx), st.cards, st.log, now, o), st, now, rx), o, inDeck: new Set(all) };
  }
  // ---------- difficulty ladder: per condition, level 2 opens once its level-1 cards were all seen, level 3 once its level-2 cards were all answered Good ----------
  // Only NEW cards are held back; cards already started are never hidden. Quiz cases and my own cards are not part of the ladder.
  // Last 14 days before the exam (U5): level 2 opens after 5 of its level-1 cards were seen (or all of them when it has fewer),
  // level 3 after one level-2 card was answered Good or 3 of them were seen.
  let lockKey = null, lockSets = null;
  const RELAX_DAYS = 14;
  const relaxed = now => { try { const d = A && A.daysToExam ? A.daysToExam(now) : null; return d != null && isFinite(d) && d < RELAX_DAYS; } catch (e) { return false; } };
  function lockFn(st, cs, now) {
    const rx = relaxed(now == null ? Date.now() : now);
    const key = st.log.length + ':' + Object.keys(st.cards).length + ':' + cs.length + ':' + (rx ? 'r' : 'n');
    if (key !== lockKey) {
      const good = new Set(); for (const e of st.log) if (e.g >= 3) good.add(e.id);
      const seen = id => { const c = st.cards[id]; return !!c && c.state !== 'new'; };
      const by = {}; for (const c of cs) if (c.cond && c.level && c.deck !== 'terms' && c.type !== 'quiz' && c.type !== 'mine') ((by[c.cond] = by[c.cond] || {})[c.level] = by[c.cond][c.level] || []).push(c.id);
      const open = {};
      for (const cond of Object.keys(by)) {
        const L = by[cond], l1 = L[1] || [], l2 = L[2] || [];
        open[cond] = rx
          ? { 2: !l1.length || l1.filter(seen).length >= Math.min(5, l1.length), 3: !l2.length || l2.some(id => good.has(id)) || l2.filter(seen).length >= Math.min(3, l2.length) }
          : { 2: !l1.length || l1.every(seen), 3: !l2.length || l2.every(id => good.has(id)) };
      }
      lockSets = open; lockKey = key;
    }
    return id => { const c = byId[id]; if (!c || !c.level || c.level < 2 || !c.cond || c.deck === 'terms' || c.type === 'quiz' || c.type === 'mine') return false;
      const r = st.cards[id]; if (r && r.state !== 'new') return false; const o = lockSets[c.cond];
      if (rx && c.level === 2 && c.hy && isPic(c)) return false; // last 14 days: High-yield ECG pictures open from day 1
      return !!o && !o[c.level]; };
  }
  R.locked = id => { const st = load(), cs = allCards(st); return lockFn(st, cs, Date.now())(id); };
  let leechNote = null;
  R.newQueue = (dk, now) => { const st = load(), keep = deck; deck = dk || 'all'; const r = pick(st, now || Date.now()).q.new.slice(); deck = keep; return r; }; // ids of today's new cards, in order
  // THE number of "cards today": {due, new, total, minutes, learning, review, backlog}. The Today plan, its catch-up line and the Cards tab all read it.
  R.todayCounts = now => {
    const st = load(); now = now || Date.now(); const cs = allCards(st), lock = lockFn(st, cs, now), o = settings(st);
    const ids = window.SRS.deckIds(cs, 'all', st.cards, now, o).filter(id => !(st.cards[id] && st.cards[id].suspended) && !lock(id));
    return window.SRS.todayCounts(ids, st.cards, st.log, now, o);
  };
  R.counts = (dk, now) => { const st = load(), keep = deck; deck = dk || 'all'; const r = pick(st, now || Date.now()).q.counts; deck = keep; return r; };

  // ---------- drawing the tracing (ECG / occlusion cards) ----------
  function drawEcg(card, back) {
    const cv = el.querySelector('#rvCv'); if (!cv || !window.ECGEngine) return;
    let src; try { src = ECGEngine.generate({ seed, conditions: [{ id: card.cond }] }); } catch (e) { cv.replaceWith(Object.assign(document.createElement('p'), { textContent: 'Tracing unavailable' })); return; }
    const mark = back && card.hide ? new Set(card.hide) : null;
    const r = A.sheet(cv, src, { maxW: Math.min(el.clientWidth || 380, 1100), mark, ladder: false });
    if (card.type === 'occl' && !back && r && r.lay) {
      const ctx = cv.getContext('2d'), th = A.theme(), k = r.k, hide = new Set(card.hide);
      for (const c of r.lay.cells) if (hide.has(c.lead) && !c.rhythm || c.rhythm && hide.has('II')) {
        ctx.fillStyle = th.muted || '#888'; ctx.fillRect(c.x * k, c.top * k, c.w * k, c.h * k);
        ctx.fillStyle = th.paper || '#fff'; ctx.font = '600 ' + Math.max(12, 4 * k) + 'px system-ui'; ctx.fillText('?', (c.x + c.w / 2) * k, (c.top + c.h / 2) * k);
      }
    }
  }

  // ---------- card pictures (src/ui/card-images.js renders them; the same specs go to the Anki export) ----------
  const imgW = () => Math.min(el.clientWidth || 380, 1100);
  const withW = (spec, extra) => { if (!spec) return null; const o = Object.assign({}, spec, extra || {}); o.maxW = Math.min(imgW(), spec.maxW || 1100); return o; };
  function frontSpec(card) {
    if (card.type === 'ecg' && !card.image) return withW({ kind: 'ecg', cond: card.cond, seed });
    return card.image ? withW(card.image) : null;
  }
  function backSpec(card) {
    if (card.type === 'ecg' && !card.image) return withW(Object.assign({ kind: 'ecg', cond: card.cond }, card.imageBack || {}), { seed });
    return card.imageBack ? withW(card.imageBack) : frontSpec(card);
  }
  function mountImage(spec) {
    const box = el.querySelector && el.querySelector('#rvImg'); if (!box || !spec || typeof document === 'undefined' || !document.createElement || !window.renderCardImage) return;
    try {
      const cv = window.renderCardImage(spec); cv.className = 'rv-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'ECG'); box.appendChild(cv); shownSpec = spec;
      const he = lang() === 'he', b = document.createElement('button');
      b.type = 'button'; b.className = 'rv-zoombtn'; b.dataset.rv = 'zoom'; b.setAttribute('data-noi18n', ''); b.textContent = '⤢'; b.setAttribute('aria-label', he ? 'הגדלה למסך מלא' : 'Open full screen'); b.title = b.getAttribute('aria-label'); box.appendChild(b);
    }
    catch (e) { box.textContent = 'Tracing unavailable'; }
  }
  let shownSpec = null; // the picture on screen: what a tap opens full-screen
  // next-interval label in Hebrew ("1 דק׳", "10 דק׳", "6 ימים"); SRS.fmt stays English for the Anki export and the English UI (U8)
  function heIvl(ms) {
    const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, n1 = x => String(Math.round(x * 10) / 10).replace(/\.0$/, '');
    if (!(ms >= 0)) return '';
    if (ms < MIN) return 'פחות מדקה';
    if (ms < HOUR) return Math.round(ms / MIN) + ' דק׳';
    if (ms < DAY) return Math.round(ms / HOUR) + ' שע׳';
    const d = ms / DAY;
    if (d < 29.5) { const n = Math.round(d); return n === 1 ? 'יום' : n === 2 ? 'יומיים' : n + ' ימים'; }
    if (d < 365) { const m = d / 30; return m < 1.25 ? 'חודש' : n1(m) + ' חודשים'; }
    const y = d / 365; return y < 1.25 ? 'שנה' : n1(y) + ' שנים';
  }
  R.heIvl = heIvl;

  // ---------- full-screen picture (U9): tap a card picture → pinch, drag, double-tap; ✕ / Escape / Back close it ----------
  // The two-finger distance rule is the one in home.js (zoom 1–4 × the ratio of finger distances); here with pointer events and a pan.
  let zoomEl = null, zoomSpec = null, zoomFocus = null, zoomPushed = false, zoomSize = null;
  function closeZoom(quiet) {
    if (!zoomEl) return;
    const z = zoomEl; zoomEl = null; z.remove(); document.removeEventListener('keydown', zoomKey, true); window.removeEventListener('popstate', zoomPop); window.removeEventListener('hashchange', zoomHash); if (zoomSize) window.removeEventListener('resize', zoomSize); zoomSize = null;
    if (zoomPushed) { zoomPushed = false; if (!quiet) try { history.back(); } catch (e) { /* ok */ } }
    if (zoomFocus && zoomFocus.focus) try { zoomFocus.focus(); } catch (e) { /* ok */ } zoomFocus = null;
  }
  function zoomKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeZoom(); } }
  function zoomPop() { if (zoomEl) { zoomPushed = false; closeZoom(true); } }
  function zoomHash() { closeZoom(true); }
  function openZoom(spec) {
    if (zoomEl || !spec || typeof document === 'undefined' || !window.renderCardImage) return;
    const he = lang() === 'he', ov = document.createElement('div');
    ov.className = 'rvz'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', he ? 'תמונה מוגדלת' : 'Enlarged picture');
    ov.innerHTML = '<button class="rvz-x" type="button" aria-label="' + (he ? 'סגירה' : 'Close') + '">✕</button><div class="rvz-stage"></div><p class="rvz-hint" data-noi18n>' +
      (he ? 'צביטה להגדלה, גרירה להזזה, הקשה כפולה לאיפוס. סובבי את הטלפון לרוחב לתצוגה נוחה יותר.' : 'Pinch to zoom, drag to move, double-tap to reset. Turn the phone sideways for a wider view.') + '</p>';
    const stage = ov.querySelector('.rvz-stage');
    let cv; try { cv = window.renderCardImage(Object.assign({}, spec, { maxW: Math.max(spec.maxW || 0, Math.min(1600, Math.max(900, (innerWidth || 800) * 2))) })); } catch (e) { return; }
    cv.className = 'rvz-cv'; cv.style.maxWidth = 'none'; stage.appendChild(cv);
    zoomFocus = document.activeElement; zoomSpec = spec; document.body.appendChild(ov); zoomEl = ov;
    // geometry: the canvas keeps its natural css size; `base` fits it to the stage, z is the extra pinch zoom (1–6)
    const dpr = window.devicePixelRatio || 1;
    const cw = () => parseFloat(cv.style.width) || cv.width / dpr, chh = () => (parseFloat(cv.style.width) ? parseFloat(cv.style.width) * cv.height / cv.width : cv.height / dpr);
    let base = 1, z = 1, x = 0, y = 0;
    const SW = () => stage.clientWidth || innerWidth, SH = () => stage.clientHeight || innerHeight;
    cv.style.width = cw() + 'px'; cv.style.height = chh() + 'px'; cv.style.transformOrigin = '0 0';
    const clamp = () => { const w = cw() * base * z, h = chh() * base * z, sw = SW(), sh = SH();
      x = w <= sw ? (sw - w) / 2 : Math.min(0, Math.max(sw - w, x)); y = h <= sh ? (sh - h) / 2 : Math.min(0, Math.max(sh - h, y)); };
    const paint = () => { clamp(); cv.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + (base * z) + ')'; };
    const fit = () => { base = Math.min(SW() / cw(), SH() / chh()); z = 1; x = 0; y = 0; paint(); };
    const at = (px, py, nz) => { nz = Math.max(1, Math.min(6, nz)); const k = nz / z, r = stage.getBoundingClientRect(), ox = px - r.left, oy = py - r.top; x = ox - (ox - x) * k; y = oy - (oy - y) * k; z = nz; paint(); };
    fit(); zoomSize = () => { if (zoomEl) fit(); }; window.addEventListener('resize', zoomSize); window.addEventListener('hashchange', zoomHash);
    const P = new Map(); let d0 = 0, z0 = 1, last = 0, moved = false;
    const dist = () => { const a = [...P.values()]; return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); };
    stage.addEventListener('pointerdown', e => { try { stage.setPointerCapture(e.pointerId); } catch (er) { /* ok */ } P.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false; if (P.size === 2) { d0 = dist(); z0 = z; } });
    stage.addEventListener('pointermove', e => {
      const p = P.get(e.pointerId); if (!p) return;
      if (P.size === 2) { P.set(e.pointerId, { x: e.clientX, y: e.clientY }); const a = [...P.values()]; at((a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2, z0 * dist() / (d0 || 1)); moved = true; return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; if (Math.abs(dx) + Math.abs(dy) > 2) moved = true; x += dx; y += dy; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); paint();
    });
    const up = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId);
      if (!moved && P.size === 0 && e.type === 'pointerup') { const t = Date.now(); if (t - last < 320) { z > 1.05 ? fit() : at(e.clientX, e.clientY, 2.5); last = 0; } else last = t; } };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', e => { e.preventDefault(); at(e.clientX, e.clientY, z * (e.deltaY < 0 ? 1.2 : 1 / 1.2)); }, { passive: false });
    ov.querySelector('.rvz-x').addEventListener('click', () => closeZoom());
    ov.addEventListener('click', e => { if (e.target === ov) closeZoom(); });
    document.addEventListener('keydown', zoomKey, true);
    try { history.pushState({ rvz: 1 }, '', location.href); zoomPushed = true; window.addEventListener('popstate', zoomPop); } catch (e) { /* ok */ }
    ov.querySelector('.rvz-x').focus();
  }
  R.openZoom = openZoom; R.closeZoom = closeZoom;
  let tfPick = null;
  const TY = {
    giveaway: ['Giveaway sign', 'סימן מובהק'], cloze: ['Threshold', 'ערך סף'], terr: ['Territory', 'אזור'], lecturer: ["Lecturer's words", 'דברי המרצה'], ecg: ['ECG tracing', 'אק"ג'],
    recognize: ['How to recognise', 'איך מזהים'], measure: ['Measure', 'מדידה'], vignette: ['Clinical case', 'מקרה קליני'], manage: ['Management', 'טיפול'], never: ['Never do', 'ממה להימנע'],
    occl: ['Hidden leads', 'חיבורים מוסתרים'], zoom: ['Zoom on the clue', 'הגדלה'], axis: ['Axis wheel', 'ציר'], dilemma: ['Dilemma', 'דילמה'], compare: ['Compare tracings', 'השוואת תרשימים'],
    why: ['Why', 'למה'], predict: ['Predict', 'ניבוי'], interv: ['Intervention', 'התערבות'], trap: ['Trap', 'מלכודת'], tf: ['True / false', 'נכון / לא נכון'], order: ['Put in order', 'סדר'],
    explain: ['Explain like the exam', 'הסבר כמו במבחן'], ladder: ['Ladder diagram', 'דיאגרמת Lewis'], ap: ['Action potential', 'פוטנציאל פעולה'], quiz: ['Quiz case', 'מקרה מהחידון'], term: ['Term', 'מונח'], mine: ['My card', 'כרטיס שלי']
  };
  const typeLabel = c => { const t = TY[c.type]; return t ? (lang() === 'he' ? t[1] : t[0]) : c.type; };
  const levelLabel = c => (c.level ? (lang() === 'he' ? 'רמה ' : 'Level ') + c.level : '');
  function quizBack(card) {
    const q = ((window.ECG_DATA || {}).questions || []).find(x => x.id === card.qid); if (!q) return '';
    return (q.steps || []).map(s => { const ok = (s.options || []).find(o => o.correct); if (!ok) return '';
      return '<p><b>' + span(txt(s.ask)) + '</b><br>' + span(txt({ en: ok.text, he: ok.text_he })) + (ok.why ? '<br><small>' + span(txt({ en: ok.why, he: ok.why_he })) + '</small>' : '') + '</p>'; }).join('');
  }
  const srcHtml = c => (c.src && c.src.length ? '<div class="rv-src">' + c.src.map(s => '<span class="chip" data-noi18n>' + esc(s) + '</span>').join(' ') + '</div>' : '') +
    (c.external ? '<div class="rv-src"><span class="chip ext">external</span></div>' : '');

  function render(target, sub) {
    el = target || el; if (!el) return;
    if (sub !== undefined) deck = sub || 'all';
    if (!window.SRS) { el.innerHTML = '<section class="rv"><p>Study engine not loaded.</p></section>'; return; }
    const st = load(), now = Date.now(), { q, o, inDeck } = pick(st, now);
    closeZoom(true);
    // the card on screen stays only while it belongs to this deck (U12): switching decks starts from the new deck's own card
    const id = shown && cur && byId[cur] && (!inDeck || inDeck.has(cur)) ? cur : q.next;
    if (id !== cur) { cur = id; shown = false; seed = (Math.random() * 1e9) | 0; }
    const he = lang() === 'he';
    const counts = '<div class="rv-cwrap"><div class="rv-counts"><span class="n-new" title="New">' + q.counts.new + '</span> <span class="n-lrn" title="Learning">' + q.counts.learning + '</span> <span class="n-due" title="Due">' + q.counts.review + '</span></div>' +
      '<div class="rv-legend"><span class="n-new">New</span> · <span class="n-lrn">Learning</span> · <span class="n-due">Due</span></div></div>';
    const undoTxt = he ? '↶ בטלי דירוג' : '↶ Undo', undoTitle = he ? 'בטלי דירוג (Z)' : 'Undo (Z)';
    const cdk = /^cond-/.test(deck) && A.COND && A.COND[deck.slice(5)] ? deck.slice(5) : null; // a session on one condition (hub step 3): the way back is its Atlas page
    let head = '<header class="rv-head">' + (cdk ? '<a class="btn" href="#atlas-' + cdk + '" data-noi18n>' + UI.arrowHtml('back') + ' ' + esc(cname(cdk)) + '</a>' : '<button class="btn" data-rv="decks">' + UI.arrowHtml('back') + ' Decks</button>') + counts +'<button class="btn" data-rv="undo"' + (st.undo.length ? '' : ' disabled') + ' title="' + undoTitle + '" data-noi18n>' + undoTxt + '</button></header>';
    if (deck === 'cram') head += '<p class="dk-note">Cram mode: everything you have seen, weakest first. Answers still update the schedule.</p>';
    if (leechNote && byId[leechNote]) {
      const lc = byId[leechNote];
      head += '<div class="rv-leech" role="status"><b>Leech:</b> <span>this card has been forgotten 6 times. Re-read the Atlas page, then contrast it with its look-alikes.</span><div>' +
        (lc.cond ? '<button class="btn" data-rv="leechAtlas">Open Atlas page</button> <button class="btn primary" data-rv="drill">Contrast drill (4)</button> ' : '') + '<button class="btn" data-rv="leechOk">Continue</button></div></div>';
    }
    if (!cur) {
      const later = q.learning.length ? '<p>Learning cards are waiting; come back in a few minutes.</p>' : '';
      const onward = cdk && window.ECGHub ? '<p class="rv-onward">' + (lang() === 'he' ? 'סיימת את הכרטיסים של המצב הזה להיום. הצעד הבא:' : 'You finished this condition\'s cards for today. Next:') + '</p>' + window.ECGHub.afterHtml(cdk, 'cards') : '';
      el.innerHTML = '<section class="rv" data-rvroute="review">' + '<h1 class="srh">' + (lang() === 'he' ? 'חזרה על כרטיסים' : 'Card review') + '</h1>' + head + '<div class="rv-card rv-done"><h2>Congratulations! You have finished this deck for now.</h2>' + later + onward + '</div></section>'; return;
    }
    const card = byId[cur], rec = st.cards[cur] || window.SRS.newCard();
    const tracing = card.type === 'occl' ? '<canvas id="rvCv" class="rv-cv" aria-label="ECG tracing"></canvas>' : '';
    const fS = frontSpec(card), bS = shown ? backSpec(card) : null, imgBox = '<div class="rv-img" id="rvImg"></div>';
    const meta = '<div class="rv-meta">' + (card.level ? '<span class="chip lv' + card.level + '" data-noi18n>' + esc(levelLabel(card)) + '</span> ' : '') + '<span class="chip" data-noi18n>' + esc(typeLabel(card)) + '</span></div>';
    let body = meta + '<div class="rv-front">' + (card.type === 'cloze' || card.type === 'term' || card.type === 'mine' ? '<div class="rv-big">' + span(txt(card.front)) + '</div>' : '<p class="rv-txt">' + span(txt(card.front)) + '</p>') + '</div>' + tracing + (fS ? imgBox : '');
    let foot;
    if (!shown) foot = (card.type === 'tf' ? '<div class="rv-tfrow"><button class="btn" data-rv="tf" data-v="1">' + (lang() === 'he' ? 'נכון' : 'True') + '</button><button class="btn" data-rv="tf" data-v="0">' + (lang() === 'he' ? 'לא נכון' : 'False') + '</button></div>' : '') + '<button class="btn primary rv-show" data-rv="show">Show answer</button>';
    else {
      const tfLine = card.type === 'tf' && tfPick && tfPick.id === cur ? '<p class="rv-tfres ' + ((tfPick.v === !!card.truth) ? 'ok' : 'bad') + '">' + ((tfPick.v === !!card.truth) ? '✓ ' : '✗ ') + (lang() === 'he' ? 'ענית: ' : 'You said: ') + (tfPick.v ? (lang() === 'he' ? 'נכון' : 'True') : (lang() === 'he' ? 'לא נכון' : 'False')) + '</p>' : '';
      const back = card.type === 'quiz' ? quizBack(card) : tfLine + '<div class="' + (card.type === 'cloze' || card.type === 'term' || card.type === 'mine' ? 'rv-big' : 'rv-big rv-txt') + '">' + span(txt(card.back)) + '</div>' + (!fS && bS ? imgBox : '');
      const note = st.notes && st.notes[cur] ? '<div class="rv-note">✎ ' + span(st.notes[cur]) + '</div>' : '';
      const atlas = card.cond ? ' <button class="btn" data-rv="atlas">Open in Atlas</button>' : '';
      body += '<hr><div class="rv-back">' + back + note + srcHtml(card) + atlas + '</div>';
      const pv = window.SRS.preview(rec, now, Object.assign({ id: cur, high: card.hy }, o));
      const names = ['Again', 'Hard', 'Good', 'Easy'];
      foot = '<div class="rv-grades">' + pv.map(p => '<button class="btn rv-g g' + p.g + '" data-rv="grade" data-g="' + p.g + '"><small data-noi18n>' + esc(he ? heIvl(p.delay) : p.label) + '</small><span>' + names[p.g - 1] + '</span></button>').join('') + '</div>';
    }
    const tag = (rec.leech ? '<span class="chip leech">leech</span> ' : '') + (st.flags && st.flags[cur] ? '<span class="chip">⚑</span>' : '');
    el.innerHTML = '<section class="rv" data-rvroute="review">' + '<h1 class="srh">' + (lang() === 'he' ? 'חזרה על כרטיסים' : 'Card review') + '</h1>' + head + '<article class="rv-card" id="rvCard" tabindex="0">' + tag + body + '</article><footer class="rv-foot">' + foot + '</footer></section>';
    if (tracing) drawEcg(card, shown);
    if (fS || bS) mountImage(shown ? bS : fS);
    bindSwipe(el.querySelector('#rvCard'));
  }

  function grade(g) {
    if (!cur || !shown) return;
    const st = load(), now = Date.now(), o = settings(st), card = byId[cur];
    sinceNew = !st.cards[cur] || st.cards[cur].state === 'new' ? 0 : sinceNew + 1;
    const load_ = window.SRS.loadMap(st.cards, o);
    const r = window.SRS.answer(st.cards[cur], g, now, Object.assign({ id: cur, high: card && card.hy, load: load_ }, o));
    st.undo = window.SRS.pushUndo(st.undo, cur, r.prev, r.log); // undo removes exactly this entry (C2)
    st.cards[cur] = r.card; st.log = st.log.concat([r.log]).slice(-20000); save(st);
    if (r.card.leech && !r.prev.leech) leechNote = cur;
    if (R.onAnswer) try { R.onAnswer(cur, g, r); } catch (e) { /* hook errors never block reviewing */ }
    cur = null; shown = false; tfPick = null; render();
  }
  function undo() {
    const st = load(), u = window.SRS.undo(st.cards, st.log, st.undo); if (!u) return;
    st.cards = u.cards; st.log = u.log; st.undo = u.stack; save(st);
    if (u.stale) { render(); return; } // answered again since (quiz / other device): nothing to restore
    cur = u.id; shown = false; seed = (Math.random() * 1e9) | 0; render();
  }
  R.grade = grade; R.undo = undo;

  function show() { if (cur && !shown) { shown = true; render(); } }
  function bindSwipe(node) {
    if (!node) return; let x0 = null, y0 = 0;
    node.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; x0 = e.clientX; y0 = e.clientY; });
    node.addEventListener('pointerup', e => {
      if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 60) { if (!shown && !(e.target.closest && e.target.closest('#rvImg'))) show(); return; } // a tap on the picture opens it instead (click handler)
      if (!shown) { show(); return; }
      if (Math.abs(dx) > Math.abs(dy)) grade(dx < 0 ? 1 : 3); else if (dy < 0) grade(4);
    });
    node.addEventListener('click', e => {
      if (e.target.closest('button')) return;
      if (e.target.closest('#rvImg')) { openZoom(shownSpec); return; }
      if (!shown) show();
    });
  }
  function click(t, ds) {
    if (!ds.rv) return false;
    if (ds.rv === 'zoom') { openZoom(shownSpec); return true; }
    if (ds.rv === 'tf') { if (cur && !shown) { tfPick = { id: cur, v: ds.v === '1' }; show(); } }
    else if (ds.rv === 'show') show(); else if (ds.rv === 'grade') grade(+ds.g); else if (ds.rv === 'undo') undo();
    else if (ds.rv === 'decks') location.hash = 'decks';
    else if (ds.rv === 'terms') { const st = load(); st.settings = Object.assign({}, st.settings, { terms: !(st.settings && st.settings.terms) }); save(st); renderDecks(); }
    else if (ds.rv === 'atlas' && cur && byId[cur]) A.go(byId[cur].cond);
    else if (ds.rv === 'leechOk') { leechNote = null; render(); }
    else if (ds.rv === 'leechAtlas' && leechNote) { const c = byId[leechNote].cond; leechNote = null; A.go(c); }
    else if (ds.rv === 'drill' && leechNote) { const c = byId[leechNote].cond; leechNote = null; location.hash = 'drill-' + c; }
    return true;
  }
  function key(e) {
    const k = e.key;
    if (k === ' ' || k === 'Enter') { e.preventDefault(); if (!shown) show(); else grade(3); }
    else if (/^[1-4]$/.test(k)) { e.preventDefault(); if (shown) grade(+k); }
    else if (k === 'z' || k === 'Z') { e.preventDefault(); undo(); }
  }
  R.render = render; R.click = click; R.key = key;

  // ---------- decks: #decks (per category + High-yield / My mistakes / Due before exam) ----------
  const FILTERED = [['all', "Today's study", 'הלימוד של היום'], ['hy', 'High-yield', 'תשואה גבוהה'], ['mistakes', 'My mistakes', 'הטעויות שלי'], ['exam', 'Due before exam', 'לחזרה לפני המבחן']];
  const LEVELS = [['lv1', 'Level 1 · Remember', 'רמה 1 · זכירה'], ['lv2', 'Level 2 · Recognise and apply', 'רמה 2 · זיהוי ויישום'], ['lv3', 'Level 3 · Reason and tell apart', 'רמה 3 · הסקה והבחנה']];
  const TYPE_DECKS = ['giveaway', 'cloze', 'terr', 'lecturer', 'ecg', 'recognize', 'measure', 'vignette', 'manage', 'never', 'zoom', 'axis', 'dilemma', 'compare', 'why', 'predict', 'interv', 'trap', 'tf', 'order', 'explain', 'ladder', 'ap', 'quiz'];
  function deckList() {
    const cats = (A.CATS || []).map(c => [c[0], c[1], c[2]]);
    const st = load(); if ((st.mine || []).length) cats.push(['mine', 'My cards', 'הכרטיסים שלי']);
    const types = TYPE_DECKS.map(t => ['ty-' + t, TY[t][0], TY[t][1]]);
    const terms = st.settings && st.settings.terms ? [['terms', 'Terms (Hebrew ↔ English words)', 'מונחים (עברית ↔ אנגלית)']] : [];
    return { filtered: FILTERED, levels: LEVELS, types, terms, cats };
  }
  R.deckList = () => deckList();
  const cnt = c => '<span class="rv-counts"><span class="n-new">' + c.new + '</span> <span class="n-lrn">' + c.learning + '</span> <span class="n-due">' + c.review + '</span></span>';
  const label = d => (lang() === 'he' ? '<span class="he" lang="he">' + esc(d[2]) + '</span>' : esc(d[1]));
  // the Cards tab (#decks): the queue first (one start button), the deck picker second, Drill / Browse / Stats / card types under "Details"
  function renderDecks(target) {
    el = target || el; if (!el) return;
    if (!window.SRS) { el.innerHTML = '<section class="rv"><p>Study engine not loaded.</p></section>'; return; }
    const now = Date.now(), L = deckList(), he = lang() === 'he', st = load();
    const row = d => { const c = R.counts(d[0], now); return '<a class="dk-row" href="#review-' + d[0] + '"><span class="dk-name">' + label(d) + '</span>' + cnt(c) + '</a>'; };
    const noNew = !window.SRS.isNewAllowed(now, settings(st));
    const q = R.todayCounts(now), n = q.total; // the same number as the Today plan: cards to review + new cards of the day
    const queue = '<section class="dk-queue" aria-label="' + (he ? 'התור להיום' : 'Today\'s queue') + '"><p class="dk-qline" data-noi18n data-today-total="' + n + '">' + (n ?
      (he ? '<span class="he" lang="he">היום: <b>' + n + '</b> כרטיסים (' + q.due + ' לחזרה + ' + q.new + ' חדשים)</span>' : 'Today: <b>' + n + '</b> cards (' + q.due + ' to review + ' + q.new + ' new)') :
      (he ? '<span class="he" lang="he">סיימת את הכרטיסים להיום.</span>' : 'You are done with the cards for today.')) + '</p>' + cnt(q) +
      (n ? '<a class="btn primary dk-start" href="#review-all">' + (he ? '▶ התחילי' : '▶ Start') + '</a>' : '<a class="btn dk-start" href="#review-all">' + (he ? 'בכל זאת לפתוח את התור' : 'Open the queue anyway') + '</a>') + '</section>';
    // Drill needs a condition: the one with the most forgotten cards (leeches first)
    const lap = {}; for (const c of allCards(st)) { const r = st.cards[c.id]; if (c.cond && r && (r.leech || r.lapses > 0)) lap[c.cond] = (lap[c.cond] || 0) + (r.leech ? 10 : 0) + (r.lapses || 0); }
    const dc = Object.keys(lap).sort((a, b) => lap[b] - lap[a])[0];
    const details = '<details class="dk-more" id="dkMore"><summary>' + (he ? 'פרטים' : 'Details') + '</summary><div class="dk-morebody"><div class="seg"><a class="btn" href="#browse">' + (he ? 'עיון בכרטיסים' : 'Browse') + '</a><a class="btn" href="#stats">' + (he ? 'סטטיסטיקה' : 'Statistics') + '</a>' +
      (dc ? '<a class="btn" href="#drill-' + dc + '">' + (he ? 'תרגיל הבחנה: ' + esc(cname(dc)) : 'Contrast drill: ' + esc(cname(dc))) + '</a>' : '') + '</div>' +
      '<h3>By card type</h3><div class="dk-list">' + L.types.map(row).join('') + '</div></div></details>';
    el.innerHTML = '<section class="rv dk"><header class="rv-head"><h1 class="rv-h1">' + (he ? 'כרטיסים' : 'Cards') + '</h1></header>' + queue +
      (noNew ? '<p class="dk-note">Last days before the exam: reviews only, no new cards.</p>' : '') +
      '<h3>' + (he ? 'חפיסות' : 'Decks') + '</h3><div class="dk-legend"><span class="n-new">New</span> · <span class="n-lrn">Learning</span> · <span class="n-due">Due</span></div>' +
      '<div class="dk-list">' + (window.SRS.isCram(now, settings(st)) ? [['cram', 'Cram (last 3 days)', 'שינון אחרון (3 ימים)']] : []).concat(L.filtered.filter(d => d[0] !== 'all')).map(row).join('') + '</div>' + mistakesLine() + planLine(now) +
      '<h3>By level</h3><div class="dk-list">' + L.levels.map(row).join('') + '</div><p class="dk-legend">Level 2 opens for a condition once you have seen its level 1 cards; level 3 once its level 2 cards were answered Good.</p>' +
      '<h3>By category</h3><div class="dk-list">' + L.cats.map(row).join('') + '</div>' +
      '<h3>Settings</h3><div class="dk-list">' + L.terms.map(row).join('') + '<button class="btn" data-rv="terms" aria-pressed="' + !!(st.settings || {}).terms + '">' + (he ? ((st.settings || {}).terms ? 'להסתיר את חפיסת המונחים' : 'להציג את חפיסת המונחים (עברית ↔ אנגלית)') : ((st.settings || {}).terms ? 'Hide the Terms deck' : 'Show the Terms deck (Hebrew ↔ English words)')) + '</button></div>' + details + '</section>';
  }
  // the "My mistakes" deck is built from the quiz's open mistakes (the same list as the Practice home): say so, with that number
  function mistakesLine() {
    const n = mistakeConds().length, Q = window.ECGQuiz, m = Q && Q.mistakesCount ? Q.mistakesCount() : 0; if (!m && !n) return '';
    return '<p class="dk-legend" data-noi18n data-mistakes-open="' + m + '">' + (lang() === 'he' ? '<span class="he" lang="he" dir="rtl">"הטעויות שלי": כרטיסים של המצבים ב-' + m + ' שאלות הטעויות הפתוחות (כמו ברשימה בתרגול).</span>' : '"My mistakes": cards of the conditions in your ' + m + ' open quiz mistakes (the same list as Practice).') + '</p>';
  }
  // "all High-yield level 1-2 cards are introduced by <date>" at the current new-cards-per-day limit
  function planLine(now) {
    const st = load(), o = settings(st), cs = allCards(st), n = cs.filter(c => c.hy && c.deck !== 'terms' && c.level && c.level <= 2 && c.type !== 'quiz' && !(st.cards[c.id] && st.cards[c.id].state !== 'new')).length;
    if (!n) return '';
    const np = o.newPerDay || window.SRS.DEFAULTS.newPerDay, days = Math.ceil(n / Math.max(1, np)), d = new Date(now + (days - 1) * window.SRS.DAY), ds = d.getDate() + '/' + (d.getMonth() + 1);
    return '<p class="dk-legend" data-noi18n>' + (lang() === 'he' ? '<span class="he" lang="he" dir="rtl">תכנית: ' + n + ' כרטיסי תשואה גבוהה חדשים ברמות 1–2; בקצב של ' + np + ' ביום תכירי את כולם עד ' + ds + '.</span>' : 'Plan: ' + n + ' new High-yield level 1–2 cards; at ' + np + ' new per day you will have met them all by ' + ds + '.') + '</p>';
  }
  function homeCard() {
    if (!window.SRS) return '';
    const c = R.counts('all', Date.now()), total = c.new + c.learning + c.review;
    return '<h3>Today\'s study</h3><p>' + cnt(c) + '</p>' +
      (total ? '<a class="btn primary" href="#review-all">Study now</a>' : '<p>All done for today.</p>') + ' <a class="btn" href="#decks">Decks</a>';
  }
  R.renderDecks = renderDecks; R.homeCard = homeCard;

  // ---------- contrast drill: #drill-<cond>: 4 fresh tracings, "which one is X?" ----------
  let drill = null;
  function confusion() {
    try { const db = A.store.get('quiz', null), Q = window.ECGQuizCore, D = window.ECG_DATA || {}; return db && Q && Q.stats ? Q.stats(db.attempts || [], D.questions || []).confusion || {} : {}; } catch (e) { return {}; }
  }
  const cname = id => { const c = (A.COND || {})[id]; return c ? (lang() === 'he' ? c.names.he : c.names.en) : id; };
  function renderDrill(target, sub) {
    el = target || el; if (!el) return;
    if (sub === undefined && drill) sub = drill.target;
    if (!drill || drill.target !== sub) { drill = window.SRS && window.SRS.contrastDrill(sub, (window.ECG_DATA || {}).conditions, confusion()); if (drill) { drill.picked = null; drill.seeds = drill.options.map(() => (Math.random() * 1e9) | 0); } }
    if (!drill) { el.innerHTML = '<section class="rv"><p>Unknown condition.</p><a class="btn" href="#decks">Decks</a></section>'; return; }
    const L = 'ABCD', done = drill.picked != null;
    const items = drill.options.map((id, i) => {
      const ok = id === drill.target, cls = done ? (ok ? ' ok' : id === drill.picked ? ' bad' : '') : '';
      const tell = done && !ok && drill.tells[id] ? '<p class="dr-tell">' + span(drill.tells[id]) + '</p>' : '';
      return '<div class="dr-item' + cls + '"><button class="btn dr-pick" data-rv="dpick" data-i="' + i + '"' + (done ? ' disabled' : '') + '>' + L[i] + (done ? ' · ' + span(cname(id)) : '') + '</button><canvas class="rv-cv" data-dr="' + i + '"></canvas>' + tell + '</div>';
    }).join('');
    el.innerHTML = '<section class="rv dr"><header class="rv-head"><button class="btn" data-rv="decks">' + UI.arrowHtml('back') + ' Decks</button></header><h2>Which one is <span>' + span(cname(drill.target)) + '</span>?</h2>' +
      '<div class="dr-grid">' + items + '</div>' + (done ? '<button class="btn primary" data-rv="dagain">New tracings</button> <button class="btn" data-rv="datlas">Open Atlas page</button>' : '') + '</section>';
    el.querySelectorAll('canvas[data-dr]').forEach(cv => { const i = +cv.dataset.dr; try { A.sheet(cv, ECGEngine.generate({ seed: drill.seeds[i], conditions: [{ id: drill.options[i] }] }), { maxW: Math.min(el.clientWidth || 380, 1100), ladder: false }); } catch (e) { /* skip */ } });
  }
  function drillClick(t, ds) {
    if (!drill) return false;
    if (ds.rv === 'dpick') { drill.picked = drill.options[+ds.i]; renderDrill(); return true; }
    if (ds.rv === 'dagain') { const tg = drill.target; drill = null; renderDrill(el, tg); return true; }
    if (ds.rv === 'datlas') { A.go(drill.target); return true; }
    if (ds.rv === 'decks') { location.hash = 'decks'; return true; }
    return false;
  }
  R.renderDrill = renderDrill; R.drillClick = drillClick;

  // ---------- stats: #stats ----------
  function renderStats(target) {
    el = target || el; if (!el || !window.SRS) return;
    const SR = window.SRS, st = load(), now = Date.now(), o = settings(st), hm = SR.heatmap(st.log, o), sk = SR.streak(st.log, now, o);
    const ret = SR.trueRetention(st.log), ret7 = SR.trueRetention(st.log, now - 7 * SR.DAY), fc = SR.forecast(st.cards, now, o);
    const byState = { new: 0, learning: 0, review: 0, relearning: 0 }; allCards(st).forEach(c => { const r = st.cards[c.id]; byState[r ? r.state : 'new']++; });
    // calendar heatmap: from the first review (or 4 weeks ago) to the exam, Monday-first weeks
    const first = Math.min(now - 27 * SR.DAY, ...st.log.map(e => e.t)), start = new Date(first); start.setHours(12, 0, 0, 0); start.setDate(start.getDate() - (start.getDay() + 6) % 7);
    const end = Math.max(now, o.examAt || now), max = Math.max(1, ...Object.values(hm)); let cells = '';
    const exD = o.examAt ? new Date(o.examAt) : null, examK = exD ? exD.getFullYear() * 10000 + (exD.getMonth() + 1) * 100 + exD.getDate() : 0;
    for (let t = start.getTime(); t <= end + SR.DAY; t += SR.DAY) {
      const d = new Date(t), k = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(), n = hm[k] || 0, lv = n ? Math.min(4, 1 + Math.floor(3 * n / max)) : 0;
      const ex = k === examK;
      cells += '<i class="hm l' + lv + (t > now ? ' fut' : '') + (ex ? ' exam' : '') + '" title="' + d.toDateString() + ': ' + n + '"></i>';
    }
    const fmax = Math.max(1, ...fc.map(x => x.n));
    const bars = fc.map(x => '<div class="fc"><span style="height:' + Math.round(100 * x.n / fmax) + '%"></span><small data-noi18n>' + (x.day % 100) + '</small><b data-noi18n>' + (x.n || '') + '</b></div>').join('');
    el.innerHTML = '<section class="rv st"><header class="rv-head"><button class="btn" data-rv="decks">' + UI.arrowHtml('back') + ' Decks</button><a class="btn" href="#browse">Browse</a></header><h2>Statistics</h2>' +
      '<div class="st-tiles"><div><b>' + sk.days + '</b><span>day streak</span>' + (sk.freezes ? '<small>' + sk.freezes + ' ❄ freeze</small>' : '') + '</div>' +
      '<div><b>' + (ret.pct == null ? '—' : ret.pct + '%') + '</b><span>true retention</span><small>' + ret.n + ' reviews</small></div>' +
      '<div><b>' + (ret7.pct == null ? '—' : ret7.pct + '%') + '</b><span>last 7 days</span></div>' +
      '<div><b>' + st.log.length + '</b><span>answers</span></div></div>' +
      '<p class="rv-counts"><span class="n-new">' + byState.new + ' New</span> · <span class="n-lrn">' + (byState.learning + byState.relearning) + ' Learning</span> · <span class="n-due">' + byState.review + ' Review</span></p>' +
      '<h3>Reviews per day</h3><div class="hm-grid">' + cells + '</div><p class="dk-legend">One freeze per week keeps the streak alive.</p>' +
      '<h3>Due cards until the exam</h3><div class="fc-row">' + bars + '</div></section>';
  }
  R.renderStats = renderStats;

  // ---------- browser: #browse (search he/en, flag, suspend, notes, add my own card) ----------
  let bq = '', bnote = null;
  function renderBrowse(target) {
    el = target || el; if (!el || !window.SRS) return;
    const st = load(), cs = allCards(st), hits = window.SRS.search(cs, bq, st.notes), TYPE = new Proxy({}, { get: (t, k) => (TY[k] ? TY[k][0] : String(k)) });
    const rows = hits.slice(0, 80).map(c => {
      const r = st.cards[c.id], fl = st.flags && st.flags[c.id], su = r && r.suspended, id = esc(c.id);
      return '<div class="br-row' + (su ? ' susp' : '') + '"><div class="br-txt"><small>' + TYPE[c.type] + (r && r.leech ? ' · <span class="chip leech">leech</span>' : '') + '</small><div>' + span(txt(c.front)) + '</div><div class="br-back">' + span(txt(c.back)) + '</div>' +
        (st.notes[c.id] ? '<div class="rv-note">✎ ' + span(st.notes[c.id]) + '</div>' : '') +
        (bnote === c.id ? '<textarea id="brNote" rows="3">' + esc(st.notes[c.id] || '') + '</textarea><button class="btn primary" data-rv="bnotesave" data-id="' + id + '">Save note</button>' : '') + '</div>' +
        '<div class="br-act"><button class="btn' + (fl ? ' on' : '') + '" data-rv="bflag" data-id="' + id + '" title="Flag" aria-pressed="' + !!fl + '">⚑</button>' +
        '<button class="btn' + (su ? ' on' : '') + '" data-rv="bsusp" data-id="' + id + '" title="Suspend" aria-pressed="' + !!su + '">⏸</button>' +
        '<button class="btn" data-rv="bnote" data-id="' + id + '" title="Note">✎</button></div></div>';
    }).join('');
    el.innerHTML = '<section class="rv br"><header class="rv-head"><button class="btn" data-rv="decks">' + UI.arrowHtml('back') + ' Decks</button><a class="btn" href="#stats">Statistics</a></header><h2>Browse cards</h2>' +
      '<input id="brQ" type="search" placeholder="Search (Hebrew or English)" value="' + esc(bq) + '" autocomplete="off">' +
      '<p class="dk-legend"><span data-noi18n>' + hits.length + '</span> cards' + (hits.length > 80 ? ' (first 80 shown)' : '') + '</p><div class="br-list">' + rows + '</div>' +
      '<h3>Add my own card</h3><div class="br-add"><textarea id="brF" rows="2" placeholder="Front"></textarea><textarea id="brB" rows="2" placeholder="Back side"></textarea><button class="btn primary" data-rv="badd">Add card</button></div></section>';
    const q = el.querySelector && el.querySelector('#brQ');
    if (q && q.addEventListener) q.addEventListener('input', () => { bq = q.value; const pos = q.selectionStart; renderBrowse(); const q2 = el.querySelector('#brQ'); if (q2) { q2.focus(); try { q2.setSelectionRange(pos, pos); } catch (e) { /* ok */ } } });
  }
  function browseClick(t, ds) {
    const st = load(), id = ds.id, val = s => { const n = el.querySelector && el.querySelector(s); return n ? String(n.value || '').trim() : ''; };
    if (ds.rv === 'bflag') { st.flags = st.flags || {}; if (st.flags[id]) delete st.flags[id]; else st.flags[id] = 1; }
    else if (ds.rv === 'bsusp') { const r = Object.assign(window.SRS.newCard(), st.cards[id] || {}); r.suspended = !r.suspended; r.suspAt = Date.now(); st.cards[id] = r; } // suspAt: the later toggle wins a merge (C14)
    else if (ds.rv === 'bnote') { bnote = bnote === id ? null : id; renderBrowse(); return true; }
    else if (ds.rv === 'bnotesave') { const v = val('#brNote'); if (v) st.notes[id] = v.slice(0, 2000); else delete st.notes[id]; bnote = null; }
    else if (ds.rv === 'badd') { const f = val('#brF'), b = val('#brB'); if (!f || !b) return true; st.mine = (st.mine || []).concat([{ id: Date.now().toString(36), front: f.slice(0, 1000), back: b.slice(0, 2000) }]); }
    else if (ds.rv === 'decks') { location.hash = 'decks'; return true; }
    else return false;
    save(st); renderBrowse(); return true;
  }
  // ---------- quiz → SRS (one grade everywhere). steps = quiz.js cur.steps [{ok, conf}] ----------
  // any wrong step → Again; all right → the least confident step decides (guess/think → Hard, sure → Easy, else Good)
  R.quizGrade = steps => {
    steps = steps || []; if (!steps.length || steps.some(s => !s.ok)) return 1;
    const rank = { guess: 0, think: 1, sure: 2 }, low = steps.reduce((m, s) => (rank[s.conf] != null && rank[s.conf] < rank[m] ? s.conf : m), 'sure');
    return window.SRS.gradeFromQuiz(true, steps.some(s => !s.conf) ? null : low);
  };
  R.fromQuiz = function (qid, steps, now) {
    if (!window.SRS || !A || !qid) return null;
    const st = load(), id = 'q:' + qid; now = now || Date.now(); allCards(st);
    const o = settings(st), g = R.quizGrade(steps), card = byId[id];
    const r = window.SRS.answer(st.cards[id], g, now, Object.assign({ id, high: card && card.hy, load: window.SRS.loadMap(st.cards, o) }, o));
    st.cards[id] = r.card; st.log = st.log.concat([Object.assign(r.log, { src: 'quiz' })]).slice(-20000); save(st);
    return { grade: g, card: r.card };
  };
  R.renderBrowse = renderBrowse; R.browseClick = browseClick;
  R.setQuery = q => { bq = q || ''; };

  R.init = function () {
    A = window.ECGApp; const U = window.ECGUI; if (!A || !U || !U.registerRoute) return false;
    U.registerRoute('review', render, { click, key, label: 'Review', advanced: true });
    U.registerRoute('decks', renderDecks, { label: 'Decks', click });
    U.registerRoute('drill', renderDrill, { click: drillClick, label: 'Drill', advanced: true });
    U.registerRoute('stats', renderStats, { click: (t, ds) => (ds.rv === 'decks' ? ((location.hash = 'decks'), true) : false), label: 'Statistics', advanced: true });
    U.registerRoute('browse', renderBrowse, { click: browseClick, label: 'Browse', advanced: true });
    if (U.registerHomeCard) U.registerHomeCard('l1-today', homeCard, 5);
    return true;
  };
  if (window.ECGApp && window.ECGUI && window.ECGUI.registerRoute) R.init();
})();
