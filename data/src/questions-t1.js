/* Tier-1 questions, hand-written (replaces the old auto-generated "what's on this ECG?" items).
   Same compact form as data/src/questions.js (tools/gen-questions.js expands + lints them):
   Option: [text, 1|0, why, src ("HS68,69 AB5" | "X" = external), condId?]. Hints: [text, 'II|V1'] (spotlight leads), exactly 3.
   Causal chain and Do/Never-do default to the primary condition's Atlas entry (sourced there) unless given here (chain / mg).
   Kinds: dx (spot the diagnosis; must include an Atlas look-alike), finding (wave shape / threshold), calc (rate, axis, QTc, voltage),
   interval, territory (leads / culprit artery), mech (mechanism). Every fact is from extracted/ (BR/TA/AB/HS pages) or tagged external. */
const Q = [];
const t1 = (id, cat, conds, ecg, stem, ask, kind, opts, hints, extra) => Q.push(Object.assign({ id, cat, tier: 1, conds, ecg, stem, steps: [{ ask: ask.en, he: ask.he, kind, opts }], hints }, extra || {}));
const ST = (en, he) => ({ en, he });

// ================================================================ BRADY / AV BLOCK ================================================================
t1('T1-BRADY-RATE', 'brady', ['sinus_brady'], { c: ['sinus_brady'] },
  ST('A 12-lead ECG at 25 mm/s. Use 300 ÷ the number of big boxes between two R waves.', 'אק"ג 12 חיבורים במהירות 25 מ"מ/שנייה. חשב/י דופק לפי 300 חלקי מספר המשבצות הגדולות בין שני גלי R.'),
  ST('What are the rate and the rhythm?', 'מה הדופק ומה הקצב?'), 'dx', [
    ['Sinus bradycardia: rate < 60, P before every QRS', 1, 'Rate < 60/min, with an upright P before every QRS and a constant PR. The R–R spans more than 5 big boxes, so the rate is below 300 ÷ 5 = 60. Every QRS has a P that is upright in II with a constant PR, so the rhythm is sinus. Sinus + < 60 = sinus bradycardia.', 'HS41,42 BR2,5', 'sinus_brady'],
    ['Normal sinus rhythm: rate 60–100, P before every QRS', 0, 'Normal sinus needs an R–R of 3–5 big boxes (300 ÷ 5 = 60, 300 ÷ 3 = 100). Here the R–R is longer than 5 big boxes, so the rate is under 60.', 'HS41,42'],
    ['2:1 AV block: rate ~40, every second P blocked', 0, 'The look-alike. In 2:1 block a second, non-conducted P sits between the QRS complexes (often on the T wave), so the atrial rate is double the ventricular rate. Here there is exactly one P per QRS and each one conducts.', 'BR3,4', 'avb21'],
    ['Junctional escape: rate 40–60, no P before QRS', 0, 'A junctional escape is narrow at 40–60/min but has no upright sinus P before each QRS. Here a normal P precedes every QRS with a normal PR.', 'HS41,46']],
  [['Count the big boxes between two consecutive R waves.', 'II'], ['Is there one upright P before every QRS in II, with the same PR each time?', 'II|I'], ['R–R > 5 big boxes → rate < 60. Sinus P + constant PR → sinus bradycardia.', 'II']],
  { proof: ['Rate {HR} bpm', 'PR {PR} ms', 'QRS {QRS} ms'], kw: ['sinus', 'brady', '<60', 'P', 'PR'] });

t1('T1-BRADY-SSS', 'brady', ['sss'], { c: ['sss'] },
  ST('A 75-year-old with dizzy spells. Rhythm strip from a Holter.', 'בן 75 עם סחרחורות חוזרות. רצועת קצב מהולטר.'),
  ST('What does the strip show?', 'מה רואים ברצועה?'), 'dx', [
    ['Sick sinus (tachy-brady): AF that stops, then a long pause', 1, 'Fast AF stops, a long pause with no P waves follows, then slow sinus rhythm. Fast AF suppresses the SA node (overdrive suppression). When the AF stops, a sick node needs a long time to recover (prolonged sinus-node recovery time), so there is a pause with no P and no QRS, then a slow sinus rhythm. The pause is what causes the dizziness or syncope.', 'BR5,6 HS74', 'sss'],
    ['Atrial fibrillation only: irregular, no P waves, no long pauses', 0, 'The look-alike. AF explains the irregular fast part, but not the long pause with no atrial activity nor the slow sinus P waves that follow. The whole sequence is the tachy-brady form of sick sinus.', 'BR6 TA9', 'af'],
    ['Mobitz II AV block: fixed PR, sudden dropped QRS', 0, 'A Mobitz II pause contains a P wave that is not conducted, and the P–P stays regular. Here the pause has no P wave at all: the SA node is silent, not the AV node.', 'BR3 HS78', 'mobitz2'],
    ['Sinus bradycardia: regular P before each QRS, rate < 60', 0, 'Sinus bradycardia is a steady slow sinus rhythm. It does not explain the run of AF or the abrupt long pause.', 'BR5', 'sinus_brady']],
  [['Split the strip into three parts: before, during and after the pause.', 'II'], ['What is the rhythm just before the pause, and is there any P wave inside the pause?', 'II'], ['Fast AF → long pause → slow sinus = overdrive suppression of a sick SA node.', 'II']],
  { proof: ['Rate {HR} bpm (average)', 'R–R variability {RRCV}'], kw: ['tachy-brady', 'AF', 'pause', 'sick sinus', 'pacemaker'] });

t1('T1-BRADY-AVB1', 'brady', ['avb1'], { c: ['avb1'] },
  ST('A 58-year-old on a β-blocker, routine ECG.', 'בן 58 המטופל בחוסם בטא, אק"ג שגרתי.'),
  ST('Measure the PR interval. What is the finding?', 'מדוד/י את מקטע ה-PR. מה הממצא?'), 'dx', [
    ['1st-degree AV block: PR > 200 ms, every P conducted', 1, 'PR above 200 ms (more than 5 small boxes, more than 1 big box) and constant. Normal PR is 120–200 ms (3–5 small boxes of 40 ms). Here it is longer than one big box and the same every beat, and every P is followed by a QRS. That is 1st-degree AV block, a slow AV node, usually benign and not a reason to pace.', 'BR2,3 HS37,46', 'avb1'],
    ['Normal conduction: PR 120–200 ms, every P conducted', 0, 'The normal range ends at 200 ms (5 small boxes = 1 big box). This PR is longer than one big box.', 'BR2 HS37'],
    ['Mobitz I: PR lengthens beat by beat until a drop', 0, 'The look-alike. In Mobitz I the PR lengthens beat by beat until a QRS is dropped. Here the long PR is constant and no beat is dropped.', 'BR3,4', 'mobitz1'],
    ['Pre-excitation: short PR < 120 ms with delta wave', 0, 'Pre-excitation gives a PR < 120 ms with a delta wave: the opposite direction.', 'TA7 HS42', 'wpw']],
  [['Find the start of the P wave and the start of the QRS in lead II.', 'II'], ['Count the small boxes between them (1 small box = 40 ms).', 'II'], ['More than 5 small boxes = more than 200 ms. Is the PR the same every beat, with no dropped QRS?', 'II|V1']],
  { proof: ['PR {PR} ms (normal 120–200)', 'Rate {HR} bpm'], kw: ['PR', '200', '1st-degree', 'constant'] });

t1('T1-BRADY-MOBITZ1', 'brady', ['mobitz1'], { c: ['mobitz1'] },
  ST('A 30-year-old, asymptomatic, ECG at night on telemetry.', 'בן 30, ללא תסמינים, אק"ג בלילה בניטור.'),
  ST('What is the conduction pattern?', 'מהי תבנית ההולכה?'), 'dx', [
    ['Mobitz I (Wenckebach): PR lengthens until a P is dropped', 1, 'The PR lengthens beat by beat until a P is not conducted; the PR after the pause is the shortest. Decremental AV-node conduction: each impulse arrives earlier in the node\'s relative refractory period, so the PR grows until one P meets the absolute refractory period and is blocked. The cycle then restarts with a short PR. Almost always AV-nodal and benign.', 'BR3,4 HS46,77', 'mobitz1'],
    ['Mobitz II: constant PR, then a sudden dropped QRS', 0, 'The key look-alike. In Mobitz II the PR is constant before and after the dropped beat. Here the PR grows before the drop and is shortest after it.', 'BR3 HS78', 'mobitz2'],
    ['Blocked PAC: premature P on the T wave, not conducted', 0, 'A blocked PAC comes early and usually has a different shape (often hidden in the T). Here the P–P interval stays regular and the blocked P arrives on time.', 'TA4 BR4', 'pac'],
    ['2:1 AV block: every second P blocked, fixed PR', 0, 'In 2:1 block every second P is blocked, so you never see two conducted beats in a row and cannot judge PR progression. Here there are groups of several conducted beats.', 'BR3,4', 'avb21']],
  [['Mark every P wave: is the P–P regular?', 'II'], ['Measure the PR of each beat in the group before the pause.', 'II|V1'], ['Growing PR → dropped QRS → short PR again = Wenckebach.', 'II']],
  { proof: ['Ventricular rate {HR} bpm', 'QRS {QRS} ms (narrow: AV-nodal block)'], kw: ['Wenckebach', 'progressive', 'PR', 'drop', 'Mobitz I'] });

t1('T1-BRADY-MOBITZ2', 'brady', ['mobitz2'], { c: [{ id: 'mobitz2', stage: 'wide' }] },
  ST('A 72-year-old with exertional dizziness.', 'בן 72 עם סחרחורת במאמץ.'),
  ST('Which reading is correct?', 'איזו פענוח נכון?'), 'dx', [
    ['Mobitz II: constant PR, wide QRS → permanent pacemaker', 1, 'Constant PR, a sudden non-conducted P and a wide QRS point to an infra-Hisian block: permanent pacemaker even without symptoms. The PR does not change before the drop, and the conducted QRS is wide: the block is in the His–Purkinje system. Mobitz II is pathological, can progress to complete block at any moment, and needs pacing even in a stable patient.', 'BR3,5,7 HS78', 'mobitz2'],
    ['Mobitz I: PR lengthens, narrow QRS → pace if symptomatic', 0, 'The look-alike. Mobitz I has progressive PR lengthening before the drop and a narrow QRS. Here the PR is fixed and the QRS is wide.', 'BR3,5', 'mobitz1'],
    ['Blocked PACs: premature P, not conducted → no treatment', 0, 'A blocked PAC comes early. Here the non-conducted P arrives exactly on time (regular P–P).', 'TA4 BR4', 'pac'],
    ['2:1 AV block: every second P blocked → level unclear', 0, 'In pure 2:1 block you cannot see the PR behaviour. Here there are consecutive conducted beats with a fixed PR, so the pattern is classifiable as Mobitz II.', 'BR3,4', 'avb21']],
  [['Is the P–P regular?', 'II'], ['Compare the PR before and after the dropped beat.', 'II|V1'], ['Fixed PR + sudden drop + wide QRS = infra-Hisian Mobitz II → pacemaker.', 'V1|II']],
  { proof: ['PR {PR} ms (constant)', 'QRS {QRS} ms', 'Ventricular rate {HR} bpm'], kw: ['Mobitz II', 'constant PR', 'wide', 'pacemaker'],
    mg: { do: ['Permanent pacemaker even if asymptomatic', 'Transcutaneous / temporary pacing if unstable'], no: ['Do not rely on atropine: it can worsen infra-nodal block'], src: 'BR5,7 HS78,80' } });

t1('T1-BRADY-21', 'brady', ['avb21'], { c: [{ id: 'avb21', stage: 'type1' }] },
  ST('A 70-year-old with fatigue. HR 40.', 'בן 70 עם עייפות. דופק 40.'),
  ST('Compare the atrial and the ventricular rate. What is it?', 'השווה/י את קצב העליות לקצב החדרים. מה האבחנה?'), 'dx', [
    ['2:1 AV block: every second P is not conducted', 1, 'The atrial rate is about twice the ventricular rate; every second P (often on the T wave) is not conducted. Mark the P waves: one is before each QRS and another, on time, near the end of the T wave. The P–P is regular and every second P is blocked. In 2:1 the type (I vs II) must be judged from the PR, QRS width and autonomic response.', 'BR3,4 HS78', 'avb21'],
    ['Sinus bradycardia: P before every QRS, one to one', 0, 'The look-alike. Sinus bradycardia has one P per QRS. Here a second P hides at the end of each T wave, so the atria run at about twice the ventricular rate.', 'BR5', 'sinus_brady'],
    ['Complete AV block: P and QRS completely unrelated', 0, 'In complete block the PR varies because P and QRS are unrelated. Here every conducted P has the same PR.', 'BR4', 'cavb'],
    ['Mobitz I: PR lengthens until a P is dropped', 0, 'Mobitz I needs at least two consecutive conducted beats to show PR prolongation. With 2 P per QRS you cannot see progression, so call it 2:1 block.', 'BR3,4 HS78', 'mobitz1']],
  [['Look for a second P wave hidden on or after the T wave.', 'II|V1'], ['Is the P–P regular?', 'II'], ['Two P per QRS with a fixed conducted PR = 2:1 AV block.', 'II']],
  { proof: ['Ventricular rate {HR} bpm', 'Atrial rate {ATRIAL} /min', 'Conducted PR {PR} ms', 'QRS {QRS} ms'], kw: ['2:1', 'P', 'blocked', 'PR'] });

t1('T1-BRADY-CAVB', 'brady', ['cavb'], { c: [{ id: 'cavb', stage: 'ventricular' }] },
  ST('An 80-year-old with syncope. HR 30.', 'בן 80 עם התעלפות. דופק 30.'),
  ST('Which finding proves complete AV block?', 'איזה ממצא מוכיח חסם AV מלא?'), 'dx', [
    ['AV dissociation: regular P–P and R–R, changing PR', 1, 'P–P and R–R are each regular but unrelated, with a wide escape at 20–40/min. In 3rd-degree block no P conducts. The atria and the ventricles each keep their own regular rate and the P waves "march through" the QRS complexes. A wide escape at 20–40/min comes from the ventricles (block below the His).', 'BR3,4 HS46,79', 'cavb'],
    ['2:1 block: every second P blocked, fixed conducted PR', 0, 'That is 2:1 block (the look-alike): P and QRS are still related, with the same PR before each QRS.', 'BR3,4', 'avb21'],
    ['Mobitz II: fixed PR with an occasional dropped QRS', 0, 'That is Mobitz II: most P waves conduct with a fixed PR.', 'BR3 HS78', 'mobitz2'],
    ['Sinus bradycardia: a slow P before every QRS, fixed PR', 0, 'That is sinus bradycardia: every P conducts.', 'BR5', 'sinus_brady']],
  [['Mark every P wave with calipers.', 'II'], ['Is the PR the same before each QRS?', 'II|V1'], ['Regular P + regular QRS + changing PR = AV dissociation = complete block.', 'II']],
  { proof: ['Ventricular rate {HR} bpm', 'Atrial rate {ATRIAL} /min', 'QRS {QRS} ms'], kw: ['complete', 'dissociation', 'escape', 'wide', 'pacemaker'] });

