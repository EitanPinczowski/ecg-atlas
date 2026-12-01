/* Quiz-session strings (English source → Hebrew): resume, finish now, summary, timed round, auto-advance */
(function () {
  const HE = {
    'Continue question #/#': 'המשך שאלה #/#',
    '← Back to question #/#': '→ חזרה לשאלה #/#',
    'Finish now': 'סיום עכשיו',
    "Today's session (up to # questions)": 'הסשן של היום (עד # שאלות)',
    'Length': 'אורך',
    '# questions': '# שאלות',
    'All of them': 'כולן',
    'Timed round': 'סבב מתוזמן',
    '# mixed questions with multi-step cases, # minutes, no hints, feedback at the end.': '# שאלות מעורבות, כולל מקרים רב-שלביים, # דקות, בלי רמזים, משוב בסוף.',
    'Want the exam format itself (# ECGs, # minutes)? That is the Mock exam.': 'רוצה את פורמט המבחן עצמו (# אק"ג, # דקות)? זה מבחן הדמה.',
    'Start round': 'להתחיל סבב',
    'Timed round: results': 'סבב מתוזמן: תוצאות',
    'Session summary': 'סיכום הסשן',
    'Or send with how sure you are (optional):': 'או לשלוח עם רמת הביטחון שלך (לא חובה):',
    'Next question in a moment…': 'עוברים לשאלה הבאה עוד רגע…',
    'Stop': 'עצור',
    'Fully correct:': 'נכונות במלואן:',
    'Answered # of # questions': 'נענו # מתוך # שאלות',
    'No questions answered yet.': 'עוד לא ענית על שאלות.',
    'Weakest topic:': 'הנושא החלש ביותר:',
    'Practise this topic': 'לתרגל את הנושא',
    'No weak topic this time: every answer was right.': 'אין נושא חלש הפעם: כל התשובות נכונות.',
    'Mistakes': 'טעויות',
    'Try again': 'לנסות שוב',
    'Atlas page': 'דף באטלס',
    '# questions · Tier # # · Tier # # · Tier # # (multi-step, scored per step). Every attempt draws a fresh ECG. Keys: #–# answer · S/T/G confidence · Enter submit/next · H hint.': '# שאלות · רמה #: # · רמה #: # · רמה #: # (רב-שלבית, מנוקדת לפי שלב). בכל ניסיון נוצר אק"ג חדש. מקשים: #–# תשובה · S/T/G ביטחון · Enter שליחה או הבא · H רמז.'
  };
  if (window.ECGUI && window.ECGUI.registerI18n) window.ECGUI.registerI18n('he', HE);
})();
