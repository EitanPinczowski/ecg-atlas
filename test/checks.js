// Acceptance checks for the Phase-2 presets: { id: [[name, fn(seed)], ...] }. Each fn throws on failure.
const E = require('../src/engine.js'), M = require('../src/measure.js');
const mm = v => v * 10;
const ok = (c, msg) => { if (!c) throw new Error(msg); };
const g = (s, c, o) => E.generate(Object.assign({ seed: s, conditions: c }, o));
const gm = (s, c, o) => { const e = g(s, c, o); return { e, m: M.measure(e) }; };
const fx = v => (v == null ? 'null' : (+v).toFixed(2));
const at = (e, l, t) => e.leads[l][Math.max(0, Math.min(e.leads[l].length - 1, Math.round(t * e.fs)))];
const conducted = e => e.beats.filter(b => b.q != null && !b.pvc && b.poly == null);
const sdv = a => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) * (y - m), 0) / a.length); };
const beatQrs = m => m.beats.filter(b => b.complete && !b.ectopic && !b.aberrant).map(b => b.qrs);
// V1 rSR′: terminal R′ exceeds the initial r and follows an S
const rsr = (m, l = 'V1') => { const x = m.leads[l]; return x.S < -0.08 && x.R > x.r0 + 0.08 && x.R > 0.15; };
const isRbbb = m => { ok(m.qrs >= 120, `QRS ${m.qrs}`); ok(rsr(m), `V1 r0 ${fx(m.leads.V1.r0)} S ${fx(m.leads.V1.S)} R ${fx(m.leads.V1.R)}`); ok(m.leads.V6.S <= -0.15 && m.leads.I.S <= -0.12, `S V6 ${fx(m.leads.V6.S)} I ${fx(m.leads.I.S)}`); };
const pScanRatio = m => (m.atrial ? m.atrial.rate / m.hr : 0);
const stdIn = (m, leads, thr) => leads.filter(l => m.stMm[l] <= thr);
const steIn = (m, leads, thr) => leads.filter(l => m.stMm[l] >= thr);
// sinus-ness: P before every conducted QRS on the signal
const pEvery = m => m.beats.filter(b => b.complete).every(b => b.pr != null);

