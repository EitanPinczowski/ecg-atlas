/* Paper geometry + canvas drawing (pure: takes a 2D context, no DOM lookups). 25 mm/s, 10 mm/mV. */
(function (root) {
  'use strict';
  const SPEED = 25, GAIN = 10, MARGIN = 9; // mm (left margin holds the 1 mV calibration pulse)
  const ROW = 30, LADDER = 20, COLW = 62.5;
  const geom = mmPx => ({ mmPx, tToX: t => t * SPEED * mmPx, vToY: v => -v * GAIN * mmPx, xToT: x => x / (SPEED * mmPx) });
  const caliper = (x1, x2, mmPx) => { const mm = Math.abs(x2 - x1) / mmPx, ms = mm / SPEED * 1000; return { mm, ms, bpm: ms > 0 ? 60000 / ms : 0 }; };
  const snap = (x, dpr) => Math.round(x * dpr) / dpr; // pointer positions land on device pixels
  const GRID12 = [['I', 'aVR', 'V1', 'V4'], ['II', 'aVL', 'V2', 'V5'], ['III', 'aVF', 'V3', 'V6']];
  // Layout in mm: 3×4 + rhythm strip + ladder. Returns cells {lead,x,y(baseline),w,t0,t1}
  function layout() {
    const cells = [];
    GRID12.forEach((row, r) => row.forEach((lead, c) => cells.push({ lead, x: MARGIN + c * COLW, y: r * ROW + ROW * 0.55, top: r * ROW, h: ROW, w: COLW, t0: c * 2.5, t1: (c + 1) * 2.5 })));
    cells.push({ lead: 'II', rhythm: true, x: MARGIN, y: 3 * ROW + ROW * 0.55, top: 3 * ROW, h: ROW, w: 4 * COLW, t0: 0, t1: 10 });
    return { cells, width: MARGIN + 4 * COLW + 2, gridHeight: 4 * ROW, ladderTop: 4 * ROW, height: 4 * ROW + LADDER };
  }
  function layoutExtra(leads) {
    return { cells: leads.map((lead, i) => ({ lead, x: MARGIN + i * COLW, y: ROW * 0.55, top: 0, h: ROW, w: COLW, t0: 0, t1: 2.5 })), width: MARGIN + 4 * COLW + 2, gridHeight: ROW, height: ROW };
  }
  function drawGrid(ctx, wmm, hmm, mmPx, th) {
    ctx.fillStyle = th.paper; ctx.fillRect(0, 0, wmm * mmPx, hmm * mmPx);
    for (const big of [false, true]) {
      ctx.beginPath(); ctx.strokeStyle = big ? th.gridBig : th.gridSmall; ctx.lineWidth = big ? 1 : 0.5;
      for (let x = 0; x <= wmm; x++) if ((x % 5 === 0) === big) { const X = Math.round(x * mmPx) + 0.5; ctx.moveTo(X, 0); ctx.lineTo(X, hmm * mmPx); }
      for (let y = 0; y <= hmm; y++) if ((y % 5 === 0) === big) { const Y = Math.round(y * mmPx) + 0.5; ctx.moveTo(0, Y); ctx.lineTo(wmm * mmPx, Y); }
      ctx.stroke();
    }
  }
  // 1 mV × 200 ms calibration pulse with its baseline at (xmm, ymm)
  function drawCal(ctx, xmm, ymm, mmPx, color) {
    const g = geom(mmPx), x0 = xmm * mmPx, y0 = ymm * mmPx, w = g.tToX(0.2), h = g.vToY(1);
    ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = 1.4;
    ctx.moveTo(x0 - 1.5 * mmPx, y0); ctx.lineTo(x0, y0); ctx.lineTo(x0, y0 + h); ctx.lineTo(x0 + w, y0 + h); ctx.lineTo(x0 + w, y0); ctx.lineTo(x0 + w + 1.5 * mmPx, y0);
    ctx.stroke();
    return { w, h };
  }
  function drawTrace(ctx, x, fs, cell, mmPx, style) {
    const g = geom(mmPx), i0 = Math.round(cell.t0 * fs), i1 = Math.min(x.length - 1, Math.round(cell.t1 * fs));
    ctx.beginPath(); ctx.strokeStyle = style.color; ctx.lineWidth = style.width || 1.3; ctx.setLineDash(style.dash || []);
    for (let i = i0; i <= i1; i++) {
      const X = cell.x * mmPx + g.tToX(i / fs - cell.t0), Y = cell.y * mmPx + g.vToY(x[i]);
      i === i0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y);
    }
    ctx.stroke(); ctx.setLineDash([]);
  }
  // Lewis ladder: rows SA/A/AV/V, one row = LADDER/4 mm, x aligned with the rhythm strip
  function drawLadder(ctx, lad, topmm, xmm, mmPx, th) {
    const rh = LADDER / 4, g = geom(mmPx), X = t => (xmm * mmPx) + g.tToX(t);
    ctx.fillStyle = th.ladderBg; ctx.fillRect(0, topmm * mmPx, (xmm + 4 * COLW + 2) * mmPx, LADDER * mmPx);
    ctx.font = `${Math.max(9, 2.6 * mmPx)}px system-ui, sans-serif`; ctx.textBaseline = 'middle';
    lad.rows.forEach((r, i) => {
      const y = (topmm + i * rh) * mmPx;
      ctx.strokeStyle = th.ladderLine; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(xmm * mmPx, y); ctx.lineTo(X(10), y); ctx.stroke();
      ctx.fillStyle = th.ink; ctx.fillText(r, 1 * mmPx, y + rh * mmPx / 2);
    });
    const rowY = r => (topmm + lad.rows.indexOf(r) * rh) * mmPx;
    for (const s of lad.segs) {
      const y0 = rowY(s.row), y1 = y0 + rh * mmPx;
      ctx.strokeStyle = s.blocked ? th.danger : th.ink; ctx.lineWidth = s.chaos || s.small ? 0.8 : 1.4; ctx.beginPath();
      if (s.row === 'SA') { ctx.arc(X(s.t0), y0 + rh * mmPx / 2, 1.6, 0, 6.3); ctx.fillStyle = th.ink; ctx.fill(); continue; }
      if (s.chaos) { ctx.moveTo(X(s.t0), y0 + rh * mmPx * 0.2); ctx.lineTo(X(s.t1), y1 - rh * mmPx * 0.2); ctx.stroke(); continue; }
      const yb = s.blocked ? y0 + rh * mmPx * 0.55 : y1;
      ctx.moveTo(X(s.t0), y0); ctx.lineTo(X(s.t1), yb); ctx.stroke();
      if (s.blocked) { const h = s.small ? 0.8 : 2.2; ctx.lineWidth = s.small ? 2 : 3; ctx.beginPath(); ctx.moveTo(X(s.t1) - h * mmPx, yb); ctx.lineTo(X(s.t1) + h * mmPx, yb); ctx.stroke(); }
    }
  }
  const api = { SPEED, GAIN, MARGIN, ROW, LADDER, COLW, GRID12, geom, caliper, snap, layout, layoutExtra, drawGrid, drawCal, drawTrace, drawLadder };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ECGPaper = api;
})(typeof self !== 'undefined' ? self : this);
