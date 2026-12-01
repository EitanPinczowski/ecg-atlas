/* Agent D: Hebrew for UI strings that were still English on Hebrew screens (U22), plus the new search, arrows and Anki recipe.
   Condition names stay bilingual (see ECGApp.cname); teaching content stays English by design. */
(function () {
  const HE = {
    // Atlas: autonomic buttons, measured table, axis finder
    'Baseline': 'בסיס', 'Exercise': 'מאמץ', 'Atropine': 'אטרופין', 'Vagal manoeuvre': 'תמרון ואגלי', 'Vagal': 'ואגלי',
    'LAD': 'LAD (סטייה שמאלה)', 'RAD': 'RAD (סטייה ימינה)', 'Extreme': 'קיצוני', 'extreme': 'קיצוני',
    'Heart rate': 'דופק', 'regular': 'סדיר', 'irregular R–R': 'R–R לא סדיר', 'not met': 'לא מתקיים', 'QT / QTc Bazett': 'QT / QTc (Bazett)', 'QTc Fridericia': 'QTc (Fridericia)',
    'no P waves': 'אין גלי P', 'variable / not every beat': 'משתנה / לא בכל פעימה', 'Measuring…': 'מודד…', 'normal (−30 to +90)': 'תקין (−30 עד +90)',
    // Stats and review counts
    '# reviews': '# חזרות', '# New': '# חדשים', '# Learning': '# בלמידה', '# Review': '# לחזרה', 'true retention': 'שימור אמיתי',
    // arrows helper: the label next to an arrow is its own text now
    'Previous': 'הקודם', 'Back to question #/#': 'חזרה לשאלה #/#', 'Search': 'חיפוש', 'Close search': 'סגירת החיפוש',
    // quiz diff legend, tracker
    'Green dashed = the same patient without the pathology. Red frames = the leads that carry the answer.': 'ירוק מקווקו = אותו מטופל בלי הפתולוגיה. מסגרות אדומות = החיבורים שנושאים את התשובה.',
    'This ECG': 'האק"ג הזה',
    // sandbox and Lab
    'Accessory pathway': 'מסלול עזר', 'Potassium': 'אשלגן', 'Adenosine': 'אדנוזין', 'Rate / rhythm': 'קצב / מקצב', 'Voltage': 'מתח', 'Speed': 'מהירות', 'HypoK': 'היפו-K', 'HyperK': 'היפר-K',
    'Damage one structure at a time and predict the ECG before you look. Combinations stack (e.g. AF + LBBB, RCA + LCx, RBBB + LAHB + 1st degree).': 'פוגעים במבנה אחד בכל פעם וחוזים את האק"ג לפני שמסתכלים. אפשר לשלב (למשל AF + LBBB, RCA + LCx, RBBB + LAHB + דרגה ראשונה).',
    'Rhythm knobs can override each other (e.g. AF has no P waves to block). The machine reading uses the same measurement code as the Atlas.': 'לפעמים בורר אחד גובר על אחר (למשל ב-AF אין גלי P שאפשר לחסום). הקריאה האוטומטית משתמשת באותו קוד מדידה כמו האטלס.',
    // reference
    'Numbers to know': 'מספרים שצריך לדעת', 'Paper': 'נייר', 'P wave': 'גל P',
    // Learn / cards
    'Memorise': 'לשנן', 'Tell': 'סימן היכר',
    // anki and sharing
    'Share to AnkiDroid…': 'לשתף ל-AnkiDroid…'
  };
  if (window.ECGUI && window.ECGUI.registerI18n) window.ECGUI.registerI18n('he', HE);
})();
