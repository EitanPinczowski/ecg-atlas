/* Engine presets + human-readable acceptance criteria for the Phase-2 conditions.
   tools/gen-conditions.js merges these into data/conditions/<id>.json; test/phase2.test.js checks each criterion × 50 seeds. */
const L4 = { rows: ['SA', 'A', 'AV', 'V'], blockedAt: null };
const LB = { rows: ['SA', 'A', 'AV', 'V'], blockedAt: 'AV' };
// LBBB-like ventricular activation (RV first): reused by paced rhythm and RV-origin VT / PVC
const LBBBV = { qi: [0.3, 0.1, -0.25], qm: [0.8, 0.35, -0.95], qt: [1, 0.25, -0.5], scale: [0.9, 1.2] };

/* MI evolution helper (natural course, AB p.14): hyperacute T → STE (tombstone) → Q + R loss → T inversion → old MI */
function evo(st, stMag, nec, t, extra) {
  const S = (m) => [{ dir: st, mag: m }].concat(extra || []);
  return {
    defaultStage: 'acute', stageLabel: 'Evolution', stageOrder: ['hyperacute', 'acute', 'hours', 'days', 'weeks'],
    stageTimes: { hyperacute: 'first minutes', acute: 'tens of minutes', hours: 'several hours', days: 'days', weeks: 'weeks (old MI)' },
    stages: {
      hyperacute: { st: [{ dir: st, mag: [0.02, 0.05] }], tAdd: [{ dir: t, mag: [0.45, 0.65] }] },
      acute: { st: S(stMag), tAdd: [{ dir: t, mag: [0.15, 0.3] }], convex: [0.4, 0.8] },
      hours: { st: S([stMag[0] * 0.75, stMag[1] * 0.75]), necrosis: { dir: nec, q: [0.35, 0.5], rLoss: [0.55, 0.75], w: 0.14 }, tAdd: [{ dir: t, mag: [-0.3, -0.15] }], convex: [0.1, 0.3] },
      days: { st: [{ dir: st, mag: [0.0, 0.03] }], necrosis: { dir: nec, q: [0.35, 0.5], rLoss: [0.5, 0.7], w: 0.14 }, tAdd: [{ dir: t, mag: [-0.7, -0.5] }] },
      weeks: { necrosis: { dir: nec, q: [0.35, 0.5], rLoss: [0.5, 0.7], w: 0.14 }, tAdd: [{ dir: t, mag: [-0.15, -0.05] }] }
    }
  };
}
// RBBB's terminal rightward force adds to LAHB's net axis (LAHB alone −57…−70°): the combination is drawn so that the net axis
// reads −50…−80° (left axis deviation), never "extreme" (C6)
const BIFASC_QM = { qm: [[0.85, 1.05], [-1.05, -0.9], [-0.3, -0.15]] };
const ANTSEP = [-0.35, 0, 1], ANTLAT = [0.72, -0.8, 0.7], EXTANT = [0.55, -0.3, 0.85];

