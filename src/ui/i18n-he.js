/* Hebrew UI dictionary for src/ui/i18n.js. Keys are the English UI strings (trimmed); numbers are written as "#".
   ECG_HE_PREFIX: [English prefix, Hebrew prefix] for strings that end with data (lead lists, names).
   Medical terms (PR, QRS, STEMI, lead names) stay Latin. Teaching content stays English (it is sourced to the lectures). */
window.ECG_HE = {
  // header, navigation
  'ECG Atlas': 'אטלס אק"ג', '⌂ Home': '⌂ בית', 'Home': 'בית', 'Atlas': 'אטלס', 'Quiz': 'בוחן', 'Progress': 'התקדמות', 'Help': 'עזרה', 'Main': 'ניווט ראשי', 'Mode': 'מצב', 'Language': 'שפה',
  'Atlas sections': 'חלקי האטלס', 'Conditions': 'מצבים', 'Look-alike traps': 'מלכודות דומות', 'Decision trees': 'עצי החלטה', 'Break the Heart': 'לשבור את הלב', 'Lab': 'מעבדה', 'Reference': 'עזר', 'Hebrew terms': 'מונחים בעברית',
  'Text size': 'גודל טקסט', 'Text size: #%': 'גודל טקסט: #%', 'Aa': 'Aa', '⚙ Advanced tools': '⚙ כלים מתקדמים', 'Light / dark': 'בהיר / כהה', 'Skip to content': 'דילוג לתוכן',
  'Exam in # d': 'מבחן בעוד # ימים', 'Exam passed': 'המבחן עבר', 'Exam date (set in Quiz → Tracker): ###': 'תאריך המבחן: ###',
  'Search / חיפוש: name, Hebrew term, alias…': 'חיפוש: שם, מונח בעברית, כינוי…', 'Search conditions in English or Hebrew': 'חיפוש מצבים באנגלית או בעברית', 'Categories': 'קטגוריות', 'Category': 'קטגוריה', 'Condition': 'מצב',
  // atlas toolbar + legend
  '↻ New example': '↻ דוגמה חדשה', 'New example': 'דוגמה חדשה', '👁 Reveal next step': '👁 לחשוף את השלב הבא', 'Spotlight': 'הדגשה', 'Normal overlay': 'שכבת תקין', '📏 Calipers': '📏 מחוגה', 'Calipers': 'מחוגה', 'Lock width': 'נעילת רוחב', 'Rate ruler': 'סרגל דופק',
  '# s columns': 'עמודות # ש׳', 'Each # s column was recorded at the same moment': 'כל עמודה של # ש׳ הוקלטה באותו רגע', 'Blind study': 'לימוד עיוור', 'Realism': 'ריאליזם', 'Example ##': 'דוגמה ##',
  'Paper zoom': 'הגדלת הנייר', 'Zoom in': 'הגדלה', 'Zoom out': 'הקטנה', 'Fit to width': 'התאמה לרוחב', 'Lead group': 'קבוצת חיבורים', 'All #': 'כל ה-#', 'II rhythm': 'II rhythm', '#-lead tracing': 'אק"ג # חיבורים',
  '▲ red frame': '▲ מסגרת אדומה', 'affected leads': 'חיבורים מעורבים', '▼ blue frame': '▼ מסגרת כחולה', 'reciprocal': 'הדדי', '◎ amber': '◎ כתום', 'leads for the current checklist step': 'חיבורים לשלב הנוכחי בצ׳ק-ליסט', '- - green dashed': '- - ירוק מקווקו', 'normal overlay': 'שכבת תקין',
  '# mm/s · # mm/mV · pinch or ＋/− to zoom': '# מ"מ/ש׳ · # מ"מ/mV · צביטה או ＋/− להגדלה',
  'Extra leads: V#R · V# · V# · V# (right-sided and posterior)': 'חיבורים נוספים: V#R · V# · V# · V# (ימניים ואחוריים)', 'Lead-by-lead diff table (this tracing vs the same patient\'s normal)': 'טבלת הבדלים לפי חיבור (האק"ג הזה מול אותו מטופל במצב תקין)',
  'Calipers: drag across the tracing. L locks the width so you can slide it beat to beat.': 'מחוגה: גררי לאורך האק"ג. "נעילת רוחב" מאפשרת להזיז אותה מפעימה לפעימה.',
  // atlas panel
  '#-step checklist': 'צ׳ק-ליסט ב-# שלבים', '#. Rate': '#. דופק', '#. Rhythm': '#. קצב', '#. P wave & PR': '#. גל P ו-PR', '#. QRS': '#. QRS', '#. Axis': '#. ציר', '#. ST & T': '#. ST ו-T',
  'Normal': 'תקין', 'Abnormal': 'לא תקין', '✓ NORMAL': '✓ תקין', '! ABNORMAL': '! לא תקין', '✓ your prediction matched': '✓ הניחוש שלך נכון', 'Predict first, then it reveals.': 'נחשי קודם, ואז זה נחשף.',
  '✓ Safe': '✓ בטוח', '! Urgent': '! דחוף', '⚠ Lethal': '⚠ מסכן חיים', 'Exam yield: High': 'תשואה במבחן: גבוהה', 'Exam yield: Med': 'תשואה במבחן: בינונית', 'Exam yield: Low': 'תשואה במבחן: נמוכה', 'High yield': 'תשואה גבוהה',
  '❝ Lecturer\'s words': '❝ במילות המרצה', 'Dead giveaways': 'סימנים מובהקים', 'Dig deeper': 'להעמיק', 'Look-alikes': 'מצבים דומים', 'Live differential': 'אבחנה מבדלת חיה', '· reveal checklist steps to narrow it.': '· חשפי שלבים בצ׳ק-ליסט כדי לצמצם.',
  'Measured on this tracing': 'נמדד באק"ג הזה', 'Sex for thresholds:': 'מין לספים:', 'Male': 'גבר', 'Female': 'אישה', 'Thresholds': 'ספים', 'Sources': 'מקורות', 'Never do': 'אסור לעשות', 'Do': 'לעשות', 'Mnemonics': 'זכרונות', 'Vignette': 'מקרה', 'Answer:': 'תשובה:',
  'Hebrew lecture terms': 'מונחים מההרצאה', 'Hebrew lecture terms · #/# flipped': 'מונחים מההרצאה · #/# נהפכו', 'Say the English, then flip': 'אמרי באנגלית, ואז הפכי', 'Say it, then flip': 'אמרי, ואז הפכי',
  'Interventions': 'התערבויות', 'Autonomic': 'אוטונומי', 'Autonomic:': 'אוטונומי:', 'Exercise / atropine': 'מאמץ / אטרופין', 'exercise / atropine': 'מאמץ / אטרופין', 'Adenosine IV (AV-node block #–# s)': 'אדנוזין IV (חסימת צומת AV ל-#–# ש׳)', 'MI evolution time': 'זמן התפתחות האוטם',
  'Serum potassium': 'אשלגן בדם', 'K⁺ # mEq/L': 'K⁺ # mEq/L', 'Normal to pathology morph': 'מעבר הדרגתי מתקין לפתולוגי', 'Clickable heart territories': 'אזורי לב לחיצים', 'Clickable territory heart': 'לב עם אזורים לחיצים', 'Territory heart': 'לב האזורים', 'Click a wall to see its leads and artery.': 'לחצי על דופן כדי לראות את החיבורים והעורק שלה.',
  'Septal': 'מחיצתי', 'Anterior': 'קדמי', 'Lateral': 'צדדי', 'Inferior': 'תחתון', 'Right ventricle': 'חדר ימין', 'Posterior (behind)': 'אחורי', 'septum': 'מחיצה', 'ant.': 'קדמי', 'lat.': 'צדדי', 'inf.': 'תחתון', 'post.': 'אחורי',
  'Axis finder': 'מציאת הציר', 'Look at the net QRS in I and aVF, then predict:': 'הסתכלי על ה-QRS נטו ב-I וב-aVF, ואז נחשי:', 'normal (# to +#)': 'תקין (# עד +#)', 'Axis #°': 'ציר #°', 'Rate # bpm': 'דופק # לדקה', 'PR # ms': 'PR # מ״ש', 'QRS # ms': 'QRS # מ״ש', 'QTc # ms': 'QTc # מ״ש', '# ms': '# מ״ש', '# mm': '# מ"מ', '# bpm': '# לדקה', '– ms': '– מ״ש', '– bpm': '– לדקה',
  'Name what you see. Underlying condition: hidden until you answer.': 'מה את רואה? המצב מוסתר עד שתעני.', 'Lock my reading and show the question': 'לנעול את הפענוח ולהציג את השאלה', 'New patient': 'מטופל חדש',
  'Tell:': 'ההבדל:', 'Tell (from this page):': 'ההבדל (מהדף הזה):', 'trap page': 'דף המלכודת', 'Open in Atlas →': 'לפתוח באטלס ←', 'details invented [external]': 'הפרטים בדויים [external]', 'Wide QRS: JT / JTc': 'QRS רחב: JT / JTc', 'Modified QTc (QT − ½QRS)': 'QTc מתוקן (QT − ½QRS)',
  // pretest
  'Skip': 'דילוג', 'Next': 'הבא', 'Done': 'סיום', 'Back': 'הקודם', 'Yes': 'כן', 'Clear': 'ניקוי', 'Play': 'הפעלה', 'View': 'תצוגה', 'Explain': 'הסבר', 'Merge': 'מיזוג', 'Close': 'סגירה', 'Cancel': 'ביטול', 'Delete': 'מחיקה',
  // quiz
  'Practice': 'תרגול', 'Drill my weakest': 'חזרה על החלשים', 'Exam simulation': 'סימולציית מבחן', 'Spot-the-Trap Sprint': 'ספרינט מלכודות', 'Flash': 'הבזק', 'Tracker': 'מעקב', "Today's session": 'הסשן של היום', "Today's session (# min)": 'הסשן של היום (# דק׳)',
  'Reviews due + weakest topic + new High-yield cases': 'חזרות שהגיע זמנן + הנושא החלש + מקרים חדשים בתשואה גבוהה',
  'Pick a category and tier. Hints, step-by-step feedback.': 'בחרי קטגוריה ורמה. רמזים והסבר שלב אחר שלב.', 'All categories': 'כל הקטגוריות', 'All tiers': 'כל הרמות', 'Tier # · spot it': 'רמה # · זיהוי', 'Tier # · vignette': 'רמה # · מקרה', 'Tier # · multi-step case': 'רמה # · מקרה רב-שלבי', 'Tier #': 'רמה #',
  'Write-your-reading for every question (always on in Tier #)': 'לכתוב פענוח בכל שאלה (תמיד ברמה #)', 'Start practice': 'להתחיל תרגול', 'Start drill': 'להתחיל חזרה', 'Start exam': 'להתחיל מבחן', 'Start sprint': 'להתחיל ספרינט', 'Start flash': 'להתחיל הבזק', 'Open tracker': 'לפתוח מעקב',
  'Spaced repetition, High-yield weighted, intervals capped by the exam date.': 'חזרה מרווחת, עדיפות לתשואה גבוהה, המרווחים מוגבלים לפי תאריך המבחן.', 'due now.': 'ממתינות עכשיו.',
  '# mixed questions, # minutes, no hints, feedback at the end (like the ~# ECG questions in the exam, HS p.#).': '# שאלות מעורבות, # דקות, בלי רמזים, משוב בסוף (כמו ~# שאלות האק"ג במבחן, HS p.#).',
  '# seconds. One ECG, two look-alike answers. How many can you get?': '# שניות. אק"ג אחד, שתי תשובות דומות. כמה תצליחי?', 'The ECG shows for # seconds, then disappears. Train the gestalt.': 'האק"ג מוצג # שניות ואז נעלם. אימון של מבט ראשון.',
  '# attempts. Heatmap, calibration, confusion matrix, error types.': '# ניסיונות. מפת חום, כיול, מטריצת בלבול, סוגי טעויות.', 'Exam date': 'תאריך המבחן', '# days left': 'נותרו # ימים', 'exam date passed': 'תאריך המבחן עבר', 'Export progress (JSON)': 'ייצוא התקדמות (JSON)', 'Import…': 'ייבוא…',
  '← Quiz home': '→ לבית הבוחן', 'Question #/#': 'שאלה #/#', 'Question': 'שאלה', 'Step # of #': 'שלב # מתוך #', 'Extra leads V#R · V#–V#': 'חיבורים נוספים V#R · V#–V#', 'Hint #/#': 'רמז #/#', 'Hint /#': 'רמז /#',
  'Write your reading first': 'קודם כתבי את הפענוח שלך', '(mandatory in Tier #): rate, rhythm, intervals, axis, QRS, ST/T, diagnosis.': '(חובה ברמה #): דופק, קצב, מרווחים, ציר, QRS,‏ ST/T, אבחנה.', 'e.g. sinus #, PR #, QRS # LBBB, concordant STE V#–V# …': 'למשל sinus #, PR #, QRS # LBBB, concordant STE V#–V# …',
  'Confidence (required):': 'ביטחון (חובה):', 'Sure': 'בטוחה', 'Think so': 'חושבת', 'Guess': 'ניחוש', 'Submit': 'שליחה', 'Next step': 'השלב הבא', 'Next question': 'השאלה הבאה', 'See full feedback': 'למשוב המלא',
  '✓ Correct': '✓ נכון', '✗ Not this one': '✗ לא זו', 'Your answer:': 'התשובה שלך:', 'Why the other options are wrong': 'למה שאר התשובות שגויות', 'external': 'חיצוני',
  '✓ All steps correct': '✓ כל השלבים נכונים', '◐ Partly correct': '◐ נכון חלקית', '✗ Missed': '✗ שגוי', '#/# steps · unaided': '#/# שלבים · בלי רמזים', '#/# steps · # hint(s) used': '#/# שלבים · # רמזים', 'Visual diff': 'השוואה חזותית',
  'Proof from this tracing (measured)': 'הוכחה מהאק"ג הזה (נמדד)', 'Your reading vs the model': 'הפענוח שלך מול פענוח המודל', 'You wrote': 'כתבת', 'Model': 'מודל', 'Key terms:': 'מונחי מפתח:', 'What went wrong? (tag it, the tracker counts them)': 'מה השתבש? (סמני, המעקב סופר)',
  'Knowledge gap': 'פער ידע', 'Misread the tracing': 'קראתי לא נכון את האק"ג', 'Fell for a look-alike': 'נפלתי בדומה', 'Measurement error': 'טעות מדידה', 'Rushed': 'מיהרתי', 'Open the Atlas page →': 'לדף באטלס ←', 'Score #/#': 'ציון #/#',
  'Sprint over': 'הספרינט נגמר', 'Flash done': 'ההבזק נגמר', 'Again': 'שוב', 'Quiz home': 'בית הבוחן', 'Exam simulation: results': 'סימולציית מבחן: תוצאות', 'Session done': 'הסשן הסתיים', '(# questions, multi-step scored per step)': '(# שאלות, רב-שלביות מנוקדות לפי שלב)', 'Review': 'לחזור',
  '# attempts · exam in # days': '# ניסיונות · מבחן בעוד # ימים', 'Heatmap: accuracy by category × tier': 'מפת חום: דיוק לפי קטגוריה × רמה', 'Hinted vs unaided': 'עם רמזים מול בלי', 'Unaided': 'בלי רמזים', 'With hints': 'עם רמזים', 'Only unaided accuracy predicts the exam.': 'רק הדיוק בלי רמזים מנבא את המבחן.',
  'Calibration (per step)': 'כיול (לפי שלב)', 'over-confident': 'ביטחון יתר', 'under-confident': 'ביטחון חסר', 'Target: Sure ≥ #%, Think so ≈ #%, Guess ≈ #%.': 'יעד: בטוחה ≥ #%, חושבת ≈ #%, ניחוש ≈ #%.', 'Confusion matrix (true → your answer)': 'מטריצת בלבול (נכון ← התשובה שלך)', 'No confusions yet.': 'עדיין אין בלבולים.',
  'Error types': 'סוגי טעויות', 'Tag your mistakes after a wrong answer.': 'סמני את הטעויות אחרי תשובה שגויה.', 'By step type': 'לפי סוג שלב', 'Weakest right now (drill queue)': 'החלשים כרגע (תור החזרה)', 'Nothing due.': 'אין חזרות ממתינות.', 'Drill these': 'לחזור עליהם', 'Reset all progress': 'איפוס כל ההתקדמות',
  'Brady / AV block': 'ברדי / חסמי AV', 'Tachy': 'טכי', 'Conduction': 'הולכה', 'Ischaemia': 'איסכמיה', 'Ischaemia & mimics': 'איסכמיה ומחקים', 'Electrolytes': 'אלקטרוליטים', 'Chambers': 'חללים', 'AV blocks': 'חסמי AV',
  'brady': 'ברדי', 'tachy': 'טכי', 'conduction': 'הולכה', 'ischemia': 'איסכמיה', 'electrolytes': 'אלקטרוליטים', 'chambers': 'חללים',
  'practice': 'תרגול', 'drill': 'חזרה', 'exam': 'מבחן', 'today': 'היום', 'Lecture case:': 'מקרה מההרצאה:', 'dx': 'אבחנה', 'finding': 'ממצא', 'calc': 'חישוב', 'interval': 'מרווח', 'territory': 'אזור', 'mech': 'מנגנון', 'mgmt': 'טיפול', 'other': 'אחר',
  'Imported: # attempts in total.': 'יובא: בסך הכול # ניסיונות.', 'This file is not a progress file. Try the progress code on the home screen instead.': 'הקובץ הזה אינו קובץ התקדמות. נסי במקום זה את קוד ההתקדמות במסך הבית.',
  'Delete all quiz progress on this device? Copy your progress code first if you want a backup.': 'למחוק את כל ההתקדמות בבוחן במכשיר הזה? כדאי קודם להעתיק את קוד ההתקדמות כגיבוי.',
  'This ECG (': 'האק"ג הזה (', 'Explain it': 'להסביר',
  'Causal chain': 'שרשרת סיבתית', 'What breaks': 'מה נשבר', 'Vector effect': 'השפעה על הווקטור', 'On paper': 'על הנייר', 'Reading score:': 'ציון הפענוח:', '(– = not written)': '(– = לא נכתב)', 'Rate': 'דופק', 'Rhythm': 'קצב', 'Axis': 'ציר', 'Findings': 'ממצאים', 'Diagnosis': 'אבחנה', 'Model:': 'מודל:', 'How sure were you? (tap = next)': 'כמה היית בטוחה? (הקשה = הבא)', 'Shaky': 'מהססת', 'Solid': 'בטוחה', 'not written': 'לא נכתב',
  // pages
  'Filter pairs': 'סינון זוגות', 'Spot the trap (test me)': 'למצוא את המלכודת (בחני אותי)', 'Look-alike morph A to B': 'מעבר הדרגתי מ-A ל-B', '# pairs from the Atlas look-alike links, High-yield first.': '# זוגות מקישורי הדומים באטלס, תשואה גבוהה קודם.', 'Compare with the Atlas': 'להשוות לאטלס',
  'Narrow-complex tachycardia': 'טכיקרדיה עם QRS צר', 'Wide QRS at a normal rate': 'QRS רחב בדופק תקין', 'Slow heart (< #) / dropped beats': 'לב איטי (< #) / פעימות חסרות', 'Slow heart': 'לב איטי', 'ST elevation: STEMI or mimic?': 'עליות ST: STEMI או מחקה?', 'Frontal axis': 'ציר חזיתי', 'Regular or irregular?': 'סדיר או לא סדיר?',
  'Healthy heart. Pick something to break.': 'לב בריא. בחרי משהו לשבור.', 'Heal the heart': 'לרפא את הלב', 'Healthy': 'בריא', 'Machine reading (from the measured signal)': 'פענוח מכונה (מהאות הנמדד)', 'What breaks': 'מה נשבר', 'What breaks?': 'מה נשבר?',
  'Reference & cheat sheet': 'עזר ודף סיכום', 'Print cheat sheet': 'הדפסת דף סיכום', 'Reading order (HS p.#)': 'סדר הפענוח (HS p.#)', 'ST criteria': 'קריטריונים ל-ST', 'Territories': 'אזורים', 'Escape rates': 'קצבי מפלט', 'Coronaries': 'עורקים כליליים', 'Right ventricle': 'חדר ימין',
  'Hebrew terms (# cards)': 'מונחים בעברית (# כרטיסים)', 'Condition cards (#)': 'כרטיסי מצבים (#)',
  // lab
  'Slow heart animation': 'אנימציית לב איטית', 'Vectors & VCG': 'וקטורים ו-VCG', 'Action potential': 'פוטנציאל פעולה', 'Artifact Lab': 'מעבדת ארטיפקטים', 'Artifact or pathology?': 'ארטיפקט או פתולוגיה?', 'Draw-it': 'לצייר', 'Serial ECGs': 'אק"ג סדרתיים', 'Teach-back': 'ללמד בחזרה', 'Readiness': 'מוכנות', 'Anki export': 'ייצוא ל-Anki',
  'Deeper tools. Each uses the same engine and measurement code as the Atlas.': 'כלים להעמקה. כולם משתמשים באותו מנוע ובאותה מדידה כמו האטלס.', 'Reveal the real lead II': 'לחשוף את lead II האמיתי', 'Draw one beat of': 'ציירי פעימה אחת של',
  'No artifact (true pathology)': 'אין ארטיפקט (פתולוגיה אמיתית)', 'Limb-lead reversal (LA ↔ RA)': 'החלפת חיבורי גפיים (LA ↔ RA)', 'Tremor (e.g. Parkinson)': 'רעד (למשל פרקינסון)', 'Baseline wander (breathing / loose electrode)': 'נדידת קו בסיס (נשימה / אלקטרודה רופפת)', '# Hz electrical interference': 'הפרעה חשמלית # Hz',
  'Unaided quiz (last #)': 'בוחן בלי רמזים (# אחרונים)', 'Today:': 'היום:', 'Conduction system': 'מערכת ההולכה', 'Atria / SA node': 'עליות / צומת SA', 'AV node / His': 'צומת AV / His', 'Bundle branches': 'ענפי הצרור', 'Vector effect': 'השפעה על הווקטור', 'Solid loop': 'לולאה רציפה', 'dashed': 'מקווקו', 'Time since occlusion': 'זמן מהחסימה',
  'Observation:': 'תצפית:', 'What do you see on paper (which leads)?': 'מה רואים על הנייר (באילו חיבורים)?', 'What happens to the vectors?': 'מה קורה לווקטורים?', 'baseline of the series': 'בסיס הסדרה',
  // help / sync / notices (strings not already written in both languages)
  'Help and controls': 'עזרה ומקשים', 'Progress code': 'קוד התקדמות', 'Tour': 'סיור', 'Skip tour': 'דילוג על הסיור'
};
window.ECG_HE_PREFIX = [
  ['Predict first, then it reveals. Leads to inspect:', 'נחשי קודם, ואז זה נחשף. חיבורים לבדיקה:'],
  ['This ECG (', 'האק"ג הזה ('], ['Open ', 'לפתוח: '], ['→ ', '← '],
  ['Leads:', 'חיבורים:'], ['Artery:', 'עורק:'], ['vs previous:', 'לעומת הקודם:']
];
