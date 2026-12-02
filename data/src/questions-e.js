/* Review-pending question batch (Dec 2026): fills the holes the student review found (AF, flutter, orthodromic AVRT, sinus
   bradycardia, 1st-degree AV block, PAC/PVC, normal ECG, VT vs aberrancy). Same compact form as questions-t1.js / questions.js.
   Every fact comes from extracted/ (TA/BR/HS pages in the option's src). Every question carries review: 'pending' until a doctor has
   checked it: the list for the reviewer is review/new-questions-2026-12.md (regenerate with `node tools/gen-questions.js`, then see that file).
   Option: [text, 1|0, why, src, condId?]. Hints: [text, 'II|V1']. Hebrew texts live in questions-he-08.js (keyed by id). */
const Q = [];
const ST = (en, he) => ({ en, he });
const P = { review: 'pending' };
const t1 = (id, cat, conds, ecg, stem, ask, kind, opts, hints, extra) => Q.push(Object.assign({ id, cat, tier: 1, conds, ecg, stem, steps: [{ ask: ask.en, he: ask.he, kind, opts }], hints }, P, extra || {}));
const t2 = (id, cat, conds, ecg, stem, ask, kind, opts, extra) => Q.push(Object.assign({ id, cat, tier: 2, conds, ecg, stem, steps: [{ ask, kind, opts }] }, P, extra || {}));

// ================================================================ AF ================================================================
t2('E-TACHY-AF-STROKE', 'tachy', ['af'], { c: ['af'] },
  { en: 'A 74-year-old woman with hypertension and diabetes. Palpitations; she is stable. The strip is irregularly irregular with no P waves.', he: 'בת 74 עם יל"ד וסוכרת, דפיקות לב, יציבה המודינמית. הרצועה לא סדירה בצורה לא סדירה, בלי גלי P.' },
  'What belongs in her plan?', 'mgmt', [
    ['Rate control and anticoagulation by risk factors', 1, 'AF is managed on two tracks: slow the AV node (β-blocker, diltiazem/verapamil, digoxin) and prevent stroke with anticoagulation chosen by risk factors (hypertension, diabetes, prior stroke), which she has.', 'TA10 HS89', 'af'],
    ['Rate control only: below 110 there is no stroke risk', 0, 'The stroke risk comes from clot in the left atrial appendage, not from the rate. The lecture bases anticoagulation on risk factors, and she has two of them.', 'TA10 HS89'],
    ['Adenosine bolus to terminate the arrhythmia', 0, 'Adenosine stops AV-node-dependent re-entry (AVNRT/AVRT). AF is chaotic atrial activity, so it only slows the ventricles for a moment.', 'TA7 HS90', 'avnrt'],
    ['Vagal manoeuvre first, then reassure', 0, 'A vagal manoeuvre is for AV-node-dependent SVT. It does not treat AF and gives no stroke prevention.', 'HS90', 'avnrt']],
  { kw: ['AF', 'rate control', 'anticoagulation', 'risk factors'], atlas: 'af' });

t1('E-TACHY-AF-RATE', 'tachy', ['af'], { c: ['af'] },
  ST('A 70-year-old with palpitations. The R–R intervals vary without any pattern.', 'בן 70 עם דפיקות לב. מרווחי ה-R–R משתנים בלי שום דפוס.'),
  ST('How do you estimate the ventricular rate on this strip?', 'איך מעריכים את קצב החדרים ברצועה הזו?'), 'calc', [
    ['Count the QRS complexes in a 6-second strip and multiply by 10', 1, 'When the rhythm is irregular, 300 ÷ big boxes gives a different answer for every beat. Counting the QRS complexes in 6 seconds (30 big boxes) × 10 averages them.', 'HS42,50', 'af'],
    ['Divide 300 by the number of big boxes between two R waves', 0, 'This shortcut works only for a regular rhythm. In AF each R–R is different, so the result depends on which two beats you pick.', 'HS42'],
    ['Count the f waves per minute: that is the heart rate', 0, 'The f waves are the atrial rate (350–600/min, chaotic). The AV node filters them, so the ventricular rate is much lower.', 'TA9 HS89'],
    ['Count the P waves in lead II and multiply by 10', 0, 'AF has no discrete P waves to count. The baseline is a trembling line of f waves.', 'TA9']],
  [['Is the rhythm regular or irregular?', 'II'], ['Count the QRS complexes in 30 big boxes (6 seconds).', 'II'], ['Irregular → QRS in 6 s × 10.', 'II']],
  { proof: ['Rate {HR} bpm', 'R–R variability {RRCV}', 'QRS {QRS} ms'], kw: ['irregular', '6 s', 'QRS', 'rate'] });

