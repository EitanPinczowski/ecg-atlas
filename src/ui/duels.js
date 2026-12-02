/* Look-alike duels (#quiz-duel, or #quiz-duel-<a>_vs_<b> for one pair): two tracings side by side (stacked on a phone), "which of them is X?".
   Pairs: first the ones she confuses most (tracker confusion matrix, pairs she missed in earlier duels, the conditions in her open mistakes),
   then the High-yield look-alike pairs of the condition data. After each answer: the one-line "tell" from the data, the names, the leads the
   renderer frames, and links to both hubs. Session = 8 duels (4 for a single pair), then a summary of the pairs still confused.
   Duel misses are kept in their own store (ecg.duels), not in "My mistakes": a 50/50 guess would flood that list.
   Pure helpers are exported for Node tests; the screen registers itself through ECGQuiz.registerMode. */
(function (root) {
  'use strict';
  const mk = () => (typeof module !== 'undefined' && module.exports ? require('./mock.js') : root.ECGMock); // lazy: mock.js loads after this file in the browser
  const N_DUELS = 8, N_PAIR = 4;

  // ---------------- pure ----------------
  const pkey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
  const lvl = c => (c && c.examYield && c.examYield.level) || '';
  const YW = { High: 1, Med: 0.5, Low: 0.2 };
  /* o = {conds: [{id, lookAlikes:[{id, tell}], examYield, category}], confusion: {true:{chosen:n}}, duelMiss: {'a|b': {n, wrong}}, mistakeConds: [id], n, rnd}
     -> [{a, b, src: 'confusion' | 'duel' | 'mistake' | 'yield', score}] best first; distinct pairs; fewer than n only when the data has fewer pairs */
  function pickPairs(o) {
    const r = o.rnd || Math.random, n = o.n || N_DUELS, by = Object.fromEntries(o.conds.map(c => [c.id, c])), sc = {};
    const ok = (a, b) => a !== b && by[a] && by[b] && !mk().sameFamily(a, b);
    const add = (a, b, w, src) => { if (!ok(a, b)) return; const k = pkey(a, b), e = sc[k] || (sc[k] = { a: a < b ? a : b, b: a < b ? b : a, score: 0, src: {} }); e.score += w; e.src[src] = true; };
    for (const [t, row] of Object.entries(o.confusion || {})) for (const [c, k] of Object.entries(row || {})) add(t, c, 10 * k, 'confusion');
    for (const [k, v] of Object.entries(o.duelMiss || {})) { const [a, b] = k.split('|'); if (v && v.wrong) add(a, b, 8 * v.wrong, 'duel'); }
    for (const id of o.mistakeConds || []) ((by[id] && by[id].lookAlikes) || []).slice(0, 2).forEach(l => add(id, l.id, 3, 'mistake'));
    for (const c of o.conds) for (const l of c.lookAlikes || []) add(c.id, l.id, Math.max(YW[lvl(c)] || 0.2, YW[lvl(by[l.id])] || 0.2) + 0.45 * r(), 'yield');
    const src = e => (e.src.confusion ? 'confusion' : e.src.duel ? 'duel' : e.src.mistake ? 'mistake' : 'yield');
    const list = Object.values(sc).sort((x, y) => y.score - x.score || (x.a + x.b < y.a + y.b ? -1 : 1)).slice(0, n);
    return list.map(e => ({ a: e.a, b: e.b, src: src(e), score: e.score }));
  }
  // the tell about `y` as written on `x`'s look-alike list (it describes y's feature), or ''
  function tellOf(by, x, y, he) { const l = ((by[x] && by[x].lookAlikes) || []).find(z => z.id === y); return l && l.tell ? (he && l.he ? l.he : l.tell) : ''; }
  // one duel: which side is which, which condition she is asked about
  function makeDuel(p, r, seed) { const swap = r() < 0.5, ask = r() < 0.5 ? p.a : p.b; return { a: p.a, b: p.b, src: p.src, left: swap ? p.b : p.a, right: swap ? p.a : p.b, ask, seedL: seed(), seedR: seed(), pick: null }; }

  const api = { N_DUELS, N_PAIR, pickPairs, pkey, tellOf, makeDuel };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.ECGDuels = Object.assign(api, { _cur: () => (DU && DU.items[DU.i]) || null });

  // ---------------- screen ----------------
  const UI = { arrowHtml: (k, c) => (root.ECGUI && root.ECGUI.arrowHtml ? root.ECGUI.arrowHtml(k, c) : ''), bidi: (s, f) => (root.ECGUI && root.ECGUI.bidi ? root.ECGUI.bidi(s, f) : String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m])) };
  let A, QC, DU = null, view = null;
  const he = () => A.S.lang === 'he';
  const P2 = (en, hb) => (he() ? hb : en);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);
  const bd = s => UI.bidi(s, he());
  const cname = id => (A.cname || A.name)(id);
  const seedNow = () => 1 + Math.floor(Math.random() * 999999);
  const TAG = () => (he() ? ['א', 'ב'] : ['A', 'B']);
  const store = () => { try { const s = A.store.get('duels', null); return s && s.pairs ? s : { v: 1, pairs: {} }; } catch (e) { return { v: 1, pairs: {} }; } };

  function context() {
    let conf = {}, mist = [];
    try { const Q = root.ECGQuiz, QS = root.ECG_DATA.questions || [], QI = Object.fromEntries(QS.map(q => [q.id, q])); conf = QC.stats(Q._db().attempts || [], QS).confusion || {}; mist = Q.mistakesList().map(m => QI[m.qid] && QI[m.qid].conditions[0]).filter(Boolean); } catch (e) { /* no quiz data yet */ }
    return { conf, mist };
  }
  function topLookAlike(id) { const c = A.COND[id]; const l = c && (c.lookAlikes || []).find(x => A.COND[x.id] && x.id !== id && !mk().sameFamily(id, x.id)); return l ? l.id : null; }
  function newSession(rest) {
    let pairs = null;
    const m = String(rest || '').match(/^([a-z0-9_]+?)_vs_([a-z0-9_]+)$/);
    if (m && A.COND[m[1]] && A.COND[m[2]] && m[1] !== m[2]) { const p = { a: m[1], b: m[2], src: 'pick' }; pairs = Array.from({ length: N_PAIR }, () => p); }
    else if (rest && A.COND[rest] && topLookAlike(rest)) { const p = { a: rest, b: topLookAlike(rest), src: 'pick' }; pairs = Array.from({ length: N_PAIR }, () => p); }
    if (!pairs) { const cx = context(); pairs = pickPairs({ conds: Object.values(A.COND), confusion: cx.conf, duelMiss: store().pairs, mistakeConds: cx.mist, n: N_DUELS }); }
    const items = pairs.map(p => makeDuel(p, Math.random, seedNow)), key = rest || '';
    DU = { i: 0, items, key, done: false, single: items.length === N_PAIR && pairs[0].src === 'pick' };
  }
  const cur = () => DU.items[DU.i];
  const wide = () => view && view.clientWidth >= 900;
  function spec(id, seed, reveal) { const w = (view && view.clientWidth) || 800; return { kind: 'ecg', cond: id, seed, annotate: !!reveal, maxW: Math.max(320, Math.min(1000, wide() ? (w - 20) / 2 : w)) }; }
  function mountImgs(it) {
    const reveal = it.pick != null;
    [[it.left, it.seedL], [it.right, it.seedR]].forEach(([id, seed], k) => {
      const box = view.querySelector('#duImg' + k); if (!box) return;
      const key = reveal ? 'r' : 'q'; it.cv = it.cv || []; it.ck = it.ck || [];
      if (!it.cv[k] || it.ck[k] !== key || it.cw !== wide()) { try { it.cv[k] = root.renderCardImage(spec(id, seed, reveal)); it.ck[k] = key; it.cv[k].setAttribute('role', 'img'); it.cv[k].setAttribute('aria-label', P2('ECG ', 'אק״ג ') + TAG()[k]); it.cv[k].style.maxWidth = '100%'; } catch (e) { box.textContent = P2('Tracing unavailable', 'האק״ג לא זמין'); return; } }
      box.innerHTML = ''; box.appendChild(it.cv[k]);
      if (root.ECGReview && root.ECGReview.openZoom) { const b = document.createElement('button'); b.type = 'button'; b.className = 'rd-zoom'; b.dataset.du = 'zoom'; b.dataset.side = k; b.textContent = '⤢'; b.setAttribute('aria-label', P2('Open full screen', 'הגדלה למסך מלא') + ' ' + TAG()[k]); box.appendChild(b); }
    });
    it.cw = wide();
  }
  const bar = () => `<div class="qbar rd-bar"><a class="linkbtn" href="#quiz">${UI.arrowHtml('back')} ${P2('Practice', 'תרגול')}</a><span class="chip">${P2('Look-alike duel', 'דו-קרב דומים')} · <span dir="ltr">${DU.i + 1}/${DU.items.length}</span></span><button type="button" class="linkbtn" data-du="restart">${P2('Start over', 'להתחיל מחדש')}</button></div>`;
  function leadsOf(id) { const c = A.COND[id], l = c && c.leads && c.leads.affected; return l && l.length ? l.join(', ') : ''; }
  function revealHtml(it) {
    const by = A.COND, ok = it.pick === it.ask, tg = TAG(), side = id => (it.left === id ? tg[0] : tg[1]);
    const line = (x, y) => { const t = tellOf(by, x, y, he()), hb = /[֐-׿]/.test(t); return t ? `<li><b>${bd(cname(y))}</b> (${side(y)}): ${hb ? `<span lang="he" dir="rtl">${bd(t)}</span>` : `<bdi lang="en" dir="ltr">${esc(t)}</bdi>`}</li>` : ''; };
    const tells = line(it.a, it.b) + line(it.b, it.a);
    const lead = [it.left, it.right].map((id, k) => { const l = leadsOf(id); return l ? `<li>${tg[k]} · ${bd(cname(id))}: <span dir="ltr">${esc(l)}</span></li>` : ''; }).join('');
    const last = DU.i >= DU.items.length - 1;
    return `<section class="rd-reveal" aria-live="polite"><div class="qfb ${ok ? 'ok' : 'bad'}"><b>${ok ? P2('✓ Right', '✓ נכון') : P2('✗ Not that one', '✗ לא זה')}: ${bd(cname(it.ask))} = ${side(it.ask)}</b>
      <p>${P2('The other one is', 'השני הוא')} ${bd(cname(it.ask === it.a ? it.b : it.a))}.</p></div>
      <h3 class="sec">${P2('How to tell them apart', 'איך מבדילים')}</h3>${tells ? `<ul class="bul du-tell">${tells}</ul>` : `<p class="legend">${P2('No written tell for this pair in the data. Compare the framed leads.', 'אין בנתונים משפט הבחנה כתוב לזוג הזה. השוואי את הלידים המסומנים.')}</p>`}
      ${lead ? `<p class="legend">${P2('The frames mark the leads where each condition stands out:', 'המסגרות מסמנות את הלידים שבהם כל מצב בולט:')}</p><ul class="bul du-tell">${lead}</ul>` : ''}
      <div class="seg rd-go"><a class="btn" href="#atlas-${esc(it.left)}">${bd(cname(it.left))}</a><a class="btn" href="#atlas-${esc(it.right)}">${bd(cname(it.right))}</a><button type="button" class="btn on rd-next" data-du="next">${last ? P2('Summary', 'לסיכום') : P2('Next duel', 'הדו-קרב הבא')} ${UI.arrowHtml('next')}</button></div></section>`;
  }
  function duelHtml(it) {
    const tg = TAG(), done = it.pick != null;
    const fig = k => { const id = k ? it.right : it.left, cls = done ? (id === it.ask ? 'right' : it.pick === id ? 'wrong' : '') : '';
      return `<figure class="du-fig"><div class="rd-img" id="duImg${k}"></div><figcaption><b class="du-tag" aria-hidden="true">${tg[k]}</b>${done ? ` ${bd(cname(id))}` : ''}</figcaption><button type="button" class="qopt du-pick ${cls}" data-du-pick="${k}" ${done ? 'disabled' : ''}><kbd>${k + 1}</kbd><span>${P2('This is it', 'זה הוא')} (${tg[k]})</span></button></figure>`; };
    return `<h2 id="duq" class="rd-ask">${P2('Which of them is', 'איזה מהם הוא')} ${bd(cname(it.ask))}?</h2><p class="legend"><span>${P2('Two tracings, one from each condition. Tap the one you think is', 'שני אק״גים, אחד מכל מצב. לוחצים על זה שלדעתך הוא')} ${bd(cname(it.ask))}.</span></p><div class="du-pair">${fig(0)}${fig(1)}</div>${done ? revealHtml(it) : ''}`;
  }
  function summaryHtml() {
    const n = DU.items.length, ok = DU.items.filter(i => i.pick === i.ask).length, miss = {};
    for (const it of DU.items) { const k = pkey(it.a, it.b), e = miss[k] || (miss[k] = { a: it.a < it.b ? it.a : it.b, b: it.a < it.b ? it.b : it.a, n: 0, wrong: 0 }); e.n++; if (it.pick !== it.ask) e.wrong++; }
    const rows = Object.values(miss).sort((x, y) => y.wrong - x.wrong), still = rows.filter(x => x.wrong > 0);
    const row = x => `<li class="du-row"><span class="chip ${x.wrong ? 'ext' : 'okc'}" dir="ltr">${x.n - x.wrong}/${x.n}</span> <a href="#atlas-${esc(x.a)}">${bd(cname(x.a))}</a> ${P2('vs', 'מול')} <a href="#atlas-${esc(x.b)}">${bd(cname(x.b))}</a> <a class="linkbtn" href="#quiz-duel-${esc(x.a)}_vs_${esc(x.b)}">${P2('Duel again', 'עוד דו-קרב')}</a></li>`;
    return `<div class="qrun du" data-noi18n><h1>${P2('Duels: done', 'דו-קרבות: סיימת')}</h1><p class="qbig"><span dir="ltr">${ok} / ${n}</span></p><p>${P2('answers right', 'תשובות נכונות')}</p>
      <h2 class="sec">${still.length ? P2('Pairs still confused', 'זוגות שעדיין מבלבלים') : P2('No pair confused', 'אף זוג לא בלבל')}</h2>${still.length ? `<ul class="rd-list">${still.map(row).join('')}</ul>` : `<p class="legend">${P2('You told every pair apart. A new session starts from the next most confusing pairs.', 'הבחנת בכל הזוגות. סשן חדש יתחיל מהזוגות הבאים בתור.')}</p>`}
      ${rows.length > still.length ? `<details class="mini"><summary>${P2('Pairs you got right', 'זוגות שהצלחת בהם')}</summary><ul class="rd-list">${rows.filter(x => !x.wrong).map(row).join('')}</ul></details>` : ''}
      <div class="seg"><button type="button" class="btn on" data-du="again">${P2('Another round', 'סבב נוסף')}</button><a class="btn" href="#quiz-read">${P2('Blind read', 'קריאה עיוורת')}</a><a class="btn" href="#quiz">${P2('Practice', 'תרגול')}</a></div></div>`;
  }
  function render(el, rest) {
    view = el || view; if (!view) return;
    if (!DU || DU.done || (rest != null && rest !== DU.key && (rest || DU.key))) newSession(rest);
    if (DU.i >= DU.items.length) { DU.done = true; view.innerHTML = summaryHtml(); return; }
    const it = cur();
    view.innerHTML = `<div class="qrun du" data-noi18n>${bar()}${duelHtml(it)}</div>`;
    mountImgs(it);
  }
  function answer(k) {
    const it = cur(); if (!it || it.pick != null) return;
    it.pick = k ? it.right : it.left;
    try { const s = store(), key = pkey(it.a, it.b), e = s.pairs[key] || (s.pairs[key] = { n: 0, wrong: 0 }); e.n++; if (it.pick !== it.ask) e.wrong++; e.t = Date.now(); A.store.set('duels', s); } catch (e2) { /* storage blocked */ }
    render(view, DU.key); const n = view.querySelector('.rd-reveal'); if (n && n.scrollIntoView) n.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function click(e) {
    if (!view || view.hidden || !view.querySelector || !view.querySelector('.du')) return;
    const t = e.target.closest && e.target.closest('[data-du],[data-du-pick]'); if (!t || !view.contains(t)) return;
    if (t.dataset.duPick !== undefined) answer(+t.dataset.duPick);
    else if (t.dataset.du === 'next') { const it = cur(); if (it && it.pick != null) { DU.i++; render(view, DU.key); if (window.scrollTo) window.scrollTo(0, 0); } }
    else if (t.dataset.du === 'zoom') { const it = cur(), k = +t.dataset.side; if (it && root.ECGReview && root.ECGReview.openZoom) root.ECGReview.openZoom({ kind: 'ecg', cond: k ? it.right : it.left, seed: k ? it.seedR : it.seedL, annotate: it.pick != null }); }
    else if (t.dataset.du === 'restart' || t.dataset.du === 'again') { const k = DU ? DU.key : ''; DU = null; render(view, k); if (window.scrollTo) window.scrollTo(0, 0); }
    else return;
    e.stopPropagation();
  }
  function key(e) {
    if (!view || view.hidden || !DU || !view.querySelector('.du') || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !/^#quiz-duel/.test(location.hash) || DU.i >= DU.items.length) return;
    const it = cur();
    if (/^[12]$/.test(e.key) && it.pick == null) answer(+e.key - 1);
    else if (e.key === 'Enter' && it.pick != null) { e.preventDefault(); DU.i++; render(view, DU.key); }
  }
  function init() {
    A = root.ECGApp; QC = root.ECGQuizCore;
    if (!A || !root.ECGQuiz || !root.ECGQuiz.registerMode) return false;
    root.ECGQuiz.registerMode('duel', (el, rest) => render(el, rest || ''));
    document.addEventListener('click', click, true); document.addEventListener('keydown', key);
    window.addEventListener('resize', () => { if (view && !view.hidden && DU && DU.i < DU.items.length && /^#quiz-duel/.test(location.hash) && cur().cw !== wide()) render(view, DU.key); });
    return true;
  }
  init();
})(typeof window !== 'undefined' ? window : globalThis);
