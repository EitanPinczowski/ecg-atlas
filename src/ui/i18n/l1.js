/* L1 UI strings (English source → Hebrew) */
(function () {
  const HE = {
    'Review': 'חזרה',
    '← Decks': '← חפיסות',
    '↶ Undo': '↶ ביטול',
    'Undo (Z)': 'ביטול (Z)',
    'Show answer': 'הצג תשובה',
    'Again': 'שוב',
    'Hard': 'קשה',
    'Good': 'טוב',
    'Easy': 'קל',
    'New': 'חדשים',
    'Learning': 'בלמידה',
    'Due': 'לחזרה',
    'Open in Atlas': 'פתח באטלס',
    'Congratulations! You have finished this deck for now.': 'כל הכבוד! סיימת את החפיסה הזו לעת עתה.',
    'Learning cards are waiting; come back in a few minutes.': 'כרטיסי למידה ממתינים; חזרי בעוד כמה דקות.',
    'Study engine not loaded.': 'מנוע הלמידה לא נטען.',
    'Tracing unavailable': 'התרשים לא זמין',
    'ECG tracing': 'תרשים אק"ג',
    'external': 'מקור חיצוני',
    'leech': 'עלוקה',
    'Decks': 'חפיסות',
    'By category': 'לפי נושא',
    "Today's study": 'הלימוד של היום',
    'Study now': 'ללמוד עכשיו',
    'All done for today.': 'סיימת להיום.',
    'High-yield': 'תשואה גבוהה',
    'My mistakes': 'הטעויות שלי',
    'Due before exam': 'לחזרה לפני המבחן',
    'My cards': 'הכרטיסים שלי',
    'Last days before the exam: reviews only, no new cards.': 'הימים האחרונים לפני המבחן: חזרות בלבד, בלי כרטיסים חדשים.'
  };
  if (window.ECGUI && ECGUI.registerI18n) ECGUI.registerI18n('he', HE);
  else window.ECG_HE = Object.assign(window.ECG_HE || {}, HE);
})();