t2('E-TACHY-AF-CARDIOVERT', 'tachy', ['af'], { c: ['af'] },
  { en: 'A 62-year-old with AF that began 3 days ago. She is stable and an elective cardioversion is planned. She takes no anticoagulant.', he: 'בת 62 עם AF שהחל לפני 3 ימים. יציבה, ומתוכנן היפוך חשמלי אלקטיבי. אינה נוטלת נוגד קרישה.' },
  'What must be settled before the shock?', 'mgmt', [
    ['Anticoagulation, or a TEE excluding left atrial clot', 1, 'Elective cardioversion is safe only with onset under 48 hours, or anticoagulation, or a TEE excluding LAA clot. Here the onset is 3 days, so a clot may be present.', 'HS89', 'af'],
    ['Nothing: a stable patient can be cardioverted at once', 0, 'Stability is not the issue. After more than 48 hours an unprotected cardioversion can release a clot and cause a stroke.', 'HS89'],
    ['A dose of adenosine to confirm that it is AV-node dependent', 0, 'Adenosine does not treat AF and does not test clot risk.', 'TA7 HS90', 'avnrt'],
    ['The rate must first be above 150 per minute', 0, 'The rate does not decide whether cardioversion is safe. The time of onset and the clot risk do.', 'HS89']],
  { kw: ['AF', 'cardioversion', '48 h', 'TEE'], atlas: 'af' });

// ================================================================ FLUTTER ================================================================
t2('E-TACHY-FLUTTER-RATE', 'tachy', ['flutter'], { c: ['flutter'] },
  { en: 'A regular narrow tachycardia at about 150 per minute. In II, III and aVF there are regular atrial waves at about 300 per minute, about one per big box, with no isoelectric baseline between them.', he: 'טכיקרדיה צרה וסדירה בקצב כ-150 לדקה. ב-II, III ו-aVF גלים עלייתיים סדירים בקצב כ-300 לדקה, בערך אחד בכל משבצת גדולה, בלי קו בסיס איזואלקטרי ביניהם.' },
  'Why are the ventricles at 150 when the atria are at 300?', 'mech', [
    ['The AV node passes every second flutter wave: 2:1 block', 1, 'The flutter circuit runs at about 300/min, more than the AV node can conduct. A fixed 2:1 ratio gives a regular ventricular rate of about 150.', 'TA3,9 HS84,89', 'flutter'],
    ['The sinus node is firing at 150, so this is sinus tachycardia', 0, 'Sinus tachycardia has one upright P before every QRS and a flat TP baseline. Here the baseline is a continuous sawtooth.', 'HS82', 'sinus_tach'],
    ['The AV node filters the impulses at random, as in AF', 0, 'Random filtering of chaotic wavelets gives an irregularly irregular rhythm. A fixed ratio gives a regular one.', 'TA9,10', 'af'],
    ['An accessory pathway conducts every second impulse', 0, 'An accessory pathway is the circuit of AVRT. Flutter is a big re-entry loop in the right atrium, and the AV node sets the ratio.', 'TA8 HS87', 'avrt_ortho']],
  { kw: ['flutter', '2:1', 'sawtooth', '300'], atlas: 'flutter' });

