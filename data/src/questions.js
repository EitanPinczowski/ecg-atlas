/* Hand-written quiz questions (Tier 2 single-step vignettes, Tier 3 multi-step cases), compact form.
   tools/gen-questions.js expands them, adds auto-built Tier-1 "what's on the ECG?" items from the Atlas entries,
   lints everything (exactly one correct option per step, 4 options, sources exist in extracted/, condition ids exist,
   counts per category/tier, High-yield coverage) and writes data/questions.json.
   Option: [text, 1|0 (correct), why, src ("HS68,69 AB5" | "X" external), condId (optional, for the confusion matrix / visual diff)].
   Step: { ask, he?, kind: rhythm|conduction|dx|mgmt|mech|finding, opts: [...], ecg?: per-step tracing override }.
   ecg: { c: [conditions, rhythm-setting condition LAST], o: {adenosine|autonomic} }. Fresh seed every attempt. */
const Q = [];
const add = q => Q.push(q);

// ---------------------------------------------------------------- Tier 3: multi-step cases ----------------------------------------------------------------
add({ id: 'T3-ISCH-007', cat: 'ischemia', tier: 3, conds: ['lbbb', 'stemi_antlat'], gold: true,
  stem: { he: 'גבר בן 71, ידוע כחולה LBBB (באק"ג קודם מלפני שנה), מגיע עם לחץ בחזה שהחל לפני 50 דקות, מקרין ללסת, מלווה בהזעה. ל"ד 128/80, דופק 84. מוצג אק"ג 12 חיבורים.', en: 'A 71-year-old man with known LBBB (on an ECG from a year ago) presents with chest pressure that started 50 minutes ago, radiates to the jaw, with sweating. BP 128/80, HR 84. A 12-lead ECG is shown.' },
  ecg: { c: [{ id: 'lbbb', variant: 'sgarbossa' }] },
  steps: [
    { ask: 'Step 1 — Rhythm?', he: 'שלב 1 — מה הקצב?', kind: 'rhythm', opts: [
      ['Sinus rhythm: P before every QRS, constant PR', 1, 'A P wave of normal sinus morphology (upright in II) before every QRS, constant PR, rate ~84.', 'HS41'],
      ['Accelerated idioventricular: wide QRS, no related P', 0, 'The QRS is wide, but every QRS has a preceding P with a fixed PR. A ventricular rhythm would show AV dissociation or no P.', 'HS47,90'],
      ['SVT with aberrancy: regular > 100/min, wide QRS', 0, 'The rate is 84, not > 100, so this is not a tachycardia.', 'TA3', 'svt_aberr'],
      ['Ventricular paced rhythm: spike before wide QRS', 0, 'There are no pacing spikes before the QRS. Paced rhythm is LBBB-like but always spike-led.', 'HS70', 'vpaced']] },
    { ask: 'Step 2 — Conduction?', he: 'שלב 2 — הפרעת הולכה?', kind: 'conduction', opts: [
      ['Complete LBBB: QRS ≥ 120, QS in V1, R in V6', 1, 'QS in V1 and a broad monophasic or notched R in I, aVL, V5–V6 without septal q. QRS ≥ 120 ms; QS in V1; broad monophasic or notched R in I, aVL, V5–V6 without septal q.', 'AB5,6 HS68', 'lbbb'],
      ['Complete RBBB: QRS ≥ 120, rSR′ in V1, S in V6', 0, 'RBBB gives rSR′ in V1 and a wide slurred S in I/V6. Here V1 is QS and V6 is a broad R.', 'AB3 HS67', 'rbbb'],
      ['Nonspecific IVCD: wide QRS, neither LBBB nor RBBB', 0, 'IVCD is a wide QRS that does NOT meet the LBBB/RBBB criteria. This one meets all the LBBB criteria.', 'AB2 HS69', 'ivcd'],
      ['LAHB: QRS ~110 ms, left axis, rS inferiorly', 0, 'A hemiblock widens the QRS only slightly (~110 ms) and mainly shifts the axis. This QRS is ≥ 140 ms with LBBB morphology.', 'AB7 HS69', 'lahb']] },
    { ask: 'Step 3 — Diagnosis?', he: 'שלב 3 — מה האבחנה?', kind: 'dx', opts: [
      ['Acute MI in LBBB: concordant STE ≥ 1 mm (Sgarbossa A)', 1, 'The ST elevation is in leads with a positive QRS. In LBBB the ST should go opposite to the QRS. Here the lateral leads have a positive QRS and ST elevation in the same direction: concordant elevation, which the lecture calls the strongest Sgarbossa criterion. With this story, treat it as a STEMI equivalent.', 'HS68,69', 'stemi_antlat'],
      ['Expected LBBB changes: discordant ST-T, no ischaemia', 0, 'The look-alike trap. Discordant STE in V1–V3, where the QRS is negative, IS expected in LBBB. Elevation in leads where the QRS is positive is concordant and is never part of LBBB.', 'AB6 HS69', 'lbbb'],
      ['Acute pericarditis: diffuse concave STE, PR depression', 0, 'Pericarditis gives diffuse concave STE with PR depression and STD only in aVR, with a narrow QRS. Here the QRS is wide LBBB, no PR depression, STE in the lateral leads only.', 'AB20 HS64', 'pericarditis'],
      ['LVH with strain: lateral STD with asymmetric TWI', 0, 'Strain is discordant: downsloping STD with TWI in the tall-R leads. Here the lateral ST goes UP, in the same direction as the R.', 'AB28 HS72', 'lvh']] },
    { ask: 'Step 4 — Next step?', he: 'שלב 4 — מה הצעד הבא?', kind: 'mgmt', opts: [
      ['Primary PCI: aspirin, P2Y12, heparin, statin', 1, 'Activate the cath lab, with aspirin 300 mg chewed, a P2Y12 inhibitor, heparin and a high-dose statin. Sgarbossa-positive LBBB with ischaemic symptoms is managed like STEMI. Time is myocardium; primary PCI is the preferred reperfusion.', 'HS131,132,210'],
      ['Reassure: LBBB is old, so ST changes are expected', 0, 'The LBBB is old, but CONCORDANT elevation is not explained by LBBB. Compare with the prior ECG: these changes are new.', 'HS68,69'],
      ['Serial troponin: repeat and review again in 3 hours', 0, 'That is the NSTE-ACS pathway. A STEMI equivalent can\'t wait for troponin: necrosis becomes irreversible within hours.', 'HS131,132'],
      ['NSAIDs + colchicine: treat it as pericarditis', 0, 'Treatment of pericarditis, which is the wrong diagnosis (step 3).', 'HS165']] }],
  hints: [['Rate & rhythm look ordinary. The story is in the QRS and the ST.', 'II'], ['Compare the direction of the QRS with the direction of the ST in the lateral leads.', 'I|aVL|V5|V6'], ['In LBBB the ST must be DISCORDANT. ST going the same way as the QRS ≥ 1 mm = Sgarbossa\'s strongest criterion.', 'V5|V6']],
  proof: ['QRS {QRS} ms (≥ 120)', 'ST in V5 {ST.V5} mm with R {R.V5} mm: concordant', 'ST in V6 {ST.V6} mm, concordant', 'ST in V1 {ST.V1} mm (discordant, expected)'],
  kw: ['LBBB', 'wide', 'concordant', 'Sgarbossa', 'V5', 'V6', 'STE'],
  mg: { do: ['Primary PCI / cath lab activation', 'Aspirin 300 mg + P2Y12, heparin, statin', 'Compare with the prior ECG'], no: ['Never dismiss ST changes in LBBB as "just the block" without checking concordance', 'Never wait for troponin when the ECG is a STEMI equivalent'], src: 'HS68,69,131,210' },
  atlas: 'lbbb-sgarbossa', ext: ['Vignette details (age, timing, vitals) are invented for teaching', 'Drug doses are taken from the HS p.210 case, not from a guideline'] });

add({ id: 'T3-BRADY-CAVB78', cat: 'brady', tier: 3, conds: ['cavb'], lecture: 'BR p.7 case 1',
  stem: { he: 'גבר בן 78, שתי נפילות בשבוע האחרון. דופק 36, יציב המודינמית. אינו נוטל תרופות.', en: 'A 78-year-old man with two falls in the past week. HR 36, haemodynamically stable. Takes no medications.' },
  ecg: { c: [{ id: 'cavb', stage: 'ventricular' }] },
  steps: [
    { ask: 'Step 1 — What is the rhythm?', kind: 'rhythm', opts: [
      ['Complete AV block: P–P and R–R regular, unrelated', 1, 'Regular P waves and a regular slow QRS with no relationship between them (AV dissociation). P–P is regular and faster, R–R is regular and slower, and the PR keeps changing: the P waves "march through".', 'BR3,4 HS46,79', 'cavb'],
      ['2:1 AV block: every second P not conducted', 0, 'In 2:1 every conducted P has the SAME PR and there are exactly 2 P per QRS. Here the PR varies and the ratio is not fixed.', 'BR3,4', 'avb21'],
      ['Mobitz II: constant PR, sudden dropped QRS', 0, 'Mobitz II has a constant PR in conducted beats and occasional drops; here no P is related to any QRS.', 'BR3 HS78', 'mobitz2'],
      ['Sinus bradycardia: P before every QRS, rate < 60', 0, 'In sinus brady every P is followed by a QRS with a constant PR.', 'BR5', 'sinus_brady']] },
    { ask: 'Step 2 — Where is the escape rhythm from?', kind: 'mech', opts: [
      ['Ventricular escape: wide QRS, 20–40/min', 1, 'The block is below the His, so a ventricular focus takes over. Wide QRS at ~35/min means a ventricular focus: slow, unreliable, dangerous.', 'BR4 HS41,46'],
      ['Junctional escape: narrow QRS, 40–60/min', 0, 'A junctional escape is narrow and 40–60/min; this QRS is wide and slower.', 'HS41,46'],
      ['Atrial escape: abnormal P shape, 60–80/min', 0, 'An atrial escape would produce P waves that conduct; here the atria and ventricles are dissociated.', 'HS41'],
      ['Sinus node: upright P before every QRS, 60–100/min', 0, 'The sinus node is firing normally (regular P waves) but none of its impulses reach the ventricles.', 'HS79']] },
    { ask: 'Step 3 — Work-up before deciding on a device?', kind: 'mgmt', opts: [
      ['Reversible causes: check K⁺, TSH, drugs, Lyme', 1, 'Look for reversible causes: electrolytes (hyperK), TSH, medications, Lyme (travel), ischaemia. The lecture case: check reversible causes first; all were normal → pacemaker.', 'BR7 HS208'],
      ['Exercise test: see if the block improves', 0, 'Complete block with syncope/falls is an indication for pacing; a stress test adds nothing and is unsafe.', 'BR5,7'],
      ['Atropine, then discharge: no further work-up', 0, 'Atropine acts on the AV node; it does not help a ventricular escape below the His and the patient falls.', 'HS80'],
      ['Observation only: no work-up, he is stable', 0, 'Two falls with HR 36 are symptoms; stable blood pressure does not make CAVB benign.', 'BR5,7']] },
    { ask: 'Step 4 — Definitive treatment?', kind: 'mgmt', opts: [
      ['Permanent pacemaker: secures the ventricular rate', 1, 'Symptomatic complete AV block with no reversible cause → permanent pacing (temporary/transcutaneous pacing as a bridge if unstable).', 'BR5,7 HS79'],
      ['β-blocker: slows the atria to match the ventricles', 0, 'Makes things worse: slower escape, no benefit.', 'BR7'],
      ['Observation only: wait for spontaneous recovery', 0, 'Falls + CAVB = pacing.', 'BR5'],
      ['AV node ablation: used for refractory fast AF', 0, 'Ablating the AV node creates CAVB; it does not treat it.', 'X']] }],
  hints: [['Mark every P wave on the rhythm strip.', 'II'], ['Is the PR the same before each QRS?', 'II|V1'], ['Regular P + regular QRS + changing PR = dissociation.', 'II']],
  proof: ['Ventricular rate {HR} bpm', 'Atrial rate {ATRIAL} /min', 'QRS {QRS} ms'],
  kw: ['dissociation', 'complete', 'P', 'wide', 'escape', 'pacemaker'],
  mg: { do: ['Check K⁺, TSH, drugs, Lyme', 'Transcutaneous / temporary pacing if unstable', 'Permanent pacemaker'], no: ['Do not rely on atropine for an infra-Hisian escape', 'Do not give AV-node blockers'], src: 'BR5,7 HS79,80' },
  atlas: 'cavb-ventricular', ext: ['Exact work-up wording paraphrased from the lecture case'] });

