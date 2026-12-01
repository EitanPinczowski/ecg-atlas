/* Card pictures: renderCardImage(spec) -> <canvas>. Everything is drawn by the app's own renderers from the same engine and data:
   ECGApp.sheet (12-lead sheet, spotlight marks), ECGPaper.drawLadder (Lewis ladder), ECGApp.heartHtml (territory heart, SVG -> canvas),
   ECGLab.apModel (action potential) and the hexaxial wheel of the Atlas axis finder. Used live by the review screen and by the Anki export.
   The returned canvas is sized at once; `canvas.ready` is a Promise that resolves (with the canvas) when it is fully painted
   (only the heart is asynchronous: SVG -> Image -> canvas), so exporters do `await renderCardImage(spec).ready`.
   spec = {kind, ...}:
     ecg      {cond, seed, cs?, maxW?, annotate?, label?, measure?: 'pr'|'qrs'|'qtc'|'axis'|'hr', thumb?}   12-lead tracing; annotate = spotlight on the
                                                                                   affected / abnormal leads + a caption with the giveaway text
     zoom     {cond, seed, leads:[..], annotate?}                                    1-4 leads, enlarged
     ladder   {cond, seed, reveal?}                                                  rhythm strip + Lewis ladder
     compare  {a:{cond,seed}, b:{cond,seed}, reveal?, answer?: 'A'|'B'}              two tracings stacked and labelled A / B
     heart    {wall: 'septal'|'anterior'|'lateral'|'inferior'|'rv'|'posterior'}      territory heart with one wall lit
     axis     {cond, seed, reveal?}                                                  hexaxial wheel with the measured QRS axis arrow
     ap       {cond?, k, isch?, reveal?, seed?}                                      action-potential curve (normal dashed); reveal adds the ECG */