t1('E-TACHY-FLUTTER-VAR', 'tachy', ['flutter'], { c: [{ id: 'flutter', stage: 'variable' }] },
  ST('A 66-year-old, palpitations. A narrow QRS rhythm that is not regular. Lead II shows continuous regular atrial waves at about 300 per minute between the QRS complexes, with no isoelectric baseline.', 'בן 66, דפיקות לב. קצב עם QRS צר שאינו סדיר. ב-II גלים עלייתיים סדירים ורציפים בקצב כ-300 לדקה בין ה-QRS, בלי קו בסיס איזואלקטרי.'),
  ST('Which rhythm is this?', 'איזה קצב זה?'), 'dx', [
    ['Flutter with variable block: organised F waves, ratio varies', 1, 'The atrial activity is organised and uniform (about 300/min). The ratio to the ventricles changes (2:1, 3:1, 4:1), so the rhythm is irregular but built from regular steps.', 'TA3,9,10 HS84', 'flutter'],
    ['AF: chaotic f waves, R–R without any pattern', 0, 'The look-alike. In AF the baseline is small, irregular f waves with no uniform tooth, and the R–R has no ratio at all.', 'TA9,10', 'af'],
    ['MAT: three or more P shapes, each followed by a QRS', 0, 'MAT has discrete P waves with an isoelectric baseline between them. Here the baseline is a continuous saw.', 'TA3 HS84', 'mat'],
    ['Sinus rhythm with frequent PACs: one dominant P shape', 0, 'PACs are single early P waves on a normal sinus background, not a continuous atrial wave.', 'TA4', 'pac']],
  [['Look at the baseline between the QRS complexes in II.', 'II'], ['Are the atrial waves uniform and continuous?', 'II|V1'], ['Uniform sawtooth + changing ratio = flutter with variable block.', 'II']],
  { proof: ['Rate {HR} bpm', 'R–R variability {RRCV}', 'QRS {QRS} ms'], kw: ['flutter', 'sawtooth', 'variable', 'irregular'] });

t2('E-TACHY-FLUTTER-MGMT', 'tachy', ['flutter'], { c: ['flutter'] },
  { en: 'A 72-year-old with typical atrial flutter, rate 150, stable. A resident asks how this differs from AF in management.', he: 'בן 72 עם רפרוף עליות טיפוסי, קצב 150, יציב. מתמחה שואל במה הטיפול שונה מ-AF.' },
  'Which statement is correct?', 'mgmt', [
    ['Treat it like AF: rate or rhythm control and stroke prevention', 1, 'Flutter carries the same stroke risk as AF (clot in the left atrial appendage) and is treated the same way. Ablation of the circuit in the right atrium has a high success rate.', 'HS89 TA10', 'flutter'],
    ['Flutter has no stroke risk, so no anticoagulation is needed', 0, 'The stroke risk is the same as in AF, so anticoagulation by risk factors applies.', 'HS89'],
    ['Adenosine terminates it, because it depends on the AV node', 0, 'The flutter circuit is in the atrium. Adenosine only blocks the AV node for a moment and unmasks the flutter waves, and the atrial rhythm continues.', 'HS90 TA7', 'avnrt'],
    ['A vagal manoeuvre restores sinus rhythm, as in AVNRT', 0, 'Slowing the AV node does not interrupt the atrial loop. The ventricular rate falls briefly and then returns.', 'HS90', 'avnrt']],
  { kw: ['flutter', 'stroke', 'ablation', 'anticoagulation'], atlas: 'flutter' });

// ================================================================ ORTHODROMIC AVRT ================================================================
t2('E-TACHY-AVRT-ADENOSINE', 'tachy', ['avrt_ortho'], { c: ['avrt_ortho'] },
  { en: 'A 24-year-old with known WPW. Narrow regular tachycardia, a retrograde P wave just after each QRS. A senior says "adenosine is forbidden in WPW".', he: 'בן 24 ידוע כחולה WPW. טכיקרדיה צרה וסדירה, גל P רטרוגרדי מיד אחרי כל QRS. בכיר אומר: "אדנוזין אסור ב-WPW".' },
  'What will adenosine do here?', 'mech', [
    ['Stop it at once: the circuit passes the AV node', 1, 'In orthodromic AVRT the impulse goes down the AV node, so a transient AV block breaks the circuit. The ban applies to AF with WPW, not to this rhythm.', 'TA7 HS90,88', 'avrt_ortho'],
    ['Speed up the ventricles, as in pre-excited AF', 0, 'That danger is specific to AF with WPW, where the pathway carries the chaotic atrial impulses. Here the QRS is narrow and the circuit uses the AV node.', 'TA8 HS88', 'af_wpw'],
    ['Nothing: the accessory pathway carries the circuit', 0, 'The circuit needs both limbs: the AV node and the pathway. Blocking either one ends it.', 'TA3,7'],
    ['Unmask atrial waves while the tachycardia continues', 0, 'That is the response of atrial tachycardia and flutter, which do not depend on the AV node.', 'TA7 HS90', 'atrial_tach']],
  { kw: ['AVRT', 'adenosine', 'terminates', 'AV node'], atlas: 'avrt_ortho' });