t1('T1-BRADY-ESCAPE', 'brady', ['cavb'], { c: [{ id: 'cavb', stage: 'junctional' }] },
  ST('Complete AV block. The escape QRS is narrow.', 'חסם AV מלא. קומפלקס ה-QRS של קצב המפלט צר.'),
  ST('Where does the escape rhythm come from?', 'מאיפה מגיע קצב המפלט?'), 'mech', [
    ['Junctional escape: narrow QRS, rate 40–60/min', 1, 'The escape arises at the AV junction / His, giving a narrow QRS at 40–60/min. The fastest pacemaker below the block takes over. A narrow QRS means the ventricles are activated through the normal His–Purkinje system, so the escape is junctional, typically 40–60/min.', 'BR3 HS41,46'],
    ['Ventricular escape: wide QRS, rate 20–40/min', 0, 'A ventricular escape is wide (cell-to-cell activation) and slower, 20–40/min. This one is narrow.', 'BR3 HS41,46'],
    ['Atrial escape: abnormal P shape, rate 60–80/min', 0, 'An atrial focus would make P waves that conduct. In complete block nothing from above conducts.', 'HS41'],
    ['Sinus node: upright P before every QRS, 60–100/min', 0, 'The sinus node is still firing (regular P waves), but none of its impulses reach the ventricles.', 'HS79']],
  [['Measure the escape QRS width.', 'V1|II'], ['Measure the escape rate.', 'II'], ['Narrow + 40–60/min = junctional; wide + 20–40/min = ventricular.', 'II']],
  { proof: ['Escape rate {HR} bpm', 'QRS {QRS} ms', 'Atrial rate {ATRIAL} /min'], kw: ['junctional', 'narrow', '40–60', 'escape'] });

// ================================================================ TACHY ================================================================
t1('T1-TACHY-PAC', 'tachy', ['pac'], { c: ['pac'] },
  ST('A 40-year-old with "skipped beats".', 'בן 40 המתאר "החסרות פעימה".'),
  ST('What is the early beat?', 'מהי הפעימה המוקדמת?'), 'dx', [
    ['PAC: early P, narrow QRS, non-compensatory pause', 1, 'The early P has a different shape, and the R–R around the beat is < 2 normal R–R. An ectopic atrial focus fires early. Its impulse spreads back into the SA node and resets it, so the next sinus beat comes sooner than "on schedule": the pause is not compensatory. The QRS is narrow because conduction below the AV node is normal.', 'TA4,5 HS82', 'pac'],
    ['PVC: wide QRS, no P, fully compensatory pause', 0, 'The look-alike. A PVC is wide and bizarre with no preceding P, and it does not reset the SA node, so the pause is fully compensatory (exactly 2 R–R).', 'TA5 HS83', 'pvc'],
    ['Mobitz II: sudden dropped QRS after a constant PR', 0, 'A Mobitz II drop is a P that arrives on time and is not conducted. Here an extra beat comes early.', 'BR3', 'mobitz2'],
    ['Multifocal atrial tach: ≥ 3 P shapes, irregular', 0, 'MAT is a continuous irregular rhythm > 100/min with at least 3 P shapes. Here there is a dominant sinus rhythm with single early beats.', 'TA3 HS84', 'mat']],
  [['Find the beat that comes early.', 'II'], ['Is there a P before it, and does it look like the sinus P?', 'II|V1'], ['Measure the R–R before + after the early beat: less than 2 normal R–R = non-compensatory = PAC.', 'II']],
  { proof: ['Rate {HR} bpm', 'QRS {QRS} ms', 'R–R variability {RRCV}'], kw: ['PAC', 'early P', 'non-compensatory', 'narrow'] });

t1('T1-TACHY-PVC', 'tachy', ['pvc'], { c: ['pvc'] },
  ST('A 55-year-old, routine ECG.', 'בן 55, אק"ג שגרתי.'),
  ST('Which description of the early beat is correct?', 'איזה תיאור של הפעימה המוקדמת נכון?'), 'dx', [
    ['PVC: wide bizarre QRS, no P, fully compensatory pause', 1, 'The T wave is opposite to the QRS and the pause equals exactly 2 R–R. A ventricular focus fires early and activates the ventricles cell to cell (wide). The impulse usually cannot travel back through the AV node to reset the SA node, so the sinus rhythm continues undisturbed and the pause is exactly compensatory.', 'TA5 HS83,90', 'pvc'],
    ['PAC with aberrancy: early P, wide QRS, incomplete pause', 0, 'The look-alike. An aberrant PAC can be wide, but it has an early P before it and a non-compensatory pause.', 'HS83 TA4', 'pac'],
    ['Ventricular tachycardia: run of ≥ 3 wide beats in a row', 0, 'VT is a fast ventricular RHYTHM (a run of beats). This is a single early beat.', 'HS90', 'vt_mono'],
    ['Ventricular escape: late wide beat after a long pause', 0, 'An escape beat comes LATE, after a pause, to rescue a slow rhythm. This beat comes early.', 'HS74,75'],
  ],
  [['Find the wide beat.', 'II|V1'], ['Is there a P before it?', 'II'], ['R–R before + after = exactly 2 R–R → compensatory → PVC.', 'II']],
  { proof: ['Sinus rate {HR} bpm', 'Baseline QRS {QRS} ms'], kw: ['PVC', 'wide', 'no P', 'compensatory'] });

t1('T1-TACHY-RATE', 'tachy', ['sinus_tach'], { c: ['sinus_tach'] },
  ST('A 25-year-old with fever 39 °C. Use 300 ÷ big boxes between R waves.', 'בן 25 עם חום 39. חשב/י דופק לפי 300 חלקי מספר המשבצות הגדולות בין גלי R.'),
  ST('What are the rate and the rhythm?', 'מה הדופק ומה הקצב?'), 'dx', [
    ['Sinus tachycardia: ~105–125/min, upright P before QRS', 1, 'The R–R is between 2 and 3 big boxes, giving about 105–125/min, and every QRS has an upright P. R–R of 3 big boxes = 100, 2.5 = 120, 2 = 150. Each QRS has a normal upright P in II with a fixed PR, so this is sinus tachycardia: a response to a cause (fever, pain, anaemia, PE, hypovolaemia, hyperthyroidism). Treat the cause.', 'HS42,82 TA2', 'sinus_tach'],
    ['Atrial tachycardia: ectopic P shape, rate 150–250/min', 0, 'The look-alike. A focal AT comes from an atrial focus, often with an abnormal P shape and abrupt onset; adenosine would unmask P waves at an unchanged atrial rate. Here the P is a normal sinus P in a febrile patient. [external: the 150–250/min rate for AT]', 'TA3,7 HS90', 'atrial_tach'],
    ['Atrial flutter 2:1: sawtooth F waves, ventricles ~150', 0, 'Flutter 2:1 runs at about 150 with sawtooth F waves in II, III, aVF and V1. Here the rate is lower and the P waves are normal.', 'TA9 HS84', 'flutter'],
    ['AVNRT: regular, narrow, no visible P, rate 150–250', 0, 'AVNRT is 150–250/min, perfectly regular, with the P buried in the QRS. Here a clear P precedes each QRS.', 'TA6', 'avnrt']],
  [['Count big boxes between two R waves.', 'II'], ['Is there a normal P before each QRS?', 'II|V1'], ['R–R 2–3 big boxes → 100–150/min; normal P → sinus tachycardia.', 'II']],
  { proof: ['Rate {HR} bpm', 'PR {PR} ms'], kw: ['sinus', 'tachycardia', '>100', 'cause'] });

t1('T1-TACHY-AVNRT', 'tachy', ['avnrt'], { c: ['avnrt'] },
  ST('A 28-year-old woman, sudden palpitations, narrow regular tachycardia.', 'בת 28, דפיקות לב פתאומיות, טכיקרדיה צרה וסדירה.'),
  ST('Where is the atrial activity, and what does it tell you?', 'היכן הפעילות העלייתית ומה היא מלמדת?'), 'dx', [
    ['Hidden in or after the QRS: pseudo-r′ in V1 → AVNRT', 1, 'Atrial activity hidden in or at the very end of the QRS: pseudo-r′ in V1, pseudo-S in II/III/aVF. In AVNRT the circuit is inside the AV node, so the atria and ventricles are activated almost simultaneously. The retrograde P is invisible or peeks out at the end of the QRS as a small r′ in V1 or small S in the inferior leads.', 'TA6 HS85', 'avnrt'],
    ['Retrograde P in the ST segment → orthodromic AVRT', 0, 'The look-alike. In AVRT the circuit includes the ventricle and an accessory pathway, so the retrograde P comes later and is separate from the QRS (RP < PR but visible). Here it is buried in the QRS.', 'TA6 HS84,90', 'avrt_ortho'],
    ['Upright P before QRS, long RP → atrial tachycardia', 0, 'RP > PR points to a focal atrial tachycardia. Here no P precedes the QRS.', 'TA6 HS90', 'atrial_tach'],
    ['Sawtooth F waves at 300/min → atrial flutter 2:1', 0, 'That is atrial flutter (II, III, aVF, V1). There is no sawtooth here.', 'TA9', 'flutter']],
  [['Look just before and just after each QRS.', 'II|V1'], ['Compare V1 with a normal V1: is there an extra small r′?', 'V1'], ['No visible P or a pseudo-r′ / pseudo-S at the end of QRS = AVNRT.', 'II|III|aVF|V1']],
  { proof: ['Rate {HR} bpm', 'QRS {QRS} ms (narrow)'], kw: ['AVNRT', 'narrow', 'regular', 'pseudo', 'no P'] });

t1('T1-TACHY-AVRT-ORTHO', 'tachy', ['avrt_ortho'], { c: ['avrt_ortho'] },
  ST('A 24-year-old with known WPW, palpitations. Narrow regular tachycardia.', 'בן 24 ידוע כחולה WPW, דפיקות לב. טכיקרדיה צרה וסדירה.'),
  ST('Which way does the circuit run?', 'באיזה כיוון רץ המעגל?'), 'dx', [
    ['Orthodromic AVRT: down the AV node, up the pathway', 1, 'The QRS is narrow because the ventricles are activated through the AV node; this is ~95% of AVRT. The ventricles are activated through the normal His–Purkinje system, so the QRS is narrow, and the impulse returns to the atria through the pathway. This is the most common tachycardia in WPW, and it is AV-node dependent.', 'TA3,7 HS87', 'avrt_ortho'],
    ['Antidromic AVRT: down the pathway, up the AV node', 0, 'The look-alike. Antidromic activation goes outside the conduction system, so the QRS would be wide and look like VT.', 'TA8 HS87', 'avrt_anti'],
    ['AVNRT: re-entry within two pathways of the AV node', 0, 'AVNRT is re-entry inside the AV node area, without the atria and ventricles in the circuit, and needs no accessory pathway. With known WPW and a separate retrograde P, AVRT is the answer.', 'HS83 TA6', 'avnrt'],
    ['Pre-excited AF: AF conducted down the pathway', 0, 'Pre-excited AF is irregular, wide and very fast. This tachycardia is narrow and regular.', 'TA8 HS87,88', 'af_wpw']],
  [['Is the QRS narrow or wide?', 'V1|II'], ['Is there a retrograde P after the QRS?', 'II|V1'], ['Narrow = down the AV node = orthodromic.', 'V1']],
  { proof: ['Rate {HR} bpm', 'QRS {QRS} ms'], kw: ['orthodromic', 'AVRT', 'narrow', 'accessory pathway'] });

t1('T1-TACHY-AVRT-ANTI', 'tachy', ['avrt_anti'], { c: ['avrt_anti'] },
  ST('A 20-year-old, regular wide-complex tachycardia. His sinus ECG last year showed a short PR and a delta wave.', 'בן 20, טכיקרדיה סדירה עם QRS רחב. באק"ג בסינוס מלפני שנה: PR קצר וגל דלתא.'),
  ST('Most likely mechanism?', 'מה המנגנון הסביר?'), 'dx', [
    ['Antidromic AVRT: wide fully pre-excited QRS, regular', 1, 'The circuit runs down the accessory pathway and back up the AV node. The ventricles are activated cell to cell from the pathway insertion, so the QRS is wide. The lecture key for wide regular tachycardia in a young patient: look at the old sinus ECG. A delta wave proves a pathway, so AVRT is likely.', 'TA3,8 HS87', 'avrt_anti'],
    ['Monomorphic VT: wide regular QRS with AV dissociation', 0, 'The look-alike. A wide regular tachycardia is "VT until proven otherwise" and must be treated as such if unstable. But here the old ECG proves pre-excitation, which makes antidromic AVRT the likely mechanism.', 'TA3 HS87', 'vt_mono'],
    ['SVT with aberrancy: wide QRS from a bundle block', 0, 'Aberrancy conducts down the AV node through a blocked bundle (typical LBBB/RBBB shape). The prior delta wave points to the pathway instead.', 'TA3 HS47', 'svt_aberr'],
    ['Pre-excited AF: wide irregular QRS of varying shape', 0, 'Pre-excited AF is also wide but irregular with varying QRS width. This tachycardia is regular.', 'TA8 HS88', 'af_wpw']],
  [['Regular or irregular?', 'II'], ['Wide: what does the history add?', 'V1|V6'], ['Old delta wave + wide regular tachycardia = antidromic AVRT (still treat as VT if unstable).', 'V1']],
  { proof: ['Rate {HR} bpm', 'QRS {QRS} ms'], kw: ['antidromic', 'wide', 'regular', 'delta', 'VT'] });

t1('T1-TACHY-WPW', 'tachy', ['wpw'], { c: ['wpw'] },
  ST('A 19-year-old, pre-enlistment ECG.', 'בן 19, אק"ג לפני גיוס.'),
  ST('Which triad is on this ECG?', 'איזו שלישייה מופיעה באק"ג?'), 'dx', [
    ['WPW: PR < 120 ms, delta wave, slightly wide QRS', 1, 'The triad: PR < 120 ms, a delta wave (slurred QRS upstroke) and a slightly wide QRS (fusion). An accessory pathway bypasses the AV-node delay, so the ventricles start early (short PR) through slow cell-to-cell conduction (delta), then the normal system catches up: a fusion QRS that is a little wide.', 'TA7 HS47,86', 'wpw'],
    ['LBBB: QRS ≥ 120 ms, QS in V1, no septal q', 0, 'The look-alike. LBBB has a normal PR and a QRS ≥ 120 with QS in V1 and a broad notched R in V6. Here the PR is short and the QRS starts with a slur.', 'AB5 HS68', 'lbbb'],
    ['Nonspecific IVCD: wide QRS without LBBB/RBBB form', 0, 'IVCD is a wide QRS with a normal PR. The short PR and delta wave are the point here.', 'AB2 HS69', 'ivcd'],
    ['1st-degree AV block: PR > 200 ms, narrow QRS', 0, 'The opposite: PR > 200 ms.', 'BR3', 'avb1']],
  [['Measure the PR.', 'II|I'], ['Look at the very start of the QRS.', 'I|V4|V5'], ['Short PR + slur at QRS start = delta wave = pre-excitation.', 'I']],
  { proof: ['PR {PR} ms (< 120)', 'QRS {QRS} ms'], kw: ['short PR', 'delta', 'WPW', 'pre-excitation'] });

