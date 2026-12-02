/* Header search overlay (U4): a search icon on every screen opens a lookup sheet. Results come from ECGApp.searchIds (exact abbreviation first);
   tapping one opens a compact preview (name, giveaways, thresholds) and a link to the page. Nothing here changes the route, so an open quiz
   or mock exam is untouched. Escape, the close button or a tap outside closes it. */
(function () {
  'use strict';
  const A = window.ECGApp; if (!A) return;
  const { COND, esc } = A;
  const he = () => A.S.lang === 'he';
  const P2 = (en, hb) => (he() ? hb : en);
  const cn = id => (he() ? COND[id].names.he || COND[id].names.en : COND[id].names.en);
  const other = id => (he() ? COND[id].names.en : COND[id].names.he || '');
  const YL = { High: ['High yield', 'תשואה גבוהה'], Med: ['Medium yield', 'תשואה בינונית'], Low: ['Low yield', 'תשואה נמוכה'] };
  let ov = null, opener = null, q = '', picked = null;

  function resultsHtml() {
    const hits = q.trim() ? A.searchIds(q) || [] : null;
    if (!hits) return `<p class="srch-hint">${P2('Type a name, an abbreviation (LBBB, WPW) or a Hebrew term.', 'כתבי שם, קיצור (LBBB, WPW) או מונח בעברית.')}</p>`;
    if (!hits.length) return `<p class="srch-hint">${P2('No match. Try English, Hebrew or an abbreviation.', 'אין התאמה. אפשר באנגלית, בעברית או בקיצור.')}</p>`;
    return `<ul class="srch-list">${hits.slice(0, 8).map(id => `<li><button type="button" class="srch-row" data-sres="${id}"><span class="srch-n">${esc(cn(id))}</span><small lang="${he() ? 'en' : 'he'}">${esc(other(id))}</small><span class="srch-y">${esc(P2(YL[COND[id].examYield.level][0], YL[COND[id].examYield.level][1]))}</span></button></li>`).join('')}</ul>`;
  }
  function previewHtml(id) {
    const c = COND[id], en = (s) => `<span lang="en" dir="ltr">${esc(s)}</span>`, line = h => `<bdi lang="en" dir="ltr">${h}</bdi>`; // one isolate per line, so the full stop after a name stays inside it
    const give = (c.deadGiveaways || []).slice(0, 3).map(g => `<li>${line(`<b>${esc(g.name)}</b>. ${esc(g.en)}`)}</li>`).join('');
    const thr = (c.thresholds || []).slice(0, 4).map(t => `<li>${line(`${esc(t.name)}: <b>${esc(t.value)}</b>`)}</li>`).join('');
    return `<div class="srch-prev"><button type="button" class="linkbtn srch-back" data-sback>${ECGUI.arrowHtml('back')} ${P2('Results', 'תוצאות')}</button>
      <h2>${esc(cn(id))} <small lang="${he() ? 'en' : 'he'}">${esc(other(id))}</small></h2>
      ${give ? `<h3>${P2('Giveaways', 'סימני היכר')}</h3><ul>${give}</ul>` : ''}${thr ? `<h3>${P2('Thresholds', 'ספי ערכים')}</h3><ul>${thr}</ul>` : ''}
      <a class="btn primary srch-open" href="#atlas-${id}">${P2('Open the page', 'פתחי את הדף')} ${ECGUI.arrowHtml('next')}</a></div>`;
  }
  function paint() { const b = ov && ov.querySelector('.srch-body'); if (b) b.innerHTML = picked ? previewHtml(picked) : resultsHtml(); }
  function close(focus) {
    if (!ov) return; ov.remove(); ov = null; q = ''; picked = null;
    const b = document.getElementById('bSearch'); if (b) b.setAttribute('aria-expanded', 'false');
    if (focus !== false && opener && opener.focus && document.contains(opener)) opener.focus(); opener = null;
  }
  function open() {
    if (ov) { const i = ov.querySelector('#srchQ'); if (i) i.focus(); return; }
    opener = document.activeElement; q = ''; picked = null;
    ov = document.createElement('div'); ov.id = 'srchOv'; ov.className = 'srch-ov'; ov.setAttribute('data-noi18n', '');
    ov.dir = he() ? 'rtl' : 'ltr'; ov.lang = he() ? 'he' : 'en';
    ov.innerHTML = `<div class="srch-box" role="dialog" aria-modal="true" aria-label="${P2('Search conditions', 'חיפוש מצבים')}"><div class="srch-head">
      <input type="search" id="srchQ" placeholder="${P2('Search: name, Hebrew term, abbreviation…', 'חיפוש: שם, מונח בעברית, קיצור…')}" aria-label="${P2('Search conditions', 'חיפוש מצבים')}" autocomplete="off" enterkeyhint="search">
      <button type="button" class="btn srch-x" id="srchX" aria-label="${P2('Close search', 'סגירת החיפוש')}">✕</button></div><div class="srch-body"></div></div>`;
    document.body.appendChild(ov); paint();
    const b = document.getElementById('bSearch'); if (b) b.setAttribute('aria-expanded', 'true');
    ov.querySelector('#srchQ').focus();
    // a tap anywhere inside is handled here and goes no further: no page handler sees it
    ov.addEventListener('click', e => {
      e.stopPropagation();
      if (e.target === ov || e.target.closest('#srchX')) { close(); return; }
      const r = e.target.closest('[data-sres]'); if (r) { picked = r.dataset.sres; paint(); const a = ov.querySelector('.srch-open'); if (a) a.focus(); return; }
      if (e.target.closest('[data-sback]')) { picked = null; paint(); ov.querySelector('#srchQ').focus(); return; }
      if (e.target.closest('.srch-open')) setTimeout(() => close(false), 0); // the link navigates by itself
    });
    ov.addEventListener('input', e => { if (e.target.id === 'srchQ') { q = e.target.value; picked = null; paint(); } });
  }
  // keys: while the sheet is open the page behind gets none (quiz answer keys, atlas shortcuts)
  window.addEventListener('keydown', e => {
    if (!ov) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key === 'Tab') { const f = [...ov.querySelectorAll('input, button, a[href]')].filter(x => !x.disabled); if (f.length) { const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } }
    if (e.key === 'Enter' && e.target && e.target.id === 'srchQ') { const h = q.trim() ? A.searchIds(q) : null; if (h && h.length) { picked = h[0]; paint(); const a = ov.querySelector('.srch-open'); if (a) a.focus(); } e.preventDefault(); }
    e.stopPropagation();
  }, true);
  window.addEventListener('hashchange', () => close(false));
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#bSearch'); if (b) { e.stopPropagation(); if (ov) close(); else open(); } }, true);
  if (window.ECGUI) window.ECGUI.openSearch = open;
  window.ECGSearch = { open, close, get isOpen() { return !!ov; } };
})();