t1('E-TACHY-AVRT-RP', 'tachy', ['avrt_ortho'], { c: ['avrt_ortho'] },
  ST('A 28-year-old with palpitations. A regular narrow tachycardia. A retrograde P wave is visible in the ST segment.', 'בת 28 עם דפיקות לב. טכיקרדיה צרה וסדירה. גל P רטרוגרדי נראה בקטע ה-ST.'),
  ST('Which tachycardia fits?', 'איזו טכיקרדיה מתאימה?'), 'dx', [
    ['Orthodromic AVRT: accessory pathway, short RP, narrow QRS', 1, 'A separate retrograde P after the QRS with RP shorter than PR points to a circuit that includes an accessory pathway. The QRS is narrow because the ventricles are activated through the AV node.', 'TA3,6 HS87', 'avrt_ortho'],
    ['AVNRT: P hidden inside the QRS, or pseudo-r′ in V1', 0, 'In AVNRT the atria and ventricles are activated almost together, so the P is buried or appears as a pseudo-r′ in V1 and a pseudo-S in II.', 'TA6 HS85', 'avnrt'],
    ['Atrial tachycardia: long RP, P closer to the next QRS', 0, 'A long RP means the P sits nearer the next QRS. Here RP < PR.', 'TA6 HS85', 'atrial_tach'],
    ['Sinus tachycardia: upright P before each QRS, gradual onset', 0, 'A sinus P precedes the QRS and the onset is gradual. A P after the QRS is retrograde.', 'HS82', 'sinus_tach']],
  [['Find the P wave: before or after the QRS?', 'II|V1'], ['Compare the RP and the PR intervals.', 'II'], ['A separate retrograde P with RP < PR = AVRT.', 'II']],
  { proof: ['Rate {HR} bpm', 'QRS {QRS} ms'], kw: ['AVRT', 'retrograde P', 'RP < PR', 'narrow'] });

// ================================================================ SINUS BRADYCARDIA ================================================================
t2('E-BRADY-SB-ATHLETE', 'brady', ['sinus_brady'], { c: ['sinus_brady'] },
  { en: 'A 22-year-old marathon runner, resting rate in the 40s, no dizziness or syncope. An upright P before every QRS with a normal PR.', he: 'בת 22, רצה מרתונים, דופק במנוחה בשנות ה-40, בלי סחרחורת או התעלפות. P זקוף לפני כל QRS, PR תקין.' },
  'What is the right approach?', 'mgmt', [
    ['No treatment: treat the patient, not the number', 1, 'The lecture stresses treating symptoms, not just the rate: a trained athlete with a slow rate and no symptoms is normal. The same rate in an 85-year-old would be pathologic.', 'BR5', 'sinus_brady'],
    ['Permanent pacemaker: any rate below 60 needs one', 0, 'Pacing is for SSS, Mobitz II and complete AV block, or symptomatic brady. A rate below 60 alone is not an indication.', 'BR5,7'],
    ['Dopamine or adrenaline infusion to raise the heart rate', 0, 'Those are for an unstable patient. She is stable and has no symptoms.', 'BR7'],
    ['Emergency transcutaneous pacing through the defibrillator', 0, 'Pacing in the acute setting is for the unstable patient. She is well.', 'BR7']],
  { kw: ['sinus bradycardia', 'athlete', 'symptoms', 'no treatment'], atlas: 'sinus_brady' });

t2('E-BRADY-SB-CAUSE', 'brady', ['sinus_brady'], { c: ['sinus_brady'] },
  { en: 'An 80-year-old, new dizziness, rate 42. A normal P before every QRS, PR constant. One week ago carvedilol was added.', he: 'בן 80, סחרחורת חדשה, דופק 42. P תקין לפני כל QRS, PR קבוע. לפני שבוע התווסף קרווידילול.' },
  'Which mechanism explains the rhythm?', 'mech', [
    ['Slowing drug: a drug that slows the sinus node (β-blocker)', 1, 'The rhythm is sinus bradycardia. Drugs that slow the SA node include β-blockers (carvedilol), verapamil/diltiazem, digoxin, ivabradine and amiodarone. Stop or reduce the drug.', 'BR5', 'sinus_brady'],
    ['Complete AV block: atria and ventricles beat independently', 0, 'In complete AV block the P waves march on independently of the QRS and the PR keeps changing. Here every QRS has a P before it with a constant PR, so conduction is intact.', 'BR3,4 HS79', 'cavb'],
    ['2:1 AV block: every second P wave is blocked', 0, 'In 2:1 block there are two P waves for each QRS. Here there is one P before every QRS and the PR is constant.', 'BR3,4', 'avb21'],
    ['Sinus arrest: the sinus node intermittently stops firing', 0, 'A sick node gives a long pause with no P at all. Here a P comes before every QRS at a steady slow rate.', 'BR5,6', 'sss']],
  { kw: ['sinus bradycardia', 'β-blocker', 'drug', 'carvedilol'], atlas: 'sinus_brady' });

