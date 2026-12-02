/* Atlas UI. Globals: ECGEngine, ECGMeasure, ECGPaper, ECG_DATA {conditions:[], index:{id:{en,he}}} */
(function () {
  'use strict';
  const E = ECGEngine, M = ECGMeasure, P = ECGPaper, D = ECG_DATA;
  E.registerPresets(D.conditions);
  const COND = {}; D.conditions.forEach(c => { COND[c.id] = c; });
  const ORDER = D.conditions.map(c => c.id);
  const STEPS = [['rate', 'Rate', 'afterRate'], ['rhythm', 'Rhythm', 'afterRhythm'], ['pPr', 'P wave & PR', 'afterPPr'], ['qrs', 'QRS', 'afterQrs'], ['axis', 'Axis', 'afterAxis'], ['stT', 'ST & T', 'afterStT']];
  const LEADNAMES = E.ALL.slice().sort((a, b) => b.length - a.length);
  const $ = (s, el) => (el || document).querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem('ecg.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('ecg.' + k, JSON.stringify(v)); } catch (e) { store.failed = true; try { if (window.ECGUI && window.ECGUI.storageFull) window.ECGUI.storageFull(); } catch (e2) { /* the notice failed too */ } } }, failed: false };

  const S = { id: ORDER[0], seed: 1, stage: null, variant: null, morph: 1, noise: 0, spotlight: true, overlay: false, blind: false,
    tool: null, lock: false, cal: null, ruler: null, lang: (window.ECGI18n ? ECGI18n.detect(store.get('lang', null)) : store.get('lang', 'en')), pz: 1, lg: '0', sex: 'M', revealed: {}, pred: {}, cur: -1,
    axisPred: null, blindGuess: null, lecturer: false, flip: {}, view: 'atlas', cat: null, q: '', zoom: null, opp: false, cols: false, colT: null,
    auto: null, adeno: false, kSlider: null, pretest: null };
  let ecg, clean, normal, meas, measN, mmPx = 4, dpr = 1;
  const T = t => (S.lang === 'he' && t && t.he) ? `<span class="he" lang="he" dir="rtl">${esc(t.he)}</span>` : esc(t && (t.en || t.text || t));
  const TSV = () => Math.min(1.5, parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ts')) || 1);
  const name = id => (COND[id] && COND[id].names.en) || (D.index[id] && D.index[id].en) || id;
  // display name: English in English; in Hebrew the Hebrew name, plus the abbreviation when the Hebrew name lacks it (bilingual, as in the Learn list)
  const cname = id => {
    if (S.lang !== 'he' || !COND[id] || !COND[id].names.he) return name(id);
    const n = COND[id].names, acr = (n.aka || []).concat(n.en).find(a => /^[A-Z][A-Za-z0-9+]{1,9}$/.test(a));
    return acr && !n.he.includes(acr) ? n.he + ' (' + acr + ')' : n.he;
  };

  // ---------- routing: #atlas-<id>[-<variant|stage>] | #quiz ----------
  function parseHash() {
    let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch (e) { /* malformed %-escape: use the raw text (C18) */ }
    if (/^quiz/.test(h)) return { mode: 'quiz', sub: h.slice(5) };
    if (!h || /^home/.test(h)) return { mode: 'page', view: 'home', sub: '' };
    if (/^(traps|trees|sandbox|ref|terms|lab|help|extras)/.test(h) || (API.views[h.split('-')[0]] && API.views[h.split('-')[0]].custom)) { const [v, ...rest] = h.split('-'); return { mode: 'page', view: v, sub: rest.join('-') }; }
    const m = h.match(/^atlas[-/]([a-z0-9_]+)(?:[-?](?:view=)?([a-z0-9_:]+))?/i);
    return m && COND[m[1]] ? { mode: 'atlas', id: m[1], sub: m[2] } : { mode: 'atlas' };
  }
  function setHash() { const sub = S.variant || (S.stage && S.stage !== (COND[S.id].preset.defaultStage) ? S.stage : ''); const h = '#atlas-' + S.id + (sub ? '-' + sub : ''); if (location.hash !== h) history.replaceState(null, '', h); }
  // which of the five main slots (Today / Learn / Cards / Practice / Exam) a route belongs to, and which section tabs each slot shows
  const SLOT_OF = { home: 'today', help: 'today', extras: 'today', learn: 'learn', review: 'cards', decks: 'cards', drill: 'cards', stats: 'cards', browse: 'cards', anki: 'cards', mock: 'exam' };
  const STRIP = { learn: ['atlas', 'traps', 'story', 'lab'], cards: ['review', 'decks'] };
  const slotOf = r => (r.mode === 'quiz' ? 'practice' : r.mode === 'page' ? (SLOT_OF[r.view] || 'learn') : 'learn');
  function route() {
    const r = parseHash();
    S.view = r.mode === 'page' ? r.view : r.mode;
    $('#atlasView').hidden = r.mode !== 'atlas'; $('#quizView').hidden = r.mode !== 'quiz'; $('#pageView').hidden = r.mode !== 'page';
    $('#browser').hidden = r.mode !== 'atlas';
    const md = r.mode === 'quiz' ? (r.sub === 'tracker' ? 'quiz-tracker' : 'quiz') : S.view === 'home' ? 'home' : 'atlas'; document.body.dataset.view = md;
    const slot = slotOf(r); document.body.dataset.slot = slot;
    // the five main slots are the only navigation; the section strip shows just the sections of the current slot (the rest is under the menu, Extras)
    const grp = STRIP[slot] || []; let shown = 0;
    document.querySelectorAll('#views .vtab').forEach(x => { const on = grp.includes(x.dataset.view); x.hidden = !on; if (on) shown++; });
    $('#views').hidden = r.mode === 'quiz' || shown < 2;
    document.querySelectorAll('#mainTabs [data-slot], #bnav [data-slot]').forEach(x => { const on = x.dataset.slot === slot; x.classList.toggle('on', on); x.setAttribute('aria-current', on ? 'page' : 'false'); });
    document.querySelectorAll('#views .vtab').forEach(x => x.classList.toggle('on', x.dataset.view === S.view));
    if (r.mode === 'quiz') { if (window.ECGQuiz) ECGQuiz.render($('#quizView'), r.sub || ''); return; }
    if (r.mode === 'page') { const v = API.views[r.view]; if (v) v.render($('#pageView'), r.sub || ''); return; }
    if (r.id && r.id !== S.id) selectCond(r.id, true);
    if (r.sub) { const pre = COND[S.id].preset; if (pre.stages && pre.stages[r.sub]) S.stage = r.sub; else if (pre.variants && pre.variants[r.sub]) S.variant = r.sub; }
    renderAll();
  }

  function selectCond(id, noHash) {
    S.id = id; S.zoom = null; S.auto = null; S.adeno = false; S.kSlider = null; S.miT = null; S.miAn = false; if (!S.q) S.cat = COND[id].category; S.stage = COND[id].preset.defaultStage || null; S.variant = null; S.morph = 1; S.revealed = {}; S.pred = {}; S.cur = -1; S.axisPred = null; S.blindGuess = null; S.lecturer = false;
    if (!noHash) setHash();
    try { const sn = store.get('seen', {}); sn[id] = Date.now(); store.set('seen', sn); } catch (e) { /* storage */ } // Today's plan: the new condition is ticked once it was opened
  }

  // ---------- generation ----------
  function gen() {
    const c = { id: S.id, stage: S.stage || undefined, variant: S.variant || undefined };
    const o = { seed: S.seed, conditions: [c], morph: S.morph };
    if (S.auto) o.autonomic = S.auto; if (S.adeno) o.adenosine = [3.5, 7];
    clean = S.miT != null && E.generateMI ? E.generateMI(Object.assign({ id: S.id, miTime: S.miT, aneurysm: S.miAn, variant: S.variant || undefined }, o, { conditions: undefined })) : E.generate(o);
    ecg = S.noise && S.miT == null ? E.generate(Object.assign({ noise: S.noise }, o)) : clean;
    normal = E.generate({ seed: S.seed, conditions: [c], morph: S.morph, normalMorph: true, beats: clean.beats, segs: clean.ladder.segs });
    meas = M.measure(clean, { sex: S.sex });
    try { measN = M.measure(normal, { sex: S.sex }); } catch (e) { measN = null; }
  }

  // ---------- drawing ----------
  function theme() { const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    return { paper: v('--paper'), gridSmall: v('--grid-s'), gridBig: v('--grid-b'), trace: v('--trace'), ink: v('--ink'), danger: v('--danger'), recip: v('--recip'), inspect: v('--inspect'), normal: v('--normal'), ladderBg: v('--ladder-bg'), ladderLine: v('--ladder-line'), muted: v('--muted') }; }
  function leadsOf(list) { const out = new Set(); (list || []).forEach(s => { let str = ' ' + s + ' '; if (/rhythm/i.test(s)) out.add('II*'); for (const l of LEADNAMES) { const re = new RegExp('(^|[^A-Za-z0-9])' + l + '(?![A-Za-z0-9])'); if (re.test(str)) { out.add(l); str = str.replace(re, '$1'); } } }); return out; }
  function roles() {
    const c = COND[S.id], r = { aff: new Set(), rec: new Set(), ins: new Set() };
    if (S.spotlight && !(S.blind && !S.blindGuess)) { (c.leads.affected || []).forEach(l => r.aff.add(l)); (c.leads.reciprocal || []).forEach(l => r.rec.add(l)); }
    if (S.cur >= 0) r.ins = leadsOf(c.checklist[STEPS[S.cur][0]].leads);
    return r;
  }
  function sizeCanvas(cv, wmm, hmm) { cv.style.width = (wmm * mmPx) + 'px'; cv.style.height = (hmm * mmPx) + 'px'; cv.width = Math.round(wmm * mmPx * dpr); cv.height = Math.round(hmm * mmPx * dpr); const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return ctx; }
  function drawSheet(cv, lay, src, th, rl, withLadder) {
    const ctx = sizeCanvas(cv, lay.width, lay.height);
    P.drawGrid(ctx, lay.width, lay.gridHeight, mmPx, th);
    ctx.font = `600 ${Math.max(10, 3 * mmPx) * TSV()}px system-ui, sans-serif`; ctx.textBaseline = 'top';
    const anyRole = rl.aff.size + rl.rec.size + rl.ins.size > 0;
    for (const cell of lay.cells) {
      const key = cell.rhythm ? 'II*' : cell.lead;
      const role = rl.ins.has(key) || (cell.rhythm && rl.ins.has('II*')) ? 'ins' : rl.aff.has(cell.lead) && !cell.rhythm ? 'aff' : rl.rec.has(cell.lead) && !cell.rhythm ? 'rec' : null;
      if (cell.x === P.MARGIN) P.drawCal(ctx, 2, cell.y, mmPx, th.trace);
      ctx.globalAlpha = (S.spotlight && anyRole && !role) ? 0.25 : 1;
      if (S.overlay && normal) P.drawTrace(ctx, normal.leads[cell.lead], normal.fs, cell, mmPx, { color: th.normal, dash: [5, 4], width: 1.2 });
      P.drawTrace(ctx, src.leads[cell.lead], src.fs, cell, mmPx, { color: th.trace });
      ctx.globalAlpha = 1;
      ctx.fillStyle = th.ink; ctx.fillText(cell.rhythm ? 'II  rhythm strip · 10 s' : cell.lead, (cell.x + 1) * mmPx, (cell.top + 1) * mmPx);
      if (role) {
        const col = { aff: th.danger, rec: th.recip, ins: th.inspect }[role], tag = { aff: '▲ affected', rec: '▼ reciprocal', ins: '◎ inspect' }[role];
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(cell.x * mmPx + 1, cell.top * mmPx + 1, cell.w * mmPx - 2, cell.h * mmPx - 2);
        ctx.fillStyle = col; ctx.font = `600 ${Math.max(9, 2.6 * mmPx) * TSV()}px system-ui, sans-serif`; ctx.fillText(tag, (cell.x + 1) * mmPx, (cell.top + cell.h - 4) * mmPx);
        ctx.font = `600 ${Math.max(10, 3 * mmPx) * TSV()}px system-ui, sans-serif`;
      }
    }
    if (withLadder) P.drawLadder(ctx, src.ladder, lay.ladderTop, P.MARGIN, mmPx, th);
  }
  function drawAll() {
    if (!ecg || $('#atlasView').hidden) return;
    const wrap = $('#paperwrap'), lay = P.layout();
    dpr = window.devicePixelRatio || 1;
    const phone = matchMedia('(max-width: 600px)').matches, grp = phone && S.lg !== 'all';
    const fit = (wrap.clientWidth - 2) / (grp ? 62.5 + P.MARGIN + 4 : lay.width);
    mmPx = Math.max(grp ? 2 : 1.2, Math.min(grp ? 9 : 5, fit)) * S.pz;
    document.querySelectorAll('#lgbar [data-lg]').forEach(b => { b.classList.toggle('on', b.dataset.lg === (phone ? S.lg : 'all')); b.setAttribute('aria-selected', String(b.dataset.lg === S.lg)); });
    const th = theme(), rl = roles();
    drawSheet($('#ecg'), lay, ecg, th, rl, true);
    drawSheet($('#extra'), P.layoutExtra(E.EXTRA), ecg, th, rl, false);
    drawOverlay(); drawZoom(); renderDiff();
    if (grp) { const rh = S.lg === 'rhythm'; wrap.style.maxHeight = ((rh ? lay.height - 88 : 92) * mmPx) + 'px'; wrap.scrollTop = rh ? 88 * mmPx : 0; wrap.scrollLeft = rh ? 0 : Math.max(0, (P.MARGIN + (+S.lg) * 62.5 - 1) * mmPx); }
    else wrap.style.maxHeight = '';
  }
  function setZoom(z, keep) { const w = $('#paperwrap'), fx = w.scrollWidth ? (w.scrollLeft + w.clientWidth / 2) / w.scrollWidth : 0; S.pz = Math.max(1, Math.min(4, z)); drawAll(); if (keep !== false) w.scrollLeft = fx * w.scrollWidth - w.clientWidth / 2; }
  // ---------- Lead Zoom Inspector + Opposite-Camera Comparator ----------
  const OPP = { I: 'aVR', II: 'aVL', III: 'aVL', aVF: 'aVL', aVL: 'III', aVR: 'II', V1: 'V8', V2: 'V9', V3: 'V9', V4: 'V4R', V5: 'V4R', V6: 'V4R', V4R: 'V4', V7: 'V1', V8: 'V1', V9: 'V2' };
  function stripCanvas(cv, lead, src, th, t0, t1, zoom, mark, mirror) {
    const wmm = (t1 - t0) * 25 + 4, hmm = 40, k = mmPx * zoom, ctx = sizeCanvasK(cv, wmm, hmm, k);
    P.drawGrid(ctx, wmm, hmm, k, th);
    const cell = { lead, x: 2, y: 22, top: 0, h: hmm, w: wmm, t0, t1 };
    if (mirror) P.drawTrace(ctx, mirror.map(v => -v), src.fs, cell, k, { color: th.recip, dash: [4, 3], width: 1.2 });
    if (S.overlay && normal) P.drawTrace(ctx, normal.leads[lead], normal.fs, cell, k, { color: th.normal, dash: [5, 4], width: 1.2 });
    P.drawTrace(ctx, src.leads[lead], src.fs, cell, k, { color: th.trace, width: 1.6 });
    if (mark) for (const b of meas.beats) {
      if (b.t < t0 || b.t > t1 || !b.lead) continue;
      const X = t => (2 + (t - t0) * 25) * k, mk = (t, col, lbl) => { if (t == null || t < t0 || t > t1) return; ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(X(t), 2 * k); ctx.lineTo(X(t), (hmm - 2) * k); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = col; ctx.font = `600 ${Math.max(9, 2.4 * k) * TSV()}px system-ui`; ctx.fillText(lbl, X(t) + 2, 4 * k); };
      mk(b.pOn, th.recip, 'P'); mk(b.on, th.inspect, 'Q'); mk(b.off, th.inspect, 'J'); mk(b.off + 0.02, th.danger, '+20'); mk(b.tEnd, th.muted, 'Tend');
    }
    ctx.fillStyle = th.ink; ctx.font = `600 ${Math.max(11, 3 * k) * TSV()}px system-ui`; ctx.textBaseline = 'top'; ctx.fillText(lead + (mirror ? '  (blue dashed = opposite camera, flipped)' : ''), 3 * k, (hmm - 6) * k);
  }
  function sizeCanvasK(cv, wmm, hmm, k) { cv.style.width = (wmm * k) + 'px'; cv.style.height = (hmm * k) + 'px'; cv.width = Math.round(wmm * k * dpr); cv.height = Math.round(hmm * k * dpr); const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return ctx; }
  function drawZoom() {
    const box = $('#zoom'); if (!S.zoom || !ecg || !meas) { box.hidden = true; return; } // text first: no tracing yet (C9)
    box.hidden = false;
    const L = S.zoom, o = OPP[L], th = theme(), lm = meas.leads[L], ln = measN && measN.leads[L], f = (v, d = 1) => v == null || !isFinite(v) ? '–' : (+v).toFixed(d);
    const b = meas.beats.find(x => x.complete) || meas.beats[0], t0 = Math.max(0, (b ? b.t : 1) - 0.45), t1 = Math.min(ecg.dur, t0 + 2.6);
    const row = (n, a, c, u, mm) => `<tr><td>${n}</td><td>${f(mm ? a * 10 : a)} ${u}</td><td>${ln ? f(mm ? c * 10 : c) + ' ' + u : '–'}</td></tr>`;
    box.innerHTML = `<div class="zoomh"><h2 class="sec">Lead zoom: ${esc(L)} (×2)</h2><div class="seg"><button class="btn ${S.opp ? 'on' : ''}" id="bOpp" aria-pressed="${S.opp}">Opposite camera: ${esc(o)}</button><button class="btn" id="bZoomX">Close</button></div></div>
      <div class="paperwrap"><canvas id="zcv"></canvas></div>${S.opp ? `<div class="paperwrap"><canvas id="zcv2"></canvas></div><div class="legend">${esc(o)} looks at the heart from roughly the opposite side of ${esc(L)}. Flip it (blue dashed, drawn on ${esc(L)}) and ST elevation in one becomes the reciprocal depression of the other. AB p.15–16, HS p.60</div>` : ''}
      <table class="meas"><tbody><tr><td></td><td><b>this tracing</b></td><td><b>normal</b></td></tr>${lm ? row('R', lm.R, ln && ln.R, 'mm', 1) + row('S', lm.S, ln && ln.S, 'mm', 1) + row('Q depth', lm.Q, ln && ln.Q, 'mm', 1) + `<tr><td>Q duration</td><td>${f(lm.qDur, 0)} ms</td><td>${ln ? f(ln.qDur, 0) + ' ms' : '–'}</td></tr>` + `<tr><td>ST at J+20</td><td>${f(meas.stMm[L])} mm</td><td>${measN ? f(measN.stMm[L]) + ' mm' : '–'}</td></tr>` + row('T peak', lm.T, ln && ln.T, 'mm', 1) : ''}</tbody></table>
      <div class="legend">Marks: P onset · Q (QRS onset) · J (QRS end) · +20 = ST measured at J+20 ms vs the PR baseline · T end.</div>`;
    stripCanvas($('#zcv'), L, ecg, th, t0, t1, 2, true, S.opp ? ecg.leads[o] : null);
    if (S.opp) stripCanvas($('#zcv2'), o, ecg, th, t0, t1, 2, false, null);
  }
  // ---------- Lead-by-lead diff table ----------
  function renderDiff() {
    const el = $('#diff'); if (!$('#diffBox').open || !measN) return;
    const f = v => (v == null || !isFinite(v) ? '–' : (v * 10).toFixed(1));
    const cell = (a, b, thr) => { const d = a - b, big = Math.abs(d) * 10 >= thr; return `<td class="${big ? 'dd' : ''}">${f(a)}<span class="dn">${f(b)}</span>${big ? `<span class="dl">${d > 0 ? '+' : '−'}${Math.abs(d * 10).toFixed(1)}</span>` : ''}</td>`; };
    el.innerHTML = `<table class="meas diff"><thead><tr><th>Lead</th><th>R</th><th>S</th><th>Q</th><th>ST (J+20)</th><th>T</th></tr></thead><tbody>${E.ALL.map(l => { const a = meas.leads[l], b = measN.leads[l]; if (!a || !b) return ''; return `<tr><td><button class="linkbtn" data-zoom="${l}">${l}</button></td>${cell(a.R, b.R, 3)}${cell(a.S, b.S, 3)}${cell(a.Q, b.Q, 1)}${cell(meas.stMm[l] / 10, measN.stMm[l] / 10, 0.5)}${cell(a.T, b.T, 2)}</tr>`; }).join('')}</tbody></table>
      <div class="legend">mm (10 mm = 1 mV). Big number = this tracing; small = the same synthetic patient with the pathology removed. Highlighted: R/S ≥3 mm, Q ≥1 mm, ST ≥0.5 mm, T ≥2 mm different.</div>`;
  }
  function drawOverlay() {
    if (!ecg) return;
    const lay = P.layout(), cv = $('#ov'), ctx = sizeCanvas(cv, lay.width, lay.height), th = theme();
    cv.classList.toggle('active', !!S.tool || S.cols);
    let txt = '';
    if (S.tool === 'cal' && S.cal) {
      const { x1, x2 } = S.cal, r = P.caliper(x1, x2, mmPx);
      ctx.strokeStyle = th.accent || th.inspect; ctx.lineWidth = 1.5; ctx.beginPath();
      for (const x of [x1, x2]) { ctx.moveTo(x, 0); ctx.lineTo(x, lay.gridHeight * mmPx); }
      const y = (S.cal.y || 20); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
      txt = `Calipers: ${r.ms.toFixed(0)} ms · ${r.mm.toFixed(1)} mm (${(r.mm).toFixed(1)} small boxes) · ${r.bpm ? r.bpm.toFixed(0) : '–'} bpm${S.lock ? ' · width locked (drag to slide)' : ''}`;
    } else if (S.tool === 'cal') txt = 'Calipers: drag across the tracing. L locks the width so you can slide it beat to beat.';
    if (S.tool === 'ruler') {
      if (S.ruler != null) {
        ctx.strokeStyle = th.inspect; ctx.fillStyle = th.inspect; ctx.lineWidth = 1.5; ctx.font = `600 ${Math.max(10, 2.8 * mmPx) * TSV()}px system-ui`; ctx.textBaseline = 'bottom';
        const y = S.rulerY || 20;
        [0, 300, 150, 100, 75, 60, 50, 43, 37].forEach((bpm, k) => { const x = S.ruler + k * 5 * mmPx; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6); ctx.stroke(); if (k) ctx.fillText(String(bpm), x - 6, y - 7); });
        ctx.beginPath(); ctx.moveTo(S.ruler, y); ctx.lineTo(S.ruler + 40 * mmPx, y); ctx.stroke();
        txt = 'Rate ruler: 300 / big boxes. Read the tick where the next R lands.';
      } else txt = 'Rate ruler: click on an R wave that sits on a thick line.';
    }
    if (S.cols && S.colT != null) {
      const c = Math.min(3, Math.floor(S.colT / 2.5)), x0 = (P.MARGIN + c * 62.5) * mmPx, w = 62.5 * mmPx;
      ctx.fillStyle = th.inspect; ctx.globalAlpha = 0.12; ctx.fillRect(x0, 0, w, 90 * mmPx); ctx.fillRect(x0, 90 * mmPx, w, 30 * mmPx); ctx.globalAlpha = 1;
      ctx.strokeStyle = th.inspect; ctx.lineWidth = 2; ctx.strokeRect(x0, 0, w, 90 * mmPx); ctx.strokeRect(x0, 90 * mmPx, w, 30 * mmPx);
      const leads = P.GRID12 ? P.GRID12.map(r => r[c]).join(', ') : '';
      txt = `2.5 s column ${c + 1}: ${leads} were recorded at the same moment (${(c * 2.5).toFixed(1)}–${((c + 1) * 2.5).toFixed(1)} s) as the highlighted part of the II rhythm strip. Compare beats vertically, not across.`;
    } else if (S.cols) txt = '2.5 s columns: move the pointer over the tracing.';
    $('#readout').textContent = txt;
  }

  // ---------- calipers / ruler pointer events ----------
  function bindPointer() {
    const cv = $('#ov'), wrap = $('#paperwrap'); let drag = null, pinch = null, raf = 0, moved = false;
    const dist = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    wrap.addEventListener('touchstart', e => { moved = false; if (e.touches.length === 2) { pinch = { d: dist(e), z: S.pz }; e.preventDefault(); } }, { passive: false });
    wrap.addEventListener('touchmove', e => { moved = true; if (!pinch || e.touches.length < 2) return; e.preventDefault(); const z = pinch.z * dist(e) / pinch.d; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setZoom(z)); }, { passive: false });
    wrap.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; });
    wrap.addEventListener('scroll', () => { if (!matchMedia('(max-width: 600px)').matches || S.lg === 'all' || S.lg === 'rhythm') return; const c = Math.max(0, Math.min(3, Math.round((wrap.scrollLeft / mmPx - P.MARGIN) / 62.5))); if (String(c) !== S.lg) { S.lg = String(c); document.querySelectorAll('#lgbar [data-lg]').forEach(b => b.classList.toggle('on', b.dataset.lg === S.lg)); } }, { passive: true });
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: P.snap(e.clientX - r.left, dpr), y: e.clientY - r.top }; };
    cv.addEventListener('pointerdown', e => {
      if (!e.isPrimary) return; const p = pos(e); cv.setPointerCapture(e.pointerId);
      if (S.tool === 'ruler') { S.ruler = p.x; S.rulerY = p.y; drawOverlay(); return; }
      if (S.tool !== 'cal') return;
      if (S.lock && S.cal) drag = { mode: 'slide', dx: p.x - S.cal.x1 }; else { S.cal = { x1: p.x, x2: p.x, y: p.y }; drag = { mode: 'new' }; }
      drawOverlay();
    });
    const cellAt = (cvs, e) => { const r = cvs.getBoundingClientRect(), xm = (e.clientX - r.left) / mmPx, ym = (e.clientY - r.top) / mmPx; const c = P.layout().cells.find(c => !c.rhythm && xm >= c.x && xm < c.x + c.w && ym >= c.top && ym < c.top + c.h); return c ? c.lead : (ym >= 90 && ym < 120 ? 'II' : null); };
    const zoomAt = (cvs, e) => { if (!ecg || !meas || !document.body.classList.contains('adv') || moved) return; const l = cellAt(cvs, e); if (l) { S.zoom = l; drawZoom(); $('#zoom').scrollIntoView({ block: 'nearest' }); } };
    $('#ecg').addEventListener('click', e => zoomAt($('#ecg'), e));
    $('#extra').addEventListener('click', e => { const r = $('#extra').getBoundingClientRect(), xm = (e.clientX - r.left) / mmPx, i = Math.floor((xm - P.MARGIN) / 62.5); if (ecg && meas && E.EXTRA[i]) { S.zoom = E.EXTRA[i]; drawZoom(); } });
    cv.addEventListener('click', e => { if (S.cols && !S.tool) zoomAt(cv, e); });
    cv.addEventListener('pointermove', e => {
      if (S.cols && !S.tool) { const r = cv.getBoundingClientRect(); S.colT = Math.max(0, ((e.clientX - r.left) / mmPx - P.MARGIN) / 25); drawOverlay(); return; }
      if (!drag) return; const p = pos(e);
      if (drag.mode === 'new') S.cal.x2 = p.x; else { const w = S.cal.x2 - S.cal.x1; S.cal.x1 = p.x - drag.dx; S.cal.x2 = S.cal.x1 + w; S.cal.y = p.y; }
      drawOverlay();
    });
    const end = () => { drag = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  }

  // ---------- panel ----------
  const srcChips = list => (list || []).map(s => `<span class="chip">${esc(s)}</span>`).join('');
  function allSources(c) { const set = new Set(); JSON.stringify(c, (k, v) => { if ((k === 'src' || k === 'artery_src') && Array.isArray(v)) v.forEach(x => set.add(String(x).replace(/\s*\(.*\)$/, ''))); return v; }); return [...set].sort(); }
  function ddxNow(c) {
    let list = null;
    STEPS.forEach(([k, , key], i) => { if (S.revealed[k] && c.differentialNarrowing[key]) list = c.differentialNarrowing[key]; });
    if (!list) return '<div class="ddx"><b>Live differential</b> · reveal checklist steps to narrow it.</div>';
    return `<div class="ddx"><b>Live differential (${list.length})</b><div>${list.map(id => `<span class="d${id === c.id && !(S.blind && !S.blindGuess) ? ' hit' : ''}">${esc(name(id))}</span>`).join('')}</div>${list.length === 1 && !(S.blind && !S.blindGuess) ? `<div style="margin-top:4px">${esc(c.differentialNarrowing.rule)}</div>` : ''}</div>`;
  }
  function checklistHtml(c) {
    return `<ol class="check">${STEPS.map(([k, label], i) => {
      const st = c.checklist[k], rev = S.revealed[k], pr = S.pred[k];
      const verdict = rev && pr ? `<span class="verdict ${pr === st.status ? 'right' : 'wrong'}">${pr === st.status ? '✓ your prediction matched' : '✗ you predicted ' + pr.toLowerCase()}</span>` : '';
      return `<li class="${S.cur === i ? 'cur' : ''}"><div class="step-h"><button class="n" data-step="${i}">${i + 1}. ${label}</button>${rev ? `<span class="status ${st.status}">${st.status === 'NORMAL' ? '✓ NORMAL' : '! ABNORMAL'}</span>` : `<span class="seg"><button class="btn" data-pred="${k}" data-v="NORMAL">Normal</button><button class="btn" data-pred="${k}" data-v="ABNORMAL">Abnormal</button></span>`}</div>
        ${rev ? `<div>${esc(st.finding)}</div><div class="chips">${srcChips(st.src)}${(st.external || []).map(x => `<span class="chip ext">${esc(x)}</span>`).join('')}</div>${verdict}` : `<div class="legend">Predict first, then it reveals. Leads to inspect: ${esc((st.leads || []).join(', '))}</div>`}</li>`;
    }).join('')}</ol>`;
  }
  function measHtml() {
    if (!meas) return '<p class="legend">Measuring…</p>';
    const m = meas, f = (v, d = 0) => v == null || !isFinite(v) ? '–' : v.toFixed(d), ste = m.flags.ste;
    const rows = [
      ['Heart rate', `${f(m.hr)} bpm`, m.rrCV == null ? '—' : m.rrCV > 0.08 ? '<span class="flag">irregular R–R</span>' : 'regular'],
      ['PR', m.pWaves.present ? `${f(m.pr)} ms` : '–', m.pWaves.present ? (m.pr > 200 ? '<span class="flag">&gt;200</span>' : m.pr < 120 ? '<span class="flag">&lt;120</span>' : '120–200') : (m.pWaves.fraction ? 'variable / not every beat' : 'no P waves')],
      ['QRS', `${f(m.qrs)} ms`, m.flags.wideQrs ? '<span class="flag">≥120 wide</span>' : '&lt;120'],
      ['QT / QTc Bazett', `${f(m.qt)} / ${f(m.qtc)} ms`, m.flags.qtcLong ? `<span class="flag">long (&gt;${S.sex === 'F' ? 460 : 440} ${S.sex})</span>` : `≤${S.sex === 'F' ? 460 : 440} (${S.sex})`],
      ['QTc Fridericia', `${f(m.qtcF)} ms`, '<span class="chip ext">external</span>'],
      ...(m.qrs >= 120 ? [['Wide QRS: JT / JTc', `${f(m.jt)} / ${f(m.jtc)} ms`, 'QT includes the wide QRS → use JT (=QT−QRS); JTc ≲ 360 normal <span class="chip ext">external</span>'], ['Modified QTc (QT − ½QRS)', `${f(m.qtcMod)} ms`, 'Bogossian, compare with 440/460 <span class="chip ext">external</span>']] : []),
      ['Frontal axis', m.axis == null ? '—' : `${m.axis}°`, m.axis == null ? '—' : m.axis >= -30 && m.axis <= 90 ? 'normal (−30 to +90)' : m.axis < -30 && m.axis >= -90 ? '<span class="flag">LAD</span>' : m.axis > 90 && m.axis <= 180 ? '<span class="flag">RAD</span>' : '<span class="flag">extreme</span>'],
      ['Sokolow–Lyon', `${f(m.sokolow, 1)} mm`, m.flags.lvhSokolow ? '<span class="flag">&gt;35 LVH</span>' : '≤35'],
      ['Cornell', `${f(m.cornell, 1)} mm`, (m.flags.lvhCornell ? '<span class="flag">LVH</span> ' : '') + `lecture &gt;${S.sex === 'F' ? 20 : 24} (${S.sex}); literature &gt;28 M <span class="chip ext">external</span>`],
      ['ST criteria', ste.met ? `<span class="flag">STE ${esc(ste.pairs.join(', '))}</span>` : 'not met', `STE ≥1 mm in 2 contiguous; V2–V3 ≥2 mm. STD: ${esc(ste.depressed.join(', ') || 'none')}`]
    ];
    return `<table class="meas"><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>
      <div class="seg"><span class="legend">Sex for thresholds:</span><button class="btn ${S.sex === 'M' ? 'on' : ''}" data-sex="M">Male</button><button class="btn ${S.sex === 'F' ? 'on' : ''}" data-sex="F">Female</button></div>`;
  }
  function axisHtml() {
    if (!meas) return '';
    if (meas.axis == null) return '<div><h2 class="sec">Axis finder</h2><div class="legend">No QRS complexes in this tracing: axis undefined (—).</div></div>';
    const a = meas.axis, quad = a >= -30 && a <= 90 ? 'Normal' : a < -30 && a >= -90 ? 'LAD' : a > 90 && a <= 180 ? 'RAD' : 'Extreme';
    const I = meas.leads.I.net, F = meas.leads.aVF.net, sg = v => v >= 0 ? '+' : '−';
    if (!S.axisPred) return `<div><h2 class="sec">Axis finder</h2><div class="legend" style="margin:4px 0">Look at the net QRS in I and aVF, then predict:</div><div class="seg">${['Normal', 'LAD', 'RAD', 'Extreme'].map(q => `<button class="btn" data-axis="${q}">${q}</button>`).join('')}</div></div>`;
    const ax = a * Math.PI / 180, R = 56, cx = 64, cy = 64;
    const spokes = [['I', 0], ['II', 60], ['III', 120], ['aVF', 90], ['aVL', -30], ['aVR', -150]].map(([n, d]) => { const r = d * Math.PI / 180; return `<line x1="${cx}" y1="${cy}" x2="${cx + R * Math.cos(r)}" y2="${cy + R * Math.sin(r)}" stroke="currentColor" stroke-opacity=".35"/><text x="${cx + (R + 2) * Math.cos(r)}" y="${cy + (R + 2) * Math.sin(r) + 3}" font-size="9" fill="currentColor" text-anchor="middle">${n}</text>`; }).join('');
    return `<div><h2 class="sec">Axis finder</h2><div class="axisbox"><svg viewBox="-6 -6 140 140" width="140" height="140" role="img" aria-label="Hexaxial wheel, axis ${a} degrees"><path d="M${cx} ${cy} L${cx + R * Math.cos(-Math.PI / 6)} ${cy + R * Math.sin(-Math.PI / 6)} A${R} ${R} 0 0 1 ${cx} ${cy + R} Z" fill="var(--ok)" fill-opacity=".15"/>${spokes}<line x1="${cx}" y1="${cy}" x2="${cx + R * Math.cos(ax)}" y2="${cy + R * Math.sin(ax)}" stroke="var(--danger)" stroke-width="3"/></svg>
      <div>Lead I net ${sg(I)}, aVF net ${sg(F)} → <b>${a}°</b>, ${quad}.<br><span class="verdict ${S.axisPred === quad ? 'right' : 'wrong'}">${S.axisPred === quad ? '✓ matched' : '✗ you predicted ' + S.axisPred}</span><br><span class="legend">I+ aVF+ → 0 to +90; I+ aVF− → check II (positive = normal to −30). HS p.39–40</span></div></div></div>`;
  }
  function flashHtml(c) {
    if (!c.flashcards) return '';
    const known = c.flashcards.filter((f, i) => S.flip[c.id + i]).length;
    return `<div><h2 class="sec">Hebrew lecture terms · ${known}/${c.flashcards.length} flipped</h2><div class="cards">${c.flashcards.map((f, i) => { const on = S.flip[c.id + i]; return `<button class="card${on ? ' on' : ''}" data-flip="${i}" aria-pressed="${!!on}"><span class="he" lang="he" dir="rtl">${esc(f.he)}</span>${on ? `<span class="en">${esc(f.en)}</span><span class="chips">${srcChips(f.src)}</span>` : '<span class="legend">Say the English, then flip</span>'}</button>`; }).join('')}</div></div>`;
  }
  const miLbl = m => (m < 60 ? Math.round(m) + ' min' : m < 1440 ? (m / 60).toFixed(m < 600 ? 1 : 0) + ' h' : m < 10080 ? (m / 1440).toFixed(1) + ' d' : (m / 10080).toFixed(1) + ' wk');
  // ---------- interventions: exercise/atropine vs vagal, adenosine, MI evolution time axis, K⁺ slider ----------
  const KS = [[1.5, 'hypok', 'severe'], [2.0, 'hypok', 'severe'], [2.5, 'hypok', 'moderate'], [3.0, 'hypok', 'mild'], [4.5, 'normal', null], [6.5, 'hyperk', 'mild'], [7.5, 'hyperk', 'moderate'], [8.5, 'hyperk', 'severe'], [10, 'hyperk', 'sine']];
  function ivHtml(c) {
    if (!clean) return ''; // text-first: the tracing (and its rhythm) is built two frames later; the panel is redrawn then
    const pre = c.preset, out = [], sinus = clean.rhythm.atrial.type === 'sinus' && !clean.rhythm.pace;
    if (sinus || (pre.interventions && pre.interventions.exercise)) out.push(`<div class="seg"><span class="legend">Autonomic:</span>${[['', 'Baseline'], ['exercise', 'Exercise'], ['atropine', 'Atropine'], ['vagal', 'Vagal manoeuvre']].map(([k, l]) => `<button class="btn ${(S.auto || '') === k ? 'on' : ''}" data-auto="${k}">${l}</button>`).join('')}</div>`);
    if (c.category === 'tachy' || /flutter|avnrt|avrt|atrial_tach/.test(c.id)) out.push(`<div class="seg"><button class="btn ${S.adeno ? 'on' : ''}" id="bAdeno" aria-pressed="${S.adeno}">Adenosine IV (AV-node block 3.5–7 s)</button><span class="legend">AV-node–dependent re-entry stops; atrial rhythms keep going and are unmasked. HS p.90</span></div>`);
    if (pre.stageLabel === 'Evolution' && pre.stageOrder) { const i = Math.max(0, pre.stageOrder.indexOf(S.stage)); out.push(`<label class="morph"><span>Time since occlusion</span><input type="range" id="evo" min="0" max="${pre.stageOrder.length - 1}" step="1" value="${i}" aria-label="MI evolution time"><span>${esc(pre.stageTimes ? pre.stageTimes[pre.stageOrder[i]] : pre.stageOrder[i])}</span></label>`);
      if (pre.stageOrder.some(k => E.MI_AT && E.MI_AT[k] != null)) { const v = S.miT == null ? null : Math.round(100 * Math.log(S.miT / 5) / Math.log(60480 / 5)); out.push(`<label class="morph"><span>Continuous time</span><input type="range" id="miT" min="0" max="100" step="1" value="${v == null ? 30 : v}" aria-label="Minutes since occlusion (continuous)"><span data-noi18n>${S.miT == null ? 'off' : miLbl(S.miT)}</span></label>${/ant/.test(S.id) ? `<label class="chk"><input type="checkbox" id="miAn" ${S.miAn ? 'checked' : ''}> LV aneurysm (persistent STE weeks later)</label>` : ''}`); } }
    if (['hyperk', 'hypok'].includes(c.id) || (c.id === 'normal' && S.kSlider != null)) { const cur = S.kSlider != null ? S.kSlider : KS.findIndex(k => k[1] === c.id && k[2] === S.stage); out.push(`<label class="morph"><span>K⁺ ${KS[Math.max(0, cur)][0].toFixed(1)} mEq/L</span><input type="range" id="kSl" min="0" max="${KS.length - 1}" step="1" value="${Math.max(0, cur)}" aria-label="Serum potassium"><span>1.5 → 10</span></label><div class="legend">Normal 3.5–5.5 (AB p.20). Low: T flattens, U grows, ST sags. High: peaked T → P lost, PR↑ → wide QRS → sine wave (AB p.24–26).</div>`); }
    if (S.auto && pre.interventions && pre.interventions.exercise) out.push('<div class="legend">2:1 block: exercise/atropine makes an AV-node block better (1:1) and an infra-Hisian block worse (3:1); vagal does the opposite. HS p.78–80</div>');
    else if (S.auto) out.push('<div class="legend">Exercise/atropine speed the sinus node and AV-node conduction (Mobitz I improves) but worsen infra-nodal block (Mobitz II: more impulses hit refractory His–Purkinje). Vagal: the opposite. BR p.3, HS p.78–80</div>');
    const ivText = Object.entries(c.interventions || {}).filter(([k]) => k !== 'src').map(([k, v]) => `<li><b>${esc(k.replace(/_/g, ' / '))}</b>: ${esc(v)}</li>`).join('');
    return out.length || ivText ? `<div><h2 class="sec">Interventions</h2><div class="ivs">${out.join('')}${ivText ? `<ul class="bul">${ivText}</ul><div class="chips">${srcChips(c.interventions.src)}</div>` : ''}</div></div>` : '';
  }
  // ---------- clickable territory heart (AB p.12–13, HS p.59) ----------
  const TERR = [
    { k: 'septal', en: 'Septal', leads: 'V1, V2', art: 'LAD', id: 'stemi_antsep', d: 'M96 52 L112 52 L114 150 L100 168 L92 150 Z' },
    { k: 'anterior', en: 'Anterior', leads: 'V3, V4 (V1–V4)', art: 'LAD', id: 'stemi_antsep', d: 'M114 52 C140 46 162 58 170 80 L150 110 L116 112 Z' },
    { k: 'lateral', en: 'Lateral', leads: 'I, aVL (high) · V5, V6 (low)', art: 'LCx / diagonals', id: 'stemi_antlat', d: 'M170 80 C182 104 180 132 168 150 L148 140 L150 110 Z' },
    { k: 'inferior', en: 'Inferior', leads: 'II, III, aVF', art: 'RCA (≈80%) or LCx', id: 'stemi_inf_rv', d: 'M100 168 L114 150 L148 140 L168 150 C150 178 124 192 104 190 Z' },
    { k: 'rv', en: 'Right ventricle', leads: 'V4R (V3R–V6R)', art: 'proximal RCA', id: 'stemi_inf_rv', d: 'M92 150 L96 52 C70 56 46 76 42 104 C40 132 60 158 92 150 Z' },
    { k: 'posterior', en: 'Posterior (behind)', leads: 'V7–V9; mirror in V1–V3', art: 'LCx (or RCA)', id: 'stemi_post', d: 'M180 64 C196 90 198 130 184 160', stroke: true }
  ];
  function heartHtml(sel) {
    const t = TERR.find(x => x.k === sel);
    return `<div class="heartbox"><svg viewBox="30 30 180 175" width="200" height="190" role="img" aria-label="Clickable heart territories">${TERR.map(x => { const on = sel === x.k ? 'on' : '';
      // the thin walls (septal 24 px, posterior 15 px) sit in a group with an invisible wide stroke: a finger hits them (U18)
      if (x.stroke) return `<g class="terr-g ${on}" data-terr="${x.k}" tabindex="0"><path d="${x.d}" class="terr-hit"/><path d="${x.d}" class="terr post ${on}"/><title>${x.en}</title></g><text x="186" y="116" font-size="8" class="tl">post.</text>`;
      if (x.k === 'septal') return `<g class="terr-g ${on}" data-terr="${x.k}" tabindex="0"><path d="${x.d}" class="terr-hit"/><path d="${x.d}" class="terr ${on}"/><title>${x.en}</title></g>`;
      return `<path d="${x.d}" class="terr ${on}" data-terr="${x.k}" tabindex="0"><title>${x.en}</title></path>`; }).join('')}
      <text x="54" y="108" font-size="9" class="tl">RV</text><text x="122" y="86" font-size="9" class="tl">ant.</text><text x="98" y="110" font-size="8" class="tl" transform="rotate(-88 103 110)">septum</text><text x="152" y="128" font-size="9" class="tl">lat.</text><text x="120" y="172" font-size="9" class="tl">inf.</text></svg>
      <div>${t ? `<b>${esc(t.en)}</b><br>Leads: ${esc(t.leads)}<br>Artery: ${esc(t.art)}<br><button class="btn" data-cond="${t.id}">Open ${esc(name(t.id))}</button><div class="chips"><span class="chip">AB p.13</span><span class="chip">HS p.59</span></div>` : '<span class="legend">Click a wall to see its leads and artery.</span>'}</div></div>`;
  }
  // ---------- pretest before a category (retrieval before study) ----------
  function makePretest(cat) {
    const ids = ORDER.filter(id => COND[id].category === cat); if (ids.length < 2) return null;
    const pick = a => a[Math.floor(Math.random() * a.length)], qs = [];
    const pool = ids.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    for (const id of pool) { const c = COND[id], clue = (c.deadGiveaways[0] && c.deadGiveaways[0].en) || c.defaultBullets[0].en; const opts = [id, ...ids.filter(x => x !== id).sort(() => Math.random() - 0.5).slice(0, 3)].sort(() => Math.random() - 0.5); qs.push({ id, clue: (c.causalChain.onPaper.en || clue), opts }); }
    return { cat, qs, i: 0, score: 0, ans: null, pick };
  }
  function pretestHtml() {
    const T0 = S.pretest, q = T0.qs[T0.i], done = T0.i >= T0.qs.length;
    if (done) return `<div class="pretest"><h1>Pretest done: ${T0.score}/${T0.qs.length}</h1><p>Guessing first (even wrong) makes the reading stick. Now study the category.</p><button class="btn on" id="ptEnd">Start studying</button></div>`;
    return `<div class="pretest"><h2 class="sec">Pretest ${T0.i + 1}/${T0.qs.length} · before you study this category</h2><p>${esc(q.clue)}</p><div class="seg">${q.opts.map(o => `<button class="btn ${T0.ans ? (o === q.id ? 'right' : o === T0.ans ? 'wrong' : '') : ''}" data-pt="${o}" ${T0.ans ? 'disabled' : ''}>${esc(name(o))}</button>`).join('')}</div>${T0.ans ? `<button class="btn on" id="ptNext">Next</button>` : ''}<button class="linkbtn" id="ptSkip">Skip pretest</button></div>`;
  }
  function renderPanel() {
    if (S.pretest) { $('#panel').innerHTML = pretestHtml(); return; }
    const c = COND[S.id], el = $('#panel'), pre = c.preset, hidden = S.blind && !S.blindGuess;
    const riskIcon = { safe: '✓ Safe', urgent: '! Urgent', lethal: '⚠ Lethal' };
    const stageSel = pre.stages ? `<div><h2 class="sec">${esc(pre.stageLabel || 'Stage')}</h2><div class="seg">${(pre.stageOrder || Object.keys(pre.stages)).map(s => `<button class="btn ${S.stage === s ? 'on' : ''}" data-stage="${s}">${s}${pre.stageTimes ? `<span class="btn-sub">${esc(pre.stageTimes[s])}</span>` : ''}</button>`).join('')}</div>${c.evolutionNote ? `<div class="legend" style="margin-top:6px">${esc(c.evolutionNote.en)} ${srcChips(c.evolutionNote.src)}</div>` : ''}</div>` : '';
    const varSel = pre.variants ? `<div><h2 class="sec">View</h2><div class="seg"><button class="btn ${!S.variant ? 'on' : ''}" data-variant="">${esc(c.id.toUpperCase())} alone</button>${Object.keys(pre.variants).map(v => `<button class="btn ${S.variant === v ? 'on' : ''}" data-variant="${v}">+ ${v} (MI)</button>`).join('')}</div></div>` : '';
    const morph = `<div class="morph"><span>Normal</span><input type="range" id="morph" min="0" max="1" step="0.05" value="${S.morph}" aria-label="Normal to pathology morph"><span${hidden ? '' : ' data-noi18n'}>${hidden ? 'Pathology' : window.ECGUI.bidi(cname(c.id))}</span></div>`;
    const blindTop = S.blind ? `<div class="blindq"><h1>Blind case</h1><div class="legend">Work through the checklist, predicting each step before you reveal it. Then commit to a diagnosis.</div>
      ${S.blindGuess ? `<div class="risk ${S.blindGuess === c.id ? 'safe' : 'lethal'}"><strong>${S.blindGuess === c.id ? '✓ Correct' : '✗ Not quite'}</strong><span>This was ${esc(c.names.en)}.</span></div>` : `<div class="seg">${ORDER.map(id => `<button class="btn" data-guess="${id}">${esc(name(id))}</button>`).join('')}</div>`}</div>` : '';
    if (hidden) { el.innerHTML = blindTop + morph + checklistHtml(c) + ddxNow(c) + axisHtml(); return; }
    el.innerHTML = blindTop + `
      <div class="ph-title"><h1>${esc(c.names.en)}</h1>${c.names.he && c.names.he !== c.names.en ? `<div class="he" lang="he" dir="rtl">${esc(c.names.he)}</div>` : ''}</div>
      <div class="chips"><span class="chip yield">Exam yield: ${esc(c.examYield.level)}</span>${c.names.aka.slice(0, 3).map(a => `<span class="chip">${esc(a)}</span>`).join('')}<button class="chip" id="lectBtn" aria-expanded="${S.lecturer}">❝ Lecturer's words</button></div>
      ${S.lecturer ? `<div class="quote he" lang="he" dir="rtl">${esc(c.lecturerWords.he)} <span class="chips" style="display:inline-flex">${srcChips(c.lecturerWords.src)}</span></div>` : ''}
      ${c.risk ? `<div class="risk ${c.risk.level}"><strong>${riskIcon[c.risk.level]}</strong><span>${T(c.risk)}</span></div>` : ''}
      ${window.ECGHub ? ECGHub.panelHtml(c.id) : (window.ECGStory && ECGStory.has(c.id) ? `<a class="btn" href="#story-${c.id}">▶ Watch it happen</a>` : '')}
      ${stageSel}${varSel}${morph}${ivHtml(c)}
      ${c.category === 'ischemia' ? `<div><h2 class="sec">Territory heart</h2>${heartHtml(S.terr || (TERR.find(t => t.id === c.id) || {}).k)}</div>` : ''}
      <div class="causal">${[['What breaks', c.causalChain.whatBreaks], ['Vector effect', c.causalChain.vectorEffect], ['On paper', c.causalChain.onPaper]].map(([h, x], i) => `${i ? '<span class="arr" aria-hidden="true">→</span>' : ''}<div class="box"><b>${h}</b>${T(x)}</div>`).join('')}</div>
      <ul class="bul">${c.defaultBullets.map(b => `<li>${T(b)}</li>`).join('')}</ul>
      <div><h2 class="sec">6-step checklist</h2></div>${checklistHtml(c)}${ddxNow(c)}
      <div><h2 class="sec">Measured on this tracing</h2></div>${measHtml()}
      ${axisHtml()}
      ${flashHtml(c)}
      <div><h2 class="sec">Dead giveaways</h2><div class="giveaway">${c.deadGiveaways.map(g => `<div><b>${esc(g.name)}</b>. ${esc(g.en)} ${g.external ? '<span class="chip ext">external</span>' : srcChips(g.src)}</div>`).join('')}</div></div>
      <details><summary>Dig deeper</summary><div>
        <p style="margin:0">${T(c.digDeeper)}</p><div class="chips">${srcChips(c.digDeeper.src)}</div>
        <h2 class="sec">Thresholds</h2><table class="meas"><tbody>${c.thresholds.map(t => `<tr><td>${esc(t.name)}</td><td style="white-space:normal;font-family:inherit">${esc(t.value)}</td><td>${t.external ? '<span class="chip ext">external</span>' : srcChips(t.src)}</td></tr>`).join('')}</tbody></table>
        <h2 class="sec">Do</h2><ul class="bul">${c.clinical.do.map(x => `<li>${T(x)} ${srcChips(x.src)}</li>`).join('')}</ul>
        <h2 class="sec">Never do</h2><ul class="bul">${c.clinical.neverDo.map(x => `<li>${T(x)} ${srcChips(x.src)}</li>`).join('')}</ul>
        <h2 class="sec">Look-alikes</h2><ul class="bul">${c.lookAlikes.map(x => `<li><b>${esc(name(x.id))}</b>: ${esc(x.tell)}</li>`).join('')}</ul>
        <h2 class="sec">Mnemonics</h2><ul class="bul">${c.mnemonics.map(x => `<li>${esc(x.text)} ${x.external ? '<span class="chip ext">external</span>' : ''}</li>`).join('')}</ul>
        ${c.vignettes.map(v => `<h2 class="sec">Vignette</h2><div class="he" lang="he" dir="rtl">${esc(v.he)}</div><div>${esc(v.en)}</div><div><b>Answer:</b> ${esc(v.answer)}</div><div class="chips">${srcChips(v.src)}${v.external ? '<span class="chip ext">details invented [external]</span>' : ''}</div>`).join('')}
      </div></details>
      <div><h2 class="sec">Sources</h2><div class="chips">${srcChips(allSources(c))}</div></div>`;
  }
  // ---------- condition browser: categories + bilingual search ----------
  const CATS = [['ref', 'Normal', 'תקין'], ['brady', 'Brady / AV block', 'ברדי'], ['tachy', 'Tachy', 'טכי'], ['conduction', 'Conduction', 'הולכה'], ['ischemia', 'Ischaemia & mimics', 'איסכמיה'], ['electrolytes', 'Electrolytes', 'אלקטרוליטים'], ['chambers', 'Chambers', 'חללים']];
  const norm = x => String(x || '').toLowerCase().replace(/[\u0591-\u05C7]/g, '').replace(/[״"׳'’]/g, '');
  const HAY = {}; ORDER.forEach(id => { const c = COND[id]; HAY[id] = norm([c.names.en, c.names.he, ...(c.names.aka || []), ...(c.flashcards || []).flatMap(f => [f.he, f.en]), c.id].join(' | ')); });
  // search ranking: 0 exact id / name / alias / abbreviation, 1 name prefix (he or en), 2 the whole query or every word inside a name,
  // 3 the same inside an alias, 4 only somewhere in the flashcard text (more hits first). Ties: High yield, shorter name, list order.
  const SYN = { wpw: ['delta wave', 'גל דלתא', 'דלתא'] }; // words a student uses that no condition name carries
  const FLD = {}; ORDER.forEach(id => { const c = COND[id]; FLD[id] = { names: [c.names.en, c.names.he].map(norm).filter(Boolean), aka: [...(c.names.aka || []), ...(SYN[id] || [])].map(norm).filter(Boolean), id: norm(id) }; });
  const YLD = { High: 0, Med: 1, Low: 2 };
  function rankOf(id, q, toks) {
    const f = FLD[id], all = f.names.concat(f.aka), has = (arr, w) => arr.some(x => x.includes(w));
    if (f.id === q || all.includes(q)) return [0, 0];
    const pre = f.names.filter(x => x.startsWith(q)); if (pre.length) return [1, Math.min(...pre.map(x => x.length))];
    const nm = f.names.filter(x => x.includes(q) || toks.every(w => x.includes(w)) || toks.every(w => has(f.names, w)));
    if (nm.length) return [2, Math.min(...nm.map(x => x.length))];
    if (f.aka.some(x => x.includes(q)) || toks.every(w => has(all, w))) return [3, 0];
    const hay = HAY[id], n = toks.reduce((a, w) => a + hay.split(w).length - 1, 0) + (hay.includes(q) ? 5 : 0);
    return [4, -n];
  }
  function searchIds(q) {
    const nq = norm(q).trim(), t = nq.split(/\s+/).filter(Boolean); if (!t.length) return null;
    const syn = id => (SYN[id] || []).some(w => norm(w).includes(nq) && nq.length > 2);
    return ORDER.filter(id => syn(id) || t.every(w => HAY[id].includes(w))).map(id => ({ id, r: syn(id) ? [3, 0] : rankOf(id, nq, t) }))
      .sort((a, b) => a.r[0] - b.r[0] || (a.r[0] === 4 ? a.r[1] - b.r[1] : 0) || YLD[COND[a.id].examYield.level] - YLD[COND[b.id].examYield.level] || a.r[1] - b.r[1] || ORDER.indexOf(a.id) - ORDER.indexOf(b.id)).map(x => x.id);
  }
  function renderTabs() {
    const hide = S.blind && !S.blindGuess, hits = searchIds(S.q);
    $('#cats').innerHTML = CATS.map(([k, en, he]) => `<button class="cat ${!hits && S.cat === k ? 'on' : ''}" data-cat="${k}">${S.lang === 'he' ? he : en} <span class="n">${ORDER.filter(id => COND[id].category === k).length}</span></button>`).join('');
    const ids = hits || ORDER.filter(id => COND[id].category === (S.cat || COND[S.id].category));
    $('#tabs').innerHTML = (hits && !hits.length ? '<span class="legend">No match. Try English, Hebrew or an abbreviation (e.g. "ונקבך", "WPW", "aVR").</span>' : '') +
      ids.map(id => `<button class="tab ${id === S.id ? 'on' : ''}" data-cond="${id}" title="${esc(COND[id].names.en)}">${hide ? '?' : esc(S.lang === 'he' ? COND[id].names.he : (COND[id].names.aka[0] || id))}${COND[id].examYield.level === 'High' ? '<span class="hy" title="High yield">●</span>' : ''}</button>`).join('');
    const set = (id, v) => { const b = $(id); if (b) b.setAttribute('aria-pressed', String(!!v)); };
    set('#bSpot', S.spotlight); set('#bOver', S.overlay); set('#bBlind', S.blind); set('#bCal', S.tool === 'cal'); set('#bRuler', S.tool === 'ruler'); set('#bLock', S.lock); set('#bCols', S.cols);
    $('#seedLbl').textContent = (S.lang === 'he' ? 'דוגמה #' : 'Example #') + S.seed;
  }
  // text first: on a condition switch, paint the tabs + panel now; generate, measure and draw the tracing two frames later
  let rTok = 0, lastId = null;
  function renderAll() {
    const tok = ++rTok, sw = lastId !== null && lastId !== S.id; lastId = S.id;
    const tip = $('.tx-bubble'); if (tip) tip.remove();
    if (!sw) { $('#atlasView').classList.remove('tracing-wait'); gen(); renderTabs(); renderPanel(); drawAll(); explainTap(); return; }
    ecg = clean = normal = meas = measN = null; renderTabs(); renderPanel(); $('#atlasView').classList.add('tracing-wait');
    requestAnimationFrame(() => requestAnimationFrame(() => { if (tok !== rTok) return; try { gen(); renderPanel(); drawAll(); explainTap(); } finally { $('#atlasView').classList.remove('tracing-wait'); } }));
  }
  // F4 tap-to-explain on the main tracing (src/ui/story.js); off while a tool, the columns or an unanswered blind case is active
  function explainTap() { if (window.ECGStory && ECGStory.attachExplain) ECGStory.attachExplain($('#ecg'), () => (S.tool || S.cols || (S.blind && !S.blindGuess) ? null : { cells: P.layout().cells, k: mmPx, meas, sex: S.sex })); }

  // ---------- actions ----------
  function revealNext() { const i = STEPS.findIndex(([k]) => !S.revealed[k]); if (i < 0) return; S.revealed[STEPS[i][0]] = true; S.cur = i; renderPanel(); drawAll(); }
  function newExample() { S.seed = 1 + Math.floor(Math.random() * 99999); if (S.blind) { selectCond(ORDER[Math.floor(Math.random() * ORDER.length)], true); const pre = COND[S.id].preset; if (pre.stages) S.stage = pre.stageOrder[Math.floor(Math.random() * pre.stageOrder.length)]; } else { S.revealed = {}; S.pred = {}; S.cur = -1; S.axisPred = null; } S.cal = null; renderAll(); }
  function toggleBlind() { S.blind = !S.blind; if (S.blind) { S.overlay = false; newExample(); } else { S.blindGuess = null; setHash(); renderAll(); } }
  function step(d) { const i = (ORDER.indexOf(S.id) + d + ORDER.length) % ORDER.length; selectCond(ORDER[i]); renderAll(); }
  function bind() {
    const onAct = e => {
      const t = e.target.closest('button, [data-terr]'); if (!t) return;
      const ds = t.dataset;
      if (S.view !== 'atlas' && !ds.cond && !ds.view && !ds.mode && !['bLang', 'bTheme', 'bTs', 'bAdv', 'bHelp'].includes(t.id) && !ds.lang && !ds.hgo) { const v = API.views[S.view]; if (S.view !== 'quiz' && v && v.click) v.click(t, ds); return; }
      if (ds.cond) { if (S.view !== 'atlas') { location.hash = 'atlas-' + ds.cond; return; } S.q = ''; $('#search').value = ''; selectCond(ds.cond); renderAll(); }
      else if (ds.view) { location.hash = ds.view === 'atlas' ? 'atlas-' + S.id : ds.view; }
      else if (ds.cat) { S.q = ''; $('#search').value = ''; S.cat = ds.cat; const done = store.get('pretest', {}); if (!done[ds.cat] && !S.blind) S.pretest = makePretest(ds.cat); const first = ORDER.find(id => COND[id].category === ds.cat); if (COND[S.id].category !== ds.cat && first) { selectCond(first); S.cat = ds.cat; } renderAll(); }
      else if (ds.pt) { S.pretest.ans = ds.pt; if (ds.pt === S.pretest.qs[S.pretest.i].id) S.pretest.score++; renderPanel(); }
      else if (t.id === 'ptNext') { S.pretest.i++; S.pretest.ans = null; renderPanel(); }
      else if (t.id === 'ptSkip' || t.id === 'ptEnd') { const d = store.get('pretest', {}); d[S.pretest.cat] = t.id === 'ptEnd' ? S.pretest.score + '/' + S.pretest.qs.length : 'skipped'; store.set('pretest', d); S.pretest = null; renderPanel(); }
      else if ('auto' in ds) { S.auto = ds.auto || null; const pre = COND[S.id].preset; if (pre.interventions && pre.interventions.exercise) { const base = (S.stage || '').replace(/_(exercise|vagal)$/, ''); const k = S.auto === 'atropine' ? 'exercise' : S.auto; S.stage = k ? pre.interventions[k][base] || S.stage : base; S.auto = ds.auto || null; } renderAll(); }
      else if (t.id === 'bAdeno') { S.adeno = !S.adeno; renderAll(); }
      else if (ds.terr) { S.terr = ds.terr; renderPanel(); }
      else if (ds.zoom) { S.zoom = ds.zoom; drawZoom(); $('#zoom').scrollIntoView({ block: 'nearest' }); }
      else if (t.id === 'bOpp') { S.opp = !S.opp; drawZoom(); }
      else if (t.id === 'bZoomX') { S.zoom = null; drawZoom(); }
      else if (t.id === 'bCols') { S.cols = !S.cols; S.colT = null; renderTabs(); drawOverlay(); }
      else if (ds.pred) { S.pred[ds.pred] = ds.v; S.revealed[ds.pred] = true; S.cur = STEPS.findIndex(s => s[0] === ds.pred); renderPanel(); drawAll(); }
      else if (ds.step) { S.cur = S.cur === +ds.step ? -1 : +ds.step; renderPanel(); drawAll(); }
      else if (ds.stage) { S.stage = ds.stage; setHash(); renderAll(); }
      else if ('variant' in ds) { S.variant = ds.variant || null; setHash(); renderAll(); }
      else if (ds.guess) { S.blindGuess = ds.guess; renderTabs(); renderPanel(); drawAll(); }
      else if (ds.flip) { const k = S.id + ds.flip; S.flip[k] = !S.flip[k]; renderPanel(); }
      else if (ds.axis) { S.axisPred = ds.axis; renderPanel(); }
      else if (ds.sex) { S.sex = ds.sex; meas = M.measure(clean, { sex: S.sex }); renderPanel(); }
      else if (ds.mode) { location.hash = ds.mode === 'quiz' ? 'quiz' : ds.mode === 'home' ? 'home' : 'atlas-' + S.id; }
      else if (API.onClick && API.onClick(t, ds)) { /* handled by a page view */ }
      else if (t.id === 'lectBtn') { S.lecturer = !S.lecturer; renderPanel(); }
      else if (t.id === 'bNew') newExample();
      else if (t.id === 'bReveal') revealNext();
      else if (ds.lg) { S.lg = ds.lg; S.pz = 1; drawAll(); }
      else if (t.id === 'bZin') setZoom(S.pz * 1.25);
      else if (t.id === 'bZout') setZoom(S.pz / 1.25);
      else if (t.id === 'bZfit') setZoom(1, false);
      else if (t.id === 'bSpot') { S.spotlight = !S.spotlight; renderTabs(); drawAll(); }
      else if (t.id === 'bOver') { S.overlay = !S.overlay; renderTabs(); drawAll(); }
      else if (t.id === 'bBlind') toggleBlind();
      else if (t.id === 'bCal') { S.tool = S.tool === 'cal' ? null : 'cal'; renderTabs(); drawOverlay(); }
      else if (t.id === 'bRuler') { S.tool = S.tool === 'ruler' ? null : 'ruler'; renderTabs(); drawOverlay(); }
      else if (t.id === 'bLock') { S.lock = !S.lock; renderTabs(); drawOverlay(); }
      
      else if (t.id === 'bTheme') { const cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); const nx = cur === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = nx; store.set('theme', nx); drawAll(); if (S.view !== 'atlas') route(); }
    };
    document.addEventListener('click', onAct);
    // keyboard: Enter/Space on a focused heart wall acts like a click (before the global shortcuts see the key)
    document.addEventListener('keydown', e => { const w = e.target.closest && e.target.closest('[data-terr]'); if (!w || e.ctrlKey || e.metaKey || e.altKey || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); e.stopImmediatePropagation(); onAct({ target: w }); });
    document.addEventListener('input', e => {
      if (e.target.id === 'morph') { S.morph = +e.target.value; gen(); drawAll(); }
      if (e.target.id === 'noise') { S.noise = +e.target.value; gen(); drawAll(); }
      if (e.target.id === 'search') { S.q = e.target.value; renderTabs(); }
      if (e.target.id === 'miT') { S.miT = 5 * Math.pow(60480 / 5, +e.target.value / 100); gen(); drawAll(); const sp = e.target.parentNode.lastElementChild; if (sp) sp.textContent = miLbl(S.miT); }
      if (e.target.id === 'miAn') { S.miAn = e.target.checked; if (S.miT == null) S.miT = 40000; gen(); drawAll(); }
      if (e.target.id === 'evo') { S.miT = null; const pre = COND[S.id].preset; S.stage = pre.stageOrder[+e.target.value]; setHash(); gen(); drawAll(); const sp = e.target.parentNode.lastElementChild; if (sp) sp.textContent = pre.stageTimes ? pre.stageTimes[S.stage] : S.stage; }
      if (e.target.id === 'kSl') { const k = KS[+e.target.value], v = +e.target.value; if (S.id !== k[1]) selectCond(k[1]); S.stage = k[2] || COND[k[1]].preset.defaultStage || null; S.kSlider = v; setHash(); gen(); drawAll(); const sp = e.target.parentNode.firstElementChild; if (sp) sp.textContent = `K⁺ ${k[0].toFixed(1)} mEq/L`; }
    });
    document.addEventListener('change', e => { if (['morph', 'evo', 'kSl'].includes(e.target.id)) { renderTabs(); renderPanel(); } });
    $('#diffBox').addEventListener('toggle', renderDiff);
    $('#search').addEventListener('keydown', e => { if (e.key === 'Enter') { const h = searchIds(S.q); if (h && h.length) { selectCond(h[0]); renderAll(); } } });
    document.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return;
      if (S.view !== 'atlas') { const v = API.views[S.view]; if (S.view !== 'quiz' && v && v.key) v.key(e); return; }
      const k = e.key;
      if (k === ' ') { e.preventDefault(); revealNext(); }
      else if (k === 'n' || k === 'N') newExample();
      else if (k === 's' || k === 'S') { S.spotlight = !S.spotlight; renderTabs(); drawAll(); }
      else if (k === 'b' || k === 'B') toggleBlind();
      else if (k === 'c' || k === 'C') { S.tool = S.tool === 'cal' ? null : 'cal'; renderTabs(); drawOverlay(); }
      else if (k === 'l' || k === 'L') { S.lock = !S.lock; renderTabs(); drawOverlay(); }
      else if (k === 'ArrowRight' && e.target.type !== 'range') step(1);
      else if (k === 'ArrowLeft' && e.target.type !== 'range') step(-1);
    });
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(drawAll, 80); });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', drawAll);
    window.addEventListener('hashchange', route);
    bindPointer();
  }
  // ---------- shared API for views.js / quiz.js / lab.js ----------
  const API = window.ECGApp = { S, KS, COND, ORDER, CATS, STEPS, esc, name, cname, store, theme, srcChips, heartHtml, searchIds, views: {}, textFirst: true, onClick: null, onKey: null,
    get mmPx() { return mmPx; }, get dpr() { return dpr; },
    // draw a 12-lead sheet (or a subset) of any generated ECG onto a canvas, sized to fit `maxW` css px
    sheet(cv, src, opt) { opt = opt || {}; const lay = opt.extra ? P.layoutExtra(opt.extra) : P.layout(), d = window.devicePixelRatio || 1, k = Math.max(1.6, Math.min(opt.maxK || 4, ((opt.maxW || cv.parentNode.clientWidth || 800) - 2) / lay.width));
      const H = opt.extra || opt.ladder === false ? lay.gridHeight : lay.height; cv.style.width = lay.width * k + 'px'; cv.style.height = H * k + 'px'; cv.width = Math.round(lay.width * k * d); cv.height = Math.round(H * k * d); const ctx = cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
      const th = theme(); P.drawGrid(ctx, lay.width, lay.gridHeight, k, th); ctx.font = `600 ${Math.max(10, 3 * k) * TSV()}px system-ui, sans-serif`; ctx.textBaseline = 'top';
      for (const cell of lay.cells) { if (cell.x === P.MARGIN) { const gx = (src.speed || 25) / 25, gy = src.gain || 1; ctx.save(); ctx.translate(2 * k, cell.y * k); ctx.scale(gx, gy); ctx.translate(-2 * k, -cell.y * k); P.drawCal(ctx, 2, cell.y, k, th.trace); ctx.restore(); } if (opt.ghost) P.drawTrace(ctx, opt.ghost.leads[cell.lead], opt.ghost.fs, cell, k, { color: th.normal, dash: [5, 4], width: 1.1 }); P.drawTrace(ctx, src.leads[cell.lead], src.fs, cell, k, { color: opt.color || th.trace }); ctx.fillStyle = th.ink; ctx.fillText(cell.rhythm ? 'II rhythm' : cell.lead, (cell.x + 1) * k, (cell.top + 1) * k);
        if (opt.mark && opt.mark.has(cell.lead) && !cell.rhythm) { ctx.strokeStyle = th.danger; ctx.lineWidth = 2; ctx.strokeRect(cell.x * k + 1, cell.top * k + 1, cell.w * k - 2, cell.h * k - 2); } }
      if (!opt.extra && opt.ladder !== false && src.ladder) P.drawLadder(ctx, src.ladder, lay.ladderTop, P.MARGIN, k, th); return { k, lay }; },
    go(id) { location.hash = 'atlas-' + id; }, route: () => route(), drawAll: () => drawAll(),
    setLang(l) { S.lang = l === 'he' ? 'he' : 'en'; store.set('lang', S.lang); if (window.ECGI18n) ECGI18n.set(S.lang); route(); countdown(); if (window.ECGUI && window.ECGUI.navRefresh) window.ECGUI.navRefresh(); } };
  const th = store.get('theme', null); if (th) document.documentElement.dataset.theme = th;
  // the ONE exam date every screen reads (store 'examDate'; the quiz db keeps a mirror). Old 12-Dec default → 13 Dec unless set by hand.
  function examDate() {
    let d = store.get('examDate', null);
    if (!d) { try { const q = JSON.parse(localStorage.getItem('ecg.quiz') || 'null'); d = q && q.examDate; } catch (e) { d = null; } }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '') || (d === '2026-12-12' && !store.get('examDateSet', false))) d = ECGQuizCore.EXAM_DEFAULT;
    return d;
  }
  function setExamDate(d, o) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return;
    store.set('examDate', d);
    if (!(o && o.auto)) { store.set('examDateSet', true); store.set('examDateAt', (o && o.at) || Date.now()); }
    if (window.ECGQuiz && ECGQuiz.setExamDate) ECGQuiz.setExamDate(d);
    countdown();
  }
  const daysToExam = now => ECGQuizCore.daysLeft(examDate(), now == null ? Date.now() : now);
  function countdown() {
    const el = $('#countdown'); if (!el) return; const he = S.lang === 'he';
    el.textContent = ECGQuizCore.countdownText(daysToExam(), he); el.setAttribute('data-noi18n', '');
    el.title = (he ? 'תאריך המבחן (משנים בדף הבית): ' : 'Exam date (change it on Home): ') + examDate();
  }
  API.countdown = countdown; API.examDate = examDate; API.setExamDate = setExamDate; API.daysToExam = daysToExam;
  // the day changes at midnight, also while the page stays open (phone/iPad wake from sleep)
  let lastDay = null; const tick = () => { const k = new Date().toDateString(); if (k !== lastDay) { lastDay = k; countdown(); } };
  setInterval(tick, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  // ---------- extension API for later modules (src/ui/*.js, src/ui/i18n/*.js) ----------
  // direction helpers (U6, U10). arrow: back points toward the start of the line, next toward the end: ← / → in English, → / ← in Hebrew
  const arrow = (k, chev) => { const left = (k === 'back') !== (S.lang === 'he'); return chev ? (left ? '‹' : '›') : (left ? '←' : '→'); };
  const arrowHtml = (k, chev) => `<span class="arr" aria-hidden="true">${arrow(k, chev)}</span>`;
  // mixed Hebrew/English text: in Hebrew mode every Latin run (PR 40-20, atropine, QRS) is isolated in <bdi dir="ltr"> so it keeps its order inside an RTL line.
  // Returns safe HTML. Pair it with dirAttr() on the element ('dir="rtl"' in Hebrew mode, nothing in English).
  // a run starts at a Latin letter or digit and goes on through Latin text, numbers and the punctuation that belongs to them, including the cloze blank "[…]",
  // the minus sign and the degree sign ("Axis: −[…]° to −90°" is one run). A bracket only stays in the run when its partner is inside it, so "(AVNRT)"
  // in Hebrew text keeps its own brackets outside the isolate (the old code swallowed the closing one: "(IWMI))").
  const LATRUN = /[A-Za-z0-9][A-Za-z0-9 .,:;%°+\-–−\/'’()=<>≥≤×±\[\]…·]*/g;
  const cnt = (r, ch) => r.split(ch).length - 1;
  const trimRun = r => {
    const tail = /[^A-Za-z0-9%°)\]…]+$/;
    r = r.replace(tail, '');
    for (;;) {
      if (cnt(r, ')') > cnt(r, '(') && r.endsWith(')')) r = r.slice(0, -1).replace(tail, '');
      else if (cnt(r, ']') > cnt(r, '[') && r.endsWith(']')) r = r.slice(0, -1).replace(tail, '');
      else return r;
    }
  };
  function bidi(text, force) {
    const t = String(text == null ? '' : text); if (S.lang !== 'he' && !force) return esc(t);
    if (!/[֐-׿]/.test(t)) return t ? '<bdi dir="ltr">' + esc(t) + '</bdi>' : ''; // no Hebrew at all: one isolated run
    let out = '', last = 0, m; LATRUN.lastIndex = 0;
    while ((m = LATRUN.exec(t))) {
      const core = trimRun(m[0]);
      out += esc(t.slice(last, m.index)) + '<bdi dir="ltr">' + esc(core) + '</bdi>'; last = m.index + core.length; LATRUN.lastIndex = last;
    }
    // one wrapper: inside a flex button or caption the pieces would otherwise become separate items with gaps ("( IWMI )")
    return "<span class=\"bd\">" + out + esc(t.slice(last)) + "</span>";
  }
  const dirAttr = () => (S.lang === 'he' ? 'dir="rtl"' : '');
  window.ECGUI = Object.assign(window.ECGUI || {}, {
    arrow, arrowHtml, bidi, dirAttr,
    homeCards: [],
    // new hash route #name[-sub] rendered into #pageView, plus a tab in the Atlas sections bar
    registerRoute(name, renderFn, o) { o = o || {}; API.views[name] = { custom: true, render: renderFn, click: o.click || (() => false), key: o.key };
      const nav = $('#views'); if (nav && !nav.querySelector('[data-view="' + name + '"]')) { const b = document.createElement('button'); b.className = 'vtab'; b.hidden = true; b.dataset.view = name; b.textContent = o.label || name; nav.appendChild(b); }
      if (parseHash().view === name) route(); },
    // extra card on the home screen: renderFn() returns HTML; lower order first
    registerHomeCard(id, renderFn, order) { const L = window.ECGUI.homeCards.filter(c => c.id !== id); L.push({ id, render: renderFn, order: order || 0 }); L.sort((a, b) => a.order - b.order); window.ECGUI.homeCards = L; if (S.view === 'home') route(); },
    // merge UI strings: lang 'he' → the Hebrew dictionary (English source string → Hebrew)
    registerI18n(lang, table) { if (lang === 'he' && window.ECG_HE) { Object.assign(window.ECG_HE, table); if (window.ECGI18n && ECGI18n.lang === 'he') ECGI18n.apply(document.body); } }
  });
  if (window.ECGI18n) ECGI18n.set(S.lang);
  bind(); countdown(); setTimeout(route, 0);
})();