add({ id: 'T3-LYTES-DIALYSIS', cat: 'electrolytes', tier: 3, conds: ['hyperk'],
  stem: { he: 'בן 62 בדיאליזה, החמיץ שני טיפולים. חולשה כללית. דופק 58.', en: 'A 62-year-old on haemodialysis missed two sessions. Generalised weakness. HR 58.' },
  ecg: { c: [{ id: 'hyperk', stage: 'moderate' }] },
  steps: [
    { ask: 'Step 1 — Key ECG findings?', kind: 'finding', opts: [
      ['Hyperkalaemia: tall narrow peaked T, flat P, wide QRS', 1, 'Moderate hyperK: peaked T (earliest), then the atria are paralysed first (P flattens, PR lengthens), then the QRS widens.', 'AB25 HS49', 'hyperk'],
      ['Hypokalaemia: flat T, prominent U waves, sagging STD', 0, 'That is hypokalaemia: the opposite.', 'AB23', 'hypok'],
      ['Hyperacute STEMI: tall broad T in one territory', 0, 'Hyperacute T are broad-based and territorial; hyperK T are narrow, symmetric and diffuse.', 'AB14 HS58', 'hyperacute'],
      ['Pericarditis: diffuse concave STE, PR depression', 0, 'Pericarditis; there is no PR depression here and the T are tented.', 'AB20', 'pericarditis']] },
    { ask: 'Step 2 — First drug, right now?', kind: 'mgmt', opts: [
      ['IV calcium gluconate: stabilises the membrane', 1, 'It does NOT lower K⁺. With ECG changes, membrane stabilisation comes first: it prevents fatal arrhythmias immediately.', 'AB26 HS65'],
      ['IV potassium chloride: slow infusion to replace K⁺', 0, 'Potassium is the problem.', 'AB26'],
      ['Furosemide alone: loop diuretic to excrete K⁺', 0, 'Removal is the slow third step and a dialysis patient barely responds.', 'AB26'],
      ['Wait for the repeat K⁺: treat only once confirmed', 0, 'ECG changes = emergency; treat on the ECG.', 'AB24,26']] },
    { ask: 'Step 3 — Next, to shift K⁺ into the cells?', kind: 'mgmt', opts: [
      ['Insulin + glucose: shifts K⁺ into the cells', 1, 'Insulin with glucose, with an inhaled β-agonist or bicarbonate as options. Shift: insulin + glucose (glucose prevents hypoglycaemia), β-agonist inhalation, bicarbonate.', 'AB26 HS65'],
      ['More calcium gluconate: repeat until T normalises', 0, 'Calcium does not lower K⁺; it only buys time.', 'AB26'],
      ['Adenosine: transient AV block to slow the rate', 0, 'No role.', 'X'],
      ['Atropine: raises the rate in the bradycardia', 0, 'Treat the cause (K⁺); atropine does not fix conduction slowed by hyperK [external].', 'X']] },
    { ask: 'Step 4 — Definitive removal?', kind: 'mgmt', opts: [
      ['Urgent haemodialysis: removes K⁺ from the body', 1, 'K binders can be added. Removal is the third step; in a dialysis patient it means dialysis.', 'AB26 HS65'],
      ['Oral K⁺ supplement: replaces the K⁺ deficit', 0, 'Wrong direction.', 'AB26'],
      ['Nothing more: insulin corrects K⁺ permanently', 0, 'Insulin only shifts K⁺ temporarily; the body load remains.', 'AB26'],
      ['Pacemaker: treats the bradycardia permanently', 0, 'The conduction problem is metabolic.', 'AB25']] }],
  hints: [['Look at the T waves in V2–V4.', 'V2|V3|V4'], ['Where did the P waves go?', 'II'], ['Narrow, pointy, symmetric = K⁺.', 'V3']],
  proof: ['T peak V3 {T.V3} mm', 'QRS {QRS} ms', 'PR {PR} ms'],
  kw: ['peaked', 'T', 'P', 'wide', 'QRS', 'K'],
  mg: { do: ['Calcium gluconate', 'Insulin + glucose, β-agonist, bicarbonate', 'Dialysis / K removal'], no: ['Never wait for a lab when the ECG shows hyperK changes'], src: 'AB26 HS65' },
  atlas: 'hyperk-moderate', ext: ['Vignette details invented'] });

add({ id: 'T3-ISCH-V4R', cat: 'ischemia', tier: 3, conds: ['stemi_inf_rv'],
  stem: { he: 'בן 60, כאב חזה 30 דקות, ל"ד 88/56, ורידי צוואר גודשים, ריאות נקיות.', en: 'A 60-year-old with 30 minutes of chest pain, BP 88/56, distended neck veins, clear lungs.' },
  ecg: { c: ['stemi_inf_rv'] },
  steps: [
    { ask: 'Step 1 — Territory?', kind: 'dx', opts: [
      ['Inferior STEMI: STE II, III, aVF with STD in I/aVL', 1, 'STE ≥ 1 mm in II, III, aVF with mirror depression in I and aVL.', 'AB16,17', 'stemi_inf_rv'],
      ['Anterolateral STEMI: STE V2–V6, I, aVL, STD in III', 0, 'That would elevate V2–V6, I, aVL with reciprocal II, III, aVF; here it is the reverse.', 'AB16', 'stemi_antlat'],
      ['Pericarditis: diffuse concave STE, PR depression', 0, 'Pericarditis has no reciprocal STD except aVR and II > III.', 'AB20 HS64', 'pericarditis'],
      ['Posterior STEMI only: STD V1–V3 with tall R wave', 0, 'Posterior MI shows STD V1–V3 with tall R; the main finding here is inferior STE.', 'AB18', 'stemi_post']] },
    { ask: 'Step 2 — What extra ECG do you record now?', kind: 'mgmt', opts: [
      ['Right-sided leads: V4R to look for RV infarction', 1, 'In EVERY inferior MI record right-sided leads: V4R is the most sensitive and specific for RV infarction.', 'AB13,17 HS59'],
      ['Repeat the 12-lead tomorrow: look for evolution', 0, 'Too late: the RV question changes treatment now.', 'AB17'],
      ['Holter monitor: 24-hour rhythm recording', 0, 'Not relevant in an acute STEMI.', 'X'],
      ['Exercise ECG: stress test for ischaemia', 0, 'Contraindicated in an acute MI.', 'X']] },
    { ask: 'Step 3 — V4R shows ST elevation. Meaning?', kind: 'dx', opts: [
      ['RV infarction: proximal RCA, preload-dependent shock', 1, 'STE in V4R confirms RV involvement; hypotension + raised JVP + clear lungs = RV infarct.', 'AB17 HS210'],
      ['Normal variant: mild STE can occur in right leads', 0, 'STE in V4R with inferior STEMI is the RV infarct sign.', 'AB17'],
      ['Lead misplacement: the V4R electrode is too high', 0, 'Right-sided leads are meant to sit there.', 'AB13'],
      ['Posterior MI: STE in V7–V9 with STD in V1–V3', 0, 'Posterior MI shows on V7–V9, not V4R.', 'AB13,18']] },
    { ask: 'Step 4 — Management of the hypotension?', kind: 'mgmt', opts: [
      ['IV fluids + primary PCI, NO nitrates (preload)', 1, 'IV fluids raise the preload that the infarcted RV depends on, and primary PCI opens the artery. RV infarct is preload-dependent: give fluids; nitrates lower preload and worsen shock.', 'HS210'],
      ['Sublingual nitroglycerin: for the chest pain', 0, 'NEVER nitrates in inferior/RV MI.', 'HS210'],
      ['IV furosemide: to unload the right ventricle', 0, 'The lungs are clear; diuresis drops preload further.', 'HS210'],
      ['Wait for the troponin: confirm before acting', 0, 'STEMI: time is myocardium.', 'HS131,132']] }],
  hints: [['Which leads look at the inferior wall?', 'II|III|aVF'], ['Find the mirror image.', 'I|aVL'], ['Check the extra-leads panel.', 'V4R']],
  proof: ['ST II {ST.II} mm, III {ST.III} mm, aVF {ST.aVF} mm', 'ST aVL {ST.aVL} mm (reciprocal)', 'ST V4R {ST.V4R} mm'],
  kw: ['inferior', 'II', 'III', 'aVF', 'reciprocal', 'V4R', 'RCA'],
  mg: { do: ['V4R in every inferior MI', 'Fluids', 'Aspirin, P2Y12, heparin, statin', 'Primary PCI'], no: ['Never nitrates in inferior/RV MI', 'No PDE5 inhibitors with nitrates'], src: 'AB17 HS210' },
  atlas: 'stemi_inf_rv', ext: ['Vitals invented'] });