t1('T1-TACHY-AF-WPW', 'tachy', ['af_wpw'], { c: ['af_wpw'] },
  ST('A 25-year-old, palpitations, BP 110/70. Very fast, broad, irregular tachycardia.', 'בן 25, דפיקות לב, ל"ד 110/70. טכיקרדיה מהירה מאוד, רחבה ולא סדירה.'),
  ST('Diagnosis, and which drugs are forbidden?', 'מה האבחנה ואילו תרופות אסורות?'), 'dx', [
    ['Pre-excited AF: procainamide, no AV-node blockers', 1, 'AV-nodal blockers (adenosine, β-blockers, verapamil/diltiazem, digoxin) are forbidden; give procainamide if stable and DC cardioversion if unstable. AF impulses reach the ventricles unfiltered through the accessory pathway: rate > 200, irregular, QRS width varying beat to beat. Blocking the AV node sends everything down the pathway → faster rate → VF.', 'TA8 HS87,88', 'af_wpw'],
    ['AF with BBB: β-blocker or diltiazem for rate control', 0, 'The look-alike. AF + BBB is irregular and wide, but every QRS has the same width and the rate is rarely > 200. Here the width varies and the rate is > 200: think accessory pathway.', 'TA4 HS89', 'af_bbb'],
    ['Torsades de pointes: IV magnesium, stop QT drugs', 0, 'TdP twists around the baseline on a background of long QT. Here the chaos is AF conducted down a pathway, without the twisting pattern.', 'HS91 TA4', 'tdp'],
    ['Monomorphic VT: amiodarone, or shock if unstable', 0, 'Monomorphic VT is regular with identical complexes. This rhythm is irregularly irregular.', 'HS90', 'vt_mono']],
  [['Regular or irregular?', 'II'], ['What is the rate, and is the QRS width the same every beat?', 'V1|II|V5'], ['Fast + broad + irregular (> 200) = pre-excited AF. Never block the AV node.', 'II']],
  { proof: ['Rate {HR} bpm', 'QRS {QRS} ms', 'R–R variability {RRCV}'], kw: ['pre-excited AF', 'irregular', 'wide', 'procainamide', 'no AV-nodal blockers'] });

t1('T1-TACHY-AT', 'tachy', ['atrial_tach'], { c: ['atrial_tach'], o: { adenosine: [3, 6.5] } },
  ST('Narrow regular tachycardia. Adenosine is given during this strip.', 'טכיקרדיה צרה וסדירה. ניתן אדנוזין במהלך הרצועה.'),
  ST('What does adenosine do here, and what does it prove?', 'מה עושה האדנוזין כאן ומה זה מוכיח?'), 'mech', [
    ['P waves persist at the same rate → atrial tachycardia', 1, 'Adenosine causes transient AV block that unmasks the P waves; they keep coming at the same rate, so the focus is atrial. Adenosine blocks the AV node for seconds. A rhythm that lives in the atria does not need the node, so the atrial waves continue and become visible while the QRS complexes pause. That unmasks atrial tachycardia.', 'TA7 HS90', 'atrial_tach'],
    ['Rhythm terminates abruptly, sinus returns → AVNRT', 0, 'AV-node-dependent tachycardias (AVNRT, AVRT) STOP when the node is blocked. Here atrial activity continues.', 'TA7 HS90', 'avnrt'],
    ['Sawtooth F waves appear at 300/min → flutter', 0, 'Flutter waves are a continuous sawtooth about one big box apart (300/min). Here the unmasked P waves are discrete and slower.', 'HS89,90', 'flutter'],
    ['No effect on the rate or the P waves → sinus tachycardia', 0, 'A sinus tachycardia would only slow transiently, without the burst of non-conducted P waves seen here [external].', 'X', 'sinus_tach']],
  [['Find the part of the strip where the QRS complexes stop.', 'II'], ['What continues during the pause?', 'II|V1'], ['Atrial waves continue at the same rate = atrial rhythm; abrupt stop = AV-node-dependent.', 'V1']],
  { proof: ['Rate {HR} bpm', 'Atrial rate {ATRIAL} /min'], kw: ['atrial tachycardia', 'adenosine', 'P', 'unmask'] });

t1('T1-TACHY-FLUTTER', 'tachy', ['flutter'], { c: [{ id: 'flutter', stage: '2:1' }] },
  ST('A 68-year-old with palpitations. Regular narrow tachycardia at about 150.', 'בן 68 עם דפיקות לב. טכיקרדיה צרה וסדירה של כ-150.'),
  ST('Work out the atrial and the ventricular rates. Diagnosis?', 'חשב/י את קצב העליות ואת קצב החדרים. מה האבחנה?'), 'dx', [
    ['Atrial flutter 2:1: sawtooth F waves, ventricles ~150', 1, 'The F waves are about 1 big box apart (~300/min), so with 2:1 conduction the ventricles run at ~150. Macro re-entry around the tricuspid valve drives the atria at ~300. The AV node passes every second wave, so the ventricles run regularly at ~150. One F wave hides in the QRS or T: always suspect 2:1 flutter at a rate of 150.', 'TA8,9 HS84,89', 'flutter'],
    ['Sinus tachycardia: upright P before every QRS, ~150', 0, 'The look-alike. Sinus tachycardia has one rounded P per QRS. Here two F waves per QRS make a continuous sawtooth in II, III, aVF.', 'TA9 HS82', 'sinus_tach'],
    ['Atrial fibrillation: no P waves, irregularly irregular', 0, 'AF is irregularly irregular with small chaotic f waves. Flutter is organised and here the ventricles are regular.', 'TA9,10', 'af'],
    ['Atrial tachycardia: ectopic P before QRS, 150–250/min', 0, 'A focal AT has discrete P waves with a flat baseline between them, usually slower than 300 [external: the 150–250/min rate for AT]. Here the baseline is a continuous sawtooth at ~300.', 'TA3 HS89', 'atrial_tach']],
  [['Look at the baseline in II, III, aVF.', 'II|III|aVF'], ['How many atrial waves for each QRS? Check V1 too.', 'V1|II'], ['Waves 1 big box apart = 300/min; 2 per QRS = 150 → flutter 2:1.', 'II']],
  { proof: ['Ventricular rate {HR} bpm', 'Atrial rate {ATRIAL} /min'], kw: ['flutter', 'sawtooth', '300', '2:1', '150'] });

t1('T1-TACHY-AF', 'tachy', ['af'], { c: ['af'] },
  ST('A 74-year-old with hypertension and diabetes, palpitations.', 'בת 74 עם יל"ד וסוכרת, דפיקות לב.'),
  ST('Diagnosis and the main danger?', 'מה האבחנה ומהי הסכנה העיקרית?'), 'dx', [
    ['Atrial fibrillation: no P waves, irregularly irregular', 1, 'A fibrillatory baseline and a narrow QRS; the danger is a clot in the left atrial appendage → stroke. Chaotic atrial wavelets at 350–600/min; the AV node filters at random, so the R–R has no pattern. Management: rate control (β-blocker, non-DHP CCB, digoxin), rhythm control, and anticoagulation by risk factors (HTN, diabetes, prior stroke).', 'TA9,10 HS89', 'af'],
    ['Atrial flutter with variable block: sawtooth F waves', 0, 'The look-alike. Variable-block flutter is irregular too, but with organised sawtooth F waves and R–R intervals that are multiples of the F–F interval.', 'TA9,10 HS84', 'flutter'],
    ['Multifocal atrial tachycardia: ≥ 3 P shapes, irregular', 0, 'MAT is irregular but has clear P waves of at least 3 different shapes. Here there are no discrete P waves.', 'TA3 HS84', 'mat'],
    ['Sinus arrhythmia: P before every QRS, R–R varies', 0, 'Sinus arrhythmia has a normal P before every QRS, with rate changes that follow respiration.', 'HS47,82', 'normal']],
  [['Is the R–R regular?', 'II'], ['Is there a P wave before each QRS?', 'II|V1'], ['No P + irregularly irregular = AF.', 'V1']],
  { proof: ['Rate {HR} bpm', 'R–R variability {RRCV}', 'QRS {QRS} ms'], kw: ['AF', 'irregularly irregular', 'no P', 'anticoagulation'] });

t1('T1-TACHY-MAT', 'tachy', ['mat'], { c: ['mat'] },
  ST('A 70-year-old with an exacerbation of COPD.', 'בן 70 בהחמרת COPD.'),
  ST('What is the rhythm?', 'מהו הקצב?'), 'dx', [
    ['Multifocal atrial tachycardia: > 100, ≥ 3 P shapes', 1, 'Irregular, with a rate above 100 and at least 3 different P-wave shapes. Abnormal automaticity in several atrial foci (stretch, hypoxaemia, lung disease). Each focus has its own rate and P shape, so P morphology and PR vary and the rhythm is irregular.', 'TA3 HS84', 'mat'],
    ['Atrial fibrillation: no P waves, irregularly irregular', 0, 'The look-alike. AF is also irregular, but there are no discrete P waves. Here every QRS has a P, just of varying shape.', 'TA9 HS84', 'af'],
    ['Sinus rhythm + frequent PACs: mostly one P shape', 0, 'With PACs there is one dominant sinus P shape and occasional early ectopic P waves, not continuously changing P waves.', 'TA4', 'pac'],
    ['Wandering atrial pacemaker: ≥ 3 P shapes, rate < 100', 0, 'Same multifocal P waves, but the rate is < 100. Above 100 it is called MAT (the < 100 cut-off is [external]).', 'HS47']],
  [['Is there a P before each QRS?', 'II'], ['Compare the shape of the P waves.', 'II|V1'], ['≥ 3 P shapes + rate > 100 + irregular = MAT.', 'II']],
  { proof: ['Rate {HR} bpm', 'R–R variability {RRCV}'], kw: ['MAT', 'multifocal', '3 P', 'COPD', 'irregular'] });

t1('T1-TACHY-VT-ORIGIN', 'tachy', ['vt_mono'], { c: [{ id: 'vt_mono', stage: 'lbbb_like' }] },
  ST('Sustained monomorphic VT. V1 shows a deep S (LBBB-like pattern).', 'VT מונומורפית ממושכת. ב-V1 גל S עמוק (תבנית דמוית LBBB).'),
  ST('Where does this VT come from?', 'מאיפה מקורה של ה-VT?'), 'mech', [
    ['RV or septum: LV activated last, like RV pacing', 1, 'In VT the QRS shape tells the origin. An LBBB-like shape (deep S in V1) means the RV is activated first and the LV late: an RV or septal origin. An RBBB-like shape (R/S > 1 in V1) means an LV origin.', 'HS90', 'vt_mono'],
    ['LV free wall: RBBB-like QRS, RV activated last', 0, 'An LV origin gives an RBBB-like VT, with a dominant R in V1.', 'HS90'],
    ['Atria with aberrancy: P waves before a wide QRS', 0, 'A wide regular tachycardia is VT until proven otherwise; this question already states it is VT.', 'TA3', 'svt_aberr'],
    ['Accessory pathway: antidromic AVRT, pre-excited QRS', 0, 'That needs a pre-excited sinus ECG; it is a re-entry using the AV node, not a ventricular focus.', 'HS87', 'avrt_anti']],
  [['Look at V1: mainly up or mainly down?', 'V1'], ['Which ventricle is activated last when V1 is mostly negative?', 'V1|V6'], ['LBBB-like = RV / septum; RBBB-like = LV.', 'V1']],
  { proof: ['Rate {HR} bpm', 'QRS {QRS} ms', 'Axis {AXIS}°'], kw: ['VT', 'LBBB-like', 'RV', 'wide'] });

t1('T1-TACHY-ABERR', 'tachy', ['svt_aberr'], { c: ['svt_aberr'] },
  ST('A 50-year-old with a known bundle-branch block. Regular wide tachycardia at 160 with exactly the same QRS shape as his sinus ECG.', 'בן 50 עם חסם צרור ידוע. טכיקרדיה סדירה ורחבה של 160 עם צורת QRS זהה לאק"ג בסינוס.'),
  ST('Most likely mechanism?', 'מה המנגנון הסביר?'), 'dx', [
    ['SVT with aberrancy: regular rhythm via a blocked bundle', 1, 'An SVT conducted down a bundle that is blocked (fixed or rate-dependent) gives a wide QRS with a typical BBB shape. The identical QRS shape to the sinus ECG supports aberrancy [external nuance: always treat as VT if in doubt or unstable].', 'TA3 HS47', 'svt_aberr'],
    ['Monomorphic VT: wide regular QRS, AV dissociation', 0, 'The look-alike, and the safe default for any wide regular tachycardia. Here the identical BBB morphology to the sinus ECG points to aberrant conduction instead.', 'TA3 HS90', 'vt_mono'],
    ['Antidromic AVRT: wide QRS down an accessory pathway', 0, 'Antidromic AVRT needs an accessory pathway (delta wave on the sinus ECG), not a BBB.', 'HS87 TA8', 'avrt_anti'],
    ['AF with BBB: irregularly irregular, wide QRS, no P', 0, 'AF + BBB is irregularly irregular. This tachycardia is regular.', 'TA4', 'af_bbb']],
  [['Regular or irregular?', 'II'], ['Compare the QRS shape with a typical LBBB / RBBB.', 'V1|V6'], ['Regular + typical BBB shape identical to sinus = SVT with aberrancy (but treat as VT if in doubt).', 'V1']],
  { proof: ['Rate {HR} bpm', 'QRS {QRS} ms'], kw: ['aberrancy', 'SVT', 'BBB', 'wide', 'regular'], ext: ['"Same QRS shape as in sinus supports aberrancy" is standard teaching, not stated in the lectures'] });

t1('T1-TACHY-AF-BBB', 'tachy', ['af_bbb'], { c: [{ id: 'af_bbb', stage: 'lbbb' }] },
  ST('An 80-year-old with a known LBBB. Irregular wide tachycardia at about 120.', 'בן 80 עם LBBB ידוע. טכיקרדיה רחבה ולא סדירה של כ-120.'),
  ST('What is the rhythm?', 'מהו הקצב?'), 'dx', [
    ['AF with BBB: irregularly irregular, same QRS width', 1, 'Every QRS is equally wide and the rate is < 200/min. AF gives the irregularity; the fixed BBB makes every beat equally slow and wide. The constant QRS width and a rate under 200 separate it from pre-excited AF.', 'TA4 HS89', 'af_bbb'],
    ['Pre-excited AF: irregular, QRS width varies, > 200/min', 0, 'The look-alike. Pre-excited AF is faster (often > 200) and the QRS width changes beat to beat.', 'TA8 HS88,89', 'af_wpw'],
    ['Torsades de pointes: QRS twists around the baseline', 0, 'TdP is a polymorphic VT whose amplitude twists around the baseline, on a long QT.', 'HS91', 'tdp'],
    ['Monomorphic VT: regular wide QRS, identical beats', 0, 'Monomorphic VT is regular.', 'HS90', 'vt_mono']],
  [['Regular or irregular?', 'II'], ['Is the QRS width constant?', 'V1|V6'], ['Irregular + constant width + rate < 200 = AF with BBB.', 'II']],
  { proof: ['Rate {HR} bpm', 'QRS {QRS} ms', 'R–R variability {RRCV}'], kw: ['AF', 'BBB', 'irregular', 'wide'] });