// ================================================================ 1ST-DEGREE AV BLOCK ================================================================
t1('E-BRADY-AVB1-LOOK', 'brady', ['avb1'], { c: ['avb1'] },
  ST('A 62-year-old, routine ECG, no symptoms. Every P is followed by a QRS. The P–QRS spacing looks wide and is the same in every beat.', 'בן 62, אק"ג שגרתי, ללא תסמינים. אחרי כל P בא QRS. המרחק בין P ל-QRS נראה רחב וזהה בכל פעימה.'),
  ST('Which description fits?', 'איזה תיאור מתאים?'), 'dx', [
    ['1st-degree AV block: constant long PR, every P conducted', 1, 'The PR is above 200 ms (more than 5 small boxes) and does not change. Every P conducts, so nothing is dropped.', 'BR3,4 HS42,46', 'avb1'],
    ['Mobitz I: PR lengthens until one P is not followed by a QRS', 0, 'Mobitz I also has long PRs, but they grow from beat to beat until a QRS drops. Here nothing drops and the PR is constant.', 'BR3,4', 'mobitz1'],
    ['2:1 AV block: every second P is blocked', 0, 'In 2:1 block there are two P waves per QRS, so look for a P hidden in the T wave. Here there is one P per QRS.', 'BR3 HS46', 'avb21'],
    ['Mobitz II: constant PR, then a sudden dropped QRS', 0, 'Mobitz II also has a constant PR, but it drops a QRS without warning. Here every P conducts.', 'BR3,5 HS78', 'mobitz2']],
  [['Measure the PR in small boxes: more than 5?', 'II'], ['Is the PR the same in every beat?', 'II'], ['Every P conducted + constant PR > 200 ms = 1st degree.', 'II']],
  { proof: ['Rate {HR} bpm', 'PR {PR} ms (> 200)', 'QRS {QRS} ms'], kw: ['PR', '> 200', 'every P', '1st-degree'] });

t2('E-BRADY-AVB1-MGMT', 'brady', ['avb1'], { c: ['avb1'] },
  { en: 'A 30-year-old fit man, a pre-participation ECG, no symptoms. The PR interval is above 200 ms and constant. All other intervals are normal.', he: 'בן 30 בכושר, אק"ג לפני פעילות ספורט, ללא תסמינים. מרווח ה-PR מעל 200 ms וקבוע. שאר המרווחים תקינים.' },
  'What is the next step?', 'mgmt', [
    ['Reassure: it is usually physiologic and not a pacing indication', 1, 'First-degree block is common in athletes, usually not dangerous, and is not an indication for a pacemaker.', 'BR3,5', 'avb1'],
    ['Implant a permanent pacemaker even without symptoms', 0, 'Permanent pacing without symptoms is for Mobitz II and complete AV block. First-degree block is not one of them.', 'BR5,7', 'mobitz2'],
    ['Start atropine: it shortens the PR and treats the block', 0, 'There is nothing to treat: he is well and the block is physiologic.', 'BR3,5'],
    ['Treat it as Mobitz II: pace, because it can progress at any moment', 0, 'That is the behaviour of Mobitz II. A constant long PR with every P conducted is a different and benign finding.', 'BR3,5', 'mobitz2']],
  { kw: ['1st-degree', 'physiologic', 'athlete', 'no pacemaker'], atlas: 'avb1' });