const C = {
  normal: [['intervals', s => { const { e, m } = gm(s, ['normal']); ok(m.hr >= 58 && m.hr <= 100 && m.pr >= 120 && m.pr <= 200 && m.qrs < 120 && m.qtc <= 440 && m.axis >= -30 && m.axis <= 90, `hr ${m.hr | 0} pr ${m.pr} qrs ${m.qrs} qtc ${m.qtc | 0} axis ${m.axis}`); ok(m.pWaves.present && !m.flags.ste.met, 'P / STE'); }]],
  sinus_brady: [['brady sinus', s => { const { m } = gm(s, ['sinus_brady']); ok(m.hr < 60, `HR ${m.hr | 0}`); ok(m.pWaves.present && m.pr >= 115 && m.pr <= 205, `P ${m.pWaves.present} PR ${m.pr}`); ok(m.qrs < 120, `QRS ${m.qrs}`); }]],
  sss: [['af → pause → slow sinus', s => {
    const { e, m } = gm(s, ['sss']); const b = e.beats.filter(x => x.q != null);
    const af = b.filter(x => x.afPart), si = b.filter(x => !x.afPart);
    ok(af.length >= 5, `AF beats ${af.length}`); const afRate = 60 / ((af[af.length - 1].q - af[0].q) / (af.length - 1)); ok(afRate > 100, `AF rate ${afRate | 0}`);
    ok(Math.max(...m.rr) >= 2500, `max RR ${Math.max(...m.rr) | 0}`);
    ok(si.length >= 1 && si.every(x => x.p != null), 'sinus after pause'); if (si.length > 1) ok(60 / (si[1].q - si[0].q) < 60, 'post-pause rate');
  }]],
  avb1: [['long PR 1:1', s => { const { e, m } = gm(s, ['avb1']); ok(m.beats.filter(b => b.complete).every(b => b.pr != null && b.pr > 200), `PR ${m.beats.map(b => b.pr | 0)}`); ok(e.beats.every(b => b.conducted), 'drop'); ok(m.qrs < 120, `QRS ${m.qrs}`); }]],
  mobitz2: [['constant PR + drop, wide', s => {
    const { e, m } = gm(s, ['mobitz2']); ok(e.beats.some(b => !b.conducted), 'no drop');
    const prs = m.beats.filter(b => b.complete && b.pr != null).map(b => b.pr); ok(prs.length >= 3 && sdv(prs) < 12, `PR SD ${sdv(prs).toFixed(1)} n ${prs.length}`);
    ok(m.qrs >= 120, `QRS ${m.qrs}`);
  }], ['narrow stage', s => { const { m } = gm(s, [{ id: 'mobitz2', stage: 'narrow' }]); ok(m.qrs < 120, `QRS ${m.qrs}`); }]],
  avb21: [
    ['type 1: 2:1, long PR, narrow', s => { const { m } = gm(s, [{ id: 'avb21', stage: 'type1' }]); const r = pScanRatio(m); ok(Math.abs(r - 2) < 0.3, `A:V ${r.toFixed(2)}`); ok(m.pr > 200 && m.qrs < 120, `PR ${m.pr} QRS ${m.qrs}`); }],
    ['type 2: 2:1, normal PR, wide', s => { const { m } = gm(s, [{ id: 'avb21', stage: 'type2' }]); const r = pScanRatio(m); ok(Math.abs(r - 2) < 0.3, `A:V ${r.toFixed(2)}`); ok(m.pr <= 205 && m.qrs >= 120, `PR ${m.pr} QRS ${m.qrs}`); }],
    ['exercise / vagal responses', s => {
      const R = st => { const e = g(s, [{ id: 'avb21', stage: st }]); const p = e.beats.length, q = e.beats.filter(b => b.q != null).length; return p / q; };
      ok(Math.abs(R('type1_exercise') - 1) < 0.1, `t1 ex ${R('type1_exercise').toFixed(2)}`); ok(R('type1_vagal') > 2.3, `t1 vag ${R('type1_vagal').toFixed(2)}`);
      ok(R('type2_exercise') > 2.3, `t2 ex ${R('type2_exercise').toFixed(2)}`); ok(Math.abs(R('type2_vagal') - 1) < 0.1, `t2 vag ${R('type2_vagal').toFixed(2)}`);
    }]],
  cavb: [['dissociation', s => {
    for (const st of ['junctional', 'ventricular']) {
      const { e, m } = gm(s, [{ id: 'cavb', stage: st }]);
      ok(m.atrial && m.atrial.rate > m.hr + 10, `${st} A ${m.atrial && m.atrial.rate | 0} V ${m.hr | 0}`);
      ok(m.rrCV < 0.06, `${st} RR CV ${m.rrCV.toFixed(3)}`); ok(!m.pWaves.present, `${st} fixed PR`);
      ok(st === 'junctional' ? m.qrs < 120 && m.hr >= 38 && m.hr <= 60 : m.qrs >= 120 && m.hr <= 41, `${st} QRS ${m.qrs} HR ${m.hr | 0}`);
    }
  }]],
  pac: [['early P, narrow, non-compensatory', s => {
    const { e, m } = gm(s, ['pac']); const b = conducted(e), pk = b.findIndex((x, i) => x.ect && i > 0 && i < b.length - 1); ok(pk > 0, 'no PAC');
    const pp = e.params.rate ? 60 / e.rhythm.atrial.rate : 1; ok(b[pk + 1].q - b[pk - 1].q < 2 * pp - 0.05, 'pause compensatory');
    const mb = m.beats.find(x => Math.abs(x.t - b[pk].q) < 1e-6), nb = m.beats.filter(x => x.pAmp && Math.abs(x.t - b[pk].q) > 0.01);
    ok(mb && mb.qrs < 120, `PAC QRS ${mb && mb.qrs}`); ok(at(e, 'II', b[pk].p + 0.04) < at(e, 'II', b[pk - 1].p + 0.04) - 0.04, 'PAC P same shape as sinus');
  }]],
  pvc: [['wide, no P, compensatory', s => {
    const { e, m } = gm(s, ['pvc']); const b = e.beats.filter(x => x.q != null), k = b.findIndex((x, i) => x.pvc && i > 0 && i < b.length - 1); ok(k > 0, 'no PVC');
    const pp = 60 / e.rhythm.atrial.rate, gap = b[k + 1].q - b[k - 1].q; ok(Math.abs(gap - 2 * pp) / (2 * pp) < 0.04, `pause ${gap.toFixed(3)} vs ${(2 * pp).toFixed(3)}`);
    const mb = m.beats.find(x => Math.abs(x.t - b[k].q) < 1e-6); ok(mb && mb.qrs >= 120, `PVC QRS ${mb && mb.qrs}`);
    const L = ['II', 'aVF', 'V5'].map(l => mb.lead[l]).sort((a, c) => Math.abs(c.net) - Math.abs(a.net))[0]; ok(Math.sign(L.net) !== Math.sign(L.T), 'T concordant');
  }]],
  sinus_tach: [['sinus tach', s => { const { m } = gm(s, ['sinus_tach']); ok(m.hr > 100, `HR ${m.hr | 0}`); ok(m.pWaves.fraction >= 0.8, `P ${m.pWaves.fraction.toFixed(2)}`); ok(m.qrs < 120, `QRS ${m.qrs}`); }]],
  avnrt: [['narrow regular, P hidden', s => {
    const { e, m } = gm(s, ['avnrt']); ok(m.hr >= 150 && m.hr <= 250 && m.rrCV < 0.03, `HR ${m.hr | 0} CV ${m.rrCV.toFixed(3)}`); ok(m.qrs < 120, `QRS ${m.qrs}`); ok(!m.pWaves.present, 'P before QRS');
    const b = e.beats.find(x => x.q > 1); ok(b.p - b.q <= 0.04, 'P not at QRS end');
  }], ['adenosine terminates', s => { const e = g(s, ['avnrt'], { adenosine: [3, 6] }); const q = e.beats.filter(b => b.q != null); ok(q.some(b => b.q > 6 && !b.retro) && !q.some(b => b.retro && b.q > 3.05), 'not terminated'); }]],
  avrt_ortho: [['narrow, RP<PR', s => { const { e, m } = gm(s, ['avrt_ortho']); ok(m.hr >= 145 && m.rrCV < 0.03 && m.qrs < 120, `HR ${m.hr | 0} QRS ${m.qrs}`); const rr = 60 / e.rhythm.atrial.rate, rp = e.rhythm.atrial.rp / 1000; ok(rp < rr - rp, 'RP ≥ PR'); }]],
  avrt_anti: [['wide regular', s => { const { m } = gm(s, ['avrt_anti']); ok(m.qrs >= 120 && m.hr >= 145 && m.rrCV < 0.03, `QRS ${m.qrs} HR ${m.hr | 0}`); }]],
  wpw: [['short PR + delta', s => { const { m } = gm(s, ['wpw']); ok(m.pr < 120 && m.pr > 40, `PR ${m.pr}`); ok(m.qrs >= 110, `QRS ${m.qrs}`); ok(m.pWaves.present, 'P'); }]],
  af_wpw: [['fast irregular wide varying', s => {
    const { m } = gm(s, ['af_wpw']); ok(m.hr > 180, `HR ${m.hr | 0}`); ok(Math.min(...m.rr) < 300, `min RR ${Math.min(...m.rr) | 0}`); ok(m.rrCV >= 0.08, `CV ${m.rrCV.toFixed(3)}`);
    const w = m.beats.filter(b => b.complete).map(b => b.qrs); ok(sdv(w) >= 15 && Math.max(...w) >= 120, `QRS SD ${sdv(w).toFixed(1)} max ${Math.max(...w)}`); ok(!m.pWaves.present, 'P');
  }]],
  atrial_tach: [['ectopic P tachy', s => { const { e, m } = gm(s, ['atrial_tach']); ok(m.hr >= 125 && m.hr <= 175 && m.qrs < 120, `HR ${m.hr | 0}`); const b = e.beats[3]; ok(at(e, 'II', b.p + 0.035) < at(e, 'II', b.p - 0.005) - 0.03, 'P not negative in II'); }],
    ['adenosine unmasks P', s => { const e = g(s, ['atrial_tach'], { adenosine: [3, 6] }); const inW = e.beats.filter(b => b.p > 3.2 && b.p < 5.8); ok(inW.length >= 5 && inW.every(b => !b.conducted), `P in window ${inW.length}`); }]],
  flutter: [['2:1', s => {
    const { e, m } = gm(s, [{ id: 'flutter', stage: '2:1' }]); ok(m.hr >= 135 && m.hr <= 165 && m.rrCV < 0.03, `HR ${m.hr | 0} CV ${m.rrCV.toFixed(3)}`); ok(m.qrs < 120, `QRS ${m.qrs}`);
    const ar = 60 / e.rhythm.ff; ok(ar >= 280 && ar <= 320, `F rate ${ar | 0}`);
    const b = conducted(e)[2], t0 = b.q + 0.4; let mx = -9, mn = 9; for (let t = t0; t < t0 + 0.2; t += 0.004) { const v = at(e, 'II', t); mx = Math.max(mx, v); mn = Math.min(mn, v); } ok(mx - mn >= 0.1, `F p-p ${fx(mx - mn)}`);
  }], ['4:1 and variable', s => {
    const m4 = M.measure(g(s, [{ id: 'flutter', stage: '4:1' }])); ok(m4.hr >= 65 && m4.hr <= 85, `4:1 HR ${m4.hr | 0}`);
    const e = g(s, [{ id: 'flutter', stage: 'variable' }]), m = M.measure(e); ok(m.rrCV >= 0.1, `var CV ${m.rrCV.toFixed(3)}`);
    const q = conducted(e); for (let i = 1; i < q.length; i++) { const k = (q[i].q - q[i - 1].q) / e.rhythm.ff; ok(Math.abs(k - Math.round(k)) < 0.05, 'RR not multiple of FF'); }
  }]],
  mat: [['≥3 P shapes, irregular', s => { const { e, m } = gm(s, ['mat']); ok(new Set(e.beats.map(b => b.focus)).size >= 3, 'foci'); ok(m.hr > 100 && m.rrCV >= 0.08, `HR ${m.hr | 0} CV ${m.rrCV.toFixed(3)}`); ok(m.pWaves.fraction >= 0.7, `P ${m.pWaves.fraction.toFixed(2)}`); }]],
  vt_mono: [['wide regular tachy', s => {
    for (const st of ['lbbb_like', 'rbbb_like']) {
      const { m } = gm(s, [{ id: 'vt_mono', stage: st }]); ok(m.qrs >= 120 && m.hr >= 130 && m.hr <= 220 && m.rrCV < 0.04, `${st} QRS ${m.qrs} HR ${m.hr | 0} CV ${m.rrCV.toFixed(3)}`);
      ok(!m.pWaves.present, `${st} P`); ok(st === 'lbbb_like' ? m.leads.V1.net < 0 : m.leads.V1.net > 0, `${st} V1 net ${fx(m.leads.V1.net)}`);
    }
  }]],
  svt_aberr: [['SVT + RBBB', s => { const { m } = gm(s, ['svt_aberr']); isRbbb(m); ok(m.hr >= 150 && m.rrCV < 0.03, `HR ${m.hr | 0}`); }]],
  af_bbb: [['AF + fixed BBB', s => {
    for (const st of ['lbbb', 'rbbb']) {
      const { m } = gm(s, [{ id: 'af_bbb', stage: st }]); ok(m.rrCV >= 0.08 && !m.pWaves.present && m.hr < 170, `${st} CV ${m.rrCV.toFixed(3)} HR ${m.hr | 0}`);
      const w = beatQrs(m); ok(Math.min(...w) >= 118 && sdv(w) < 20, `${st} QRS min ${Math.min(...w)} SD ${sdv(w).toFixed(1)}`);
    }
  }]],
  tdp: [['long QT → twisting run', s => {
    const { e, m } = gm(s, ['tdp']); ok(m.qtc > 470, `QTc ${m.qtc | 0}`); const run = e.beats.filter(b => b.poly != null); ok(run.length >= 8, `run ${run.length}`);
    const rate = 60 / ((run[run.length - 1].q - run[0].q) / (run.length - 1)); ok(rate > 180, `run rate ${rate | 0}`);
    const amp = run.map(b => { let mx = -9, mn = 9; for (let t = b.q; t < b.q + 0.15; t += 0.004) { const v = at(e, 'II', t); mx = Math.max(mx, v); mn = Math.min(mn, v); } return mx - mn; });
    ok(Math.max(...amp) / Math.min(...amp) >= 2, `amp ratio ${(Math.max(...amp) / Math.min(...amp)).toFixed(2)}`);
  }]],
  vf: [['chaotic', s => {
    const e = g(s, ['vf']), m = M.measure(e); ok(e.beats.length === 0 && m.beats.length === 0, 'beats'); const x = e.leads.II;
    let zc = 0, flat = 0, maxFlat = 0; for (let i = 1; i < x.length; i++) { if ((x[i] > 0) !== (x[i - 1] > 0)) zc++; if (Math.abs(x[i]) < 0.03) flat++; else flat = 0; maxFlat = Math.max(maxFlat, flat); }
    const f = zc / 2 / e.dur; ok(f >= 3 && f <= 9, `freq ${f.toFixed(1)}`); ok(maxFlat / e.fs < 0.3, `flat ${(maxFlat / e.fs).toFixed(2)} s`);
  }]],
  rbbb: [['complete', s => { const { m } = gm(s, ['rbbb']); isRbbb(m); ok(m.leads.V1.T < 0, `T V1 ${fx(m.leads.V1.T)}`); }],
    ['incomplete', s => { const { m } = gm(s, [{ id: 'rbbb', stage: 'incomplete' }]); ok(m.qrs >= 100 && m.qrs < 120, `QRS ${m.qrs}`); ok(rsr(m), 'V1 rSR′'); }]],
  lahb: [['LAHB', s => {
    const { m } = gm(s, ['lahb']), L = m.leads; ok(m.axis <= -45 && m.axis >= -90, `axis ${m.axis}`); ok(m.qrs < 120, `QRS ${m.qrs}`);
    for (const l of ['II', 'III', 'aVF']) ok(L[l].r0 >= 0.03 && L[l].S < -3 * L[l].r0, `${l} r ${fx(L[l].r0)} S ${fx(L[l].S)}`);
    ok(L.aVL.Q < -0.02 && L.aVL.R > 0.3, `aVL q ${fx(L.aVL.Q)} R ${fx(L.aVL.R)}`);
  }]],
  lphb: [['LPHB', s => {
    const { m } = gm(s, ['lphb']), L = m.leads; ok(m.axis > 90 && m.axis <= 180, `axis ${m.axis}`); ok(m.qrs < 120, `QRS ${m.qrs}`);
    ok(L.I.r0 >= 0.03 && L.I.net < 0, `I r ${fx(L.I.r0)} net ${fx(L.I.net)}`); ok(L.III.Q < -0.02 && L.III.R > L.II.R, `III q ${fx(L.III.Q)} R ${fx(L.III.R)} II R ${fx(L.II.R)}`);
  }]],
  bifasc: [['RBBB+LAHB / RBBB+LPHB', s => {
    const a = M.measure(g(s, [{ id: 'bifasc', stage: 'rbbb_lahb' }])); isRbbb(a); ok(a.axis <= -45 && a.axis >= -90, `LAHB axis ${a.axis}`);
    const b = M.measure(g(s, [{ id: 'bifasc', stage: 'rbbb_lphb' }])); ok(b.qrs >= 120 && rsr(b), 'RBBB in LPHB combo'); ok(b.axis > 90 && b.axis <= 180, `LPHB axis ${b.axis}`);
  }]],
  trifasc: [['RBBB+LAHB+1st AVB', s => { const { m } = gm(s, ['trifasc']); isRbbb(m); ok(m.axis <= -45 && m.axis >= -90, `axis ${m.axis}`); ok(m.pr > 200, `PR ${m.pr}`); }]],
  ivcd: [['wide, no BBB pattern', s => { const { m } = gm(s, ['ivcd']); ok(m.qrs >= 120, `QRS ${m.qrs}`); ok(!rsr(m), 'V1 R′'); ok(m.leads.V6.Q < -0.02, `V6 q ${fx(m.leads.V6.Q)}`); }]],
  vpaced: [['paced modes', s => {
    const d = gm(s, [{ id: 'vpaced', stage: 'ddd' }]), nq = d.e.beats.filter(b => b.q != null).length; ok(Math.abs(d.m.spikes.length - 2 * nq) <= 2, `DDD spikes ${d.m.spikes.length} vs ${2 * nq}`); ok(d.m.qrs >= 120 && d.m.leads.V1.net < 0, `DDD QRS ${d.m.qrs}`);
    const v = gm(s, [{ id: 'vpaced', stage: 'vvi' }]); ok(Math.abs(v.m.spikes.length - v.e.beats.length) <= 1 && v.m.qrs >= 120, `VVI spikes ${v.m.spikes.length} QRS ${v.m.qrs}`);
    const a = gm(s, [{ id: 'vpaced', stage: 'aai' }]); ok(Math.abs(a.m.spikes.length - a.e.beats.length) <= 1 && a.m.qrs < 120 && a.m.pWaves.fraction >= 0.8, `AAI spikes ${a.m.spikes.length} QRS ${a.m.qrs}`);
  }]],
  nstemi: [['STD, no STE', s => { const { m } = gm(s, ['nstemi']); const d = stdIn(m, ['V2', 'V3', 'V4', 'V5', 'V6'], -0.5); ok(d.length >= 2, `STD ${d}`); ok(!m.flags.ste.met, 'STE'); ok(m.leads.V4.T < 0.15, `T V4 ${fx(m.leads.V4.T)}`); }]],
  stemi_antsep: [['acute', s => { const { m } = gm(s, ['stemi_antsep']), st = m.stMm; ok(st.V2 >= 2 && st.V3 >= 2 && st.V1 >= 1 && st.V4 >= 1 && st.V6 < 1 && m.flags.ste.met, `V1 ${st.V1} V2 ${st.V2} V3 ${st.V3} V4 ${st.V4} V6 ${st.V6}`); }],
    ['hours: Q', s => { const m = M.measure(g(s, [{ id: 'stemi_antsep', stage: 'hours' }])); ok(['V1', 'V2', 'V3'].filter(l => m.leads[l].Q <= -0.1).length >= 2, `Q ${['V1', 'V2', 'V3'].map(l => fx(m.leads[l].Q))}`); }]],
  stemi_antlat: [['acute', s => { const { m } = gm(s, ['stemi_antlat']), st = m.stMm; ok(steIn(m, ['V2', 'V3', 'V4', 'V5', 'V6', 'I', 'aVL'], 1).length === 7 && st.V2 >= 2 && st.V3 >= 2, `STE ${JSON.stringify(st)}`); ok(st.V1 < 1, `V1 ${st.V1}`); ok(st.III <= -1 && st.aVF <= -0.5 && st.II <= -0.3, `recip II ${st.II} III ${st.III} aVF ${st.aVF}`); }]],
  stemi_ext_ant: [['acute', s => { const { m } = gm(s, ['stemi_ext_ant']), st = m.stMm; ok(steIn(m, ['V1', 'V4', 'V5', 'V6', 'I', 'aVL'], 1).length === 6 && st.V2 >= 2 && st.V3 >= 2, `STE ${JSON.stringify(st)}`); ok(st.III <= -1, `III ${st.III}`); }]],
  stemi_post: [['posterior', s => {
    const { m } = gm(s, ['stemi_post']), st = m.stMm, L = m.leads; ok(st.V2 <= -1 && st.V1 <= -0.5, `V1 ${st.V1} V2 ${st.V2}`); ok(['V1', 'V2'].some(l => L[l].R >= Math.abs(L[l].S)), `R/S V1 ${fx(L.V1.R)}/${fx(L.V1.S)} V2 ${fx(L.V2.R)}/${fx(L.V2.S)}`);
    ok(L.V2.T > 0, `T V2 ${fx(L.V2.T)}`); ok(steIn(m, ['V7', 'V8', 'V9'], 0.5).length >= 2, `V7-9 ${st.V7} ${st.V8} ${st.V9}`);
  }], ['+ inferior', s => { const m = M.measure(g(s, [{ id: 'stemi_post', variant: 'inferior' }])), st = m.stMm; ok(st.II >= 1 && st.III >= 1 && st.aVF >= 1, `inf ${st.II} ${st.III} ${st.aVF}`); ok(st.V2 <= -0.5, `V2 ${st.V2}`); }]],
  lmca: [['aVR + diffuse STD', s => { const { m } = gm(s, ['lmca']); ok(m.stMm.aVR > 1, `aVR ${m.stMm.aVR}`); const d = ['I', 'II', 'aVF', 'V3', 'V4', 'V5', 'V6'].filter(l => m.stMm[l] < -0.5); ok(d.length >= 5, `STD ${d}`); }],
    ['+ RBBB/LAHB', s => { const m = M.measure(g(s, [{ id: 'lmca', variant: 'rbbb_lahb' }])); ok(m.qrs >= 120 && m.axis <= -45, `QRS ${m.qrs} axis ${m.axis}`); }]],
  wellens: [['A biphasic', s => {
    const e = g(s, [{ id: 'wellens', stage: 'A' }]), m = M.measure(e); ok(!m.flags.ste.met, 'STE');
    const b = m.beats.find(x => x.complete); for (const l of ['V2', 'V3']) { let mx = -9, mi = 9, tmx = 0; for (let t = b.off + 0.06; t < b.off + 0.45; t += 0.004) { const v = at(e, l, t) - at(e, l, b.on - 0.01); if (v > mx) { mx = v; tmx = t; } } for (let t = tmx; t < b.off + 0.5; t += 0.004) mi = Math.min(mi, at(e, l, t) - at(e, l, b.on - 0.01)); ok(mx > 0.05 && mi < -0.1, `${l} + ${fx(mx)} − ${fx(mi)}`); }
  }], ['B deep TWI', s => { const m = M.measure(g(s, [{ id: 'wellens', stage: 'B' }])); ok(m.leads.V2.T <= -0.3 && m.leads.V3.T <= -0.3, `T ${fx(m.leads.V2.T)} ${fx(m.leads.V3.T)}`); ok(!m.flags.ste.met && m.leads.V2.Q > -0.1, 'STE / Q'); }]],
  pericarditis: [['diffuse STE + PR', s => {
    const { e, m } = gm(s, ['pericarditis']), st = m.stMm; ok(steIn(m, ['I', 'II', 'aVF', 'V3', 'V4', 'V5', 'V6'], 1).length >= 4, `STE ${JSON.stringify(st)}`); ok(st.aVR <= -0.5, `aVR ${st.aVR}`); ok(st.II > st.III, 'II ≤ III');
    ok(m.flags.ste.depressed.filter(l => !['aVR', 'V1'].includes(l)).length === 0, `recip ${m.flags.ste.depressed}`);
    const b = m.beats.find(x => x.complete && x.pOn), mid = b.on - 0.03, tp = b.pOn - 0.012; ok(at(e, 'II', mid) - at(e, 'II', tp) <= -0.04, 'PR depression II'); ok(at(e, 'aVR', mid) - at(e, 'aVR', tp) >= 0.03, 'PR elevation aVR');
  }]],
  ber: [['concave STE, no reciprocal', s => { const { m } = gm(s, ['ber']), st = m.stMm; ok(st.V4 >= 1 && st.V5 >= 1, `V4 ${st.V4} V5 ${st.V5}`); ok(Object.keys(st).filter(l => l !== 'aVR' && l[0] !== 'V' || /V[1-6]$/.test(l)).every(l => l === 'aVR' || st[l] > -0.5), 'reciprocal STD'); ok(m.leads.V3.T >= 0.5, `T V3 ${fx(m.leads.V3.T)}`); }]],
  brugada: [['type 1 coved', s => { const { e, m } = gm(s, ['brugada']); const b = m.beats.find(x => x.complete); for (const l of ['V1', 'V2']) { ok(m.stMm[l] >= 2, `${l} ST ${m.stMm[l]}`); let mn = 9; for (let t = b.off + 0.12; t < b.off + 0.4; t += 0.004) mn = Math.min(mn, at(e, l, t) - at(e, l, b.on - 0.012)); ok(mn < -0.1, `${l} T min ${fx(mn)}`); } ok(at(e, 'V2', b.off + 0.02) > at(e, 'V2', b.off + 0.08), 'not downsloping'); }]],
  old_mi: [['inferior Q', s => { const { m } = gm(s, ['old_mi']); const q = ['II', 'III', 'aVF'].filter(l => m.leads[l].Q <= -0.1 && m.leads[l].qDur >= 40); ok(q.length >= 2, `Q ${['II', 'III', 'aVF'].map(l => fx(m.leads[l].Q) + '/' + m.leads[l].qDur)}`); ok(Math.abs(m.stMm.III) < 0.5, `ST ${m.stMm.III}`); }],
    ['anterior / aneurysm', s => { const a = M.measure(g(s, [{ id: 'old_mi', stage: 'anterior' }])); ok(['V1', 'V2', 'V3'].filter(l => a.leads[l].Q <= -0.1).length >= 2, 'ant Q'); const n = M.measure(g(s, [{ id: 'old_mi', stage: 'aneurysm' }])); ok(n.stMm.V2 >= 1 && n.stMm.V3 >= 1 && n.leads.V2.Q <= -0.1, `aneurysm ST ${n.stMm.V2}`); }]],
  hyperacute: [['evolution', s => {
    const M_ = st => M.measure(g(s, [{ id: 'hyperacute', stage: st }]));
    const h = M_('hyperacute'), t = ['V2', 'V3', 'V4'].map(l => h.leads[l]).sort((a, b) => b.T - a.T)[0]; ok(t.T >= 0.6 && t.tFwhm >= 95 && !h.flags.ste.met, `hyperacute T ${fx(t.T)} fw ${t.tFwhm}`);
    ok(M_('acute').flags.ste.met, 'acute STE'); const d = M_('days'); ok(d.leads.V2.T < 0 && d.leads.V2.Q <= -0.1, 'days'); const w = M_('weeks'); ok(Math.abs(w.stMm.V2) < 1 && w.leads.V2.Q <= -0.1, `weeks ST ${w.stMm.V2}`);
  }]],
  hypok: [['flat T, U, STD', s => {
    const n = M.measure(g(s, [])), mo = g(s, [{ id: 'hypok', stage: 'moderate' }]), p = mo.params; ok(p.u > p.tMult * 1.3, 'U ≤ T');
    const se = M.measure(g(s, [{ id: 'hypok', stage: 'severe' }])); ok(stdIn(se, ['V4', 'V5', 'V6'], -0.5).length >= 2, `STD ${se.stMm.V4} ${se.stMm.V5} ${se.stMm.V6}`); ok(se.qrs > n.qrs, `QRS ${se.qrs} vs ${n.qrs}`);
  }]],
  rae: [['P pulmonale', s => { const { e, m } = gm(s, ['rae']); { const b = e.beats[3]; let mx = 0; for (let t = b.p; t < b.p + 0.12; t += 0.002) mx = Math.max(mx, at(e, 'II', t) - at(e, 'II', b.p - 0.005)); ok(mx > 0.25, `P II ${fx(mx)}`); } ok(e.params.pDur <= 120, 'P dur'); const b = e.beats[2]; let v1 = 0; for (let t = b.p; t < b.p + 0.06; t += 0.002) v1 = Math.max(v1, at(e, 'V1', t) - at(e, 'V1', b.p - 0.004)); ok(v1 >= 0.1, `V1 init ${fx(v1)}`); }]],
  lae: [['P mitrale', s => {
    const e = g(s, ['lae']), b = e.beats[2], pd = e.params.pDur / 1000; ok(e.params.pDur > 120, 'P dur');
    const v = []; for (let t = b.p; t < b.p + pd; t += 0.002) v.push(at(e, 'II', t)); let pk = 0; for (let i = 2; i < v.length - 2; i++) if (v[i] > v[i - 1] && v[i] >= v[i + 1] && v[i] > 0.04) pk++; ok(pk >= 2, `II humps ${pk}`);
    let mn = 9; for (let t = b.p + 0.5 * pd; t < b.p + pd; t += 0.002) mn = Math.min(mn, at(e, 'V1', t)); ok(mn <= -0.08, `V1 terminal ${fx(mn)}`);
  }]],
  biatrial: [['both', s => {
    const e = g(s, ['biatrial']), b = e.beats[2], pd = e.params.pDur / 1000; ok(e.params.pDur >= 120, 'dur'); let mx = 0, a = 0, z = 9; for (let t = b.p; t < b.p + pd; t += 0.002) mx = Math.max(mx, at(e, 'II', t));
    for (let t = b.p; t < b.p + 0.5 * pd; t += 0.002) a = Math.max(a, at(e, 'V1', t)); for (let t = b.p + 0.5 * pd; t < b.p + pd; t += 0.002) z = Math.min(z, at(e, 'V1', t)); ok(mx > 0.25 && a >= 0.15 && z <= -0.08, `II ${fx(mx)} V1 ${fx(a)}/${fx(z)}`);
  }]],
  lvh: [['voltage + strain', s => { const { m } = gm(s, ['lvh']); ok(m.sokolow > 35, `Sokolow ${m.sokolow.toFixed(1)}`); ok(stdIn(m, ['V5', 'V6', 'I'], -0.5).length >= 2, `STD ${m.stMm.V5} ${m.stMm.V6} ${m.stMm.I}`); ok(m.leads.V5.T < 0 && m.leads.V6.T < 0, `T ${fx(m.leads.V5.T)} ${fx(m.leads.V6.T)}`); },],
    ['voltage only', s => { const m = M.measure(g(s, [{ id: 'lvh', stage: 'voltage' }])); ok(m.sokolow > 35 && m.leads.V6.T > 0, `Sokolow ${m.sokolow.toFixed(1)}`); }]],
  rvh: [['RVH', s => { const { m } = gm(s, ['rvh']), L = m.leads; ok(m.axis > 90, `axis ${m.axis}`); ok(L.V1.R >= 0.7 || L.V1.R > Math.abs(L.V1.S), `V1 R ${fx(L.V1.R)} S ${fx(L.V1.S)}`); ok(Math.abs(L.V6.S) >= 0.7 || L.V6.R < Math.abs(L.V6.S), `V6 R ${fx(L.V6.R)} S ${fx(L.V6.S)}`); ok(L.V1.T < 0 && m.stMm.V1 <= -0.3, `strain T ${fx(L.V1.T)} ST ${m.stMm.V1}`); }]],
  apical_hcm: [['giant TWI', s => { const { m } = gm(s, ['apical_hcm']), T = l => m.leads[l].T; ok(T('V4') <= -1.0, `V4 T ${fx(T('V4'))}`); const mn = Math.min(...['V2', 'V3', 'V4', 'V5', 'V6'].map(T)); ok([T('V3'), T('V4'), T('V5')].includes(mn), 'deepest not V3–V5'); ok(m.sokolow > 35, `Sokolow ${m.sokolow.toFixed(1)}`); }]]
};
module.exports = C;