t1('T1-TACHY-TDP', 'tachy', ['tdp'], { c: ['tdp'] },
  ST('A 60-year-old on an antibiotic and an antipsychotic. Monitor strip.', 'בת 60 המטופלת באנטיביוטיקה ובאנטי-פסיכוטי. רצועת מוניטור.'),
  ST('What is the substrate and the mechanism of this rhythm?', 'מה הבסיס ומה המנגנון של הקצב?'), 'mech', [
    ['Long QT → early afterdepolarisations → polymorphic VT', 1, 'QT-prolonging drugs delay repolarisation (phase 3). EADs during repolarisation trigger beats (R-on-T), and the non-uniform repolarisation lets a polymorphic VT start whose amplitude rotates around the axis. Treat with IV magnesium.', 'TA1,4 HS43,81,91', 'tdp'],
    ['Scar re-entry → monomorphic VT with fixed QRS shape', 0, 'Scar re-entry gives a monomorphic VT with identical complexes. These complexes change in height and direction.', 'TA1 HS90', 'vt_mono'],
    ['Accessory pathway → AF conducted with pre-excitation', 0, 'Pre-excited AF is irregular and wide but does not twist and has no long-QT background.', 'TA8', 'af_wpw'],
    ['Many chaotic ventricular foci → VF, no organised QRS', 0, 'In VF there are no identifiable QRS complexes. Here wide QRS complexes are still visible, changing in amplitude.', 'HS91', 'vf']],
  [['Look at the QT before the run starts.', 'II'], ['How do the complexes change during the run?', 'II|V1'], ['Long QT + twisting polymorphic VT = TdP (EAD-triggered).', 'II']],
  { proof: ['Rate {HR} bpm', 'QTc {QTC} ms'], kw: ['torsades', 'long QT', 'EAD', 'polymorphic', 'magnesium'] });

t1('T1-TACHY-VF', 'tachy', ['vf'], { c: ['vf'] },
  ST('A patient collapses on the ward. The monitor shows this.', 'מטופל קורס במחלקה. במוניטור:'),
  ST('What is the rhythm?', 'מהו הקצב?'), 'dx', [
    ['Ventricular fibrillation: chaotic waves, no QRS', 1, 'Treat with an unsynchronised shock + CPR. Many ventricular foci fire at once, so there is no co-ordinated contraction: cardiac arrest. Treatment is immediate defibrillation (unsynchronised) and full resuscitation.', 'HS91', 'vf'],
    ['Torsades de pointes: QRS twists around the baseline', 0, 'The look-alike. TdP still has wide, organised QRS complexes that twist in amplitude. Here there are no QRS complexes at all.', 'HS91', 'tdp'],
    ['Monomorphic VT: regular wide QRS, identical beats', 0, 'VT has regular, identical wide complexes.', 'HS90', 'vt_mono'],
    ['Asystole: flat line with no electrical activity', 0, 'Asystole is a flat line. VF has continuous chaotic activity (and is shockable) [external].', 'X']],
  [['Can you find any QRS complex?', 'II'], ['Is there any regularity?', 'II|V1'], ['Chaos with no QRS = VF = shock now.', 'II']],
  { proof: [], kw: ['VF', 'chaotic', 'no QRS', 'defibrillation'] });

// ================================================================ CONDUCTION ================================================================
t1('T1-COND-RBBB', 'conduction', ['rbbb'], { c: [{ id: 'rbbb', stage: 'complete' }] },
  ST('A 65-year-old, routine ECG.', 'בן 65, אק"ג שגרתי.'),
  ST('Which morphology is on this ECG?', 'איזו מורפולוגיה מופיעה באק"ג?'), 'dx', [
    ['Complete RBBB: QRS ≥ 120 ms, rSR′ in V1, wide S in V6', 1, 'The R′ is wider than the r, the S is slurred in I and V6, and the T is discordant in V1–V3. Septal activation (left → right) is preserved (small r in V1, small q in V6), the LV fires normally (S in V1), then the RV is activated late and slowly: the wide R′ in V1 and wide S in I/V6. QRS 110–119 with this shape = incomplete RBBB.', 'AB3,4 HS67', 'rbbb'],
    ['Complete LBBB: QRS ≥ 120 ms, QS in V1, broad R in I and V6', 0, 'The look-alike. LBBB has QS or rS in V1 and a broad notched R in V6 with no septal q. Here V1 is rSR′.', 'AB5,7 HS68', 'lbbb'],
    ['Brugada type 1: coved STE ≥ 2 mm with TWI in V1–V2', 0, 'Brugada gives coved STE ≥ 2 mm with TWI in V1–V2 but no wide slurred S in I and V6 and no true R′ of late RV activation.', 'HS64,173', 'brugada'],
    ['WPW: PR < 120 ms, delta wave, slightly wide QRS', 0, 'WPW widens the QRS with a delta wave and a short PR. Here the PR is normal and the widening is the terminal R′.', 'TA7', 'wpw']],
  [['Measure the QRS width.', 'V1|II'], ['Look at the shape of V1.', 'V1'], ['rSR′ in V1 + wide S in I/V6 + QRS ≥ 120 = complete RBBB.', 'V1|V6|I']],
  { proof: ['QRS {QRS} ms (≥ 120)', 'Axis {AXIS}°'], kw: ['RBBB', 'rSR′', 'wide S', 'QRS'] });

t1('T1-COND-LBBB', 'conduction', ['lbbb'], { c: ['lbbb'] },
  ST('A 75-year-old with heart failure, pain-free.', 'בן 75 עם אי-ספיקת לב, ללא כאב.'),
  ST('What is the conduction disturbance?', 'מהי הפרעת ההולכה?'), 'dx', [
    ['Complete LBBB: QRS ≥ 120 ms, QS in V1, broad R in V6', 1, 'QS/rS in V1–V3, a broad monophasic or notched R in I, aVL, V5–V6 without septal q, and a discordant ST-T. The right bundle activates the septum first, from right to left (so no septal q in V6), then the LV slowly cell to cell. Discordant STE in V1–V3 and STD/TWI in V5–V6 are expected in LBBB. LBBB is always considered pathological.', 'AB5,6 HS68', 'lbbb'],
    ['Complete RBBB: QRS ≥ 120 ms, rSR′ in V1, wide S in V6', 0, 'RBBB has rSR′ in V1 and a wide slurred S in V6.', 'AB3 HS67', 'rbbb'],
    ['Ventricular paced rhythm: wide QRS after a spike', 0, 'The look-alike. Paced rhythm is LBBB-like (RV lead), but every QRS is preceded by a pacing spike.', 'HS70,80', 'vpaced'],
    ['LVH with strain: tall R, lateral STD and TWI', 0, 'LVH has high voltage with a QRS < 120 ms and a normal septal q. Voltage criteria are not applied in LBBB.', 'AB28 HS72', 'lvh']],
  [['Measure the QRS width.', 'V1|V6'], ['Is there a septal q in I / V6?', 'I|V6'], ['QS in V1 + broad R in V6 without q + QRS ≥ 120 = LBBB.', 'V1|V6']],
  { proof: ['QRS {QRS} ms (≥ 120)', 'ST V1 {ST.V1} mm (discordant, expected)', 'ST V6 {ST.V6} mm'], kw: ['LBBB', 'QS', 'broad R', 'no septal q', 'discordant'] });

t1('T1-COND-SGARBOSSA-C', 'conduction', ['lbbb'], { c: ['lbbb'] },
  ST('Known LBBB, chest pain. You check V1–V3, where the QRS is negative.', 'LBBB ידוע, כאב בחזה. את/ה בודק/ת את V1–V3, שם ה-QRS שלילי.'),
  ST('Which discordant ST elevation is "excessive" (Sgarbossa criterion C, as taught in this course)?', 'איזו עליית ST דיסקורדנטית "מוגזמת" (קריטריון C של סגרבוסה, כפי שנלמד)?'), 'finding', [
    ['Discordant STE ≥ 25% of the preceding S depth', 1, 'The lecture uses the ratio: discordant STE ≥ 25% of the S depth (modified, Smith). [external note: the original 1996 Sgarbossa criterion C used ≥ 5 mm.] Criterion A (concordant STE ≥ 1 mm) is the strongest; B is concordant STD ≥ 1 mm in V1–V3.', 'HS69', 'lbbb'],
    ['Any discordant STE in V1–V3, of any size', 0, 'Some discordant STE in V1–V3 is expected in every LBBB (the ST goes opposite to the negative QRS). Only excessive discordance counts.', 'AB6 HS69'],
    ['STE ≥ 1 mm in V1–V3, regardless of the S-wave depth', 0, 'The usual STE thresholds (≥ 1 mm in 2 contiguous leads; ≥ 2 mm in V2–V3) are invalid in LBBB: the expected discordant STE in V1–V3 is often above them.', 'AB6,11'],
    ['STD with TWI in V5–V6 (strain-type change)', 0, 'Discordant STD with TWI in the positive-QRS lateral leads is the expected secondary change of LBBB.', 'AB6']],
  [['In V1–V3 the QRS is negative: which way should the ST go?', 'V1|V2|V3'], ['Measure the S depth and the ST height in the same lead.', 'V2|V3'], ['Excessive discordance (lecture) = STE ≥ 25% of the S.', 'V2']],
  { proof: ['QRS {QRS} ms', 'ST V2 {ST.V2} mm vs S V2 {S.V2} mm', 'ST V3 {ST.V3} mm vs S V3 {S.V3} mm'], kw: ['Sgarbossa', '25%', 'discordant', 'S'],
    ext: ['Original Sgarbossa criterion C: discordant STE ≥ 5 mm (the lecture value ≥ 25% of S is the one used in this quiz)'] });

t1('T1-COND-LAHB-AXIS', 'conduction', ['lahb'], { c: ['lahb'] },
  ST('A 60-year-old, routine ECG. Work out the axis from I, II and aVF.', 'בן 60, אק"ג שגרתי. קבע/י את הציר לפי I, II ו-aVF.'),
  ST('What is the axis, and what does it point to?', 'מה הציר ולמה הוא מכוון?'), 'calc', [
    ['LAD (beyond −30°; LAHB if −45° to −90°): rS inferiorly → LAHB', 1, 'I is positive while II and aVF are negative. I positive + aVF negative leaves 0° to −90°; a negative II takes it beyond −30°: LAD. LAHB is a common cause (HS p.40 also lists inferior MI, LVH, LBBB); its own criterion is −45° to −90° with rS in II/III/aVF and qR in aVL (a small r inferiorly, so not an old inferior MI).', 'HS39,40 AB7 HS69', 'lahb'],
    ['Normal axis (−30° to +90°): I and aVF both positive', 0, 'I positive and aVF negative can still be normal (0 to −30°) only if lead II is positive. Here II is negative.', 'HS40,51'],
    ['RAD (+90° to 180°): I negative, aVF positive → LPHB', 0, 'RAD needs lead I negative and aVF positive. Here I is positive.', 'HS39 AB8', 'lphb'],
    ['Extreme axis (−90° to 180°): both I and aVF are negative', 0, 'Extreme axis has both I and aVF negative. Here I is positive.', 'HS40,51']],
  [['Lead I: mostly up or down?', 'I'], ['aVF: mostly up or down?', 'aVF'], ['I up, aVF down: check II. II down → beyond −30° = LAD.', 'II']],
  { proof: ['Axis {AXIS}°', 'QRS {QRS} ms'], kw: ['LAD', 'axis', 'LAHB', 'rS', 'qR'] });

t1('T1-COND-LPHB', 'conduction', ['lphb'], { c: ['lphb'] },
  ST('A 70-year-old with ischaemic heart disease. No lung disease; echo shows a normal RV.', 'בן 70 עם מחלת לב איסכמית. ללא מחלת ריאות; באקו חדר ימין תקין.'),
  ST('Axis and diagnosis?', 'ציר ואבחנה?'), 'dx', [
    ['RAD, rS in I, qR in II/III/aVF, QRS < 120 → LPHB', 1, 'I is negative and aVF positive; RVH must be excluded first, and LPHB is rare and almost always pathological. The posterior fascicle is thick and well protected, so blocking it usually means diffuse disease. LV activation then spreads from the anterior fascicle downward and to the right: RAD. Other RAD causes must be excluded first.', 'AB8 HS70', 'lphb'],
    ['RVH: RAD, tall R in V1 with R/S > 1, RV strain', 0, 'The look-alike. RVH also gives RAD, but with a tall R in V1 (≥ 7 mm or R/S > 1) and often strain in V1–V2. Here V1 is normal and the echo is normal.', 'HS70,72 AB29', 'rvh'],
    ['LAHB: left axis, rS in II/III/aVF, qR in aVL', 0, 'LAHB gives LEFT axis deviation (−45° to −90°).', 'AB7 HS69', 'lahb'],
    ['Old lateral MI: pathological Q waves in I, aVL, V5–V6', 0, 'A lateral MI can shift the axis right, but it leaves pathological Q waves in I/aVL. Here I shows rS, not Q.', 'HS40 AB15', 'old_mi']],
  [['Lead I and aVF: which is positive?', 'I|aVF'], ['Shape in I and in III.', 'I|III'], ['RAD + rS in I + qR inferior, RVH excluded = LPHB.', 'III|aVF']],
  { proof: ['Axis {AXIS}°', 'QRS {QRS} ms'], kw: ['RAD', 'LPHB', 'rS', 'qR'] });

t1('T1-COND-BIFASC', 'conduction', ['bifasc'], { c: [{ id: 'bifasc', stage: 'rbbb_lahb' }] },
  ST('A 72-year-old, pre-operative ECG.', 'בן 72, אק"ג לפני ניתוח.'),
  ST('Which block(s)?', 'איזה חסם / חסמים?'), 'dx', [
    ['Bifascicular block: RBBB + LAHB with a normal PR', 1, 'RBBB gives the rSR′ in V1 and LAHB gives the left axis deviation; the PR is normal, so there is no AV delay. Two of the three fascicles are blocked: the right bundle and the left anterior fascicle. Identify LAHB in RBBB by the LAD. Multifascicular disease means significant distal conduction disease.', 'AB9 HS70', 'bifasc'],
    ['Isolated RBBB: rSR′ in V1 with a normal axis', 0, 'The look-alike. Isolated RBBB keeps a normal axis. Here the axis is far left.', 'AB3,9', 'rbbb'],
    ['Trifascicular block: RBBB + LAHB + PR > 200 ms', 0, 'Trifascicular (as taught) = RBBB + LAHB + 1st-degree AV block (PR > 200). Here the PR is normal.', 'AB9 HS70', 'trifasc'],
    ['LBBB: QS in V1, broad R in V6, no septal q', 0, 'LBBB has QS in V1. Here V1 is rSR′.', 'AB5', 'lbbb']],
  [['V1 first.', 'V1'], ['Then I and aVF / II.', 'I|II|aVF'], ['Then measure the PR.', 'II']],
  { proof: ['QRS {QRS} ms', 'Axis {AXIS}°', 'PR {PR} ms'], kw: ['RBBB', 'LAHB', 'LAD', 'bifascicular'] });