// ================================================================ PAC / PVC ================================================================
t2('E-TACHY-PVC-PAUSE', 'tachy', ['pvc'], { c: ['pvc'] },
  { en: 'A 30-year-old with "missed beats". The strip shows an early wide beat with no P in front of it. The interval from the sinus beat before it to the sinus beat after it equals two normal R–R intervals.', he: 'בת 30 עם "פעימות שמדלגות". ברצועה פעימה רחבה מוקדמת בלי P לפניה. המרווח מפעימת הסינוס שלפניה ועד פעימת הסינוס שאחריה שווה לשני מרווחי R–R תקינים.' },
  'Why is the pause after it complete?', 'mech', [
    ['The ventricular beat usually cannot reset the SA node', 1, 'A PVC usually cannot conduct backward through the AV node to the SA node, so the sinus rhythm carries on undisturbed. The gap around it is exactly 2 normal R–R.', 'TA5 HS83', 'pvc'],
    ['The beat entered the SA node and reset it', 0, 'That is the behaviour of a PAC. Resetting the SA node makes the pause shorter than 2 normal R–R.', 'TA4 HS82', 'pac'],
    ['The AV node blocked the next sinus P, as in Mobitz II', 0, 'In Mobitz II a P wave is not conducted without PR change. Here the next P conducts on time.', 'BR3 HS78', 'mobitz2'],
    ['The sinus node paused, as in sick sinus syndrome', 0, 'A sick node gives a long pause with no P at all. Here the sinus P arrives on schedule.', 'BR5,6', 'sss']],
  { kw: ['PVC', 'compensatory', 'SA node', '2 R–R'], atlas: 'pvc' });

t2('E-TACHY-PAC-MEASURE', 'tachy', ['pac'], { c: ['pac'] },
  { en: 'A 25-year-old, palpitations. An early narrow beat with a P of a different shape sits on the preceding T wave. You want to know whether the sinus node was reset.', he: 'בן 25, דפיקות לב. פעימה צרה מוקדמת עם P בצורה שונה יושבת על גל ה-T שלפניה. רוצים לדעת אם צומת הסינוס אופס.' },
  'How do you decide?', 'calc', [
    ['The interval around the early beat is shorter than 2 normal R–R', 1, 'A PAC reaches the SA node and resets it, so the next sinus beat comes earlier than expected: the pause is non-compensatory, less than two normal cycles.', 'TA4,5 HS82', 'pac'],
    ['The interval around the early beat equals exactly 2 normal R–R', 0, 'That is the complete compensatory pause of a PVC: the SA node was not reset.', 'TA5 HS83', 'pvc'],
    ['The QRS of the early beat is wider than 120 ms', 0, 'A PAC usually keeps a narrow QRS. QRS width does not show whether the SA node was reset.', 'TA4,5'],
    ['The next sinus P wave is missing after the early beat', 0, 'A missing P points to a block or a sinus pause. A reset PAC is followed by a normal P that comes earlier than expected.', 'BR3,5']],
  { kw: ['PAC', 'non-compensatory', 'SA node', 'reset'], atlas: 'pac' });

t1('E-TACHY-PVC-ABERR', 'tachy', ['pvc'], { c: ['pvc'] },
  ST('A 58-year-old, routine ECG. Some early beats are wide (> 120 ms). You must separate a PVC from an aberrantly conducted PAC.', 'בן 58, אק"ג שגרתי. חלק מהפעימות המוקדמות רחבות (מעל 120 ms). צריך להבדיל בין PVC לבין PAC עם הולכה אברנטית.'),
  ST('What separates them?', 'מה מבדיל ביניהם?'), 'finding', [
    ['An early P in front of the wide beat means aberrant PAC', 1, 'A PAC conducted aberrantly is wide but has an early P before it. A PVC has no preceding P. The pause also helps.', 'HS83 TA5', 'pac'],
    ['Width alone: every early beat over 120 ms is a PVC', 0, 'Aberrancy widens the PAC too, when one bundle is still refractory. Width cannot separate them.', 'HS83', 'pac'],
    ['A PVC always resets the SA node, a PAC never does', 0, 'It is the other way round: a PAC resets the SA node, and a PVC usually does not.', 'TA4,5', 'pac'],
    ['Nothing separates them: both are wide early beats', 0, 'The preceding P and the pause separate them, and the beat itself differs in origin.', 'HS83']],
  [['Look just before the wide early beat: is there a P?', 'II|V1'], ['Compare the pause after it with 2 normal R–R.', 'II'], ['No P + complete pause = PVC. Early P + incomplete pause = aberrant PAC.', 'II']],
  { proof: ['Rate {HR} bpm', 'QRS {QRS} ms'], kw: ['PVC', 'P wave', 'aberrant', 'pause'] });

