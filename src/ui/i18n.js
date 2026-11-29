/* UI language (English / Hebrew). The UI is written in English; in Hebrew mode a DOM translator swaps every
   UI text node and placeholder/title/aria-label using the dictionary in i18n-he.js. Numbers inside a string are
   matched as "#" ("Question #/#" → "שאלה #/#"). Medical terms (PR, QRS, STEMI, lead names) stay Latin inside the
   Hebrew strings. Content that is already Hebrew (.he, [lang=he]), canvases and text fields are never touched.
   The ECG paper stays LTR (CSS). */
window.ECGI18n = (function () {
  'use strict';
  const HE = window.ECG_HE || {}, PRE = window.ECG_HE_PREFIX || [];
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  const NUM = /[−-]?\d+(?:[.,]\d+)?/g;
  const orig = new WeakMap(), done = new WeakMap(); // text node → English original / Hebrew we wrote
  let lang = 'en', obs = null;

  function tr(s) { // Hebrew for an English UI string, or null
    const k = String(s).trim(); if (!k) return null;
    if (HE[k] != null) return String(s).replace(k, HE[k]);
    const nums = [], key = k.replace(NUM, m => { nums.push(m); return '#'; });
    const h = nums.length ? HE[key] : null;
    if (h == null) { for (const [en, hb] of PRE) if (k.startsWith(en) && k.length > en.length) return String(s).replace(k, hb + k.slice(en.length)); return null; }
    let i = 0; return String(s).replace(k, h.replace(/#/g, () => nums[i++] != null ? nums[i - 1] : ''));
  }
  const t = s => (lang === 'he' ? tr(s) || s : s);
  const skip = el => !el || !!el.closest('canvas,script,style,textarea,.he,[lang="he"]:not(html),[data-noi18n],kbd,code');

  function doText(n) {
    if (lang === 'he') {
      if (done.get(n) === n.nodeValue) return;
      const h = tr(n.nodeValue); if (h == null) return;
      orig.set(n, n.nodeValue); done.set(n, h); n.nodeValue = h;
    } else if (done.has(n)) { if (done.get(n) === n.nodeValue) n.nodeValue = orig.get(n); done.delete(n); }
  }
  function doAttrs(el) {
    for (const a of ATTRS) {
      if (!el.hasAttribute(a)) continue;
      const v = el.getAttribute(a), mk = 'data-en-' + a;
      if (lang === 'he') { if (el.getAttribute('data-he-' + a) === v) continue; const h = tr(v); if (h == null) continue; el.setAttribute(mk, v); el.setAttribute('data-he-' + a, h); el.setAttribute(a, h); }
      else if (el.hasAttribute(mk)) { if (el.getAttribute('data-he-' + a) === v) el.setAttribute(a, el.getAttribute(mk)); el.removeAttribute(mk); el.removeAttribute('data-he-' + a); }
    }
  }
  function apply(root) {
    root = root || document.body; if (!root) return;
    if (root.nodeType === 3) { if (!skip(root.parentElement)) doText(root); return; }
    if (root.nodeType !== 1 || skip(root)) return;
    doAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => (n.nodeType === 1 && skip(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }
  function watch() {
    if (obs || typeof MutationObserver === 'undefined') return;
    obs = new MutationObserver(ms => { if (lang !== 'he') return; for (const m of ms) { if (m.type === 'attributes') doAttrs(m.target); else m.addedNodes.forEach(x => apply(x)); } });
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ATTRS });
  }
  function set(l) {
    lang = l === 'he' ? 'he' : 'en';
    const h = document.documentElement; h.lang = lang; h.dir = lang === 'he' ? 'rtl' : 'ltr';
    watch(); apply(document.body);
    document.querySelectorAll('[data-lang]').forEach(b => { b.classList.toggle('on', b.dataset.lang === lang); b.setAttribute('aria-pressed', String(b.dataset.lang === lang)); });
  }
  function detect(stored) { if (stored === 'he' || stored === 'en') return stored; const n = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language]).join(',')) || ''; return /(^|,)\s*(he|iw)\b/i.test(n) ? 'he' : 'en'; }
  return { t, tr, set, apply, detect, get lang() { return lang; }, dict: HE };
})();
