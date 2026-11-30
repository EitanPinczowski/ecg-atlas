/* ECG engine: dipole-projection beat model + rhythm event scheduler + presets.
   Units: time s (intervals named pr/qrsDur/qtc are ms), voltage mV.
   Axes: x = patient left, y = inferior, z = anterior. */
(function (root) {
  'use strict';
  const FS = 500;
  const LEADS12 = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
  const EXTRA = ['V4R', 'V7', 'V8', 'V9'];
  const ALL = LEADS12.concat(EXTRA);
  const rad = d => d * Math.PI / 180;
  // Chest leads in 3D: [azimuth in the horizontal plane from +x toward +z (anterior), elevation toward +y (inferior), gain].
  // V1–V2 sit at the 4th ICS (≈ level with the electrical centre), V4–V6 at the 5th ICS (below it), so they see some inferior forces.
  const CHEST = { V1: [120, -4, 1.0], V2: [92, -2, 1.4], V3: [72, 4, 1.5], V4: [52, 10, 1.5], V5: [28, 13, 1.3], V6: [0, 14, 1.0],
    V4R: [150, 10, 0.8], V7: [-25, 12, 0.8], V8: [-45, 10, 0.7], V9: [-65, 8, 0.6] };
  const S3 = Math.sqrt(3) / 2;
  // Limb leads: Einthoven I(0°), II(60°), III(120°); augmented leads by Goldberger => gain √3/2.
  const LV = { I: [1, 0, 0], II: [0.5, S3, 0], III: [-0.5, S3, 0], aVR: [-0.75, -S3 / 2, 0], aVL: [0.75, -S3 / 2, 0], aVF: [0, S3, 0] };
  for (const k in CHEST) { const [a, e, g] = CHEST[k]; LV[k] = [Math.cos(rad(e)) * Math.cos(rad(a)) * g, Math.sin(rad(e)) * g, Math.cos(rad(e)) * Math.sin(rad(a)) * g]; }
  const proj = (v, l) => v[0] * l[0] + v[1] * l[1] + v[2] * l[2];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = a => { const m = Math.hypot(a[0], a[1], a[2]) || 1; return mul(a, 1 / m); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpV = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  function rng(seed) { // mulberry32
    let a = (seed >>> 0) || 1;
    return function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const U = (r, x) => Array.isArray(x) && x.length === 2 && typeof x[0] === 'number' ? x[0] + (x[1] - x[0]) * r() : x;
  const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
  const sample = (r, x) => (Array.isArray(x) && typeof x[0] === 'string') ? pick(r, x) : U(r, x);

  const PRESETS = {};
  function registerPresets(list) { for (const c of list) if (c && c.preset) PRESETS[c.id] = c.preset; return PRESETS; }

  const SPIKE = [0.9, 1.4, 0.5], RETRO = [-0.02, -0.11, 0.07], PECT = [0.05, -0.08, 0.05], PVC = [0.55, 0.75, -1.05], FLUT = norm([0.1, 1, -0.45]);
  const FOCI = [[0.06, 0.15, 0.05], [0.09, -0.05, -0.06], [-0.03, 0.12, 0.1], [0.12, 0.04, -0.1]];
  function frontal(axisDeg, mag, z) { const a = rad(axisDeg); return [Math.cos(a) * mag, Math.sin(a) * mag, z]; }

  function sampleNormal(r) {
    const p = { rate: U(r, [60, 95]), pr: U(r, [130, 190]), qrsDur: U(r, [80, 100]), axis: U(r, [10, 75]), qtc: U(r, [380, 420]),
      pDur: U(r, [85, 110]), pAmp: 1, prAdd: 0, tMult: 1, rMult: 1, tSym: false, tSigma: 0, sine: false,
      delta: 0, u: 0, stDisc: 0, convex: 0, st: [], stLead: {}, tAdd: [], tLead: {}, coved: {}, nec: null, jWave: {}, prDep: 0, tBi: {}, tPlus: {}, pSep: 0, set: {},
      qShape: { ic: 0.15, is: 0.05, mc: 0.45, ms: 0.12, tc: 0.78, ts: 0.07 }, vec: {} };
    p.qMag = U(r, [1.2, 1.6]);
    p.vec.qm = frontal(p.axis, p.qMag, 0.1);
    p.vec.qi = mul([-0.15, 0.05, 0.25], U(r, [0.7, 1.2]));
    p.vec.qt = mul([-0.1, -0.15, -0.9], U(r, [0.8, 1.1]));
    p.vec.t = frontal(p.axis + U(r, [-20, 15]), U(r, [0.28, 0.4]), 0.2 * U(r, [0.8, 1.3]));
    p.vec.pRA = [0.02, 0.10, 0.10]; p.vec.pLA = [0.09, 0.07, -0.07];
    return p;
  }

  const NUM = ['rate', 'pr', 'qrsDur', 'qtc', 'pDur', 'pAmp', 'prAdd', 'tMult', 'rMult', 'tSigma', 'delta', 'u', 'stDisc', 'convex', 'prDep', 'pSep'];
  const MAXK = { qrsDur: 1, pr: 1, qtc: 1, pDur: 1 }; // combined presets keep the larger value (RBBB+LAHB: RBBB width)
  function sampleVec(r, v) { // [x,y,z] | {dir,mag}
    if (Array.isArray(v)) return v.map(x => U(r, x));
    return mul(norm(v.dir), U(r, v.mag));
  }
  function applyMorph(p, m, r, t) {
    if (!m) return;
    for (const k of NUM) if (k in m) { const v = sample(r, m[k]), nv = lerp(p[k], v, t); p[k] = MAXK[k] && p.set[k] ? Math.max(p[k], nv) : nv; p.set[k] = 1; if (k === 'rate') p.rateSet = true; }
    if ('axis' in m && !(m.vectors && m.vectors.qm)) { p.axis = lerp(p.axis, U(r, m.axis), t); p.vec.qm = frontal(p.axis, p.qMag, p.vec.qm[2]); }
    if (m.tSym && t >= 0.5) p.tSym = true;
    if (m.sine && t >= 0.5) p.sine = true;
    if (m.qShape) for (const k in m.qShape) p.qShape[k] = lerp(p.qShape[k], U(r, m.qShape[k]), t);
    if (m.vectors) {
      const sc = U(r, m.vectors.scale || 1), rot = rad(U(r, m.vectors.rotate || 0));
      if (m.vectors.pvc) p.vec.pvc = sampleVec(r, m.vectors.pvc);
      for (const k of ['qi', 'qm', 'qt', 't', 'pRA', 'pLA']) if (m.vectors[k]) {
        let v = mul(sampleVec(r, m.vectors[k]), k[0] === 'q' ? sc : 1);
        if (k[0] === 'q' && rot) v = [v[0] * Math.cos(rot) - v[1] * Math.sin(rot), v[0] * Math.sin(rot) + v[1] * Math.cos(rot), v[2]];
        p.vec[k] = lerpV(p.vec[k], v, t);
      }
    }
    if (m.tDiscordant) { const d = norm(add(p.vec.qm, p.vec.qt)); p.vec.t = lerpV(p.vec.t, mul(d, -U(r, m.tDiscordant)), t); }
    if (m.st) for (const s of m.st) { const v = mul(sampleVec(r, s), t); if (s.limbOnly) v.limb = true; p.st.push(v); }
    if (m.stLead) for (const l in m.stLead) p.stLead[l] = (p.stLead[l] || 0) + U(r, m.stLead[l]) * t;
    if (m.tAdd) for (const s of m.tAdd) p.tAdd.push(mul(sampleVec(r, s), t));
    if (m.tLead) for (const l in m.tLead) p.tLead[l] = lerp(1, U(r, m.tLead[l]), t);
    if (m.coved) for (const l in m.coved) p.coved[l] = U(r, m.coved[l]) * t;
    if (m.jWave) for (const l in m.jWave) p.jWave[l] = U(r, m.jWave[l]) * t;
    if (m.tPlus) for (const l in m.tPlus) p.tPlus[l] = (p.tPlus[l] || 0) + U(r, m.tPlus[l]) * t;
    if (m.tBi) for (const l in m.tBi) p.tBi[l] = U(r, m.tBi[l]) * t;
    if (m.necrosis) p.nec = { dir: norm(m.necrosis.dir), q: U(r, m.necrosis.q) * t, rLoss: U(r, m.necrosis.rLoss) * t, w: m.necrosis.w || 0.11, c: m.necrosis.c || 0.28 };
  }
  /* Rhythm presets progress with the morph slider t:
     sinus rate lerps; Wenckebach appears at t ≥ 0.15 with PR increments × t; AF: P fades and f waves grow,
     the rhythm becomes AF at t ≥ 0.3 and R–R irregularity scales with t. All values are sampled first so the RNG stream is stable. */
  function applyRhythm(rh, R, r, t, p) {
    if (!R) return false;
    let set = false;
    if (R.atrial) {
      const type = R.atrial.type || 'sinus', rate = R.atrial.rate ? U(r, R.atrial.rate) : rh.atrial.rate;
      const fAmp = U(r, R.atrial.fAmp || [0.03, 0.07]), aRate = U(r, R.atrial.atrialRate || [350, 600]);
      if (type === 'af') {
        rh.fAmp = fAmp * t;
        if (t >= 0.3) { rh.atrial = { type: 'af', rate, atrialRate: aRate }; if (R.atrial.minRR) rh.atrial.minRR = R.atrial.minRR; rh.irr = t; set = true; }
        else if (p) p.pAmp *= 1 - t / 0.3;
      } else if (type === 'sinus') { if (t > 0) { rh.atrial = { type, rate: lerp(rh.atrial.rate, rate, t) }; set = true; } }
      else {
        const o = { type, rate };
        for (const k of ['atrialRate', 'rp', 'ratio', 'afEnd', 'pause', 'escRate', 'runAt', 'runLen', 'minRR', 'foci', 'amp']) if (k in R.atrial) o[k] = sample(r, R.atrial[k]);
        if (type === 'flutter') o.fAmp = U(r, R.atrial.fAmp || [0.12, 0.2]);
        if (R.atrial.preex) o.preex = R.atrial.preex;
        if (type === 'mat' && t < 1) o.rate = lerp(rh.atrial.rate, rate, t);
        if (t >= 0.3) { rh.atrial = o; set = true; if (type === 'sss') rh.fAmp = fAmp; } else if (p && type !== 'flutter' && type !== 'mat') p.pAmp *= 1 - t / 0.3;
      }
    }
    if (R.ectopy) { const e = { type: R.ectopy.type, every: Math.round(U(r, R.ectopy.every || [3, 5])), coupling: U(r, R.ectopy.coupling || [0.6, 0.72]) }; if (t >= 0.3) { rh.ectopy = e; set = true; } }
    if (R.pace) { const e = { mode: R.pace.mode, rate: U(r, R.pace.rate || [60, 70]), av: U(r, R.pace.av || [140, 170]) }; rh.pace = e; set = true; }
    if (R.adenosine) rh.adeno = R.adenosine;
    if (R.av) {
      const a = R.av, o = { mode: a.mode, site: a.site };
      if (a.pr0) o.pr0 = U(r, a.pr0);
      if (a.pr) o.pr = U(r, a.pr);
      if (a.increments) o.inc = a.increments.map(x => U(r, x));
      if (a.ratio) o.ratio = sample(r, a.ratio);
      if (a.escRate) o.escRate = U(r, a.escRate);
      o.escWide = a.escWide !== false;
      const basePr = rh.av.pr;
      if (o.mode === 'wenckebach' || o.mode === 'mobitz2') {
        if (t >= 0.15) { if (o.pr0 != null) o.pr0 = lerp(basePr, o.pr0, t); if (o.inc) o.inc = o.inc.map(x => x * t); rh.av = o; set = true; }
      } else if (t >= 0.5 || o.mode === 'normal') { rh.av = o; set = true; }
    }
    return set;
  }

  // ---------- rhythm scheduler ----------
  /* AF: chaotic atrial impulses (350–600/min) bombard an AV node whose refractory period is prolonged by
     concealed (blocked but partly penetrating) impulses. The refractory period is calibrated so the mean
     ventricular rate matches the preset. Long–short sequences can conduct aberrantly (Ashman). */
  function afSchedule(rh, r, dur) {
    const seed0 = Math.floor(r() * 4294967295), A = [];
    { const ra = rng(seed0); for (let t = -3; t < dur; t += 60 / rh.atrial.atrialRate * (0.55 + 0.9 * ra())) A.push(t); }
    const target = 60 / rh.atrial.rate;
    function run(erp) {
      const rr = rng(seed0 + 1), out = []; let last = -10, ref = erp;
      for (const ta of A) {
        const rec = ta - last;
        if (rec > ref && rr() < Math.min(1, 0.06 + (rec - ref) / (1.5 * erp))) {
          out.push({ ta, conducted: true, delay: 0.07 + 0.09 * Math.exp(-(rec - ref) / 0.15) });
          last = ta; ref = erp * (0.7 + 0.6 * rr());
        } else {
          out.push({ ta, conducted: false });
          if (rec > 0.5 * ref) ref += 0.12 * erp * rr(); // concealed conduction extends refractoriness
        }
      }
      return out;
    }
    let erp = target * 0.6, ev;
    for (let i = 0; i < 8; i++) {
      ev = run(erp);
      const c = ev.filter(e => e.conducted && e.ta > 0);
      const m = c.length > 1 ? (c[c.length - 1].ta - c[0].ta) / (c.length - 1) : target;
      erp *= Math.pow(target / m, 0.9);
    }
    const irr = rh.irr == null ? 1 : rh.irr, beats = [], segs = [];
    const cond = ev.filter(e => e.conducted).map(e => ({ ta: e.ta, q: e.ta + e.delay, delay: e.delay }));
    const rrs = []; for (let i = 1; i < cond.length; i++) rrs.push(cond[i].q - cond[i - 1].q);
    const mean = rrs.reduce((a, x) => a + x, 0) / (rrs.length || 1);
    let q = cond.length ? cond[0].q : 0;
    const ra = rng(seed0 + 2);
    for (let i = 0; i < cond.length; i++) {
      if (i) q += Math.max(rh.atrial.minRR || 0.3, mean + (rrs[i - 1] - mean) * irr);
      if (q < 0.05 || q >= dur) continue;
      const prev = i > 1 ? rrs[i - 2] : mean, cur = i ? rrs[i - 1] : mean;
      const aberrant = irr > 0.8 && prev > 1.3 * mean && cur < 0.7 * mean && ra() < 0.6;
      const ad = rh.adeno; if (ad && q > ad[0] && q < ad[1]) continue;
      const b = { p: null, q, pr: null, conducted: true, aberrant: aberrant && !rh.atrial.preex };
      if (b.aberrant) { b.abDeg = 0.35 + 0.65 * ra(); b.abType = ra() < 0.15 ? 'L' : 'R'; } // incomplete → complete; mostly RBBB-type (longer RBB refractoriness)
      if (rh.atrial.preex) b.preex = 0.15 + 0.85 * ra();
      beats.push(b);
      segs.push({ row: 'AV', t0: q - cond[i].delay, t1: q }, { row: 'V', t0: q, t1: q + 0.06 });
    }
    const conductedTa = new Set(cond.map(c => c.ta));
    for (const e of ev) if (e.ta >= 0 && e.ta < dur) {
      segs.push({ row: 'A', t0: e.ta, t1: e.ta + 0.035, chaos: true });
      if (!conductedTa.has(e.ta)) segs.push({ row: 'AV', t0: e.ta + 0.035, t1: e.ta + 0.07, blocked: true, small: true });
    }
    return { beats, segs };
  }
  // Re-entry SVT (AVNRT / AVRT): ventricles at a fixed cycle, retrograde P at RP after QRS onset. Adenosine terminates it (AV-node dependent).
  function svtSchedule(rh, r, dur, beats, segs, V) {
    const rr = 60 / rh.atrial.rate, rp = (rh.atrial.rp || 30) / 1000, ad = rh.adeno;
    let t = 0.15 + r() * rr;
    for (; t < dur; t += rr) {
      if (ad && t > ad[0]) break;
      beats.push({ p: t + rp, q: t, pr: null, conducted: true, retro: true });
      segs.push({ row: 'V', t0: t, t1: t + 0.06 }, { row: 'AV', t0: t, t1: t + rp }, { row: 'A', t0: t + rp, t1: t + rp + 0.05 });
    }
    if (ad) for (let s = ad[1]; s < dur; s += 60 / 72) { const q = s + 0.16; beats.push({ p: s, q, pr: 160, conducted: true, sinusAfter: true }); segs.push({ row: 'A', t0: s, t1: s + 0.06 }, { row: 'AV', t0: s + 0.06, t1: q }); V(q); }
  }
  function schedule(rh, r, dur) {
    const type = rh.atrial.type;
    if (type === 'af' && !rh.pace) return afSchedule(rh, r, dur);
    const beats = [], segs = [], ad = rh.adeno, blockedAd = t => ad && t > ad[0] && t < ad[1];
    const V = (tq) => segs.push({ row: 'V', t0: tq, t1: tq + 0.06 });
    if (type === 'vf') return { beats, segs };
    if (type === 'svt') { svtSchedule(rh, r, dur, beats, segs, V); return { beats, segs }; }
    if (type === 'sss') { // fast AF → sinus pause (overdrive suppression, long SNRT) → slow sinus
      const end = rh.atrial.afEnd || 4, a = afSchedule({ atrial: { type: 'af', rate: rh.atrial.rate, atrialRate: 450 }, irr: 1 }, r, end);
      a.beats.forEach(b => { b.afPart = true; }); beats.push(...a.beats); segs.push(...a.segs);
      const last = a.beats.length ? a.beats[a.beats.length - 1].q : end, pp = 60 / (rh.atrial.escRate || 48);
      for (let t = last + (rh.atrial.pause || 3); t < dur; t += pp) { const q = t + 0.17; if (q < dur) { beats.push({ p: t, q, pr: 170, conducted: true }); segs.push({ row: 'A', t0: t, t1: t + 0.06 }, { row: 'AV', t0: t + 0.06, t1: q }); V(q); } }
      rh.fEnd = last + 0.1;
      return { beats, segs };
    }
    if (type === 'flutter') { // macro re-entry ~300/min; fixed FR interval; ratio 2:1 / 4:1 / variable
      const ff = 60 / (rh.atrial.atrialRate || 300), fr = 0.24 + 0.04 * r(), F = [];
      for (let t = -ff * r(); t < dur; t += ff) F.push(t);
      rh.fTimes = F; rh.ff = ff;
      const pat = rh.atrial.ratio === 'variable' ? null : parseInt(rh.atrial.ratio || '2', 10);
      let i = Math.floor(r() * 2);
      while (i < F.length) {
        const ta = F[i], q = ta + fr;
        if (ta >= 0 && q < dur && !blockedAd(q)) { beats.push({ p: null, q, pr: null, conducted: true, flutter: true }); segs.push({ row: 'AV', t0: ta + 0.03, t1: q }); V(q); }
        const step = pat || [2, 2, 3, 4, 2, 4, 3][Math.floor(r() * 7)];
        for (let k = 1; k < step; k++) if (F[i + k] >= 0) segs.push({ row: 'AV', t0: F[i + k] + 0.03, t1: F[i + k] + 0.09, blocked: true, small: true });
        i += blockedAd(q) ? 1 : step;
      }
      for (const t of F) if (t >= 0) segs.push({ row: 'A', t0: t, t1: t + ff * 0.8, chaos: true });
      return { beats, segs };
    }
    if (type === 'tdp') { // sinus with long QT → PVC on the T (R-on-T) → polymorphic run → spontaneous end
      const pp = 60 / rh.atrial.rate, pr = rh.av.pr / 1000; let t = 0.2 + r() * 0.3, k = 0;
      const runAt = rh.atrial.runAt || 3.5, runLen = rh.atrial.runLen || 4, rr = 60 / (rh.atrial.escRate || 230);
      for (; t + pr < runAt; t += pp) { beats.push({ p: t, q: t + pr, pr: pr * 1000, conducted: true }); segs.push({ row: 'A', t0: t, t1: t + 0.06 }, { row: 'AV', t0: t + 0.06, t1: t + pr }); V(t + pr); }
      const lastQ = beats.length ? beats[beats.length - 1].q : 0;
      let q = lastQ + 0.42;
      for (; q < Math.min(dur, runAt + runLen); q += rr * (0.9 + 0.2 * r())) { beats.push({ p: null, q, pr: null, conducted: false, poly: k++ }); V(q); }
      for (let s = q + 1.2; s + pr < dur; s += pp) { beats.push({ p: s, q: s + pr, pr: pr * 1000, conducted: true }); V(s + pr); }
      return { beats, segs };
    }
    const pp = 60 / rh.atrial.rate, av = rh.av, pace = rh.pace, ect = rh.ectopy;
    if (pace && pace.mode === 'V') { // VVI: spike → wide paced QRS at the programmed rate
      for (let t = 0.2 + r() * 0.4; t < dur; t += 60 / pace.rate) { beats.push({ p: null, q: t, pr: null, conducted: true, spikeV: true }); V(t); }
      return { beats, segs };
    }
    const n = (av.mode === 'wenckebach' || av.mode === 'mobitz2') ? parseInt(av.ratio, 10) : 0, nc = n ? parseInt(String(av.ratio).split(':')[1] || n - 1, 10) : 0;
    let phase = n ? Math.floor(r() * n) : 0, cnt = Math.floor(r() * 3), lastQ = null, skipNext = false;
    const mat = type === 'mat', foci = rh.atrial.foci || 3, prF = [140, 175, 125, 195, 160];
    const ppOf = () => pace ? 60 / pace.rate : mat ? pp * (0.72 + 0.56 * r()) : pp * (1 + (r() - 0.5) * 0.03);
    for (let t = 0.1 + r() * 0.5; t < dur; t += ppOf()) {
      if (ect && lastQ != null && ++cnt % ect.every === 0) {
        if (ect.type === 'pac') { // early P of a different shape; it enters and resets the SA node
          const pe = t - pp + ect.coupling * pp, q = pe + av.pr / 1000 + 0.02;
          beats.push({ p: pe, q, pr: av.pr + 20, conducted: true, ect: true }); segs.push({ row: 'A', t0: pe, t1: pe + 0.06 }, { row: 'AV', t0: pe + 0.06, t1: q }); V(q);
          t = pe + pp; lastQ = q;
        } else { // PVC: the sinus P continues; the next one meets refractory ventricles → fully compensatory pause
          const q = lastQ + ect.coupling * pp; beats.push({ p: null, q, pr: null, conducted: false, pvc: true }); V(q); skipNext = true;
        }
      }
      let pr = null, cond = true, focus;
      if (mat) focus = Math.floor(r() * foci);
      if (skipNext) { cond = false; skipNext = false; }
      else if (rh.avModel) { const x = rh.avModel.step(t); cond = x.cond; pr = x.pr; }
      else if (av.mode === 'wenckebach') { const k = phase % n; if (k === n - 1) cond = false; else { pr = av.pr0; for (let i = 0; i < k; i++) pr += av.inc[Math.min(i, av.inc.length - 1)]; } phase++; }
      else if (av.mode === 'mobitz2') { if (phase % n >= nc) cond = false; else pr = av.pr; phase++; }
      else if (av.mode === 'dissociation') cond = false;
      else pr = pace && pace.mode === 'D' ? pace.av : mat ? prF[focus] : av.pr;
      if (cond && blockedAd(t + pr / 1000)) { cond = false; pr = null; }
      const tq = cond ? t + pr / 1000 : null;
      const b = { p: t, q: tq, pr, conducted: cond };
      if (mat) b.focus = focus;
      if (pace) { b.spikeA = true; if (pace.mode === 'D' && cond) b.spikeV = true; }
      beats.push(b); if (cond) lastQ = tq;
      segs.push({ row: 'SA', t0: t - 0.03, t1: t - 0.03 }, { row: 'A', t0: t, t1: t + 0.06 });
      if (cond) { segs.push({ row: 'AV', t0: t + 0.06, t1: tq }); V(tq); }
      else segs.push({ row: 'AV', t0: t + 0.06, t1: t + 0.13, blocked: true });
    }
    if (av.mode === 'dissociation') {
      let esc = av.escRate || 40; { const e0 = esc; for (let k = 1; k < 9; k++) { const x = rh.atrial.rate > esc ? rh.atrial.rate / esc : esc / rh.atrial.rate; if (Math.abs(x - Math.round(x)) > 0.22) break; esc = e0 * (1 + (k % 2 ? 1 : -1) * 0.03 * Math.ceil(k / 2)); } } // avoid isorhythmic look-alike
      const er = 60 / esc;
      for (let t = 0.3 + r() * er; t < dur; t += er) { beats.push({ p: null, q: t, pr: null, conducted: false, escape: true, escWide: av.escWide !== false }); V(t); }
    }
    beats.sort((a, b) => (a.q ?? a.p) - (b.q ?? b.p));
    return { beats, segs };
  }

  /* AF f waves: several independent re-entrant wavelets, each a 3-D dipole whose direction drifts and whose frequency (4–9 Hz) wanders,
     projected onto every lead. Wavelets start near the right atrium (rightward/anterior), so V1 shows the coarsest waves; the waveform
     differs from lead to lead and never repeats exactly. */
  function fWaves(r, n, fs, amp) {
    const K = 4, W = [];
    for (let k = 0; k < K; k++) W.push({ d0: norm([-0.3 + 1.2 * (r() - 0.5), 0.7 + 1.0 * (r() - 0.5), 0.8 + 0.8 * (r() - 0.5)]), f: 4.5 + 4 * r(), ph: 6.283 * r(), drift: 0.4 + 0.6 * r(), dph: 6.283 * r(), a: 0.5 + 0.5 * r(), am: 0.2 + 0.6 * r() });
    const out = {}; for (const l of ALL) out[l] = new Float32Array(n);
    const proj3 = (v, l) => proj(v, LV[l]) * (l === 'V1' || l === 'V4R' ? 1.35 : l[0] === 'V' ? 0.8 : 1);
    let wf = W.map(w => w.f);
    for (let i = 0; i < n; i++) {
      const t = i / fs;
      for (let k = 0; k < K; k++) {
        const w = W[k]; if (i % 25 === 0) wf[k] = Math.max(4, Math.min(9.5, wf[k] + (r() - 0.5) * 0.35)); w.ph += 6.283 * wf[k] / fs;
        const ang = w.drift * Math.sin(6.283 * 0.25 * t + w.dph), c = Math.cos(ang), s2 = Math.sin(ang);
        const dir = [w.d0[0] * c - w.d0[2] * s2, w.d0[1] + 0.3 * s2, w.d0[0] * s2 + w.d0[2] * c];
        const v = amp * w.a * (1 + w.am * Math.sin(6.283 * 0.3 * t + w.dph)) * Math.sin(w.ph) / K * 1.6;
        for (const l of ALL) out[l][i] += v * proj3(dir, l);
      }
    }
    return out;
  }
  // ---------- synthesis ----------
  function addGauss(out, fs, n, c, s, amps, sr) { // amps: per-lead peak; sr = right sigma (asymmetric)
    const s2 = sr || s, i0 = Math.max(0, Math.floor((c - 4 * s) * fs)), i1 = Math.min(n - 1, Math.ceil((c + 4 * s2) * fs));
    for (let i = i0; i <= i1; i++) {
      const x = i / fs - c, sg = x < 0 ? s : s2, g = Math.exp(-0.5 * x * x / (sg * sg));
      for (const l in amps) out[l][i] += amps[l] * g;
    }
  }
  const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  function ampsOf(v, k, extra) { const a = {}; for (const l of ALL) a[l] = proj(v, LV[l]) * k * (extra ? (extra[l] ?? 1) : 1); return a; }

  function synth(p, beats, rh, dur, fs, r) {
    const n = Math.round(dur * fs), out = {};
    for (const l of ALL) out[l] = new Float32Array(n);
    const qbeats = beats.filter(b => b.q != null);
    let meanRR = 60 / rh.atrial.rate;
    if (qbeats.length > 2) meanRR = (qbeats[qbeats.length - 1].q - qbeats[0].q) / (qbeats.length - 1);
    const pd = p.pDur / 1000, d = p.qrsDur / 1000, sh = p.qShape, rm = p.rMult;
    let qm = p.vec.qm, qt = p.vec.qt, qiN = p.vec.qi;
    if (p.nec) { const k = p.nec.rLoss, dv = p.nec.dir; qm = add(qm, mul(dv, -Math.max(0, dot(qm, dv)) * k)); qt = add(qt, mul(dv, -Math.max(0, dot(qt, dv)) * k)); if (p.nec.w > 0.12) qiN = add(p.vec.qi, mul(dv, -Math.max(0, dot(p.vec.qi, dv)) * k)); }
    const stV = p.st.filter(v => !v.limb).reduce(add, [0, 0, 0]), stL = p.st.filter(v => v.limb).reduce(add, [0, 0, 0]);
    const qmt = add(qm, qt);
    const stOff = {};
    for (const l of ALL) stOff[l] = proj(stV, LV[l]) + (l[0] === 'V' ? 0 : proj(stL, LV[l])) + (p.stLead[l] || 0) - p.stDisc * proj(qmt, LV[l]) * rm;
    const tVec = p.tAdd.reduce(add, mul(p.vec.t, p.tMult));
    const rs = Math.max(0.7, Math.min(1.15, Math.sqrt(meanRR))); // repolarization shortens at faster rates
    const QT = p.qtc / 1000 * Math.sqrt(meanRR);
    // a broad symmetric T (Wellens B, apical HCM) is narrowed to fit inside the preset's QT: otherwise the J + 3.4σ floor
    // below pushes the T end out and every such tracing shows a long QTc that the preset never asked for
    const sym = p.tSym ? (p.sine ? p.tSigma / 1000 : Math.min(p.tSigma / 1000, Math.max(0.03, (QT - d - 0.035) / 5.85))) : 0;
    const sl = p.tSym ? sym : 0.06 * rs, sr = p.tSym ? sym : 0.04 * rs;
    const pDir = norm(add(p.vec.pRA, p.vec.pLA)), spike = t0 => addGauss(out, fs, n, t0, 0.0012, ampsOf(SPIKE, 1));
    for (const b of beats) {
      if (b.spikeA && b.p != null) spike(b.p - 0.004);
      if (b.p != null && (p.pAmp > 0.001 || b.retro)) {
        let ra = p.vec.pRA, la = p.vec.pLA, k = p.pAmp;
        if (b.retro) { ra = RETRO; la = mul(RETRO, 0.4); k = 1; }
        else if (b.ect) { ra = PECT; la = mul(PECT, 0.5); }
        else if (b.focus != null) { ra = FOCI[b.focus % FOCI.length]; la = mul(ra, 0.5); }
        const sep = p.pSep || 0;
        addGauss(out, fs, n, b.p + (0.35 - 0.5 * sep) * pd, pd / (6.5 + 6 * sep), ampsOf(ra, k));
        addGauss(out, fs, n, b.p + (0.62 + 0.5 * sep) * pd, pd / (6 + 6 * sep), ampsOf(la, k));
        if (p.prDep > 0 && b.q != null && !b.retro) { // atrial repolarisation / epicardial atrial injury: PR segment depressed (aVR elevated)
          const a0 = b.p + pd, a1 = b.q, amps = ampsOf(pDir, -p.prDep);
          for (let i = Math.max(0, Math.floor(a0 * fs)); i <= Math.min(n - 1, Math.ceil(a1 * fs)); i++) { const w = smooth((i / fs - a0) / 0.02) * (1 - smooth((i / fs - a1 + 0.01) / 0.01)); for (const l of ALL) out[l][i] += amps[l] * w; }
        }
      }
      if (b.q == null) continue;
      const q = b.q;
      if (b.spikeV) spike(q - 0.003);
      if (b.pvc || b.poly != null) { // ectopic ventricular beat: cell-to-cell, wide, bizarre, discordant T
        let v = p.vec.pvc || PVC, dd = 0.15;
        if (b.poly != null) { const a = b.poly * 0.5, env = 0.3 + 0.7 * Math.abs(Math.sin(Math.PI * b.poly / 9)); v = mul([1.3 * Math.cos(a), 1.1 * Math.sin(a), 0.7 * Math.cos(0.7 * a)], env); dd = 0.13; }
        addGauss(out, fs, n, q + 0.38 * dd, 0.2 * dd, ampsOf(v, 1));
        addGauss(out, fs, n, q + 0.8 * dd, 0.14 * dd, ampsOf(v, -0.45));
        addGauss(out, fs, n, q + dd + (b.poly != null ? 0.05 : 0.17), b.poly != null ? 0.035 : 0.06, ampsOf(v, -0.3), b.poly != null ? 0.03 : 0.045);
        continue;
      }
      const pre = b.preex != null ? b.preex : null;
      let dd = b.escape && b.escWide !== false ? Math.max(d, 0.14) : b.aberrant ? Math.max(d, lerp(0.1, 0.14, b.abDeg ?? 1)) : d;
      if (pre != null) dd = lerp(d, 0.17, pre);
      const dl = pre != null ? Math.max(p.delta, 1.2) * pre : p.delta;
      if (dl > 0) addGauss(out, fs, n, q + 0.25 * dd, 0.03 + (pre != null ? 0.02 * pre : 0), ampsOf(qm, 0.3 * dl));
      addGauss(out, fs, n, q + sh.ic * dd, sh.is * dd, ampsOf(qiN, 1));
      if (p.nec && p.nec.q > 0) addGauss(out, fs, n, q + p.nec.c * dd, p.nec.w * dd, ampsOf(p.nec.dir, -p.nec.q));
      addGauss(out, fs, n, q + sh.mc * dd, sh.ms * dd, ampsOf(qm, rm));
      addGauss(out, fs, n, q + sh.tc * dd, sh.ts * dd, ampsOf(qt, rm));
      if (b.aberrant) addGauss(out, fs, n, q + 0.86 * dd, 0.06 * dd, ampsOf(b.abType === 'L' ? [0.6, 0.1, -0.55] : [-0.5, 0.05, 0.6], b.abDeg ?? 1)); // Ashman: terminal R′ (RBBB-type) or LBBB-type, graded
      const J = q + dd;
      const tp = p.sine ? q + 0.85 * dd + 0.4 * sl : Math.max(q + QT - 2.45 * sr, J + (p.tSym ? 3.4 * sl + 0.035 : dd >= 0.11 ? 2.45 * sl + 0.04 : 2.0 * sl + 0.02));
      const te = tp + 2.45 * sr;
      const ta = ampsOf(tVec, 1, p.tLead); for (const l in p.tPlus) ta[l] += p.tPlus[l];
      addGauss(out, fs, n, tp, sl, ta, sr);
      if (p.u > 0) addGauss(out, fs, n, te + 0.07, 0.035, ampsOf(p.vec.t, p.u));
      for (const l in p.jWave) addGauss({ [l]: out[l] }, fs, n, J + 0.004, 0.009, { [l]: p.jWave[l] });
      for (const l in p.tBi) addGauss({ [l]: out[l] }, fs, n, tp + 1.7 * sr, 0.045, { [l]: -p.tBi[l] }); // terminal negative T (Wellens A)
      // injury current: ST/J offset plateau from late QRS to T end; convex = dome (tombstone) bulging above the straight ST
      const s0 = q + 0.85 * dd, i0 = Math.max(0, Math.floor(s0 * fs)), i1 = Math.min(n - 1, Math.ceil(te * fs));
      for (let i = i0; i <= i1; i++) {
        const t = i / fs; let w = smooth((t - s0) / (0.15 * dd)) * (1 - smooth((t - tp) / (te - tp)));
        if (p.convex > 0 && t > J && t < te) { const sn = Math.sin(Math.PI * (t - J) / (te - J)); w *= 1 + p.convex * sn * sn; }
        for (const l of ALL) if (stOff[l]) out[l][i] += stOff[l] * w;
        for (const l in p.coved) { const x = t - J; if (x > 0) out[l][i] += p.coved[l] * Math.exp(-x / 0.09) * smooth(x / 0.01); }
      }
    }
    if (rh.atrial.type === 'flutter' && rh.fTimes) { // sawtooth F waves: slow downslope, sharp return; negative in II/III/aVF, positive in V1
      const F0 = rh.fTimes[0], ff = rh.ff, A = rh.atrial.fAmp || 0.15, amps = ampsOf(FLUT, A);
      for (let i = 0; i < n; i++) { const ph = (((i / fs - F0) / ff) % 1 + 1) % 1, sv = (ph < 0.75 ? -ph / 0.75 : -1 + (ph - 0.75) / 0.25) + 0.5; for (const l of ALL) out[l][i] += amps[l] * sv; }
    }
    if (rh.atrial.type === 'vf') { // chaotic, no organised QRS
      const comps = [0, 1, 2, 3].map(() => ({ f: U(r, [3.5, 7.5]), ph: r() * 6.283, v: [r() - 0.5, r() - 0.3, r() - 0.5].map(x => x * 0.9), m: U(r, [0.15, 0.5]) }));
      for (let i = 0; i < n; i++) { const t = i / fs; let v = [0, 0, 0]; for (const c of comps) v = add(v, mul(c.v, Math.sin(6.283 * c.f * t + c.ph) * (0.75 + 0.25 * Math.sin(6.283 * c.m * t + c.ph)))); for (const l of ALL) out[l][i] += proj(v, LV[l]); }
    }
    if (rh.fAmp > 0) { const F = fWaves(r, n, fs, rh.fAmp); for (const l of ALL) { const x = F[l], o2 = out[l]; for (let i = 0; i < n; i++) o2[i] += x[i] * (rh.fEnd ? 1 - smooth((i / fs - rh.fEnd) / 0.05) : 1); } }
    return out;
  }

  function addNoise(out, level, r, fs) {
    if (!(level > 0)) return;
    const n = out.II.length, wf = U(r, [0.15, 0.35]), wph = r() * 6.283, gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.283 * r());
    for (const l of ALL) {
      const x = out[l], wa = 0.15 * level * U(r, [0.5, 1]), lp = r() * 6.283; let e = 0;
      for (let i = 0; i < n; i++) {
        const t = i / fs; e = 0.6 * e + 0.4 * gauss();
        x[i] += wa * Math.sin(6.283 * wf * t + wph + lp * 0.3) + 0.025 * level * e + 0.008 * level * Math.sin(6.283 * 50 * t);
      }
    }
  }

  /* Autonomic interventions (BR p.3, HS p.78–80): exercise / atropine speed the sinus and improve AV-NODE conduction
     but WORSEN infra-nodal block (more impulses reach refractory His–Purkinje); vagal manoeuvres do the opposite. */
  /* Physiological AV conduction under autonomic tone (used when generate({autonomic}) is set).
     AV node: recovery curve AH(RP) = AHmin + A·e^(−(RP−ERP)/τ), blocked if RP < ERP; vagal tone lengthens ERP/AH, atropine/exercise shorten them.
     His–Purkinje (infra-nodal): all-or-none; refractoriness is NOT under vagal control but rises with rate (diseased tissue) and with
     consecutive conducted beats (fatigue), so a faster sinus rate (atropine/exercise) means MORE block and a slower one (vagal) less. */
  function avModel(rh, tone, basePP) {
    const av = rh.av, infra = av.site === 'his-purkinje', PP = 60 / rh.atrial.rate, PA = 0.04, HV = infra ? 0.06 : 0.045;
    const n = av.mode === 'wenckebach' || av.mode === 'mobitz2' ? parseInt(av.ratio, 10) || 3 : 0;
    const prB = (av.mode === 'wenckebach' ? av.pr0 : av.pr) || 170;
    const nodeErp0 = infra || !n ? 0.3 * basePP : n === 2 ? 1.15 * basePP : 0.75 * basePP;
    const ah0 = Math.max(0.05, prB / 1000 - PA - HV - (n && !infra ? 0.02 : 0));
    const node = { erp: nodeErp0 * (tone < 0 ? 0.35 : tone > 0 ? 1.7 : 1), ahMin: ah0 * (1 + 0.3 * tone), A: (n && !infra ? 0.25 : 0.04) * (1 + 0.5 * tone), tau: 0.1 };
    const d = 0.06 * basePP, hpE0 = infra ? (basePP - d * (Math.max(2, n) - 1) + d / 2) * Math.pow(basePP / PP, 1.2) : 0;
    let lastExit = -9, lastHis = -9, consec = 0;
    return { tone, infra, node, step(t) {
      const arrive = t + PA, RP = arrive - lastExit;
      if (RP < node.erp) return { cond: false, pr: null, site: 'node' };
      const AH = node.ahMin + node.A * Math.exp(-(RP - node.erp) / node.tau), his = arrive + AH;
      if (infra) { const erp = hpE0 + d * consec * Math.pow(basePP / PP, 2); if (his - lastHis < erp) { lastExit = his; consec = 0; return { cond: false, pr: null, site: 'his' }; } consec++; lastHis = his; }
      lastExit = his; return { cond: true, pr: Math.round((PA + AH + HV) * 1000) };
    } };
  }
  function autonomic(rh, kind) {
    if (['wenckebach', 'mobitz2', 'normal'].includes(rh.av.mode)) {
      const basePP = 60 / rh.atrial.rate, up = kind === 'exercise' || kind === 'atropine';
      rh.atrial.rate = up ? Math.min(135, Math.max(100, rh.atrial.rate * 1.45)) : Math.max(42, rh.atrial.rate * 0.75);
      rh.avModel = avModel(rh, up ? -1 : 1, basePP); return;
    }
    return autonomicRules(rh, kind);
  }
  function autonomicRules(rh, kind) {
    const up = kind === 'exercise' || kind === 'atropine', av = rh.av;
    rh.atrial.rate = up ? Math.min(135, Math.max(100, rh.atrial.rate * 1.45)) : Math.max(42, rh.atrial.rate * 0.75);
    const infra = av.site === 'his-purkinje';
    const ratio = r => { const [a, b] = String(r).split(':').map(Number); return { a, b: b || a - 1 }; };
    if (av.mode === 'wenckebach') {
      if (up) rh.av = { mode: 'normal', pr: Math.max(140, (av.pr0 || 180) * 0.9), site: av.site };
      else { av.ratio = '3:2'; av.inc = (av.inc || [80]).map(x => x * 1.4); av.pr0 = (av.pr0 || 180) * 1.1; }
    } else if (av.mode === 'mobitz2') {
      const { a, b } = ratio(av.ratio);
      if (infra) {
        if (up) av.ratio = a === 2 ? '3:1' : '2:1'; else rh.av = { mode: 'normal', pr: av.pr, site: av.site };
      } else if (up) rh.av = { mode: 'normal', pr: Math.max(150, av.pr * 0.85), site: av.site };
      else av.ratio = a === 2 ? '3:1' : '2:1';
    } else if (av.mode === 'normal' && av.pr) av.pr = up ? Math.max(110, av.pr * 0.85) : av.pr * 1.1;
  }

  /* generate({conditions:[id|{id,stage,variant}], seed, dur, morph(0..1), noise(0..1), normalMorph, beats, segs}) */
  function generate(o) {
    o = o || {};
    const seed = o.seed == null ? 1 : o.seed, dur = o.dur || 10, fs = FS;
    let { p, rh, conds, list } = build(o);
    if (o.blend && o.blend.conditions) { const B = build(Object.assign({}, o, { conditions: o.blend.conditions, blend: null })), f = Math.max(0, Math.min(1, o.blend.f || 0)); p = blendP(p, B.p, f); rh = blendRh(rh, B.rh, f); }
    const sch = o.beats ? { beats: o.beats, segs: o.segs || [] } : schedule(rh, rng(seed * 7 + 3), dur);
    const leads = synth(p, sch.beats, rh, dur, fs, rng(seed * 13 + 5));
    if (o.noise) addNoise(leads, o.noise, rng(seed * 17 + 11), fs);
    return { fs, dur, leads, beats: sch.beats, ladder: { rows: ['SA', 'A', 'AV', 'V'], segs: sch.segs }, params: p, rhythm: rh, conditions: conds, expanded: list, seed };
  }
  /* Look-alike morph: interpolate every morphology parameter (numbers, dipole vectors, ST/T offsets, necrosis) and the rhythm
     (rates, PR; the rhythm type switches at f = 0.5), then regenerate on the same synthetic patient. */
  const lerpNum = (a, b, f) => a + (b - a) * f;
  function blendObj(a, b, f, dflt) { const o = {}; for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) o[k] = lerpNum((a || {})[k] ?? dflt, (b || {})[k] ?? dflt, f); return o; }
  const scaleList = (L, k) => L.map(v => { const w = mul(v, k); if (v.limb) w.limb = true; return w; });
  function blendP(A, B, f) {
    const p = Object.assign({}, f < 0.5 ? A : B);
    for (const k of NUM.concat(['axis', 'qMag', 'tSigma'])) if (typeof A[k] === 'number' && typeof B[k] === 'number') p[k] = lerpNum(A[k], B[k], f);
    p.vec = {}; for (const k of new Set([...Object.keys(A.vec), ...Object.keys(B.vec)])) p.vec[k] = A.vec[k] && B.vec[k] ? lerpV(A.vec[k], B.vec[k], f) : (A.vec[k] || B.vec[k]);
    p.qShape = blendObj(A.qShape, B.qShape, f, 0);
    p.st = scaleList(A.st, 1 - f).concat(scaleList(B.st, f)); p.tAdd = scaleList(A.tAdd, 1 - f).concat(scaleList(B.tAdd, f));
    for (const k of ['stLead', 'coved', 'jWave', 'tPlus', 'tBi']) p[k] = blendObj(A[k], B[k], f, 0);
    p.tLead = blendObj(A.tLead, B.tLead, f, 1);
    const na = A.nec, nb = B.nec;
    p.nec = na || nb ? { dir: (f < 0.5 ? na || nb : nb || na).dir, q: lerpNum(na ? na.q : 0, nb ? nb.q : 0, f), rLoss: lerpNum(na ? na.rLoss : 0, nb ? nb.rLoss : 0, f), w: lerpNum((na || nb).w, (nb || na).w, f), c: lerpNum((na || nb).c, (nb || na).c, f) } : null;
    p.tSym = f < 0.5 ? A.tSym : B.tSym; p.sine = f < 0.5 ? A.sine : B.sine;
    return p;
  }
  function blendRh(A, B, f) {
    const r = JSON.parse(JSON.stringify(f < 0.5 ? A : B)), o = f < 0.5 ? B : A;
    if (A.atrial.rate && B.atrial.rate) r.atrial.rate = lerpNum(A.atrial.rate, B.atrial.rate, f);
    if (A.av.pr && B.av.pr && A.av.mode === B.av.mode) r.av.pr = lerpNum(A.av.pr, B.av.pr, f);
    r.fAmp = lerpNum(A.fAmp || 0, B.fAmp || 0, f);
    if (r.pace && o.pace && r.pace.rate && o.pace.rate) r.pace.rate = lerpNum(A.pace ? A.pace.rate : r.pace.rate, B.pace ? B.pace.rate : r.pace.rate, f);
    return r;
  }
  function build(o) {
    const seed = o.seed == null ? 1 : o.seed, t = o.morph == null ? 1 : o.morph;
    const p = sampleNormal(rng(seed));
    const rh = { atrial: { type: 'sinus', rate: p.rate }, av: { mode: 'normal', pr: p.pr }, fAmp: 0 };
    let rhythmSet = false;
    const conds = (o.conditions || []).map(c => typeof c === 'string' ? { id: c } : c);
    const list = [], seen = new Set();
    // presets combine: "include" (preset, stage or variant level) expands first, e.g. trifascicular = RBBB + LAHB + 1st-degree AVB
    const expand = (c, depth) => {
      const pre = PRESETS[c.id];
      if (!pre) throw new Error('Unknown preset ' + c.id);
      if (depth > 4) return;
      const st = c.stage || pre.defaultStage, sp = pre.stages && st ? pre.stages[st] : null, vp = c.variant && pre.variants ? pre.variants[c.variant] : null;
      for (const inc of [].concat(pre.include || [], (sp && sp.include) || [], (vp && vp.include) || [])) expand(typeof inc === 'string' ? { id: inc } : inc, depth + 1);
      const key = c.id + '|' + (c.stage || '') + '|' + (c.variant || '');
      if (!seen.has(key)) { seen.add(key); list.push(c); }
    };
    for (const c of conds) expand(c, 0);
    for (const c of list) {
      const pre = PRESETS[c.id];
      const r = rng(seed * 31 + hash(c.id));
      if (applyRhythm(rh, pre.rhythm, r, t, o.normalMorph ? null : p)) rhythmSet = true;
      const st = c.stage || pre.defaultStage, sp = pre.stages && st ? pre.stages[st] : null, vp = c.variant && pre.variants ? pre.variants[c.variant] : null;
      if (!o.normalMorph) {
        applyMorph(p, pre.morph, r, t);
        if (sp) applyMorph(p, sp, r, t);
        if (vp) applyMorph(p, vp, r, t);
      }
      if (sp && applyRhythm(rh, sp.rhythm, r, t, o.normalMorph ? null : p)) rhythmSet = true;
      if (vp && applyRhythm(rh, vp.rhythm, r, t, o.normalMorph ? null : p)) rhythmSet = true;
    }
    if (o.adenosine) rh.adeno = Array.isArray(o.adenosine) ? o.adenosine : [3, 6.5];
    if (o.normalMorph) rh.fAmp = 0;
    if (rh.av.mode === 'normal') rh.av.pr = p.pr + p.prAdd;
    if (!rhythmSet && rh.atrial.type === 'sinus') rh.atrial.rate = p.rate;
    if (o.autonomic && rh.atrial.type === 'sinus') autonomic(rh, o.autonomic);
    if (o.rate) { rh.atrial.rate = o.rate; if (rh.pace) rh.pace.rate = o.rate; }
    return { p, rh, conds, list };
  }

  /* Continuous MI time axis: minutes after occlusion → the two bracketing evolution stages are generated on the same synthetic patient
     and beat schedule and blended sample by sample on a log-time scale. Anchors: hyperacute 10 min, acute 60 min, hours 6 h, days 3 d,
     weeks 3 wk. aneurysm: the late (weeks) end keeps a persistent STE with Q waves (old_mi aneurysm stage; anterior wall). */
  const MI_AT = { hyperacute: 10, acute: 60, hours: 360, days: 4320, weeks: 30240 };
  function generateMI(o) {
    const id = o.id, pre = PRESETS[id], order = ((pre && pre.stageOrder) || []).filter(k => MI_AT[k] != null), min = Math.max(1, o.miTime || 60);
    if (!order.length) throw new Error('No MI evolution stages for ' + id);
    const lt = Math.log(min); let a = order[0], b = order[0], f = 0;
    if (min >= MI_AT[order[order.length - 1]]) a = b = order[order.length - 1];
    else if (min > MI_AT[order[0]]) for (let i = 0; i < order.length - 1; i++) if (min <= MI_AT[order[i + 1]]) { a = order[i]; b = order[i + 1]; f = (lt - Math.log(MI_AT[a])) / (Math.log(MI_AT[b]) - Math.log(MI_AT[a])); break; }
    const base = Object.assign({}, o); delete base.id; delete base.miTime; delete base.aneurysm;
    const late = c => (o.aneurysm && c === 'weeks' ? [{ id, stage: c, variant: o.variant }, { id: 'old_mi', stage: 'aneurysm' }] : [{ id, stage: c, variant: o.variant }]);
    const A = generate(Object.assign({}, base, { conditions: late(a) }));
    if (b === a || f <= 0) return Object.assign(A, { mi: { minutes: min, from: a, to: a, f: 0 } });
    const B = generate(Object.assign({}, base, { conditions: late(b), beats: A.beats, segs: A.ladder.segs }));
    const leads = {}; for (const l of ALL) { const x = A.leads[l], y = B.leads[l], z = new Float32Array(x.length); for (let i = 0; i < x.length; i++) z[i] = x[i] * (1 - f) + y[i] * f; leads[l] = z; }
    return Object.assign(A, { leads, mi: { minutes: min, from: a, to: b, f } });
  }

  const api = { FS, LEADS12, EXTRA, ALL, LV, proj, rng, generate, registerPresets, PRESETS, schedule, avModel, generateMI, MI_AT, fWaves };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ECGEngine = api;
})(typeof self !== 'undefined' ? self : this);