// ================================================================ NORMAL ================================================================
t1('E-COND-NORMAL-DX', 'conduction', ['normal'], { c: ['normal'] },
  ST('A 28-year-old, routine pre-employment ECG. No symptoms, no medication.', 'בן 28, אק"ג שגרתי לפני קבלה לעבודה. ללא תסמינים, ללא תרופות.'),
  ST('What does the ECG show?', 'מה מראה האק"ג?'), 'dx', [
    ['Normal sinus rhythm: P before every QRS, PR and QRS normal', 1, 'Rate 60–100, a P before every QRS and a QRS after every P (upright in II), PR 120–200 ms and QRS under 120 ms. Nothing here is pathologic.', 'HS37,41,42', 'normal'],
    ['Sinus bradycardia: the same morphology at a rate below 60', 0, 'Sinus bradycardia has the same morphology but a rate under 60, which this tracing does not have.', 'HS41', 'sinus_brady'],
    ['1st-degree AV block: PR above 200 ms in every beat', 0, 'The PR here lies within 120–200 ms (3–5 small boxes), so it is not prolonged.', 'BR3 HS42', 'avb1'],
    ['Early repolarisation: concave STE with a J notch', 0, 'There is no concave ST elevation here. The ST is isoelectric against the TP segment.', 'HS44', 'ber']],
  [['Rate, then the rhythm: is there a P before every QRS?', 'II'], ['Measure the PR and the QRS.', 'II|V1'], ['Everything inside the normal range = a normal ECG: do not look for a diagnosis.', 'V5']],
  { proof: ['Rate {HR} bpm', 'PR {PR} ms (> 119)', 'QRS {QRS} ms (< 120)'], kw: ['normal', 'sinus', 'PR', 'QRS'] });

t2('E-COND-NORMAL-INTERVALS', 'conduction', ['normal'], { c: ['normal'] },
  { en: 'A 40-year-old, atypical chest pain at rest, normal exam. A systematic reading: the rhythm is sinus, with PR and QRS measured on the tracing.', he: 'בן 40, כאב חזה לא טיפוסי במנוחה, בדיקה תקינה. קריאה שיטתית: הקצב סינוס, ו-PR ו-QRS נמדדו על הרישום.' },
  'Which pair of intervals describes a normal tracing?', 'finding', [
    ['PR 120–200 ms with a QRS under 120 ms', 1, 'Normal intervals: PR 3–5 small boxes (120–200 ms) and QRS under 3 small boxes (below 120 ms). A normal ECG does not rule out ACS, so the plan depends on the story.', 'HS37,42,130 BR2', 'normal'],
    ['PR under 120 ms with a QRS under 120 ms', 0, 'A short PR means a lost AV delay, for example an accessory pathway (WPW).', 'HS42', 'wpw'],
    ['PR over 200 ms with a QRS under 120 ms', 0, 'A PR over 200 ms is a 1st-degree AV block.', 'BR3 HS42', 'avb1'],
    ['PR 120–200 ms with a QRS of 120 ms or more', 0, 'A wide QRS means slow ventricular conduction, for example a bundle-branch block.', 'HS42', 'lbbb']],
  { kw: ['PR', 'QRS', 'normal', 'intervals'], atlas: 'normal' });

// ================================================================ VT vs aberrancy ================================================================
t2('E-TACHY-VT-WIDE', 'tachy', ['vt_mono'], { c: ['vt_mono'] },
  { en: 'A 70-year-old after an old myocardial infarction. Regular wide-complex tachycardia at about 160, no known bundle-branch block, blood pressure 100/60.', he: 'בן 70 אחרי אוטם ישן. טכיקרדיה סדירה עם QRS רחב בקצב כ-160, ללא חסם ענף ידוע, לחץ דם 100/60.' },
  'What is the working diagnosis?', 'dx', [
    ['VT until proven otherwise: a regular wide tachycardia over 100', 1, 'A regular tachycardia with QRS ≥ 120 ms is treated as VT until proven otherwise. A scar after an old infarct is the classic substrate for re-entry VT.', 'TA1,3 HS47', 'vt_mono'],
    ['SVT with aberrancy: a regular SVT through a blocked bundle', 0, 'Possible, but it is the diagnosis to make after VT is excluded, and he has no known bundle-branch block.', 'TA3 HS47', 'svt_aberr'],
    ['Antidromic AVRT: down an accessory pathway, up the AV node', 0, 'It is mostly seen in young people with WPW and needs a delta wave on the sinus ECG. Nothing here suggests a pathway.', 'TA3,8 HS87', 'avrt_anti'],
    ['AF with BBB: wide, with an irregularly irregular R–R', 0, 'AF with BBB is irregular. This rhythm is regular.', 'TA4', 'af_bbb']],
  { kw: ['VT', 'wide', 'regular', 'until proven otherwise'], atlas: 'vt_mono' });

