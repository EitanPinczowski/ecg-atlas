/* Lab maths (UMD, tested): artifact transforms (every limb-electrode reversal, precordial misplacement, wrong speed / gain, noise),
   Draw-it scoring (shape + amplitude + timing), parametric 5-phase ventricular action potential driven by K⁺ and ischaemia,
   and the activation-front position for the heart animation. */
(function (root) {
  'use strict';
  const clone = e => { const L = {}; for (const k of Object.keys(e.leads)) L[k] = Float32Array.from(e.leads[k]); return Object.assign({}, e, { leads: L }); };
  // electrode swaps: [electrode placed on the RA position, LA position, LL position]; RL (ground) sits at leg potential ≈ LL
  const SWAP = { rev_la_ra: ['LA', 'RA', 'LL'], rev_la_ll: ['RA', 'LL', 'LA'], rev_ra_ll: ['LL', 'LA', 'RA'], rev_rl_ra: ['RL', 'LA', 'LL'], rev_rl_la: ['RA', 'RL', 'LL'] };
  function applyArtifact(e, kind, r) {
    r = r || Math.random; const o = clone(e), L = o.leads, n = L.I.length, fs = e.fs;
    if (SWAP[kind]) {
      const [a, b, c] = SWAP[kind];
      for (let i = 0; i < n; i++) {
        const I = e.leads.I[i], II = e.leads.II[i], RA = -(I + II) / 3, LA = RA + I, LL = RA + II, pot = { RA, LA, LL, RL: LL };
        const ra = pot[a], la = pot[b], ll = pot[c], wct = (ra + la + ll) / 3;
        L.I[i] = la - ra; L.II[i] = ll - ra; L.III[i] = ll - la; L.aVR[i] = ra - (la + ll) / 2; L.aVL[i] = la - (ra + ll) / 2; L.aVF[i] = ll - (ra + la) / 2;
        for (const v of Object.keys(L)) if (v[0] === 'V') L[v][i] = e.leads[v][i] - wct;
      }
    }
    if (kind === 'precordial') { const t = L.V1; L.V1 = L.V3; L.V3 = t; } // V1 and V3 electrodes swapped: R-wave progression breaks
    if (kind === 'tremor') for (const k of ['I', 'II', 'III', 'aVR', 'aVL', 'aVF']) for (let i = 0; i < n; i++) L[k][i] += (Math.sin(i / fs * 2 * Math.PI * 5.5) > 0.2 ? 1 : 0.2) * (r() - 0.5) * 0.25;
    if (kind === 'mains') for (const k of Object.keys(L)) for (let i = 0; i < n; i++) L[k][i] += 0.06 * Math.sin(2 * Math.PI * 50 * i / fs);
    if (kind === 'wander') for (const k of Object.keys(L)) { const ph = r() * 6; for (let i = 0; i < n; i++) L[k][i] += 0.35 * Math.sin(2 * Math.PI * 0.28 * i / fs + ph); }
    if (kind === 'speed50') { for (const k of Object.keys(L)) { const x = e.leads[k]; for (let i = 0; i < n; i++) L[k][i] = x[Math.floor(i / 2)]; } o.speed = 50; }
    if (kind === 'gain20' || kind === 'gain5') { const g = kind === 'gain20' ? 2 : 0.5; for (const k of Object.keys(L)) for (let i = 0; i < n; i++) L[k][i] *= g; o.gain = g; }
    return o;
  }
  // Draw-it: drawn = [[t s, mV]] in the 1-s window starting at t0; truth = lead II samples. shape = z-scored correlation,
  // amp = peak-to-peak match, timing = QRS-peak and T-peak time match (±100 ms → 0).
  function drawScore(drawn, truth, fs, t0) {
    const N = 200, a = [], b = [], pts = drawn.slice().sort((p, q) => p[0] - q[0]);
    if (pts.length < 5) return { shape: 0, amp: 0, timing: 0, total: 0 };
    for (let i = 0; i < N; i++) { const t = t0 + i / (N - 1); let j = pts.findIndex(p => p[0] >= t); if (j < 0) j = pts.length - 1; const p1 = pts[Math.max(0, j)], p0 = pts[Math.max(0, j - 1)], u = p1[0] > p0[0] ? (t - p0[0]) / (p1[0] - p0[0]) : 1; a.push(p0[1] + (p1[1] - p0[1]) * Math.max(0, Math.min(1, u))); b.push(truth[Math.min(truth.length - 1, Math.round(t * fs))]); }
    const z = v => { const m = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length) || 1; return v.map(x => (x - m) / sd); };
    const za = z(a), zb = z(b), shape = Math.max(0, za.reduce((s, x, i) => s + x * zb[i], 0) / N);
    const rng = v => Math.max(...v) - Math.min(...v), ra = rng(a), rb = rng(b) || 1, amp = Math.max(0, 1 - Math.abs(ra - rb) / rb);
    const base = v => { const s = v.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
    const peakIdx = (v, from, to) => { const m = base(v); let bi = from, bv = -1; for (let i = from; i < to; i++) if (Math.abs(v[i] - m) > bv) { bv = Math.abs(v[i] - m); bi = i; } return bi; };
    const qa = peakIdx(a, 0, N), qb = peakIdx(b, 0, N), ta = peakIdx(a, Math.min(N - 1, qa + 20), N), tb = peakIdx(b, Math.min(N - 1, qb + 20), N);
    const dt = (x, y) => Math.abs(x - y) / (N - 1); // seconds
    const timing = Math.max(0, 1 - (dt(qa, qb) + dt(ta, tb)) / 2 / 0.1);
    return { shape, amp, timing, total: 0.5 * shape + 0.25 * amp + 0.25 * timing };
  }
  /* 5-phase ventricular AP. RMP follows the K⁺ Nernst shift (−90 mV at 4 mEq/L; ≈ −100 at 2.5, ≈ −75 at 7: AB p.21–25) and ischaemia
     (+20 mV at full ischaemia: −70). Phase-0 height/speed follow Na-channel availability at that RMP; APD shortens with high K⁺ (more IKr)
     and ischaemia (IKATP), lengthens with low K⁺; hypoK adds a U-like late hump. Times in ms, voltages in mV. */
  function apModel(o) {
    const k = Math.max(1.5, Math.min(10, o.k == null ? 4 : o.k)), isch = Math.max(0, Math.min(1, o.isch || 0));
    const rmp = -90 + 61.5 * Math.log10(k / 4) + 20 * isch;
    const h = v => 1 / (1 + Math.exp((v + 72) / 8)), avail = Math.min(1, h(rmp) / h(-90));
    const peak = rmp + 115 * avail, up = 2 / Math.max(0.15, avail), plat = 5 - 15 * isch - 3 * Math.max(0, k - 5);
    const re = 300 * Math.pow(4 / k, 0.6) * (1 - 0.27 * isch), pe = re * 0.6;
    const pts = [[0, rmp], [10, rmp], [10 + up, peak], [10 + up + 8, plat + 8], [10 + pe, plat], [10 + re, rmp]];
    if (k < 3) pts.push([10 + re + 60, rmp + 6 * (3 - k)], [10 + re + 140, rmp]);
    pts.push([480, rmp]);
    return { k, isch, rmp, peak, up, plat, pe, re, vmax: 200 * avail, u: k < 3, pts, phases: ['4 rest', '0 upstroke', '1 notch', '2 plateau', '3 repolarisation'] };
  }
  // activation front for the heart animation: point at fraction f along a polyline [[x,y]…]
  function pointAlong(poly, f) {
    const seg = []; let tot = 0; for (let i = 1; i < poly.length; i++) { const d = Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]); seg.push(d); tot += d; }
    let s = Math.max(0, Math.min(1, f)) * tot; for (let i = 0; i < seg.length; i++) { if (s <= seg[i] || i === seg.length - 1) { const u = seg[i] ? Math.min(1, s / seg[i]) : 0; return [poly[i][0] + (poly[i + 1][0] - poly[i][0]) * u, poly[i][1] + (poly[i + 1][1] - poly[i][1]) * u]; } s -= seg[i]; }
    return poly[poly.length - 1];
  }
  const api = { applyArtifact, drawScore, apModel, pointAlong, SWAP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ECGLab = api;
})(typeof self !== 'undefined' ? self : this);