add({ id: 'T3-TACHY-ADENOSINE-FLUTTER', cat: 'tachy', tier: 3, conds: ['flutter'],
  stem: { he: 'בת 66, דפיקות לב שעתיים, יציבה. קצב סדיר וצר 150.', en: 'A 66-year-old woman with 2 hours of palpitations, stable. Regular narrow rhythm at 150.' },
  ecg: { c: [{ id: 'flutter', stage: '2:1' }] },
  steps: [
    { ask: 'Step 1 — Classify the tachycardia', kind: 'rhythm', opts: [
      ['Narrow regular tachycardia: QRS < 120 ms, R–R fixed', 1, 'Regular with a narrow QRS: the SVT family (AVNRT, AVRT, flutter, atrial tachycardia). QRS < 120 and regular R–R: a supraventricular origin.', 'HS84 TA2'],
      ['Wide regular tachycardia: QRS ≥ 120 ms, R–R fixed', 0, 'The QRS is narrow.', 'TA3'],
      ['Irregularly irregular: R–R varies without a pattern', 0, 'The R–R is regular.', 'HS84'],
      ['Sinus tachycardia: upright P before every QRS', 0, 'A regular 150 should make you hunt for flutter waves; look at II and V1.', 'HS84']] },
    { ask: 'Step 2 — Adenosine is given (new strip). What happens?', kind: 'finding', ecg: { c: [{ id: 'flutter', stage: '2:1' }], o: { adenosine: [3, 6.5] } }, opts: [
      ['QRS pauses for seconds, F waves continue at ~300', 1, 'Adenosine causes transient AV block: the QRS stop for a few seconds, but the sawtooth F waves continue at ~300/min. Adenosine blocks the AV node; an atrial rhythm keeps going and is unmasked.', 'HS86,90'],
      ['Abrupt termination: sinus rhythm returns at once', 0, 'That would mean an AV-node-dependent re-entry (AVNRT/AVRT).', 'HS90', 'avnrt'],
      ['No response: rate and rhythm stay exactly the same', 0, 'Adenosine always produces transient AV block.', 'HS86'],
      ['Induces VF: adenosine causes ventricular fibrillation', 0, 'Not what is shown.', 'X']] },
    { ask: 'Step 3 — Diagnosis?', kind: 'dx', opts: [
      ['Atrial flutter 2:1: sawtooth F ~300/min, QRS ~150/min', 1, 'Atrial rate ~300 with 2:1 conduction gives a ventricular rate of ~150. Sawtooth at 300 with 2:1 conduction → 150.', 'HS84,89 TA3,9', 'flutter'],
      ['AVNRT: P hidden in the QRS, abrupt onset and stop', 0, 'AVNRT would have stopped with adenosine.', 'HS90', 'avnrt'],
      ['Orthodromic AVRT: retrograde P in the ST, narrow QRS', 0, 'AVRT also uses the AV node and would terminate.', 'HS87,90', 'avrt_ortho'],
      ['Atrial fibrillation: no P waves, irregularly irregular', 0, 'AF has no organised waves and an irregular response.', 'HS84', 'af']] },
    { ask: 'Step 4 — Long-term considerations?', kind: 'mgmt', opts: [
      ['Stroke risk as in AF: anticoagulation, CTI ablation', 1, 'Stroke risk is as in AF (anticoagulation decision), and CTI ablation is the definitive therapy. Flutter is treated like AF, including left-atrial-appendage clot risk; classic flutter is cured by CTI ablation.', 'HS89'],
      ['No follow-up: flutter is benign, no stroke risk', 0, 'Same stroke risk as AF.', 'HS89'],
      ['Daily adenosine tablets: to prevent recurrence', 0, 'Adenosine has a 5–10 s half-life; it is diagnostic here.', 'HS86'],
      ['Pacemaker alone: to prevent the flutter recurring', 0, 'Not the treatment of flutter.', 'X']] }],
  hints: [['Regular at exactly 150: think of a hidden ratio.', 'II'], ['Look between the QRS in II and V1.', 'II|V1'], ['300 / 2 = 150.', 'II']],
  proof: ['Ventricular rate {HR} bpm', 'QRS {QRS} ms'],
  kw: ['flutter', 'sawtooth', '300', '2:1', 'adenosine', 'narrow'],
  mg: { do: ['Vagal manoeuvres → adenosine to unmask', 'Rate control / cardioversion as AF', 'Anticoagulation decision, CTI ablation'], no: ['Do not label a regular 150 sinus tach without looking for F waves'], src: 'HS86,89,90' },
  atlas: 'flutter', ext: ['Vignette details invented'] });

add({ id: 'T3-BRADY-ATROPINE-INFRANODAL', cat: 'brady', tier: 3, conds: ['mobitz2'],
  stem: { he: 'בן 74, סחרחורות, היסטוריה של אוטם קדמי. דופק 48.', en: 'A 74-year-old with dizziness and a history of anterior MI. HR 48.' },
  ecg: { c: [{ id: 'mobitz2', stage: 'wide' }] },
  steps: [
    { ask: 'Step 1 — Rhythm?', kind: 'rhythm', opts: [
      ['Mobitz II: constant PR, sudden dropped QRS', 1, 'The QRS is also wide. PR does not lengthen before the drop; the conducted QRS is wide (bundle disease).', 'BR3 HS46,78', 'mobitz2'],
      ['Mobitz I: PR lengthens, then a dropped QRS', 0, 'In Mobitz I the PR lengthens before the drop.', 'BR3,4', 'mobitz1'],
      ['Blocked PACs: premature P, not conducted', 0, 'Blocked PACs come early and look different; here every P is on time.', 'TA4', 'pac'],
      ['Sinus arrhythmia: P–P varies with breathing', 0, 'Every P would conduct.', 'HS47', 'normal']] },
    { ask: 'Step 2 — Level of the block?', kind: 'mech', opts: [
      ['Infra-nodal: His–Purkinje, wide QRS', 1, 'Mobitz II is infra-nodal; with a wide QRS the bundles are diseased.', 'BR3 HS78'],
      ['AV node: PR lengthens, narrow QRS', 0, 'That is Mobitz I.', 'BR3 HS77'],
      ['SA node: sinus pause, absent P wave', 0, 'P waves are regular; the SA node is fine.', 'BR5'],
      ['Atrial muscle: abnormal P morphology', 0, 'Not a cause of dropped QRS with on-time P.', 'X']] },
    { ask: 'Step 3 — A resident gives atropine (new strip). What happens and why?', kind: 'mech', ecg: { c: [{ id: 'mobitz2', stage: 'wide' }], o: { autonomic: 'atropine' } }, opts: [
      ['Worse: more impulses reach the refractory His–Purkinje', 1, 'Atropine speeds the sinus, so more impulses hit the refractory His–Purkinje system → higher-grade block (2:1, risk of CAVB/asystole). Atropine acts on the AV node; in infra-nodal block it can worsen conduction.', 'HS80'],
      ['Better: atropine improves AV nodal conduction to 1:1', 0, 'That is the AV-node (Mobitz I) response.', 'HS79,80'],
      ['No change: atropine acts only on the sinus node', 0, 'Atropine raises the sinus rate.', 'HS80'],
      ['Terminates: atropine abolishes the dropped beats', 0, 'Atropine does not terminate a block.', 'X']] },
    { ask: 'Step 4 — Treatment?', kind: 'mgmt', opts: [
      ['Pacing: temporary now, permanent pacemaker later', 1, 'Transcutaneous / temporary pacing now, then a permanent pacemaker even if asymptomatic. Mobitz II can deteriorate suddenly to CAVB → pacemaker even without symptoms.', 'BR5 HS78,79'],
      ['Observation only: the block is benign, no device', 0, 'That is Mobitz I.', 'BR5'],
      ['More atropine: repeat the dose to restore 1:1', 0, 'It worsens infra-nodal block.', 'HS80'],
      ['β-blocker: slows the sinus and lowers demand', 0, 'Would slow everything further.', 'BR7']] }],
  hints: [['Measure the PR before and after the dropped beat.', 'II'], ['How wide is the conducted QRS?', 'V1|V6'], ['Constant PR + drop + wide = below the AV node.', 'II']],
  proof: ['QRS {QRS} ms', 'PR {PR} ms (constant)', 'Atrial {ATRIAL} /min vs ventricular {HR} bpm'],
  kw: ['Mobitz II', 'constant', 'PR', 'dropped', 'wide', 'pacemaker'],
  mg: { do: ['Transcutaneous / temporary pacing', 'Permanent pacemaker'], no: ['Avoid relying on atropine in infra-nodal block'], src: 'HS78,79,80' },
  atlas: 'mobitz2', ext: ['Vignette details invented'] });

add({ id: 'T3-TACHY-WPW-AF', cat: 'tachy', tier: 3, conds: ['af_wpw'],
  stem: { he: 'בן 24, דפיקות לב פתאומיות, ל"ד 104/68. קצב מהיר מאוד, לא סדיר, QRS רחב ומשתנה.', en: 'A 24-year-old with sudden palpitations, BP 104/68. Very fast, irregular rhythm with wide, varying QRS.' },
  ecg: { c: ['af_wpw'] },
  steps: [
    { ask: 'Step 1 — Diagnosis?', kind: 'dx', opts: [
      ['Pre-excited AF: irregular wide QRS, very fast rate', 1, 'AF conducting down an accessory pathway (WPW). Irregular, very fast (> 200), wide and bizarre with varying width: suspect pre-excited AF.', 'HS87,88', 'af_wpw'],
      ['Monomorphic VT: regular wide QRS, identical beats', 0, 'VT is regular with a fixed morphology.', 'HS90', 'vt_mono'],
      ['AF with fixed BBB: irregular, wide QRS of one shape', 0, 'A BBB gives the SAME wide shape every beat and rates rarely > 200.', 'TA4', 'af_bbb'],
      ['Torsade de pointes: twisting polymorphic QRS, long QT', 0, 'TdP twists around the baseline and follows a long QT.', 'HS91', 'tdp']] },
    { ask: 'Step 2 — Which drugs are FORBIDDEN?', kind: 'mgmt', opts: [
      ['AV-node blockers: adenosine, β-blockers, verapamil, digoxin', 1, 'All AV-node blockers (adenosine, β-blockers, verapamil/diltiazem, digoxin) are forbidden. Blocking the AV node sends every impulse down the pathway → rate 300+ → VF.', 'HS88'],
      ['Procainamide: Na-channel blocker that slows the pathway', 0, 'Procainamide is the recommended drug (it slows the pathway too).', 'HS88'],
      ['Electrical cardioversion: synchronized shock if unstable', 0, 'Cardioversion is the treatment if unstable.', 'HS88'],
      ['Oxygen: given by mask only if the saturation is low', 0, 'Harmless.', 'X']] },
    { ask: 'Step 3 — He is stable. Acute treatment?', kind: 'mgmt', opts: [
      ['IV procainamide: Na-channel blocker acting on pathway', 1, 'Stable pre-excited AF → procainamide; unstable → electrical cardioversion.', 'HS88'],
      ['IV adenosine: transient AV-node block to stop the rate', 0, 'Forbidden here.', 'HS88'],
      ['IV verapamil: calcium-channel blocker slowing the AV node', 0, 'Forbidden here.', 'HS88'],
      ['Digoxin load: slows AV nodal conduction within hours', 0, 'Forbidden here.', 'HS88']] },
    { ask: 'Step 4 — Definitive therapy?', kind: 'mgmt', opts: [
      ['Catheter ablation: destroys the accessory pathway', 1, 'Ablation removes the pathway and the risk of sudden death.', 'HS87,88 TA8'],
      ['Lifelong digoxin: slows AV conduction permanently', 0, 'Digoxin is an AV-node blocker, forbidden in pre-excited AF; it can also shorten pathway refractoriness [external]: dangerous.', 'HS88'],
      ['Pacemaker: paces the atria to prevent fast rates', 0, 'Does not address the pathway.', 'X'],
      ['No treatment: WPW is benign and needs no follow-up', 0, 'Pre-excited AF can degenerate to VF.', 'HS47,87']] }],
  hints: [['Is it regular?', 'II'], ['Compare the QRS shapes beat to beat.', 'V1|V2'], ['Fast + irregular + wide + varying = pathway.', 'II']],
  proof: ['Rate {HR} bpm', 'R–R variability CV {RRCV}', 'QRS {QRS} ms'],
  kw: ['irregular', 'wide', 'fast', 'WPW', 'pre-excited', 'procainamide'],
  mg: { do: ['Procainamide if stable', 'Synchronized cardioversion if unstable', 'Ablation'], no: ['Never AV-node blockers (adenosine, β-blockers, CCB, digoxin)'], src: 'HS88' },
  atlas: 'af_wpw', ext: ['Vignette details invented'] });