t2('E-TACHY-ANTIDROMIC-OLD', 'tachy', ['avrt_anti'], { c: ['avrt_anti'] },
  { en: 'A 21-year-old, regular wide-complex tachycardia, stable. You cannot tell VT from antidromic AVRT on this strip.', he: 'בן 21, טכיקרדיה סדירה עם QRS רחב, יציב. מהרצועה הזו אי אפשר להבדיל בין VT ל-AVRT אנטידרומי.' },
  'Which piece of information helps most?', 'finding', [
    ['An old sinus ECG: a delta wave points to AVRT', 1, 'Antidromic AVRT is very hard to tell from VT on the strip itself. If the sinus ECG shows pre-excitation (a delta wave and a short PR), a pathway exists and AVRT is likely. Without it, VT is likely.', 'HS87 TA8', 'avrt_anti'],
    ['QRS width: wider than 120 ms proves a ventricular origin', 0, 'Both rhythms are wide. A pathway activates the ventricle cell to cell, so the QRS is wide in antidromic AVRT as well.', 'TA3,8', 'vt_mono'],
    ['Blood pressure: hypotension proves VT', 0, 'Haemodynamics depend on the rate and the patient, not on the mechanism. It does not separate them.', 'BR2', 'vt_mono'],
    ['The regularity of the rhythm: a regular rhythm excludes VT', 0, 'Monomorphic VT and antidromic AVRT are both regular wide-complex tachycardias, so regularity does not separate them. The old sinus-rhythm ECG does: a delta wave points to a pathway.', 'HS87', 'vt_mono']],
  { kw: ['antidromic', 'delta wave', 'old ECG', 'VT'], atlas: 'avrt_anti' });

t1('E-TACHY-WIDE-IRREG', 'tachy', ['af_bbb'], { c: [{ id: 'af_bbb', stage: 'lbbb' }] },
  ST('A 76-year-old with known LBBB. Palpitations. A wide-complex tachycardia that is not regular. Every QRS has the same shape.', 'בן 76 עם LBBB ידוע. דפיקות לב. טכיקרדיה עם QRS רחב שאינה סדירה. לכל ה-QRS אותה צורה.'),
  ST('Which rhythm?', 'איזה קצב זה?'), 'dx', [
    ['AF with BBB: irregular, and every beat wide in the same way', 1, 'Chaotic AF gives an irregular R–R, and the fixed BBB makes every beat slow and wide with the same shape.', 'TA4 HS47', 'af_bbb'],
    ['Pre-excited AF: very fast, wide, with varying QRS width', 0, 'The look-alike. In AF with WPW the QRS varies in width and the rate is very fast (often over 200). Here the QRS shape is constant.', 'TA4,8 HS87,88', 'af_wpw'],
    ['Monomorphic VT: regular, wide, AV dissociation', 0, 'Monomorphic VT is regular. This rhythm is irregular.', 'TA3 HS47', 'vt_mono'],
    ['Torsades de pointes: wide, with a twisting amplitude', 0, 'TdP changes height and direction as it twists around the baseline. Here every QRS has the same shape.', 'TA4 HS91', 'tdp']],
  [['Is the R–R regular?', 'II'], ['Compare the shape of the wide QRS complexes with each other.', 'V1|V6'], ['Irregular + constant wide shape + known BBB = AF with BBB.', 'V1']],
  { proof: ['Rate {HR} bpm', 'R–R variability {RRCV}', 'QRS {QRS} ms'], kw: ['AF', 'BBB', 'wide', 'irregular'] });

module.exports = Q;
