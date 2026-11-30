/* Hebrew layer for the quiz. Add new batches as questions-he-NN.js; they are merged here by question id.
   apply(q) adds why_he / text_he on options, hints[].he, management.doHe / neverDoHe (existing Hebrew wins). */
const fs = require('fs'), path = require('path');
const HE = {};
for (const f of fs.readdirSync(__dirname).filter(f => /^questions-he-\d+\.js$/.test(f)).sort()) Object.assign(HE, require(path.join(__dirname, f)));
/* step prompts that have no Hebrew in the source, keyed by the English text */
const ASK = {
 "Step 1 — What is the rhythm?": "שלב 1 — מה הקצב?",
 "Step 2 — Where is the escape rhythm from?": "שלב 2 — מאיפה קצב ה-escape?",
 "Step 3 — Work-up before deciding on a device?": "שלב 3 — איזה בירור לפני החלטה על קוצב?",
 "Step 4 — Definitive treatment?": "שלב 4 — מה הטיפול הדפיניטיבי?",
 "Step 1 — Key ECG findings?": "שלב 1 — מהם ממצאי ה-ECG העיקריים?",
 "Step 2 — First drug, right now?": "שלב 2 — איזו תרופה ראשונה, עכשיו?",
 "Step 3 — Next, to shift K⁺ into the cells?": "שלב 3 — ואחר כך, כדי להכניס K⁺ לתאים?",
 "Step 4 — Definitive removal?": "שלב 4 — איך מוציאים את האשלגן מהגוף?",
 "Step 1 — Territory?": "שלב 1 — איזו טריטוריה?",
 "Step 2 — What extra ECG do you record now?": "שלב 2 — איזה ECG נוסף רושמים עכשיו?",
 "Step 3 — V4R shows ST elevation. Meaning?": "שלב 3 — ב-V4R יש ST elevation. מה המשמעות?",
 "Step 4 — Management of the hypotension?": "שלב 4 — איך מטפלים בתת לחץ הדם?",
 "Step 1 — Classify the tachycardia": "שלב 1 — סווג את הטכיקרדיה",
 "Step 2 — Adenosine is given (new strip). What happens?": "שלב 2 — ניתן adenosine (רישום חדש). מה קורה?",
 "Step 3 — Diagnosis?": "שלב 3 — מה האבחנה?",
 "Step 4 — Long-term considerations?": "שלב 4 — מה שוקלים לטווח ארוך?",
 "Step 1 — Rhythm?": "שלב 1 — מה הקצב?",
 "Step 2 — Level of the block?": "שלב 2 — באיזו רמה החסם?",
 "Step 3 — A resident gives atropine (new strip). What happens and why?": "שלב 3 — מתמחה נותן atropine (רישום חדש). מה קורה ולמה?",
 "Step 4 — Treatment?": "שלב 4 — מה הטיפול?",
 "Step 1 — Diagnosis?": "שלב 1 — מה האבחנה?",
 "Step 2 — Which drugs are FORBIDDEN?": "שלב 2 — אילו תרופות אסורות?",
 "Step 3 — He is stable. Acute treatment?": "שלב 3 — הוא יציב. מה הטיפול החריף?",
 "Step 4 — Definitive therapy?": "שלב 4 — מה הטיפול הדפיניטיבי?",
 "Step 2 — ST changes?": "שלב 2 — מה שינויי ה-ST?",
 "Step 3 — Why is she hypotensive?": "שלב 3 — למה לחץ הדם שלה נמוך?",
 "Step 4 — Management?": "שלב 4 — מה הניהול?",
 "Step 1 — First ECG?": "שלב 1 — מה רואים ב-ECG הראשון?",
 "Step 2 — Right-arm radiation means…": "שלב 2 — הקרנה ליד ימין משמעותה…",
 "Step 3 — Pain returns; second ECG (new strip). Findings?": "שלב 3 — הכאב חוזר; ECG שני (רישום חדש). מה הממצאים?",
 "Step 1 — What do V1–V3 show?": "שלב 1 — מה רואים ב-V1–V3?",
 "Step 2 — Next step?": "שלב 2 — מה הצעד הבא?",
 "Step 3 — V7–V9 show 1 mm STE. Diagnosis + artery?": "שלב 3 — ב-V7–V9 יש STE של 1 מ\"מ. אבחנה + עורק?"
};
function apply(q) {
  q.steps.forEach(s => { if (!s.ask.he && ASK[s.ask.en]) s.ask.he = ASK[s.ask.en]; });
  const t = HE[q.id];
  if (!t) return q;
  if (t.a) q.steps.forEach((s, i) => { if (!s.ask.he && t.a[i]) s.ask.he = t.a[i]; });
  q.steps.forEach((s, i) => s.options.forEach((o, j) => { const x = t.o[i] && t.o[i][j]; if (x) { o.text_he = x[0]; o.why_he = x[1]; } }));
  q.hints.forEach((h, i) => { if (t.h[i]) h.he = t.h[i]; });
  const m = q.management;
  if (m && !m.doHe && t.do) m.doHe = t.do;
  if (m && !m.neverDoHe && t.no) m.neverDoHe = t.no;
  return q;
}
module.exports = { HE, apply };
