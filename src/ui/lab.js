/* Phase 4 "Lab" (#lab-<tool>): slow heart animation synced to lead II + ladder, vector protractor + VCG loops,
   action-potential curves (ischaemia / hypoK / hyperK), Artifact Lab, Draw-it, Serial ECGs, Teach-back, Readiness, Anki CSV export. */
(function () {
  'use strict';
  const A = window.ECGApp, E = ECGEngine, M = ECGMeasure, P = ECGPaper, QC = window.ECGQuizCore, D = ECG_DATA;
  const { COND, ORDER, esc, store, srcChips } = A, name = id => (A.cname || A.name)(id);
  const $ = (s, el) => (el || document).querySelector(s);
  const rnd = () => 1 + Math.floor(Math.random() * 99999);
  const TOOLS = [['heart', 'Slow heart'], ['vector', 'Vectors & VCG'], ['ap', 'Action potential'], ['artifact', 'Artifact Lab'], ['draw', 'Draw-it'], ['serial', 'Serial ECGs'], ['teach', 'Teach-back'], ['ready', 'Readiness'], ['anki', 'Anki export']];
  const st = { tool: 'serial', id: 'mobitz1', seed: 5, speed: 0.25, t: 0, run: false, art: 'reversal', artAns: null, draw: { id: 'hyperk', pts: [], shown: false }, ap: 'hypok', teach: {} };
  let raf = null, page = null;
  const condSel = (id, k) => `<select data-lsel="${k}" aria-label="Condition">${ORDER.map(x => `<option value="${x}" ${x === id ? 'selected' : ''}>${esc(name(x))}</option>`).join('')}</select>`;
  const cv = (id, w, h) => { const c = $('#' + id), d = window.devicePixelRatio || 1; c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = w * d; c.height = h * d; const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); return x; };

  function render(el, sub) {
    if (sub && TOOLS.some(t => t[0] === sub)) st.tool = sub;
    if (A.S && A.S.id && !st.idSet) { st.id = A.S.id; st.idSet = true; }
    stop();
    el.innerHTML = `<div class="pagegrid"><aside class="plist"><h1>Lab</h1>${TOOLS.filter(([k]) => k === 'serial' || k === st.tool).map(([k, l]) => `<button class="pitem ${k === st.tool ? 'on' : ''}" data-ltool="${k}">${l}</button>`).join('')}${st.tool !== 'serial' ? '<a class="pitem" href="#extras">Extras</a>' : ''}<p class="legend">Serial ECGs here; the other tools (slow heart, VCG, action potential, artifacts, draw-it, teach-back) are under the menu, Extras.</p></aside><section class="pmain" id="labMain"></section></div>`;
    TOOL[st.tool]($('#labMain'));
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = null; }

  // ===================== slow heart animation =====================
  const HEART = { SA: [70, 40], AV: [100, 104], His: [108, 120], RB: [92, 160], LB: [130, 150], LV: [150, 170], RV: [70, 160], A: [96, 62] };
  function heart(el) {
    el.innerHTML = `<div class="seg">${condSel(st.id, 'heart')}<button class="btn on" id="lPlay">${st.run ? 'Pause' : 'Play'}</button><label>Speed <select id="lSpeed">${[0.1, 0.25, 0.5, 1].map(v => `<option ${v === st.speed ? 'selected' : ''} value="${v}">${v}×</option>`).join('')}</select></label><button class="btn" id="lNewH">New example</button></div>
      <div class="heartanim"><svg viewBox="20 10 200 200" width="260" height="260" aria-label="Conduction system"><path d="M60 40 C30 50 30 120 60 175 C80 205 120 210 150 195 C200 170 205 110 180 70 C165 40 120 30 100 45 C90 30 75 30 60 40 Z" class="hwall"/>
        <path id="hA" d="M45 45 C40 70 55 90 100 95 C140 95 160 80 165 55" class="hatria"/><path id="hV" d="M55 120 C60 170 90 200 125 198 C165 190 190 150 175 110 C150 115 120 118 55 120 Z" class="hvent"/>
        <circle id="hSA" cx="70" cy="40" r="7" class="hnode"/><circle id="hAV" cx="100" cy="104" r="7" class="hnode"/><path id="hHis" d="M100 104 L108 125 M108 125 L92 165 M108 125 L140 150 M140 150 L120 175 M140 150 L165 160" class="hbundle"/>
        <circle id="hFront" cx="70" cy="40" r="5" class="hfront"/><text x="58" y="30" class="tl" font-size="9">SA</text><text x="112" y="104" class="tl" font-size="9">AV</text><text x="112" y="130" class="tl" font-size="9">His</text></svg>
        <div><div class="paperwrap"><canvas id="lStrip"></canvas></div><p class="legend" id="lPhase"></p></div></div>
      <p class="legend">The cursor sweeps lead II and the Lewis ladder; the heart lights the structure that is active at that instant (SA → atria/P → AV-node delay/PR → His–Purkinje + ventricles/QRS → repolarisation/T). Red ladder segments are blocked impulses.</p>`;
    st.ecg = E.generate({ seed: st.seed, conditions: [st.id] }); st.t = 0; frame(); if (st.run) loop();
  }
  function phaseAt(e, t) {
    let ph = 'rest', b = null;
    for (const x of e.beats) {
      if (x.p != null && t >= x.p && t < x.p + 0.1) { ph = 'atria'; b = x; }
      if (x.p != null && x.q != null && t >= x.p + 0.1 && t < x.q) { ph = 'av'; b = x; }
      if (x.p != null && x.q == null && t >= x.p + 0.1 && t < x.p + 0.3) { ph = 'blocked'; b = x; }
      if (x.q != null && t >= x.q && t < x.q + 0.1) { ph = 'vent'; b = x; }
      if (x.q != null && t >= x.q + 0.1 && t < x.q + 0.42) { ph = ph === 'rest' ? 'repol' : ph; b = b || x; }
    }
    return ph;
  }
  function frame() {
    const e = st.ecg, W = Math.min(900, $('#labMain').clientWidth - 290), k = W / 260, H = 60 * k, ctx = cv('lStrip', W, H), th = A.theme();
    P.drawGrid(ctx, 260, 60, k, th); P.drawTrace(ctx, e.leads.II, e.fs, { x: 5, y: 24, t0: 0, t1: 10 }, k, { color: th.trace });
    P.drawLadder(ctx, e.ladder, 38, 5, k, th);
    const x = (5 + st.t * 25) * k; ctx.strokeStyle = th.danger; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    const ph = phaseAt(e, st.t), on = (id, v) => { const n = $('#' + id); if (n) n.classList.toggle('lit', v); };
    on('hSA', ph === 'atria' && e.beats.some(b => b.p != null && Math.abs(st.t - b.p) < 0.04)); on('hA', ph === 'atria'); on('hAV', ph === 'av' || ph === 'blocked'); on('hHis', ph === 'vent'); on('hV', ph === 'vent');
    const hv = $('#hV'); if (hv) hv.classList.toggle('repol', ph === 'repol'); const hav = $('#hAV'); if (hav) hav.classList.toggle('blocked', ph === 'blocked');
    { const f = $('#hFront'), b = e.beats.slice().reverse().find(x => (x.q != null && st.t >= x.q && st.t < x.q + 0.1) || (x.p != null && st.t >= x.p && st.t < (x.q != null ? x.q : x.p + 0.3)));
      let pt = null;
      if (b && b.q != null && st.t >= b.q) { const fr = (st.t - b.q) / 0.1; pt = ECGLab.pointAlong(fr < 0.5 ? [[100, 104], [108, 125], [140, 150], [165, 160]] : [[165, 160], [175, 110]], fr < 0.5 ? fr * 2 : fr * 2 - 1); }
      else if (b && b.p != null) { const end = b.q != null ? b.q : b.p + 0.3, fr = (st.t - b.p) / (end - b.p); pt = fr < 0.3 ? ECGLab.pointAlong([[70, 40], [96, 62], [100, 104]], fr / 0.3) : [100, 104]; }
      if (f) { f.style.visibility = pt ? 'visible' : 'hidden'; if (pt) { f.setAttribute('cx', pt[0].toFixed(1)); f.setAttribute('cy', pt[1].toFixed(1)); } } }
    const txt = { rest: 'Electrical diastole (TP segment): baseline.', atria: 'Atria depolarise → P wave.', av: 'AV-node delay → PR segment (isoelectric).', blocked: 'Impulse blocked in the AV node / His (no QRS).', vent: 'His–Purkinje + ventricles depolarise → QRS.', repol: 'Ventricles repolarise → ST segment and T wave.' }[ph];
    const p = $('#lPhase'); if (p) p.textContent = `t = ${st.t.toFixed(2)} s · ${txt}`;
  }
  function loop() { let last = performance.now(); const go = now => { st.t += (now - last) / 1000 * st.speed; last = now; if (st.t > 10) st.t = 0; frame(); raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go); }

  // ===================== vectors & VCG =====================
  function vector(el) {
    const e = E.generate({ seed: st.seed, conditions: [st.id] }), m = M.measure(e), b = m.beats.find(x => x.complete) || m.beats[0];
    const i0 = Math.round(b.on * e.fs), i1 = Math.round(b.off * e.fs), j1 = Math.round((b.tEnd || b.off + 0.35) * e.fs);
    const loopPts = (fx, fy, a, z) => { const o = []; for (let i = a; i <= z; i += 2) o.push([fx(i), fy(i)]); return o; };
    const L = e.leads, frontQ = loopPts(i => L.I[i], i => L.aVF[i], i0, i1), frontT = loopPts(i => L.I[i], i => L.aVF[i], i1, j1);
    const horQ = loopPts(i => L.V6[i], i => -L.V2[i], i0, i1), horT = loopPts(i => L.V6[i], i => -L.V2[i], i1, j1);
    const svg = (pts, ptsT, axes, title, lbl) => { const all = pts.concat(ptsT), s = 52 / Math.max(0.3, ...all.map(p => Math.hypot(p[0], p[1]))); const pth = q => q.map((p, i) => `${i ? 'L' : 'M'}${(70 + p[0] * s).toFixed(1)} ${(70 + p[1] * s).toFixed(1)}`).join(' ');
      return `<figure><svg viewBox="0 0 140 140" width="240" height="240" role="img" aria-label="${title}">${axes.map(([n, d]) => { const r = d * Math.PI / 180; return `<line x1="70" y1="70" x2="${70 + 62 * Math.cos(r)}" y2="${70 + 62 * Math.sin(r)}" class="ax"/><text x="${70 + 66 * Math.cos(r)}" y="${72 + 66 * Math.sin(r)}" font-size="7" text-anchor="middle" class="tl">${n}</text>`; }).join('')}
        <path d="${pth(pts)}" class="vq"/><path d="${pth(ptsT)}" class="vt"/>${lbl}</svg><figcaption>${title}</figcaption></figure>`; };
    const ax = m.axis * Math.PI / 180, arrow = `<line x1="70" y1="70" x2="${70 + 50 * Math.cos(ax)}" y2="${70 + 50 * Math.sin(ax)}" class="varr" marker-end="url(#ah)"/><defs><marker id="ah" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L6 3L0 6z" class="vah"/></marker></defs>`;
    el.innerHTML = `<div class="seg">${condSel(st.id, 'vector')}<button class="btn" id="lNewV">New example</button></div>
      <div class="vcg">${svg(frontQ, frontT, [['I', 0], ['II', 60], ['III', 120], ['aVF', 90], ['aVL', -30], ['aVR', -150]], `Frontal plane (x = I, y = aVF). Mean QRS axis ${m.axis}°`, arrow)}${svg(horQ, horT, [['V6', 0], ['V5', -20], ['V4', -55], ['V2', -90], ['V1', -110]], 'Horizontal plane (x = V6, y = −V2: anterior is up)', '')}</div>
      <p class="note"><b class="k-ins">Solid loop</b> = QRS (depolarisation), <b class="k-nor">dashed</b> = ST-T. The arrow is the measured mean QRS axis. A lead sees a positive deflection when the loop swings toward its axis (HS p.36, 39). Try LAHB (loop swings up-left), RBBB (late anterior-right terminal limb), LVH (large posterior loop), STEMI (ST-T loop points at the injured wall).</p>
      <div class="paperwrap"><canvas id="lVecCv"></canvas></div>`;
    A.sheet($('#lVecCv'), e, { maxW: Math.min(900, el.clientWidth), ladder: false });
  }

  // ===================== action potential curves =====================
  const AP = { // [RMP, phase-0 peak, plateau, plateau end (ms), repol end (ms), upstroke ms]
    normal: { rmp: -90, peak: 25, plat: 5, pe: 180, re: 300, up: 2, txt: 'Normal ventricular AP: RMP −90 mV, fast Na upstroke, Ca plateau, K repolarisation (phase 3) → QT.' },
    ischemia: { rmp: -70, peak: 5, plat: -10, pe: 120, re: 220, up: 6, txt: 'Ischaemic cell: K⁺ leaks out, RMP −70 (less negative), weak slow upstroke, short AP. At rest the injured zone is partly depolarised → injury current → TP baseline shift = ST elevation (transmural) or depression (subendocardial). AB p.10–11, HS p.52.' },
    hypok: { rmp: -100, peak: 28, plat: 3, pe: 200, re: 420, up: 2, u: true, txt: 'HypoK: RMP −100 (hyperpolarised), IKr conductance falls → phase 3 markedly prolonged and non-uniform → flat broad T, U wave, long QU, EADs → TdP. AB p.21–23.' },
    hyperk: { rmp: -75, peak: 5, plat: 0, pe: 120, re: 210, up: 7, txt: 'HyperK: RMP less negative (−75) → Na channels inactivated → slow small upstroke (wide QRS, P loss), faster K efflux → short steep phase 3 (peaked T, short QT). AB p.24–25.' }
  };
  function apPath(a, x0, k, y) { const t = [0, 10, 10 + a.up, 10 + a.up + 8, a.pe, a.re, 480], v = [a.rmp, a.rmp, a.peak, a.plat + 8, a.plat, a.rmp, a.rmp]; let s = ''; for (let i = 0; i < t.length; i++) s += `${i ? 'L' : 'M'}${(x0 + t[i] * k).toFixed(1)} ${y(v[i]).toFixed(1)} `; return s; }
  function apPts(pts, x0, k, y) { return pts.map(([t, v], i) => (i ? 'L' : 'M') + (x0 + t * k).toFixed(1) + ' ' + y(v).toFixed(1)).join(' '); }
  function ap(el) {
    const W = Math.min(720, el.clientWidth - 10), k = (W - 60) / 480, y = v => 20 + (40 - v) * 1.6, K = st.apK == null ? { hypok: 2.5, hyperk: 7, normal: 4, ischemia: 4 }[st.ap] : st.apK, I = st.apI == null ? (st.ap === 'ischemia' ? 1 : 0) : st.apI;
    st.apK = K; st.apI = I;
    const m = ECGLab.apModel({ k: K, isch: I }), n = ECGLab.apModel({ k: 4 }), ecgId = I >= 0.5 ? 'stemi_antsep' : K < 3.2 ? 'hypok' : K > 5.5 ? 'hyperk' : 'normal';
    const btns = Object.keys(AP).map(x => '<button class="btn ' + (st.ap === x ? 'on' : '') + '" data-lap="' + x + '">' + { normal: 'Normal', ischemia: 'Ischaemia', hypok: 'HypoK', hyperk: 'HyperK' }[x] + '</button>').join('');
    const ticks = [-100, -90, -70, 0, 25].map(v => '<text x="44" y="' + (y(v) + 3) + '" font-size="9" text-anchor="end" class="tl">' + v + '</text>').join('');
    el.innerHTML = '<div class="seg">' + btns + '</div>' +
      '<label class="morph"><span>K⁺</span><input type="range" id="lApK" min="1.5" max="9" step="0.1" value="' + K + '" aria-label="Serum potassium"><span data-noi18n>' + K.toFixed(1) + ' mEq/L</span></label>' +
      '<label class="morph"><span>Ischaemia</span><input type="range" id="lApI" min="0" max="1" step="0.05" value="' + I + '" aria-label="Ischaemia"><span data-noi18n>' + Math.round(I * 100) + '%</span></label>' +
      '<svg viewBox="0 0 ' + W + ' 250" width="' + W + '" height="250" role="img" aria-label="Action potential"><line x1="50" x2="' + W + '" y1="' + y(0) + '" y2="' + y(0) + '" class="ax"/>' + ticks +
      '<path d="' + apPts(n.pts, 50, k, y) + '" class="apn"/><path d="' + apPts(m.pts, 50, k, y) + '" class="apx"/><text x="' + (W - 4) + '" y="240" font-size="9" text-anchor="end" class="tl">ms →</text></svg>' +
      '<p class="note" data-noi18n>RMP ' + m.rmp.toFixed(0) + ' mV · phase-0 peak ' + m.peak.toFixed(0) + ' mV (Na⁺ availability ' + Math.round(m.vmax / 2) + '%) · plateau ' + m.plat.toFixed(0) + ' mV · AP duration ' + m.re.toFixed(0) + ' ms' + (m.u ? ' · late hump (U)' : '') + '</p>' +
      '<p>' + esc((AP[st.ap] || AP.normal).txt) + '</p><p class="note"><b class="k-nor">Green</b> = normal AP (K⁺ 4), <b class="k-aff">red</b> = this cell. RMP follows the K⁺ (Nernst) shift; upstroke follows Na-channel availability; duration follows K⁺ currents and ischaemia. Below: the matching ECG preset.</p><div class="paperwrap"><canvas id="lApCv"></canvas></div><button class="linkbtn" data-cond="' + ecgId + '">Open ' + esc(name(ecgId)) + ' →</button>';
    A.sheet($('#lApCv'), E.generate({ seed: st.seed, conditions: [ecgId] }), { maxW: W, ladder: false });
  }
  function apOld(el) {
    const W = Math.min(720, el.clientWidth - 10), k = (W - 60) / 480, y = v => 20 + (40 - v) * 1.6, a = AP[st.ap], n = AP.normal;
    const ecgId = { ischemia: 'stemi_antsep', hypok: 'hypok', hyperk: 'hyperk', normal: 'normal' }[st.ap];
    el.innerHTML = `<div class="seg">${Object.keys(AP).map(x => `<button class="btn ${st.ap === x ? 'on' : ''}" data-lap="${x}">${{ normal: 'Normal', ischemia: 'Ischaemia', hypok: 'HypoK', hyperk: 'HyperK' }[x]}</button>`).join('')}</div>
      <svg viewBox="0 0 ${W} 250" width="${W}" height="250" role="img" aria-label="Action potential"><line x1="50" x2="${W}" y1="${y(0)}" y2="${y(0)}" class="ax"/>${[-100, -90, -70, 0, 25].map(v => `<text x="44" y="${y(v) + 3}" font-size="9" text-anchor="end" class="tl">${v}</text>`).join('')}
        <path d="${apPath(n, 50, k, y)}" class="apn"/>${st.ap !== 'normal' ? `<path d="${apPath(a, 50, k, y)}" class="apx"/>` : ''}<text x="${W - 4}" y="240" font-size="9" text-anchor="end" class="tl">ms →</text></svg>
      <p>${esc(a.txt)}</p><p class="note"><b class="k-nor">Green</b> = normal AP, <b class="k-aff">red</b> = ${esc(st.ap)}. Below: the resulting ECG (same engine).</p><div class="paperwrap"><canvas id="lApCv"></canvas></div><button class="linkbtn" data-cond="${ecgId}">Open ${esc(name(ecgId))} →</button>`;
    A.sheet($('#lApCv'), E.generate({ seed: st.seed, conditions: [ecgId] }), { maxW: W, ladder: false });
  }

  // ===================== artifact lab =====================
  const ARTS = {
    rev_la_ra: { n: 'Limb-lead reversal (LA ↔ RA)', tell: 'Lead I is negative (P, QRS and T all inverted) and aVR looks upright, yet the rhythm is regular sinus: think reversed arm leads before dextrocardia. HS p.45.' },
    rev_la_ll: { n: 'Limb-lead reversal (LA ↔ LL)', tell: 'Leads I and II swap, III inverts, aVL and aVF swap; P in I larger than in II. Easy to miss: compare with a previous ECG. [external]' },
    rev_ra_ll: { n: 'Limb-lead reversal (RA ↔ LL)', tell: 'Lead II inverts (P, QRS, T negative in II); I and III invert and swap. [external]' },
    rev_rl_ra: { n: 'Neutral (RL) ↔ RA reversal', tell: 'Lead II is almost a flat line: it now measures between the two legs. [external]' },
    rev_rl_la: { n: 'Neutral (RL) ↔ LA reversal', tell: 'Lead III is almost a flat line: it now measures between the two legs. [external]' },
    precordial: { n: 'Precordial misplacement (V1 ↔ V3)', tell: 'R-wave progression breaks: V1 shows a bigger r than V2 and V3 looks like V1. Re-check electrode positions before calling poor R-wave progression or an old MI. [external]' },
    speed50: { n: 'Wrong paper speed (50 mm/s)', tell: 'Everything looks twice as wide and the rate looks halved; the calibration pulse is 10 mm wide instead of 5. Always check speed and gain first. HS p.41, 51.' },
    gain20: { n: 'Wrong gain (20 mm/mV)', tell: 'Every complex is twice as tall (pseudo-LVH, exaggerated ST); the calibration pulse is 20 mm tall. Check calibration first. HS p.41, 51.' },
    tremor: { n: 'Tremor (e.g. Parkinson)', tell: 'Irregular high-frequency noise on the baseline of the limb leads; underlying rhythm visible between bursts. HS p.45.' },
    mains: { n: '50 Hz electrical interference', tell: 'Regular fine oscillation that thickens the line in every lead: an electrical device nearby. HS p.45.' },
    wander: { n: 'Baseline wander (breathing / loose electrode)', tell: 'Slow undulating baseline; measure ST against the local TP, not the paper line.' },
    none: { n: 'No artifact (true pathology)', tell: 'Clean trace: the abnormality is real.' }
  };
  function applyArt(e, kind, r) { if (window.ECGLab && kind !== 'none') return ECGLab.applyArtifact(e, kind, r); return applyArtOld(e, kind, r); }
  function applyArtOld(e, kind, r) {
    const L = {}; for (const k of Object.keys(e.leads)) L[k] = Float32Array.from(e.leads[k]);
    const n = L.I.length, fs = e.fs;
    if (kind === 'reversal') { for (let i = 0; i < n; i++) { const I = e.leads.I[i], II = e.leads.II[i], III = e.leads.III[i]; L.I[i] = -I; L.II[i] = III; L.III[i] = II; L.aVR[i] = e.leads.aVL[i]; L.aVL[i] = e.leads.aVR[i]; } }
    if (kind === 'tremor') { const lim = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF']; for (const k of lim) for (let i = 0; i < n; i++) L[k][i] += (Math.sin(i / fs * 2 * Math.PI * 5.5) > 0.2 ? 1 : 0.2) * (r() - 0.5) * 0.25; }
    if (kind === 'mains') for (const k of Object.keys(L)) for (let i = 0; i < n; i++) L[k][i] += 0.06 * Math.sin(2 * Math.PI * 50 * i / fs);
    if (kind === 'wander') for (const k of Object.keys(L)) { const ph = r() * 6; for (let i = 0; i < n; i++) L[k][i] += 0.35 * Math.sin(2 * Math.PI * 0.28 * i / fs + ph); }
    return Object.assign({}, e, { leads: L });
  }
  function artifact(el) {
    if (!st.artCase) newArt();
    const c = st.artCase, opts = Object.keys(ARTS);
    el.innerHTML = `<p><b>Artifact or pathology?</b> Name what you see. Underlying condition: hidden until you answer.</p><div class="paperwrap"><canvas id="lArtCv"></canvas></div>
      <div class="seg">${opts.map(k => `<button class="btn ${st.artAns ? (k === c.kind ? 'right' : k === st.artAns ? 'wrong' : '') : ''}" data-lart="${k}" ${st.artAns ? 'disabled' : ''}>${esc(ARTS[k].n)}</button>`).join('')}</div>
      ${st.artAns ? `<div class="qfb ${st.artAns === c.kind ? 'ok' : 'bad'}"><b>${esc(ARTS[c.kind].n)}.</b> ${esc(ARTS[c.kind].tell)} Underlying tracing: <button class="linkbtn" data-cond="${c.id}">${esc(name(c.id))}</button>.</div><button class="btn on" id="lArtNext">Next</button>` : ''}`;
    A.sheet($('#lArtCv'), applyArt(E.generate({ seed: c.seed, conditions: [c.id] }), c.kind, E.rng(c.seed)), { maxW: Math.min(1000, el.clientWidth), ladder: false });
  }
  function newArt() { const kinds = Object.keys(ARTS), ids = ['normal', 'sinus_brady', 'lahb', 'rbbb', 'stemi_inf_rv', 'lvh', 'af', 'pericarditis', 'hyperk']; st.artCase = { kind: kinds[Math.floor(Math.random() * kinds.length)], id: ids[Math.floor(Math.random() * ids.length)], seed: rnd() }; st.artAns = null; }

  // ===================== draw-it =====================
  function drawIt(el) {
    const d = st.draw, e = E.generate({ seed: 3, conditions: [d.id] }), mm = M.measure(e), b = mm.beats.find(x => x.complete) || mm.beats[0], t0 = Math.max(0, (b.pOn || b.on - 0.2) - 0.1), t1 = t0 + 1.0;
    d.e = e; d.t0 = t0; d.t1 = t1;
    el.innerHTML = `<div class="seg">${condSel(d.id, 'draw')}<button class="btn" id="lDrawClear">Clear</button><button class="btn on" id="lDrawShow">${d.shown ? 'Hide' : 'Reveal'} the real lead II</button></div>
      <p>Draw one beat of <b>${esc(name(d.id))}</b> in lead II (P → QRS → T) from left to right. 1 s window, 25 mm/s, 10 mm/mV. Then reveal: the score combines shape (correlation), amplitude (peak-to-peak in mm) and timing (QRS and T peaks within 100 ms).</p>
      <div class="paperwrap drawwrap"><canvas id="lDraw"></canvas></div><p id="lDrawScore" class="qbig"></p>`;
    redrawDraw();
  }
  function redrawDraw() {
    const d = st.draw, k = Math.min(6, ($('#labMain').clientWidth - 10) / 30), W = 30 * k, H = 50 * k, ctx = cv('lDraw', W, H), th = A.theme();
    d.k = k; P.drawGrid(ctx, 30, 50, k, th);
    ctx.strokeStyle = th.ink; ctx.lineWidth = 2.2; ctx.beginPath(); d.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
    if (d.shown) {
      P.drawTrace(ctx, d.e.leads.II, d.e.fs, { x: 2.5 - d.t0 * 25, y: 30, t0: d.t0, t1: d.t1 }, k, { color: th.danger, width: 1.8 });
      const s = $('#lDrawScore'); if (s) { if (d.pts.length > 10) { const pts = d.pts.map(([x, y]) => [d.t0 + (x / d.k - 2.5) / 25, (30 - y / d.k) / 10]), r = ECGLab.drawScore(pts, d.e.leads.II, d.e.fs, d.t0), pc = v => Math.round(v * 100) + '%'; s.textContent = `Score ${pc(r.total)} · shape ${pc(r.shape)} · amplitude ${pc(r.amp)} · timing ${pc(r.timing)}`; } else s.textContent = 'Draw first, then reveal.'; }
    } else { const s = $('#lDrawScore'); if (s) s.textContent = ''; }
  }
  function score(d) {
    const N = 120, a = [], b = []; const pts = d.pts.slice().sort((p, q) => p[0] - q[0]);
    for (let i = 0; i < N; i++) {
      const xmm = 2.5 + i / (N - 1) * 25, x = xmm * d.k, t = d.t0 + i / (N - 1) * 1.0;
      let j = pts.findIndex(p => p[0] >= x); if (j < 0) j = pts.length - 1; a.push(-pts[Math.max(0, j)][1]);
      b.push(d.e.leads.II[Math.round(t * d.e.fs)]);
    }
    const z = v => { const m = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length) || 1; return v.map(x => (x - m) / sd); };
    const za = z(a), zb = z(b); return za.reduce((s, x, i) => s + x * zb[i], 0) / N;
  }

  // ===================== serial ECGs =====================
  function serial(el) {
    const withStages = ORDER.filter(id => COND[id].preset.stageOrder && COND[id].preset.stageOrder.length > 1);
    if (!withStages.includes(st.serialId)) st.serialId = withStages.includes(st.id) ? st.id : 'stemi_antsep';
    const c = COND[st.serialId], so = c.preset.stageOrder, seed = st.seed;
    const ms = so.map(s => { const e = E.generate({ seed, conditions: [{ id: c.id, stage: s }] }); return { s, e, m: M.measure(e) }; });
    const ch = (a, b) => { const out = []; for (const l of E.LEADS12) { const d = b.m.stMm[l] - a.m.stMm[l]; if (Math.abs(d) >= 1) out.push(`ST ${l} ${d > 0 ? '↑' : '↓'}${Math.abs(d).toFixed(1)}`); const dt = (b.m.leads[l].T - a.m.leads[l].T) * 10; if (Math.abs(dt) >= 3) out.push(`T ${l} ${dt > 0 ? '↑' : '↓'}${Math.abs(dt).toFixed(0)}`); const dq = (b.m.leads[l].qDur || 0) - (a.m.leads[l].qDur || 0); if (dq >= 30) out.push(`new Q ${l}`); } if (Math.abs(b.m.qrs - a.m.qrs) >= 20) out.push(`QRS ${a.m.qrs}→${b.m.qrs}`); return out.slice(0, 8).join(', ') || 'no major change'; };
    el.innerHTML = `<div class="seg"><select data-lsel="serial" aria-label="Condition">${withStages.map(x => `<option value="${x}" ${x === st.serialId ? 'selected' : ''}>${esc(name(x))}</option>`).join('')}</select><button class="btn" id="lNewS">New patient</button></div>
      <p>Same patient, serial ECGs (${esc(c.preset.stageLabel || 'stage')}). Compare each with the previous one: change over time confirms an active process (AB p.14: repeat every 5–10 min).</p>
      <div class="serial">${ms.map((x, i) => `<div><h2 class="sec">${i + 1}. ${esc(x.s)}${c.preset.stageTimes ? ' · ' + esc(c.preset.stageTimes[x.s]) : ''}</h2><div class="paperwrap"><canvas id="lSer${i}"></canvas></div><p class="legend">${i ? 'vs previous: ' + esc(ch(ms[i - 1], x)) : 'baseline of the series'}</p></div>`).join('')}</div>`;
    ms.forEach((x, i) => A.sheet($('#lSer' + i), x.e, { maxW: Math.min(1000, el.clientWidth), ladder: false }));
  }

  // ===================== teach-back =====================
  const STOP = new Set('the and with from that this into than then when which while there their they them have been more less only also over under into each every very will would could should about after before because between other these those where your what does done make made like'.split(' '));
  const keyTerms = c => { const txt = [c.causalChain.whatBreaks.en, c.causalChain.vectorEffect.en, c.causalChain.onPaper.en].join(' '); const w = (txt.match(/[A-Za-z][A-Za-z0-9′'–-]{3,}|V\d|aVR|aVL|aVF|PR|QRS|STE|STD|QT/g) || []).map(x => x.replace(/[.,;:]$/, '')); const f = {}; w.forEach(x => { const k = x.toLowerCase(); if (!STOP.has(k)) f[k] = (f[k] || 0) + 1; }); return Object.entries(f).sort((a, b) => b[1] - a[1]).slice(0, 10).map(x => x[0]); };
  function teach(el) {
    const c = COND[st.id], saved = store.get('teach', {})[st.id] || {}, done = st.teach[st.id];
    el.innerHTML = `<div class="seg">${condSel(st.id, 'teach')}</div><p>Explain <b>${esc(name(st.id))}</b> to a classmate, in your own words, before peeking. Three boxes = the Atlas causal chain.</p>
      <div class="teach">${[['wb', 'What breaks?'], ['ve', 'What happens to the vectors?'], ['op', 'What do you see on paper (which leads)?']].map(([k, l]) => `<label>${l}<textarea data-teach="${k}" rows="3">${esc(saved[k] || '')}</textarea></label>`).join('')}</div>
      <button class="btn on" id="lTeachCheck">Compare with the Atlas</button>
      ${done ? (() => { const kw = keyTerms(c), mine = Object.values(saved).join(' '), r = QC.keywords(mine, kw); return `<div class="qfb ${r.hit.length >= kw.length / 2 ? 'ok' : 'bad'}"><b>Key terms covered: ${r.hit.length}/${kw.length}</b><p>${r.hit.map(k => `<span class="chip okc">✓ ${esc(k)}</span>`).join(' ')} ${r.miss.map(k => `<span class="chip">✗ ${esc(k)}</span>`).join(' ')}</p>
        <div class="causal">${[['What breaks', c.causalChain.whatBreaks], ['Vector effect', c.causalChain.vectorEffect], ['On paper', c.causalChain.onPaper]].map(([h, x], i) => `${i ? '<span class="arr">→</span>' : ''}<div class="box"><b>${h}</b>${esc(x.en)} ${srcChips(x.src)}</div>`).join('')}</div></div>`; })() : ''}`;
  }

  // ===================== readiness =====================
  function readiness(el) {
    let db = null; try { db = JSON.parse(localStorage.getItem('ecg.quiz') || 'null'); } catch (e) { db = null; }
    const att = (db && db.attempts) || [], QS = D.questions || [], QI = Object.fromEntries(QS.map(q => [q.id, q])), terms = store.get('terms', {}), teachS = store.get('teach', {});
    const hy = ORDER.filter(id => COND[id].examYield.level !== 'Low' && id !== 'normal');
    const rows = hy.map(id => {
      const a = att.filter(x => QI[x.qid] && QI[x.qid].conditions.includes(id) && !x.hints).slice(-6), acc = a.length ? a.reduce((s, x) => s + x.frac, 0) / a.length : null;
      const cards = (COND[id].flashcards || []).length, known = (COND[id].flashcards || []).filter((f, i) => terms[id + ':' + i] && terms[id + ':' + i].box >= 3).length;
      const tb = teachS[id] ? 1 : 0;
      const rd = QC.readiness(db, QS, id, Date.now()), score = rd.score;
      return { id, acc, n: a.length, known, cards, tb, score, rd };
    }).sort((x, y) => (COND[y.id].examYield.level === 'High') - (COND[x.id].examYield.level === 'High') || x.score - y.score);
    const high = rows.filter(r => COND[r.id].examYield.level === 'High'), ready = high.filter(r => r.score >= 0.6).length;
    const dl = A.daysToExam(), weak = high.filter(r => r.score < 0.6).slice(0, 5);
    el.innerHTML = `<h1>Readiness</h1><p class="qbig">${Math.round(100 * ready / Math.max(1, high.length))}% <span class="legend">of High-yield conditions ready (readiness ≥ 60%) · ${esc(QC.countdownText(dl, A.S.lang === 'he'))}</span></p>
      <p>${weak.length ? `Today: ${weak.map(r => `<button class="linkbtn" data-cond="${r.id}">${esc(name(r.id))}</button>`).join(', ')}. Then run <a href="#quiz">Drill my weakest</a>.` : 'All High-yield conditions look ready. Keep the drill queue empty and do one exam simulation a day.'}</p>
      <table class="meas ready"><thead><tr><th>Condition</th><th>Yield</th><th>Unaided quiz (last 6)</th><th>Hebrew terms</th><th>Teach-back</th><th>Memory now</th><th>Calibration</th><th>Readiness</th></tr></thead><tbody>${rows.map(r => `<tr><td><button class="linkbtn" data-cond="${r.id}">${esc(name(r.id))}</button></td><td>${esc(COND[r.id].examYield.level)}</td><td>${r.acc == null ? '–' : Math.round(r.acc * 100) + '% (' + r.n + ')'}</td><td>${r.known}/${r.cards}</td><td>${r.tb ? '✓' : '–'}</td><td>${r.rd.n || r.rd.R ? Math.round(r.rd.R * 100) + '%' : '–'}</td><td>${r.rd.cal == null ? '–' : Math.round(r.rd.cal * 100) + '%'}</td><td><span class="rbar" style="--v:${r.score.toFixed(2)}"></span>${Math.round(r.score * 100)}%</td></tr>`).join('')}</tbody></table>
      <p class="legend">Readiness = memory now (spaced-repetition retrievability: 90% at the due time, fading after it) × unaided accuracy (last 6) × calibration (how well your Sure / Think so / Guess tags match your results). Hinted attempts don't count. Hebrew terms and teach-back are shown for reference.</p>`;
  }

  // ===================== Anki CSV export =====================
  const csvq = s => '"' + String(s == null ? '' : s).replace(/"/g, '""').replace(/\r?\n/g, '<br>') + '"';
  function ankiCsv(kind) {
    const rows = [];
    if (kind !== 'cond') for (const id of ORDER) (COND[id].flashcards || []).forEach(f => rows.push([f.he, `${f.en}<br><small>${COND[id].names.en} · ${f.src.join(', ')}</small>`, 'ecg hebrew ' + COND[id].category]));
    if (kind !== 'terms') for (const id of ORDER) { const c = COND[id]; rows.push([`${c.names.en}<br>${c.names.he}<br><i>What does it look like on the ECG?</i>`, `${c.causalChain.onPaper.en}<br>${c.defaultBullets.map(b => '• ' + b.en).join('<br>')}<br><small>${c.causalChain.onPaper.src.join(', ')}</small>`, 'ecg atlas ' + c.category + ' yield_' + c.examYield.level]); }
    return '#separator:Comma\n#html:true\n#tags column:3\n' + rows.map(r => r.map(csvq).join(',')).join('\n') + '\n';
  }
  function anki(el) {
    const n1 = ORDER.reduce((s, id) => s + (COND[id].flashcards || []).length, 0);
    el.innerHTML = `<h1>Anki export</h1><p>CSV files Anki imports directly (File → Import; the header lines set the separator, HTML and the tag column).</p>
      <div class="seg"><button class="btn on" data-lanki="terms">Hebrew terms (${n1} cards)</button><button class="btn on" data-lanki="cond">Condition cards (${ORDER.length})</button><button class="btn" data-lanki="all">Both</button></div>
      <p class="legend">Front/back/tags. Hebrew cards: Hebrew → English with the source page. Condition cards: name → what it looks like on paper + the 3 key bullets.</p>`;
  }
  function download(name_, text) { window.ECGSave(name_, text, "text/csv;charset=utf-8"); }

  const TOOL = { heart, vector, ap, artifact, draw: drawIt, serial, teach, ready: readiness, anki };
  const lab = { render, st };
  lab.click = function (t, ds) {
    const el = $('#labMain');
    if (ds.ltool) { st.tool = ds.ltool; history.replaceState(null, '', '#lab-' + ds.ltool); render($('#pageView')); return true; }
    if (t.id === 'lPlay') { st.run = !st.run; t.textContent = st.run ? 'Pause' : 'Play'; if (st.run) loop(); else stop(); return true; }
    if (t.id === 'lNewH') { st.seed = rnd(); heart(el); return true; }
    if (t.id === 'lNewV') { st.seed = rnd(); vector(el); return true; }
    if (t.id === 'lNewS') { st.seed = rnd(); serial(el); return true; }
    if (ds.lap) { st.ap = ds.lap; st.apK = null; st.apI = null; ap(el); return true; }
    if (ds.lart) { st.artAns = ds.lart; artifact(el); return true; }
    if (t.id === 'lArtNext') { newArt(); artifact(el); return true; }
    if (t.id === 'lDrawClear') { st.draw.pts = []; st.draw.shown = false; redrawDraw(); return true; }
    if (t.id === 'lDrawShow') { st.draw.shown = !st.draw.shown; t.textContent = (st.draw.shown ? 'Hide' : 'Reveal') + ' the real lead II'; redrawDraw(); return true; }
    if (t.id === 'lTeachCheck') { st.teach[st.id] = true; teach(el); return true; }
    if (ds.lanki) { download(`ecg-${ds.lanki}-anki.csv`, ankiCsv(ds.lanki)); return true; }
    return false;
  };
  document.addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.lsel; if (!k) { if (e.target.id === 'lSpeed') st.speed = +e.target.value; return; }
    if (k === 'serial') st.serialId = e.target.value; else if (k === 'draw') { st.draw.id = e.target.value; st.draw.pts = []; st.draw.shown = false; } else st.id = e.target.value;
    TOOL[st.tool]($('#labMain'));
  });
  document.addEventListener('input', e => { if (e.target.id === 'lApK' || e.target.id === 'lApI') { if (e.target.id === 'lApK') st.apK = +e.target.value; else st.apI = +e.target.value; const el = $('#labMain'); if (el) { const f = e.target.id; ap(el); const n = $('#' + f); if (n) n.focus(); } return; } const k = e.target.dataset && e.target.dataset.teach; if (k) { const all = store.get('teach', {}); all[st.id] = Object.assign(all[st.id] || {}, { [k]: e.target.value }); store.set('teach', all); } });
  // draw-it pointer
  let drawing = false;
  document.addEventListener('pointerdown', e => { if (e.target.id !== 'lDraw') return; drawing = true; e.target.setPointerCapture(e.pointerId); const r = e.target.getBoundingClientRect(); st.draw.pts = [[e.clientX - r.left, e.clientY - r.top]]; st.draw.shown = false; redrawDraw(); });
  document.addEventListener('pointermove', e => { if (!drawing || e.target.id !== 'lDraw') return; const r = e.target.getBoundingClientRect(); st.draw.pts.push([e.clientX - r.left, e.clientY - r.top]); redrawDraw(); });
  document.addEventListener('pointerup', () => { drawing = false; });
  window.addEventListener('hashchange', () => { if (!/^#lab/.test(location.hash)) stop(); });
  A.views.lab = lab;
  A.labCsv = ankiCsv; // exposed for tests
})();