add({ id: 'T3-ISCH-CBL1', cat: 'ischemia', tier: 3, conds: ['stemi_inf_rv', 'cavb'], lecture: 'HS p.208–210 case 1',
  stem: { he: 'בת 67, כאב חזה רטרוסטרנלי 9/10 בלילה, מקרין לזרוע שמאל וללסת, הזעה ובחילה. סוכרת, יל"ד, היפרליפידמיה, מעשנת. ל"ד 85/55, דופק כ-100, חיוורת, ורידי צוואר גודשים.', en: 'A 67-year-old woman, 9/10 retrosternal pain at night radiating to the left arm and jaw, sweating, nausea. DM, HTN, dyslipidaemia, smoker. BP 85/55, HR ~100, pale, raised JVP.' },
  ecg: { c: ['stemi_inf_rv', { id: 'cavb', stage: 'junctional' }] },
  steps: [
    { ask: 'Step 1 — Rhythm?', kind: 'rhythm', opts: [
      ['Complete AV block: narrow junctional escape', 1, 'P waves regular, some hidden in the QRS, no P–QRS relationship; narrow escape = junctional.', 'HS208', 'cavb'],
      ['Sinus bradycardia: P before each QRS, rate < 60', 0, 'P waves are not linked to the QRS.', 'BR5', 'sinus_brady'],
      ['Mobitz I: PR lengthens until a dropped QRS', 0, 'There is no progressive PR with a pattern: PR is random.', 'BR3', 'mobitz1'],
      ['Ventricular escape rhythm: wide QRS, 20–40/min', 0, 'The escape QRS is narrow, so it is junctional.', 'HS41']] },
    { ask: 'Step 2 — ST changes?', kind: 'dx', opts: [
      ['Inferior STEMI: STE II, III, aVF, STD in I and aVL', 1, 'Exactly the case ECG: inferior STE, high-lateral mirror.', 'HS208 AB16', 'stemi_inf_rv'],
      ['Anterior STEMI: STE V1–V4, STD in II, III, aVF', 0, 'Anterior leads are not elevated.', 'AB16', 'stemi_antsep'],
      ['Pericarditis: diffuse concave STE, PR depression', 0, 'Reciprocal STD in I/aVL argues for STEMI.', 'AB15,20', 'pericarditis'],
      ['Diffuse ischaemia: STE in aVR with diffuse STD', 0, 'The STE is territorial (inferior), not aVR with diffuse STD.', 'AB18', 'lmca']] },
    { ask: 'Step 3 — Why is she hypotensive?', kind: 'mech', opts: [
      ['RV infarction: preload-dependent, plus bradycardia', 1, 'The bradycardia comes from the AV block. The lecture gives both: RV infarct with hypotension, JVD, clear lungs; and conduction block → bradycardia.', 'HS210'],
      ['Septic shock: vasodilation, warm peripheries, fever', 0, 'No infection story; ECG explains it.', 'X'],
      ['LV failure: pulmonary oedema, cold and breathless', 0, 'JVD with hypotension and an inferior/RV infarct points to the RV.', 'HS210'],
      ['Vasovagal syncope: transient vagal bradycardia', 0, 'The ECG shows STEMI and CAVB.', 'X']] },
    { ask: 'Step 4 — Management?', kind: 'mgmt', opts: [
      ['Fluids, temporary pacing, primary PCI, no nitrates', 1, 'Temporary pacing (atropine may be tried), aspirin + P2Y12 + heparin + statin, then primary PCI. Exactly the CBL answer: raise preload, treat the block, reperfuse; nitrates are forbidden.', 'HS210'],
      ['Nitroglycerin infusion: relieve pain by vasodilating', 0, 'Nitrates lower preload and worsen RV shock.', 'HS210'],
      ['Diuretics: reduce preload and clear the lungs', 0, 'Lower preload: harmful.', 'HS210'],
      ['Permanent pacemaker first: PCI waits until next week', 0, 'Reperfusion is urgent; the block often resolves after RCA reperfusion.', 'HS132,210']] }],
  hints: [['March out the P waves on the rhythm strip.', 'II'], ['Which leads are elevated, which are depressed?', 'II|III|aVF|I|aVL'], ['RCA supplies the inferior wall, the RV and (usually) the AV node.', 'V4R']],
  proof: ['Ventricular rate {HR} bpm vs atrial {ATRIAL}/min', 'ST III {ST.III} mm, aVL {ST.aVL} mm', 'QRS {QRS} ms'],
  kw: ['complete', 'dissociation', 'junctional', 'inferior', 'reciprocal', 'RV', 'nitrates'],
  mg: { do: ['Fluids', 'Temporary pacing', 'DAPT, heparin, statin', 'Primary PCI'], no: ['Never nitrates (or PDE5 inhibitors) in inferior/RV MI'], src: 'HS208,210' },
  atlas: 'stemi_inf_rv', ext: [] });

add({ id: 'T3-ISCH-CBL2', cat: 'ischemia', tier: 3, conds: ['nstemi', 'lmca'], lecture: 'HS p.211–212 case 2',
  stem: { he: 'בת 77, כאב חזה 7/10 לסירוגין בהליכה, מקרין לזרוע ימין. סוכרת, יל"ד, דיסליפידמיה.', en: 'A 77-year-old woman, on-and-off 7/10 chest pain while walking, radiating to the right arm. DM, HTN, dyslipidaemia.' },
  ecg: { c: ['nstemi'] },
  steps: [
    { ask: 'Step 1 — First ECG?', kind: 'dx', opts: [
      ['NSTE-ACS: ischaemic ST/T changes, no STEMI criteria', 1, 'Like the lecture ECG 1: abnormal ST/T in the lateral leads, but no STE criteria.', 'HS211 AB12', 'nstemi'],
      ['LVH with strain: high voltage, asymmetric lateral TWI', 0, 'The look-alike. Strain also gives lateral ST depression with asymmetric T inversion, but it needs LVH voltage and is fixed; here there is no voltage and the change came with the pain.', 'AB28', 'lvh'],
      ['Normal ECG: no ST or T abnormality, normal voltage', 0, 'The lateral ST/T changes are abnormal.', 'AB12'],
      ['Pericarditis: diffuse concave STE, PR depression', 0, 'No diffuse STE or PR depression.', 'AB20', 'pericarditis']] },
    { ask: 'Step 2 — Right-arm radiation means…', kind: 'mech', opts: [
      ['It is more specific for AMI than left-arm radiation', 1, 'The lecture stresses: right-arm radiation is more specific for AMI.', 'HS129'],
      ['Rules out cardiac pain: it is always non-cardiac', 0, 'The opposite.', 'HS129'],
      ['Suggests pericarditis: pleuritic, positional pain', 0, 'Pericarditis is pleuritic and positional.', 'HS165'],
      ['Suggests aortic stenosis: exertional, with a murmur', 0, 'No.', 'HS129']] },
    { ask: 'Step 3 — Pain returns; second ECG (new strip). Findings?', kind: 'dx', ecg: { c: [{ id: 'lmca', variant: 'rbbb_lahb' }] }, opts: [
      ['New RBBB + LAHB, STE in aVR with diffuse STD', 1, 'This is global ischaemia: left main or 3-vessel disease. Exactly the case: new conduction block during ischaemia is a red flag; aVR STE + diffuse STD = global ischaemia.', 'HS211,212 AB18', 'lmca'],
      ['Old RBBB, unchanged, no ischaemic ST change', 0, 'It is new compared with ECG 1.', 'HS212', 'rbbb'],
      ['Anterior STEMI: STE V1–V4 with reciprocal STD', 0, 'Elevation is in aVR, with diffuse depression elsewhere.', 'AB18', 'stemi_antsep'],
      ['NSTE-ACS: diffuse STD only, no new block', 0, 'The look-alike (ECG 1 again). Diffuse STD alone is NSTE-ACS; STE in aVR with diffuse STD plus a NEW RBBB + LAHB points to left main / 3-vessel disease.', 'HS211,212 AB18', 'nstemi']] },
    { ask: 'Step 4 — Management?', kind: 'mgmt', opts: [
      ['Aspirin, heparin, urgent angiography, heart team', 1, 'Aspirin, heparin, statin and nitrates for pain; 3-vessel disease goes to the heart team (CABG vs multivessel PCI). The case outcome: urgent cath because of ongoing pain/instability; 3-vessel → heart team.', 'HS212'],
      ['Discharge now: outpatient stress test later', 0, 'Ongoing pain + new block + aVR STE = high risk.', 'HS212'],
      ['Fibrinolysis: thrombolytic for a presumed STEMI', 0, 'Not a STEMI; urgent invasive strategy.', 'HS131,212'],
      ['NSAIDs + colchicine: treat as pericarditis', 0, 'Pericarditis treatment.', 'HS165']] }],
  hints: [['Look at the lateral T waves in ECG 1.', 'I|aVL|V5|V6'], ['In ECG 2 look at aVR and V1.', 'aVR|V1'], ['New block + aVR up + everything else down.', 'aVR']],
  proof: ['ST aVR {ST.aVR} mm', 'QRS {QRS} ms', 'Axis {AXIS}°'],
  kw: ['NSTEMI', 'aVR', 'diffuse', 'RBBB', 'LAHB', 'left main', '3-vessel'],
  mg: { do: ['Aspirin, heparin, statin', 'Nitrates for pain', 'Urgent angiography', 'Heart team'], no: ['Do not dismiss a new RBBB in a patient with chest pain'], src: 'HS211,212' },
  atlas: 'lmca-rbbb_lahb', ext: [] });

add({ id: 'T3-ISCH-POSTERIOR', cat: 'ischemia', tier: 3, conds: ['stemi_post'],
  stem: { he: 'בן 59, כאב חזה לוחץ שעה. שקיעות ST ב-V1–V3.', en: 'A 59-year-old with an hour of pressing chest pain. ST depression in V1–V3.' },
  ecg: { c: ['stemi_post'] },
  steps: [
    { ask: 'Step 1 — What do V1–V3 show?', kind: 'finding', opts: [
      ['Horizontal STD with tall R (R/S > 1), upright T', 1, 'This is the posterior mirror image. The "deceptive" posterior MI: depression with tall R and positive T in V1–V3.', 'AB18 HS60,62', 'stemi_post'],
      ['Upsloping STD with a normal R and T, non-specific', 0, 'The STD is horizontal and the R is tall.', 'AB12'],
      ['RVH strain: tall R in V1 with RAD, TWI in V1–V2', 0, 'RVH strain has TWI in V1–V2 and RAD.', 'AB29', 'rvh'],
      ['RBBB: QRS ≥ 120, rSR′ in V1, wide S in I and V6', 0, 'The QRS is narrow.', 'AB3', 'rbbb']] },
    { ask: 'Step 2 — Next step?', kind: 'mgmt', opts: [
      ['Posterior leads: record V7–V9 for STE', 1, 'Depression alone is not localising; posterior leads confirm.', 'AB13,18 HS59'],
      ['Troponin in 3 h: wait for the result first', 0, 'Could be an occlusion MI: decide now.', 'AB18'],
      ['Echo first: look for wall-motion abnormality', 0, 'The ECG step is quicker and decisive.', 'AB18'],
      ['Right-sided leads only: V3R–V6R for the RV', 0, 'V4R looks at the RV, not the posterior wall.', 'AB13']] },
    { ask: 'Step 3 — V7–V9 show 1 mm STE. Diagnosis + artery?', kind: 'dx', opts: [
      ['Posterior STEMI: STE in V7–V9, usually LCx', 1, 'Direct STE in V7–V9 = acute posterior occlusion (usually LCx).', 'AB13,18 HS59', 'stemi_post'],
      ['NSTEMI: subendocardial ischaemia, LAD territory', 0, 'STE in V7–V9 makes it a STEMI.', 'AB18', 'nstemi'],
      ['Old posterior MI: tall R in V1 without STE', 0, 'Acute pain and STE = acute.', 'AB14'],
      ['Pericarditis: diffuse concave STE, PR depression', 0, 'Territorial with mirror image.', 'AB20', 'pericarditis']] },
    { ask: 'Step 4 — Treatment?', kind: 'mgmt', opts: [
      ['Treat as STEMI: primary PCI to open the LCx', 1, 'Elevation in V7–V9 = acute occlusion → urgent reperfusion.', 'AB18 HS132'],
      ['Conservative NSTEMI pathway: medical therapy', 0, 'It is a STEMI equivalent.', 'AB18'],
      ['Stress test tomorrow: assess before deciding', 0, 'Unsafe.', 'X'],
      ['Thrombolysis: contraindicated in all posterior MI', 0, 'Reperfusion is indicated; PCI is preferred, and fibrinolysis is an accepted reperfusion if PCI is unavailable.', 'HS132']] }],
  hints: [['Look at V1–V2: R or S dominant?', 'V1|V2'], ['Flip V1–V3 upside down.', 'V1|V2|V3'], ['Check the extra-leads panel.', 'V7|V8|V9']],
  proof: ['ST V2 {ST.V2} mm', 'R V2 {R.V2} mm', 'ST V8 {ST.V8} mm'],
  kw: ['posterior', 'V1', 'tall R', 'mirror', 'V7', 'V9', 'LCx'],
  mg: { do: ['V7–V9', 'Primary PCI'], no: ['Do not label V1–V3 STD as NSTEMI without posterior leads'], src: 'AB18 HS59,62' },
  atlas: 'stemi_post', ext: ['Vignette details invented'] });