(function () {
  'use strict';
  const R = window.ECGCardImages = window.ECGCardImages || {};
  const lang = () => (window.ECGApp && window.ECGApp.S && window.ECGApp.S.lang) || 'en';
  const dprOf = () => window.devicePixelRatio || 1;
  const LEAD = /(^|[^A-Za-z0-9])(aVR|aVL|aVF|I{1,3}|V[1-6])(?![A-Za-z0-9])/g;
  const leadsIn = list => { const out = []; (list || []).forEach(s => { let m; LEAD.lastIndex = 0; while ((m = LEAD.exec(' ' + s + ' '))) if (!out.includes(m[2])) out.push(m[2]); }); return out; };
  const condName = id => { const c = (window.ECGApp.COND || {})[id]; return c ? (lang() === 'he' ? c.names.he : c.names.en) : id; };
  const gen = (cond, seed, cs) => window.ECGEngine.generate({ seed: seed || 1, conditions: cs && cs.length ? cs : [{ id: cond }] });

  function blank(cssW, cssH) {
    const cv = document.createElement('canvas'), d = dprOf();
    cv.width = Math.max(1, Math.round(cssW * d)); cv.height = Math.max(1, Math.round(cssH * d));
    cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px'; cv.style.maxWidth = '100%'; cv.style.height = 'auto';
    const ctx = cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0); return { cv, ctx, d };
  }
  const cssSize = cv => ({ w: cv.width / dprOf(), h: cv.height / dprOf() });
  // a drawn canvas + a caption band below it (css px); returns a new canvas
  function withCaption(cv, lines, th, color) {
    if (!lines || !lines.length) return cv;
    const { w, h } = cssSize(cv), fs = Math.max(12, Math.min(16, w / 46)), band = lines.length * (fs + 6) + 10;
    const o = blank(w, h + band); o.ctx.drawImage(cv, 0, 0, w, h);
    o.ctx.fillStyle = th.paper || '#fff'; o.ctx.fillRect(0, h, w, band);
    o.ctx.font = '600 ' + fs + 'px system-ui, sans-serif'; o.ctx.textBaseline = 'top'; o.ctx.fillStyle = color || th.ink || '#000';
    lines.forEach((t, i) => o.ctx.fillText(t, 8, h + 6 + i * (fs + 6)));
    return o.cv;
  }
  const done = cv => { cv.ready = Promise.resolve(cv); return cv; };

  // leads to light up: the condition's affected / reciprocal leads, else the leads of the first ABNORMAL checklist step
  function marks(cond) {
    const c = (window.ECGApp.COND || {})[cond]; if (!c) return { aff: new Set(), rec: new Set() };
    const aff = new Set((c.leads && c.leads.affected) || []), rec = new Set((c.leads && c.leads.reciprocal) || []);
    if (!aff.size) for (const k of ['stT', 'pPr', 'qrs', 'axis', 'rhythm', 'rate']) { const st = c.checklist && c.checklist[k]; if (st && st.status === 'ABNORMAL') { leadsIn(st.leads).forEach(l => aff.add(l)); if (aff.size) break; } }
    return { aff, rec };
  }
  function ecgImage(spec) {
    const A = window.ECGApp, th = A.theme(), src = gen(spec.cond, spec.seed, spec.cs), maxW = spec.maxW || 900, cv = document.createElement('canvas');
    const mk = spec.annotate ? marks(spec.cond) : null;
    const r = A.sheet(cv, src, { maxW, mark: mk ? mk.aff : null, ladder: false });
    if (mk && r && r.lay) { const ctx = cv.getContext('2d'); ctx.strokeStyle = th.recip || '#2a7'; ctx.lineWidth = 2; ctx.setLineDash([5, 3]);
      for (const c of r.lay.cells) if (!c.rhythm && mk.rec.has(c.lead)) ctx.strokeRect(c.x * r.k + 1, c.top * r.k + 1, c.w * r.k - 2, c.h * r.k - 2); ctx.setLineDash([]); }
    const lines = [];
    if (spec.annotate && spec.label) lines.push('▲ ' + spec.label);
    if (spec.annotate && mk && mk.rec.size) lines.push('▼ ' + [...mk.rec].join(', '));
    if (spec.measure) { try {
      const m = window.ECGMeasure.measure(src), f = v => (v == null || !isFinite(v) ? '–' : Math.round(v));
      lines.push({ pr: 'PR ' + f(m.pr) + ' ms', qrs: 'QRS ' + f(m.qrs) + ' ms', qtc: 'QT ' + f(m.qt) + ' ms · QTc ' + f(m.qtc) + ' ms', axis: 'Axis ' + (m.axis == null ? '–' : m.axis + '°'), hr: 'Rate ' + f(m.hr) + ' bpm' }[spec.measure]);
    } catch (e) { /* measurement unavailable: tracing only */ } }
    return done(withCaption(cv, lines.filter(Boolean), th, th.danger));
  }
  // enlarged leads (1: 5 s, 2-4: 2.5 s each, two per row)
  function zoomImage(spec) {
    const A = window.ECGApp, P = window.ECGPaper, th = A.theme(), src = gen(spec.cond, spec.seed), leads = (spec.leads && spec.leads.length ? spec.leads : ['II']).slice(0, 4), n = leads.length;
    const cols = n === 1 ? 1 : 2, rows = Math.ceil(n / cols), wmm = P.MARGIN + cols * (n === 1 ? 2 : 1) * P.COLW + 2, hmm = rows * P.ROW;
    const maxW = spec.maxW || 700, k = Math.max(1.6, Math.min(6, (maxW - 2) / wmm)), o = blank(wmm * k, hmm * k), ctx = o.ctx;
    P.drawGrid(ctx, wmm, hmm, k, th); ctx.font = '600 ' + Math.max(11, 3 * k) + 'px system-ui, sans-serif'; ctx.textBaseline = 'top';
    leads.forEach((lead, i) => {
      const r = Math.floor(i / cols), c = i % cols, w = n === 1 ? 2 * P.COLW : P.COLW;
      const cell = { lead, x: P.MARGIN + c * P.COLW, y: r * P.ROW + P.ROW * 0.55, top: r * P.ROW, h: P.ROW, w, t0: 0, t1: n === 1 ? 5 : 2.5 };
      if (c === 0) P.drawCal(ctx, 2, cell.y, k, th.trace);
      P.drawTrace(ctx, src.leads[lead], src.fs, cell, k, { color: th.trace, width: 1.6 });
      ctx.fillStyle = th.ink; ctx.fillText(lead, (cell.x + 1) * k, (cell.top + 1) * k);
      if (spec.annotate) { ctx.strokeStyle = th.danger; ctx.lineWidth = 2; ctx.strokeRect(cell.x * k + 1, cell.top * k + 1, cell.w * k - 2, cell.h * k - 2); }
    });
    return done(o.cv);
  }
  function ladderImage(spec) {
    const A = window.ECGApp, th = A.theme(), src = gen(spec.cond, spec.seed), tmp = document.createElement('canvas');
    const r = A.sheet(tmp, src, { maxW: spec.maxW || 900, ladder: true }), d = dprOf(), top = 3 * window.ECGPaper.ROW;
    const w = tmp.width / d, h = (r.lay.height - top) * r.k, o = blank(w, h);
    o.ctx.drawImage(tmp, 0, top * r.k * d, tmp.width, h * d, 0, 0, w, h); return done(o.cv);
  }
  function compareImage(spec) {
    const A = window.ECGApp, th = A.theme(), maxW = spec.maxW || 900, tiles = [spec.a, spec.b].map(s => { const cv = document.createElement('canvas'); A.sheet(cv, gen(s.cond, s.seed), { maxW, ladder: false }); return cv; });
    const { w, h } = cssSize(tiles[0]), gap = 8, band = spec.reveal ? 26 : 0, th0 = h + band, o = blank(w, 2 * th0 + gap), ctx = o.ctx; ctx.fillStyle = th.paper || '#fff'; ctx.fillRect(0, 0, w, 2 * th0 + gap);
    tiles.forEach((t, i) => {
      const y = i * (th0 + gap); ctx.drawImage(t, 0, y, w, h);
      const ok = spec.reveal && spec.answer && spec.answer === 'AB'[i];
      ctx.fillStyle = ok ? th.normal || '#2a7' : th.ink || '#000'; ctx.beginPath(); ctx.arc(20, y + h - 16, 13, 0, 6.3); ctx.fill();
      ctx.fillStyle = th.paper || '#fff'; ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('AB'[i], 20, y + h - 15); ctx.textAlign = 'left';
      if (spec.reveal) { ctx.fillStyle = ok ? th.normal || '#2a7' : th.ink || '#000'; ctx.font = '600 14px system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.fillText((ok ? '✓ ' : '') + 'AB'[i] + ' · ' + condName((i ? spec.b : spec.a).cond), 8, y + h + band / 2); }
    });
    return done(o.cv);
  }
  // the clickable heart's own SVG (ECGApp.heartHtml) with the computed styles inlined, painted onto a canvas
  function heartImage(spec) {
    const A = window.ECGApp, th = A.theme(), W = 240, H = 230, o = blank(W, H); o.ctx.fillStyle = th.paper || '#fff'; o.ctx.fillRect(0, 0, W, H);
    const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:-9999px;top:0;width:260px'; box.innerHTML = A.heartHtml(spec.wall); document.body.appendChild(box);
    const svg = box.querySelector('svg');
    const ready = new Promise(res => {
      try {
        svg.querySelectorAll('title').forEach(t => t.remove());
        svg.querySelectorAll('path,text').forEach(n => { const cs = getComputedStyle(n), st = ['fill', 'stroke', 'stroke-width', 'fill-opacity', 'stroke-opacity', 'opacity', 'font-size', 'font-family', 'font-weight'].map(p => p + ':' + cs.getPropertyValue(p)).join(';'); n.setAttribute('style', st); n.removeAttribute('tabindex'); });
        svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', W); svg.setAttribute('height', H);
        const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml;charset=utf-8' })), im = new Image();
        im.onload = () => { o.ctx.drawImage(im, 0, 0, W, H); URL.revokeObjectURL(url); box.remove(); res(o.cv); };
        im.onerror = () => { URL.revokeObjectURL(url); box.remove(); res(o.cv); };
        im.src = url;
      } catch (e) { box.remove(); res(o.cv); }
    });
    o.cv.ready = ready; return o.cv;
  }
  const SPOKES = [['I', 0], ['II', 60], ['III', 120], ['aVF', 90], ['aVL', -30], ['aVR', -150]];
  function axisImage(spec) {
    const A = window.ECGApp, th = A.theme(), S = 300, o = blank(S, S), ctx = o.ctx, cx = S / 2, cy = S / 2, Rr = 118; ctx.fillStyle = th.paper || '#fff'; ctx.fillRect(0, 0, S, S);
    let axis = null; try { axis = window.ECGMeasure.measure(gen(spec.cond, spec.seed)).axis; } catch (e) { /* no axis */ }
    ctx.fillStyle = 'rgba(40,160,90,.18)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, Rr, -Math.PI / 6, Math.PI / 2); ctx.closePath(); ctx.fill(); // normal quadrant −30°..+90°
    ctx.strokeStyle = th.muted || '#888'; ctx.lineWidth = 1.2; ctx.fillStyle = th.ink || '#000'; ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    SPOKES.forEach(([n, deg]) => { const r = deg * Math.PI / 180; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Rr * Math.cos(r), cy + Rr * Math.sin(r)); ctx.stroke(); ctx.fillText(n, cx + (Rr + 16) * Math.cos(r), cy + (Rr + 16) * Math.sin(r)); });
    if (axis != null) { const r = axis * Math.PI / 180; ctx.strokeStyle = th.danger || '#c33'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Rr * Math.cos(r), cy + Rr * Math.sin(r)); ctx.stroke();
      ctx.fillStyle = th.danger || '#c33'; ctx.beginPath(); ctx.arc(cx + Rr * Math.cos(r), cy + Rr * Math.sin(r), 5, 0, 6.3); ctx.fill(); }
    if (spec.reveal && axis != null) { ctx.fillStyle = th.ink || '#000'; ctx.font = '700 16px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(axis + '°', 8, 8); }
    return done(o.cv);
  }
  function apImage(spec) {
    const A = window.ECGApp, th = A.theme(), L = window.ECGLab, W = Math.min(spec.maxW || 640, 640), H = 230, o = blank(W, H), ctx = o.ctx, x0 = 46, k = (W - x0 - 10) / 480;
    const y = v => 14 + (40 - v) * 1.5, m = L.apModel({ k: spec.k, isch: spec.isch || 0 }), n = L.apModel({ k: 4 });
    ctx.fillStyle = th.paper || '#fff'; ctx.fillRect(0, 0, W, H); ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = th.muted || '#888'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y(0)); ctx.lineTo(W - 4, y(0)); ctx.stroke();
    ctx.fillStyle = th.ink || '#000'; [-100, -90, -70, 0, 25].forEach(v => ctx.fillText(String(v), x0 - 6, y(v)));
    const path = (pts, col, dash, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash); ctx.beginPath(); pts.forEach(([t, v], i) => (i ? ctx.lineTo(x0 + t * k, y(v)) : ctx.moveTo(x0 + t * k, y(v)))); ctx.stroke(); ctx.setLineDash([]); };
    path(n.pts, th.normal || '#2a7', [5, 4], 2); path(m.pts, th.danger || '#c33', [], 2.6);
    ctx.textAlign = 'right'; ctx.fillStyle = th.muted || '#888'; ctx.fillText('ms →', W - 6, H - 8); ctx.textAlign = 'left'; ctx.fillText('mV', 6, 10);
    if (!spec.reveal) return done(o.cv);
    const tmp = document.createElement('canvas'); A.sheet(tmp, gen(spec.cond, spec.seed || 1), { maxW: W, extra: ['II', 'V2', 'V4', 'V5'], ladder: false });
    const { h } = cssSize(tmp), c2 = blank(W, H + h + 6); c2.ctx.drawImage(o.cv, 0, 0, W, H); c2.ctx.drawImage(tmp, 0, H + 6, W, h); return done(c2.cv);
  }
  const KINDS = { ecg: ecgImage, zoom: zoomImage, ladder: ladderImage, compare: compareImage, heart: heartImage, axis: axisImage, ap: apImage };
  function renderCardImage(spec) {
    if (!spec || !KINDS[spec.kind]) throw new Error('unknown card image kind: ' + (spec && spec.kind));
    return KINDS[spec.kind](spec);
  }
  R.renderCardImage = renderCardImage; R.kinds = Object.keys(KINDS);
  window.renderCardImage = renderCardImage;
})();
