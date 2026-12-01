/* Atlas pages beyond the condition view: Look-alike traps, Decision trees, Break-the-Heart sandbox, Reference + cheat sheet,
   Hebrew term deck. Registered on ECGApp.views; rendered into #pageView by the router in app.js. */
(function () {
  'use strict';
  const UI = { arrowHtml: (k, c) => (window.ECGUI && window.ECGUI.arrowHtml ? window.ECGUI.arrowHtml(k, c) : ''), arrow: (k, c) => (window.ECGUI && window.ECGUI.arrow ? window.ECGUI.arrow(k, c) : ''), bidi: (s, f) => (window.ECGUI && window.ECGUI.bidi ? window.ECGUI.bidi(s, f) : String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m])), dirAttr: () => (window.ECGUI && window.ECGUI.dirAttr ? window.ECGUI.dirAttr() : '') }; // tolerate pages where app.js did not run
  const A = window.ECGApp, E = ECGEngine, M = ECGMeasure, { COND, ORDER, esc, store, srcChips } = A, name = id => (A.cname || A.name)(id); // condition names: Hebrew first in the Hebrew UI
  const $ = (s, el) => (el || document).querySelector(s);
  const rnd = () => 1 + Math.floor(Math.random() * 99999);
  const T = t => (A.S.lang === 'he' && t && t.he) ? `<span class="he" lang="he" dir="rtl">${esc(t.he)}</span>` : esc(t && (t.en || t));
  const gen = (conds, seed, o) => E.generate(Object.assign({ seed, conditions: conds }, o || {}));
  let page = null; // current page state
  A.onClick = (t, ds) => (page && page.click ? page.click(t, ds) : false);
  A.onKey = e => { if (page && page.key) page.key(e); };

  // ======================= Look-alike traps =======================
  const PAIRS = (() => {
    const seen = new Map();
    for (const id of ORDER) for (const l of COND[id].lookAlikes || []) {
      if (!COND[l.id] || l.id === id) continue;
      const k = [id, l.id].sort().join('|');
      if (!seen.has(k)) seen.set(k, { a: id, b: l.id, tells: {} });
      seen.get(k).tells[id] = l.tell;
    }
    const hy = id => COND[id].examYield.level === 'High' ? 2 : COND[id].examYield.level === 'Med' ? 1 : 0;
    return [...seen.values()].sort((x, y) => hy(y.a) + hy(y.b) - hy(x.a) - hy(x.b));
  })();
  const traps = { st: { i: 0, mix: 0, seed: 7, test: null, filter: '' } };
  traps.render = function (el, sub) {
    page = traps; const st = traps.st;
    if (sub) { const i = PAIRS.findIndex(p => p.a + '_vs_' + p.b === sub || p.b + '_vs_' + p.a === sub); if (i >= 0) st.i = i; }
    const p = PAIRS[st.i], f = st.filter.toLowerCase();
    const list = PAIRS.map((q, i) => ({ q, i })).filter(({ q }) => !f || (name(q.a) + ' ' + name(q.b)).toLowerCase().includes(f));
    el.innerHTML = `<div class="pagegrid"><aside class="plist"><h1>Look-alike traps</h1><p class="legend">${PAIRS.length} pairs from the Atlas look-alike links, High-yield first.</p>
      <input type="search" id="trapQ" placeholder="Filter pairs" value="${esc(st.filter)}" aria-label="Filter pairs">
      <div class="plistbody">${list.map(({ q, i }) => `<button class="pitem ${i === st.i ? 'on' : ''}" data-pair="${i}">${esc(name(q.a))} <span class="vs">vs</span> ${esc(name(q.b))}</button>`).join('')}</div></aside>
      <section class="pmain"><div class="seg"><button class="btn" id="trapNew">New example</button><button class="btn ${st.test ? 'on' : ''}" id="trapTest">${st.test ? 'Testing…' : 'Spot the trap (test me)'}</button></div>
      ${st.test ? trapTestHtml(p) : `<div class="twocol">${[p.a, p.b].map((id, k) => `<div><h2 class="sec">${k ? 'B' : 'A'} · ${esc(name(id))}</h2><div class="paperwrap"><canvas id="trapCv${k}"></canvas></div><div class="tell"><b>${p.tells[id] ? 'Tell (from this page)' : 'Tell'}:</b> ${esc(p.tells[id] || p.tells[k ? p.a : p.b] || '')}</div><button class="linkbtn" data-cond="${id}">Open in Atlas ${UI.arrowHtml('next')}</button></div>`).join('')}</div>
      <label class="morph"><span>A</span><input type="range" id="trapMix" min="0" max="1" step="0.05" value="${st.mix}" aria-label="Look-alike morph A to B"><span>B</span></label>
      <div class="paperwrap"><canvas id="trapMixCv"></canvas></div><p class="legend">Look-alike morph: the bottom tracing is regenerated with every rhythm and shape parameter moved from A toward B (same synthetic patient; the rhythm type switches halfway). Watch which feature appears first: that feature is the tell.</p>`}</section></div>`;
    if (!st.test) traps.draw();
  };
  traps.draw = function () {
    const st = traps.st, p = PAIRS[st.i], eA = gen([p.a], st.seed), eB = gen([p.b], st.seed);
    const w = Math.max(320, ($('.twocol > div') || document.body).clientWidth);
    A.sheet($('#trapCv0'), eA, { maxW: w, ladder: false }); A.sheet($('#trapCv1'), eB, { maxW: w, ladder: false });
    const mix = gen([p.a], st.seed, { blend: { conditions: [p.b], f: st.mix } });
    A.sheet($('#trapMixCv'), mix, { maxW: Math.min(980, $('.pmain').clientWidth), ladder: false });
  };
  function trapTestHtml(p) {
    const t = traps.st.test;
    return `<p>Which one is this? (${t.n} answered, ${t.ok} right)</p><div class="paperwrap"><canvas id="trapTestCv"></canvas></div><div class="seg">${[p.a, p.b].map(id => `<button class="btn ${t.ans ? (id === t.id ? 'right' : id === t.ans ? 'wrong' : '') : ''}" data-tans="${id}" ${t.ans ? 'disabled' : ''}>${esc(name(id))}</button>`).join('')}</div>${t.ans ? `<div class="tell"><b>${t.ans === t.id ? '✓ Right.' : '✗ Trap.'}</b> ${esc(p.tells[t.id] || '')}</div><button class="btn on" id="trapNext">Next</button>` : ''}`;
  }
  traps.click = function (t, ds) {
    const st = traps.st, el = $('#pageView');
    if (ds.pair) { st.i = +ds.pair; st.mix = 0; st.test = null; history.replaceState(null, '', '#traps-' + PAIRS[st.i].a + '_vs_' + PAIRS[st.i].b); traps.render(el); return true; }
    if (t.id === 'trapNew') { st.seed = rnd(); traps.render(el); return true; }
    if (t.id === 'trapTest') { st.test = st.test ? null : { n: 0, ok: 0 }; if (st.test) nextTest(); traps.render(el); if (st.test) drawTest(); return true; }
    if (ds.tans) { const tt = st.test; tt.ans = ds.tans; tt.n++; if (ds.tans === tt.id) tt.ok++; traps.render(el); drawTest(); return true; }
    if (t.id === 'trapNext') { nextTest(); traps.render(el); drawTest(); return true; }
    return false;
  };
  function nextTest() { const st = traps.st, p = PAIRS[st.i]; st.test.id = Math.random() < 0.5 ? p.a : p.b; st.test.seed = rnd(); st.test.ans = null; }
  function drawTest() { const t = traps.st.test; if (t && $('#trapTestCv')) A.sheet($('#trapTestCv'), gen([t.id], t.seed), { ladder: false }); }
  document.addEventListener('input', e => {
    if (e.target.id === 'trapMix') { traps.st.mix = +e.target.value; traps.draw(); }
    if (e.target.id === 'trapQ') { traps.st.filter = e.target.value; const pos = e.target.selectionStart; traps.render($('#pageView')); const q = $('#trapQ'); q.focus(); q.setSelectionRange(pos, pos); }
  });

  // ======================= Decision trees =======================
  // node: { q, src, opts: [[label, childKey | '=id' | '=id1,id2']] }
  const TREES = {
    brady: { title: 'Slow heart (< 60) / dropped beats', root: 'b0', src: 'BR p.3–5, HS p.46', n: {
      b0: { q: 'Is there a P wave before every QRS and a QRS after every P?', opts: [['Yes, 1:1', 'b1'], ['No: some P waves are not followed by a QRS', 'b2'], ['P waves and QRS complexes march independently', '=cavb'], ['Fast irregular rhythm, then a long pause, then slow sinus', '=sss']] },
      b1: { q: 'PR interval?', opts: [['> 200 ms, constant', '=avb1'], ['120–200 ms, rate < 60', '=sinus_brady']] },
      b2: { q: 'What does the PR do before the dropped beat?', opts: [['Gets longer, longer… drop; shortest after the pause', '=mobitz1'], ['Constant, then a sudden drop (often wide QRS)', '=mobitz2'], ['Every second P is blocked: can\'t judge PR progression', 'b3']] },
      b3: { q: '2:1 block: which clues?', opts: [['Long PR of conducted beats, narrow QRS, improves with exercise/atropine', '=avb21'], ['Normal PR, wide QRS, worse with atropine, better with vagal', '=avb21']] } } },
    narrow: { title: 'Narrow-complex tachycardia', root: 'n0', src: 'HS p.84–85, 90; TA p.2–3', n: {
      n0: { q: 'Is the R–R regular?', opts: [['Regular', 'n1'], ['Irregularly irregular', 'n4']] },
      n1: { q: 'Atrial activity vs QRS?', opts: [['1:1 with a normal P before each QRS', '=sinus_tach'], ['1:1 but P hidden / pseudo-S in II, pseudo-r′ in V1', '=avnrt'], ['1:1 with a retrograde P after the QRS (RP < PR)', '=avrt_ortho'], ['More atrial waves than QRS', 'n2']] },
      n2: { q: 'What do the atrial waves look like?', opts: [['Sawtooth F waves ~300/min (2:1 → 150)', '=flutter'], ['Abnormal discrete P waves (negative in II), isoelectric baseline', '=atrial_tach']] },
      n4: { q: 'Are there distinct P waves?', opts: [['No P, fibrillatory baseline', '=af'], ['≥ 3 different P shapes (COPD)', '=mat'], ['Sawtooth with variable conduction', '=flutter']] } } },
    wide: { title: 'Wide-complex tachycardia', root: 'w0', src: 'TA p.3, HS p.87–91', n: {
      w0: { q: 'Regular or irregular?', opts: [['Regular', 'w1'], ['Irregular', 'w2']] },
      w1: { q: 'Default: VT until proven otherwise. Any proof of SVT?', opts: [['No / unstable / structural heart disease', '=vt_mono'], ['Identical BBB morphology on the sinus ECG', '=svt_aberr'], ['Old sinus ECG shows a delta wave', '=avrt_anti']] },
      w2: { q: 'What does the QRS do beat to beat?', opts: [['Very fast (> 200), bizarre, width varies', '=af_wpw'], ['Fixed BBB shape, rate < 170', '=af_bbb'], ['Amplitude twists around the baseline, long QT before', '=tdp'], ['No identifiable QRS: chaos', '=vf']] } } },
    ste: { title: 'ST elevation: STEMI or mimic?', root: 's0', src: 'AB p.15–20, HS p.60–64, 208', n: {
      s0: { q: 'Is the STE confined to a territory with reciprocal depression?', opts: [['Yes', 's1'], ['No: diffuse or without reciprocity', 's2'], ['Only ST depression (no STE)', 's3']] },
      s1: { q: 'Which leads are elevated?', opts: [['V1–V4 (R loss)', '=stemi_antsep'], ['V2–V6, I, aVL (V1 spared)', '=stemi_antlat'], ['V1–V6 + I, aVL', '=stemi_ext_ant'], ['II, III, aVF (+ V4R)', '=stemi_inf_rv'], ['aVR with diffuse STD', '=lmca']] },
      s2: { q: 'Best fit?', opts: [['Diffuse concave STE + PR depression, aVR opposite', '=pericarditis'], ['Young man, concave STE, J notch, big T, stable', '=ber'], ['Coved STE V1–V2 into inverted T', '=brugada'], ['Wide QRS with discordant STE V1–V3', '=lbbb'], ['Old Q waves + STE persisting weeks', '=old_mi'], ['Tall broad T, minutes after pain onset', '=hyperacute']] },
      s3: { q: 'Where is the depression?', opts: [['V1–V3 horizontal, tall R, upright T', '=stemi_post'], ['Diffuse with STE in aVR', '=lmca'], ['Territorial horizontal/downsloping', '=nstemi'], ['Diffuse sagging with big U waves', '=hypok'], ['Lateral, with huge voltage', '=lvh']] } } },
    wideqrs: { title: 'Wide QRS at a normal rate', root: 'q0', src: 'AB p.2–9, HS p.66–70', n: {
      q0: { q: 'First look for spikes, delta waves and K⁺.', opts: [['Pacing spike before each QRS', '=vpaced'], ['Short PR + delta wave', '=wpw'], ['Peaked T, flat/absent P (renal failure)', '=hyperk'], ['None of these', 'q1']] },
      q1: { q: 'V1 and V6 morphology?', opts: [['rSR′ in V1, wide S in I/V6', 'q2'], ['Deep S / QS in V1, broad notched R in V6, no septal q', '=lbbb'], ['Neither pattern', '=ivcd']] },
      q2: { q: 'Axis and PR?', opts: [['Axis normal', '=rbbb'], ['LAD (≤ −45°)', '=bifasc'], ['LAD + PR > 200', '=trifasc']] } } },
    axis: { title: 'Axis in 10 seconds', root: 'a0', src: 'HS p.39–40', n: {
      a0: { q: 'Net QRS in lead I and aVF?', opts: [['I + / aVF +', '=normal'], ['I + / aVF −', 'a1'], ['I − / aVF +', 'a2'], ['I − / aVF −', 'a3']] },
      a1: { q: 'Lead II?', opts: [['II positive → 0 to −30°: still normal', '=normal'], ['II negative → LAD (< −30°)', 'a4']] },
      a4: { q: 'Causes of LAD (HS p.40)', opts: [['LAHB (≤ −45°, qR I/aVL, rS inferior)', '=lahb'], ['Old inferior MI (Q in II, III, aVF)', '=old_mi'], ['LVH', '=lvh'], ['LBBB', '=lbbb']] },
      a2: { q: 'Causes of RAD (HS p.40)', opts: [['LPHB (exclude RVH first)', '=lphb'], ['RV load: RVH', '=rvh'], ['Lateral MI', '=stemi_antlat']] },
      a3: { q: 'Extreme axis: first check the leads, then think', opts: [['Ventricular origin', '=vt_mono'], ['Limb-lead reversal / dextrocardia (not modelled)', '=normal']] } } }
  };
  const trees = { st: { t: 'brady', path: [] } };
  trees.render = function (el, sub) {
    page = trees; const st = trees.st; if (sub && TREES[sub] && sub !== st.t) { st.t = sub; st.path = []; }
    const tr = TREES[st.t], cur = st.path.length ? st.path[st.path.length - 1] : { key: tr.root };
    const leaf = cur.key && cur.key[0] === '=' ? cur.key.slice(1) : null, node = leaf ? null : tr.n[cur.key];
    el.innerHTML = `<div class="pagegrid"><aside class="plist"><h1>Decision trees</h1>${Object.entries(TREES).map(([k, v]) => `<button class="pitem ${k === st.t ? 'on' : ''}" data-tree="${k}">${esc(v.title)}</button>`).join('')}<p class="legend">Each tree follows the lecture algorithms; leaves open the Atlas page. Sources: ${esc(tr.src)}.</p></aside>
      <section class="pmain"><h2 class="sec">${esc(tr.title)}</h2><ol class="crumbs">${st.path.map((p, i) => `<li><button class="linkbtn" data-back="${i}">${esc(p.label)}</button></li>`).join('')}</ol>
      ${node ? `<div class="tnode"><p class="tq">${esc(node.q)}</p><div class="topts">${node.opts.map(([l, k], i) => `<button class="btn topt" data-opt="${i}">${esc(l)}</button>`).join('')}</div></div>` : `<div class="tnode"><p class="tq">→ <b>${esc(name(leaf))}</b></p><p>${T(COND[leaf].defaultBullets[0])}</p><div class="paperwrap"><canvas id="treeCv"></canvas></div><div class="seg"><button class="btn on" data-cond="${leaf}">Open in Atlas</button><button class="btn" id="treeRestart">Start over</button></div></div>`}</section></div>`;
    if (leaf) A.sheet($('#treeCv'), gen([leaf], rnd()), { ladder: false });
  };
  trees.click = function (t, ds) {
    const st = trees.st, el = $('#pageView');
    if (ds.tree) { st.t = ds.tree; st.path = []; history.replaceState(null, '', '#trees-' + ds.tree); trees.render(el); return true; }
    if (ds.opt) { const tr = TREES[st.t], cur = st.path.length ? st.path[st.path.length - 1].key : tr.root, o = tr.n[cur].opts[+ds.opt]; st.path.push({ label: o[0], key: o[1] }); trees.render(el); return true; }
    if (ds.back) { st.path = st.path.slice(0, +ds.back); trees.render(el); return true; }
    if (t.id === 'treeRestart') { st.path = []; trees.render(el); return true; }
    return false;
  };

  // ======================= Break the Heart sandbox =======================
  const KNOBS = [
    ['atria', 'Atria / SA node', [['', 'Sinus'], ['af', 'Atrial fibrillation'], ['flutter', 'Flutter'], ['atrial_tach', 'Atrial tachycardia'], ['mat', 'MAT'], ['sinus_brady', 'Sinus brady'], ['sinus_tach', 'Sinus tach']]],
    ['av', 'AV node / His', [['', 'Normal'], ['avb1', '1st degree'], ['mobitz1', 'Mobitz I'], ['mobitz2', 'Mobitz II'], ['avb21', '2:1'], ['cavb', 'Complete block']]],
    ['ap', 'Accessory pathway', [['', 'None'], ['wpw', 'WPW (delta)']]],
    ['bundle', 'Bundle branches', [['', 'Normal'], ['rbbb', 'RBBB'], ['lbbb', 'LBBB'], ['lahb', 'LAHB'], ['lphb', 'LPHB'], ['bifasc', 'RBBB + LAHB'], ['ivcd', 'Nonspecific IVCD']]],
    ['cor', 'Coronaries', [['', 'Healthy'], ['nstemi', 'Subendocardial ischaemia'], ['stemi_antsep', 'LAD occlusion (antsep)'], ['stemi_ext_ant', 'Proximal LAD'], ['stemi_antlat', 'Diagonal / lateral'], ['stemi_inf_rv', 'RCA (inferior + RV)'], ['stemi_post', 'LCx (posterior)'], ['lmca', 'Left main / global'], ['old_mi', 'Old MI (scar)'], ['wellens', 'Wellens']]],
    ['k', 'Potassium', [['', 'Normal'], ['hypok:severe', 'K 2.0'], ['hypok:mild', 'K 3.0'], ['hyperk:mild', 'K 6.5'], ['hyperk:moderate', 'K 7.5'], ['hyperk:severe', 'K 8.5'], ['hyperk:sine', 'K > 10']]],
    ['ch', 'Chambers', [['', 'Normal'], ['lvh', 'LVH'], ['rvh', 'RVH'], ['rae', 'RA enlargement'], ['lae', 'LA enlargement'], ['apical_hcm', 'Apical HCM']]],
    ['auto', 'Autonomic', [['', 'Baseline'], ['exercise', 'Exercise / atropine'], ['vagal', 'Vagal']]]
  ];
  const sandbox = { st: { v: {}, seed: 11, adeno: false } };
  sandbox.conds = () => Object.entries(sandbox.st.v).filter(([k, v]) => v && k !== 'auto').map(([, v]) => { const [id, stage] = v.split(':'); return stage ? { id, stage } : id; });
  sandbox.render = function (el) {
    page = sandbox; const st = sandbox.st;
    el.innerHTML = `<div class="pagegrid"><aside class="plist"><h1>Break the Heart</h1><p class="legend">Damage one structure at a time and predict the ECG before you look. Combinations stack (e.g. AF + LBBB, RCA + LCx, RBBB + LAHB + 1st degree).</p>
      ${KNOBS.map(([k, l, opts]) => `<label class="knob"><span>${esc(l)}</span><select data-knob="${k}">${opts.map(([v, t]) => `<option value="${v}" ${(st.v[k] || '') === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`).join('')}
      <div class="seg"><button class="btn ${st.adeno ? 'on' : ''}" id="sbAdeno">Adenosine</button><button class="btn" id="sbNew">New patient</button><button class="btn" id="sbReset">Heal the heart</button></div></aside>
      <section class="pmain"><div class="paperwrap"><canvas id="sbCv"></canvas></div><div id="sbRead"></div></section></div>`;
    sandbox.draw();
  };
  sandbox.draw = function () {
    const st = sandbox.st, cs = sandbox.conds(); let e, m, err = '';
    try { e = gen(cs, st.seed, { autonomic: st.v.auto || undefined, adenosine: st.adeno ? [3.5, 7] : undefined }); m = M.measure(e); } catch (x) { err = x.message; e = gen([], st.seed); m = M.measure(e); }
    A.sheet($('#sbCv'), e, { maxW: $('.pmain').clientWidth });
    const f = (v, d = 0) => v == null || !isFinite(v) ? '–' : (+v).toFixed(d), ste = m.flags.ste;
    const ids = cs.map(c => c.id || c);
    $('#sbRead').innerHTML = `<h2 class="sec">Machine reading (from the measured signal)</h2><table class="meas"><tbody>
      <tr><td>Rate / rhythm</td><td>${f(m.hr)} bpm</td><td>${m.rrCV == null ? '—' : m.rrCV > 0.08 ? 'irregular' : 'regular'}; ${m.pWaves.present ? 'P before QRS' : m.pWaves.fraction ? 'P not 1:1' : 'no P waves'}${m.atrial ? ` · atrial ${f(m.atrial.rate)}/min` : ''}</td></tr>
      <tr><td>PR / QRS</td><td>${m.pWaves.present ? f(m.pr) : '–'} / ${f(m.qrs)} ms</td><td>${m.qrs >= 120 ? 'wide QRS' : 'narrow'}${m.pr > 200 && m.pWaves.present ? ', long PR' : ''}${m.pr < 120 && m.pWaves.present ? ', short PR' : ''}</td></tr>
      <tr><td>QTc</td><td>${f(m.qtc)} ms</td><td>${m.qrs >= 120 ? `JTc ${f(m.jtc)} (wide QRS)` : ''}</td></tr>
      <tr><td>Axis</td><td>${m.axis == null ? "—" : m.axis + "°"}</td><td>${m.axis == null ? "—" : m.axis < -30 ? 'LAD' : m.axis > 90 ? 'RAD' : 'normal'}</td></tr>
      <tr><td>ST</td><td>${ste.met ? 'STE criteria met' : 'no STE criteria'}</td><td>${esc(ste.pairs.join(', '))} ${ste.depressed.length ? '· STD ' + esc(ste.depressed.join(', ')) : ''}</td></tr>
      <tr><td>Voltage</td><td>Sokolow ${f(m.sokolow, 0)} mm</td><td>${m.flags.lvhSokolow ? 'LVH voltage' : ''}</td></tr></tbody></table>
      ${err ? `<p class="flag">That combination could not be generated (${esc(err)}).</p>` : ''}
      <p>${ids.length ? 'You broke: ' + ids.map(id => `<button class="linkbtn" data-cond="${id}">${esc(name(id))}</button>`).join(' + ') : 'Healthy heart. Pick something to break.'}</p>
      <p class="legend">Rhythm knobs can override each other (e.g. AF has no P waves to block). The machine reading uses the same measurement code as the Atlas.</p>`;
  };
  sandbox.click = function (t) {
    const st = sandbox.st;
    if (t.id === 'sbNew') { st.seed = rnd(); sandbox.draw(); return true; }
    if (t.id === 'sbReset') { st.v = {}; st.adeno = false; sandbox.render($('#pageView')); return true; }
    if (t.id === 'sbAdeno') { st.adeno = !st.adeno; t.classList.toggle('on', st.adeno); sandbox.draw(); return true; }
    return false;
  };
  document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.knob) { sandbox.st.v[e.target.dataset.knob] = e.target.value; sandbox.draw(); } });

  // ======================= Reference + printable cheat sheet =======================
  const NUM = [['Paper', '1 small box = 40 ms, 0.1 mV; big box = 200 ms, 0.5 mV; 25 mm/s, 10 mm/mV', 'HS p.41, 51'], ['Rate', '300 / big boxes (300-150-100-75-60-50); irregular: QRS in 10 s × 6', 'HS p.42, 51'],
    ['PR', '120–200 ms; < 120 pre-excitation; > 200 AV block', 'BR p.2, HS p.42'], ['QRS', '< 120 ms (100–120 incomplete BBB)', 'AB p.2, HS p.37'], ['QTc', '≤ 440 men / ≤ 460 women (Bazett QT/√RR). BR p.2 & HS p.51 use 450 for men', 'HS p.37, 43'],
    ['P wave', '≤ 120 ms and ≤ 2.5 mm; upright in II', 'AB p.27, HS p.71'], ['Axis', 'normal −30..+90; LAD −30..−90; RAD +90..180', 'HS p.39'], ['Escape rates', 'atrial 60–80, junctional 40–60, ventricular 20–40', 'HS p.41'],
    ['STE', '≥ 1 mm at J in 2 contiguous leads; V2–V3 ≥ 2 mm', 'AB p.11'], ['STE (4th UDMI)', 'V2–V3: ≥ 2 mm men ≥ 40, ≥ 2.5 mm men < 40, ≥ 1.5 mm women [external]', ''], ['STD', '> 0.5 mm, horizontal/downsloping = ischaemic', 'AB p.12'],
    ['Pathologic Q', '> 40 ms wide and > 25% of R (AB p.15); HS p.58 also lists > 1 mm deep', 'AB p.15, HS p.58'], ['T amplitude', '≤ 5 mm limb, ≤ 10 mm chest', 'HS p.45'], ['Sokolow–Lyon', 'S V1 + R V5/V6 > 35 mm ("the exam criterion")', 'HS p.72'],
    ['Cornell', 'S V3 + R aVL > 24 mm men / > 20 women (lecture; literature > 28 men [external])', 'HS p.72'], ['RVH', 'RAD, R V1 ≥ 7 mm or R/S > 1, S V5–V6 ≥ 7 mm', 'HS p.72'], ['Sgarbossa C', 'discordant STE ≥ 25% of the S depth (lecture; original ≥ 5 mm [external])', 'HS p.68–69'],
    ['K⁺', 'normal 3.5–5.5 mEq/L; hyperK stages ≈ 7 / 8 / > 10 (figure level)', 'AB p.20, 26']];
  const TABLES = [
    ['AV blocks', [['1st degree', 'PR > 200, all conduct', 'AV node', 'no pacing'], ['Mobitz I', 'PR ↑ until drop; short PR after', 'AV node, narrow', 'pace only if symptomatic'], ['Mobitz II', 'constant PR, sudden drop', 'His–Purkinje, wide', 'pacemaker even if asymptomatic'], ['2:1', 'every 2nd P blocked', 'either: PR/QRS/atropine', 'by level'], ['Complete', 'AV dissociation', 'escape 40–60 narrow / 20–40 wide', 'pacing']], 'BR p.3–5, HS p.46, 75–80'],
    ['Territories', [['Inferior', 'II, III, aVF', 'RCA (80%) / LCx', 'do V4R; recip. I, aVL'], ['Septal', 'V1–V2', 'LAD', ''], ['Anterior', 'V3–V4 (V1–V4)', 'LAD', 'recip. II, III, aVF'], ['Lateral', 'I, aVL, V5–V6', 'LCx / diagonal', ''], ['Posterior', 'V7–V9 (mirror V1–V3)', 'LCx', 'tall R V1–V2'], ['RV', 'V4R', 'proximal RCA', 'fluids, NO nitrates'], ['Global', 'aVR ↑ + diffuse STD', 'LM / 3-vessel / demand', '']], 'AB p.13, 16, 18; HS p.59, 210'],
    ['Hyperkalaemia ladder', [['Mild', 'tall narrow peaked T (V2–V4), short QT', '', ''], ['Moderate', 'P flattens → disappears, PR ↑, QRS widens', '', ''], ['Severe', 'very wide QRS (atypical BBB)', '', ''], ['Pre-arrest', 'sine wave → VF / asystole', '', 'Ca gluconate → insulin+glucose, β-agonist, bicarbonate → excretion']], 'AB p.25–26']
  ];
  const ref = {};
  ref.render = function (el) {
    page = ref;
    const never = ORDER.filter(id => COND[id].examYield.level === 'High').flatMap(id => COND[id].clinical.neverDo.map(x => ({ id, x }))).slice(0, 40);
    el.innerHTML = `<div class="ref"><div class="refhead"><h1>Reference & cheat sheet</h1><button class="btn on" id="bPrint">Print cheat sheet</button></div>
      <section><h2 class="sec">Numbers to know</h2><table class="meas"><tbody>${NUM.map(r => `<tr><td><b>${esc(r[0])}</b></td><td class="wrapcell">${esc(r[1])}</td><td>${r[2] ? `<span class="chip">${esc(r[2])}</span>` : '<span class="chip ext">external</span>'}</td></tr>`).join('')}</tbody></table></section>
      ${TABLES.map(([t, rows, src]) => `<section><h2 class="sec">${esc(t)} <span class="chip">${esc(src)}</span></h2><table class="meas"><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td class="wrapcell">${i ? esc(c) : `<b>${esc(c)}</b>`}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`).join('')}
      <section class="noprint"><h2 class="sec">Clickable territory heart</h2>${A.heartHtml(ref.terr)}</section>
      <section><h2 class="sec">Never do (High-yield pages)</h2><ul class="bul cols2">${never.map(({ id, x }) => `<li><b>${esc(name(id))}:</b> ${esc(x.en)} ${srcChips(x.src)}</li>`).join('')}</ul></section>
      <section><h2 class="sec">Reading order (HS p.41)</h2><p>1 patient & date · 2 rate & rhythm · 3 intervals (PR, QRS, QT) · 4 axis · 5 P · 6 QRS · 7 ST · 8 T · 9 U.</p></section></div>`;
  };
  ref.click = function (t, ds) {
    if (t.id === 'bPrint') { window.print(); return true; }
    if (ds.terr) { ref.terr = ds.terr; ref.render($('#pageView')); return true; }
    return false;
  };

  // ======================= Hebrew term deck (Leitner boxes) =======================
  const CARDS = ORDER.flatMap(id => (COND[id].flashcards || []).map((f, i) => ({ key: id + ':' + i, id, he: f.he, en: f.en, src: f.src })));
  const terms = { st: { cat: '', dir: 'he', flip: false, cur: null } };
  const DUE = [0, 60e3, 10 * 60e3, 864e5, 3 * 864e5]; // box → interval (short: exam soon)
  function nextCard() {
    const st = terms.st, db = store.get('terms', {}), now = Date.now();
    const pool = CARDS.filter(c => !st.cat || COND[c.id].category === st.cat);
    const due = pool.filter(c => !db[c.key] || db[c.key].due <= now);
    const hy = c => (COND[c.id].examYield.level === 'High' ? 0 : 1);
    due.sort((a, b) => ((db[a.key] || {}).box || 0) - ((db[b.key] || {}).box || 0) || hy(a) - hy(b) || Math.random() - 0.5);
    st.cur = due[0] || null; st.flip = false; st.stats = { pool: pool.length, due: due.length, known: pool.filter(c => db[c.key] && db[c.key].box >= 3).length };
  }
  terms.render = function (el) {
    page = terms; const st = terms.st; if (!st.cur) nextCard(); const c = st.cur, s = st.stats;
    el.innerHTML = `<div class="terms"><h1>Hebrew lecture terms</h1><p class="legend"><span>${CARDS.length} cards from the Atlas pages.</span> <span>${s.due} due</span> · <span>${s.known}/${s.pool} learned (box ≥ 3)</span> <span class="kbonly">Space flips, 1 = again, 2 = good.</span></p>
      <div class="seg"><select id="termCat" aria-label="Category"><option value="">All categories</option>${A.CATS.map(([k, en, he]) => `<option value="${k}" ${st.cat === k ? 'selected' : ''}>${esc(A.S.lang === 'he' && he ? he : en)}</option>`).join('')}</select>
      <button class="btn ${st.dir === 'he' ? 'on' : ''}" data-tdir="he">עברית → English</button><button class="btn ${st.dir === 'en' ? 'on' : ''}" data-tdir="en">English → עברית</button></div>
      ${c ? `<button class="bigcard" id="termFlip"><span class="${st.dir === 'he' ? 'he' : ''}" ${st.dir === 'he' ? 'lang="he" dir="rtl"' : ''}>${esc(st.dir === 'he' ? c.he : c.en)}</span>${st.flip ? `<span class="${st.dir === 'he' ? '' : 'he'}" ${st.dir === 'en' ? 'lang="he" dir="rtl"' : ''}>${esc(st.dir === 'he' ? c.en : c.he)}</span><span class="legend">${A.S.lang === 'he' ? `<span class="he" lang="he" dir="rtl">${esc(COND[c.id].names.he)}</span>` : esc(name(c.id))} ${srcChips(c.src)}</span>` : '<span class="legend">Say it, then flip</span>'}</button>
      ${st.flip ? `<div class="seg"><button class="btn wrong" data-tgrade="0">1 · Again</button><button class="btn right" data-tgrade="1">2 · Good</button><button class="linkbtn" data-cond="${c.id}">Open page</button></div>` : ''}` : '<p>Nothing due in this category. Come back later or pick another category.</p>'}</div>`;
  };
  function grade(ok) {
    const st = terms.st, db = store.get('terms', {}), c = st.cur; if (!c) return;
    const r = db[c.key] || { box: 0 }; r.box = ok ? Math.min(4, r.box + 1) : 0; r.due = Date.now() + DUE[r.box]; db[c.key] = r; store.set('terms', db); nextCard(); terms.render($('#pageView'));
  }
  terms.click = function (t, ds) {
    const st = terms.st;
    if (t.id === 'termFlip') { st.flip = !st.flip; terms.render($('#pageView')); return true; }
    if (ds.tdir) { st.dir = ds.tdir; st.flip = false; terms.render($('#pageView')); return true; }
    if ('tgrade' in ds) { grade(ds.tgrade === '1'); return true; }
    return false;
  };
  terms.key = function (e) { if (page !== terms) return; if (e.key === ' ') { e.preventDefault(); terms.st.flip = !terms.st.flip; terms.render($('#pageView')); } else if (terms.st.flip && (e.key === '1' || e.key === '2')) grade(e.key === '2'); };
  document.addEventListener('change', e => { if (e.target.id === 'termCat') { terms.st.cat = e.target.value; nextCard(); terms.render($('#pageView')); } });

  Object.assign(A.views, { traps, trees, sandbox, ref, terms });
  // expose for tests / quiz
  A.TREES = TREES; A.PAIRS = PAIRS;
  window.addEventListener('resize', () => { if (!$('#pageView').hidden && page && page.draw) page.draw(); });
})();
