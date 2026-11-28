// Acceptance criteria of each preset × 50 seeds. Run: node --test
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const E = require('../src/engine.js'), M = require('../src/measure.js');
const dir = path.join(__dirname, '..', 'data', 'conditions');
const conds = fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
E.registerPresets(conds);
const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1);
const mm = v => v * 10;

// Collect failures across seeds so the output stays one line per preset.
function run(name, fn) {
  test(name, () => {
    const bad = [];
    for (const s of SEEDS) { try { fn(s); } catch (e) { bad.push(`seed ${s}: ${e.message.split('\n')[0]}`); } }
    assert.equal(bad.length, 0, bad.slice(0, 5).join(' | '));
  });
}
const ok = (c, msg) => { if (!c) throw new Error(msg); };
const gen = (s, c, o) => E.generate(Object.assign({ seed: s, conditions: c }, o));

test('every condition entry has gold-schema keys and sourced facts', () => {
  const gold = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'gold', 'mobitz1.json'), 'utf8'));
  for (const c of conds) {
    for (const k of Object.keys(gold)) assert.ok(k in c, `${c.id} missing ${k}`);
    for (const b of c.defaultBullets) assert.ok(b.src.length || b.external, `${c.id} bullet without src`);
    for (const k of ['rate', 'rhythm', 'pPr', 'qrs', 'axis', 'stT']) assert.ok(c.checklist[k], `${c.id} checklist ${k}`);
  }
});

run('normal: intervals and measure.js agree with the generator', s => {
  const e = gen(s, []), m = M.measure(e), p = e.params;
  ok(Math.abs(m.qrs - p.qrsDur) <= 10, `QRS ${m.qrs} vs ${p.qrsDur}`);
  ok(Math.abs(m.pr - p.pr) <= 10, `PR ${m.pr} vs ${p.pr}`);
  ok(Math.abs(m.qtc - p.qtc) <= 15, `QTc ${m.qtc | 0} vs ${p.qtc | 0}`);
  ok(Math.abs(m.axis - p.axis) <= 15, `axis ${m.axis} vs ${p.axis | 0}`);
  ok(Math.abs(m.hr - p.rate) <= 3, `HR ${m.hr} vs ${p.rate}`);
  ok(m.pWaves.present, 'P waves'); ok(!m.flags.ste.met, 'no STE');
});

run('mobitz1: Wenckebach cycles', s => {
  const e = gen(s, ['mobitz1']), b = e.beats, m = M.measure(e);
  const drops = b.map((x, i) => x.conducted ? -1 : i).filter(i => i >= 0);
  ok(drops.length >= 1, 'no drop');
  const pp = []; for (let i = 1; i < b.length; i++) pp.push(b[i].p - b[i - 1].p);
  const mp = pp.reduce((a, x) => a + x, 0) / pp.length;
  ok(pp.every(x => Math.abs(x - mp) / mp <= 0.04), 'PP not constant ±4%');
  // PR measured on the signal (P waves found even when buried in the preceding T)
  const mPr = q => { const x = m.beats.find(y => y.t === q); return x && x.complete ? x.pr : undefined; };
  for (const x of b) if (x.q != null) { const v = mPr(x.q); if (v !== undefined) ok(v != null && Math.abs(v - x.pr) <= 30, `measured PR ${v} vs ${x.pr | 0}`); }
  for (let k = 0; k + 1 < drops.length; k++) {
    const cyc = b.slice(drops[k] + 1, drops[k + 1]).map(x => mPr(x.q));
    ok(cyc.length >= 1 && cyc.every(x => x !== null), 'cycle has a beat with no P found');
    if (cyc.some(x => x === undefined)) continue;
    for (let i = 1; i < cyc.length; i++) ok(cyc[i] > cyc[i - 1], `measured PR not increasing ${cyc.map(x => x | 0)}`);
    ok(cyc[0] === Math.min(...cyc), 'post-drop PR not shortest');
    if (cyc.length > 1) ok(cyc[cyc.length - 1] - cyc[0] >= 40, 'pre-drop − post-drop < 40 ms');
  }
  for (const d of drops) {
    const prev = b.slice(0, d).reverse().find(x => x.q != null), next = b.slice(d + 1).find(x => x.q != null);
    if (prev && next) ok(next.q - prev.q < 2 * mp, 'pause ≥ 2×PP');
  }
  ok(m.qrs < 120, `QRS ${m.qrs}`);
});

