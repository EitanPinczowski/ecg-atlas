/* Review screen (the Anki loop): #review[-<deck>]. Front → Show answer (Space/tap) → back → Again/Hard/Good/Easy
   with next-interval labels; keys 1–4, Z undo; swipe left = Again, right = Good, up = Easy.
   State lives in store 'srs' = {cards:{id:rec}, log:[], undo:[], notes:{}, mine:[], settings:{}}. Needs window.SRS (src/srs.js). */
(function () {
  'use strict';
  const R = window.ECGReview = window.ECGReview || {};
  let A, list = null, byId = {}, cur = null, shown = false, deck = 'all', seed = 1, el = null;

  const S0 = () => ({ cards: {}, log: [], undo: [], notes: {}, mine: [], flags: {}, settings: {} });
  function load() { const s = Object.assign(S0(), A.store.get('srs', null) || {}); return s; }
  function save(s) { A.store.set('srs', s); }
  R.load = () => (A ? load() : S0()); R.save = s => A && save(s);
  const lang = () => (A && A.S.lang) || 'en';
  const txt = o => (o ? (lang() === 'he' ? o.he || o.en : o.en || o.he) || '' : '');
  const esc = s => (A && A.esc ? A.esc(String(s)) : String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]));
  const isHe = s => /[֐-׿]/.test(s);
  const span = s => '<span' + (isHe(s) ? ' class="he" lang="he" dir="rtl"' : ' data-noi18n') + '>' + esc(s) + '</span>';

  function settings(st) {
    const ex = A.store.get('examDate', null), o = Object.assign({}, st.settings || {});
    if (ex) o.examAt = new Date(ex + 'T08:00:00').getTime();
    return o;
  }
  function allCards(st) {
    if (!list) { const D = window.ECG_DATA || {}; list = window.SRS.cards({ conditions: D.conditions, questions: D.questions }); }
    const mine = (st.mine || []).map(m => ({ id: 'mine:' + m.id, type: 'mine', cond: null, cat: 'mine', hy: false, front: { en: m.front, he: m.front }, back: { en: m.back, he: m.back }, src: [] }));
    const out = list.concat(mine); byId = {}; out.forEach(c => (byId[c.id] = c)); return out;
  }
  R.allCards = () => allCards(load());
  R.byId = id => byId[id];

  function pick(st, now) {
    const o = settings(st), cs = allCards(st);
    if (deck === 'cram') {
      const c = window.SRS.cramQueue(cs.map(x => x.id), st.cards, now, id => byId[id] && byId[id].hy);
      return { q: { learning: [], review: c, new: [], next: c[0] || null, counts: { new: 0, learning: 0, review: c.length } }, o };
    }
    const ids = window.SRS.deckIds(cs, deck, st.cards, now, o).filter(id => !(st.cards[id] && st.cards[id].suspended));
    return { q: window.SRS.queue(ids, st.cards, st.log, now, o), o };
  }
  let leechNote = null;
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

  function quizBack(card) {
    const q = ((window.ECG_DATA || {}).questions || []).find(x => x.id === card.qid); if (!q) return '';
    return (q.steps || []).map(s => { const ok = (s.options || []).find(o => o.correct); if (!ok) return '';
      return '<p><b>' + span(txt(s.ask)) + '</b><br>' + span(ok.text) + (ok.why ? '<br><small>' + span(ok.why) + '</small>' : '') + '</p>'; }).join('');
  }
  const srcHtml = c => (c.src && c.src.length ? '<div class="rv-src">' + c.src.map(s => '<span class="chip" data-noi18n>' + esc(s) + '</span>').join(' ') + '</div>' : '') +
    (c.external ? '<div class="rv-src"><span class="chip ext">external</span></div>' : '');

  function render(target, sub) {
    el = target || el; if (!el) return;
    if (sub !== undefined) deck = sub || 'all';
    if (!window.SRS) { el.innerHTML = '<section class="rv"><p>Study engine not loaded.</p></section>'; return; }
    const st = load(), now = Date.now(), { q, o } = pick(st, now);
    const id = shown && cur && byId[cur] ? cur : q.next;
    if (id !== cur) { cur = id; shown = false; seed = (Math.random() * 1e9) | 0; }
    const counts = '<div class="rv-counts"><span class="n-new" title="New">' + q.counts.new + '</span> <span class="n-lrn" title="Learning">' + q.counts.learning + '</span> <span class="n-due" title="Due">' + q.counts.review + '</span></div>';
    let head = '<header class="rv-head"><button class="btn" data-rv="decks">← Decks</button>' + counts + '<button class="btn" data-rv="undo"' + (st.undo.length ? '' : ' disabled') + ' title="Undo (Z)">↶ Undo</button></header>';
    if (deck === 'cram') head += '<p class="dk-note">Cram mode: everything you have seen, weakest first. Answers still update the schedule.</p>';
    if (leechNote && byId[leechNote]) {
      const lc = byId[leechNote];
      head += '<div class="rv-leech" role="status"><b>Leech:</b> <span>this card has been forgotten 6 times. Re-read the Atlas page, then contrast it with its look-alikes.</span><div>' +
        (lc.cond ? '<button class="btn" data-rv="leechAtlas">Open Atlas page</button> <button class="btn primary" data-rv="drill">Contrast drill (4)</button> ' : '') + '<button class="btn" data-rv="leechOk">Continue</button></div></div>';
    }
    if (!cur) {
      const later = q.learning.length ? '<p>Learning cards are waiting; come back in a few minutes.</p>' : '';
      el.innerHTML = '<section class="rv">' + head + '<div class="rv-card rv-done"><h2>Congratulations! You have finished this deck for now.</h2>' + later + '</div></section>'; return;
    }
    const card = byId[cur], rec = st.cards[cur] || window.SRS.newCard();
    const tracing = card.type === 'ecg' || card.type === 'occl' ? '<canvas id="rvCv" class="rv-cv" aria-label="ECG tracing"></canvas>' : '';
    let body = '<div class="rv-front">' + (card.type === 'cloze' || card.type === 'term' || card.type === 'mine' ? '<div class="rv-big">' + span(txt(card.front)) + '</div>' : '<p>' + span(txt(card.front)) + '</p>') + '</div>' + tracing;
    let foot;
    if (!shown) foot = '<button class="btn primary rv-show" data-rv="show">Show answer</button>';
    else {
      const back = card.type === 'quiz' ? quizBack(card) : '<div class="rv-big">' + span(txt(card.back)) + '</div>';
      const note = st.notes && st.notes[cur] ? '<div class="rv-note">✎ ' + span(st.notes[cur]) + '</div>' : '';
      const atlas = card.cond ? ' <button class="btn" data-rv="atlas">Open in Atlas</button>' : '';
      body += '<hr><div class="rv-back">' + back + note + srcHtml(card) + atlas + '</div>';
      const pv = window.SRS.preview(rec, now, Object.assign({ id: cur, high: card.hy }, o));
      const names = ['Again', 'Hard', 'Good', 'Easy'];
      foot = '<div class="rv-grades">' + pv.map(p => '<button class="btn rv-g g' + p.g + '" data-rv="grade" data-g="' + p.g + '"><small data-noi18n>' + esc(p.label) + '</small><span>' + names[p.g - 1] + '</span></button>').join('') + '</div>';
    }
    const tag = (rec.leech ? '<span class="chip leech">leech</span> ' : '') + (st.flags && st.flags[cur] ? '<span class="chip">⚑</span>' : '');
    el.innerHTML = '<section class="rv">' + head + '<article class="rv-card" id="rvCard" tabindex="0">' + tag + body + '</article><footer class="rv-foot">' + foot + '</footer></section>';
    if (tracing) drawEcg(card, shown);
    bindSwipe(el.querySelector('#rvCard'));
  }

  function grade(g) {
    if (!cur || !shown) return;
    const st = load(), now = Date.now(), o = settings(st), card = byId[cur];
    const load_ = window.SRS.loadMap(st.cards, o);
    const r = window.SRS.answer(st.cards[cur], g, now, Object.assign({ id: cur, high: card && card.hy, load: load_ }, o));
    st.undo = window.SRS.pushUndo(st.undo, cur, r.prev, st.log.length);
    st.cards[cur] = r.card; st.log = st.log.concat([r.log]).slice(-20000); save(st);
    if (r.card.leech && !r.prev.leech) leechNote = cur;
    if (R.onAnswer) try { R.onAnswer(cur, g, r); } catch (e) { /* hook errors never block reviewing */ }
    cur = null; shown = false; render();
  }
  function undo() {
    const st = load(), u = window.SRS.undo(st.cards, st.log, st.undo); if (!u) return;
    st.cards = u.cards; st.log = u.log; st.undo = u.stack; save(st); cur = u.id; shown = false; seed = (Math.random() * 1e9) | 0; render();
  }
  R.grade = grade; R.undo = undo;

  function show() { if (cur && !shown) { shown = true; render(); } }
  function bindSwipe(node) {
    if (!node) return; let x0 = null, y0 = 0;
    node.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; x0 = e.clientX; y0 = e.clientY; });
    node.addEventListener('pointerup', e => {
      if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 60) { if (!shown) show(); return; }
      if (!shown) { show(); return; }
      if (Math.abs(dx) > Math.abs(dy)) grade(dx < 0 ? 1 : 3); else if (dy < 0) grade(4);
    });
    node.addEventListener('click', e => { if (!shown && !e.target.closest('button')) show(); });
  }
  function click(t, ds) {
    if (!ds.rv) return false;
    if (ds.rv === 'show') show(); else if (ds.rv === 'grade') grade(+ds.g); else if (ds.rv === 'undo') undo();
    else if (ds.rv === 'decks') location.hash = 'decks';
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
  function deckList() {
    const cats = (A.CATS || []).map(c => [c[0], c[1], c[2]]);
    const st = load(); if ((st.mine || []).length) cats.push(['mine', 'My cards', 'הכרטיסים שלי']);
    return { filtered: FILTERED, cats };
  }
  R.deckList = () => deckList();
  const cnt = c => '<span class="rv-counts"><span class="n-new">' + c.new + '</span> <span class="n-lrn">' + c.learning + '</span> <span class="n-due">' + c.review + '</span></span>';
  const label = d => (lang() === 'he' ? '<span class="he" lang="he">' + esc(d[2]) + '</span>' : esc(d[1]));
  function renderDecks(target) {
    el = target || el; if (!el) return;
    if (!window.SRS) { el.innerHTML = '<section class="rv"><p>Study engine not loaded.</p></section>'; return; }
    const now = Date.now(), L = deckList();
    const row = d => { const c = R.counts(d[0], now); return '<a class="dk-row" href="#review-' + d[0] + '"><span class="dk-name">' + label(d) + '</span>' + cnt(c) + '</a>'; };
    const noNew = !window.SRS.isNewAllowed(now, settings(load()));
    el.innerHTML = '<section class="rv dk"><h2>Decks</h2><div class="dk-legend"><span class="n-new">New</span> · <span class="n-lrn">Learning</span> · <span class="n-due">Due</span></div>' +
      (noNew ? '<p class="dk-note">Last days before the exam: reviews only, no new cards.</p>' : '') +
      '<div class="dk-list">' + (window.SRS.isCram(now, settings(load())) ? [['cram', 'Cram (last 3 days)', 'שינון אחרון (3 ימים)']] : []).concat(L.filtered).map(row).join('') + '</div><h3>By category</h3><div class="dk-list">' + L.cats.map(row).join('') + '</div></section>';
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
    el.innerHTML = '<section class="rv dr"><header class="rv-head"><button class="btn" data-rv="decks">← Decks</button></header><h2>Which one is <span>' + span(cname(drill.target)) + '</span>?</h2>' +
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

  R.init = function () {
    A = window.ECGApp; const U = window.ECGUI; if (!A || !U || !U.registerRoute) return false;
    U.registerRoute('review', render, { click, key, label: 'Review', advanced: true });
    U.registerRoute('decks', renderDecks, { label: 'Decks' });
    U.registerRoute('drill', renderDrill, { click: drillClick, label: 'Drill', advanced: true });
    if (U.registerHomeCard) U.registerHomeCard('l1-today', homeCard, 5);
    return true;
  };
  if (window.ECGApp && window.ECGUI && window.ECGUI.registerRoute) R.init();
})();
