/* L2 explanation panel on every Atlas condition page (data/explain/<id>.json, bundled as window.ECG_EXPLAIN[id]).
   Progressive disclosure: an analogy line, then tabs "30 sec · Exam answer · Deep dive" (one panel shown at a time),
   then a red "Common trap" card. Every part shows its lecture pages. app.js rebuilds #panel on each render, so the
   block is re-inserted by a MutationObserver (runs before paint, no flicker). English labels are translated by
   src/ui/i18n/c-fix.js; the content itself is shown in the UI language. */
(function () {
  'use strict';
  const X = window.ECGExplain = window.ECGExplain || {};
  const TABS = [['quick', '30 sec'], ['exam', 'Exam answer'], ['deep', 'Deep dive']];
  const tabOf = {}; // condition id → open tab (kept while the panel re-renders)
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const chips = list => (list || []).map(s => `<span class="chip">${esc(s)}</span>`).join('');
  const srcRow = list => ((list || []).length ? `<div class="chips xp-src"><span class="legend">Source</span>${chips(list)}</div>` : '');
  X.data = id => (window.ECG_EXPLAIN && window.ECG_EXPLAIN[id]) || null;

  // text of {he, en} in the UI language; Hebrew is marked so the translator leaves it alone
  function txt(o, he, tag) {
    tag = tag || 'span';
    if (!o) return '';
    const v = he && o.he != null ? o.he : o.en != null ? o.en : o.he;
    const isHe = v === o.he && o.he != null;
    const body = Array.isArray(v) ? `<ul class="bul">${v.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : esc(v);
    return `<${tag} class="${isHe ? 'he ' : ''}xp-t"${isHe ? ' lang="he" dir="rtl"' : ' lang="en" dir="ltr"'}>${body}</${tag}>`;
  }
  function panelHtml(x, k, he) {
    const o = x[k] || {};
    return `<div class="xp-panel" role="tabpanel" id="xpP-${k}" aria-labelledby="xpT-${k}" tabindex="0">${txt(o, he, 'div')}${srcRow(o.src)}</div>`;
  }
  X.html = function (id, lang) {
    const x = X.data(id); if (!x) return '';
    const he = lang === 'he', k = tabOf[id] || 'quick';
    const tabs = TABS.filter(([t]) => x[t]);
    return `<section class="xp" aria-labelledby="xpH"><h2 class="sec" id="xpH">Explain it</h2>
      ${x.analogy ? `<p class="xp-analogy"><b>Analogy</b> ${txt(x.analogy, he)}</p>` : ''}
      <div class="xp-tabs" role="tablist" aria-label="Explanation depth">${tabs.map(([t, l]) => `<button type="button" class="btn xp-tab${t === k ? ' on' : ''}" role="tab" id="xpT-${t}" data-xtab="${t}" aria-selected="${t === k}" aria-controls="xpP-${t}" tabindex="${t === k ? 0 : -1}">${l}</button>`).join('')}</div>
      ${panelHtml(x, k, he)}
      ${x.trap ? `<div class="xp-trap" role="note"><b>⚠ Common trap</b>${txt(x.trap, he, 'div')}${srcRow(x.trap.src)}</div>` : ''}
    </section>`;
  };

  function A() { return window.ECGApp; }
  function insert(panel) {
    const a = A(); if (!a || !panel || panel.querySelector('.xp')) return;
    const S = a.S; if (!S || S.pretest || (S.blind && !S.blindGuess) || !X.data(S.id) || !panel.querySelector('h1')) return;
    const box = document.createElement('div'); box.className = 'xp-wrap'; box.dataset.tourstop = 'explain'; box.innerHTML = X.html(S.id, S.lang);
    const after = panel.querySelector(':scope > ul.bul') || panel.querySelector(':scope > .causal');
    if (after) after.after(box); else panel.appendChild(box);
  }
  function rerender(panel, focusTab) {
    const old = panel.querySelector('.xp-wrap'); if (!old) return;
    const a = A(); old.innerHTML = X.html(a.S.id, a.S.lang);
    if (focusTab) { const b = old.querySelector('[data-xtab="' + focusTab + '"]'); if (b) b.focus(); }
  }
  X.init = function () {
    const panel = document.getElementById('panel'); if (!panel || X.ready) return; X.ready = true;
    new MutationObserver(() => insert(panel)).observe(panel, { childList: true });
    insert(panel);
    panel.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-xtab]'); if (!b) return;
      e.stopPropagation(); tabOf[A().S.id] = b.dataset.xtab; rerender(panel, b.dataset.xtab);
    });
    panel.addEventListener('keydown', e => {
      const b = e.target.closest && e.target.closest('[data-xtab]'); if (!b || !/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) return;
      const list = [...panel.querySelectorAll('[data-xtab]')], i = list.indexOf(b), rtl = document.documentElement.dir === 'rtl';
      let j = e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : i + ((e.key === 'ArrowRight') !== rtl ? 1 : -1);
      j = (j + list.length) % list.length; e.preventDefault(); e.stopPropagation();
      tabOf[A().S.id] = list[j].dataset.xtab; rerender(panel, list[j].dataset.xtab);
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', X.init); else X.init();
})();
