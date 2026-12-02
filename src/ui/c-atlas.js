/* fix/c Atlas extras that need no change in app.js:
   - caliper legs are grab handles with a 44 px zone for finger / pencil (drag one leg, the other stays put; a mouse
     keeps the old behaviour: every drag starts a new caliper);
   - accessibility: names for icon-only buttons, tab roles on the condition / category strips;
   - a small cache of generated tracings and measurements, keyed by the full generation options (condition, stage,
     variant, morph, seed…), so going back to a page does not regenerate or re-measure it. */
(function () {
  'use strict';
  const C = window.ECGAtlasFix = window.ECGAtlasFix || {};
  const $ = s => document.querySelector(s);

  // ---------- cache: generate() and measure() are pure for equal options ----------
  const LIMIT = 24;
  function lru() { const m = new Map(); return { get(k) { if (!m.has(k)) return undefined; const v = m.get(k); m.delete(k); m.set(k, v); return v; }, set(k, v) { m.set(k, v); if (m.size > LIMIT) m.delete(m.keys().next().value); }, clear() { m.clear(); }, get size() { return m.size; } }; }
  const genCache = lru(), measCache = new WeakMap();
  C.stats = { genHit: 0, genMiss: 0, measHit: 0, measMiss: 0 };
  // options holding arrays/objects from an earlier result (beats, segs) are keyed by identity, so only plain options are cached
  function keyOf(o) {
    if (!o || typeof o !== 'object' || o.noise || o.beats || o.segs) return null;
    if (o.seed == null) return null; // unseeded = random, never cache
    try { return JSON.stringify(o, (k, v) => { if (typeof v === 'function' || ArrayBuffer.isView(v)) throw 0; return v; }); } catch (e) { return null; }
  }
  C.cacheEngine = function (E, M) {
    if (!E || E.__cFix) return; E.__cFix = true;
    const gen = E.generate;
    E.generate = function (o) {
      const k = keyOf(o); if (k == null) return gen.apply(this, arguments);
      let v = genCache.get(k); if (v) { C.stats.genHit++; return v; }
      C.stats.genMiss++; v = gen.apply(this, arguments); genCache.set(k, v); return v;
    };
    if (M && M.measure) {
      const meas = M.measure;
      M.measure = function (ecg, o) {
        if (!ecg || typeof ecg !== 'object') return meas.apply(this, arguments);
        const k = (o && o.sex) || '', byEcg = measCache.get(ecg) || {};
        if (byEcg[k]) { C.stats.measHit++; return byEcg[k]; }
        C.stats.measMiss++; const v = meas.apply(this, arguments); byEcg[k] = v; measCache.set(ecg, byEcg); return v;
      };
    }
    C.clearCache = () => genCache.clear();
  };

  // ---------- caliper legs as 44 px handles ----------
  function caliperHandles() {
    const cv = $('#ov'), A = window.ECGApp; if (!cv || !A) return;
    const R = 22; let drag = null;
    const px = e => e.clientX - cv.getBoundingClientRect().left;
    cv.addEventListener('pointerdown', e => {
      const S = A.S; if (!e.isPrimary || e.pointerType === 'mouse' || S.tool !== 'cal' || !S.cal || S.lock || S.cal.x1 === S.cal.x2) return;
      const x = px(e), d1 = Math.abs(x - S.cal.x1), d2 = Math.abs(x - S.cal.x2);
      if (Math.min(d1, d2) > R) return; // away from both legs: app.js starts a new caliper
      e.stopImmediatePropagation(); cv.setPointerCapture(e.pointerId);
      drag = { leg: d1 <= d2 ? 'x1' : 'x2', off: x - S.cal[d1 <= d2 ? 'x1' : 'x2'] };
    }, true);
    cv.addEventListener('pointermove', e => {
      if (!drag) return; e.stopImmediatePropagation();
      A.S.cal[drag.leg] = Math.round((px(e) - drag.off) * (A.dpr || 1)) / (A.dpr || 1); A.drawAll();
    }, true);
    const end = () => { drag = null; };
    cv.addEventListener('pointerup', end, true); cv.addEventListener('pointercancel', end, true);
  }

  // ---------- accessibility ----------
  const NAMES = { bTheme: 'Light / dark theme', bTs: 'Text size', bHelp: 'Help and controls' };
  // the category / condition / lead-group strips are role=tablist in the page template: give their buttons tab roles
  function tabRoles(list) {
    if (!list) return;
    for (const b of list.querySelectorAll(':scope > button')) {
      if (b.getAttribute('role') !== 'tab') b.setAttribute('role', 'tab');
      const on = String(b.classList.contains('on')); if (b.getAttribute('aria-selected') !== on) b.setAttribute('aria-selected', on);
      if (b.hasAttribute('aria-pressed')) b.removeAttribute('aria-pressed');
    }
  }
  // a one-row tab strip: keep the selected condition in view (only the strip scrolls, never the page)
  function keepOn(list) { const b = list && list.querySelector(':scope > .on'); if (!b || list.scrollWidth <= list.clientWidth) return; const l = list.getBoundingClientRect(), r = b.getBoundingClientRect(); list.scrollLeft += (r.left + r.right) / 2 - (l.left + l.right) / 2; }
  function a11y() {
    keepOn(document.getElementById('tabs'));
    for (const id in NAMES) { const b = document.getElementById(id); if (b && !b.getAttribute('aria-label')) b.setAttribute('aria-label', NAMES[id]); }
    ['cats', 'tabs', 'lgbar'].forEach(id => tabRoles(document.getElementById(id)));
    // the tracing boxes scroll sideways: make them reachable by keyboard (arrow keys scroll them)
    document.querySelectorAll('#atlasView .paperwrap').forEach((w, i) => { if (!w.hasAttribute('tabindex')) { w.tabIndex = 0; w.setAttribute('role', 'region'); w.setAttribute('aria-label', i ? 'Extra leads tracing' : 'ECG tracing'); } });
    const br = document.getElementById('browser'); if (br && !br.getAttribute('role')) { br.setAttribute('role', 'navigation'); br.setAttribute('aria-label', 'Conditions'); }
  }
  C.a11y = a11y;

  C.init = function () {
    if (C.ready) return; C.ready = true;
    C.cacheEngine(window.ECGEngine, window.ECGMeasure);
    caliperHandles(); a11y();
    const mo = new MutationObserver(a11y);
    ['cats', 'tabs', 'lgbar'].forEach(id => { const el = document.getElementById(id); if (el) mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', C.init); else C.init();
})();