add({ id: 'T3-ISCH-PERICARDITIS', cat: 'ischemia', tier: 3, conds: ['pericarditis'],
  stem: { he: 'בן 26, שבוע אחרי הצטננות, כאב חזה חד שמחמיר בשכיבה ובנשימה ומשתפר בהתכופפות. חום 38.1.', en: 'A 26-year-old, a week after a cold, sharp chest pain worse lying down and on breathing, better leaning forward. Temperature 38.1 °C.' },
  ecg: { c: ['pericarditis'] },
  steps: [
    { ask: 'Step 1 — ST pattern?', kind: 'finding', opts: [
      ['Diffuse concave STE, no reciprocal STD except aVR', 1, 'Not territorial, no mirror image (aVR excepted).', 'AB20 HS64', 'pericarditis'],
      ['Territorial convex STE with reciprocal STD change', 0, 'That is STEMI; here it is diffuse.', 'AB15,16', 'stemi_antlat'],
      ['Coved STE ≥ 2 mm with TWI confined to V1–V2', 0, 'Brugada.', 'HS173', 'brugada'],
      ['Isolated STD: horizontal or downsloping, no STE', 0, 'There is STE.', 'AB12', 'nstemi']] },
    { ask: 'Step 2 — The key supporting sign?', kind: 'finding', opts: [
      ['PR depression (vs TP), PR elevation in aVR', 1, 'PR depression is the key; aVR shows PR elevation.', 'AB20'],
      ['Tall R in V1: dominant R wave with R/S > 1', 0, 'Posterior MI/RVH sign.', 'AB18,29'],
      ['U waves: small positive wave after the T wave', 0, 'HypoK.', 'AB23'],
      ['Delta waves: slurred QRS upstroke with short PR', 0, 'WPW.', 'HS47']] },
    { ask: 'Step 3 — Diagnosis?', kind: 'dx', opts: [
      ['Acute pericarditis: diffuse STE with PR depression', 1, 'Diffuse concave STE + PR depression + pleuritic positional pain + fever.', 'AB20 HS165', 'pericarditis'],
      ['Benign early repolarisation: stable, J-point notch', 0, 'BER has no PR depression, slower rate, taller T and no symptoms.', 'AB19,20', 'ber'],
      ['Anterolateral STEMI: territorial STE, reciprocal STD', 0, 'No reciprocal changes, pleuritic pain.', 'AB16', 'stemi_antlat'],
      ['Hyperacute T phase: tall broad T, STE to follow', 0, 'The T are not giant and there is diffuse STE.', 'AB14', 'hyperacute']] },
    { ask: 'Step 4 — Treatment?', kind: 'mgmt', opts: [
      ['NSAIDs + colchicine, echo for effusion, no steroids', 1, 'Lecture summary treatment.', 'HS165'],
      ['Primary PCI: activate the cath lab for an occlusion', 0, 'Not a coronary occlusion.', 'HS165'],
      ['Thrombolysis: fibrinolytic for a presumed STEMI', 0, 'Dangerous in pericarditis (haemopericardium).', 'X'],
      ['High-dose steroids as first-line anti-inflammatory', 0, 'Avoid steroids (recurrence).', 'HS165']] }],
  hints: [['Count the territories with STE.', 'II|aVF|V5|V6'], ['Look at the PR segment against the TP.', 'II'], ['And aVR?', 'aVR']],
  proof: ['ST II {ST.II} mm, V5 {ST.V5} mm', 'ST aVR {ST.aVR} mm', 'Rate {HR} bpm'],
  kw: ['diffuse', 'concave', 'PR depression', 'aVR', 'pericarditis', 'colchicine'],
  mg: { do: ['NSAIDs + colchicine', 'Echo'], no: ['No fibrinolysis for diffuse non-territorial STE', 'Avoid steroids'], src: 'HS165 AB20' },
  atlas: 'pericarditis', ext: [] });

add({ id: 'T3-TACHY-VT', cat: 'tachy', tier: 3, conds: ['vt_mono'],
  stem: { he: 'בן 66, אוטם קדמי לפני 3 שנים. דפיקות לב, ל"ד 82/50, מבולבל. קצב רחב וסדיר 170.', en: 'A 66-year-old with an anterior MI 3 years ago. Palpitations, BP 82/50, confused. Wide regular rhythm at 170.' },
  ecg: { c: ['vt_mono'] },
  steps: [
    { ask: 'Step 1 — Working diagnosis?', kind: 'dx', opts: [
      ['VT until proven otherwise: wide regular tachycardia', 1, 'A regular wide-complex tachycardia is VT until proven otherwise. Wide regular tachycardia, structural heart disease: VT.', 'TA3 HS90', 'vt_mono'],
      ['SVT with aberrancy: wide QRS from a bundle block', 0, 'Needs proof (identical BBB on the sinus ECG); never assume it.', 'TA3', 'svt_aberr'],
      ['Sinus tachycardia with LBBB: P before every QRS', 0, 'No P before each QRS; scar history.', 'HS90', 'lbbb'],
      ['Antidromic AVRT: wide QRS via an accessory pathway', 0, 'Requires known pre-excitation; with an old MI VT is far more likely.', 'HS87', 'avrt_anti']] },
    { ask: 'Step 2 — He is unstable. Treatment?', kind: 'mgmt', opts: [
      ['Synchronized cardioversion: shock timed to the R wave', 1, 'He is unstable, so synchronized electrical cardioversion is the treatment. Unstable tachycardia with a pulse → synchronized cardioversion.', 'TA3 HS86'],
      ['Adenosine: a diagnostic trial to see what it is', 0, 'Not in an unstable wide-complex tachycardia [external].', 'X'],
      ['Verapamil: IV calcium-channel blocker to slow the rate', 0, 'Can cause collapse in VT [external].', 'X'],
      ['Observation only: wait, since he still has a pulse', 0, 'Unstable.', 'TA3']] },
    { ask: 'Step 3 — If he becomes pulseless?', kind: 'mgmt', opts: [
      ['Defibrillation: unsynchronized shock, then CPR', 1, 'Pulseless VT = cardiac arrest.', 'TA3 HS91'],
      ['Synchronized cardioversion: shock timed to the QRS', 0, 'Synchronization delays shock in arrest.', 'X'],
      ['Amiodarone tablets: oral antiarrhythmic, slow onset', 0, 'Too slow.', 'X'],
      ['Atropine: IV anticholinergic for bradycardia', 0, 'Not for VT.', 'X']] }],
  hints: [['Width of the QRS?', 'V1|V6'], ['Is there a P before each QRS?', 'II'], ['Old MI scar = re-entry substrate.', 'V1']],
  proof: ['QRS {QRS} ms', 'Rate {HR} bpm', 'Axis {AXIS}°'],
  kw: ['wide', 'regular', 'VT', 'cardioversion'],
  mg: { do: ['Synchronized cardioversion if unstable', 'Defibrillate if pulseless'], no: ['Never assume SVT with aberrancy', 'No verapamil'], src: 'TA3 HS90' },
  atlas: 'vt_mono', ext: ['Some ACLS details are external'] });

add({ id: 'T3-LYTES-HYPOK', cat: 'electrolytes', tier: 3, conds: ['hypok', 'tdp'],
  stem: { he: 'בת 80, מטופלת בפורוסמיד, תזונה דלה ("תה וטוסט"), חולשה ופלפיטציות.', en: 'An 80-year-old on furosemide, poor "tea and toast" diet, weakness and palpitations.' },
  ecg: { c: [{ id: 'hypok', stage: 'severe' }] },
  steps: [
    { ask: 'Step 1 — Findings?', kind: 'finding', opts: [
      ['Flat broad T, prominent U waves, diffuse STD', 1, 'The QT(U) is also long. Classic hypoK.', 'AB23 HS49', 'hypok'],
      ['Peaked T, flat or absent P waves, wide QRS', 0, 'HyperK.', 'AB25', 'hyperk'],
      ['Territorial STD in two contiguous leads (NSTEMI)', 0, 'The STD is diffuse with U waves.', 'AB23', 'nstemi'],
      ['Wellens T waves: biphasic or deep TWI V2–V3', 0, 'Wellens is V2–V3 deep symmetric TWI.', 'HS64', 'wellens']] },
    { ask: 'Step 2 — Most likely cause in her?', kind: 'mech', opts: [
      ['Diuretic + poor intake: urinary and dietary loss', 1, 'Diuretics and the "tea & toast" diet are lecture causes.', 'AB23'],
      ['Renal failure: reduced K⁺ excretion in the urine', 0, 'Causes hyperK.', 'AB24'],
      ['Haemolysis: K⁺ released from broken red cells', 0, 'Causes high K in the sample.', 'X'],
      ['ACE inhibitor: reduced aldosterone, K⁺ retained', 0, 'Raises K.', 'X']] },
    { ask: 'Step 3 — Which arrhythmia are you afraid of?', kind: 'mech', opts: [
      ['Torsade de pointes: long QU, EADs, VT/VF risk', 1, 'The long QU and EADs also raise the risk of other ventricular arrhythmias. Non-uniform repolarisation and EADs → TdP, VT, VF.', 'AB23,24 HS91', 'tdp'],
      ['Complete heart block: AV dissociation, slow escape', 0, 'HyperK conduction problem.', 'AB25'],
      ['Sinus arrest: SA node fails for several seconds', 0, 'Not the typical hypoK risk.', 'AB24'],
      ['Atrial flutter: sawtooth F waves at ~300/min', 0, 'Not the classic risk.', 'AB24']] },
    { ask: 'Step 4 — Treatment?', kind: 'mgmt', opts: [
      ['Replace K⁺ slowly and Mg; review the diuretic', 1, 'Slow replacement per protocol; Mg too.', 'AB26 HS65'],
      ['Rapid IV KCl bolus: correct K⁺ within minutes', 0, 'Rapid K is "execution-like": fatal arrhythmias.', 'AB26'],
      ['Calcium gluconate: stabilises the membrane', 0, 'For hyperK.', 'AB26'],
      ['Insulin + glucose: shifts K⁺ into the cells', 0, 'Lowers K further.', 'AB26']] }],
  hints: [['What follows the T wave?', 'V2|V3'], ['Is the STD territorial?', 'V4|V5|V6'], ['Prominent U (may exceed T).', 'V3']],
  proof: ['ST V5 {ST.V5} mm', 'T V3 {T.V3} mm', 'QT {QT} ms'],
  kw: ['U wave', 'flat T', 'ST depression', 'QT', 'hypokalaemia', 'slowly'],
  mg: { do: ['Slow K + Mg replacement', 'Monitor for TdP'], no: ['Never a rapid K bolus'], src: 'AB26' },
  atlas: 'hypok-severe', ext: [] });

