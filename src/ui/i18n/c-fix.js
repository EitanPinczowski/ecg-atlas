/* fix/c UI strings (English source → Hebrew): explanation panel, flashcard screen, Atlas labels */
(function () {
  const HE = {
    'Explain it': 'הסבר',
    'Analogy': 'אנלוגיה',
    '# sec': '# שניות',
    '30 sec': '30 שניות',
    'Exam answer': 'תשובת מבחן',
    'Deep dive': 'לעומק',
    '⚠ Common trap': '⚠ מלכודת נפוצה',
    'Common trap': 'מלכודת נפוצה',
    'Source': 'מקור',
    'Explanation depth': 'עומק ההסבר'
  };
  if (window.ECGUI && window.ECGUI.registerI18n) window.ECGUI.registerI18n('he', HE);
})();
