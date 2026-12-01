/* Measurements from the generated signal. Beat marks (ecg.beats[].q) only anchor the search
   window, like a QRS detector; every fiducial is located on the waveform itself. */
(function (root) {
  'use strict';
  const L12 = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
  const TH = { qtcM: 440, qtcF: 460, steMm: 1, steV23Mm: 2, cornellM: 24, cornellF: 20, cornellLitM: 28, sokolow: 35, prLo: 120, prHi: 200, qrsWide: 120, slope: 0.05, pEnv: 0.05 };
  const med = a => { const s = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
  const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
  const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) * (x - m)))); };

  function measure(ecg, o) {
    o = o || {};
    const fs = ecg.fs, L = ecg.leads, n = L.II.length, I = t => Math.max(0, Math.min(n - 1, Math.round(t * fs)));
    const sp = new Float32Array(n);
    for (const l of L12) { const x = L[l]; for (let i = 1; i < n - 1; i++) sp[i] += Math.abs(x[i + 1] - x[i - 1]) * fs / 2; }
    // pacemaker spikes (1–2 samples, huge slope) are blanked so they don't masquerade as the QRS; their times are kept
    const spikes = [];
    { const x = L.II, y = L.aVF; for (let i = 2; i < n - 2; i++) { const d = Math.abs(x[i] - (x[i - 2] + x[i + 2]) / 2) + Math.abs(y[i] - (y[i - 2] + y[i + 2]) / 2); if (d > 0.5 && (!spikes.length || i - spikes[spikes.length - 1] > 10)) spikes.push(i); } }
    for (const i of spikes) for (let j = Math.max(0, i - 4); j <= Math.min(n - 1, i + 4); j++) sp[j] = 0;
    const sp0 = Float32Array.from(sp); // raw spatial slope (before the max filter), for the TP search
    { const h = 5, f = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let j = Math.max(0, i - h); j <= Math.min(n - 1, i + h); j++) if (sp[j] > m) m = sp[j]; f[i] = m; } sp.set(f); }
    const qb = ecg.beats.filter(b => b.q != null && b.q < n / fs - 0.06).sort((a, b) => a.q - b.q);
    const leadsAll = Object.keys(L);
    // ---- pass 1: QRS onset/offset from the 12-lead spatial slope (max-filtered to bridge the slope null at the R peak)
    const out = qb.map((b, k) => {
      const a = I(b.q), nextQ = k + 1 < qb.length ? I(qb[k + 1].q) : n - 1;
      let pk = 0, pi = a;
      for (let i = Math.max(1, a - I(0.03)); i <= Math.min(n - 2, a + I(0.12)); i++) if (sp[i] > pk) { pk = sp[i]; pi = i; }
      const thr = TH.slope * pk;
      const onMin = Math.max(1, a - I(0.07), k ? I(qb[k - 1].q) + I(0.12) : 1);
      // walk out to 5% of the peak slope, or stop early at a slope valley (T or F wave fused with the QRS at fast rates)
      const valley = (i, j) => sp[i] < 0.2 * pk && sp[j] > sp[i] * 1.05;
      let on = pi; while (on > onMin && sp[on - 1] > thr && !valley(on, on - 3)) on--;
      let off = pi, quiet = 0;
      for (let i = pi; i < Math.min(nextQ - I(0.05), pi + I(0.22)); i++) { if (sp[i] < thr) { if (++quiet >= 3) { off = i - 3; break; } } else if (i > pi + I(0.05) && valley(i, i + 3)) { off = i; break; } else { quiet = 0; off = i; } }
      on = Math.min(pi, on + 5); off = Math.max(pi, off - 5);
      return { t: b.q, pk: pi / fs, pkS: pk, conducted: b.conducted, aberrant: !!b.aberrant, ectopic: !!(b.pvc || b.poly != null), on: on / fs, off: off / fs, qrs: (off - on) / fs * 1000, i0: on, i1: off, nextQ, complete: a > I(0.05) && off + I(0.45) < n };
    });
    // ---- pass 2: P waves. Subtract a median QRST template (aligned on QRS onset, cut at its own T end) of the
    // previous beat, then search the residual in all 12 leads. This finds P waves buried in the preceding T.
    const tl = I(0.75);
    let tmpl, src, tCut;
    // (re)built after the onset refinement below moves a QRS onset, so the template stays aligned on the final onsets
    const buildTemplate = () => {
    tmpl = {}; src = out.filter(b => b.i0 + tl < n && !b.aberrant && !b.ectopic);
    for (const l of L12) { const x = L[l], t = new Float32Array(tl); for (let j = 0; j < tl; j++) t[j] = src.length ? med(src.map(b => x[b.i0 + j])) : 0; tmpl[l] = t; }
    tCut = tl;
    if (src.length) {
      const j1 = Math.round(med(src.map(b => b.i1 - b.i0))) + I(0.04);
      let best = null;
      for (const l of ['II', 'V2', 'V3', 'V5']) { const t = tmpl[l], b0 = t[0]; let T = 0, ti = j1; for (let j = j1; j < tl; j++) if (Math.abs(t[j] - b0) > Math.abs(T)) { T = t[j] - b0; ti = j; } if (!best || Math.abs(T) > Math.abs(best.T)) best = { l, T, ti, b0 }; }
      const t = tmpl[best.l]; let te = best.ti; while (te < tl - 1 && Math.abs(t[te] - best.b0) > 0.03 * Math.abs(best.T) && Math.abs(t[te + 1] - best.b0) <= Math.abs(t[te] - best.b0) + 1e-4) te++;
      tCut = Math.min(tl, te + I(0.02));
    }
    };
    buildTemplate();
    function findP(bm, prev, ws, subtract) {
      const we = bm.i0 - I(0.015);
      if (we - ws < I(0.05)) return null;
      const res = {}, bs0 = {};
      for (const l of L12) {
        const x = L[l], r = new Float32Array(we - ws + 1);
        for (let i = ws; i <= we; i++) { const j = subtract && prev ? i - prev.i0 : -1; r[i - ws] = x[i] - (j >= 0 && j < tCut ? tmpl[l][j] - tmpl[l][0] : 0); }
        const b0 = med(Array.from(r)); for (let i = 0; i < r.length; i++) r[i] -= b0;
        res[l] = r; bs0[l] = b0;
      }
      const e = new Float32Array(we - ws + 1);
      for (let i = 0; i < e.length; i++) { let s = 0; for (const l of L12) s += res[l][i] * res[l][i]; e[i] = Math.sqrt(s); }
      let peaks = [];
      for (let i = 2; i < e.length - 2; i++) if (e[i] >= TH.pEnv && e[i] >= e[i - 1] && e[i] > e[i + 1] && e[i] >= e[i - 2] && e[i] >= e[i + 2]) peaks.push(i);
      if (!peaks.length) return null;
      const top = Math.max(...peaks.map(i => e[i]));
      peaks = peaks.filter(i => e[i] >= 0.5 * top);
      // a P wave is two overlapping humps (RA, LA): merge peaks closer than 60 ms, take the latest group
      const pkI = peaks[peaks.length - 1];
      let g0 = pkI; for (let j = peaks.length - 2; j >= 0 && pkI - peaks[j] < I(0.06); j--) g0 = peaks[j];
      let po = g0; while (po > 0 && e[po] > 0.1 * e[g0]) po--;
      if (po === 0) return null;
      let pa = 0; for (let i = po; i <= pkI; i++) pa = Math.max(pa, res.II[i]);
      // P end: where the residual envelope falls back under 10% of its peak after the last hump. The search runs up to 40 ms past
      // the QRS onset found so far, because in a long P wave (left atrial enlargement) that onset can lie inside the P tail.
      // No such dip (P fused with the QRS) → the end of the search window, so nothing is refined.
      let pe = we;
      { const wx = Math.min(n - 1, bm.i0 + I(0.04));
        for (let i = ws + pkI; i <= wx; i++) { let s = 0; for (const l of L12) { const j = subtract && prev ? i - prev.i0 : -1, v = L[l][i] - (j >= 0 && j < tCut ? tmpl[l][j] - tmpl[l][0] : 0) - bs0[l]; s += v * v; } if (Math.sqrt(s) < 0.1 * top) { pe = Math.max(i, ws + pkI); break; } } }
      return { pOn: (ws + po) / fs, pEnd: pe / fs, pr: (bm.i0 - ws - po) / fs * 1000, pAmp: pa };
    }
    // ---- pass 3: per-lead amplitudes (baseline = PR segment just before QRS onset); ST and T end against the TP
    // baseline (the isoelectric stretch after the T wave, before the next P): the PR segment is depressed in pericarditis
    // and carries the P tail in atrial enlargement, so it is the wrong zero for the ST level and the T end.
    const tpW = I(0.02);
    // After J the 12-lead slope runs: [flat ST] → T hump → TP (flat) → P hump → PR (flat) → QRS. The TP is the first flat
    // stretch (≥ 40 ms, 30 ms when RR < 0.62 s: a T peak is flat for 20 ms in some leads, LVH strain) after the first hump (≥ 20 ms), starting ≥ 90 ms before the next QRS (so not the PR segment).
    // No such stretch (tachycardia, P on T, AF) → −1 and the PR baseline is kept.
    const tpBase = (k, from) => {
      const bm = out[k], nOn = k + 1 < out.length ? out[k + 1].i0 : n - 1, last = nOn - I(0.09), thr = 0.006 * bm.pkS, tpRun = I((nOn - bm.i0) / fs < 0.62 ? 0.03 : 0.04);
      // Candidates: flat runs after the first hump that start early enough. The TP is the last one that a hump (the P wave)
      // follows: a flat dip between T and U (hypokalemia) is followed by the TP, and the PR run has no hump after it.
      // With no hump after any run (AF, P buried in the T) the first run is kept.
      const cand = [];
      let hump = 0, humped = false, run = 0, lastHumpI = -1;
      for (let i = from; i < Math.min(nOn, last + tpRun); i++) {
        if (sp0[i] >= thr) { run = 0; if (++hump === I(0.02) && humped) lastHumpI = i; if (hump >= I(0.02)) humped = true; continue; }
        hump = 0; if (humped && ++run === tpRun && i - run + 1 <= last) { cand.push(i - run + 1); }
      }
      return cand.length ? (cand.filter(c => lastHumpI > c).pop() ?? cand[0]) : -1;
    };
    const pass3 = () => { for (let k = 0; k < out.length; k++) {
      const bm = out[k], on = bm.i0, off = bm.i1, nextQ = bm.nextQ, bl0 = Math.max(0, on - I(0.012));
      bm.lead = {};
      const tw0 = off + I(0.04), tp0 = tpBase(k, tw0);
      // the T wave is searched only up to the TP (a big next P wave, e.g. biatrial enlargement, is not taken for the T)
      const tw1 = tp0 >= 0 ? tp0 + tpW : Math.min(nextQ - I(0.05), off + I(0.6));
      bm.tp = tp0 >= 0 ? tp0 / fs : null;
      for (const l of leadsAll) {
        const x = L[l], bl = x[bl0];
        let blT = bl;
        if (tp0 >= 0) { const s = Array.from(x.subarray(tp0, tp0 + tpW)).sort((a, b) => a - b); blT = s[s.length >> 1]; }
        let R = 0, S = 0, ri = on;
        for (let i = on; i <= off; i++) { const v = x[i] - bl; if (v > R) { R = v; ri = i; } if (v < S) S = v; }
        let Q = 0, qi = on; for (let i = on; i < ri; i++) if (x[i] - bl < Q) { Q = x[i] - bl; qi = i; }
        let qDur = 0;
        if (R <= 0.03 && S < -0.1) { Q = S; let i = on; while (i <= off && x[i] - bl <= 0.03) i++; qDur = (i - on) / fs * 1000; } // QS complex
        else if (Q < -0.03) { let a = qi, b = qi; while (a > on && x[a - 1] - bl < 0) a--; while (b < ri && x[b] - bl < 0) b++; qDur = (b - a) / fs * 1000; }
        let si = on; for (let i = on; i <= off; i++) if (x[i] - bl <= S) { si = i; break; }
        let r0 = 0; for (let i = on; i < si; i++) r0 = Math.max(r0, x[i] - bl);
        let net = 0; for (let i = on; i <= off; i++) net += x[i] - bl;
        const st = x[Math.min(n - 1, off + I(0.02))] - blT;
        let T = 0, ti = tw0;
        for (let i = tw0; i <= tw1; i++) { const v = x[i] - bl; if (Math.abs(v) > Math.abs(T)) { T = v; ti = i; } }
        // T end: walk down the T from its peak (TP baseline) to 5% of its height; stop early where the signal goes flat
        const tEndMax = tw1;
        let Tt = 0, tt = tw0; for (let i = tw0; i <= tEndMax; i++) { const v = x[i] - blT; if (Math.abs(v) > Math.abs(Tt)) { Tt = v; tt = i; } }
        const aT = Math.abs(Tt), fl = I(0.02), flat = i => i + fl < n && Math.abs(x[i + fl] - x[i]) < 0.01 * aT && Math.abs(x[i] - blT) < 0.25 * aT;
        let te = tt; while (te < tEndMax && Math.abs(x[te] - blT) > 0.05 * aT && Math.abs(x[te + 1] - blT) <= Math.abs(x[te] - blT) + 1e-4 && !flat(te)) te++;
        let h0 = ti, h1 = ti; while (h0 > tw0 && Math.abs(x[h0] - bl) > 0.5 * Math.abs(T)) h0--; while (h1 < tw1 && Math.abs(x[h1] - bl) > 0.5 * Math.abs(T)) h1++;
        bm.lead[l] = { R, S, Q, qDur, r0, net: net / fs * 1000, st, T, tEnd: te / fs, tFwhm: (h1 - h0) / fs * 1000, rPeakTime: (ri - on) / fs * 1000 };
      }
      // QT ends at the latest T end among the leads with a clear T (≥ half the biggest): one lead whose ST depression
      // crosses into an upright T must not cut the QT short (left main)
      { const ds = ['II', 'V2', 'V3', 'V5'].map(l => bm.lead[l]), big = Math.max(...ds.map(d => Math.abs(d.T)));
        bm.tEnd = Math.max(...ds.filter(d => Math.abs(d.T) >= 0.5 * big).map(d => d.tEnd)); }
      bm.qt = (bm.tEnd - bm.on) * 1000;
    } };
    pass3();
    // ---- P search.
    // Stage 1: isolated P waves in the quiet window after the previous T.
    // Stage 2 (P buried in T): learn a 12-lead P template from the isolated ones and the P–P cadence, predict where
    // every P must fall, build a P-free QRST template, subtract it, and refine each predicted P by multi-lead cross-correlation.
    let iso, isoPr;
    const isolatedP = () => {
      iso = []; isoPr = [];
      for (let k = 0; k < out.length; k++) {
        const bm = out[k], prev = out[k - 1];
        const p = prev ? findP(bm, prev, I(prev.tEnd) + I(0.01), false) : findP(bm, null, Math.max(0, bm.i0 - I(0.5)), false);
        if (p) { Object.assign(bm, p); iso.push(p.pOn); isoPr.push(p.pr); }
      }
    };
    isolatedP();
    // Onset refinement. Pass 1 walks the 12-lead slope back from the QRS peak to 5% of its maximum; the tail of a long
    // P wave (left atrial enlargement) still has that much slope, so the onset can land inside the P wave. For every beat whose
    // onset lies before its P end, move it to the first sample after the P end where the slope crosses the same threshold
    // (+5 samples for the max filter, as in pass 1). The onsets feed the QRST template, QT, ST, the P window and PR, so they
    // are rebuilt and the P search is rerun on the corrected onsets.
    {
      let moved = false;
      for (const bm of out) {
        if (bm.pEnd == null || bm.ectopic) continue;
        const pe = Math.round(bm.pEnd * fs), pi = Math.round(bm.pk * fs), thr = TH.slope * bm.pkS;
        if (pe <= bm.i0 || pe >= pi) continue;
        let j = pe; while (j < pi && sp[j] <= thr) j++;
        if (j > pe) j += 5;
        j = Math.min(pi, j);
        if (j <= bm.i0 || j >= bm.i1) continue;
        bm.i0 = j; bm.on = j / fs; bm.qrs = (bm.i1 - j) / fs * 1000; moved = true;
      }
      if (moved) { for (const bm of out) { delete bm.pOn; delete bm.pEnd; delete bm.pr; delete bm.pAmp; } buildTemplate(); pass3(); isolatedP(); }
    }
    const missing = out.filter((b, k) => b.pr == null && k > 0 && !b.ectopic);
    let scan = null;
    if (iso.length >= 2) {
      // the P template must not reach into the QRS: use P waves with PR ≥ 120 ms and cut the window at the shortest PR
      const okI = iso.map((o, i) => i).filter(i => isoPr[i] >= 120), isoT = okI.length >= 2 ? okI.map(i => iso[i]) : iso;
      const prMin = okI.length >= 2 ? Math.min(...okI.map(i => isoPr[i])) : 180;
      const pw = I(Math.min(0.18, prMin / 1000)), pre = I(0.02), PT = {};
      for (const l of L12) { const t = new Float32Array(pw); for (let j = 0; j < pw; j++) t[j] = med(isoT.map(o => { const i0 = I(o) - pre; return L[l][i0 + j] - L[l][i0]; })) || 0; PT[l] = t; }
      let pn = 0; for (const l of L12) for (let j = 0; j < pw; j++) pn += PT[l][j] * PT[l][j];
      const ts = iso.slice().sort((a, b) => a - b), d = []; for (let i = 1; i < ts.length; i++) d.push(ts[i] - ts[i - 1]);
      const d0 = Math.min(...d); let PP = med(d.map(x => x / Math.max(1, Math.round(x / d0))));
      // 2:1 / 3:1 block: the non-conducted P sits at the same place inside every T, so a beat template would swallow it.
      // Test the sub-cadences PP/2 and PP/3: fit the 12-lead P template to the signal after removing a local quadratic
      // trend (the T wave is broad, the P is narrow). A real P gives correlation > 0.7 and amplitude ≈ 1.
      const midP = [];
      { const qw = I(0.14), mg = I(0.04), N = qw + 2 * mg, xs = Array.from({ length: N }, (_, i) => (i - N / 2) / N), B = [];
        for (const v0 of [xs.map(() => 1), xs, xs.map(x => x * x)]) { let v = v0.slice(); for (const q of B) { let dd = 0; for (let i = 0; i < N; i++) dd += v[i] * q[i]; for (let i = 0; i < N; i++) v[i] -= dd * q[i]; } let nn = 0; for (const x of v) nn += x * x; nn = Math.sqrt(nn); B.push(v.map(x => x / nn)); }
        const det = (l, i0) => { const v = new Float64Array(N); for (let i = 0; i < N; i++) v[i] = L[l][Math.max(0, Math.min(n - 1, i0 + i))]; for (const q of B) { let dd = 0; for (let i = 0; i < N; i++) dd += v[i] * q[i]; for (let i = 0; i < N; i++) v[i] -= dd * q[i]; } return v; };
        const TP = {}; for (const l of L12) { const ws = iso.map(o => det(l, I(o) - mg)); TP[l] = Float64Array.from({ length: N }, (_, i) => med(ws.map(w => w[i]))); }
        let tt = 0; for (const l of L12) for (let i = 0; i < N; i++) tt += TP[l][i] * TP[l][i];
        const inQrs = t => out.some(b => t + 0.14 > b.on - 0.01 && t < b.off + 0.02);
        const fit = t => { let best = null; for (let lag = -I(0.03); lag <= I(0.03); lag += 2) { const i0 = I(t) - mg + lag; let xy = 0, xx = 0; for (const l of L12) { const y = det(l, i0), T = TP[l]; for (let i = 0; i < N; i++) { xy += y[i] * T[i]; xx += y[i] * y[i]; } } const c = xy / Math.sqrt(xx * tt + 1e-12), a = xy / tt; if (!best || c > best.c) best = { c, a, t: (i0 + mg) / fs }; } return best; };
        for (const m of [2, 3]) {
          const cand = []; for (const o of ts) for (let j = 1; j < m; j++) { const t = o + j * PP / m; if (t + 0.2 < n / fs && !inQrs(t) && !ts.some(x => Math.abs(x - t) < 0.1)) cand.push(t); }
          if (cand.length < 1) continue;
          const hits = cand.map(fit).filter(f => f.c > 0.75 && f.a > 0.5 && f.a < 1.7);
          if (PP / m > 0.24 && hits.length >= Math.max(2, Math.ceil(0.75 * cand.length))) { PP /= m; midP.push(...hits.map(h => h.t)); break; }
        }
      }
      const t0 = med(ts.map(x => x - Math.round((x - ts[0]) / PP) * PP));
      const pred = []; for (let t = t0 - Math.floor(t0 / PP) * PP; t < n / fs; t += PP) pred.push(t);
      const pRef = t => { const i = I(t) - pre; return i; };
      // P-free QRST template: median over beats of (signal − P templates at the predicted positions)
      const clean = {};
      for (const l of L12) { const c = Float32Array.from(L[l]); for (const t of pred) { const i0 = pRef(t); for (let j = 0; j < pw; j++) if (i0 + j >= 0 && i0 + j < n) c[i0 + j] -= PT[l][j]; } clean[l] = c; }
      const T2 = {}; for (const l of L12) { const t = new Float32Array(tl); for (let j = 0; j < tl; j++) t[j] = src.length ? med(src.map(b => clean[l][b.i0 + j])) : 0; T2[l] = t; }
      for (const bm of missing) {
        const k = out.indexOf(bm), prev = out[k - 1];
        const cand = pred.filter(t => t < bm.on - 0.04 && t > bm.on - 0.65 && t > prev.on).pop();
        if (cand == null) continue;
        let best = null;
        for (let lag = -I(0.06); lag <= I(0.06); lag++) {
          const i0 = pRef(cand) + lag; if (i0 < 0 || i0 + pw >= n) continue;
          let xy = 0, xx = 0;
          for (const l of L12) {
            const x = L[l], tp = T2[l]; let m0 = 0; const r = new Float32Array(pw);
            for (let j = 0; j < pw; j++) { const jj = i0 + j - prev.i0; r[j] = x[i0 + j] - (jj >= 0 && jj < tl ? tp[jj] - tp[0] + x[prev.i0] : x[i0]); m0 += r[j]; }
            const r0 = r[0]; for (let j = 0; j < pw; j++) { const v = r[j] - r0; xy += v * PT[l][j]; xx += v * v; }
          }
          const c = xy / Math.sqrt(xx * pn + 1e-12);
          if (!best || c > best.c) best = { c, i0, amp: xy / pn };
        }
        if (best && best.c > 0.8 && best.amp > 0.4 && best.amp < 2.5) {
          // onset: where the scaled template first exceeds 10% of its own envelope peak
          let pk = 0; const env = j => { let s = 0; for (const l of L12) s += PT[l][j] * PT[l][j]; return Math.sqrt(s); };
          for (let j = 0; j < pw; j++) pk = Math.max(pk, env(j));
          let j = 0; while (j < pw && env(j) < 0.1 * pk) j++;
          bm.pOn = (best.i0 + j) / fs; bm.pr = (bm.i0 - best.i0 - j) / fs * 1000; bm.pAmp = best.amp * Math.max(...PT.II); bm.pBuried = true;
        }
      }
      // Whole-record P scan (2:1 block, AV dissociation): subtract the P-free QRST template at every QRS, then
      // cross-correlate the 12-lead P template at every lag outside the QRS complexes. Non-conducted P waves are counted too.
      const resid = {};
      for (const l of L12) { const c = Float32Array.from(L[l]); for (const bm of out) { if (bm.ectopic) continue; const b0 = c[bm.i0]; for (let j = 0; j < tCut && bm.i0 + j < n; j++) c[bm.i0 + j] -= T2[l][j] - T2[l][0]; } resid[l] = c; }
      const busy = new Uint8Array(n); for (const bm of out) for (let i = Math.max(0, bm.i0 - I(0.01)); i <= Math.min(n - 1, bm.i1 + I(bm.ectopic ? 0.3 : 0.03)); i++) busy[i] = 1;
      const cs = new Float32Array(n), am = new Float32Array(n);
      let pn2 = 0; for (const l of L12) for (let j = 0; j < pw; j += 3) pn2 += PT[l][j] * PT[l][j];
      for (let i0 = 0; i0 + pw < n; i0 += 2) {
        let hit = false; for (let j = pre; j < pw - I(0.04); j += 4) if (busy[i0 + j]) { hit = true; break; } if (hit) continue;
        let xy = 0, xx = 0;
        for (const l of L12) { const x = resid[l], P = PT[l], r0 = x[i0]; for (let j = 0; j < pw; j += 3) { const v = x[i0 + j] - r0; xy += v * P[j]; xx += v * v; } }
        cs[i0] = cs[i0 + 1] = xy / Math.sqrt(xx * pn2 + 1e-12); am[i0] = am[i0 + 1] = xy / pn2;
      }
      const found = [];
      for (let i = 1; i < n - 1; i++) if (cs[i] > 0.85 && am[i] > 0.4 && am[i] < 2.5 && cs[i] >= cs[i - 1] && cs[i] >= cs[i + 1]) { if (found.length && i - found[found.length - 1] < I(0.2)) { if (cs[i] > cs[found[found.length - 1]]) found[found.length - 1] = i; } else found.push(i); }
      const ft = found.map(i => (i + pre) / fs);
      for (const t of midP.concat(ts)) if (!ft.some(x => Math.abs(x - t) < 0.15)) ft.push(t);
      ft.sort((x, y) => x - y);
      if (ft.length >= 2) {
        const dd = []; for (let i = 1; i < ft.length; i++) dd.push(ft[i] - ft[i - 1]);
        const so = dd.slice().sort((x, y) => x - y), dmin = so[Math.floor(0.2 * so.length)], ppm = med(dd.map(x => x / Math.max(1, Math.round(x / dmin))));
        scan = { times: ft, n: ft.length, rate: 60 / ppm };
      }
    }
    for (let k = 1; k < out.length; k++) { const bm = out[k]; if (bm.pr == null) { const p = findP(bm, out[k - 1], out[k - 1].i1 + I(0.06), true); if (p) Object.assign(bm, p, { pBuried: true }); } }
    // R–R: align every QRS to the first one by 12-lead cross-correlation (stable when onsets fuse with T or F waves)
    if (out.length) { const r0 = out.find(b => !b.ectopic) || out[0], w = I(0.1), h = I(0.04), a0 = I(r0.pk) - w / 2;
      for (const bm of out) { let best = -1e9, bl = 0; const c0 = I(bm.pk) - w / 2; for (let lag = -h; lag <= h; lag++) { let xy = 0; for (const l of L12) { const x = L[l]; for (let j = 0; j < w; j += 2) { const i = c0 + lag + j, k0 = a0 + j; if (i >= 0 && i < n && k0 >= 0 && k0 < n) xy += x[i] * x[k0]; } } if (xy > best) { best = xy; bl = lag; } } bm.fid = (c0 + bl + w / 2) / fs; if (bm.ectopic) bm.fid = bm.pk; } }
    const rr = []; for (let k = 1; k < out.length; k++) rr.push((out[k].fid - out[k - 1].fid) * 1000);
    const use0 = out.filter(b => b.complete && !b.aberrant && !b.ectopic), use1 = use0.filter(b => b.conducted !== false), use = use1.length ? use1 : use0;
    const mRR = rr.length ? mean(rr) : null, hr = mRR ? 60000 / mRR : null;
    const leads = {};
    for (const l of leadsAll) {
      leads[l] = {};
      for (const f of ['r0', 'R', 'S', 'Q', 'qDur', 'net', 'st', 'T', 'tFwhm', 'rPeakTime']) leads[l][f] = med(use.map(b => b.lead[l][f]));
    }
    const mm = v => v * 10;
    const qrs = med(use.map(b => b.qrs)), qt = med(use.map(b => b.qt));
    const rrS = mRR ? mRR / 1000 : 1;
    const qtc = qt / Math.sqrt(rrS), qtcF = qt / Math.cbrt(rrS);
    // JT-based correction for wide QRS [external]: JT = QT − QRS; modified QT (Bogossian) = QT − 50% of QRS, then Bazett
    const jt = qt - qrs, jtc = jt / Math.sqrt(rrS), qtcMod = (qt - 0.5 * qrs) / Math.sqrt(rrS);
    const axis = !out.length || !use.length ? null : Math.round(Math.atan2(leads.aVF.net / (Math.sqrt(3) / 2), leads.I.net) * 180 / Math.PI);
    const prs = out.filter(b => b.pr != null).map(b => b.pr);
    const pFrac = out.length ? prs.length / out.length : 0;
    const sokolow = mm(Math.abs(leads.V1.S) + Math.max(leads.V5.R, leads.V6.R));
    const cornell = mm(leads.aVL.R + Math.abs(leads.V3.S));
    const sex = o.sex === 'F' ? 'F' : 'M';
    const stMm = {}; for (const l of Object.keys(L)) stMm[l] = +(mm(leads[l].st)).toFixed(2);
    return {
      beats: out, rr, hr, rrCV: out.length === 0 ? null : rr.length > 1 ? sd(rr) / mean(rr) : 0,
      pr: med(prs), pWaves: { fraction: pFrac, prSD: prs.length > 1 ? sd(prs) : 0, present: pFrac >= 0.8 && (prs.length < 2 || sd(prs) < 25) },
      qrs, qt, qtc, qtcF, jt, jtc, qtcMod, axis, atrial: scan, spikes: spikes.map(i => i / fs), leads, stMm, sokolow, cornell,
      flags: {
        qtcLong: qtc > (sex === 'F' ? TH.qtcF : TH.qtcM), qtcModLong: qtcMod > (sex === 'F' ? TH.qtcF : TH.qtcM), wideQrs: qrs >= TH.qrsWide,
        lvhSokolow: sokolow > TH.sokolow, lvhCornell: cornell > (sex === 'F' ? TH.cornellF : TH.cornellM),
        ste: steCriteria(stMm)
      }, sex
    };
  }

  // Contiguous groups (Cabrera order for limb leads, -aVR omitted)
  const GROUPS = [['aVL', 'I', 'II', 'aVF', 'III'], ['V1', 'V2', 'V3', 'V4', 'V5', 'V6'], ['V7', 'V8', 'V9']];
  function steCriteria(stMm) {
    const thr = l => (l === 'V2' || l === 'V3') ? TH.steV23Mm : TH.steMm;
    const elevated = Object.keys(stMm).filter(l => stMm[l] >= thr(l));
    const depressed = Object.keys(stMm).filter(l => stMm[l] <= -0.5);
    let met = false; const pairs = [];
    for (const g of GROUPS) for (let i = 0; i + 1 < g.length; i++) if (elevated.includes(g[i]) && elevated.includes(g[i + 1])) { met = true; pairs.push(g[i] + '+' + g[i + 1]); }
    return { met, elevated, depressed, pairs };
  }


  /* Real QRS detector (independent of the engine's beat marks): 12-lead spatial slope (pacing spikes blanked) → 80 ms moving
     integration → peaks above an adaptive threshold (signal / noise levels, Pan–Tompkins style) with a 200 ms refractory period and
     search-back at half threshold when an R–R gap exceeds 1.66 × the running mean → onset = first sample before the peak where the
     spatial slope falls under 12% of its local maximum. Returns [{t: onset s, peak: s}]. */
  function detectQRS(ecg) {
    const fs = ecg.fs, L = ecg.leads, n = L.II.length, sp = new Float32Array(n);
    for (const l of L12) { const x = L[l]; for (let i = 1; i < n - 1; i++) sp[i] += Math.abs(x[i + 1] - x[i - 1]) * fs / 2; }
    { const x = L.II, y = L.aVF; for (let i = 2; i < n - 2; i++) { const d = Math.abs(x[i] - (x[i - 2] + x[i + 2]) / 2) + Math.abs(y[i] - (y[i - 2] + y[i + 2]) / 2); if (d > 0.5) for (let j = Math.max(0, i - 5); j <= Math.min(n - 1, i + 5); j++) sp[j] = 0; } }
    { const h = 5, f = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let j = Math.max(0, i - h); j <= Math.min(n - 1, i + h); j++) if (sp[j] > m) m = sp[j]; f[i] = m; } sp.set(f); }
    const w = Math.round(0.08 * fs), mi = new Float32Array(n); let acc = 0;
    for (let i = 0; i < n; i++) { acc += sp[i] - (i >= w ? sp[i - w] : 0); mi[Math.max(0, i - (w >> 1))] = acc / w; }
    const srt = Array.from(mi).sort((a, b) => a - b), hi = srt[Math.floor(n * 0.98)], lo = srt[Math.floor(n * 0.5)];
    if (!(hi > 0) || hi < 3 * lo + 1e-9 && hi < 0.5) return [];
    let SPK = 0.6 * hi, NPK = lo; const thr = () => NPK + 0.3 * (SPK - NPK), ref = Math.round(0.2 * fs), peaks = [];
    const cand = []; for (let i = 1; i < n - 1; i++) if (mi[i] >= mi[i - 1] && mi[i] > mi[i + 1] && mi[i] > lo) cand.push(i);
    for (const i of cand) {
      const last = peaks[peaks.length - 1];
      if (last != null && i - last < ref) { if (mi[i] > mi[last]) peaks[peaks.length - 1] = i; continue; }
      if (last != null && i - last < 0.36 * fs && mi[i] < 0.5 * mi[last]) { NPK = 0.125 * mi[i] + 0.875 * NPK; continue; } // T wave, not a QRS
      if (mi[i] > thr()) { peaks.push(i); SPK = 0.125 * mi[i] + 0.875 * SPK; }
      else NPK = 0.125 * mi[i] + 0.875 * NPK;
    }
    // search-back for missed beats
    for (let k = 2; k < peaks.length; k++) {
      const rr = (peaks[k - 1] - peaks[0]) / (k - 1), gap = peaks[k] - peaks[k - 1];
      if (gap > 1.66 * rr) { let best = -1; for (const i of cand) if (i > peaks[k - 1] + ref && i < peaks[k] - ref && mi[i] > thr() / 2 && (best < 0 || mi[i] > mi[best])) best = i; if (best > 0) { peaks.splice(k, 0, best); k--; } }
    }
    return peaks.map((pk, k) => { let m = 0; for (let j = Math.max(0, pk - w); j <= Math.min(n - 1, pk + w); j++) m = Math.max(m, sp[j]);
      let j = pk; const lim = Math.max(0, pk - Math.round(Math.min(0.16, k ? 0.3 * (pk - peaks[k - 1]) / fs : 0.16) * fs)); /* fast VT: never walk back into the previous T */ while (j > lim && !(sp[j] < 0.28 * m && sp[j - 1] < 0.28 * m)) j--; return { t: j / fs, peak: pk / fs }; });
  }
  const api = { measure, steCriteria, TH, GROUPS, detectQRS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ECGMeasure = api;
})(typeof self !== 'undefined' ? self : this);
