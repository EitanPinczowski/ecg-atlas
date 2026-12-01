/* New card system: UI strings (English source -> Hebrew) */
(function () {
  const HE = {
    'By level': 'לפי רמה',
    'By card type': 'לפי סוג כרטיס',
    'Settings': 'הגדרות',
    'Level 2 opens for a condition once you have seen its level 1 cards; level 3 once its level 2 cards were answered Good.': 'רמה 2 נפתחת לכל מצב אחרי שראית את כרטיסי רמה 1 שלו; רמה 3 אחרי שכרטיסי רמה 2 נענו "טוב".',
    'Show the Terms deck (Hebrew ↔ English words)': 'להציג את חפיסת המונחים (עברית ↔ אנגלית)',
    'Hide the Terms deck': 'להסתיר את חפיסת המונחים'
  };
  if (window.ECGUI && ECGUI.registerI18n) ECGUI.registerI18n('he', HE);
  else window.ECG_HE = Object.assign(window.ECG_HE || {}, HE);
})();