t1('T1-COND-TRIFASC', 'conduction', ['trifasc'], { c: ['trifasc'] },
  ST('An 80-year-old with presyncope.', 'בן 80 עם קדם-התעלפות.'),
  ST('Which three findings make this "trifascicular"?', 'אילו שלושה ממצאים הופכים זאת ל"תלת-פסיקולרי"?'), 'dx', [
    ['RBBB + LAHB (LAD) + AV delay: PR > 200 ms', 1, 'The lecture definition (a "combination", term less used today): RBBB + left anterior hemiblock + 1st-degree AV block. High risk of progression to complete heart block; with symptoms, pacing.', 'AB9 HS70', 'trifasc'],
    ['RBBB + LAD (LAHB) with a normal PR', 0, 'The look-alike: that is bifascicular block. Here the PR is also long.', 'AB9', 'bifasc'],
    ['1st-degree AVB only: PR > 200 ms, narrow QRS', 0, 'Isolated 1st-degree AV block has a narrow QRS and a normal axis.', 'BR3', 'avb1'],
    ['Complete AV block: no P–QRS relation, wide escape', 0, 'That is complete AV block. Here every P conducts with a long, fixed PR.', 'BR4', 'cavb']],
  [['V1 shape and QRS width.', 'V1'], ['The axis from I and aVF.', 'I|aVF|II'], ['And the PR.', 'II']],
  { proof: ['QRS {QRS} ms', 'Axis {AXIS}°', 'PR {PR} ms'], kw: ['RBBB', 'LAHB', 'PR', 'trifascicular'] });

t1('T1-COND-IVCD', 'conduction', ['ivcd'], { c: ['ivcd'] },
  ST('A 68-year-old with a dilated LV.', 'בן 68 עם חדר שמאל מורחב.'),
  ST('The QRS is ≥ 120 ms. What is it?', 'ה-QRS ≥ ‏120 מ"ש. מה זה?'), 'dx', [
    ['Nonspecific IVCD: wide QRS, no RBBB or LBBB criteria', 1, 'A wide QRS that meets neither the RBBB nor the LBBB criteria. Diffuse slowing of ventricular conduction (LVH, MI, Na-channel blockers, hyperK). Neither rSR′ in V1 with wide S in V6 (RBBB) nor QS V1 with broad R V6 without q (LBBB).', 'AB2 HS69', 'ivcd'],
    ['RBBB: QRS ≥ 120 ms, rSR′ in V1, wide S in V6', 0, 'The look-alike. RBBB needs rSR′ in V1 and a wide slurred S in I/V6.', 'AB3 HS67', 'rbbb'],
    ['LBBB: QRS ≥ 120 ms, QS in V1, broad R in V6', 0, 'LBBB needs QS/rS in V1 and a broad R in V6 without septal q.', 'AB5 HS68', 'lbbb'],
    ['Hyperkalaemia: wide QRS with peaked T, flat P', 0, 'HyperK widens the QRS too, but with peaked narrow T waves, flat P waves and a long PR.', 'AB25', 'hyperk']],
  [['Measure the QRS.', 'II|V1'], ['Does V1 look like RBBB or LBBB?', 'V1'], ['Wide but neither pattern = nonspecific IVCD.', 'V1|V6']],
  { proof: ['QRS {QRS} ms', 'Axis {AXIS}°'], kw: ['IVCD', 'nonspecific', 'wide'] });

t1('T1-COND-PACED', 'conduction', ['vpaced'], { c: [{ id: 'vpaced', stage: 'vvi' }] },
  ST('An 85-year-old with a single-chamber pacemaker.', 'בן 85 עם קוצב חד-חדרי.'),
  ST('Why does the paced QRS look like LBBB?', 'למה ה-QRS המקוצב נראה כמו LBBB?'), 'mech', [
    ['RV lead: RV depolarises first, LV late → LBBB-like QRS', 1, 'The RV depolarises first, then the LV slowly cell to cell, so a wide LBBB-like QRS follows the spike. The electrode is usually in the RV (apex). Activation starts in the RV and reaches the LV late, exactly the sequence of LBBB, so the QRS is wide with an LBBB-like shape, preceded by a narrow vertical spike.', 'HS70,80', 'vpaced'],
    ['LBBB with artefact: the spike is a recording error', 0, 'A spike before every QRS at a fixed rate is the pacemaker, not an artefact. LBBB alone has no spikes.', 'HS70', 'lbbb'],
    ['Ventricular tachycardia: wide regular beats at > 100', 0, 'The rate is the programmed pacing rate and every QRS is spike-led.', 'HS70', 'vt_mono'],
    ['Atrial pacing: spike before a P and a narrow QRS', 0, 'Atrial pacing puts the spike before the P wave, followed by a normal PR and a narrow QRS.', 'HS80']],
  [['Look for a narrow vertical line before each QRS.', 'II|V3'], ['Where is that spike: before the P or before the QRS?', 'II'], ['Spike → wide LBBB-like QRS = RV pacing.', 'V1|V6']],
  { proof: ['Rate {HR} bpm', 'QRS {QRS} ms'], kw: ['paced', 'spike', 'RV', 'LBBB-like'] });

// ================================================================ ISCHAEMIA ================================================================
t1('T1-ISCH-STE-RULE', 'ischemia', ['stemi_antsep'], { c: [{ id: 'stemi_antsep', stage: 'acute' }] },
  ST('A 58-year-old with chest pain for 40 minutes.', 'בן 58 עם כאב בחזה 40 דקות.'),
  ST('Which ST-elevation criterion is used in this course?', 'באיזה קריטריון לעליית ST משתמשים בקורס?'), 'finding', [
    ['≥ 1 mm at J in 2 contiguous leads; V2–V3 ≥ 2 mm', 1, 'AB p.11: STE ≥ 1 small box at the J point in at least two contiguous leads of one territory, and stricter in V2–V3 (≥ 2 mm) because 1–1.5 mm is common in healthy people there. [external, 4th UDMI: V2–V3 ≥ 2 mm in men ≥ 40, ≥ 2.5 mm in men < 40, ≥ 1.5 mm in women.]', 'AB11 HS57'],
    ['≥ 1 mm at J in any single lead, in any territory', 0, 'One lead is not enough: the elevation must be in ≥ 2 contiguous leads of the same territory.', 'AB11 HS57'],
    ['> 2 mm in every chest lead from V1 to V6', 0, 'That is the older rule from HS p.44. The course uses AB p.11 (≥ 1 mm, ≥ 2 mm only in V2–V3).', 'HS44 AB11'],
    ['≥ 0.5 mm in V2–V3, ≥ 1 mm in other leads', 0, 'V2–V3 is where the threshold is HIGHER (≥ 2 mm), because healthy people often have 1–1.5 mm there. 0.5 mm is the threshold for ST depression.', 'AB11,12']],
  [['Measure the ST at the J point against the TP baseline.', 'V2|V3'], ['How many neighbouring leads show it?', 'V1|V2|V3|V4'], ['≥ 1 mm in 2 contiguous leads; V2–V3 needs ≥ 2 mm.', 'V2|V3']],
  { proof: ['ST V2 {ST.V2} mm', 'ST V3 {ST.V3} mm', 'ST V4 {ST.V4} mm'], kw: ['STE', 'J point', 'contiguous', '2 mm', 'V2'],
    ext: ['4th Universal Definition of MI: V2–V3 ≥ 2 mm in men ≥ 40, ≥ 2.5 mm in men < 40, ≥ 1.5 mm in women'] });

t1('T1-ISCH-ANTSEP', 'ischemia', ['stemi_antsep'], { c: [{ id: 'stemi_antsep', stage: 'acute' }] },
  ST('A 52-year-old with crushing chest pain and sweating.', 'בן 52 עם כאב לוחץ בחזה והזעה.'),
  ST('Leads, territory and culprit artery?', 'חיבורים, אזור ועורק אחראי?'), 'dx', [
    ['Anteroseptal STEMI: STE V1–V4 with loss of R, LAD', 1, 'V1–V2 look at the septum and V3–V4 at the anterior wall, both supplied by the LAD. STE there with R-wave loss is an anteroseptal STEMI.', 'AB12,13,16 HS59', 'stemi_antsep'],
    ['Benign early repolarisation: concave STE, R preserved', 0, 'The look-alike. BER is concave with a J-point notch, preserved R waves, no reciprocal changes and no evolution. Here the ST is straight/convex with R loss in a patient with pain.', 'AB19,20', 'ber'],
    ['Brugada pattern: coved STE ≥ 2 mm, TWI V1–V2', 0, 'Brugada is coved STE in V1–V2 descending into a TWI, without territorial evolution or R loss.', 'HS64,173', 'brugada'],
    ['Inferior STEMI: STE II, III, aVF with STD I, RCA', 0, 'Inferior STEMI elevates II, III, aVF. Here the elevation is in V1–V4.', 'AB13', 'stemi_inf_rv']],
  [['Which leads have the ST above the TP baseline?', 'V1|V2|V3|V4'], ['Is the ST concave or straight/convex? Are the R waves preserved?', 'V2|V3'], ['V1–V4 = septal + anterior = LAD.', 'V1|V2|V3|V4']],
  { proof: ['ST V2 {ST.V2} mm', 'ST V3 {ST.V3} mm', 'ST II {ST.II} mm'], kw: ['STE', 'V1', 'V4', 'anteroseptal', 'LAD'] });

t1('T1-ISCH-ANTLAT', 'ischemia', ['stemi_antlat'], { c: [{ id: 'stemi_antlat', stage: 'acute' }] },
  ST('A 64-year-old, chest pain for 1 hour.', 'בת 64, כאב בחזה שעה.'),
  ST('Which territory?', 'איזה אזור?'), 'dx', [
    ['Anterolateral STEMI: STE V2–V6, I, aVL, V1 spared', 1, 'The culprit is the LAD ± a diagonal. Like anteroseptal but V1 is spared; V4–V6 and I/aVL add the lateral wall. LAD (with its diagonals) supplies it.', 'AB12,13,16 HS59', 'stemi_antlat'],
    ['Extensive anterior STEMI: STE V1–V6 and I, aVL', 0, 'The look-alike. Extensive anterior includes V1 (septum) as well: V1–V6 + I, aVL. Here V1 is not elevated.', 'AB17 HS59', 'stemi_ext_ant'],
    ['Acute pericarditis: diffuse concave STE, PR depression', 0, 'Pericarditis is diffuse and concave with PR depression and only aVR depressed, not a territory with reciprocal changes.', 'AB20 HS64', 'pericarditis'],
    ['Benign early repolarisation: concave STE, stable', 0, 'BER is concave with a J notch, no reciprocal change and stable over time.', 'AB19', 'ber']],
  [['Which leads are elevated?', 'V2|V3|V4|V5|V6|I|aVL'], ['Is V1 elevated?', 'V1'], ['V2–V6 + I/aVL with V1 spared = anterolateral.', 'V5|V6|aVL']],
  { proof: ['ST V1 {ST.V1} mm', 'ST V4 {ST.V4} mm', 'ST V5 {ST.V5} mm', 'ST aVL {ST.aVL} mm'], kw: ['STE', 'anterolateral', 'V5', 'aVL', 'LAD'] });

t1('T1-ISCH-EXTANT', 'ischemia', ['stemi_ext_ant'], { c: [{ id: 'stemi_ext_ant', stage: 'acute' }] },
  ST('A 49-year-old in cardiogenic shock.', 'בן 49 בהלם קרדיוגני.'),
  ST('Where is the culprit lesion?', 'היכן הנגע האחראי?'), 'territory', [
    ['Proximal LAD or left main: STE V1–V6, I, aVL', 1, 'Reciprocal STD in II, III, aVF points to a lesion before the first diagonal (proximal LAD) or in the left main. Septal (V1–V2), anterior (V3–V4) and lateral (V5–V6, I, aVL) walls together: the LAD is blocked before it gives off the septal and diagonal branches. The table lists V1–V6 as "LM or proximal LAD".', 'AB17 HS59', 'stemi_ext_ant'],
    ['RCA: STE in II, III, aVF with STD in I, aVL', 0, 'The RCA supplies the inferior wall and the RV: II, III, aVF (± V4R). Those leads show reciprocal depression here.', 'AB12,13 HS59', 'stemi_inf_rv'],
    ['Left circumflex: lateral STE, often with STD V1–V3', 0, 'The LCx supplies the lateral and posterior walls (I, aVL, V5–V6, V7–V9), not the septum (V1–V2).', 'AB12,13 HS59', 'stemi_post'],
    ['Mid LAD (after D1): STE only in V2–V4', 0, 'A mid-LAD occlusion (after the first diagonal) spares the diagonal territory, so I and aVL would not be elevated (HS p.59: V2–V4 = mid LAD).', 'AB17 HS59']],
  [['Count the elevated chest leads.', 'V1|V2|V3|V4|V5|V6'], ['Are I and aVL elevated, and what is in the inferior leads?', 'I|aVL|II|III|aVF'], ['V1–V6 + I, aVL = proximal LAD (or LM).', 'V1|aVL']],
  { proof: ['ST V1 {ST.V1} mm', 'ST V3 {ST.V3} mm', 'ST aVL {ST.aVL} mm', 'ST III {ST.III} mm (reciprocal)'], kw: ['extensive anterior', 'proximal LAD', 'V1', 'V6', 'reciprocal'] });

