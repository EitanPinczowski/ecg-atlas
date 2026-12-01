/* F1 "Watch it happen" story engine: #story-<id>. Plays a frame script over a lead-II strip that is built from the
   engine's own beat schedule, so the story always matches the tracing.
   Script (data/explain/<id>.json, bundled as window.ECG_EXPLAIN[id]):
     {id, src:[], seed?, frames:[{caption:{en,he}, src?:[], upto:{beat:i, at:'p'|'q'|'end'} | {t:s},
                                  marks:[{beat:i | 'blocked' | 'conducted', what:'pr'|'p'|'qrs'|'rr', color:'danger'|'inspect'|'recip', label?}]}],
      predict:{ask:{en,he}, options:[{en,he,correct?}], why:{en,he}, src:[]}}
   Captions are always on screen; prefers-reduced-motion → static frames; animation pauses while the tab is hidden. */
(function () {
  'use strict';
  const UI = { arrowHtml: (k, c) => (window.ECGUI && window.ECGUI.arrowHtml ? window.ECGUI.arrowHtml(k, c) : ''), arrow: (k, c) => (window.ECGUI && window.ECGUI.arrow ? window.ECGUI.arrow(k, c) : ''), bidi: (s, f) => (window.ECGUI && window.ECGUI.bidi ? window.ECGUI.bidi(s, f) : String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m])), dirAttr: () => (window.ECGUI && window.ECGUI.dirAttr ? window.ECGUI.dirAttr() : '') }; // tolerate pages where app.js did not run
  const ST = window.ECGStory = window.ECGStory || {};
  const SPEED = 25, MARGIN = 9, ROW = 30, DUR = 10;

  // 2-frame stub until L2's data/explain/mobitz1.json lands (facts: BR p.3 — PR lengthens each beat until a P is dropped; shortest after the drop)
  const STUBS = {
    mobitz1: { id: 'mobitz1', src: ['BR p.3'], seed: 7, frames: [
      { caption: { en: 'The AV node tires: every beat the PR gets a little longer.', he: 'הצומת AV מתעייף: בכל פעימה ה-PR מתארך מעט.' }, src: ['BR p.3'],
        upto: { beat: 'blocked', at: 'p' }, marks: [{ beat: 'conducted', what: 'pr', color: 'inspect' }] },
      { caption: { en: 'Then one P is not conducted (no QRS). The node rests, so the next PR is the shortest.', he: 'ואז גל P אחד לא מועבר (אין QRS). הצומת נח, ולכן ה-PR הבא הוא הקצר ביותר.' }, src: ['BR p.3'],
        upto: { beat: 'afterBlocked', at: 'end' }, marks: [{ beat: 'blocked', what: 'p', color: 'danger', label: { en: 'dropped', he: 'נשמט' } }, { beat: 'afterBlocked', what: 'pr', color: 'inspect' }] }
    ], predict: { ask: { en: 'What will the PR of the beat after the drop look like?', he: 'איך ייראה ה-PR בפעימה שאחרי הנשמטת?' },
      options: [{ en: 'The shortest of the cycle', he: 'הקצר ביותר במחזור', correct: true }, { en: 'The longest of the cycle', he: 'הארוך ביותר במחזור' }, { en: 'Exactly the same as before', he: 'בדיוק כמו קודם' }],
      why: { en: 'The node recovered during the pause, so conduction is fastest right after the dropped beat.', he: 'הצומת התאושש בהפסקה, ולכן ההולכה המהירה ביותר היא מיד אחרי הפעימה הנשמטת.' }, src: ['BR p.3'] } }
  };
  ST.STUBS = STUBS;
  // data/explain/<id>.json uses {story:[{cap,src}], predict:{q,options,answer}}; turn it into the frame script above.
  // Its params are descriptive hints only, so the strip is revealed in equal steps, one per caption.
  function normalize(x) {
    if (!x || x.frames || !x.story || !x.story.length) return x && x.frames ? x : null;
    const n = x.story.length, p = x.predict, src = (x.exam && x.exam.src) || [];
    return { id: x.id, src, frames: x.story.map((f, i) => ({ caption: f.cap, src: f.src, upto: { t: DUR * (i + 1) / n }, anim: f.anim, params: f.params || null })),
      predict: p ? { ask: p.q, options: p.options.map((o, i) => Object.assign({}, o, { correct: i === p.answer })), why: p.why, src: p.src || src } : null };
  }
  ST.normalize = normalize;
  ST.script = id => normalize(window.ECG_EXPLAIN && window.ECG_EXPLAIN[id]) || STUBS[id] || null;

  // ---------- pure: resolve a frame against the beat schedule → {t1, marks:[{t0,t1,color,label}]} ----------
  function beatIdx(sel, beats, from) {
    const blocked = beats.findIndex((b, i) => i >= (from || 0) && b.p != null && b.conducted === false);
    if (typeof sel === 'number') return sel;
    if (sel === 'blocked') return blocked;
    if (sel === 'afterBlocked') return blocked < 0 ? -1 : beats.findIndex((b, i) => i > blocked && b.conducted !== false);
    return -1;
  }
  function span(b, what) {
    if (!b) return null;
    if (what === 'pr') return b.p != null && b.q != null && b.conducted !== false ? [b.p, b.q] : null;
    if (what === 'p') return b.p != null ? [b.p, b.p + 0.11] : null;
    if (what === 'qrs') return b.q != null && b.conducted !== false ? [b.q, b.q + 0.1] : null;
    return null;
  }
  function resolve(frame, beats) {
    beats = (beats || []).slice().sort((a, b) => (a.p != null ? a.p : a.q) - (b.p != null ? b.p : b.q));
    const u = frame.upto || {}; let t1 = DUR;
    if (u.t != null) t1 = u.t;
    else if (u.beat != null) {
      let i = beatIdx(u.beat, beats); if (i >= 0) i = Math.max(0, Math.min(beats.length - 1, i + (u.offset || 0)));
      const b = beats[i];
      if (b) t1 = u.at === 'p' ? (b.p != null ? b.p : b.q) - 0.05 : u.at === 'q' ? (b.q != null ? b.q : b.p) : ((b.q != null && b.conducted !== false ? b.q : b.p) + 0.45);
    }
    t1 = Math.max(0.5, Math.min(DUR, t1));
    const marks = [];
    const blk = beatIdx('blocked', beats);
    for (const m of frame.marks || []) {
      let idx;
      if (m.beat === 'conducted') idx = beats.map((b, i) => i).filter(i => beats[i].conducted !== false && (blk < 0 || i < blk));
      else idx = [beatIdx(m.beat, beats)];
      for (const i of idx) { const s = span(beats[i], m.what); if (s && s[0] < t1) marks.push({ t0: s[0], t1: Math.min(s[1], t1), color: m.color || 'inspect', label: m.label || null, beat: i }); }
    }
    // focus highlight (params.focus): ST for the ST-focused frames, P / PR / QRS for the wave-focused ones, on every beat shown so far
    const hl = FOCUS_HL[(frame.params || {}).focus];
    if (hl && !(frame.marks && frame.marks.length)) beats.forEach((b, i) => {
      const s = hl.what === 'st' ? (b.q != null && b.conducted !== false ? [b.q + 0.1, b.q + 0.24] : null) : span(b, hl.what);
      if (s && s[0] < t1) marks.push({ t0: s[0], t1: Math.min(s[1], t1), color: hl.color, label: null, beat: i });
    });
    return { t1, marks };
  }
  const ST_FOCUS = ['mirror', 'ste', 'reciprocal', 'std', 'concave-ste', 'avr-ste', 'coved', 'saddle', 'strain', 'diffuse-std', 'st-t', 'discordant-t', 'j-notch'];
  const FOCUS_HL = { p: { what: 'p', color: 'inspect' }, 'tall-p': { what: 'p', color: 'inspect' }, pr: { what: 'pr', color: 'inspect' }, qrs: { what: 'qrs', color: 'inspect' } };
  ST_FOCUS.forEach(k => { FOCUS_HL[k] = { what: 'st', color: 'danger' }; });
  ST.resolve = resolve;

  // ---------- which leads does a frame draw? params.leads → params.territory → lead II ----------
  const TERR_LEADS = { posterior: ['V1', 'V2', 'V3'], inferior: ['II', 'III', 'aVF'], anteroseptal: ['V1', 'V2', 'V3', 'V4'],
    anterolateral: ['V2', 'V3', 'V4', 'V5', 'V6', 'I', 'aVL'], 'extensive-anterior': ['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'I', 'aVL'], lateral: ['I', 'aVL', 'V5', 'V6'], septal: ['V1', 'V2'], rv: ['V4R'] };
  // returns [{lead, flip}]; only leads that exist in the generated tracing (avail = ecg.leads) are kept
  function rowsFor(frame, avail) {
    const p = (frame && frame.params) || {}, ok = l => typeof l === 'string' && (!avail || avail[l]);
    let list = Array.isArray(p.leads) ? p.leads.filter(ok) : [];
    if (!list.length && p.territory && TERR_LEADS[p.territory]) list = TERR_LEADS[p.territory].filter(ok);
    if (!list.length) list = ['II'];
    return list.map(l => ({ lead: l, flip: p.focus === 'flip' }));
  }
  ST.rowsFor = rowsFor; ST.TERR_LEADS = TERR_LEADS;

  // ---------- F4 tap-to-explain: which wave/segment is at time t in a lead, with this tracing's measured value ----------
  // meas = ECGMeasure.measure(ecg). Normal values: normal.json key (BR p.2, HS p.37); ST thresholds per night/COMMON.md.
  const NORM_SRC = ['BR p.2', 'HS p.37'];
  function explainAt(meas, lead, t, o) {
    o = o || {}; if (!meas || !meas.beats || !meas.beats.length) return null;
    const bs = meas.beats.filter(b => b.on != null).sort((a, b) => a.on - b.on); let i = bs.findIndex(b => t < (b.tEnd || b.off + 0.3)); if (i < 0) i = bs.length - 1;
    const b = bs[i], nx = bs[i + 1], L = (b.lead && b.lead[lead]) || {}, sex = o.sex === 'M' ? 'M' : 'F', r = x => Math.round(x);
    const pOn = b.pOn != null ? b.pOn : null, stEnd = Math.min(b.off + 0.08, b.tEnd || b.off + 0.08);
    const mk = (key, en, he, value, normal, abn, men, mhe, src) => ({ key, beat: i, lead, name: { en, he }, value, normal, abnormal: !!abn, meaning: { en: men, he: mhe }, src: src || NORM_SRC });
    if (pOn != null && t >= pOn && t < pOn + 0.12 && t < b.on) {
      const mm = b.pAmp != null ? +(b.pAmp * 10).toFixed(1) : null;
      return mk('p', 'P wave', 'גל P', mm != null ? mm + ' mm' : '—', '≤ 120 ms, ≤ 2.5 mm, upright in II', mm != null && mm > 2.5, 'Atrial depolarisation.', 'דה-פולריזציה של העליות.');
    }
    if (pOn != null && t >= pOn && t < b.on) {
      const pr = b.pr != null ? r(b.pr) : null, delta = pr != null && pr < 120 && b.qrs > 110;
      return mk('pr', 'PR interval', 'מרווח PR', pr != null ? pr + ' ms' : '—', '120–200 ms', pr != null && (pr < 120 || pr > 200),
        pr > 200 ? 'Long PR: slowed AV-node conduction.' : pr < 120 ? (delta ? 'Short PR with a wide QRS: pre-excitation (delta wave).' : 'Short PR.') : 'Atrium-to-ventricle conduction time (AV node delay).',
        pr > 200 ? 'PR ארוך: הולכה איטית בצומת AV.' : pr < 120 ? (delta ? 'PR קצר עם QRS רחב: עירור מוקדם (גל דלתא).' : 'PR קצר.') : 'זמן ההולכה מהעליות לחדרים (העיכוב בצומת AV).', delta ? NORM_SRC.concat(['TA p.7']) : NORM_SRC);
    }
    if (t >= b.on && t < b.off) {
      const q = r(b.qrs), delta = b.pr != null && b.pr < 120 && q > 110;
      return mk(delta ? 'delta' : 'qrs', delta ? 'QRS with delta wave' : 'QRS complex', delta ? 'QRS עם גל דלתא' : 'קומפלקס QRS', q + ' ms', '< 120 ms (most < 100)', q >= 120,
        delta ? 'Early activation through an accessory pathway slurs the QRS upstroke.' : q >= 120 ? 'Wide QRS: slow ventricular conduction (bundle branch block, ventricular origin, pre-excitation).' : 'Ventricular depolarisation.',
        delta ? 'הפעלה מוקדמת דרך מסלול עוקף מעגלת את עליית ה-QRS.' : q >= 120 ? 'QRS רחב: הולכה חדרית איטית (חסם ענף, מקור חדרי, עירור מוקדם).' : 'דה-פולריזציה של החדרים.', delta ? NORM_SRC.concat(['TA p.7']) : NORM_SRC);
    }
    if (t >= b.off && t < stEnd) {
      const mm = +((L.st || 0) * 10).toFixed(1), lim = /^V[23]$/.test(lead) ? 2 : 1;
      return mk('st', 'ST segment', 'מקטע ST', (mm > 0 ? '+' : '') + mm + ' mm', 'isoelectric; elevation < ' + lim + ' mm in ' + lead + ', depression ≤ 0.5 mm', mm >= lim || mm < -0.5,
        mm >= lim ? 'ST elevation: think injury current (STEMI) or its mimics.' : mm < -0.5 ? 'ST depression: ischaemia, reciprocal change or strain.' : 'Plateau of the action potential; normally flat.',
        mm >= lim ? 'עליית ST: לחשוב על זרם פגיעה (STEMI) או מצבים מחקים.' : mm < -0.5 ? 'ירידת ST: איסכמיה, שינוי משקף או strain.' : 'שלב הפלטו של פוטנציאל הפעולה; בדרך כלל שטוח.', ['AB p.11', 'AB p.12']);
    }
    if (t >= stEnd && t < (b.tEnd || stEnd + 0.25)) {
      const qtc = meas.qtc != null ? r(meas.qtc) : null, lim = sex === 'M' ? 440 : 460, inv = (L.T || 0) < 0;
      return mk('t', 'T wave · QT', 'גל T · QT', 'QT ' + r(b.qt || meas.qt) + ' ms · QTc ' + (qtc != null ? qtc : '—') + ' ms', 'QTc ≤ ' + lim + ' ms (' + sex + ')', qtc != null && qtc > lim,
        (inv ? 'Inverted T in ' + lead + '. ' : '') + 'Ventricular repolarisation; QT spans depolarisation + repolarisation.', (inv ? 'גל T הפוך ב-' + lead + '. ' : '') + 'רה-פולריזציה של החדרים; QT כולל דה-פולריזציה ורה-פולריזציה.');
    }
    const hr = meas.hr != null ? r(meas.hr) : null, rr = nx ? r((nx.t - b.t) * 1000) : null;
    return mk('tp', 'TP segment (baseline) · rate', 'מקטע TP (קו בסיס) · קצב', (hr != null ? hr + ' bpm' : '—') + (rr != null ? ' · RR ' + rr + ' ms' : ''), '60–100 bpm', hr != null && (hr < 60 || hr > 100),
      'Electrical diastole: the reference baseline for ST.', 'דיאסטולה חשמלית: קו הבסיס להשוואת ה-ST.', ['AB p.10', 'HS p.41']);
  }
  ST.explainAt = explainAt;

  // attach the bubble to any tracing canvas. opt: {cells:[{lead,x,top,w,h,t0,rhythm?}], k (px per mm), meas | ecg, sex}
  ST.attachExplain = function (cv, opt) {
    if (!cv || !cv.addEventListener || cv.dataset.tapExplain) return; cv.dataset.tapExplain = '1';
    cv.addEventListener('click', e => {
      const o = typeof opt === 'function' ? opt() : opt; if (!o) return;
      const meas = o.meas || (o.ecg && window.ECGMeasure ? window.ECGMeasure.measure(o.ecg, { sex: o.sex }) : null); if (!meas) return;
      const rc = cv.getBoundingClientRect(), xmm = (e.clientX - rc.left) / o.k, ymm = (e.clientY - rc.top) / o.k;
      const cell = (o.cells || []).find(c => xmm >= c.x && xmm < c.x + c.w && ymm >= c.top && ymm < c.top + c.h); if (!cell) return;
      const x = explainAt(meas, cell.lead, cell.t0 + (xmm - cell.x) / SPEED, o); if (!x) return;
      ST.bubble(cv, x, e.clientX - rc.left, e.clientY - rc.top);
    });
  };
  ST.bubble = function (cv, x, px, py) {
    const host = cv.parentNode; if (!host) return; if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    let b = host.querySelector('.tx-bubble'); if (!b) { b = document.createElement('div'); b.className = 'tx-bubble'; b.setAttribute('role', 'status'); host.appendChild(b); }
    b.innerHTML = '<button class="tx-x" aria-label="Close" data-st="txclose">×</button><b>' + esc(tx(x.name)) + '</b> <span class="tx-lead" data-noi18n>' + esc(x.lead) + '</span><div class="tx-val' + (x.abnormal ? ' abn' : '') + '" data-noi18n>' + esc(x.value) + '</div>' +
      '<div class="tx-norm"><span>Normal:</span> <span data-noi18n>' + esc(x.normal) + '</span></div><div>' + esc(tx(x.meaning)) + '</div><div>' + chips(x.src) + '</div>';
    b.querySelector('.tx-x').onclick = ev => { ev.stopPropagation(); b.remove(); };
    const W = host.clientWidth || 360; b.style.left = Math.max(4, Math.min(W - 264, px - 120) + host.scrollLeft) + 'px'; b.style.top = (py + 12) + 'px';
  };

  // ---------- F7 wrong-answer replay: morph from her choice to the correct condition on the same tracing ----------
  const morphSpec = (chosen, correct, f, seed) => ({ seed: seed || 1, conditions: [{ id: chosen }], blend: { conditions: [{ id: correct }], f: Math.max(0, Math.min(1, f)) } });
  // leads where the two tracings differ most (mean |Δ| in mV over the shared 10 s), strongest first
  function diffLeads(a, b, min) {
    const out = [];
    for (const l of Object.keys(a.leads || {})) { const x = a.leads[l], y = b.leads && b.leads[l]; if (!y) continue; const n = Math.min(x.length, y.length); let s = 0; for (let i = 0; i < n; i++) s += Math.abs(x[i] - y[i]); out.push({ lead: l, d: n ? s / n : 0 }); }
    return out.filter(o => o.d >= (min == null ? 0.03 : min)).sort((p, q) => q.d - p.d);
  }
  function pairTell(conds, chosen, correct) {
    const C = {}; (conds || []).forEach(c => (C[c.id] = c));
    const a = ((C[correct] || {}).lookAlikes || []).find(l => l.id === chosen), b = ((C[chosen] || {}).lookAlikes || []).find(l => l.id === correct);
    return (a && a.tell) || (b && b.tell) || null;
  }
  ST.morphSpec = morphSpec; ST.diffLeads = diffLeads; ST.pairTell = pairTell;

  let rp = null;
  function replayWrong(chosenId, correctId, opt) {
    opt = opt || {}; A = A || window.ECGApp; const D = window.ECG_DATA || {}, C = (A && A.COND) || {};
    if (!A || !window.ECGEngine || !C[chosenId] || !C[correctId] || chosenId === correctId) return null;
    closeReplay();
    const seed = opt.seed || ((Math.random() * 1e9) | 0), E = window.ECGEngine;
    const a = E.generate(morphSpec(chosenId, correctId, 0, seed)), b = E.generate(morphSpec(chosenId, correctId, 1, seed));
    const top = diffLeads(a, b).slice(0, 4).map(o => o.lead), tell = pairTell(D.conditions, chosenId, correctId);
    const nm = id => tx(C[id].names), host = opt.host || document.body, box = document.createElement('div');
    box.className = 'rp-wrap'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    box.innerHTML = '<div class="rp"><header class="rv-head"><b><span>Why it is not</span> <span data-noi18n>' + esc(nm(chosenId)) + '</span></b><button class="btn" data-rp="close" aria-label="Close">×</button></header>' +
      '<p><span>Your answer:</span> <span class="rp-a" data-noi18n>' + esc(nm(chosenId)) + '</span> → <span>Correct:</span> <span class="rp-b" data-noi18n>' + esc(nm(correctId)) + '</span></p>' +
      '<div class="rp-stage"><canvas id="rpCv" aria-label="Morphing ECG"></canvas></div>' +
      '<div class="rp-ctl"><button class="btn primary" data-rp="play">▶ Play</button><input id="rpF" type="range" min="0" max="100" value="0" aria-label="Morph"><span id="rpL" data-noi18n>0%</span></div>' +
      (top.length ? '<p><span>Look at:</span> <b data-noi18n>' + top.join(', ') + '</b> <span>(outlined, where the tracings differ most).</span></p>' : '') +
      (tell ? '<p class="st-why" data-noi18n>' + esc(tell) + '</p>' : '') + // look-alike "tell" from the condition data; sources live on the Atlas page
      '<p class="dk-legend">Morph generated by the ECG engine [external model].</p>' +
      '<button class="btn" data-rp="atlas">Open the Atlas page</button></div>';
    host.appendChild(box);
    rp = { box, seed, chosenId, correctId, f: 0, raf: 0, mark: new Set(top), ghost: a };
    const cv = box.querySelector('#rpCv'), rng = box.querySelector('#rpF'), lab = box.querySelector('#rpL');
    const paint = f => { rp.f = f; const src = f <= 0 ? a : f >= 1 ? b : E.generate(morphSpec(chosenId, correctId, f, seed)); A.sheet(cv, src, { maxW: Math.min((box.querySelector('.rp-stage').clientWidth || 360), 1100), mark: rp.mark, ghost: f > 0 ? a : null, ladder: false }); rng.value = Math.round(f * 100); lab.textContent = Math.round(f * 100) + '%'; };
    const play = () => {
      if (rp.raf) cancelAnimationFrame(rp.raf);
      if (reduced()) { paint(1); return; }
      const t0 = performance.now(), d = 2500;
      const tick = now => { if (!rp) return; if (document.hidden) { rp.raf = 0; return; } const p = Math.min(1, (now - t0) / d); paint(p); rp.raf = p < 1 ? requestAnimationFrame(tick) : 0; };
      rp.raf = requestAnimationFrame(tick);
    };
    rng.addEventListener('input', () => { if (rp.raf) cancelAnimationFrame(rp.raf); rp.raf = 0; paint(rng.value / 100); });
    box.addEventListener('click', e => { const t = e.target.closest('[data-rp]'); if (!t) { if (e.target === box) closeReplay(); return; } e.stopPropagation(); const k = t.dataset.rp;
      if (k === 'close') closeReplay(); else if (k === 'play') { paint(0); play(); } else if (k === 'atlas') { const id = rp.correctId; closeReplay(); A.go(id); } });
    paint(0); if (!opt.noAutoplay) setTimeout(play, 400);
    return rp;
  }
  function closeReplay() { if (!rp) return; if (rp.raf) cancelAnimationFrame(rp.raf); if (rp.box && rp.box.parentNode) rp.box.parentNode.removeChild(rp.box); rp = null; }
  ST.replayWrong = replayWrong; ST.closeReplay = closeReplay;
  if (window.ECGUI) window.ECGUI.replayWrong = replayWrong;

  // ---------- per-frame tracing: each frame shows the state its caption describes ----------
  // frameSpec(condId, frame, baseSeed) → {opts, rule, key}: the engine options for that frame (same seed = same patient in every frame).
  // opts.mi (minutes since occlusion) and opts.onset (PAC, then the tachycardia starts) are story-level extras that makeTracing() understands;
  // everything else is ECGEngine.generate() input. A frame without a matching rule keeps the story's base tracing.
  const ADENO = [2.6, 4.2], ADENO_ATRIAL = [2.5, 5]; // AV-node block window (s): re-entry stops at its start, sinus resumes at its end
  const PRE = id => (window.ECGEngine && window.ECGEngine.PRESETS && window.ECGEngine.PRESETS[id]) || null;
  const isMI = id => { const pr = PRE(id), E = window.ECGEngine; return !!(pr && pr.stageOrder && E && E.MI_AT && pr.stageOrder.some(k => E.MI_AT[k] != null)); };
  const isSinusPre = id => { const pr = PRE(id); return !!(pr && pr.rhythm && pr.rhythm.atrial && pr.rhythm.atrial.type === 'sinus'); };
  // K+ → {id, stage} through the Atlas slider's own table (ECGApp.KS); the nearest level wins, a tie goes down up to 7 and up above it
  function kLevel(k) {
    const KS = window.ECGApp && window.ECGApp.KS; if (!KS || typeof k !== 'number') return null;
    let best = null; for (const e of KS) { const d = Math.abs(e[0] - k); if (!best || d < best.d - 1e-9 || (Math.abs(d - best.d) < 1e-9 && k > 7)) best = { d, e }; }
    return best && { id: best.e[1], stage: best.e[2] || undefined };
  }
  // Declarative table, first match wins. anim: frame.anim; cond: condition ids | 'mi' (any MI-evolution preset) | 'sinus' (sinus-rhythm presets);
  // p: frame.params values that must match (a list = any of). set: overlay {conditions, add, stage, morph, mi, onset, adenosine, autonomic, rate}
  // or fn(params, id) → overlay | null.
  const MI_T = { occlude: 10, hyperacute: 10, acute: 60, hours: 360, days: 4320 }; // minutes: tall T → STE → Q + falling ST → Q + inverted T
  const RULES = [
    // re-entry SVT (HS p.90): sinus → a PAC blocks in the fast pathway → the tachycardia starts → adenosine stops it
    { n: 'svt-sinus', anim: 'reentry', cond: ['avnrt', 'avrt_ortho'], p: { step: 'sinus' }, set: { morph: 0 } },
    { n: 'svt-delta-sinus', anim: 'kent', cond: ['avrt_anti'], p: { rhythm: 'sinus' }, set: { conditions: ['wpw'] } },
    { n: 'svt-concealed-sinus', anim: 'kent', cond: ['avrt_ortho'], p: { rhythm: 'sinus' }, set: { morph: 0 } },
    { n: 'svt-onset', anim: 'reentry', cond: ['avnrt'], p: { step: ['apc-block', 'slow-down'] }, set: { onset: true } },
    { n: 'svt-terminate', anim: 'reentry', cond: ['avnrt', 'avrt_ortho'], p: { step: 'terminate' }, set: { adenosine: ADENO } },
    { n: 'svt-narrow-run', anim: 'reentry', cond: ['svt_aberr'], p: { step: 'run' }, set: { conditions: ['avnrt'] } },
    { n: 'atrial-adenosine', cond: ['atrial_tach'], p: { focus: 'adenosine' }, set: { adenosine: ADENO_ATRIAL } },
    // flutter: conduction ratio; ablation restores sinus
    { n: 'flutter-ratio', anim: 'flutter-loop', cond: ['flutter'], p: { step: 'gate' }, set: p => ({ stage: p.ratio === 2 || p.ratio === '2:1' ? '2:1' : p.ratio === 4 || p.ratio === '4:1' ? '4:1' : 'variable' }) },
    { n: 'flutter-ablate', anim: 'flutter-loop', cond: ['flutter'], p: { step: 'ablate' }, set: { morph: 0 } },
    // potassium: the Atlas K+ slider (hyperk / hypok stories carry k; the "P is lost" frame sits at the moderate stage)
    { n: 'k-level', anim: 'k-ap', cond: ['hyperk', 'hypok'], set: p => { const l = kLevel(p.k); return l ? { conditions: [l] } : null; } },
    { n: 'hyperk-p-loss', cond: ['hyperk'], p: { focus: 'p-loss' }, set: { stage: 'moderate' } },
    // MI evolution (generateMI anchors): occlusion → hyperacute T → STE → Q → T inversion
    { n: 'mi-occlude', cond: 'mi', p: { step: 'occlude' }, set: { mi: MI_T.occlude } },
    { n: 'mi-hyperacute', cond: 'mi', p: { focus: 'hyperacute-t' }, set: { mi: MI_T.hyperacute } },
    { n: 'mi-ste', cond: 'mi', p: { step: ['vector', 'baseline'], layer: 'transmural' }, set: { mi: MI_T.acute } },
    { n: 'mi-ste-focus', cond: 'mi', p: { focus: 'ste' }, set: { mi: MI_T.acute } },
    { n: 'mi-q', cond: 'mi', p: { focus: 'q-wave' }, set: { mi: MI_T.hours } },
    { n: 'mi-twi', cond: 'mi', p: { focus: ['t-inversion', 'q-twi'] }, set: { mi: MI_T.days } },
    { n: 'wellens-occlude', cond: ['wellens'], p: { step: 'occlude' }, set: { conditions: [{ id: 'stemi_antsep', stage: 'acute' }] } },
    { n: 'wellens-A', cond: ['wellens'], p: { focus: 'biphasic-t' }, set: { stage: 'A' } },
    { n: 'old-mi-aneurysm', cond: ['old_mi'], p: { focus: 'aneurysm' }, set: { stage: 'aneurysm' } },
    { n: 'healthy', cond: ['ber'], p: { step: 'healthy' }, set: { morph: 0 } },
    { n: 'rv-av-block', cond: ['stemi_inf_rv'], p: { blocked: true }, set: { add: ['avb1'] } },
    { n: 'new-rbbb', cond: ['stemi_ext_ant'], p: { side: 'right' }, set: { add: ['rbbb'] } },
    // AV block: stage = the preset's own stages; maneuvers use its interventions table exactly as the Atlas buttons do
    { n: 'avb21-exercise', anim: 'avnode-fatigue', cond: ['avb21'], p: { maneuver: 'exercise' }, set: (p, id) => ({ stage: PRE(id).interventions.exercise.type1, autonomic: 'exercise' }) },
    { n: 'avb21-vagal', anim: 'avnode-fatigue', cond: ['avb21'], p: { maneuver: 'vagal' }, set: (p, id) => ({ stage: PRE(id).interventions.vagal.type1, autonomic: 'vagal' }) },
    { n: 'avb21-site', cond: ['avb21'], p: { wide: [true, false] }, set: p => ({ stage: p.wide ? 'type2' : 'type1' }) },
    { n: 'mobitz2-site', cond: ['mobitz2'], p: { wide: [true, false] }, set: p => ({ stage: p.wide ? 'wide' : 'narrow' }) },
    { n: 'avb1-normal-pr', cond: ['avb1'], p: { pr: [160] }, set: { morph: 0 } },
    { n: 'cavb-escape', cond: ['cavb'], p: { escape: ['junctional', 'ventricular'] }, set: p => ({ stage: p.escape }) },
    // bundle build-up: draw the part of the lesion the caption has reached so far
    { n: 'build-rbbb', cond: ['bifasc', 'trifasc'], p: { side: 'right' }, set: { conditions: ['rbbb'] } },
    { n: 'build-rbbb-lahb', cond: ['trifasc'], p: { side: 'lahb' }, set: { conditions: ['rbbb', 'lahb'] } },
    { n: 'af-alone', cond: ['af_bbb'], anim: 'af-wavelets', set: { conditions: ['af'] } },
    { n: 'af-no-pathway', cond: ['af_wpw'], anim: 'af-wavelets', p: { pathway: false }, set: { conditions: ['af'] } },
    // pacing mode, rate
    { n: 'paced-vvi', cond: ['vpaced'], p: { step: 'paced' }, set: { stage: 'vvi' } },
    { n: 'paced-vvi-focus', cond: ['vpaced'], p: { focus: 'wide-lbbb' }, set: { stage: 'vvi' } },
    { n: 'paced-aai', cond: ['vpaced'], p: { focus: 'atrial-pacing' }, set: { stage: 'aai' } },
    { n: 'rate', cond: 'sinus', p: { rate: [75, 46] }, set: p => ({ rate: p.rate }) }
  ];
  function ruleMatch(r, id, frame) {
    const p = frame.params || {};
    if (r.anim && frame.anim !== r.anim) return false;
    if (r.cond === 'mi' ? !isMI(id) : r.cond === 'sinus' ? !isSinusPre(id) : r.cond && r.cond.indexOf(id) < 0) return false;
    for (const k in r.p || {}) { if (p[k] == null) return false; const w = r.p[k]; if (!(Array.isArray(w) ? w.indexOf(p[k]) >= 0 : p[k] === w)) return false; }
    return true;
  }
  // overlay → canonical engine options (stage defaults resolved, MI anchor times folded into the stage, so equal states share one key)
  function buildOpts(id, seed, ov) {
    ov = ov || {}; const E = window.ECGEngine, cc = c => (typeof c === 'string' ? { id: c } : Object.assign({}, c));
    let conds = (ov.conditions || [id]).map(cc);
    if (ov.add) conds = conds.concat(ov.add.map(cc));
    if (ov.stage && conds[0]) conds[0].stage = ov.stage;
    const o = { seed, conditions: conds };
    if (ov.mi != null && E && E.MI_AT) {
      const c0 = conds[0], order = ((PRE(c0.id) || {}).stageOrder || []).filter(k => E.MI_AT[k] != null), m = Math.max(1, ov.mi);
      const hit = order.find(k => E.MI_AT[k] === m) || (m <= E.MI_AT[order[0]] ? order[0] : m >= E.MI_AT[order[order.length - 1]] ? order[order.length - 1] : null);
      if (hit) c0.stage = hit; else o.mi = m;
    }
    conds.forEach(c => { const pr = PRE(c.id); if (!c.stage && pr && pr.defaultStage) c.stage = pr.defaultStage; });
    for (const k of ['morph', 'autonomic', 'adenosine', 'rate', 'onset']) if (ov[k] != null) o[k] = ov[k];
    return o;
  }
  function frameSpec(condId, frame, baseSeed) {
    const seed = baseSeed || 1; let rule = null, ov = null;
    for (const r of RULES) if (ruleMatch(r, condId, frame || {})) { const s = typeof r.set === 'function' ? r.set((frame && frame.params) || {}, condId) : r.set; if (s) { rule = r.n; ov = s; break; } }
    const opts = buildOpts(condId, seed, ov);
    return { opts, rule, key: JSON.stringify(opts) };
  }
  ST.frameSpec = frameSpec; ST.RULES = RULES;

  // PAC → tachycardia: sinus rhythm up to its first early atrial beat, then (after the slow-pathway delay) the re-entry run takes over
  function spliceOnset(A, B) {
    const fs = A.fs, pac = (A.beats || []).find(b => b.ect && b.q != null), tb = (B.beats || []).filter(b => b.q != null).sort((x, y) => x.q - y.q); if (!pac || !tb.length) return B;
    const target = pac.q + 0.5; let j = -1; for (let i = 0; i < tb.length; i++) if (tb[i].q <= target) j = i; if (j < 0) return B;
    const dt = target - tb[j].q, sh = Math.round(dt * fs), cut = Math.round((target - 0.14) * fs), xf = 12, leads = {};
    for (const l of Object.keys(A.leads)) {
      const a = A.leads[l], b = B.leads[l], z = new Float32Array(a.length);
      for (let i = 0; i < z.length; i++) { const s = b[Math.max(0, Math.min(b.length - 1, i - sh))], w = Math.max(0, Math.min(1, (i - cut) / xf)); z[i] = a[i] * (1 - w) + s * w; }
      leads[l] = z;
    }
    const beats = (A.beats || []).filter(b => b.q != null && b.q <= pac.q + 0.01).concat(tb.slice(j).map(b => Object.assign({}, b, { p: b.p != null ? b.p + dt : null, q: b.q + dt })));
    return Object.assign({}, A, { leads, beats, onset: pac.q });
  }
  function makeTracing(o) {
    const E = window.ECGEngine;
    if (o.onset) { const rest = Object.assign({}, o); delete rest.onset; return spliceOnset(E.generate({ seed: o.seed, conditions: [{ id: 'pac' }] }), E.generate(rest)); }
    if (o.mi != null) { const r = Object.assign({}, o, { id: o.conditions[0].id, miTime: o.mi, variant: o.conditions[0].variant }); delete r.conditions; delete r.mi; return E.generateMI(r); }
    return E.generate(o);
  }
  // cached per story: tr[key] = {ecg, meas}; load() fills the base tracing, every frame without a state of its own shares it
  function tracingOf(S, i) {
    const f = S.frames[Math.max(0, Math.min(S.frames.length - 1, i))], k = f.key; let t = S.tr[k];
    if (!t) { let ecg = null; try { ecg = makeTracing(f.spec.opts); } catch (e) { ecg = null; } t = S.tr[k] = { ecg: ecg || S.ecg }; }
    if (f.mk !== k) { Object.assign(f, resolve(f, (t.ecg && t.ecg.beats) || [])); f.mk = k; } // marks follow this frame's own beats
    return t;
  }
  ST.tracing = (S, i) => tracingOf(S, i).ecg;
  ST.frameMeas = (S, i) => { const t = tracingOf(S, i); return t.meas || (t.meas = window.ECGMeasure && t.ecg ? window.ECGMeasure.measure(t.ecg) : null); };
  // mapping report: per frame the rule that fired (own = a state is mapped), whether it differs from the base tracing / repeats the previous frame
  ST.mapping = id => {
    const S = load(id); if (!S) return null;
    return S.frames.map((f, i) => ({ i, anim: f.anim || null, params: f.params || {}, rule: f.spec.rule, key: f.key, own: !!f.spec.rule, differs: f.key !== S.baseKey, prev: i > 0 && S.frames[i - 1].key === f.key, caption: (f.caption && (f.caption.en || f.caption.he)) || '' }));
  };

  // ---------- player ----------
  let A, el, cur = null, raf = 0;
  const lang = () => (A && A.S.lang) || 'en';
  const tx = o => (o ? (lang() === 'he' ? o.he || o.en : o.en || o.he) || '' : '');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const chips = s => (s && s.length ? s.map(x => '<span class="chip" data-noi18n>' + esc(x) + '</span>').join(' ') : '<span class="chip ext">external</span>');

  function draw(prog) {
    const cv = el && el.querySelector('#stCv'); if (!cv || !cur || !cur.ecg || !window.ECGPaper) return;
    const P = window.ECGPaper, th = A.theme(), wmm = MARGIN + DUR * SPEED + 2, at = Math.min(cur.i, cur.frames.length - 1), f = cur.frames[at], ecg = tracingOf(cur, at).ecg, rows = rowsFor(f, ecg.leads),
      rowH = rows.length <= 1 ? ROW : rows.length <= 3 ? 26 : rows.length <= 4 ? 20 : 16, H = rowH * rows.length, k = Math.max(1.4, Math.min(4, ((el.clientWidth || 380) - 4) / wmm)), d = window.devicePixelRatio || 1;
    cur.k = k; cv.style.width = wmm * k + 'px'; cv.style.height = H * k + 'px'; cv.width = Math.round(wmm * k * d); cv.height = Math.round(H * k * d);
    cur.rows = rows.map((r, i) => Object.assign({ x: MARGIN, top: i * rowH, w: DUR * SPEED, h: rowH, t0: 0 }, r)); cv.setAttribute('aria-label', rowsLabel(rows));
    const ctx = cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0); P.drawGrid(ctx, wmm, H, k, th);
    const prev = at > 0 ? cur.frames[at - 1].t1 : 0, t1 = prev + (f.t1 - prev) * (prog == null ? 1 : prog);
    const X = t => (MARGIN + t * SPEED) * k;
    rows.forEach((r, i) => {
      const top = i * rowH, base = top + rowH * 0.55;
      ctx.save(); ctx.beginPath(); ctx.rect(0, top * k, wmm * k, rowH * k); ctx.clip();
      for (const m of f.marks) if (m.t0 < t1) {
        ctx.fillStyle = th[m.color] || th.inspect || 'rgba(47,125,225,.25)'; ctx.globalAlpha = 0.28; ctx.fillRect(X(m.t0), (top + 2) * k, X(Math.min(m.t1, t1)) - X(m.t0), (rowH - 4) * k); ctx.globalAlpha = 1;
        if (m.label && i === 0) { ctx.fillStyle = th[m.color] || th.ink; ctx.font = '600 ' + Math.max(11, 3 * k) + 'px system-ui, sans-serif'; ctx.fillText(tx(m.label), X(m.t0), (top + 5) * k); }
      }
      let sig = ecg.leads[r.lead];
      if (r.flip) { const key = f.key + '|' + r.lead; cur.flipped = cur.flipped || {}; sig = cur.flipped[key] || (cur.flipped[key] = Float32Array.from(sig, v => -v)); }
      P.drawTrace(ctx, sig, ecg.fs, { x: MARGIN, y: base, t0: 0, t1: Math.max(0.01, t1) }, k, { color: th.trace });
      ctx.restore();
      ctx.fillStyle = th.ink || '#222'; ctx.font = '700 ' + Math.max(11, 3 * k) + 'px system-ui, sans-serif'; ctx.textBaseline = 'top';
      ctx.fillText(r.lead + (r.flip ? ' ⇅ flipped · הפוך' : ''), 1 * k, (top + 1) * k); ctx.textBaseline = 'alphabetic';
    });
  }
  const rowsLabel = rows => (rows.length === 1 && rows[0].lead === 'II' && !rows[0].flip ? 'Lead II rhythm strip' : (rows.length > 1 ? 'Leads ' : 'Lead ') + rows.map(r => r.lead).join(', ') + (rows.some(r => r.flip) ? ' (flipped upside down)' : ''));
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function animate() {
    stop(); if (reduced() || document.hidden) { draw(1); return; }
    const t0 = performance.now(), dur = 1400;
    const tick = now => { const p = Math.min(1, (now - t0) / dur); draw(p); raf = p < 1 && !document.hidden ? requestAnimationFrame(tick) : 0; if (document.hidden) cur.paused = true; };
    raf = requestAnimationFrame(tick);
  }
  function view() {
    if (!el || !cur) return;
    const n = cur.frames.length, inQ = cur.i >= n, f = cur.frames[Math.min(cur.i, n - 1)];
    const dots = cur.frames.map((x, i) => '<i class="st-dot' + (i === cur.i ? ' on' : '') + '"></i>').join('') + (cur.s.predict ? '<i class="st-dot q' + (inQ ? ' on' : '') + '">?</i>' : '');
    let body;
    if (inQ) {
      const p = cur.s.predict, done = cur.pick != null;
      body = '<div class="st-q"><p class="st-cap" aria-live="polite"><b>Predict the next frame:</b> ' + esc(tx(p.ask)) + '</p>' + p.options.map((o, i) => '<button class="btn st-opt' + (done ? (o.correct ? ' ok' : i === cur.pick ? ' bad' : '') : '') + '" data-st="pick" data-i="' + i + '"' + (done ? ' disabled' : '') + '>' + esc(tx(o)) + '</button>').join('') +
        (done ? (p.why ? '<p class="st-why">' + esc(tx(p.why)) + '</p>' : '') + '<div>' + chips(p.src) + '</div>' : '') + '</div>';
    } else body = '<p class="st-cap" aria-live="polite">' + esc(tx(f.caption)) + '</p><div>' + chips(f.src || cur.s.src) + '</div>';
    // the last frame (or the question after it) is the end of the story: remember it (hub step 2) and point onward (hub step 3: its cards)
    let onward = '';
    if (cur.i >= n - 1) {
      try { const sd = A.store.get('storyDone', {}) || {}; if (!sd[cur.id]) { sd[cur.id] = Date.now(); A.store.set('storyDone', sd); } } catch (e) { /* storage */ }
      onward = window.ECGHub ? '<div class="st-onward" id="stOnward"><p class="st-cap">' + (A.S.lang === 'he' ? 'סיימת את הסיפור. הצעד הבא:' : 'Story finished. Next:') + '</p>' + window.ECGHub.afterHtml(cur.id, 'story') + '</div>' : '';
    }
    el.innerHTML = '<section class="rv st-story"><h1 class="srh">' + (lang() === 'he' ? 'סיפור: ' : 'Story: ') + esc(tx(((A.COND || {})[cur.id] || {}).names)) + '</h1><header class="rv-head"><button class="btn" data-st="back">' + UI.arrowHtml('back') + ' Atlas</button><div class="st-dots">' + dots + '</div><span data-noi18n>' + Math.min(cur.i + 1, n) + '/' + n + '</span></header>' +
      '<div class="st-stage" id="stStage"><canvas id="stCv" aria-label="' + rowsLabel(rowsFor(f, cur.ecg && tracingOf(cur, Math.min(cur.i, n - 1)).ecg.leads)) + '"></canvas></div>' + body +
      '<footer class="rv-foot st-ctl"><button class="btn" data-st="prev"' + (cur.i ? '' : ' disabled') + '>' + UI.arrowHtml('back') + ' Previous</button><button class="btn" data-st="replay">↻ Replay</button><button class="btn primary" data-st="next"' + (inQ ? ' disabled' : '') + '>Next ' + UI.arrowHtml('next') + '</button></footer>' + onward + '</section>';
    if (inQ) draw(1); else animate();
    bindTouch(el.querySelector('#stStage'));
    ST.attachExplain(el.querySelector('#stCv'), () => cur && cur.ecg && { cells: cur.rows || [{ lead: 'II', x: MARGIN, top: 0, w: DUR * SPEED, h: ROW, t0: 0 }], k: cur.k || 2,
      meas: ST.frameMeas(cur, cur.i), sex: A.S.sex });
  }
  function go(d) { if (!cur) return; const max = cur.frames.length - (cur.s.predict ? 0 : 1); const i = Math.max(0, Math.min(max, cur.i + d)); if (i !== cur.i) { cur.i = i; view(); } }
  function bindTouch(node) {
    if (!node || !node.addEventListener) return; let x0 = null;
    node.addEventListener('pointerdown', e => { x0 = e.clientX; });
    node.addEventListener('pointerup', e => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; const rtl = document.documentElement.dir === 'rtl';
      if (Math.abs(dx) >= 40) go((dx < 0) !== rtl ? 1 : -1); }); // a plain tap on the strip = tap-to-explain (F4), not "next"
  }
  function load(id) {
    const s = ST.script(id); if (!s) return null;
    let ecg = null, beats = [];
    try { ecg = window.ECGEngine.generate({ seed: s.seed || 1, conditions: [{ id }] }); beats = ecg.beats || []; } catch (e) { ecg = null; }
    const seed = s.seed || 1, base = frameSpec(id, {}, seed).key; // frames without a state of their own share this base tracing
    const frames = s.frames.map(f => { const sp = frameSpec(id, f, seed); return Object.assign({}, f, resolve(f, beats), { spec: sp, key: sp.key, mk: sp.key === base ? sp.key : null }); });
    const tr = {}; if (ecg) tr[base] = { ecg };
    return { id, s, ecg, frames, i: 0, pick: null, tr, baseKey: base };
  }
  ST.load = load;
  function render(target, sub) {
    el = target || el; if (!el) return;
    if (!cur || cur.id !== sub && sub) cur = load(sub);
    if (!cur) { el.innerHTML = '<section class="rv"><p>No story for this condition yet.</p></section>'; return; }
    view();
  }
  function click(t, ds) {
    if (!ds.st || !cur) return false;
    if (ds.st === 'next') go(1); else if (ds.st === 'prev') go(-1); else if (ds.st === 'replay') { cur.i = 0; cur.pick = null; view(); }
    else if (ds.st === 'pick') { cur.pick = +ds.i; view(); } else if (ds.st === 'back') { stop(); A.go(cur.id); }
    return true;
  }
  function key(e) { if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(document.documentElement.dir === 'rtl' && e.key !== ' ' ? -1 : 1); } else if (e.key === 'ArrowLeft') go(document.documentElement.dir === 'rtl' ? 1 : -1); }
  ST.render = render; ST.click = click; ST.key = key; ST.has = id => !!ST.script(id);

  ST.init = function () {
    A = window.ECGApp; const U = window.ECGUI; if (!A || !U || !U.registerRoute) return false;
    U.registerRoute('story', render, { click, key, label: 'Story', advanced: true });
    U.replayWrong = replayWrong;
    document.addEventListener('keydown', e => { if (rp && e.key === 'Escape') closeReplay(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (cur && A.S.view === 'story' && cur.i < cur.frames.length) draw(1); });
    return true;
  };
  if (window.ECGApp && window.ECGUI && window.ECGUI.registerRoute) ST.init();
})();