module.exports = {
  normal: { preset: { base: 'normal', ladder: L4 }, acc: ['HR 60–100, PR 120–200, QRS < 120, QTc ≤ 440, axis −30..+90, P present before every QRS, no STE'] },
  sinus_brady: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'sinus', rate: [38, 55] }, av: { mode: 'normal' } }, ladder: L4 },
    acc: ['measured HR < 60', 'sinus P before every QRS, PR 120–200 ms', 'QRS < 120 ms']
  },
  sss: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'sss', rate: [125, 160], afEnd: [3.2, 4.2], pause: [2.7, 3.3], escRate: [40, 52] } }, ladder: { rows: ['SA', 'A', 'AV', 'V'], blockedAt: null, chaoticA: true } },
    acc: ['fast irregular AF segment (> 100 bpm) at the start', 'pause ≥ 2.5 s when AF stops', 'slow sinus rhythm (< 60) with P waves after the pause']
  },
  avb1: {
    preset: { base: 'normal', morph: { pr: [220, 290] }, ladder: L4 },
    acc: ['measured PR > 200 ms in every beat', 'every P conducts (1:1)', 'QRS < 120 ms']
  },
  mobitz2: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'sinus', rate: [65, 90] }, av: { mode: 'mobitz2', pr: [150, 190], ratio: ['3:2', '4:3', '5:4'], site: 'his-purkinje' } },
      defaultStage: 'wide', stageLabel: 'QRS', stageOrder: ['wide', 'narrow'], stageTimes: { wide: 'infra-Hisian (usual)', narrow: 'block in the His bundle' },
      stages: { wide: { include: ['rbbb'] }, narrow: {} }, ladder: { rows: ['SA', 'A', 'AV', 'V'], blockedAt: 'AV', showDecrement: false } },
    acc: ['at least one dropped QRS', 'measured PR constant (SD < 12 ms), PR after the drop = PR before ±15 ms', 'PP constant', 'wide QRS ≥ 120 (default)']
  },
  avb21: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'sinus', rate: [66, 86] }, av: { mode: 'mobitz2', ratio: '2:1', pr: [160, 190] } },
      defaultStage: 'type1', stageLabel: 'Level of block', stageOrder: ['type1', 'type2'], stageTimes: { type1: 'AV node (Mobitz I-like)', type2: 'infra-Hisian (Mobitz II-like)' },
      interventions: { exercise: { type1: 'type1_exercise', type2: 'type2_exercise' }, vagal: { type1: 'type1_vagal', type2: 'type2_vagal' } },
      stages: {
        type1: { rhythm: { av: { mode: 'mobitz2', ratio: '2:1', pr: [230, 300] } } },
        type2: { include: ['rbbb'], rhythm: { av: { mode: 'mobitz2', ratio: '2:1', pr: [150, 185], site: 'his-purkinje' } } },
        type1_exercise: { pr: [210, 250], rhythm: { atrial: { type: 'sinus', rate: [105, 120] }, av: { mode: 'normal' } } },
        type1_vagal: { rhythm: { atrial: { type: 'sinus', rate: [58, 66] }, av: { mode: 'mobitz2', ratio: '3:1', pr: [290, 340] } } },
        type2_exercise: { include: ['rbbb'], rhythm: { atrial: { type: 'sinus', rate: [105, 120] }, av: { mode: 'mobitz2', ratio: '3:1', pr: [150, 185] } } },
        type2_vagal: { include: ['rbbb'], pr: [150, 185], rhythm: { atrial: { type: 'sinus', rate: [58, 66] }, av: { mode: 'normal' } } }
      }, ladder: LB },
    acc: ['measured atrial rate ≈ 2 × ventricular rate (whole-record P scan finds the non-conducted P waves)', 'conducted PR constant', 'type 1: PR > 200, QRS < 120; type 2: PR ≤ 200, QRS ≥ 120',
      'exercise/atropine: type 1 → 1:1, type 2 → 3:1; vagal: type 1 → 3:1, type 2 → 1:1']
  },
  cavb: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'sinus', rate: [72, 100] }, av: { mode: 'dissociation', escRate: [25, 38] } },
      defaultStage: 'ventricular', stageLabel: 'Escape', stageOrder: ['junctional', 'ventricular'], stageTimes: { junctional: '40–60, narrow', ventricular: '20–40, wide' },
      stages: { junctional: { rhythm: { av: { mode: 'dissociation', escRate: [45, 56], escWide: false } } }, ventricular: { rhythm: { av: { mode: 'dissociation', escRate: [25, 35] } } } }, ladder: LB },
    acc: ['atrial rate (P scan) > ventricular rate', 'R–R regular (CV < 0.06)', 'PR varies (no fixed P–QRS relation)', 'junctional escape 40–60 narrow; ventricular 20–40 wide ≥ 120']
  },
  pac: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'sinus', rate: [62, 85] }, av: { mode: 'normal' }, ectopy: { type: 'pac', every: [3, 4], coupling: [0.66, 0.76] } }, ladder: L4 },
    acc: ['early beat with a P wave of different shape (low-amplitude / inverted in II)', 'narrow QRS', 'non-compensatory pause: R–R around the PAC < 2 × normal R–R']
  },
  pvc: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'sinus', rate: [62, 85] }, av: { mode: 'normal' }, ectopy: { type: 'pvc', every: [3, 5], coupling: [0.55, 0.68] } }, ladder: L4 },
    acc: ['early wide QRS ≥ 120 ms with no preceding P', 'T discordant to the PVC QRS', 'fully compensatory pause = 2 × R–R (±4%)']
  },
  sinus_tach: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'sinus', rate: [105, 125] }, av: { mode: 'normal' } }, morph: { pr: [130, 165] }, ladder: L4 },
    acc: ['measured HR > 100', 'P before every QRS (P scan / buried-P search)', 'QRS < 120 ms']
  },
  avnrt: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'svt', rate: [160, 220], rp: [15, 35] } }, ladder: L4 },
    acc: ['narrow regular tachycardia 150–250 (R–R CV < 0.03)', 'no P before the QRS; retrograde P at the QRS end (pseudo-r′ in V1, pseudo-S in II)', 'adenosine terminates it (AV-node dependent) → pause → sinus']
  },
  avrt_ortho: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'svt', rate: [150, 200], rp: [110, 140] } }, ladder: L4 },
    acc: ['narrow regular tachycardia', 'retrograde P in the ST segment, RP < PR', 'adenosine terminates it']
  },
  avrt_anti: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'svt', rate: [150, 185], rp: [130, 160] } },
      morph: { qrsDur: [140, 160], delta: [1, 1.3], vectors: { qi: [0.3, 0.4, 0.4], qm: [0.4, 1.1, 0.9], qt: [0.1, 0.1, -0.2] }, tDiscordant: [0.3, 0.4] }, ladder: L4 },
    acc: ['wide (≥ 120) regular tachycardia > 150 — the DDx of VT', 'adenosine terminates it']
  },
  wpw: {
    preset: { base: 'normal', morph: { pr: [100, 130], delta: [0.9, 1.2], qrsDur: [103, 116] }, ladder: L4 },
    acc: ['measured PR < 120 ms', 'delta wave (slurred upstroke) widens the QRS ≥ 110 ms', 'sinus P before every QRS']
  },
  af_wpw: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'af', rate: [215, 270], atrialRate: [350, 550], fAmp: [0.03, 0.05], minRR: 0.19 }, preex: true }, morph: { qrsDur: [85, 100], delta: [0.9, 1.2] }, ladder: { rows: ['SA', 'A', 'AV', 'V'], blockedAt: null, chaoticA: true } },
    acc: ['very fast (mean > 180, peaks > 200) and irregular (CV ≥ 0.08)', 'wide and varying QRS (per-beat SD ≥ 15 ms, max ≥ 120)', 'no P waves']
  },
  atrial_tach: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'sinus', rate: [130, 170] }, av: { mode: 'normal' } }, morph: { pr: [130, 160], vectors: { pRA: [0.03, -0.1, 0.06], pLA: [0.05, -0.04, -0.02] } }, ladder: L4 },
    acc: ['regular narrow tachycardia 130–170 with a P before each QRS, P shape not sinus (negative in II)', 'adenosine: AV block unmasks the P waves, atrial rate unchanged']
  },
  flutter: {
    preset: { base: 'normal', defaultStage: '2:1', stageLabel: 'AV conduction', stageOrder: ['2:1', '4:1', 'variable'], stageTimes: { '2:1': '≈150 regular', '4:1': '≈75', variable: 'irregular' },
      stages: {
        '2:1': { rhythm: { atrial: { type: 'flutter', rate: 150, atrialRate: [285, 315], ratio: '2:1', fAmp: [0.09, 0.13] } } },
        '4:1': { rhythm: { atrial: { type: 'flutter', rate: 75, atrialRate: [285, 315], ratio: '4:1' } } },
        variable: { rhythm: { atrial: { type: 'flutter', rate: 100, atrialRate: [285, 315], ratio: 'variable' } } }
      }, ladder: { rows: ['SA', 'A', 'AV', 'V'], blockedAt: 'AV', chaoticA: true } },
    acc: ['atrial (F) rate 280–320, sawtooth F waves in II (≥ 0.1 mV p–p, negative) and V1 (positive)', '2:1 → regular ≈150; 4:1 → ≈75; variable → irregular with R–R at multiples of the F–F interval', 'narrow QRS']
  },
  mat: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'mat', rate: [105, 130], foci: [3, 4] }, av: { mode: 'normal' } }, ladder: L4 },
    acc: ['≥ 3 different P morphologies', 'irregular R–R (CV ≥ 0.08), rate > 100', 'P before most QRS; PR varies']
  },
  vt_mono: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'sinus', rate: [65, 90] }, av: { mode: 'dissociation', escRate: [150, 200], escWide: false } },
      morph: { qrsDur: [145, 180], tDiscordant: [0.3, 0.45] },
      defaultStage: 'lbbb_like', stageLabel: 'Origin', stageOrder: ['lbbb_like', 'rbbb_like'], stageTimes: { lbbb_like: 'RV / septum', rbbb_like: 'LV' },
      stages: { lbbb_like: { vectors: { qi: [0.2, 0.3, -0.3], qm: [0.4, 1.1, -1.2], qt: [0.5, 0.3, -0.4], scale: [1, 1.3] } }, rbbb_like: { vectors: { qi: [-0.2, -0.3, 0.3], qm: [-0.9, -0.5, 1.0], qt: [-0.4, 0.2, 0.5], scale: [1, 1.3] } } }, ladder: { rows: ['SA', 'A', 'AV', 'V'], blockedAt: 'AV' } },
    acc: ['wide (≥ 120) regular (CV < 0.04) tachycardia 130–220', 'P waves dissociated (not consistently before QRS)', 'LBBB-like (V1 negative) → RV origin; RBBB-like (V1 positive) → LV origin']
  },
  svt_aberr: {
    preset: { base: 'normal', include: ['avnrt', 'rbbb'], morph: { vectors: { qm: [[0.6, 1.1], [0.8, 1.2], [-0.25, -0.1]] } }, rhythm: { atrial: { type: 'svt', rate: [152, 168], rp: [15, 35] } }, ladder: L4 },
    acc: ['regular tachycardia > 150 with typical RBBB morphology (rSR′ V1, slurred S V6), QRS ≥ 120', 'adenosine terminates it (AV-node dependent)']
  },
  af_bbb: {
    preset: { base: 'normal', defaultStage: 'lbbb', stageLabel: 'Bundle', stageOrder: ['lbbb', 'rbbb'], stages: { lbbb: { include: ['af', 'lbbb'], rhythm: { atrial: { type: 'af', rate: [75, 120], fAmp: [0.03, 0.05], minRR: 0.46 } } }, rbbb: { include: ['af', 'rbbb'], rhythm: { atrial: { type: 'af', rate: [75, 120], fAmp: [0.03, 0.05], minRR: 0.46 } } } }, ladder: { rows: ['SA', 'A', 'AV', 'V'], blockedAt: 'AV', chaoticA: true } },
    acc: ['irregularly irregular (CV ≥ 0.08), no P waves', 'every QRS wide (≥ 120) with a FIXED width (per-beat SD < 20 ms)', 'mean rate < 170']
  },
  tdp: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'tdp', rate: [62, 80], runAt: [3, 3.8], runLen: [3.5, 4.5], escRate: [200, 250] } }, morph: { qtc: [530, 600] }, ladder: L4 },
    acc: ['long QTc (> 470 measured on the sinus beats)', 'run of ≥ 8 wide complexes > 180/min after an R-on-T beat', 'QRS amplitude waxes and wanes (max/min ≥ 2) — twisting of the points']
  },
  vf: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'vf', rate: 300 } }, ladder: L4 },
    acc: ['no organised QRS / no beats', 'chaotic undulation 3–9 Hz, no isoelectric segment > 300 ms']
  },
  rbbb: {
    preset: { base: 'normal', morph: { qShape: { ic: 0.13, is: 0.05, mc: 0.38, ms: 0.1, tc: 0.78, ts: 0.11 }, vectors: { qt: [[-0.6, -0.45], [0.05, 0.15], [0.75, 0.95]] }, tAdd: [{ dir: [0.5, 0, -0.85], mag: [0.25, 0.35] }] },
      defaultStage: 'complete', stageLabel: 'Form', stageOrder: ['complete', 'incomplete'], stageTimes: { complete: 'QRS ≥ 120', incomplete: 'QRS 110–119' },
      stages: { complete: { qrsDur: [125, 150] }, incomplete: { qrsDur: [96, 104] } }, ladder: L4 },
    acc: ['QRS ≥ 120 (complete) / 100–119 (incomplete)', 'V1 rSR′ (terminal R′ > initial r)', 'wide slurred S in I and V6', 'T discordant (negative) in V1']
  },
  lahb: {
    preset: { base: 'normal', morph: { qrsDur: [100, 115], vectors: { qi: [[-0.06, -0.01], [0.13, 0.18], [0.1, 0.2]], qm: [[0.5, 0.75], [-1.25, -1.0], [-0.3, -0.15]] } }, ladder: L4 },
    acc: ['axis −45 to −90', 'rS in II, III, aVF (small r present)', 'qR in aVL', 'QRS < 120']
  },
  lphb: {
    preset: { base: 'normal', morph: { qrsDur: [95, 112], vectors: { qi: [[0.25, 0.32], [-0.3, -0.22], [0.1, 0.15]], qm: [[-0.7, -0.35], [1.1, 1.35], [-0.6, -0.4]] } }, ladder: L4 },
    acc: ['axis +90 to 180', 'rS in I and aVL', 'qR in II, III, aVF with R III > R II', 'QRS < 120']
  },
  bifasc: {
    preset: { base: 'normal', defaultStage: 'rbbb_lahb', stageLabel: 'Combination', stageOrder: ['rbbb_lahb', 'rbbb_lphb'], stages: { rbbb_lahb: { include: ['rbbb', 'lahb'], vectors: BIFASC_QM }, rbbb_lphb: { include: ['rbbb', 'lphb'] } }, ladder: L4 },
    acc: ['RBBB pattern: QRS ≥ 120, V1 terminal R′', 'RBBB + LAHB: axis −45 to −90 (LAD, not extreme); RBBB + LPHB: axis > +90']
  },
  trifasc: {
    preset: { base: 'normal', include: ['rbbb', 'lahb', 'avb1'], morph: { vectors: BIFASC_QM }, ladder: L4 },
    acc: ['RBBB (QRS ≥ 120, V1 R′)', 'LAD (−45 to −90)', 'PR > 200 ms']
  },
  ivcd: {
    preset: { base: 'normal', morph: { qrsDur: [125, 150], qShape: { ic: 0.12, is: 0.05, mc: 0.5, ms: 0.15, tc: 0.8, ts: 0.09 }, vectors: { qi: [-0.24, 0.06, 0.3] } }, ladder: L4 },
    acc: ['QRS ≥ 120', 'neither RBBB (no V1 R′) nor LBBB (septal q in V6 preserved)']
  },
  vpaced: {
    preset: { base: 'normal', defaultStage: 'ddd', stageLabel: 'Pacing mode', stageOrder: ['vvi', 'aai', 'ddd'], stageTimes: { vvi: 'RV lead', aai: 'atrial lead', ddd: 'dual chamber' },
      stages: {
        vvi: { qrsDur: [140, 170], vectors: LBBBV, tDiscordant: [0.25, 0.4], stDisc: [0.06, 0.1], rhythm: { pace: { mode: 'V', rate: [60, 70] } } },
        aai: { rhythm: { pace: { mode: 'A', rate: [60, 70] }, av: { mode: 'normal' } } },
        ddd: { qrsDur: [140, 170], vectors: LBBBV, tDiscordant: [0.25, 0.4], stDisc: [0.06, 0.1], rhythm: { pace: { mode: 'D', rate: [60, 70], av: [140, 170] } } }
      }, ladder: L4 },
    acc: ['pacing spikes detected (one per paced chamber per beat)', 'ventricular paced: wide (≥ 120) LBBB-like QRS (V1 negative)', 'atrial paced: spike before P, narrow QRS']
  },
  nstemi: {
    preset: { base: 'normal', morph: { st: [{ dir: [-0.5, -0.3, -0.8], mag: [0.09, 0.14] }], tAdd: [{ dir: [-0.5, -0.3, -0.8], mag: [0.42, 0.58] }] }, ladder: L4 },
    acc: ['ST depression ≥ 0.5 mm in ≥ 2 contiguous chest leads (V2–V6)', 'no STE criteria met', 'T flattening / inversion in the same leads']
  },
  stemi_antsep: { preset: Object.assign({ base: 'normal', ladder: L4 }, evo(ANTSEP, [0.24, 0.36], [-0.25, 0, 1], [-0.25, 0.1, 1])),
    acc: ['acute: STE V1–V4 (≥ 2 mm in V2–V3, ≥ 1 mm in V1/V4), criteria met; V6 < 1 mm', 'hours: Q waves / R loss in V1–V3'] },
  stemi_antlat: { preset: Object.assign({ base: 'normal', ladder: L4 }, evo(ANTLAT, [0.26, 0.36], [0.7, -0.3, 0.6], ANTLAT)),
    acc: ['acute: STE ≥ 1 mm in V2–V6, I, aVL (V2–V3 ≥ 2 mm); V1 spared (< 1 mm)', 'reciprocal STD in II, III (≤ −1 mm) and aVF'] },
  stemi_ext_ant: { preset: Object.assign({ base: 'normal', ladder: L4 }, evo(EXTANT, [0.32, 0.42], [0.4, -0.2, 0.9], EXTANT)),
    acc: ['acute: STE V1–V6 + I + aVL (≥ 1 mm; V2–V3 ≥ 2 mm)', 'reciprocal STD II/III/aVF (III ≤ −1 mm)'] },
  stemi_post: {
    preset: { base: 'normal', defaultStage: 'acute', stageLabel: 'Evolution', stageOrder: ['acute', 'weeks'], stageTimes: { acute: 'acute', weeks: 'weeks (old MI)' },
      stages: {
        acute: { st: [{ dir: [0.1, 0, -1], mag: [0.16, 0.22] }], necrosis: { dir: [0, 0, -1], q: [0.5, 0.65], rLoss: [0.7, 0.9] }, tAdd: [{ dir: [0, 0, 1], mag: [0.32, 0.42] }] },
        weeks: { necrosis: { dir: [0, 0, -1], q: [0.5, 0.65], rLoss: [0.7, 0.9] }, tAdd: [{ dir: [0, 0, 1], mag: [0.15, 0.25] }] }
      },
      variants: { inferior: { include: [{ id: 'stemi_inf_rv', stage: 'acute' }] } }, ladder: L4 },
    acc: ['horizontal STD V1–V3 (≤ −1 mm in V2)', 'tall R V1–V2 (R/S ≥ 1 in V1 or V2) + upright T', 'V7–V9: STE ≥ 0.5 mm (posterior leads) [external threshold]', 'variant + inferior STEMI: inferior STE added (combined preset)']
  },
  lmca: {
    preset: { base: 'normal', morph: { st: [{ dir: [-0.75, -0.6, -0.2], mag: [0.15, 0.21] }], tAdd: [{ dir: [-0.75, -0.5, -0.2], mag: [0.05, 0.15] }] },
      variants: { rbbb_lahb: { include: ['rbbb', 'lahb'] } }, ladder: L4 },
    acc: ['STE in aVR > 1 mm', 'diffuse STD > 0.5 mm in ≥ 5 of I, II, aVF, V3–V6', 'variant: new RBBB + LAHB (HS p.211 case)']
  },
  wellens: {
    preset: { base: 'normal', defaultStage: 'B', stageLabel: 'Type', stageOrder: ['A', 'B'], stageTimes: { A: 'biphasic T (less common)', B: 'deep symmetric TWI (more common)' },
      stages: { A: { tBi: { V2: [0.3, 0.4], V3: [0.3, 0.4], V4: [0.1, 0.18] } }, B: { tAdd: [{ dir: [-0.15, 0, -1], mag: [0.6, 0.8] }], tSym: true, tSigma: [42, 50] } }, ladder: L4 },
    acc: ['type A: T in V2–V3 positive then terminally negative (≤ −0.1 mV)', 'type B: deep symmetric T inversion V2–V3 (≤ −0.3 mV)', 'no STE, no Q, R preserved']
  },
  pericarditis: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'sinus', rate: [90, 115] }, av: { mode: 'normal' } }, morph: { pr: [165, 195], st: [{ dir: [0.45, 0.75, 0.45], mag: [0.13, 0.19] }], prDep: [0.06, 0.1] }, ladder: L4 },
    acc: ['diffuse STE ≥ 1 mm in ≥ 4 leads across territories (II, aVF, V4–V6)', 'aVR: ST depression + PR elevation', 'PR depression in II vs TP', 'no reciprocal STD outside aVR/V1; II > III']
  },
  ber: {
    preset: { base: 'normal', rhythm: { atrial: { type: 'sinus', rate: [50, 72] }, av: { mode: 'normal' } }, morph: { stLead: { V2: [0.1, 0.14], V3: [0.15, 0.22], V4: [0.15, 0.22], V5: [0.11, 0.16], V6: [0.04, 0.08] }, jWave: { V3: [0.06, 0.1], V4: [0.07, 0.11], V5: [0.06, 0.1] }, tMult: [1.4, 1.7] }, ladder: L4 },
    acc: ['concave STE ≥ 1 mm in V4–V5 with a J-point notch', 'no reciprocal STD (≤ −0.5 mm) in any lead', 'large upright asymmetric T in V2–V4, R preserved']
  },
  brugada: {
    preset: { base: 'normal', morph: { coved: { V1: [0.3, 0.4], V2: [0.35, 0.45] }, tPlus: { V1: [-0.55, -0.4], V2: [-0.75, -0.6] } },
      variants: { high: { coved: { V1: [0.1, 0.15], V2: [0.1, 0.15], V3: [0.15, 0.22] } } }, ladder: L4 },
    acc: ['type 1: coved STE ≥ 2 mm at J+20 in V1–V2, downsloping', 'T inverted in V1–V2']
  },
  old_mi: {
    preset: { base: 'normal', defaultStage: 'inferior', stageLabel: 'Territory', stageOrder: ['inferior', 'anterior', 'aneurysm'], stageTimes: { inferior: 'Q in II, III, aVF', anterior: 'QS V1–V3', aneurysm: 'Q + persistent STE' },
      stages: {
        inferior: { necrosis: { dir: [-0.2, 1, 0], q: [0.45, 0.6], rLoss: [0.8, 0.95], w: 0.22, c: 0.35 }, tAdd: [{ dir: [-0.3, 1, 0], mag: [-0.12, -0.04] }] },
        anterior: { necrosis: { dir: [-0.25, 0, 1], q: [0.45, 0.6], rLoss: [0.6, 0.8], w: 0.22, c: 0.35 }, tAdd: [{ dir: [-0.25, 0.1, 1], mag: [-0.12, -0.04] }] },
        aneurysm: { necrosis: { dir: [-0.25, 0, 1], q: [0.45, 0.6], rLoss: [0.6, 0.8], w: 0.22, c: 0.35 }, st: [{ dir: ANTSEP, mag: [0.12, 0.18] }], tAdd: [{ dir: ANTSEP, mag: [-0.15, -0.05] }] }
      }, ladder: L4 },
    acc: ['inferior: pathologic Q (≥ 40 ms, ≤ −0.1 mV) in ≥ 2 of II, III, aVF; ST < 0.5 mm', 'anterior: Q/QS in V1–V3', 'aneurysm: Q + persistent STE ≥ 1 mm in V2–V3']
  },
  hyperacute: { preset: Object.assign({ base: 'normal', ladder: L4 }, evo(ANTSEP, [0.24, 0.36], [-0.25, 0, 1], [-0.25, 0.1, 1]), { defaultStage: 'hyperacute' }),
    acc: ['hyperacute: tall broad T in V2–V4 (≥ 0.6 mV, FWHM ≥ 95 ms) without STE criteria', 'acute: STE; hours: Q; days: TWI; weeks: Q with ST back to baseline'] },
  hypok: {
    preset: { base: 'normal', defaultStage: 'moderate', stageLabel: 'K⁺', stageOrder: ['mild', 'moderate', 'severe'], stageTimes: { mild: '≈3.0', moderate: '≈2.5', severe: '≤2.0' },
      stages: {
        mild: { tMult: [0.55, 0.7], u: [0.35, 0.5] },
        moderate: { tMult: [0.3, 0.45], u: [0.6, 0.85], st: [{ dir: [-0.7, -0.2, -0.5], mag: [0.04, 0.07] }] },
        severe: { tMult: [0.15, 0.3], u: [0.9, 1.2], st: [{ dir: [-0.7, -0.2, -0.5], mag: [0.07, 0.11] }], qrsDur: [108, 122] }
      }, ladder: L4 },
    acc: ['T flattens (V2–V4 T < normal) and U wave > T (moderate/severe)', 'ST depression V4–V6 ≥ 0.5 mm (severe)', 'QRS widens in severe']
  },
  rae: {
    preset: { base: 'normal', morph: { vectors: { pRA: [[0.02, 0.05], [0.28, 0.34], [0.25, 0.31]] } }, ladder: L4 },
    acc: ['P in II > 2.5 mm (0.25 mV), peaked', 'P duration ≤ 120 ms', 'tall initial P component in V1']
  },
  lae: {
    preset: { base: 'normal', morph: { pDur: [125, 145], pSep: [0.12, 0.18], vectors: { pLA: [[0.09, 0.12], [0.05, 0.08], [-0.2, -0.14]] } }, ladder: L4 },
    acc: ['P > 120 ms, notched (two humps) in II', 'deep terminal negative P in V1 (≤ −0.08 mV)']
  },
  biatrial: {
    preset: { base: 'normal', include: ['rae', 'lae'], morph: { vectors: { pRA: [[0.02, 0.05], [0.28, 0.34], [0.3, 0.36]] } }, ladder: L4 },
    acc: ['II: P > 2.5 mm and ≥ 120 ms', 'V1: tall initial (≥ 0.15 mV) and deep terminal (≤ −0.08 mV) P']
  },
  lvh: {
    preset: { base: 'normal', morph: { rMult: [1.85, 2.2], axis: [-15, 35] }, defaultStage: 'strain', stageLabel: 'Pattern', stageOrder: ['voltage', 'strain'], stageTimes: { voltage: 'voltage only', strain: 'with strain' },
      stages: { voltage: {}, strain: { st: [{ dir: [-0.9, 0.1, -0.35], mag: [0.07, 0.11] }], tAdd: [{ dir: [-0.95, 0.15, -0.3], mag: [0.55, 0.75] }] } }, ladder: L4 },
    acc: ['Sokolow–Lyon S V1 + R V5/V6 > 35 mm', 'strain: downsloping STD ≤ −0.5 mm + T inversion in V5–V6 and I'] },
  rvh: {
    preset: { base: 'normal', morph: { qrsDur: [95, 112], vectors: { qm: [[-0.5, -0.3], [0.8, 1.0], [0.9, 1.1]], qt: [[-0.6, -0.45], [-0.1, 0.0], [0.15, 0.25]], pRA: [[0.02, 0.05], [0.24, 0.3], [0.14, 0.2]] } },
      defaultStage: 'strain', stageLabel: 'Pattern', stageOrder: ['voltage', 'strain'], stageTimes: { voltage: 'voltage only', strain: 'with strain' },
      stages: { voltage: {}, strain: { st: [{ dir: [0.2, 0, -0.9], mag: [0.06, 0.1] }], tAdd: [{ dir: [0.3, 0, -0.95], mag: [0.35, 0.5] }] } }, ladder: L4 },
    acc: ['RAD > +90', 'dominant R in V1 (≥ 7 mm or R/S > 1)', 'deep S in V6 (≥ 7 mm or R/S < 1)', 'strain: STD/TWI in V1–V2']
  },
  apical_hcm: {
    preset: { base: 'normal', morph: { rMult: [2.4, 2.7], tAdd: [{ dir: [-0.6, -0.17, -0.78], mag: [1.15, 1.4] }], tSym: true, tSigma: [45, 55] }, ladder: L4 },
    acc: ['giant T inversion in the precordial leads, deepest in V3–V5 (V4 ≤ −1.0 mV = 10 mm [external])', 'LVH voltage (Sokolow > 35)']
  }
};