t1('T1-ISCH-INFRV', 'ischemia', ['stemi_inf_rv'], { c: [{ id: 'stemi_inf_rv', stage: 'acute' }] },
  ST('A 66-year-old with epigastric pain and sweating.', 'בן 66 עם כאב באפיגסטריום והזעה.'),
  ST('Interpretation?', 'פענוח?'), 'dx', [
    ['Inferior STEMI: STE II, III, aVF, STD in I, aVL', 1, 'STE in III ≥ II, and the RCA is the culprit in ~80%: record V4R. II, III, aVF face the inferior wall (RCA in most). Reciprocal STD in I and aVL (high lateral) raises the specificity. In every inferior MI record V4R: STE there means RV infarct (preload-dependent; no nitrates).', 'AB13,16,17 HS59,64', 'stemi_inf_rv'],
    ['Acute pericarditis: diffuse concave STE, PR depression', 0, 'The look-alike. Pericarditis is diffuse, concave, with PR depression, STD only in aVR, and usually II > III. Here there is reciprocal STD in I/aVL and III ≥ II.', 'AB20 HS64', 'pericarditis'],
    ['Benign early repolarisation: concave STE, J notch', 0, 'BER has no reciprocal depression and is stable on repeat ECGs.', 'AB19', 'ber'],
    ['Hyperkalaemia: peaked T, widened QRS, flat P waves', 0, 'HyperK gives narrow peaked T waves, not a territorial STE with reciprocal depression.', 'AB25', 'hyperk']],
  [['Which leads are elevated?', 'II|III|aVF'], ['Look at I and aVL.', 'I|aVL'], ['Inferior STE + reciprocal I/aVL = inferior STEMI → do V4R.', 'V4R|III']],
  { proof: ['ST III {ST.III} mm', 'ST II {ST.II} mm', 'ST aVL {ST.aVL} mm (reciprocal)', 'ST V4R {ST.V4R} mm'], kw: ['inferior', 'STE', 'II', 'III', 'aVF', 'reciprocal', 'V4R'] });

t1('T1-ISCH-POST', 'ischemia', ['stemi_post'], { c: [{ id: 'stemi_post', stage: 'acute' }] },
  ST('A 60-year-old with chest pain. The standard 12 leads show no STE.', 'בן 60 עם כאב בחזה. ב-12 החיבורים אין עליית ST.'),
  ST('Horizontal STD in V1–V3 with a tall R and upright T. What is it and what next?', 'שקיעת ST אופקית ב-V1–V3 עם R גבוה ו-T חיובי. מה זה ומה הלאה?'), 'dx', [
    ['Probable posterior STEMI: confirm with V7–V9, LCx', 1, 'This is the mirror image of posterior ST elevation; STE in V7–V9 confirms an acute occlusion. V1–V3 see the posterior wall from the front, so posterior STE appears upside down: STD, and the posterior Q becomes a tall R. Direct STE in V7–V9 (under the left scapula) confirms it and needs urgent reperfusion.', 'AB13,15,18 HS60,62', 'stemi_post'],
    ['NSTEMI: subendocardial STD, troponin to confirm', 0, 'The look-alike. Isolated STD in V1–V3 is often the mirror of a posterior STEMI, so look for elevation in V7–V9 before calling it NSTEMI.', 'AB15,18 HS59', 'nstemi'],
    ['RVH with strain: tall R in V1, RAD, TWI V1–V2', 0, 'RVH has right axis deviation and INVERTED T waves (strain) in V1–V2. Here the T is upright and the axis normal.', 'AB29 HS72', 'rvh'],
    ['RBBB: QRS ≥ 120, rSR′ in V1, wide S in V6', 0, 'RBBB has a QRS ≥ 120 with rSR′ in V1. Here the QRS is narrow.', 'AB3', 'rbbb']],
  [['Look at V1–V3: ST, R height and T direction.', 'V1|V2|V3'], ['Which wall faces these leads from behind?', 'V1|V2'], ['STD V1–V3 + tall R + upright T = posterior mirror → V7–V9.', 'V7|V8|V9']],
  { proof: ['ST V2 {ST.V2} mm', 'R V2 {R.V2} mm', 'ST V8 {ST.V8} mm'], kw: ['posterior', 'V1', 'V3', 'tall R', 'V7', 'V9', 'LCx'] });

t1('T1-ISCH-NSTEMI', 'ischemia', ['nstemi'], { c: ['nstemi'] },
  ST('A 70-year-old with rest angina for 30 minutes, now ongoing.', 'בן 70 עם תעוקה במנוחה 30 דקות, נמשכת.'),
  ST('Which ST pattern is this?', 'איזו תבנית ST זו?'), 'dx', [
    ['Subendocardial ischaemia: STD > 0.5 mm, one territory', 1, 'NSTE-ACS: horizontal or downsloping STD in ≥ 2 leads of one territory, without STE criteria. The subendocardium is furthest from the epicardial coronaries and suffers first. The injury current pushes the TP baseline up, so the ST looks depressed. Horizontal and downsloping STD correlate with ischaemia; upsloping is nonspecific. Troponin decides NSTEMI vs unstable angina.', 'AB10,11,12 HS57,131', 'nstemi'],
    ['Posterior STEMI: STD in V1–V3 with tall R and upright T', 0, 'The look-alike. Posterior STEMI gives STD in V1–V3 with tall R and upright T. Here the depression is lateral (V4–V6).', 'AB18', 'stemi_post'],
    ['Global ischaemia / LMCA: diffuse STD with STE in aVR', 0, 'Diffuse STD with STE in aVR. Here aVR is not elevated and the depression is regional.', 'AB18 HS63', 'lmca'],
    ['Hypokalaemia: STD, flat T and a prominent U wave', 0, 'HypoK gives diffuse sagging STD with flat broad T and prominent U waves.', 'AB23', 'hypok']],
  [['Where is the ST below the TP baseline?', 'V4|V5|V6'], ['What is the shape: up-, horizontal or down-sloping?', 'V5|V6'], ['Horizontal/downsloping STD > 0.5 mm in ≥ 2 territorial leads, aVR not elevated = NSTE-ACS pattern.', 'aVR|V5']],
  { proof: ['ST V5 {ST.V5} mm', 'ST V6 {ST.V6} mm', 'ST aVR {ST.aVR} mm'], kw: ['STD', 'horizontal', 'subendocardial', 'NSTEMI', 'V5'] });

t1('T1-ISCH-AVR', 'ischemia', ['lmca'], { c: ['lmca'] },
  ST('A 75-year-old, chest pain and hypotension.', 'בן 75, כאב בחזה ותת-לחץ דם.'),
  ST('STE in aVR with diffuse STD. Which causes does the lecture list for this pattern?', 'עליית ST ב-aVR עם שקיעות מפושטות. אילו סיבות מונה ההרצאה לתבנית זו?'), 'mech', [
    ['Left main, supply–demand (type 2 MI), 3-vessel disease', 1, 'Left main occlusion ("aVR syndrome"), supply–demand ischaemia (severe anaemia, hypoxaemia, septic shock) and 3-vessel disease. aVR looks into the LV cavity, so it mirrors the global subendocardial depressions as elevation. Global ischaemia comes from LM, demand mismatch or multivessel disease.', 'AB18,19 HS63', 'lmca'],
    ['Pericarditis, early repolarisation, Brugada pattern', 0, 'Those are causes of ST ELEVATION (the STE differential), not of aVR elevation with diffuse depression. Pericarditis actually DEPRESSES the ST in aVR.', 'HS208 AB20', 'pericarditis'],
    ['Hypokalaemia, LVH with strain, LBBB, digoxin effect', 0, 'Those cause secondary or diffuse STD, but none produces the aVR STE of global ischaemia.', 'AB6,23,28', 'hypok'],
    ['Inferior STEMI with reciprocal change, RV infarct', 0, 'Inferior STEMI elevates II, III, aVF and depresses I/aVL: a territory, not a global pattern.', 'AB17', 'stemi_inf_rv']],
  [['Look at aVR.', 'aVR'], ['Count the leads with STD.', 'I|II|V4|V5|V6'], ['aVR up + everything else down = global subendocardial ischaemia.', 'aVR|V1']],
  { proof: ['ST aVR {ST.aVR} mm', 'ST V5 {ST.V5} mm', 'ST II {ST.II} mm'], kw: ['aVR', 'diffuse', 'left main', 'demand', '3-vessel'] });

t1('T1-ISCH-WELLENS-A', 'ischemia', ['wellens'], { c: [{ id: 'wellens', stage: 'A' }] },
  ST('A 50-year-old had chest pain yesterday; pain-free now.', 'בן 50, כאב בחזה אתמול; כעת ללא כאב.'),
  ST('What is the T-wave pattern in V2–V3 and what does it signify?', 'מהי תבנית גלי T ב-V2–V3 ומה משמעותה?'), 'dx', [
    ['Wellens type A: biphasic T in V2–V3 → proximal LAD', 1, 'The T goes up and then has a negative terminal part: a critical stenosis of the proximal LAD. Wellens appears after the pain has resolved. Type A (biphasic T) is the less common form; type B is deep symmetric TWI. Both point to a critical proximal LAD lesion: admit for angiography, no stress test [external].', 'HS64', 'wellens'],
    ['Apical HCM: giant TWI V2–V6 with LVH voltage', 0, 'The look-alike. Apical HCM gives giant TWI deepest in V4 with LVH voltage and no pain story.', 'HS73', 'apical_hcm'],
    ['Hypokalaemia: flat T, prominent U wave, diffuse STD', 0, 'HypoK flattens the T with a prominent U wave and diffuse sagging STD, not a biphasic T in V2–V3 after pain.', 'AB23', 'hypok'],
    ['Normal variant TWI: isolated in V1, asymptomatic', 0, 'TWI is a normal variant in III, aVR and V1 only. A new biphasic T in V2–V3 after chest pain is not a variant.', 'HS57']],
  [['Look at the T waves in the anterior leads.', 'V2|V3'], ['Is the T upright, inverted or both?', 'V2|V3'], ['Biphasic T V2–V3 in a pain-free patient after pain = Wellens A.', 'V2']],
  { proof: ['T V2 {T.V2} mm', 'T V3 {T.V3} mm', 'ST V2 {ST.V2} mm'], kw: ['Wellens', 'biphasic', 'V2', 'V3', 'LAD'] });

t1('T1-ISCH-PERI', 'ischemia', ['pericarditis'], { c: ['pericarditis'] },
  ST('A 24-year-old, chest pain worse on lying flat and breathing, better leaning forward, after a cold.', 'בן 24, כאב בחזה שמחמיר בשכיבה ובנשימה ומשתפר ברכינה קדימה, אחרי הצטננות.'),
  ST('Which ECG features fit the diagnosis?', 'אילו ממצאים באק"ג מתאימים לאבחנה?'), 'dx', [
    ['Acute pericarditis: diffuse concave STE, PR depression', 1, 'STD and PR elevation appear only in aVR, with no reciprocal changes elsewhere. The inflamed epicardium makes a diffuse, non-territorial injury current. PR depression (vs the TP line) is the key, aVR is the mirror (PR up, ST down). Often tachycardic. Treat with NSAIDs + colchicine.', 'AB20 HS64,165', 'pericarditis'],
    ['Inferior STEMI: territorial convex STE with reciprocal STD', 0, 'The look-alike. Inferior STEMI is territorial with reciprocal STD in I/aVL, and III > II. Pericarditis has II > III and no reciprocal change.', 'AB17 HS64', 'stemi_inf_rv'],
    ['Benign early repolarisation: stable concave STE', 0, 'BER has no PR depression, a slower rate and taller T waves, and no symptoms.', 'AB19,20', 'ber'],
    ['Global ischaemia (LMCA): diffuse STD, STE in aVR', 0, 'The opposite pattern in aVR: STE in aVR with diffuse STD.', 'AB18', 'lmca']],
  [['Which leads have STE: one territory or most leads?', 'I|II|aVF|V5|V6'], ['Compare the PR segment with the TP baseline.', 'II|V5'], ['Now look at aVR.', 'aVR']],
  { proof: ['Rate {HR} bpm', 'ST II {ST.II} mm', 'ST aVR {ST.aVR} mm', 'ST V5 {ST.V5} mm'], kw: ['pericarditis', 'diffuse', 'concave', 'PR depression', 'aVR'] });

t1('T1-ISCH-BER', 'ischemia', ['ber'], { c: ['ber'] },
  ST('A 20-year-old athlete, no symptoms. An ECG an hour later is identical.', 'ספורטאי בן 20, ללא תסמינים. אק"ג שעה מאוחר יותר זהה.'),
  ST('Which ST shape is this?', 'איזו צורת ST זו?'), 'dx', [
    ['Benign early repolarisation: concave STE with J notch', 1, 'A large upright T in V2–V5, R preserved, no reciprocal change, and stable over time. A normal variant of young healthy men and athletes. Concave STE is benign, the R waves are preserved, there is no reciprocal depression, and serial ECGs do not change.', 'AB19 HS63', 'ber'],
    ['Anteroseptal STEMI: convex STE, loss of R, evolving ST-T', 0, 'The look-alike. Ischaemic STE is straight or convex ("tombstone"), with R loss, reciprocal change and evolution over minutes.', 'AB19,20', 'stemi_antsep'],
    ['Acute pericarditis: diffuse STE with PR depression', 0, 'Pericarditis has PR depression, a faster rate, lower T waves and a matching story.', 'AB20', 'pericarditis'],
    ['Hyperacute T waves: tall broad-based T, early STE', 0, 'Hyperacute T are tall and broad in one territory and evolve to STE within minutes.', 'AB14', 'hyperacute']],
  [['Look at the shape of the ST: concave or convex?', 'V2|V3|V4'], ['Look at the J point.', 'V4|V5'], ['Concave + J notch + no reciprocity + stable = BER.', 'V3']],
  { proof: ['ST V2 {ST.V2} mm', 'ST V4 {ST.V4} mm', 'Rate {HR} bpm'], kw: ['early repolarisation', 'concave', 'J point', 'notch', 'stable'] });

t1('T1-ISCH-BRUGADA', 'ischemia', ['brugada'], { c: ['brugada'] },
  ST('A 30-year-old man whose brother died suddenly in his sleep.', 'בן 30 שאחיו נפטר בפתאומיות בשנתו.'),
  ST('Which description defines the type 1 pattern?', 'איזה תיאור מגדיר את תבנית סוג 1?'), 'dx', [
    ['Brugada type 1: coved STE ≥ 2 mm into an inverted T', 1, 'Seen in V1–V2 (or 1–2 intercostal spaces higher). A Na-channel (SCN5A) disease of the RVOT, so it shows in the high right precordial leads; electrodes 1–2 intercostal spaces higher can unmask it. Fever, Na-channel blockers and cocaine unmask it. Type 2 is "saddleback".', 'HS64,173', 'brugada'],
    ['RBBB: QRS ≥ 120, rSR′ in V1, wide S in I and V6', 0, 'The look-alike. RBBB has an R′ of late RV activation with a wide slurred S in I/V6 and a QRS ≥ 120. Brugada is about the coved ST in V1–V2.', 'AB3 HS67', 'rbbb'],
    ['Benign early repolarisation: concave STE, upright T', 0, 'BER is concave with a J notch in V2–V5 and an upright T.', 'AB19', 'ber'],
    ['Anteroseptal STEMI: convex STE, loss of R, evolving', 0, 'A STEMI extends over a territory (V1–V4) with evolution, R loss and reciprocal change, in a patient with pain.', 'AB16', 'stemi_antsep']],
  [['Look at V1 and V2 only.', 'V1|V2'], ['What does the ST do after the J point: curve down or stay up?', 'V1|V2'], ['Coved ≥ 2 mm into a negative T = type 1.', 'V1']],
  { proof: ['ST V1 {ST.V1} mm', 'ST V2 {ST.V2} mm', 'QRS {QRS} ms'], kw: ['Brugada', 'coved', 'V1', 'V2', 'type 1'] });

