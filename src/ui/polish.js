/* agent D, accessibility (U21): every canvas gets a role and a label, in the current language. A canvas that only carries an overlay is hidden from
   assistive technology. Done by one observer, so pages that draw their own canvases later (Lab, Atlas, Cards) are covered without touching each file. */
(function () {
  'use strict';
  const A = window.ECGApp; if (!A) return;
  const he = () => A.S.lang === 'he';
  const L = {
    ecg: ['12-lead ECG tracing', 'אק"ג 12 חיבורים'], extra: ['Extra leads V4R, V7, V8, V9', 'חיבורים נוספים V4R, V7, V8, V9'],
    zoomCv: ['Zoomed lead', 'חיבור מוגדל'], lStrip: ['Lead II rhythm strip with the ladder diagram', 'רצועת קצב בחיבור II עם דיאגרמת הסולם'],
    lVecCv: ['Vector loops and the matching ECG', 'לולאות וקטור והאק"ג המתאים'], lApCv: ['ECG that matches the action potential', 'האק"ג שמתאים לפוטנציאל הפעולה'],
    lDraw: ['Drawing area: draw one beat', 'אזור ציור: מציירים פעימה אחת'], lPhase: ['', '']
  };
  const DEF = ['ECG tracing', 'תרשים אק"ג'];
  function label(cv) {
    if (cv.id === 'ov') { cv.setAttribute('aria-hidden', 'true'); return; }
    const own = cv.getAttribute('aria-label'), mark = cv.getAttribute('data-alang');
    if (own && !mark) return; // a label written by the page itself
    const pair = L[cv.id] || DEF, txt = he() ? pair[1] : pair[0];
    if (!txt) return;
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', txt); cv.setAttribute('data-alang', he() ? 'he' : 'en');
  }
  function sweep(root) { (root || document).querySelectorAll('canvas').forEach(label); }
  let t = 0;
  const obs = new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => sweep(), 30); });
  const start = () => { sweep(); if (document.body) obs.observe(document.body, { childList: true, subtree: true }); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.ECGPolish = { sweep };
})();