run('af: no P, irregular RR, narrow QRS', s => {
  const e = gen(s, ['af']), m = M.measure(e);
  ok(!m.pWaves.present, `P present (${m.pWaves.fraction.toFixed(2)}, SD ${m.pWaves.prSD | 0})`);
  ok(m.rrCV >= 0.08, `RR CV ${m.rrCV.toFixed(3)}`);
  let eq = 0; for (let i = 1; i < m.rr.length; i++) if (Math.abs(m.rr[i] - m.rr[i - 1]) <= 20) eq++;
  ok(eq <= 0.4 * (m.rr.length - 1), `${eq}/${m.rr.length - 1} equal consecutive RR`);
  ok(m.hr >= 60 && m.hr <= 160, `HR ${m.hr | 0}`);
  ok(m.qrs < 120, `QRS ${m.qrs}`);
  // ladder: chaotic atrial impulses, most blocked in the AV node
  const A = e.ladder.segs.filter(x => x.row === 'A').length, blk = e.ladder.segs.filter(x => x.row === 'AV' && x.blocked).length;
  ok(A > 2 * m.beats.length && blk > 0.5 * A, `ladder A ${A} blocked ${blk}`);
  const v1 = e.leads.V1; let mx = 0; for (let k = 0; k + 1 < m.beats.length; k++) for (let tt = m.beats[k].tEnd + 0.04; tt < m.beats[k + 1].on - 0.03; tt += 0.004) mx = Math.max(mx, Math.abs(v1[Math.round(tt * e.fs)]));
  ok(mx <= 0.1, `f-wave ${mx.toFixed(3)} mV`);
});

run('lbbb: QRS within ±10 ms of the generator', s => { const e = gen(s, ['lbbb']), m = M.measure(e); ok(Math.abs(m.qrs - e.params.qrsDur) <= 10, `QRS ${m.qrs} vs ${e.params.qrsDur | 0}`); });

run('lbbb: morphology, discordance, Sgarbossa off by default', s => {
  const m = M.measure(gen(s, ['lbbb'])), L = m.leads;
  ok(m.qrs >= 120, `QRS ${m.qrs}`);
  ok(L.V1.net < 0 && L.V1.r0 <= 0.1 && Math.abs(L.V1.S) > 3 * L.V1.r0, `V1 r0 ${L.V1.r0.toFixed(2)} S ${L.V1.S.toFixed(2)}`);
  for (const l of ['I', 'V6']) ok(L[l].R >= 0.5 && L[l].Q >= -0.05 && L[l].r0 <= 0.05 + L[l].R, `${l} R ${L[l].R.toFixed(2)} Q ${L[l].Q.toFixed(2)}`);
  ok(L.V6.rPeakTime > 60, `R-peak time V6 ${L.V6.rPeakTime}`);
  ok(L.V1.st > 0 && L.I.st < 0 && L.V6.st < 0, 'ST not discordant');
  ok(L.V1.st < 0.25 * Math.abs(L.V1.S), 'Sgarbossa C positive');
  ok(L.V1.T > 0 && L.V6.T < 0, 'T not discordant');
});

run('lbbb + sgarbossa variant: concordant STE ≥1 mm in ≥2 lateral leads', s => {
  const m = M.measure(gen(s, [{ id: 'lbbb', variant: 'sgarbossa' }]));
  const n = ['I', 'aVL', 'V5', 'V6'].filter(l => m.leads[l].net > 0 && mm(m.leads[l].st) >= 1).length;
  ok(n >= 2, `${n} concordant leads`);
  ok(m.qrs >= 120, `QRS ${m.qrs}`);
  ok(!['V1', 'V2', 'V3'].some(l => mm(m.leads[l].st) <= -1), 'Sgarbossa B positive');
});

run('stemi_inf_rv: inferior STE, reciprocal STD, V4R', s => {
  const m = M.measure(gen(s, ['stemi_inf_rv'])), st = m.stMm;
  for (const l of ['II', 'III', 'aVF']) ok(st[l] >= 1, `${l} ST ${st[l]}`);
  ok(m.flags.ste.met, 'contiguous criteria not met');
  ok(st.III > st.II, `III ${st.III} ≤ II ${st.II}`);
  ok(st.aVL <= -1 && st.I <= -0.5, `aVL ${st.aVL} I ${st.I}`);
  ok(st.V4R >= 1, `V4R ${st.V4R}`);
  ok(m.qrs < 120 && m.pWaves.present, 'QRS/P');
});