t1('T1-ISCH-OLDMI', 'ischemia', ['old_mi'], { c: [{ id: 'old_mi', stage: 'inferior' }] },
  ST('A 68-year-old, MI 6 years ago, routine visit.', 'בן 68, אוטם לפני 6 שנים, ביקור שגרתי.'),
  ST('What do the inferior leads show?', 'מה מראים החיבורים התחתונים?'), 'dx', [
    ['Old inferior MI: Q ≥ 40 ms in II, III, aVF, flat ST', 1, 'Pathological Q is > 40 ms wide and > 25% of the R deep (AB p.15; HS p.58 also lists > 1 mm deep), with the ST at baseline. Necrosis is an electrical window: the electrode sees the opposite wall moving away, so the initial r is lost. A Q is also pathological in leads where no Q belongs (inferior/anterior).', 'AB14,15 HS42,58', 'old_mi'],
    ['Left anterior hemiblock: left axis, rS inferiorly', 0, 'The look-alike. LAHB makes the inferior leads negative too, but they START with a small r (rS). An old inferior MI erases the r (QS / Q).', 'AB8 HS69', 'lahb'],
    ['WPW: negative delta wave in the inferior leads', 0, 'A negative delta can mimic a Q, but it comes with a short PR (< 120 ms). Here the PR is normal.', 'TA7', 'wpw'],
    ['Normal septal q: narrow, < 40 ms, in I, aVL and V5–V6', 0, 'Physiological septal q waves are in I, aVL, V5–V6, < 40 ms and < 25% of the R. These are inferior and wide.', 'AB15']],
  [['Look at the first deflection in II, III, aVF.', 'II|III|aVF'], ['Is there a small r before the negative wave?', 'III|aVF'], ['Wide Q with no initial r = scar; rS = LAHB.', 'III']],
  { proof: ['Q III {Q.III} mm', 'ST III {ST.III} mm', 'Axis {AXIS}°'], kw: ['Q', 'pathologic', 'inferior', 'old MI', '40 ms'] });

t1('T1-ISCH-ANEURYSM', 'ischemia', ['old_mi'], { c: [{ id: 'old_mi', stage: 'aneurysm' }] },
  ST('A 62-year-old, anterior MI 2 months ago. No pain today. The STE has not resolved.', 'בן 62, אוטם קדמי לפני חודשיים. ללא כאב היום. עליית ה-ST לא חלפה.'),
  ST('What does STE that persists for weeks after an MI mean?', 'מה משמעות עליית ST שנמשכת שבועות אחרי אוטם?'), 'mech', [
    ['LV aneurysm: persistent STE with Q waves after MI', 1, 'It follows an extensive MI. After an MI the ST normally returns to baseline within days to weeks, leaving Q waves and TWI. STE that persists for weeks marks an extensive infarct with an LV aneurysm. It is on the lecture\'s STE differential.', 'AB14,15 HS208', 'old_mi'],
    ['New acute STEMI: fresh STE with evolving T waves', 0, 'An acute STEMI comes with pain and evolves over minutes to hours. This STE is unchanged for weeks, with established Q waves.', 'AB14', 'stemi_antsep'],
    ['Benign early repolarisation: concave STE, no Q waves', 0, 'BER keeps its R waves and has concave STE with a J notch; it does not come with Q waves after an MI.', 'AB19', 'ber'],
    ['Dressler pericarditis: diffuse STE, PR depression', 0, 'Dressler pericarditis gives diffuse concave STE with PR depression and pleuritic pain, not a territorial STE with Q waves.', 'HS165 AB20', 'pericarditis']],
  [['Look for Q waves in the anterior leads.', 'V1|V2|V3'], ['Is the ST still elevated?', 'V2|V3|V4'], ['Q + STE persisting for weeks = LV aneurysm.', 'V2']],
  { proof: ['ST V2 {ST.V2} mm', 'ST V3 {ST.V3} mm', 'Q V2 {Q.V2} mm'], kw: ['aneurysm', 'persistent', 'STE', 'Q'] });

t1('T1-ISCH-HYPERACUTE', 'ischemia', ['hyperacute'], { c: [{ id: 'hyperacute', stage: 'hyperacute' }] },
  ST('A 55-year-old, chest pain that started 10 minutes ago.', 'בן 55, כאב בחזה שהתחיל לפני 10 דקות.'),
  ST('What is the T-wave change in V2–V4?', 'מהו השינוי בגלי T ב-V2–V4?'), 'dx', [
    ['Hyperacute T waves: tall broad-based T, one territory', 1, 'It is the earliest sign of an occlusion; STE follows within minutes. The first minutes of transmural ischaemia: local K⁺ leak shortens repolarisation and the T grows tall and broad. It is easy to miss; repeat the ECG every 5–10 minutes to catch the STE.', 'AB14 HS45,58', 'hyperacute'],
    ['Hyperkalaemia: tall narrow peaked T in many leads', 0, 'The look-alike. HyperK T waves are narrow-based, sharply peaked, symmetric and diffuse. Hyperacute T waves are broad-based and territorial.', 'HS45,58 AB25', 'hyperk'],
    ['Benign early repolarisation: concave STE, stable T', 0, 'BER has concave STE with a J notch, stable over time, in a pain-free person.', 'AB19', 'ber'],
    ['Wellens type B: deep symmetric TWI in V2–V3, pain-free', 0, 'Wellens B is deep symmetric T INVERSION in V2–V3 after the pain has resolved.', 'HS64', 'wellens']],
  [['Look at the T waves in the chest leads.', 'V2|V3|V4'], ['Is the T base broad or narrow? One territory or everywhere?', 'V3|II'], ['Broad, tall, territorial T in the first minutes = hyperacute: repeat the ECG in 5–10 min.', 'V3']],
  { proof: ['T V3 {T.V3} mm', 'ST V3 {ST.V3} mm'], kw: ['hyperacute', 'T', 'broad', 'territory', 'repeat'] });

t1('T1-ISCH-STAGE', 'ischemia', ['stemi_antsep'], { c: [{ id: 'stemi_antsep', stage: 'hours' }] },
  ST('Anterior STEMI, no reperfusion. This ECG shows STE plus new Q waves and R loss in V1–V3.', 'אוטם קדמי ללא רה-פרפוזיה. באק"ג עליית ST, גלי Q חדשים ואובדן R ב-V1–V3.'),
  ST('Which stage of evolution is this?', 'באיזה שלב של התפתחות האוטם?'), 'mech', [
    ['Several hours: pathological Q, loss of R, STE persists', 1, 'Necrosis has begun while the STE persists. Natural course: hyperacute T (minutes) → STE (tens of minutes) → Q and R loss (hours: irreversible necrosis) → TWI with Q and STE (later hours) → ST back to baseline with Q and TWI (days–weeks).', 'AB14 HS58', 'stemi_antsep'],
    ['First minutes: hyperacute T, STE not yet developed', 0, 'The first minutes show only hyperacute T waves, without Q waves.', 'AB14'],
    ['Days to weeks: STE resolved, TWI and Q waves remain', 0, 'By days to weeks the ST is back at baseline, leaving Q and TWI.', 'AB14'],
    ['LV aneurysm: STE persisting for weeks with Q waves', 0, 'An aneurysm is STE that persists for WEEKS after the MI. This is the acute course.', 'AB15']],
  [['Is the ST still elevated?', 'V2|V3'], ['Are there Q waves, and are the R waves smaller?', 'V1|V2|V3'], ['STE + new Q = hours (necrosis).', 'V2']],
  { proof: ['ST V2 {ST.V2} mm', 'Q V2 {Q.V2} mm', 'R V3 {R.V3} mm'], kw: ['Q', 'R loss', 'STE', 'hours', 'necrosis'] });

// ================================================================ ELECTROLYTES ================================================================
t1('T1-LYTES-HYPOK', 'electrolytes', ['hypok'], { c: [{ id: 'hypok', stage: 'moderate' }] },
  ST('A 45-year-old man on a loop diuretic, muscle weakness.', 'בן 45 המטופל במשתן לולאה, חולשת שרירים.'),
  ST('Which description fits this ECG?', 'איזה תיאור מתאים לאק"ג?'), 'dx', [
    ['Hypokalaemia: flat T, U wave, sagging STD in V4–V6', 1, 'The QT(U) is long: QTc > 440 ms in a man. Low extracellular K⁺ reduces IKr, so phase 3 is prolonged: the T flattens and broadens, a U wave appears (late Purkinje / M-cell repolarisation) and T and U fuse into a long "QU". The decided limit is QTc 440 ms in men, 460 in women.', 'AB21,23 HS43,65', 'hypok'],
    ['NSTEMI: territorial STD with a rising troponin', 0, 'The look-alike. Ischaemic STD is territorial with no U waves. HypoK STD is diffuse with prominent U waves.', 'AB23 AB12', 'nstemi'],
    ['Hyperkalaemia: peaked T, flat P, widening QRS', 0, 'The opposite: tall narrow peaked T and a SHORT QT.', 'AB25', 'hyperk'],
    ['Torsades de pointes: QRS twisting around baseline', 0, 'HypoK is a substrate for TdP, but this tracing shows sinus rhythm with no polymorphic run.', 'AB23,24', 'tdp']],
  [['Look at the T wave and what follows it.', 'V2|V3|II'], ['Where is the ST depressed?', 'V4|V5|V6'], ['Flat T + U + sagging ST + long QT(U) = hypoK.', 'V3']],
  { proof: ['QTc {QTC} ms (limit 440 men / 460 women)', 'ST V5 {ST.V5} mm'], kw: ['U wave', 'flat T', 'long QT', 'hypokalaemia', 'STD'] });

t1('T1-LYTES-QTC', 'electrolytes', ['hypok'], { c: [{ id: 'hypok', stage: 'severe' }] },
  ST('A 50-year-old man with vomiting for 3 days. Measure the QT and the R–R in lead II.', 'בן 50 עם הקאות 3 ימים. מדוד/י QT ו-R–R בחיבור II.'),
  ST('How is the QTc calculated and is it normal?', 'כיצד מחשבים QTc והאם הוא תקין?'), 'calc', [
    ['Bazett: QTc = QT ÷ √RR, > 440 ms is prolonged (man)', 1, 'Both QT and RR are in seconds. QT shortens at faster rates, so it is corrected by the square root of the R–R in seconds. The decided upper limits are 440 ms (men) and 460 ms (women) (HS p.37, 43). BR p.2 and HS p.51 quote 450 ms for men.', 'HS37,42,43 BR2'],
    ['QTc = QT × RR: multiply, then compare to 440 ms (man)', 0, 'Multiplying would make the correction go the wrong way. Bazett divides by the square root of the R–R.', 'HS42'],
    ['QTc = QT ÷ RR: divide, then compare to 440 ms (man)', 0, 'Dividing by the R–R itself over-corrects. The formula uses √RR.', 'HS42'],
    ['No correction needed: any QT < 460 ms is normal', 0, 'The raw QT depends on the rate (normal QT 360–460 depends on HR). Always correct it, then compare with 440 (men) / 460 (women).', 'HS42,43']],
  [['Measure QT from the start of Q to the end of T (beware the U wave).', 'II|V5'], ['Measure R–R in seconds (1 small box = 0.04 s).', 'II'], ['QTc = QT / √RR; men > 440 ms, women > 460 ms = long.', 'II']],
  { proof: ['QTc {QTC} ms', 'QT {QT} ms', 'Rate {HR} bpm'], kw: ['QTc', 'Bazett', '√RR', '440', 'long QT'] });

t1('T1-LYTES-HYPERK', 'electrolytes', ['hyperk'], { c: [{ id: 'hyperk', stage: 'moderate' }] },
  ST('A 66-year-old with CKD on spironolactone, weakness.', 'בת 66 עם אי-ספיקת כליות המטופלת בספירונולקטון, חולשה.'),
  ST('What does this ECG show?', 'מה מראה האק"ג?'), 'dx', [
    ['Moderate hyperkalaemia: peaked T, flat P, QRS widening', 1, 'The flattened P comes with a longer PR. Partial depolarisation inactivates Na channels (slow conduction: long PR, wide QRS); faster K⁺ efflux shortens repolarisation (peaked T). The atria are more sensitive than the ventricles, so the P fades first.', 'AB24,25 HS50', 'hyperk'],
    ['Hyperacute anterior STEMI: broad-based T, STE to follow', 0, 'The look-alike. Hyperacute T waves are broad-based and territorial and come with chest pain; hyperK T waves are narrow-based, symmetric and diffuse, with P and QRS changes.', 'AB14 HS45,58', 'stemi_antlat'],
    ['LBBB: wide QRS, discordant ST-T, no septal q', 0, 'LBBB widens the QRS with a QS in V1 and a broad notched R in V6, with a normal P. Here the P is fading and the T is tented.', 'AB5', 'lbbb'],
    ['Benign early repolarisation: concave STE, J notch', 0, 'BER has concave STE with a J notch and a normal P, PR and QRS.', 'AB19', 'ber']],
  [['Look at the T waves.', 'V2|V3|V4'], ['Now look at the P and the PR.', 'II'], ['Peaked T + fading P + widening QRS = moderate hyperK.', 'V3|II']],
  { proof: ['T V3 {T.V3} mm', 'PR {PR} ms', 'QRS {QRS} ms'], kw: ['peaked T', 'hyperkalaemia', 'P', 'wide QRS'] });

t1('T1-LYTES-HYPERK-ORDER', 'electrolytes', ['hyperk'], { c: [{ id: 'hyperk', stage: 'severe' }] },
  ST('A dialysis patient whose K⁺ keeps rising.', 'מטופל דיאליזה שהאשלגן שלו ממשיך לעלות.'),
  ST('In which order do the ECG changes appear as K⁺ rises?', 'באיזה סדר מופיעים השינויים באק"ג כשהאשלגן עולה?'), 'mech', [
    ['Peaked T → flat P, long PR → wide QRS → sine wave', 1, 'The sequence ends in VF / asystole. Mild: peaked T with a short QT. Moderate: the atria are paralysed first (P fades, PR lengthens) and the QRS starts to widen. Severe: the QRS widens until it fuses with the T (sine wave), then VF or asystole.', 'AB25,26 HS50', 'hyperk'],
    ['U waves → flat T → ST depression → long QT → TdP', 0, 'That is the hypokalaemia sequence.', 'AB23,24', 'hypok'],
    ['Wide QRS first → peaked T → flat P → sine wave', 0, 'The peaked T is the earliest sign; the QRS widens later.', 'AB25'],
    ['P vanishes first → peaked T → wide QRS → sine wave', 0, 'The SA node keeps firing (sinoventricular conduction); the P vanishes because the atrial muscle no longer depolarises visibly. And the peaked T comes before that.', 'AB25 HS50']],
  [['Which wave changes earliest?', 'V2|V3'], ['Which chamber is more K⁺-sensitive, atria or ventricles?', 'II'], ['T → P → QRS → sine → arrest.', 'II|V3']],
  { proof: ['QRS {QRS} ms', 'PR {PR} ms', 'T V3 {T.V3} mm'], kw: ['peaked T', 'P', 'QRS', 'sine wave', 'calcium'] });

