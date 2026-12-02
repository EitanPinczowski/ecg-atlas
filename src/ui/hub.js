/* Learn list (#learn) and the condition hub (the 5-step row at the top of every Atlas page).
   Learning loop per condition: 1 see (tracing + checklist) -> 2 story -> 3 memorise (its cards: #review-cond-<id>)
   -> 4 apply (its questions) -> 5 do not confuse with (its look-alikes). One "next step" button follows the state.
   Progress comes from the existing stores: 'seen' (opened), 'storyDone' (story reached its last frame), ECGReview (cards),
   ECGQuiz attempts (questions). Nothing here is stored on its own. */
(function () {
  'use strict';
  const UI = { arrowHtml: (k, c) => (window.ECGUI && window.ECGUI.arrowHtml ? window.ECGUI.arrowHtml(k, c) : ''), arrow: (k, c) => (window.ECGUI && window.ECGUI.arrow ? window.ECGUI.arrow(k, c) : ''), bidi: (s, f) => (window.ECGUI && window.ECGUI.bidi ? window.ECGUI.bidi(s, f) : String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m])), dirAttr: () => (window.ECGUI && window.ECGUI.dirAttr ? window.ECGUI.dirAttr() : '') }; // tolerate pages where app.js did not run
  const A = window.ECGApp; if (!A) return;
  const { COND, ORDER, esc, store } = A;
  const H = window.ECGHub = {};
  const $ = (s, el) => (el || document).querySelector(s);
  const he = () => A.S.lang === 'he';
  const P2 = (en, hb) => (he() ? hb : en);
  const QS = () => (window.ECG_DATA && ECG_DATA.questions) || [];
  const cn = id => (COND[id] ? (he() ? COND[id].names.he || COND[id].names.en : COND[id].names.en) : id);
  const cnOther = id => (COND[id] ? (he() ? COND[id].names.en : COND[id].names.he || '') : '');
  const YL = { High: ['High yield', 'תשואה גבוהה'], Med: ['Medium yield', 'תשואה בינונית'], Low: ['Low yield', 'תשואה נמוכה'] };
  const ylabel = l => P2(YL[l][0], YL[l][1]);
  const catName = k => { const c = (A.CATS || []).find(x => x[0] === k); return c ? (he() ? c[2] : c[1]) : k; };

  // ---------- order by exam weight: yield (High, Med, Low), then subject (the order of the subject strip) ----------
  const YR = { High: 0, Med: 1, Low: 2 };
  const CATI = () => (A.CATS || []).map(c => c[0]);
  H.order = () => { const ci = CATI(); return ORDER.slice().sort((a, b) => YR[COND[a].examYield.level] - YR[COND[b].examYield.level] || ci.indexOf(COND[a].category) - ci.indexOf(COND[b].category) || ORDER.indexOf(a) - ORDER.indexOf(b)); };

  // ---------- progress ----------
  const R = () => window.ECGReview;
  const Q = () => window.ECGQuiz;
  const cardsOf = (cs, id) => cs.filter(c => R().inCond(c, id));
  function attempted() { // question id -> true, for every question she has answered at least once
    const m = {}; try { for (const a of (Q()._db().attempts || [])) m[a.qid] = true; } catch (e) { /* no quiz yet */ }
    return m;
  }
  const qsOf = id => QS().filter(q => (q.conditions || []).includes(id));
  // light version for the Learn list: three booleans per condition
  H.dots = () => {
    const seen = store.get('seen', {}) || {}, out = {}, at = attempted(), cstate = {};
    try { const st = R().load(), cs = R().allCards(); for (const c of cs) if (R().inCond(c, c.cond)) { const r = st.cards[c.id]; if (r && r.state !== 'new') cstate[c.cond] = true; } } catch (e) { /* no review engine */ }
    for (const id of ORDER) out[id] = { seen: !!seen[id], cards: !!cstate[id], qs: qsOf(id).some(q => at[q.id]) };
    return out;
  };
  // full progress of one condition
  H.progress = id => {
    const seen = !!(store.get('seen', {}) || {})[id];
    const has = !!(window.ECGStory && ECGStory.has(id)), sdone = !!(store.get('storyDone', {}) || {})[id];
    let total = 0, seenN = 0, open = { new: 0, learning: 0, review: 0 };
    try { const st = R().load(), cs = cardsOf(R().allCards(), id); total = cs.length; seenN = cs.filter(c => st.cards[c.id] && st.cards[c.id].state !== 'new').length; open = R().counts('cond-' + id, Date.now()); } catch (e) { /* no review engine */ }
    const at = attempted(), qs = qsOf(id), answered = qs.filter(q => at[q.id]).length;
    return {
      seen, story: { has, done: sdone },
      cards: { total, seen: seenN, open, todo: open.new + open.learning + open.review, done: total === 0 || open.new === 0 },
      qs: { n: qs.length, answered, done: qs.length === 0 || answered >= qs.length },
      alike: (COND[id].lookAlikes || []).filter(l => COND[l.id] && l.id !== id).slice(0, 3)
    };
  };
  // the next condition to open: the first one in exam-weight order she has not opened; after all were opened, the first with no card or question yet
  H.nextCond = from => {
    if (!from && A.nextNewCondition) { const id = A.nextNewCondition(Date.now(), true); if (id) return id; } // the same picker as Today's "one new condition" (weakest subject first)
    const ord = H.order(), d = H.dots(), i0 = from ? ord.indexOf(from) : -1, rot = ord.slice(i0 + 1).concat(ord.slice(0, Math.max(0, i0 + 1)));
    const pick = f => rot.find(id => id !== from && f(d[id]));
    return pick(x => !x.seen) || pick(x => !x.cards) || pick(x => !x.qs) || null;
  };
  H.nextStep = id => {
    const p = H.progress(id);
    if (p.story.has && !p.story.done) return { k: 'story', href: '#story-' + id, label: P2('Watch how it happens', 'לראות איך זה קורה') };
    if (p.cards.total && !p.cards.done) return { k: 'cards', href: '#review-cond-' + id, label: P2('Memorise: ' + p.cards.todo + ' cards', 'לשנן: ' + p.cards.todo + ' כרטיסים') };
    if (p.qs.n && !p.qs.done) { const n = p.qs.n - p.qs.answered; return { k: 'quiz', act: 'quiz', label: P2('Apply: ' + n + ' questions', 'ליישם: ' + n + ' ' + (n === 1 ? 'שאלה' : 'שאלות')) }; }
    const nx = H.nextCond(id);
    return nx ? { k: 'next', href: '#atlas-' + nx, label: P2('Next condition: ' + cn(nx), 'המצב הבא: ' + cn(nx)) } : { k: 'done', href: '#learn', label: P2('All conditions opened: back to the list', 'פתחת את כל המצבים: חזרה לרשימה') };
  };

  // ---------- the hub on the Atlas page ----------
  const firstSentence = s => { s = String(s || ''); const m = s.match(/^.{20,150}?[.;](?=\s|$)/); return m ? m[0] : s.length > 150 ? s.slice(0, 147) + '…' : s; };
  H.panelHtml = id => {
    const p = H.progress(id), nx = H.nextStep(id), c = COND[id];
    const step = (n, key, label, sub, o) => { o = o || {};
      const inner = `<span class="hs-n" aria-hidden="true">${n}</span><span class="hs-t">${label}</span><small class="hs-s">${sub}</small>`;
      const cls = 'hs' + (o.done ? ' done' : '') + (o.on ? ' on' : '') + (o.off ? ' off' : '');
      const tag = o.href ? `<a class="${cls}" href="${o.href}" data-hubstep="${key}">${inner}</a>` : `<button type="button" class="${cls}" data-hub="${key}"${o.off ? ' disabled' : ''}>${inner}</button>`;
      return `<li>${tag}</li>`; };
    const steps = [
      step(1, 'see', P2('See', 'לראות'), P2('Opened ✓', 'נפתח ✓'), { done: true, on: true }),
      p.story.has ? step(2, 'story', P2('Story', 'סיפור'), p.story.done ? P2('Watched ✓', 'נצפה ✓') : P2('Not watched', 'טרם נצפה'), { href: '#story-' + id, done: p.story.done }) : '',
      step(3, 'cards', P2('Memorise', 'לשנן'), p.cards.total ? P2(p.cards.seen + '/' + p.cards.total + ' cards seen', p.cards.seen + '/' + p.cards.total + ' כרטיסים') : P2('No cards', 'אין כרטיסים'), { href: p.cards.total ? '#review-cond-' + id : '', off: !p.cards.total, done: p.cards.total > 0 && p.cards.seen >= p.cards.total }),
      step(4, 'quiz', P2('Apply', 'ליישם'), p.qs.n ? P2(p.qs.answered + '/' + p.qs.n + ' answered', p.qs.answered + '/' + p.qs.n + ' נענו') : P2('No questions yet', 'אין עדיין שאלות'), { off: !p.qs.n, done: p.qs.n > 0 && p.qs.answered >= p.qs.n }),
      step(5, 'alike', P2('Do not confuse with', 'לא להתבלבל עם'), p.alike.length ? P2(p.alike.length + ' look-alikes', p.alike.length + ' דומים') : '–', { off: !p.alike.length })
    ].join('');
    const nextBtn = nx.href ? `<a class="btn primary hub-next" href="${nx.href}" data-hubnext="${nx.k}">▶ ${P2('Next step', 'הצעד הבא')}: ${esc(nx.label)}</a>` : `<button type="button" class="btn primary hub-next" data-hub="quiz" data-hubnext="${nx.k}">▶ ${P2('Next step', 'הצעד הבא')}: ${esc(nx.label)}</button>`;
    const alike = p.alike.length ? `<details class="hub-alike" id="hubAlike"><summary>${P2('5 · Do not confuse with', '5 · לא להתבלבל עם')}</summary><div class="hub-pairs">${p.alike.map(l => `<div class="hub-pair">
        <div class="hp-cols"><a class="hp-a" href="#atlas-${id}">${esc(cn(id))}</a><span aria-hidden="true">≠</span><a class="hp-b" href="#atlas-${l.id}">${esc(cn(l.id))}</a></div>
        ${he() && l.he ? `<p class="hp-tell" lang="he" dir="rtl">${UI.bidi(firstSentence(l.he), true)}</p>` : `<p class="hp-tell" lang="en" dir="ltr">${esc(firstSentence(l.tell))}</p>`}
        <div class="hub-links"><a class="linkbtn" href="#traps-${id}_vs_${l.id}">${P2('Compare the two tracings', 'להשוות את שני האק״גים')}</a><a class="linkbtn hp-duel" href="#quiz-duel-${id}_vs_${l.id}" data-hubduel="${l.id}">${P2('Duel: which one is which?', 'דו-קרב: מי מהם מי?')}</a></div></div>`).join('')}</div></details>` : '';
    return `<nav class="hub" aria-label="${P2('Learning path for this condition', 'מסלול הלמידה של המצב')}">
      <div class="hub-top"><a class="linkbtn" href="#learn">${UI.arrowHtml('back')} ${P2('All conditions', 'כל המצבים')}</a></div>
      <ol class="hub-steps">${steps}</ol>${nextBtn}${alike}</nav>`;
  };

  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-hub]'); if (!b || b.disabled) return;
    const k = b.dataset.hub, id = A.S.id;
    if (k === 'see') { const w = $('#atlasView'); if (w && w.scrollIntoView) w.scrollIntoView({ block: 'start' }); }
    else if (k === 'quiz') { if (Q() && Q().start) Q().start('practice', { cat: '', cond: b.dataset.id || id, len: 0 }); }
    else if (k === 'alike') { const d = $('#hubAlike'); if (d) { d.open = true; d.scrollIntoView({ block: 'nearest' }); } }
    else if (k === 'quiz-cond') { if (Q() && Q().start) Q().start('practice', { cat: '', cond: b.dataset.id, len: 0 }); }
    else return;
    e.preventDefault();
  });

  // links shown when a cards session or a quiz session of one condition ends: the way back and on
  H.afterHtml = (id, from) => {
    if (!COND[id]) return '';
    const p = H.progress(id), seg = [], n = p.cards.todo || p.cards.total;
    if (from === 'story' && p.cards.total) seg.push(`<a class="btn primary" href="#review-cond-${id}" data-hubnext="cards">${P2('Memorise: ' + n + ' cards', 'לשנן: ' + n + ' כרטיסים')}</a>`);
    if (from === 'cards' && p.qs.n) seg.push(`<button type="button" class="btn primary" data-hub="quiz-cond" data-id="${id}">${P2('Apply: questions on this condition', 'ליישם: שאלות על המצב')}</button>`);
    seg.push(`<a class="btn${seg.length ? '' : ' primary'}" href="#atlas-${id}">${P2('Back to ' + cn(id), 'חזרה לדף ' + cn(id))}</a>`);
    if (from === 'quiz' || (from === 'cards' && !p.qs.n)) { const nx = H.nextCond(id); if (nx) seg.push(`<a class="btn" href="#atlas-${nx}">${P2('Next condition: ' + cn(nx), 'המצב הבא: ' + cn(nx))}</a>`); }
    return `<div class="seg hub-after">${seg.join('')}</div>`;
  };

  // ---------- Learn list ----------
  let q = '';
  const DOTN = [['Opened', 'נפתח'], ['Cards', 'כרטיסים'], ['Questions', 'שאלות']];
  function dotsHtml(d) {
    const on = [d.seen, d.cards, d.qs], lab = on.map((v, i) => P2(DOTN[i][0], DOTN[i][1]) + (v ? ' ✓' : ''));
    return `<span class="lrn-dots" role="img" aria-label="${esc(lab.join(', '))}">${on.map((v, i) => `<i class="dot${v ? ' on' : ''}" title="${esc(lab[i])}"></i>`).join('')}</span>`;
  }
  function listHtml() {
    const d = H.dots(), hits = q.trim() ? new Set(A.searchIds(q) || []) : null, ord = H.order().filter(id => !hits || hits.has(id));
    if (!ord.length) return `<p class="legend">${P2('No match. Try English, Hebrew or an abbreviation (WPW, LBBB…).', 'אין התאמה. אפשר באנגלית, בעברית או בקיצור (WPW, LBBB…).')}</p>`;
    let out = '', cur = '';
    // her weakest subject's group comes first and is marked (not while searching)
    const wk = !hits && window.ECGQuizCore && A.weakCat ? A.weakCat() : null, first = wk ? ord.filter(id => COND[id].category === wk) : [];
    const seq = first.length ? first.concat(ord.filter(id => COND[id].category !== wk)) : ord;
    for (const id of seq) {
      const y = first.length && COND[id].category === wk ? 'weak' : COND[id].examYield.level;
      if (y !== cur) { if (cur) out += '</ul>'; cur = y; out += y === 'weak' ? `<h2 class="sec lrn-h lrn-weak" data-weak-group="${esc(wk)}">${P2('Your weakest subject: ' + catName(wk), 'הנושא החלש שלך: ' + catName(wk))}</h2><ul class="lrn-list">` : `<h2 class="sec lrn-h">${esc(ylabel(y))}</h2><ul class="lrn-list">`; }
      out += `<li><a class="lrn-row" href="#atlas-${id}" data-cond-row="${id}"><span class="lrn-name">${esc(cn(id))}<small lang="${he() ? 'en' : 'he'}">${esc(cnOther(id))}</small></span><span class="lrn-sub">${esc(catName(COND[id].category))}</span>${dotsHtml(d[id])}</a></li>`;
    }
    return out + '</ul>';
  }
  function nextLine() {
    const nx = H.nextCond(null); if (!nx) return `<p class="lrn-next">${P2('You opened every condition. Review the cards and questions of the ones with empty dots.', 'פתחת את כל המצבים. חזרי לכרטיסים ולשאלות במצבים עם עיגולים ריקים.')}</p>`;
    const dd = H.dots()[nx], why = !dd.seen ? P2('not opened yet', 'ממתין') : !dd.cards ? P2('no cards yet', 'עוד בלי כרטיסים') : P2('no questions yet', 'עוד בלי שאלות');
    return `<a class="btn primary lrn-next" href="#atlas-${nx}">▶ ${P2('Next condition', 'המצב הבא')}: ${esc(cn(nx))} <small>(${esc(ylabel(COND[nx].examYield.level))}, ${why})</small></a>`;
  }
  function render(el) {
    el = el || $('#pageView');
    el.innerHTML = `<section class="lrn"><header class="lrn-head"><h1>${P2('Learn', 'ללמוד')}</h1>
      <input type="search" id="lrnQ" value="${esc(q)}" placeholder="${P2('Search: name, Hebrew term, abbreviation…', 'חיפוש: שם, מונח בעברית, קיצור…')}" aria-label="${P2('Search conditions', 'חיפוש מצבים')}" autocomplete="off" data-noi18n></header>
      <div id="lrnNext">${nextLine()}</div>
      <p class="legend lrn-key"><i class="dot on"></i> ${P2('opened', 'נפתח')} · <i class="dot on"></i> ${P2('some cards reviewed', 'כרטיסים נסקרו')} · <i class="dot on"></i> ${P2('some questions answered', 'שאלות נענו')} <span>(${P2('in this order', 'לפי הסדר הזה')})</span></p>
      <div id="lrnList">${listHtml()}</div></section>`;
  }
  document.addEventListener('input', e => { if (e.target.id === 'lrnQ') { q = e.target.value; const l = $('#lrnList'); if (l) l.innerHTML = listHtml(); } });
  H.render = render;

  H.init = function () {
    const U = window.ECGUI; if (!U || !U.registerRoute) return false;
    U.registerRoute('learn', render, { label: 'Learn', click: () => false });
    return true;
  };
  H.init();
})();
