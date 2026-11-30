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
    'Explanation depth': 'עומק ההסבר',
    // flashcard screen (#terms)
    'Hebrew lecture terms': 'מונחים מההרצאות',
    '# cards from the Atlas pages.': '# כרטיסים מדפי האטלס.',
    '# due': '# לחזרה',
    '#/# learned (box ≥ #)': '#/# נלמדו (תא ≥ #)',
    'Space flips, # = again, # = good.': 'מקש רווח הופך את הכרטיס, # = שוב, # = טוב.',
    'Category': 'קטגוריה',
    'All categories': 'כל הקטגוריות',
    'Say it, then flip': 'אמרו את התרגום בקול, ואז הפכו',
    '# · Again': '# · שוב',
    '# · Good': '# · טוב',
    'Open page': 'לפתוח את הדף',
    'Nothing due in this category. Come back later or pick another category.': 'אין כרטיסים לחזרה בקטגוריה הזו. אפשר לחזור מאוחר יותר או לבחור קטגוריה אחרת.',
    'Hebrew lecture terms · #/# flipped': 'מונחים מההרצאות · #/# נהפכו',
    'Say the English, then flip': 'אמרו את המונח באנגלית, ואז הפכו'
  };
  if (window.ECGUI && window.ECGUI.registerI18n) window.ECGUI.registerI18n('he', HE);
})();