add({ id: 'T3-CHAMB-LVH', cat: 'chambers', tier: 3, conds: ['lvh'],
  stem: { he: 'בן 70, יל"ד 20 שנה לא מאוזן, אסימפטומטי. בדיקה שגרתית.', en: 'A 70-year-old with 20 years of poorly controlled hypertension, asymptomatic. Routine visit.' },
  ecg: { c: [{ id: 'lvh', stage: 'strain' }] },
  steps: [
    { ask: 'Step 1 — Voltage?', kind: 'finding', opts: [
      ['Sokolow–Lyon: S in V1 + R in V5/V6 > 35 mm', 1, 'The exam criterion for LVH.', 'AB28 HS72', 'lvh'],
      ['Low voltage: QRS < 5 mm in all limb leads', 0, 'The opposite. (The 5 mm cut-off is [external]; HS p.42 lists the causes of low voltage.)', 'HS42'],
      ['RVH: dominant R in V1 with R/S > 1, RAD', 0, 'V1 is deep S, not tall R.', 'AB29', 'rvh'],
      ['Normal voltage: S V1 + R V5/V6 < 35 mm', 0, 'Measure: it is > 35 mm.', 'AB28']] },
    { ask: 'Step 2 — Lateral ST/T?', kind: 'dx', opts: [
      ['Strain: downsloping STD + asymmetric TWI in V5–V6', 1, 'In I, aVL and V5–V6 this is chronic subendocardial ischaemia of a thick wall. Discordant to the tall R: strain.', 'AB28 HS72', 'lvh'],
      ['Acute NSTEMI: new STD/TWI with a troponin rise', 0, 'Asymptomatic with voltage: strain until proven otherwise.', 'AB28', 'nstemi'],
      ['Hypokalaemia: diffuse STD, flat T, prominent U', 0, 'No U waves.', 'AB23', 'hypok'],
      ['Wellens: biphasic T or deep TWI in V2–V3, LAD', 0, 'Wellens is V2–V3 after chest pain.', 'HS64', 'wellens']] },
    { ask: 'Step 3 — Next step?', kind: 'mgmt', opts: [
      ['Echo: wall thickness, AS, tighter BP control', 1, 'Confirm and treat the cause.', 'AB28 HS71'],
      ['Cath lab now: primary PCI for an acute occlusion', 0, 'No acute coronary syndrome.', 'AB28'],
      ['Thrombolysis: fibrinolytic for an acute STEMI', 0, 'No.', 'X'],
      ['Ignore it: such voltage is normal in the elderly', 0, 'LVH is a CV-risk marker [external].', 'X']] }],
  hints: [['Add S in V1 to R in V5.', 'V1|V5'], ['Look at the lateral ST.', 'V5|V6|I|aVL'], ['7 big boxes.', 'V5']],
  proof: ['Sokolow–Lyon {SOKOLOW} mm', 'ST V5 {ST.V5} mm', 'T V6 {T.V6} mm'],
  kw: ['Sokolow', '35', 'strain', 'LVH', 'V5', 'V6'],
  mg: { do: ['Echo', 'BP control'], no: ['Do not call strain an NSTEMI without symptoms/troponin'], src: 'AB28 HS72' },
  atlas: 'lvh', ext: ['Vignette details invented'] });

add({ id: 'T3-COND-TRIFASC', cat: 'conduction', tier: 3, conds: ['trifasc'],
  stem: { he: 'בן 81, שתי התעלפויות ללא התראה. דופק 72.', en: 'An 81-year-old with two syncopal episodes without warning. HR 72.' },
  ecg: { c: ['trifasc'] },
  steps: [
    { ask: 'Step 1 — QRS morphology?', kind: 'conduction', opts: [
      ['RBBB: QRS ≥ 120, rSR′ in V1, wide S in I/V6', 1, 'Classic RBBB pattern.', 'AB3 HS67', 'rbbb'],
      ['LBBB: QRS ≥ 120, QS in V1, no septal q in V6', 0, 'V1 has an R′, not QS.', 'AB5', 'lbbb'],
      ['WPW: short PR, delta wave, slightly wide QRS', 0, 'No delta wave and the PR is long.', 'HS47', 'wpw'],
      ['Normal conduction: QRS < 120 ms, narrow S in V6', 0, 'QRS is wide.', 'AB2']] },
    { ask: 'Step 2 — Axis?', kind: 'conduction', opts: [
      ['Left axis deviation (≤ −45°): LAHB', 1, 'I positive, aVF and II negative → LAD → left anterior hemiblock.', 'AB7,8 HS69', 'lahb'],
      ['Right axis deviation (> +90°): LPHB', 0, 'The axis is to the left.', 'AB8', 'lphb'],
      ['Normal axis (−30° to +90°): no hemiblock', 0, 'II is negative.', 'HS40'],
      ['Extreme axis (−90° to 180°): northwest axis', 0, 'Lead I is positive.', 'HS40']] },
    { ask: 'Step 3 — PR and overall label?', kind: 'dx', opts: [
      ['PR > 200 ms: RBBB + LAHB + 1st-degree AVB', 1, 'RBBB + LAHB + 1st-degree AVB is called "trifascicular" block: in the lecture it is a combination of RBBB + LAHB + long PR, not proven disease of all three fascicles (the long PR may be nodal or fascicular [external]). High risk of complete block.', 'AB9 HS70', 'trifasc'],
      ['Normal PR 120–200 ms: bifascicular block only', 0, 'The PR is also long.', 'AB9', 'bifasc'],
      ['Mobitz II: constant PR with a sudden dropped QRS', 0, 'Every P conducts.', 'BR3', 'mobitz2'],
      ['Isolated RBBB: no axis deviation, PR normal', 0, 'There is also LAD and a long PR.', 'AB3', 'rbbb']] },
    { ask: 'Step 4 — With syncope, management?', kind: 'mgmt', opts: [
      ['Monitor for intermittent CAVB, permanent pacing', 1, 'Evaluate for intermittent complete AV block with monitoring, and permanent pacing. Syncope + multifascicular disease → likely paroxysmal CAVB → pacemaker.', 'AB9 HS70,79'],
      ['Reassure: this is a benign finding, no work-up', 0, 'Syncope with trifascicular disease is high-risk.', 'HS79'],
      ['β-blocker: lowers the rate to reduce syncope', 0, 'Worsens conduction.', 'BR7'],
      ['Ablation: cuts the re-entrant circuit causing syncope', 0, 'No.', 'X']] }],
  hints: [['V1 first.', 'V1'], ['Then I and aVF.', 'I|aVF|II'], ['Then the PR.', 'II']],
  proof: ['QRS {QRS} ms', 'Axis {AXIS}°', 'PR {PR} ms'],
  kw: ['RBBB', 'LAHB', 'LAD', 'PR', 'trifascicular', 'pacemaker'],
  mg: { do: ['Monitoring', 'Pacemaker: usually required in multifascicular disease; syncope is the trigger [external]'], no: ['No AV-nodal blockers [external]'], src: 'AB9 HS70' },
  atlas: 'trifasc', ext: ['"Trifascicular" wording and pacing indication partly external'] });

// ---------------------------------------------------------------- Tier 2: single-step vignettes ----------------------------------------------------------------
const t2 = (id, cat, conds, ecg, stem, ask, kind, opts, extra) => add(Object.assign({ id, cat, tier: 2, conds, ecg, stem, steps: [{ ask, kind, opts }] }, extra || {}));

t2('T2-BRADY-RUNNER', 'brady', ['mobitz1'], { c: ['mobitz1'] }, { he: 'בת 22, אצנית מרתון. הולטר בגלל פלפיטציות; ב-3 לפנות בוקר נקלט המקטע הבא. הופנתה בשאלה לקוצב.', en: '22-year-old marathon runner, Holter for palpitations. This was recorded at 3 a.m. She is referred to ask about a pacemaker.' },
  'Diagnosis and answer to the referral?', 'mgmt', [
    ['Mobitz I (Wenckebach): vagal, benign → no pacemaker', 1, 'Asymptomatic and physiologic (vagal): no pacemaker is needed. Progressive PR until a dropped P; common in athletes and at night; pace only if symptomatic.', 'BR3,5,7', 'mobitz1'],
    ['Mobitz II: constant PR, sudden dropped QRS → pacemaker', 0, 'PR lengthens before the drop: Mobitz I, not II.', 'BR3,4', 'mobitz2'],
    ['Complete AV block: AV dissociation → pacemaker', 0, 'P and QRS are related, with a pattern.', 'BR4', 'cavb'],
    ['Sinus arrest: pause with no P wave → pacemaker', 0, 'P waves continue on time.', 'BR5', 'sss']], { lecture: 'BR p.7 case 2', hints: [['Measure each PR in the group.', 'II']], kw: ['Wenckebach', 'PR', 'progressive', 'no pacemaker'], atlas: 'mobitz1' });

t2('T2-TACHY-AVNRT-ADENOSINE', 'tachy', ['avnrt'], { c: ['avnrt'], o: { adenosine: [3, 6] } }, { he: 'בת 30, דפיקות לב פתאומיות, קצב צר וסדיר 190. ניתן אדנוזין (רצועה).', en: '30-year-old woman, sudden palpitations, narrow regular 190. Adenosine is given (strip).' },
  'The tachycardia stops. What was it?', 'dx', [
    ['AVNRT: re-entry within the AV node, stops abruptly', 1, 'The tachycardia stops abruptly with adenosine because the AV node is part of the circuit. Tachycardias that need the AV node stop when it is blocked; P hidden in the QRS before.', 'HS85,86,90', 'avnrt'],
    ['Atrial flutter: sawtooth F waves persist during block', 0, 'Flutter waves would continue during the AV block.', 'HS90', 'flutter'],
    ['Atrial tachycardia: focal atrial site, P waves continue', 0, 'An atrial focus keeps firing; adenosine only unmasks it.', 'HS90', 'atrial_tach'],
    ['Sinus tachycardia: slows briefly, then speeds up again', 0, 'Sinus tach slows transiently and returns; it does not "terminate".', 'HS82', 'sinus_tach']], { hints: [['Look at the strip after the drug.', 'II']], kw: ['AVNRT', 'adenosine', 'terminates', 'narrow'], atlas: 'avnrt' });

t2('T2-TACHY-SINUS-TACH', 'tachy', ['sinus_tach'], { c: ['sinus_tach'] }, { he: 'בן 45, יום 3 אחרי ניתוח בטני, דופק 118, ריווי 91%.', en: '45-year-old on day 3 after abdominal surgery, HR 118, SpO₂ 91%.' },
  'Best next step?', 'mgmt', [
    ['Look for the cause: PE, bleeding, fever, pain; treat it', 1, 'Look for the cause (PE, bleeding/anaemia, fever, hypovolaemia, pain) and treat it. Sinus tachycardia is a response; the lecturer flagged its causes as an exam question.', 'TA2 HS82', 'sinus_tach'],
    ['β-blocker: slow the rate directly, whatever the cause', 0, 'Slowing a compensatory tachycardia can be harmful.', 'HS82'],
    ['Adenosine: IV bolus to terminate the tachycardia', 0, 'Not an AV-node re-entry.', 'HS90', 'avnrt'],
    ['Cardioversion: synchronized shock to reset the rhythm', 0, 'Sinus rhythm cannot be cardioverted.', 'X']], { kw: ['sinus', 'cause', 'PE', 'anaemia'], atlas: 'sinus_tach' });