const tPeak = m => Math.max(...['V2', 'V3', 'V4'].map(l => m.leads[l].T));
const tFw = m => { const l = ['V2', 'V3', 'V4'].sort((a, b) => m.leads[b].T - m.leads[a].T)[0]; return m.leads[l].tFwhm; };
run('hyperk: staged changes (mild / moderate / severe / sine)', s => {
  const n = M.measure(gen(s, [])), nE = gen(s, []);
  ok(tFw(n) > 85, `normal T FWHM ${tFw(n)}`);
  const peaked = x => mm(tPeak(x)) >= 6 && tFw(x) <= 100 && tFw(x) <= 0.85 * tFw(n);
  const mi = M.measure(gen(s, [{ id: 'hyperk', stage: 'mild' }]));
  ok(peaked(mi), `mild T ${mm(tPeak(mi)).toFixed(1)} mm FWHM ${tFw(mi)}`);
  ok(mi.pWaves.present && mi.qrs < 120 && mi.qtc < 400, `mild P/QRS/QTc ${mi.qrs} ${mi.qtc | 0}`);
  const moE = gen(s, [{ id: 'hyperk', stage: 'moderate' }]), mo = M.measure(moE);
  ok(peaked(mo), `moderate T ${mm(tPeak(mo)).toFixed(1)} FWHM ${tFw(mo)}`);
  const pA = x => x.beats.filter(b => b.pAmp).map(b => b.pAmp);
  const pn = Math.max(...pA(n)), pm = pA(mo).length ? Math.max(...pA(mo)) : 0;
  ok(pm <= 0.4 * pn, `moderate P ${pm.toFixed(3)} vs normal ${pn.toFixed(3)}`);
  ok(moE.rhythm.av.pr >= nE.rhythm.av.pr + 45, 'moderate PR');
  ok(mo.qrs >= 110, `moderate QRS ${mo.qrs}`);
  const seE = gen(s, [{ id: 'hyperk', stage: 'severe' }]), se = M.measure(seE);
  ok(se.pWaves.fraction === 0, 'severe P present');
  ok(seE.params.qrsDur >= 165 && se.qrs >= 150, `severe QRS ${se.qrs}`);
  ok(peaked(se), `severe T ${mm(tPeak(se)).toFixed(1)} FWHM ${tFw(se)}`);
  const rmax = x => Math.max(...['I', 'II', 'V5', 'V6'].map(l => x.leads[l].R));
  ok(rmax(se) < rmax(n), 'severe R not reduced');
  const siE = gen(s, [{ id: 'hyperk', stage: 'sine' }]), si = M.measure(siE);
  ok(si.pWaves.fraction === 0 && siE.params.qrsDur >= 230, 'sine P/QRS');
  // no isoelectric ST: |signal| in lead II stays above 0.05 mV from J−? through the T peak region
  const b = siE.beats.find(x => x.q > 0.5 && x.q < 8), d = siE.params.qrsDur / 1000, x = siE.leads.V3;
  let flat = 0; for (let t = b.q + 0.5 * d; t < b.q + 1.1 * d; t += 0.002) if (Math.abs(x[Math.round(t * siE.fs)]) < 0.03) flat++;
  ok(flat < 10, `sine has ${flat * 2} ms isoelectric`);
});

run('stemi_inf_rv evolution: hyperacute → hours → days → weeks', s => {
  const M_ = st => M.measure(gen(s, [{ id: 'stemi_inf_rv', stage: st }]));
  const ha = M_('hyperacute'), ac = M_('acute'), ho = M_('hours'), da = M_('days'), we = M_('weeks');
  const hT = ['II', 'III', 'aVF'].map(l => ha.leads[l]).sort((a, b) => b.T - a.T)[0];
  ok(hT.T >= 0.4 && hT.tFwhm >= 95 && !ha.flags.ste.met, `hyperacute T ${hT.T.toFixed(2)} fw ${hT.tFwhm} STE ${ha.flags.ste.met}`);
  ok(ac.flags.ste.met && ac.stMm.III >= 1, 'acute STE');
  ok(ho.stMm.III >= 1 && ho.leads.III.Q <= -0.1 && ho.leads.III.qDur >= 30, `hours ST ${ho.stMm.III} Q ${ho.leads.III.Q.toFixed(2)} ${ho.leads.III.qDur}`);
  ok(ho.leads.III.R < ac.leads.III.R || ac.leads.III.R < 0.05, 'hours: no R loss');
  ok(Math.abs(da.stMm.III) < 1 && da.leads.III.T < 0 && da.leads.III.Q <= -0.1, `days ST ${da.stMm.III} T ${da.leads.III.T.toFixed(2)} Q ${da.leads.III.Q.toFixed(2)}`);
  ok(Math.abs(we.stMm.III) < 0.5 && we.leads.III.Q <= -0.1, `weeks ST ${we.stMm.III} Q ${we.leads.III.Q.toFixed(2)}`);
});

run('morph slider: rhythm changes progress gradually', s => {
  const pr = t => { const e = E.generate({ seed: s, conditions: ['mobitz1'], morph: t }); const c = e.beats.filter(b => b.pr != null).map(b => b.pr); return Math.max(...c) - Math.min(...c); };
  ok(pr(0) === 0 && pr(0.5) > 0 && pr(0.5) < pr(1), `Wenckebach increments ${pr(0) | 0} / ${pr(0.5) | 0} / ${pr(1) | 0}`);
  const af = t => { const e = E.generate({ seed: s, conditions: ['af'], morph: t }); return { cv: M.measure(e).rrCV, f: e.rhythm.fAmp, type: e.rhythm.atrial.type }; };
  const a0 = af(0), a5 = af(0.5), a1 = af(1);
  ok(a0.type === 'sinus' && a0.f === 0 && a5.type === 'af' && a5.f < a1.f && a5.cv < a1.cv, `AF morph cv ${a5.cv.toFixed(2)} / ${a1.cv.toFixed(2)}`);
});

test('chest leads are projected in 3D (inferior component) and flashcards exist', () => {
  for (const l of ['V4', 'V5', 'V6', 'V4R']) assert.ok(E.LV[l][1] > 0.05, l + ' has no inferior component');
  for (const c of conds) { assert.ok(c.flashcards && c.flashcards.length >= 5, c.id + ' flashcards'); for (const f of c.flashcards) assert.ok(/[֐-׿]/.test(f.he) && f.en && f.src.length, c.id + ' card'); }
});