// ================================================================ CHAMBERS ================================================================
t1('T1-CHAMB-RAE', 'chambers', ['rae'], { c: ['rae'] },
  ST('A 60-year-old with pulmonary hypertension.', 'בן 60 עם יתר לחץ דם ריאתי.'),
  ST('What are the normal P-wave limits, and what does this P show?', 'מהם גבולות גל P התקין ומה מראה גל ה-P כאן?'), 'dx', [
    ['RA enlargement (P pulmonale): P > 2.5 mm, peaked', 1, 'Normal P is ≤ 120 ms and ≤ 2.5 mm; this P is > 2.5 mm and peaked in II, III, aVF. The RA depolarises first, so a bigger RA adds height to the early P, best seen in the inferior leads and as a tall initial part in V1. Causes: lung disease, pulmonary hypertension, TR, RV failure.', 'AB27 HS71', 'rae'],
    ['LA enlargement (P mitrale): P > 120 ms, notched in II', 0, 'The look-alike. LAE prolongs the P (> 120 ms), often notched, with a deep terminal negative part in V1. This P is tall, not wide.', 'AB27 HS71', 'lae'],
    ['Biatrial enlargement: tall, wide P in II and V1', 0, 'Biatrial needs the P to be both tall AND wide. This P is only tall.', 'AB27', 'biatrial'],
    ['Hyperkalaemia: flat or absent P with peaked T', 0, 'HyperK peaks the T, not the P (the P actually flattens).', 'AB25', 'hyperk']],
  [['Measure the P height in II.', 'II'], ['Measure the P duration.', 'II|III'], ['> 2.5 mm tall, not wide = P pulmonale.', 'II|aVF']],
  { proof: ['Rate {HR} bpm', 'PR {PR} ms'], kw: ['P pulmonale', '2.5', 'peaked P', 'RAE'] });

t1('T1-CHAMB-LAE', 'chambers', ['lae'], { c: ['lae'] },
  ST('A 50-year-old with mitral stenosis.', 'בת 50 עם היצרות המסתם המיטרלי.'),
  ST('What does the P wave show?', 'מה מראה גל ה-P?'), 'dx', [
    ['LA enlargement (P mitrale): P > 120 ms, notched in II', 1, 'In II the P is notched ("M"), and in V1 its terminal part is deep, wide and negative. The LA depolarises last, so a dilated LA prolongs the end of the P and makes a notch; in V1 the LA vector points away, giving a deep terminal negative part. Mitral stenosis and LVH are the main causes.', 'AB27 HS43,71', 'lae'],
    ['RA enlargement (P pulmonale): P > 2.5 mm, peaked in II', 0, 'RAE makes the P TALL (> 2.5 mm) and peaked, not wide.', 'AB27', 'rae'],
    ['Biatrial enlargement: tall, wide P in II and V1', 0, 'Biatrial needs both a tall (> 2.5 mm) and a wide P. This one is wide, not tall.', 'AB27', 'biatrial'],
    ['2:1 AV block: a second P hidden in the T wave', 0, 'The look-alike. The two humps of a notched P are part of ONE P wave (within 120 ms and before every QRS). A blocked P would be a separate wave on time, typically after the T.', 'AB27 BR3', 'avb21']],
  [['Measure the P duration in II.', 'II'], ['Look at the shape of the P in V1.', 'V1'], ['Wide notched P + deep terminal negative V1 = P mitrale.', 'V1|II']],
  { proof: ['PR {PR} ms', 'Rate {HR} bpm'], kw: ['P mitrale', '120', 'notched', 'V1', 'terminal'] });

t1('T1-CHAMB-BIATRIAL', 'chambers', ['biatrial'], { c: ['biatrial'] },
  ST('A 58-year-old with rheumatic mitral and tricuspid disease.', 'בן 58 עם מחלה ראומטית של המסתמים המיטרלי והטריקוספידלי.'),
  ST('What does the P show?', 'מה מראה גל ה-P?'), 'dx', [
    ['Biatrial enlargement: P tall (> 2.5 mm) and wide', 1, 'In II the P is both tall (> 2.5 mm) and wide (≥ 120 ms); V1 is biphasic with a tall initial (≥ 1.5 mm) and a deep terminal part. Each atrium adds its own part: the RA makes the early P tall, the LA makes the late P long and notched, and the deep negative terminal part in V1. Both criteria may appear in different leads.', 'AB27 HS43', 'biatrial'],
    ['RA enlargement alone: tall peaked P, normal width', 0, 'The look-alike. RAE is tall but not wide. This P is also ≥ 120 ms.', 'AB27', 'rae'],
    ['LA enlargement alone: wide notched P, normal height', 0, 'LAE is wide but not tall. This P is also > 2.5 mm.', 'AB27', 'lae'],
    ['Normal P wave: ≤ 2.5 mm tall and ≤ 120 ms wide', 0, 'A normal P is ≤ 120 ms and ≤ 2.5 mm. This one exceeds both.', 'AB27 HS71']],
  [['Measure the P height in II.', 'II'], ['Measure the P duration in II.', 'II'], ['Look at both parts of the P in V1.', 'V1']],
  { proof: ['PR {PR} ms', 'Rate {HR} bpm'], kw: ['biatrial', 'tall', 'wide', 'P', 'V1'] });

t1('T1-CHAMB-SOKOLOW', 'chambers', ['lvh'], { c: [{ id: 'lvh', stage: 'voltage' }] },
  ST('A 62-year-old with long-standing hypertension.', 'בן 62 עם יתר לחץ דם ממושך.'),
  ST('How is the Sokolow-Lyon criterion measured, and what is the cut-off?', 'כיצד מודדים את קריטריון סוקולוב-ליון ומהו הסף?'), 'calc', [
    ['S in V1 + R in V5 or V6 (taller) > 35 mm → LVH', 1, '35 mm equals 7 big boxes. More LV mass → a bigger leftward vector: deeper S in V1 (pointing away) and taller R in V5–V6 (pointing toward). Sokolow-Lyon is the criterion the lecturer said is the one to know for the exam. Alternative: R in aVL > 11 mm.', 'AB28 HS72', 'lvh'],
    ['R in V1 + S in V5 or V6 (deeper) > 35 mm → LVH', 0, 'That reverses the leads. A tall R in V1 with a deep S in V5–V6 is the RVH pattern.', 'HS72 AB29', 'rvh'],
    ['S in V3 + R in aVL, added together > 35 mm → LVH', 0, 'S V3 + R aVL is the Cornell voltage, and its lecture cut-offs are > 24 mm (men) / > 20 mm (women), not 35.', 'HS72'],
    ['R in aVL alone > 5 mm, with no S wave added → LVH', 0, 'The single-lead aVL criterion is > 11–12 mm.', 'AB28 HS72']],
  [['Measure the S depth in V1.', 'V1'], ['Measure the taller R of V5 / V6.', 'V5|V6'], ['Add them: > 35 mm = LVH by Sokolow-Lyon.', 'V1|V5']],
  { proof: ['Sokolow-Lyon {SOKOLOW} mm (> 35)', 'S V1 {S.V1} mm', 'R V5 {R.V5} mm'], kw: ['Sokolow', 'S V1', 'R V5', '35', 'LVH'] });

t1('T1-CHAMB-CORNELL', 'chambers', ['lvh'], { c: [{ id: 'lvh', stage: 'strain' }] },
  ST('A 70-year-old man with aortic stenosis.', 'בן 70 עם היצרות אאורטלית.'),
  ST('Cornell voltage (as taught in the lecture): which threshold applies to this man?', 'מתח קורנל (כפי שנלמד בהרצאה): איזה סף חל על גבר זה?'), 'calc', [
    ['S in V3 + R in aVL > 24 mm (men), > 20 mm (women)', 1, 'Lecture values (HS p.72): Cornell > 24 mm for men, > 20 mm for women. [external note: the literature cut-off for men is > 28 mm; this quiz uses the lecture value.] Here the lateral strain (downsloping STD + asymmetric TWI in I, aVL, V5–V6) supports LVH.', 'HS72', 'lvh'],
    ['S in V3 + R in aVL > 28 mm in men, 20 in women', 0, 'That is the literature value [external]. The course decided that the lecture value is correct: > 24 mm for men.', 'X'],
    ['S in V1 + R in V5 or V6 > 24 mm (men), > 20 mm (women)', 0, 'S V1 + R V5/V6 is Sokolow-Lyon, with a cut-off of > 35 mm.', 'AB28 HS72'],
    ['R in aVL alone > 24 mm (men), > 20 mm (women)', 0, 'The single-lead aVL criterion is > 11 mm. Cornell adds the S in V3.', 'HS72']],
  [['Measure the R in aVL.', 'aVL'], ['Measure the S in V3.', 'V3'], ['Add them: > 24 mm (man) = LVH by Cornell (lecture).', 'aVL|V3']],
  { proof: ['Cornell {CORNELL} mm (> 24 men / > 20 women)', 'R aVL {R.aVL} mm', 'S V3 {S.V3} mm'], kw: ['Cornell', 'aVL', 'V3', '24', 'LVH'],
    ext: ['Literature Cornell cut-off for men is > 28 mm; the lecture value > 24 mm is used here'] });

t1('T1-CHAMB-STRAIN', 'chambers', ['lvh'], { c: [{ id: 'lvh', stage: 'strain' }] },
  ST('A 65-year-old with hypertension, no chest pain.', 'בן 65 עם יתר לחץ דם, ללא כאב בחזה.'),
  ST('What explains the lateral ST-T changes?', 'מה מסביר את שינויי ה-ST-T הלטרליים?'), 'dx', [
    ['LVH with strain: tall R, lateral STD + asymmetric TWI', 1, 'High voltage with downsloping STD and asymmetric TWI in I, aVL, V5–V6 (chronic subendocardial ischaemia of a thick wall). A thick LV with high cavity pressure squeezes the subendocardium, which gets blood only in diastole: chronic relative ischaemia → discordant downsloping STD and asymmetric TWI in the leads facing the LV.', 'AB28 HS72', 'lvh'],
    ['NSTEMI: dynamic regional STD/TWI with a rising troponin', 0, 'The look-alike. Strain comes WITH voltage criteria and is chronic; do not call it an acute NSTEMI without symptoms/troponin. Compare with old ECGs.', 'AB28 HS64', 'nstemi'],
    ['Apical HCM: giant TWI in V2–V6, deepest in V4', 0, 'Apical HCM gives giant TWI deepest in V4 across the precordium, not lateral downsloping STD.', 'HS73', 'apical_hcm'],
    ['LBBB: wide QRS, discordant ST-T, no septal q', 0, 'LBBB has a QRS ≥ 120 ms. Here the QRS is narrow.', 'AB5', 'lbbb']],
  [['Check the voltage first.', 'V1|V5|aVL'], ['Look at the ST-T in the tall-R leads.', 'V5|V6|I|aVL'], ['Voltage + discordant downsloping STD/asymmetric TWI laterally = strain.', 'V6']],
  { proof: ['Sokolow-Lyon {SOKOLOW} mm', 'ST V6 {ST.V6} mm', 'T V6 {T.V6} mm'], kw: ['LVH', 'strain', 'voltage', 'STD', 'TWI'] });

t1('T1-CHAMB-RVH', 'chambers', ['rvh'], { c: [{ id: 'rvh', stage: 'strain' }] },
  ST('A 40-year-old woman with pulmonary hypertension.', 'בת 40 עם יתר לחץ דם ריאתי.'),
  ST('Which criteria are met?', 'אילו קריטריונים מתקיימים?'), 'dx', [
    ['RVH: RAD, tall R in V1, deep S in V5–V6, RV strain', 1, 'RAD (> 90°) and a tall R in V1 (≥ 7 mm or R/S > 1) with RV strain (STD/TWI V1–V2). The RV must thicken a lot to outweigh the LV, so V1 (normally a small r) becomes a dominant R and the axis swings right. A stiff RV also dilates the RA (P pulmonale).', 'AB29 HS72', 'rvh'],
    ['Posterior STEMI: STD V1–V3 with tall R and upright T', 0, 'The look-alike. Posterior MI gives a tall R in V1–V2 too, but with UPRIGHT T, a normal axis and acute pain.', 'AB18', 'stemi_post'],
    ['RBBB: QRS ≥ 120 ms, rSR′ in V1, wide S in V6', 0, 'RBBB has a QRS ≥ 120 with rSR′. RVH widens the QRS only mildly (≤ 120).', 'AB3 HS72', 'rbbb'],
    ['LPHB: RAD, rS in I, qR in II/III/aVF, QRS < 120', 0, 'LPHB gives RAD but no tall R in V1; RVH must be excluded before calling LPHB.', 'HS70', 'lphb']],
  [['Axis from I and aVF.', 'I|aVF'], ['R/S ratio in V1.', 'V1'], ['RAD + dominant R in V1 + strain in V1–V2 = RVH.', 'V1|V2']],
  { proof: ['Axis {AXIS}°', 'R V1 {R.V1} mm', 'S V6 {S.V6} mm'], kw: ['RVH', 'RAD', 'R V1', 'strain'] });

t1('T1-CHAMB-APHCM', 'chambers', ['apical_hcm'], { c: ['apical_hcm'] },
  ST('A 45-year-old, asymptomatic, routine ECG.', 'בן 45, ללא תסמינים, אק"ג שגרתי.'),
  ST('What is the T-wave pattern?', 'מהי תבנית גלי T?'), 'dx', [
    ['Apical HCM: giant TWI in V2–V6, deepest in V4', 1, 'It often comes with LVH voltage [external]. Apical thickening (Yamaguchi type of HCM) gives giant precordial TWI, maximal in V4. The summary notes it was not stressed in the lecture but is important.', 'HS73', 'apical_hcm'],
    ['Wellens type B: deep symmetric TWI in V2–V3 only', 0, 'The look-alike. Wellens TWI sits in V2–V3 after an episode of chest pain, without LVH voltage.', 'HS64', 'wellens'],
    ['LVH with strain: lateral STD, asymmetric TWI', 0, 'Strain is lateral (I, aVL, V5–V6) downsloping STD with asymmetric TWI, not giant TWI peaking in V4.', 'HS72', 'lvh'],
    ['NSTEMI: regional STD or TWI, with troponin rise', 0, 'Ischaemic TWI follows a territory in a patient with symptoms; this is an asymptomatic patient with a voltage pattern.', 'AB12 HS57', 'nstemi']],
  [['Which leads have the deepest T inversion?', 'V3|V4|V5'], ['Check the voltage.', 'V1|V5'], ['Giant TWI max in V4 + voltage = apical HCM.', 'V4']],
  { proof: ['T V4 {T.V4} mm', 'Sokolow-Lyon {SOKOLOW} mm'], kw: ['apical HCM', 'giant', 'TWI', 'V4'] });

module.exports = Q;