t2('T2-TACHY-WPW-SINUS', 'tachy', ['wpw'], { c: ['wpw'] }, { he: 'בן 19, בדיקה לפני גיוס. ללא תלונות.', en: '19-year-old, pre-enlistment check, no complaints.' },
  'Finding and the main danger?', 'dx', [
    ['WPW pattern: short PR + delta wave, risk of AF → VF', 1, 'Short PR and a delta wave; the danger is AF conducting down the pathway → VF. Pre-excitation: AV-node delay bypassed; pre-excited AF is the most dangerous rhythm.', 'HS47,87', 'wpw'],
    ['1st-degree AV block: PR > 200 ms, no delta wave, narrow QRS', 0, 'PR is short, not long.', 'BR3', 'avb1'],
    ['LBBB: QRS ≥ 120 ms, QS in V1, broad R in V6', 0, 'The slurred upstroke is a delta wave with a short PR.', 'AB5', 'lbbb'],
    ['Normal ECG: PR 120–200 ms, narrow QRS, no delta', 0, 'Short PR + slurred QRS start is abnormal.', 'HS42']], { kw: ['short PR', 'delta', 'WPW'], atlas: 'wpw' });

t2('T2-TACHY-TDP', 'tachy', ['tdp'], { c: ['tdp'] }, { he: 'בת 58, מטופלת באנטיביוטיקה ובאנטי-פסיכוטי, התעלפות. ברצועה QT ארוך ואז ריצה רחבה משתנה.', en: '58-year-old on an antibiotic and an antipsychotic, syncope. The strip shows a long QT, then a wide twisting run.' },
  'Treatment of choice?', 'mgmt', [
    ['IV magnesium: suppresses early afterdepolarisations', 1, 'Give IV magnesium, stop QT-prolonging drugs and correct K. TdP on long QT is treated with IV magnesium.', 'HS91,43', 'tdp'],
    ['Amiodarone: prolongs the QT further, can worsen TdP', 0, 'Prolongs QT further.', 'HS43'],
    ['Adenosine: transient AV block, no effect on TdP', 0, 'No role.', 'HS90'],
    ['Procainamide: also prolongs the QT, can worsen TdP', 0, 'Class 1A prolongs QT.', 'HS43']], { kw: ['torsade', 'long QT', 'magnesium'], atlas: 'tdp' });

t2('T2-TACHY-VF', 'tachy', ['vf'], { c: ['vf'] }, { he: 'בן 60 קרס בקניון, ללא דופק. המוניטור מראה:', en: 'A 60-year-old collapses in a mall, pulseless. The monitor shows:' },
  'Immediate action?', 'mgmt', [
    ['CPR + defibrillation: immediate unsynchronised shock', 1, 'VF = cardiac arrest: shock.', 'HS91', 'vf'],
    ['Synchronized cardioversion: shock timed to the R wave', 0, 'Nothing to synchronize to.', 'X'],
    ['Atropine: IV anticholinergic to speed up the rhythm', 0, 'Not for VF.', 'X'],
    ['12-lead ECG first: confirm the rhythm before treating', 0, 'Delays the shock.', 'X']], { kw: ['VF', 'defibrillation'], atlas: 'vf' });

t2('T2-BRADY-SSS', 'brady', ['sss'], { c: ['sss'] }, { he: 'בת 75, התעלפויות. בהולטר: פרפור עליות מהיר שנפסק בהפסקה של 3 שניות ואז סינוס איטי.', en: '75-year-old woman with syncope. Holter: fast AF that stops with a 3-second pause, then slow sinus.' },
  'Diagnosis and treatment?', 'mgmt', [
    ['Sick sinus (tachy-brady) → permanent pacemaker', 1, 'Once a pacemaker protects against the bradycardia, rate control is safe [external]. Overdrive suppression of a sick sinus node after AF → long pause → syncope; pacing.', 'BR5,6,7 HS75', 'sss'],
    ['Mobitz II: constant PR, dropped QRS → ablation', 0, 'The pause follows AF termination, not a blocked P.', 'BR3', 'mobitz2'],
    ['Vasovagal: transient vagal bradycardia → reassure', 0, 'A 3-s pause with syncope after AF is SSS.', 'BR6'],
    ['AF only: rapid rate with no pauses → digoxin', 0, 'Slowing drugs would worsen the pauses without a pacemaker.', 'BR6,7', 'af']], { kw: ['tachy-brady', 'pause', 'pacemaker'], atlas: 'sss' });

t2('T2-BRADY-21', 'brady', ['avb21'], { c: [{ id: 'avb21', stage: 'type1' }] }, { he: 'בן 70, דופק 40, QRS צר. בכל QRS שני גלי P.', en: '70-year-old, HR 40, narrow QRS. Two P waves for every QRS.' },
  'Which features suggest the block is in the AV node?', 'mech', [
    ['Long PR, narrow QRS, improves with atropine', 1, 'Long PR in the conducted beats, narrow QRS, and improvement with exercise or atropine point to the AV node. You cannot see progression in 2:1; use PR, QRS width and the autonomic response.', 'BR3,4 HS78', 'avb21'],
    ['Wide QRS, worsens with atropine or exercise', 0, 'Those suggest infra-nodal block.', 'HS80', 'mobitz2'],
    ['Short PR in conducted beats, escape at 20–40', 0, 'A short conducted PR means the AV node itself conducts well, so the block sits below it (His-Purkinje, type 2); a 20–40/min escape is also His-Purkinje.', 'HS78,80', 'mobitz2'],
    ['AV dissociation: P waves unrelated to QRS', 0, 'In 2:1 the conducted PR is fixed.', 'BR4', 'cavb']], { kw: ['2:1', 'PR', 'narrow', 'atropine'], atlas: 'avb21-type1' });

t2('T2-COND-LAHB', 'conduction', ['lahb', 'old_mi'], { c: ['lahb'] }, { he: 'בן 64, בדיקה שגרתית. ציר −60°, ב-II, III, aVF תבנית rS, ב-I ו-aVL ‏qR קטן.', en: '64-year-old, routine ECG. Axis −60°, rS in II, III, aVF; small qR in I and aVL.' },
  'Interpretation?', 'dx', [
    ['LAHB: left axis, rS pattern in II/III/aVF', 1, 'Left axis with r waves inferiorly (not Q waves) means a hemiblock, not an old inferior MI. LAHB: LAD with rS inferior and qR in I/aVL; an old inferior MI would show Q/QS in II, III, aVF.', 'AB7,8 HS69', 'lahb'],
    ['Old inferior MI: pathological Q waves in II/III/aVF', 0, 'Inferior leads start with an r, not a Q.', 'AB8', 'old_mi'],
    ['LPHB: right axis, rS in I, qR in II/III/aVF', 0, 'LPHB gives RAD.', 'AB8', 'lphb'],
    ['RBBB: QRS ≥ 120 ms, rSR′ in V1, wide S in I', 0, 'QRS is not wide with rSR′.', 'AB3', 'rbbb']], { kw: ['LAHB', 'left axis', 'rS', 'qR'], atlas: 'lahb' });

t2('T2-ISCH-WELLENS', 'ischemia', ['wellens'], { c: [{ id: 'wellens', stage: 'B' }] }, { he: 'בן 55, כאב חזה אתמול שחלף. היום ללא כאב. מוצג אק"ג.', en: '55-year-old, chest pain yesterday that resolved. Pain-free now.' },
  'Diagnosis and management?', 'mgmt', [
    ['Wellens: critical LAD stenosis → admit, angiography', 1, 'Critical proximal LAD stenosis: admit, give antithrombotics and do angiography (no stress test [external]). Deep symmetric TWI in V2–V3 in a pain-free patient after pain.', 'HS64', 'wellens'],
    ['Normal variant: benign T-wave inversion → discharge', 0, 'Pain + new V2–V3 TWI is not a variant.', 'HS64'],
    ['Apical HCM: giant TWI with LVH voltage → echo only', 0, 'Apical HCM TWI is deepest V4 with LVH voltage and no pain story.', 'HS73', 'apical_hcm'],
    ['Stress test tomorrow: outpatient ischaemia work-up', 0, 'Can provoke an extensive anterior MI [external].', 'X']], { kw: ['Wellens', 'V2', 'V3', 'LAD', 'T inversion'], atlas: 'wellens-B' });

t2('T2-ISCH-BER', 'ischemia', ['ber'], { c: ['ber'] }, { he: 'בן 21, שחקן כדורגל, בדיקה לפני עונה. אק"ג זהה לפני שנה.', en: '21-year-old footballer, pre-season check. Identical ECG a year ago.' },
  'Interpretation?', 'dx', [
    ['Benign early repolarisation: stable, concave STE', 1, 'A J notch and a large T, no reciprocal changes. Concave STE with J notch, big T, no reciprocal, stable.', 'AB19', 'ber'],
    ['Anteroseptal STEMI: convex STE, evolving, loss of R', 0, 'No symptoms, no reciprocity, no evolution.', 'AB15,19', 'stemi_antsep'],
    ['Pericarditis: diffuse concave STE, PR depression', 0, 'No PR depression, no symptoms, slow rate.', 'AB20', 'pericarditis'],
    ['Brugada type 1: coved STE ≥ 2 mm, TWI in V1–V2', 0, 'Not coved with TWI in V1–V2.', 'HS173', 'brugada']], { kw: ['early repolarisation', 'concave', 'J point'], atlas: 'ber' });

t2('T2-ISCH-BRUGADA', 'ischemia', ['brugada'], { c: ['brugada'] }, { he: 'בן 34, התעלפות בלילה, חום 39.', en: '34-year-old, syncope at night, temperature 39 °C.' },
  'Diagnosis and first steps?', 'mgmt', [
    ['Brugada type 1 (fever) → antipyretics, EP evaluation', 1, 'Avoid Na-channel blockers, and evaluate for ICD. Coved STE ≥ 2 mm with TWI in V1–V2; fever unmasks it.', 'HS64,173', 'brugada'],
    ['Anterior STEMI: territorial STE with evolution → PCI', 0, 'Only V1–V2, coved, no territorial evolution.', 'HS173', 'stemi_antsep'],
    ['RBBB: rSR′ in V1, wide S in I/V6 → do nothing', 0, 'No wide S in I/V6; the coved STE is the point.', 'HS173', 'rbbb'],
    ['Pericarditis: diffuse concave STE → colchicine', 0, 'Not diffuse.', 'AB20', 'pericarditis']], { kw: ['Brugada', 'coved', 'V1', 'V2', 'ICD'], atlas: 'brugada' });

t2('T2-ISCH-LMCA-DEMAND', 'ischemia', ['lmca'], { c: ['lmca'] }, { he: 'בן 70 עם דימום ממערכת העיכול, המוגלובין 5. ‏ST מורם ב-aVR ושקוע מפושט.', en: '70-year-old with GI bleeding, Hb 5 g/dL. STE in aVR with diffuse STD.' },
  'Mechanism and first treatment?', 'mgmt', [
    ['Type 2 MI (supply–demand) → transfuse, stop bleeding', 1, 'Global ischaemia from a supply–demand mismatch; treat the demand. aVR STE + diffuse STD from severe anaemia: treat the demand.', 'AB18,19 HS63,211', 'lmca'],
    ['Inferior STEMI: STE in II, III, aVF → PCI now', 0, 'No territorial STE.', 'AB18', 'stemi_inf_rv'],
    ['Thrombolysis: fibrinolytic for a presumed STEMI', 0, 'Contraindicated with active bleeding; not a STEMI.', 'X'],
    ['Pericarditis: diffuse concave STE → colchicine', 0, 'The opposite pattern (aVR STD).', 'AB20', 'pericarditis']], { kw: ['aVR', 'diffuse', 'demand', 'type 2'], atlas: 'lmca' });

