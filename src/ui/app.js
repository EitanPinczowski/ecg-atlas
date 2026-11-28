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
  const store = { get(k, d) { try { const v = localStorage.getItem('ecg.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('ecg.' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } } };

  const S = { id: ORDER[0], seed: 1, stage: null, variant: null, morph: 1, noise: 0, spotlight: true, overlay: false, blind: false,
    tool: null, lock: false, cal: null, ruler: null, lang: store.get('lang', 'en'), sex: 'M', revealed: {}, pred: {}, cur: -1,
    axisPred: null, blindGuess: null, lecturer: false, flip: {} };
  let ecg, clean, normal, meas, mmPx = 4, dpr = 1;
  const T = t => (S.lang === 'he' && t && t.he) ? `<span class="he" lang="he" dir="rtl">${esc(t.he)}</span>` : esc(t && (t.en || t.text || t));
  const name = id => (COND[id] && COND[id].names.en) || (D.index[id] && D.index[id].en) || id;

  // ---------- routing: #atlas-<id>[-<variant|stage>] | #quiz ----------
  function parseHash() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h === 'quiz') return { mode: 'quiz' };
    const m = h.match(/^atlas[-/]([a-z0-9_]+)(?:[-?](?:view=)?([a-z0-9_]+))?/i);
    return m && COND[m[1]] ? { mode: 'atlas', id: m[1], sub: m[2] } : { mode: 'atlas' };
  }
  function setHash() { const sub = S.variant || (S.stage && S.stage !== (COND[S.id].preset.defaultStage) ? S.stage : ''); const h = '#atlas-' + S.id + (sub ? '-' + sub : ''); if (location.hash !== h) history.replaceState(null, '', h); }
  function route() {
    const r = parseHash();
    $('#atlasView').hidden = r.mode !== 'atlas'; $('#quizView').hidden = r.mode !== 'quiz';
    document.querySelectorAll('nav.modes .btn').forEach(b => b.classList.toggle('on', b.dataset.mode === r.mode));
    if (r.mode !== 'atlas') return;
    if (r.id && r.id !== S.id) selectCond(r.id, true);
    if (r.sub) { const pre = COND[S.id].preset; if (pre.stages && pre.stages[r.sub]) S.stage = r.sub; else if (pre.variants && pre.variants[r.sub]) S.variant = r.sub; }
    renderAll();
  }

  function selectCond(id, noHash) {
    S.id = id; S.stage = COND[id].preset.defaultStage || null; S.variant = null; S.morph = 1; S.revealed = {}; S.pred = {}; S.cur = -1; S.axisPred = null; S.blindGuess = null; S.lecturer = false;
    if (!noHash) setHash();
  }

  // ---------- generation ----------
  function gen() {
    const c = { id: S.id, stage: S.stage || undefined, variant: S.variant || undefined };
    const o = { seed: S.seed, conditions: [c], morph: S.morph };
    clean = E.generate(o);
    ecg = S.noise ? E.generate(Object.assign({ noise: S.noise }, o)) : clean;
    normal = E.generate({ seed: S.seed, conditions: [c], morph: S.morph, normalMorph: true, beats: clean.beats, segs: clean.ladder.segs });
    meas = M.measure(clean, { sex: S.sex });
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
    ctx.font = `600 ${Math.max(10, 3 * mmPx)}px system-ui, sans-serif`; ctx.textBaseline = 'top';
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
        ctx.fillStyle = col; ctx.font = `600 ${Math.max(9, 2.6 * mmPx)}px system-ui, sans-serif`; ctx.fillText(tag, (cell.x + 1) * mmPx, (cell.top + cell.h - 4) * mmPx);
        ctx.font = `600 ${Math.max(10, 3 * mmPx)}px system-ui, sans-serif`;
      }
    }
    if (withLadder) P.drawLadder(ctx, src.ladder, lay.ladderTop, P.MARGIN, mmPx, th);
  }
  function drawAll() {
    const wrap = $('#paperwrap'), lay = P.layout();
    dpr = window.devicePixelRatio || 1;
    mmPx = Math.max(2.4, Math.min(5, (wrap.clientWidth - 2) / lay.width));
    const th = theme(), rl = roles();
    drawSheet($('#ecg'), lay, ecg, th, rl, true);
    drawSheet($('#extra'), P.layoutExtra(E.EXTRA), ecg, th, rl, false);
    drawOverlay();
  }
  function drawOverlay() {
    const lay = P.layout(), cv = $('#ov'), ctx = sizeCanvas(cv, lay.width, lay.height), th = theme();
    cv.classList.toggle('active', !!S.tool);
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
        ctx.strokeStyle = th.inspect; ctx.fillStyle = th.inspect; ctx.lineWidth = 1.5; ctx.font = `600 ${Math.max(10, 2.8 * mmPx)}px system-ui`; ctx.textBaseline = 'bottom';
        const y = S.rulerY || 20;
        [0, 300, 150, 100, 75, 60, 50, 43, 37].forEach((bpm, k) => { const x = S.ruler + k * 5 * mmPx; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6); ctx.stroke(); if (k) ctx.fillText(String(bpm), x - 6, y - 7); });
        ctx.beginPath(); ctx.moveTo(S.ruler, y); ctx.lineTo(S.ruler + 40 * mmPx, y); ctx.stroke();
        txt = 'Rate ruler: 300 / big boxes. Read the tick where the next R lands.';
      } else txt = 'Rate ruler: click on an R wave that sits on a thick line.';
    }
    $('#readout').textContent = txt;
  }

  // ---------- calipers / ruler pointer events ----------
  function bindPointer() {
    const cv = $('#ov'); let drag = null;
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: P.snap(e.clientX - r.left, dpr), y: e.clientY - r.top }; };
    cv.addEventListener('pointerdown', e => {
      const p = pos(e); cv.setPointerCapture(e.pointerId);
      if (S.tool === 'ruler') { S.ruler = p.x; S.rulerY = p.y; drawOverlay(); return; }
      if (S.tool !== 'cal') return;
      if (S.lock && S.cal) drag = { mode: 'slide', dx: p.x - S.cal.x1 }; else { S.cal = { x1: p.x, x2: p.x, y: p.y }; drag = { mode: 'new' }; }
      drawOverlay();
    });
    cv.addEventListener('pointermove', e => {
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
    const m = meas, f = (v, d = 0) => v == null || !isFinite(v) ? '–' : v.toFixed(d), ste = m.flags.ste;
    const rows = [
      ['Heart rate', `${f(m.hr)} bpm`, m.rrCV > 0.08 ? '<span class="flag">irregular R–R</span>' : 'regular'],
      ['PR', m.pWaves.present ? `${f(m.pr)} ms` : '–', m.pWaves.present ? (m.pr > 200 ? '<span class="flag">&gt;200</span>' : m.pr < 120 ? '<span class="flag">&lt;120</span>' : '120–200') : (m.pWaves.fraction ? 'variable / not every beat' : 'no P waves')],
      ['QRS', `${f(m.qrs)} ms`, m.flags.wideQrs ? '<span class="flag">≥120 wide</span>' : '&lt;120'],
      ['QT / QTc Bazett', `${f(m.qt)} / ${f(m.qtc)} ms`, m.flags.qtcLong ? `<span class="flag">long (&gt;${S.sex === 'F' ? 460 : 440} ${S.sex})</span>` : `≤${S.sex === 'F' ? 460 : 440} (${S.sex})`],
      ['QTc Fridericia', `${f(m.qtcF)} ms`, '<span class="chip ext">external</span>'],
      ['Frontal axis', `${m.axis}°`, m.axis >= -30 && m.axis <= 90 ? 'normal (−30 to +90)' : m.axis < -30 && m.axis >= -90 ? '<span class="flag">LAD</span>' : m.axis > 90 && m.axis <= 180 ? '<span class="flag">RAD</span>' : '<span class="flag">extreme</span>'],
      ['Sokolow–Lyon', `${f(m.sokolow, 1)} mm`, m.flags.lvhSokolow ? '<span class="flag">&gt;35 LVH</span>' : '≤35'],
      ['Cornell', `${f(m.cornell, 1)} mm`, (m.flags.lvhCornell ? '<span class="flag">LVH</span> ' : '') + `lecture &gt;${S.sex === 'F' ? 20 : 24} (${S.sex}); literature &gt;28 M <span class="chip ext">external</span>`],
      ['ST criteria', ste.met ? `<span class="flag">STE ${esc(ste.pairs.join(', '))}</span>` : 'not met', `STE ≥1 mm in 2 contiguous; V2–V3 ≥2 mm. STD: ${esc(ste.depressed.join(', ') || 'none')}`]
    ];
    return `<table class="meas"><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>
      <div class="seg"><span class="legend">Sex for thresholds:</span><button class="btn ${S.sex === 'M' ? 'on' : ''}" data-sex="M">Male</button><button class="btn ${S.sex === 'F' ? 'on' : ''}" data-sex="F">Female</button></div>`;
  }
  function axisHtml() {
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
  function renderPanel() {
    const c = COND[S.id], el = $('#panel'), pre = c.preset, hidden = S.blind && !S.blindGuess;
    const riskIcon = { safe: '✓ Safe', urgent: '! Urgent', lethal: '⚠ Lethal' };
    const stageSel = pre.stages ? `<div><h2 class="sec">${esc(pre.stageLabel || 'Stage')}</h2><div class="seg">${(pre.stageOrder || Object.keys(pre.stages)).map(s => `<button class="btn ${S.stage === s ? 'on' : ''}" data-stage="${s}">${s}${pre.stageTimes ? `<span class="btn-sub">${esc(pre.stageTimes[s])}</span>` : ''}</button>`).join('')}</div>${c.evolutionNote ? `<div class="legend" style="margin-top:6px">${esc(c.evolutionNote.en)} ${srcChips(c.evolutionNote.src)}</div>` : ''}</div>` : '';
    const varSel = pre.variants ? `<div><h2 class="sec">View</h2><div class="seg"><button class="btn ${!S.variant ? 'on' : ''}" data-variant="">${esc(c.id.toUpperCase())} alone</button>${Object.keys(pre.variants).map(v => `<button class="btn ${S.variant === v ? 'on' : ''}" data-variant="${v}">+ ${v} (MI)</button>`).join('')}</div></div>` : '';
    const morph = `<div class="morph"><span>Normal</span><input type="range" id="morph" min="0" max="1" step="0.05" value="${S.morph}" aria-label="Normal to pathology morph"><span>${hidden ? 'Pathology' : esc(c.id)}</span></div>`;
    const blindTop = S.blind ? `<div class="blindq"><h1>Blind case</h1><div class="legend">Work through the checklist, predicting each step before you reveal it. Then commit to a diagnosis.</div>
      ${S.blindGuess ? `<div class="risk ${S.blindGuess === c.id ? 'safe' : 'lethal'}"><strong>${S.blindGuess === c.id ? '✓ Correct' : '✗ Not quite'}</strong><span>This was ${esc(c.names.en)}.</span></div>` : `<div class="seg">${ORDER.map(id => `<button class="btn" data-guess="${id}">${esc(name(id))}</button>`).join('')}</div>`}</div>` : '';
    if (hidden) { el.innerHTML = blindTop + morph + checklistHtml(c) + ddxNow(c) + axisHtml(); return; }
    el.innerHTML = blindTop + `
      <div><h1>${esc(c.names.en)}</h1><div class="he" lang="he" dir="rtl">${esc(c.names.he)}</div></div>
      <div class="chips"><span class="chip yield">Exam yield: ${esc(c.examYield.level)}</span>${c.names.aka.slice(0, 3).map(a => `<span class="chip">${esc(a)}</span>`).join('')}<button class="chip" id="lectBtn" aria-expanded="${S.lecturer}">❝ Lecturer's words</button></div>
      ${S.lecturer ? `<div class="quote he" lang="he" dir="rtl">${esc(c.lecturerWords.he)} <span class="chips" style="display:inline-flex">${srcChips(c.lecturerWords.src)}</span></div>` : ''}
      ${c.risk ? `<div class="risk ${c.risk.level}"><strong>${riskIcon[c.risk.level]}</strong><span>${T(c.risk)}</span></div>` : ''}
      ${stageSel}${varSel}${morph}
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
  function renderTabs() {
    $('#tabs').innerHTML = ORDER.map(id => `<button class="tab ${id === S.id ? 'on' : ''}" data-cond="${id}">${S.blind && !S.blindGuess ? '?' : esc(COND[id].names.aka[0] || id)}</button>`).join('');
    const set = (id, v) => { const b = $(id); if (b) b.setAttribute('aria-pressed', String(!!v)); };
    set('#bSpot', S.spotlight); set('#bOver', S.overlay); set('#bBlind', S.blind); set('#bCal', S.tool === 'cal'); set('#bRuler', S.tool === 'ruler'); set('#bLock', S.lock);
    $('#bLang').textContent = S.lang === 'he' ? 'EN' : 'עב';
    $('#seedLbl').textContent = 'Example #' + S.seed;
  }
  function renderAll() { gen(); renderTabs(); renderPanel(); drawAll(); }

  // ---------- actions ----------
  function revealNext() { const i = STEPS.findIndex(([k]) => !S.revealed[k]); if (i < 0) return; S.revealed[STEPS[i][0]] = true; S.cur = i; renderPanel(); drawAll(); }
  function newExample() { S.seed = 1 + Math.floor(Math.random() * 99999); if (S.blind) { selectCond(ORDER[Math.floor(Math.random() * ORDER.length)], true); const pre = COND[S.id].preset; if (pre.stages) S.stage = pre.stageOrder[Math.floor(Math.random() * pre.stageOrder.length)]; } else { S.revealed = {}; S.pred = {}; S.cur = -1; S.axisPred = null; } S.cal = null; renderAll(); }
  function toggleBlind() { S.blind = !S.blind; if (S.blind) { S.overlay = false; newExample(); } else { S.blindGuess = null; setHash(); renderAll(); } }
  function step(d) { const i = (ORDER.indexOf(S.id) + d + ORDER.length) % ORDER.length; selectCond(ORDER[i]); renderAll(); }
  function bind() {
    document.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      const ds = t.dataset;
      if (ds.cond) { selectCond(ds.cond); renderAll(); }
      else if (ds.pred) { S.pred[ds.pred] = ds.v; S.revealed[ds.pred] = true; S.cur = STEPS.findIndex(s => s[0] === ds.pred); renderPanel(); drawAll(); }
      else if (ds.step) { S.cur = S.cur === +ds.step ? -1 : +ds.step; renderPanel(); drawAll(); }
      else if (ds.stage) { S.stage = ds.stage; setHash(); renderAll(); }
      else if ('variant' in ds) { S.variant = ds.variant || null; setHash(); renderAll(); }
      else if (ds.guess) { S.blindGuess = ds.guess; renderTabs(); renderPanel(); drawAll(); }
      else if (ds.flip) { const k = S.id + ds.flip; S.flip[k] = !S.flip[k]; renderPanel(); }
      else if (ds.axis) { S.axisPred = ds.axis; renderPanel(); }
      else if (ds.sex) { S.sex = ds.sex; meas = M.measure(clean, { sex: S.sex }); renderPanel(); }
      else if (ds.mode) { location.hash = ds.mode === 'quiz' ? 'quiz' : 'atlas-' + S.id; }
      else if (t.id === 'lectBtn') { S.lecturer = !S.lecturer; renderPanel(); }
      else if (t.id === 'bNew') newExample();
      else if (t.id === 'bSpot') { S.spotlight = !S.spotlight; renderTabs(); drawAll(); }
      else if (t.id === 'bOver') { S.overlay = !S.overlay; renderTabs(); drawAll(); }
      else if (t.id === 'bBlind') toggleBlind();
      else if (t.id === 'bCal') { S.tool = S.tool === 'cal' ? null : 'cal'; renderTabs(); drawOverlay(); }
      else if (t.id === 'bRuler') { S.tool = S.tool === 'ruler' ? null : 'ruler'; renderTabs(); drawOverlay(); }
      else if (t.id === 'bLock') { S.lock = !S.lock; renderTabs(); drawOverlay(); }
      else if (t.id === 'bLang') { S.lang = S.lang === 'he' ? 'en' : 'he'; store.set('lang', S.lang); renderTabs(); renderPanel(); }
      else if (t.id === 'bTheme') { const cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); const nx = cur === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = nx; store.set('theme', nx); drawAll(); }
    });
    document.addEventListener('input', e => {
      if (e.target.id === 'morph') { S.morph = +e.target.value; gen(); drawAll(); }
      if (e.target.id === 'noise') { S.noise = +e.target.value; gen(); drawAll(); }
    });
    document.addEventListener('change', e => { if (e.target.id === 'morph') renderPanel(); });
    document.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return;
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
  const th = store.get('theme', null); if (th) document.documentElement.dataset.theme = th;
  bind(); route();
})();