t2('T2-ISCH-OLDMI', 'ischemia', ['old_mi'], { c: [{ id: 'old_mi', stage: 'inferior' }] }, { he: 'בן 70, אוטם לפני 5 שנים, בדיקה שגרתית.', en: '70-year-old, MI 5 years ago, routine visit.' },
  'Interpretation?', 'dx', [
    ['Old inferior MI: Q in II, III, aVF, ST at baseline', 1, 'The Q waves are pathological (> 40 ms). Q > 40 ms in the inferior leads = electrical scar.', 'AB14,15', 'old_mi'],
    ['Acute inferior STEMI: STE in II, III, aVF, STD in I', 0, 'No STE.', 'AB16', 'stemi_inf_rv'],
    ['LAHB: left axis with rS inferiorly, no Q waves', 0, 'Inferior QS/Q, not rS.', 'AB8', 'lahb'],
    ['Normal septal q: < 40 ms, in I, aVL and V5–V6', 0, 'Septal q is in I, aVL, V5–V6 and < 40 ms.', 'AB15']], { kw: ['Q', 'inferior', 'old MI'], atlas: 'old_mi-inferior' });

t2('T2-LYTES-EARLIEST', 'electrolytes', ['hyperk'], { c: [{ id: 'hyperk', stage: 'mild' }] }, { he: 'בת 70 עם אי-ספיקת כליות, מטופלת ב-ACEi ובספירונולקטון.', en: '70-year-old with CKD on an ACE inhibitor and spironolactone.' },
  'Earliest ECG sign of the electrolyte problem shown?', 'finding', [
    ['Tall, narrow, peaked symmetric T (V2–V4), short QT', 1, 'Mild hyperkalaemia: this is the earliest, classic sign. Mild hyperK: the earliest and classic sign.', 'AB25 HS49', 'hyperk'],
    ['U waves: small wave after the T, long QT(U)', 0, 'HypoK.', 'AB23', 'hypok'],
    ['Sine wave: merged QRS and T, terminal rhythm', 0, 'Pre-arrest, the last stage.', 'AB26'],
    ['Hyperacute T: broad-based T in one territory, STE to follow', 0, 'Ischaemia; hyperK T are narrow-based and diffuse.', 'HS58', 'hyperacute']], { kw: ['peaked', 'narrow', 'T'], atlas: 'hyperk-mild' });

t2('T2-LYTES-CALCIUM', 'electrolytes', ['hyperk'], { c: [{ id: 'hyperk', stage: 'severe' }] }, { he: 'מטופל דיאליזה, QRS רחב מאוד. ניתן סידן גלוקונט.', en: 'Dialysis patient with a very wide QRS. Calcium gluconate is given.' },
  'What does calcium gluconate do?', 'mech', [
    ['Stabilises the membrane, does NOT lower serum K⁺', 1, 'Membrane stabilisation prevents fatal arrhythmias immediately; shift and removal must follow.', 'AB26', 'hyperk'],
    ['Shifts K⁺ into the cells, lowering serum K⁺', 0, 'Insulin/glucose, β-agonists and bicarbonate do that.', 'AB26'],
    ['Removes K⁺ in the urine as a diuretic would', 0, 'Diuretics/binders/dialysis.', 'AB26'],
    ['Speeds the sinus node, treating the bradycardia', 0, 'No.', 'X']], { kw: ['calcium', 'membrane', 'does not lower'], atlas: 'hyperk-severe' });

t2('T2-LYTES-SINE', 'electrolytes', ['hyperk'], { c: [{ id: 'hyperk', stage: 'sine' }] }, { he: 'מטופל מבולבל, ל"ד 70/40. אשלגן לא ידוע.', en: 'Confused patient, BP 70/40. K⁺ unknown.' },
  'What does this tracing mean?', 'dx', [
    ['Sine wave of severe hyperK: imminent VF/asystole', 1, 'QRS fuses with the T: pre-arrest.', 'AB26 HS50', 'hyperk'],
    ['Monomorphic VT: regular wide QRS, identical beats', 0, 'Smooth sine with no separate QRS/T, metabolic context.', 'AB26', 'vt_mono'],
    ['LBBB: wide QRS with discordant ST-T, QS in V1', 0, 'The look-alike for a wide complex. LBBB keeps a distinct QRS, ST segment and T wave; in the sine wave the widened QRS merges with the T into one smooth wave, in a metabolic context.', 'AB5 AB26', 'lbbb'],
    ['Artefact: baseline wander, normal rhythm beneath', 0, 'Dangerous assumption.', 'X']], { kw: ['sine', 'hyperkalaemia', 'calcium'], atlas: 'hyperk-sine' });

t2('T2-LYTES-ATRIA-FIRST', 'electrolytes', ['hyperk'], { c: [{ id: 'hyperk', stage: 'moderate' }] }, { he: 'בהיפרקלמיה בינונית גלי P נעלמים לפני שה-QRS נעצר.', en: 'In moderate hyperK the P waves vanish before the QRS stops.' },
  'Why?', 'mech', [
    ['Atria are more K⁺-sensitive: sinoventricular conduction', 1, 'Atrial muscle is more sensitive to K⁺ than ventricular muscle: the SA node still fires, but the atria no longer depolarise visibly. Post-repolarisation refractoriness paralyses the atria first.', 'AB25 HS50', 'hyperk'],
    ['The SA node stops firing because of the high K⁺', 0, 'It still fires; the impulse still reaches the ventricles (sinoventricular conduction).', 'AB25 HS50'],
    ['Complete AV block: no conduction from atria to ventricles', 0, 'QRS follows sinus timing.', 'AB25'],
    ['AF has started: fibrillation replaces the P waves', 0, 'No fibrillatory waves.', 'HS84', 'af']], { kw: ['atria', 'P', 'sinoventricular'], atlas: 'hyperk-moderate' });

t2('T2-LYTES-HYPOK-VS-ISCH', 'electrolytes', ['hypok', 'nstemi'], { c: [{ id: 'hypok', stage: 'moderate' }] }, { he: 'בן 50 עם שלשולים 4 ימים, ללא כאב חזה. שקיעות ST מפושטות.', en: '50-year-old with 4 days of diarrhoea, no chest pain. Diffuse ST depression.' },
  'Best interpretation?', 'dx', [
    ['Hypokalaemia: diffuse sagging STD, flat T, U waves', 1, 'Diffuse depression with U waves; ischaemia is territorial.', 'AB23', 'hypok'],
    ['NSTEMI: territorial STD with a rising troponin', 0, 'No pain, diffuse, U waves.', 'AB23', 'nstemi'],
    ['LMCA occlusion: STE in aVR with diffuse STD', 0, 'No STE in aVR.', 'AB18', 'lmca'],
    ['Digoxin effect: scooped (reverse-tick) ST, short QT', 0, 'Not in the lectures; the U waves point to K.', 'X']], { kw: ['U wave', 'diffuse', 'hypokalaemia'], atlas: 'hypok-moderate' });

t2('T2-CHAMB-RVH', 'chambers', ['rvh', 'stemi_post'], { c: [{ id: 'rvh', stage: 'strain' }] }, { he: 'בת 35 עם יתר לחץ דם ריאתי, קוצר נשימה במאמץ.', en: '35-year-old woman with pulmonary hypertension and exertional dyspnoea.' },
  'Interpretation of the tall R in V1?', 'dx', [
    ['RVH with strain: RAD, dominant R V1, TWI V1–V2', 1, 'Pressure load → RV hypertrophy; supported by RAD and strain.', 'AB29 HS72', 'rvh'],
    ['Posterior STEMI: ST depression + tall R in V1–V3', 0, 'Posterior MI has upright T in V1–V2, normal axis and acute pain.', 'AB18', 'stemi_post'],
    ['RBBB: QRS ≥ 120 ms, rSR′ in V1, wide S in V6', 0, 'The QRS is not ≥ 120 with rSR′.', 'AB3', 'rbbb'],
    ['Normal variant: tall R in V1 but no RAD or strain', 0, 'R/S > 1 in V1 is abnormal in adults.', 'AB29']], { kw: ['RVH', 'right axis', 'V1', 'strain'], atlas: 'rvh' });

t2('T2-CHAMB-RAE', 'chambers', ['rae'], { c: ['rae'] }, { he: 'בן 66, COPD קשה.', en: '66-year-old with severe COPD.' },
  'What does the P wave in II show?', 'finding', [
    ['P pulmonale: P > 2.5 mm, peaked in II (RA)', 1, 'Right-heart load from lung disease.', 'AB27 HS71', 'rae'],
    ['P mitrale: P > 120 ms, notched in II (LA)', 0, 'P mitrale is wide and notched.', 'AB27', 'lae'],
    ['Normal P: ≤ 2.5 mm and ≤ 120 ms, smooth in II', 0, '> 2.5 mm is abnormal.', 'AB27'],
    ['Atrial flutter: sawtooth F waves at ~300/min', 0, 'One P per QRS, no sawtooth.', 'HS89', 'flutter']], { kw: ['P pulmonale', '2.5', 'peaked'], atlas: 'rae' });

t2('T2-COND-RBBB-NEW', 'conduction', ['rbbb', 'stemi_ext_ant'], { c: ['rbbb'] }, { he: 'בן 60 עם כאב חזה ממושך. בהשוואה לאק"ג מלפני חצי שנה, הופיע:', en: '60-year-old with prolonged chest pain. Compared with an ECG from 6 months ago, this is new:' },
  'Why does a NEW RBBB matter here?', 'mech', [
    ['Red flag: septal branches of the LAD supply the RBB', 1, 'A new bundle-branch block during ischaemia is a red flag: the septal branches of the LAD supply the RBB, so think proximal LAD. New RBBB/LBBB with ischaemia = red flag.', 'HS212', 'rbbb'],
    ['Never matters: a new RBBB is always a benign finding', 0, 'Old isolated RBBB is often benign; a NEW one during chest pain is not.', 'HS212'],
    ['Proves pericarditis: RBBB is its ECG hallmark', 0, 'No.', 'AB20'],
    ['Means hypokalaemia: low K⁺ causes a new RBBB', 0, 'No.', 'AB23']], { kw: ['new', 'RBBB', 'LAD', 'red flag'], atlas: 'rbbb' });

t2('T2-COND-PACED', 'conduction', ['vpaced'], { c: [{ id: 'vpaced', stage: 'ddd' }] }, { he: 'בת 82 עם קוצב.', en: '82-year-old woman with a pacemaker.' },
  'Interpretation?', 'dx', [
    ['Dual-chamber paced rhythm: spikes before P and QRS', 1, 'A spike precedes the P and a wide LBBB-like QRS. RV lead → LBBB-like; atrial and ventricular spikes.', 'HS70,80', 'vpaced'],
    ['LBBB: wide QRS with intrinsic P and no spikes', 0, 'LBBB has no spikes.', 'HS70', 'lbbb'],
    ['VT: wide regular QRS, AV dissociation, no spikes', 0, 'Spike-led, rate programmed.', 'HS70', 'vt_mono'],
    ['WPW: short PR and delta wave, no pacing spikes', 0, 'No delta, spikes instead.', 'HS47', 'wpw']], { kw: ['paced', 'spike', 'LBBB-like'], atlas: 'vpaced-ddd' });

module.exports = Q;
