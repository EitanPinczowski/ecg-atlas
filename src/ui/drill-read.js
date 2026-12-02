/* Blind reading drill (#quiz-read): a 12-lead tracing from a random condition with NO name anywhere. She walks the six reading steps
   (rate, rhythm, axis, intervals, ST/T, other), each with 3-5 choices built from the numbers ECGMeasure measured on that very tracing,
   then names the diagnosis (4 options: the right one + look-alikes). Feedback is step by step (right / wrong, the measured value and the cut-off),
   then the full diagnosis with the condition's own checklist and sources and a link to its hub. A wrong diagnosis is saved as a quiz mistake
   (ECGQuiz.recordMiss), so it joins "הטעויות שלי". Session = 5 tracings, then a summary.
   Pure helpers are exported for Node tests; the screen registers itself through ECGQuiz.registerMode. Nothing here states a medical fact of its own:
   the options and cut-offs are the ones in src/measure.js (TH) and the condition data. */
(function (root) {
  'use strict';
  const mk = () => (typeof module !== 'undefined' && module.exports ? require('./mock.js') : root.ECGMock); // lazy: mock.js loads after this file in the browser
  const N_ITEMS = 5;

  // ---------------- pure ----------------
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffle(a, r) { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
  const O = (id, he, en) => ({ id, he, en });
  const T = (he, en) => ({ he, en });
  const r0 = x => Math.round(x);
  const TH = { lo: 120, hi: 200, wide: 120, qtcB: 440, qtcL: 460, irr: 0.10, sokolow: 35, ste: 1, steV: 2 };
  // the correct option + `k` others, nearest first (candidates already ordered by distance), shuffled
  function mix(correct, cands, k, r) { const rest = shuffle(cands.filter(c => c.id !== correct.id), r).slice(0, k); return shuffle([correct].concat(rest), r); }

  // ---- 1. rate ----
  const RATE = [O('lt60', 'פחות מ-60 לדקה', 'Under 60/min'), O('n', '60–100 לדקה', '60–100/min'), O('t', '101–150 לדקה', '101–150/min'), O('gt150', 'מעל 150 לדקה', 'Over 150/min')];
  const RATE_NA = O('na', 'אי אפשר לספור: אין קומפלקסי QRS מובחנים', 'Cannot count: no distinct QRS complexes');
  const rateState = hr => { if (hr == null || !isFinite(hr)) return 'na'; const h = r0(hr); return h < 60 ? 'lt60' : h <= 100 ? 'n' : h <= 150 ? 't' : 'gt150'; };
  function rateStep(m) {
    const st = rateState(m.hr), irr = m.rrCV != null && m.rrCV >= TH.irr;
    return { key: 'rate', correct: st, options: st === 'na' ? RATE.concat([RATE_NA]) : RATE.slice(),
      measured: st === 'na' ? T('לא נמדד קצב: אין קומפלקסים מובחנים.', 'No rate measured: no distinct complexes.') : T('נמדד: ' + r0(m.hr) + ' לדקה' + (irr ? ' (ממוצע, המקצב לא סדיר)' : ''), 'Measured: ' + r0(m.hr) + '/min' + (irr ? ' (average, the rhythm is irregular)' : '')),
      rule: T('הרצועות: מתחת ל-60 · 60–100 · 101–150 · מעל 150 לדקה.', 'Bands: under 60 · 60–100 · 101–150 · over 150 per minute.') };
  }
  // ---- 2. rhythm: R-R regularity x how P relates to QRS ----
  const REG = { reg: ['סדיר', 'Regular'], irr: ['לא סדיר', 'Irregular'] };
  const PREL = { P: ['P לפני כל QRS, PR קבוע', 'P before every QRS, constant PR'], V: ['P נראה אבל PR משתנה או שלא כל P מוליך', 'P visible but PR varies or not every P conducts'], N: ['אין P ברור לפני ה-QRS', 'No clear P before the QRS'] };
  const rhOpt = (reg, p) => O(reg + '-' + p, REG[reg][0] + ' · ' + PREL[p][0], REG[reg][1] + ' · ' + PREL[p][1]);
  const RH_CHAOS = O('chaos', 'אין קומפלקסים מובחנים, קו בסיס לא מאורגן', 'No distinct complexes, a disorganised baseline');
  function rhythmStep(m) {
    const none = m.hr == null || m.rrCV == null, reg = m.rrCV != null && m.rrCV >= TH.irr ? 'irr' : 'reg', pw = m.pWaves || {}, p = pw.present ? 'P' : (pw.fraction >= 0.8 ? 'V' : 'N');
    const cor = none ? RH_CHAOS : rhOpt(reg, p), all = [];
    for (const g of ['reg', 'irr']) for (const q of ['P', 'V', 'N']) all.push({ o: rhOpt(g, q), d: (g !== reg) + (q !== p) });
    const near = all.filter(x => x.d === 1).map(x => x.o), far = all.filter(x => x.d > 1).map(x => x.o);
    return { key: 'rhythm', correct: cor.id, options: none ? mixed(cor, all.map(x => x.o), 3) : mixed(cor, near.concat(far), 3), _near: near,
      measured: none ? T('אין מרווחי R–R למדידה.', 'No R-R intervals to measure.') : T('שונות R–R ' + r0(100 * m.rrCV) + '% · מרווח PR נמדד ב-' + r0(100 * (pw.fraction || 0)) + '% מהפעימות', 'R-R variation ' + r0(100 * m.rrCV) + '% · a PR interval measured in ' + r0(100 * (pw.fraction || 0)) + '% of beats'),
      rule: T('לא סדיר = שונות R–R של ' + r0(100 * TH.irr) + '% ומעלה (סף המדידה באפליקציה).', 'Irregular = R-R variation of ' + r0(100 * TH.irr) + '% or more (the measurement cut-off in the app).') };
  }
  let _mixR = Math.random;
  function mixed(correct, cands, k) { return mix(correct, cands, k, _mixR).map(o => o); }
  // ---- 3. axis ----
  const AX = [O('n', 'תקין: −30° עד +90°', 'Normal: −30° to +90°'), O('l', 'סטייה שמאלה: −30° עד −90°', 'Left deviation: −30° to −90°'), O('r', 'סטייה ימינה: +90° עד +180°', 'Right deviation: +90° to +180°'), O('x', 'ציר קיצוני: −90° עד ±180°', 'Extreme axis: −90° to ±180°')];
  const AX_NA = O('na', 'אי אפשר לקבוע ציר', 'Axis cannot be determined');
  const axisState = a => { if (a == null || !isFinite(a)) return 'na'; return a >= -30 && a <= 90 ? 'n' : a < -30 && a >= -90 ? 'l' : a > 90 ? 'r' : 'x'; };
  function axisStep(m) {
    const st = axisState(m.axis);
    return { key: 'axis', correct: st, options: st === 'na' ? AX.concat([AX_NA]) : AX.slice(),
      measured: st === 'na' ? T('לא נמדד ציר.', 'No axis measured.') : T('ציר ה-QRS שנמדד: ' + m.axis + '°', 'Measured QRS axis: ' + m.axis + '°'),
      rule: T('תקין −30° עד +90° · שמאלה −30° עד −90° · ימינה +90° עד +180° · קיצוני −90° עד ±180°.', 'Normal −30° to +90° · left −30° to −90° · right +90° to +180° · extreme −90° to ±180°.') };
  }
  // ---- 4. intervals: PR x QRS x QTc ----
  const PRL = { S: ['קצר (<120)', 'short (<120)'], N: ['תקין (120–200)', 'normal (120–200)'], L: ['ארוך (>200)', 'long (>200)'], X: ['לא נמדד (אין P לפני QRS)', 'not measurable (no P before QRS)'] };
  const QRL = { N: ['צר (<120)', 'narrow (<120)'], W: ['רחב (≥120)', 'wide (≥120)'] };
  const QTL = { N: ['תקין (עד 440)', 'normal (up to 440)'], B: ['גבולי (441–460)', 'borderline (441–460)'], L: ['ארוך (מעל 460)', 'long (over 460)'] };
  const ivOpt = k => k === 'na' ? O('na', 'אין קומפלקסים: אי אפשר למדוד מרווחים', 'No complexes: intervals cannot be measured') : O(k, 'PR ' + PRL[k[0]][0] + ' · QRS ' + QRL[k[1]][0] + ' · QTc ' + QTL[k[2]][0], 'PR ' + PRL[k[0]][1] + ' · QRS ' + QRL[k[1]][1] + ' · QTc ' + QTL[k[2]][1]);
  function intervalKey(m) {
    if (m.hr == null || m.qrs == null || !isFinite(m.qrs) || !isFinite(m.qtc) || !m.qtc) return 'na';
    const pw = m.pWaves || {}, pr = m.pr == null || (pw.fraction || 0) < 0.5 ? 'X' : m.pr < TH.lo ? 'S' : m.pr > TH.hi ? 'L' : 'N';
    return pr + (m.qrs >= TH.wide ? 'W' : 'N') + (m.qtc > TH.qtcL ? 'L' : m.qtc > TH.qtcB ? 'B' : 'N');
  }
  function intervalsStep(m) {
    const k = intervalKey(m), cands = [];
    if (k === 'na') ['NNN', 'LNN', 'NWN', 'NNL'].forEach(x => cands.push(ivOpt(x)));
    else { for (const c of 'SNLX') if (c !== k[0]) cands.push(ivOpt(c + k.slice(1))); cands.push(ivOpt(k[0] + (k[1] === 'N' ? 'W' : 'N') + k[2])); for (const c of 'NBL') if (c !== k[2]) cands.push(ivOpt(k.slice(0, 2) + c)); }
    const f = x => (x == null || !isFinite(x) ? '–' : r0(x));
    return { key: 'intervals', correct: k, options: mixed(ivOpt(k), cands, 3),
      measured: k === 'na' ? T('לא נמדדו מרווחים.', 'No intervals measured.') : T('PR ' + f(m.pr) + ' ms · QRS ' + f(m.qrs) + ' ms · QTc ' + f(m.qtc) + ' ms', 'PR ' + f(m.pr) + ' ms · QRS ' + f(m.qrs) + ' ms · QTc ' + f(m.qtc) + ' ms'),
      rule: T('PR תקין 120–200 · QRS רחב מ-120 ומעלה · QTc: עד 440 תקין, 441–460 גבולי, מעל 460 ארוך (440 לגברים, 460 לנשים).', 'PR normal 120–200 · QRS wide from 120 · QTc: up to 440 normal, 441–460 borderline, over 460 long (440 men, 460 women).') };
  }
  // ---- 5. ST ----
  const REGIONS = { inf: ['II', 'III', 'aVF'], ant: ['V1', 'V2', 'V3', 'V4'], lat: ['I', 'aVL', 'V5', 'V6'] };
  const L12 = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
  const STO = [O('none', 'אין שינוי ST משמעותי', 'No significant ST change'), O('inf', 'ST elevation בלידים התחתונים (II, III, aVF)', 'ST elevation in the inferior leads (II, III, aVF)'), O('ant', 'ST elevation בלידים הקדמיים (V1–V4)', 'ST elevation in the anterior leads (V1–V4)'),
    O('lat', 'ST elevation בלידים הצדדיים (I, aVL, V5–V6)', 'ST elevation in the lateral leads (I, aVL, V5–V6)'), O('diffuse', 'ST elevation נרחב, בכמה אזורים', 'Widespread ST elevation, in several territories'), O('dep', 'ST depression, בלי elevation', 'ST depression, no elevation')];
  function stInfo(m, MS) {
    const mm = {}; for (const l of L12) mm[l] = m.stMm && m.stMm[l] != null ? m.stMm[l] : 0;
    const c = MS.steCriteria(mm), elev = c.elevated.filter(l => l !== 'aVR'), dep = c.depressed.filter(l => l !== 'aVR');
    let key = 'none';
    if (elev.length >= 2) { const hit = Object.keys(REGIONS).filter(g => REGIONS[g].some(l => elev.includes(l))); key = hit.length === 1 ? hit[0] : 'diffuse'; }
    else if (dep.length >= 2) key = 'dep';
    return { key, elev, dep, mm };
  }
  function stStep(m, MS) {
    const s = stInfo(m, MS), fmt = (l, he) => l + ' ' + (s.mm[l] > 0 ? '+' : '') + s.mm[l].toFixed(1), unit = ' מ״מ', unitE = ' mm';
    const he = s.key === 'dep' ? 'ST depression בלידים ' + s.dep.slice(0, 6).map(l => fmt(l)).join(', ') + unit : s.elev.length >= 2 ? 'ST elevation בלידים ' + s.elev.map(l => fmt(l)).join(', ') + unit : 'אין ST elevation של 1 מ״מ או יותר בשני לידים או יותר';
    const en = s.key === 'dep' ? 'ST depression in ' + s.dep.slice(0, 6).map(l => fmt(l)).join(', ') + unitE : s.elev.length >= 2 ? 'ST elevation in ' + s.elev.map(l => fmt(l)).join(', ') + unitE : 'No ST elevation of 1 mm or more in two or more leads';
    return { key: 'st', correct: s.key, options: mixed(STO.find(o => o.id === s.key), STO, 3), measured: T('נמדד: ' + he, 'Measured: ' + en),
      rule: T('elevation = ST של 1 מ״מ ומעלה (ב-V2–V3: 2 מ״מ ומעלה), לפחות בשני לידים; depression = ‎−0.5 מ״מ ומטה, בשני לידים או יותר. aVR לא נספר.', 'Elevation = ST of 1 mm or more (V2-V3: 2 mm or more) in at least two leads; depression = −0.5 mm or lower in two or more leads. aVR is not counted.') };
  }
  // ---- 6. other ----
  const OTH = { spikes: O('spikes', 'ספייקים של קיצוב לפני ה-QRS', 'Pacing spikes before the QRS'), ectopic: O('ectopic', 'פעימות חריגות, שונות משאר הפעימות', 'Beats that differ from the rest (ectopic)'), lvh: O('lvh', 'מתח גבוה, קריטריון Sokolow-Lyon ל-LVH', 'High voltage: the Sokolow-Lyon LVH criterion'), none: O('none', 'אין ממצא נוסף בולט', 'No other striking finding') };
  function otherStep(m) {
    const sp = (m.spikes || []).length, ec = (m.beats || []).filter(b => b.ectopic).length, lv = !!(m.flags && m.flags.lvhSokolow), on = { spikes: sp > 0, ectopic: ec > 0, lvh: lv };
    const key = on.spikes ? 'spikes' : on.ectopic ? 'ectopic' : on.lvh ? 'lvh' : 'none';
    const opts = key === 'none' ? Object.values(OTH) : Object.keys(OTH).filter(k => k === key || k === 'none' || !on[k]).map(k => OTH[k]); // a lower-priority finding that is also present is never offered as a wrong answer
    return { key: 'other', correct: key, options: shuffle(opts, _mixR),
      measured: T('ספייקים: ' + sp + ' · פעימות חריגות: ' + ec + ' · Sokolow-Lyon: ' + (m.sokolow != null ? r0(m.sokolow) : '–') + ' מ״מ', 'Spikes: ' + sp + ' · ectopic beats: ' + ec + ' · Sokolow-Lyon: ' + (m.sokolow != null ? r0(m.sokolow) : '–') + ' mm'),
      rule: T('LVH לפי Sokolow-Lyon: מעל ' + TH.sokolow + ' מ״מ.', 'LVH by Sokolow-Lyon: over ' + TH.sokolow + ' mm.') };
  }
  const LABELS = { rate: T('קצב', 'Rate'), rhythm: T('מקצב', 'Rhythm'), axis: T('ציר', 'Axis'), intervals: T('מרווחים', 'Intervals'), st: T('ST/T', 'ST/T'), other: T('אחר', 'Other') };
  const ASKS = { rate: T('מה הקצב?', 'What is the rate?'), rhythm: T('מה המקצב: סדירות והקשר בין P ל-QRS?', 'What is the rhythm: regularity, and how P relates to QRS?'), axis: T('מה ציר ה-QRS?', 'What is the QRS axis?'), intervals: T('מה המרווחים?', 'What are the intervals?'), st: T('מה קורה ב-ST?', 'What happens to the ST segment?'), other: T('יש עוד משהו בולט?', 'Anything else that stands out?') };
  const KEYS = ['rate', 'rhythm', 'axis', 'intervals', 'st', 'other'];

  /* The six steps for one measured tracing. m = ECGMeasure.measure(...), MS = the measure module (steCriteria), r = rng.
     Each step: {key, label, ask, options:[{id, he, en}], correct, measured:{he,en}, rule:{he,en}}. */
  function buildSteps(m, MS, r) {
    _mixR = r || Math.random;
    const out = [rateStep(m), rhythmStep(m), axisStep(m), intervalsStep(m), stStep(m, MS), otherStep(m)];
    out.forEach(s => { s.label = LABELS[s.key]; s.ask = ASKS[s.key]; delete s._near; if (s.options.length < 2) throw new Error('step ' + s.key + ': too few options'); });
    return out;
  }
  // which condition next: High-yield first, the weakest subject and the conditions in her open mistakes / confusions more often
  function pickConds(conds, o) {
    o = o || {}; const n = o.n || N_ITEMS, r = o.rnd || Math.random, W = { High: 3, Med: 1.5, Low: 0.7 };
    const weak = new Set(o.weakCats || []), mis = new Set(o.mistakeConds || []), cf = o.confusion || {}, skip = new Set(o.exclude || []);
    const inv = id => { let k = 0; for (const [t, row] of Object.entries(cf)) { if (t === id) for (const v of Object.values(row || {})) k += v; if (row && row[id]) k += row[id]; } return k; };
    let pool = conds.filter(c => !skip.has(c.id)).map(c => ({ id: c.id, w: (W[(c.examYield && c.examYield.level) || ''] || 1) * (weak.has(c.category) ? 1.8 : 1) * (mis.has(c.id) ? 2 : 1) * (1 + Math.min(2, 0.5 * inv(c.id))) * (c.id === 'normal' ? 0.5 : 1) }));
    const out = [];
    while (out.length < n && pool.length) { let t = pool.reduce((s, x) => s + x.w, 0) * r(), k = 0; while (k < pool.length - 1 && (t -= pool[k].w) > 0) k++; out.push(pool[k].id); pool = pool.filter(x => x.id !== pool[k].id); }
    return out;
  }
  // 4 diagnosis options: the right one + 3 look-alikes (declared look-alikes first, see ECGMock.distractors)
  function dxOptions(id, byId, r) { return shuffle([id].concat(mk().distractors(byId[id], byId, r)), r); }

  const api = { N_ITEMS, KEYS, TH, mulberry, shuffle, buildSteps, pickConds, dxOptions, rateState, axisState, intervalKey, stInfo, LABELS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.ECGReadDrill = Object.assign(api, { _cur: () => (DR && DR.items[DR.i]) || null });

  // ---------------- screen ----------------
  const UI = { arrowHtml: (k, c) => (root.ECGUI && root.ECGUI.arrowHtml ? root.ECGUI.arrowHtml(k, c) : ''), bidi: (s, f) => (root.ECGUI && root.ECGUI.bidi ? root.ECGUI.bidi(s, f) : String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m])) };
  let A, E, M, QC, DR = null, view = null;
  const he = () => A.S.lang === 'he';
  const P2 = (en, hb) => (he() ? hb : en);
  const L = o => (he() ? o.he : o.en);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);
  const bd = s => UI.bidi(s, he());
  const seedNow = () => 1 + Math.floor(Math.random() * 999999);
  const cname = id => (A.cname || A.name)(id);

  function context() {
    const D = root.ECG_DATA, Q = root.ECGQuiz, QS = D.questions || [], QI = Object.fromEntries(QS.map(q => [q.id, q]));
    let weak = [], mist = [], conf = {};
    try {
      const db = Q._db(), st = QC.stats(db.attempts || [], QS), acc = [];
      for (const [k, tiers] of Object.entries(st.heat || {})) { let a = 0, n = 0; for (const v of Object.values(tiers)) { a += v[0]; n += v[1]; } if (n >= 3) acc.push([k, a / n]); }
      acc.sort((x, y) => x[1] - y[1]); weak = acc.filter((x, i) => i === 0 || x[1] < 0.7).map(x => x[0]); conf = st.confusion || {};
      mist = Q.mistakesList().map(m => QI[m.qid] && QI[m.qid].conditions[0]).filter(Boolean);
    } catch (e) { /* no quiz data yet: the weights fall back to yield only */ }
    return { weak, mist, conf };
  }
  function newSession() {
    const cx = context(), ids = pickConds(Object.values(A.COND), { n: N_ITEMS, weakCats: cx.weak, mistakeConds: cx.mist, confusion: cx.conf });
    DR = { i: 0, items: ids.map(id => ({ cond: id, seed: seedNow() })), res: [], done: false };
  }
  function prep(it) {
    if (it.steps) return it;
    it.ecg = E.generate({ seed: it.seed, conditions: [{ id: it.cond }] }); it.m = M.measure(it.ecg);
    const r = mulberry(it.seed * 7 + 3); it.steps = buildSteps(it.m, M, r); it.dxIds = dxOptions(it.cond, A.COND, r);
    it.picks = []; it.dx = null; it.k = 0; return it;
  }
  const cur = () => DR.items[DR.i];
  // 0..5 = the six steps (it.k, with its feedback open once she has answered), 6 = the diagnosis, 7 = the reveal
  const stage = it => (it.dx ? 7 : it.k);

  function imgSpec(it, reveal) { return { kind: 'ecg', cond: it.cond, seed: it.seed, annotate: !!reveal, maxW: Math.max(320, Math.min(1100, (view && view.clientWidth) || 800)) }; }
  function mountImg(box, it) {
    const reveal = !!it.dx, key = reveal ? 'r' : 'q';
    if (!it.cv || it.cvKey !== key) { try { it.cv = root.renderCardImage(imgSpec(it, reveal)); it.cvKey = key; it.cv.setAttribute('role', 'img'); it.cv.setAttribute('aria-label', P2('12-lead ECG', 'אק״ג 12 לידים')); it.cv.style.maxWidth = '100%'; } catch (e) { box.textContent = P2('Tracing unavailable', 'האק״ג לא זמין'); return; } }
    box.innerHTML = ''; box.appendChild(it.cv);
    if (root.ECGReview && root.ECGReview.openZoom) { const b = document.createElement('button'); b.type = 'button'; b.className = 'rd-zoom'; b.dataset.rd = 'zoom'; b.textContent = '⤢'; b.setAttribute('aria-label', P2('Open full screen', 'הגדלה למסך מלא')); box.appendChild(b); }
  }

  const bar = it => `<div class="qbar rd-bar"><a class="linkbtn" href="#quiz">${UI.arrowHtml('back')} ${P2('Practice', 'תרגול')}</a><span class="chip">${P2('Blind read', 'קריאה עיוורת')} · <span dir="ltr">${DR.i + 1}/${DR.items.length}</span></span><button type="button" class="linkbtn" data-rd="restart">${P2('Start over', 'להתחיל מחדש')}</button></div>`;
  function progress(it, st) {
    const lab = KEYS.map((k, i) => `<li class="${it.picks[i] ? (it.picks[i].ok ? 'ok' : 'bad') : i === st ? 'on' : ''}"><span class="rd-pd" aria-hidden="true">${it.picks[i] ? (it.picks[i].ok ? '✓' : '✗') : i + 1}</span><span class="rd-pl">${esc(L(LABELS[k]))}</span></li>`);
    lab.push(`<li class="${it.dx ? (it.dx.ok ? 'ok' : 'bad') : st === 6 ? 'on' : ''}"><span class="rd-pd" aria-hidden="true">${it.dx ? (it.dx.ok ? '✓' : '✗') : 7}</span><span class="rd-pl">${P2('Diagnosis', 'אבחנה')}</span></li>`);
    return `<ol class="rd-prog" aria-label="${P2('Reading steps', 'שלבי הקריאה')}">${lab.join('')}</ol>`;
  }
  function stepHtml(it, k) {
    const s = it.steps[k], pk = it.picks[k], done = !!pk;
    const opts = s.options.map((o, j) => { const cls = done ? (o.id === s.correct ? 'right' : pk.id === o.id ? 'wrong' : '') : ''; return `<button type="button" class="qopt rd-opt ${cls}" data-rd-opt="${esc(o.id)}" ${done ? 'disabled' : ''}><kbd>${j + 1}</kbd><span ${he() ? 'dir="rtl"' : ''}>${bd(L(o))}</span></button>`; }).join('');
    const fb = done ? `<div class="qfb ${pk.ok ? 'ok' : 'bad'} rd-fb" role="status"><b>${pk.ok ? P2('✓ Right', '✓ נכון') : P2('✗ Not this one', '✗ לא זה')}</b><p>${bd(L(s.measured))}</p><p class="legend">${bd(L(s.rule))}</p><div class="seg"><button type="button" class="btn on rd-next" data-rd="next">${k < 5 ? P2('Next step', 'לשלב הבא') : P2('To the diagnosis', 'לאבחנה')} ${UI.arrowHtml('next')}</button></div></div>` : '';
    return `<section class="rd-step" aria-labelledby="rdq"><p class="legend rd-kicker">${P2('Step', 'שלב')} <span dir="ltr">${k + 1}/6</span> · ${esc(L(s.label))}</p><h2 id="rdq" class="rd-ask">${esc(L(s.ask))}</h2><div class="qopts">${opts}</div>${fb}</section>`;
  }
  function dxHtml(it) {
    const done = !!it.dx, opts = it.dxIds.map((id, j) => { const cls = done ? (id === it.cond ? 'right' : it.dx.id === id ? 'wrong' : '') : ''; return `<button type="button" class="qopt rd-opt ${cls}" data-rd-dx="${esc(id)}" ${done ? 'disabled' : ''}><kbd>${j + 1}</kbd><span ${he() ? 'dir="rtl"' : ''}>${bd(cname(id))}</span></button>`; }).join('');
    return `<section class="rd-step" aria-labelledby="rdq"><p class="legend rd-kicker">${P2('Last step', 'השלב האחרון')} · ${P2('Diagnosis', 'אבחנה')}</p><h2 id="rdq" class="rd-ask">${P2('So what is it?', 'אז מה האבחנה?')}</h2><p class="legend">${P2('One of the four is right; the others look alike.', 'אחת מהארבע נכונה, והאחרות דומות לה.')}</p><div class="qopts">${opts}</div></section>`;
  }
  const CHK = { rate: ['rate'], rhythm: ['rhythm', 'pPr'], axis: ['axis'], intervals: ['pPr', 'qrs'], st: ['stT'] };
  function revealHtml(it) {
    const c = A.COND[it.cond], ok = it.dx.ok, ch = it.dx.id, wrongName = ch !== it.cond ? cname(ch) : '';
    const recap = it.steps.map((s, i) => `<span class="chip ${it.picks[i].ok ? 'okc' : 'ext'}">${it.picks[i].ok ? '✓' : '✗'} ${esc(L(s.label))}</span>`).join(' ');
    const rows = ['rate', 'rhythm', 'pPr', 'qrs', 'axis', 'stT'].filter(k => c.checklist && c.checklist[k]).map(k => { const st = c.checklist[k]; return `<li><b>${esc({ rate: P2('Rate', 'קצב'), rhythm: P2('Rhythm', 'מקצב'), pPr: P2('P and PR', 'P ו-PR'), qrs: 'QRS', axis: P2('Axis', 'ציר'), stT: 'ST/T' }[k])}:</b> <span lang="en" dir="ltr">${esc(st.finding)}</span> ${A.srcChips(st.src)}</li>`; }).join('');
    const thr = (c.thresholds || []).slice(0, 4).map(t => `<li><b lang="en" dir="ltr">${esc(t.name)}:</b> <span lang="en" dir="ltr">${esc(t.value)}</span> ${A.srcChips(t.src)}</li>`).join('');
    const dead = (c.deadGiveaways || []).slice(0, 3).map(t => `<li><b lang="en" dir="ltr">${esc(t.name)}</b>${t.en ? ': <span lang="en" dir="ltr">' + esc(t.en) + '</span>' : ''} ${A.srcChips(t.src)}</li>`).join('');
    const saved = it.dx.saved === 'quiz' ? P2('Saved to "My mistakes".', 'נשמר ב"הטעויות שלי".') : it.dx.saved === 'own' ? P2('This condition has no quiz question yet, so the miss is kept in the drill\'s own list (it does not appear in "My mistakes").', 'למצב הזה אין עדיין שאלה בחידון, לכן הטעות נשמרה ברשימה של התרגיל עצמו (היא לא מופיעה ב"הטעויות שלי").') : '';
    const last = DR.i >= DR.items.length - 1;
    return `<section class="rd-reveal" aria-live="polite"><div class="qfb ${ok ? 'ok' : 'bad'}"><b>${ok ? P2('✓ Right: ', '✓ נכון: ') : P2('✗ This one was: ', '✗ זה היה: ')}${bd(cname(it.cond))}</b>${ok ? '' : `<p>${P2('You chose', 'בחרת')}: ${bd(wrongName)}</p>`}<p class="rd-recap">${recap}</p>${saved ? `<p class="legend">${saved}</p>` : ''}</div>
      <h3 class="sec">${P2('What the source says about this condition', 'מה כתוב במקורות על המצב')}</h3><ul class="bul rd-find">${rows}</ul>${thr ? `<ul class="bul rd-find">${thr}</ul>` : ''}${dead ? `<h3 class="sec">${P2('Giveaways', 'סימני היכר')}</h3><ul class="bul rd-find">${dead}</ul>` : ''}
      <div class="seg rd-go"><a class="btn" href="#atlas-${esc(it.cond)}">${P2('Open', 'לדף המצב')}: ${bd(cname(it.cond))}</a>${ok ? '' : `<a class="btn" href="#quiz-duel-${esc(it.cond)}_vs_${esc(ch)}">${P2('Duel these two', 'דו-קרב בין השניים')}</a>`}<button type="button" class="btn on rd-next" data-rd="next">${last ? P2('Summary', 'לסיכום') : P2('Next tracing', 'האק״ג הבא')} ${UI.arrowHtml('next')}</button></div></section>`;
  }
  function summaryHtml() {
    const n = DR.items.length, ok = DR.items.filter(i => i.dx && i.dx.ok).length, per = KEYS.map((k, j) => { let a = 0, t = 0; for (const it of DR.items) if (it.picks[j]) { t++; if (it.picks[j].ok) a++; } return { k, a, t }; });
    const weakest = per.filter(x => x.t && x.a < x.t).sort((x, y) => x.a / x.t - y.a / y.t)[0];
    return `<div class="qrun rd" data-noi18n><h1>${P2('Blind read: done', 'קריאה עיוורת: סיימת')}</h1><p class="qbig"><span dir="ltr">${ok} / ${n}</span></p><p>${P2('diagnoses right', 'אבחנות נכונות')}</p>
      <h2 class="sec">${P2('Steps', 'שלבי הקריאה')}</h2><ul class="rd-sum">${per.map(x => `<li><span>${esc(L(LABELS[x.k]))}</span><b dir="ltr">${x.a}/${x.t}</b></li>`).join('')}</ul>
      ${weakest ? `<p class="legend">${P2('Weakest step: ', 'השלב החלש ביותר: ')}<b>${esc(L(LABELS[weakest.k]))}</b></p>` : ''}
      <h2 class="sec">${P2('The tracings', 'האק״גים')}</h2><ul class="rd-list">${DR.items.map(it => `<li><span class="chip ${it.dx && it.dx.ok ? 'okc' : 'ext'}">${it.dx && it.dx.ok ? '✓' : '✗'}</span> <a href="#atlas-${esc(it.cond)}">${bd(cname(it.cond))}</a>${it.dx && !it.dx.ok ? ` <span class="legend">(${P2('you said', 'ענית')} ${bd(cname(it.dx.id))})</span>` : ''}</li>`).join('')}</ul>
      <div class="seg"><button type="button" class="btn on" data-rd="again">${P2('Another 5', '5 נוספים')}</button><a class="btn" href="#quiz-duel">${P2('Look-alike duels', 'דו-קרב דומים')}</a><a class="btn" href="#quiz">${P2('Practice', 'תרגול')}</a></div></div>`;
  }
  function render(el) {
    view = el || view; if (!view) return;
    if (!DR || DR.done) newSession();
    if (DR.i >= DR.items.length) { DR.done = true; view.innerHTML = summaryHtml(); view.scrollTop = 0; return; }
    const it = prep(cur()), st = stage(it);
    view.innerHTML = `<div class="qrun rd" data-noi18n>${bar(it)}${progress(it, st)}<div class="rd-img" id="rdImg"></div>${st < 6 ? stepHtml(it, st) : st === 6 ? dxHtml(it) : ''}${st === 7 ? revealHtml(it) : ''}</div>`;
    mountImg(view.querySelector('#rdImg'), it);
  }
  function scrollTo(sel) { const n = view && view.querySelector(sel); if (n && n.scrollIntoView) n.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  function pickStep(id) {
    const it = cur(), k = it.k, s = it.steps[k]; if (k > 5 || it.picks[k] || !s.options.some(o => o.id === id)) return;
    it.picks[k] = { id, ok: id === s.correct, key: s.key }; render(view); scrollTo('.rd-fb');
  }
  function pickDx(id) {
    const it = cur(); if (it.dx || it.k < 6 || !it.dxIds.includes(id)) return;
    it.dx = { id, ok: id === it.cond };
    if (!it.dx.ok) { let q = null; try { q = root.ECGQuiz && root.ECGQuiz.recordMiss ? root.ECGQuiz.recordMiss(it.cond, id, 'read') : null; } catch (e) { q = null; } if (q) it.dx.saved = 'quiz'; else { it.dx.saved = 'own'; ownMiss(it.cond, id); } }
    DR.res.push({ cond: it.cond, ok: it.dx.ok, steps: it.picks.map(p => p.ok) }); render(view); scrollTo('.rd-reveal');
  }
  // the fallback store, only used when a condition has no quiz question: ecg.readDrill {misses:[{t, cond, chosen}]}
  function ownMiss(cond, chosen) { try { const s = A.store.get('readDrill', { v: 1, misses: [] }); s.misses.push({ t: Date.now(), cond, chosen }); s.misses = s.misses.slice(-200); A.store.set('readDrill', s); } catch (e) { /* storage blocked */ } }
  function next() {
    const it = cur(); if (!it) return;
    if (it.dx) { DR.i++; it.cv = null; }
    else if (it.k < 6 && it.picks[it.k]) it.k++;
    else return;
    render(view); if (window.scrollTo) window.scrollTo(0, 0);
  }
  function click(e) {
    if (!view || view.hidden || !view.querySelector || !view.querySelector('.rd')) return;
    const t = e.target.closest && e.target.closest('[data-rd],[data-rd-opt],[data-rd-dx]'); if (!t || !view.contains(t)) return;
    if (t.dataset.rdOpt !== undefined) pickStep(t.dataset.rdOpt);
    else if (t.dataset.rdDx !== undefined) pickDx(t.dataset.rdDx);
    else if (t.dataset.rd === 'next') next();
    else if (t.dataset.rd === 'zoom') { const it = cur(); if (it && root.ECGReview && root.ECGReview.openZoom) root.ECGReview.openZoom({ kind: 'ecg', cond: it.cond, seed: it.seed, annotate: !!it.dx }); }
    else if (t.dataset.rd === 'restart' || t.dataset.rd === 'again') { DR = null; render(view); window.scrollTo && window.scrollTo(0, 0); }
    else return;
    e.stopPropagation();
  }
  function key(e) {
    if (!view || view.hidden || !DR || !view.querySelector('.rd') || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !/^#quiz-read/.test(location.hash)) return;
    const it = DR.i < DR.items.length ? cur() : null; if (!it || !it.steps) return;
    const st = stage(it);
    if (/^[1-5]$/.test(e.key)) { const j = +e.key - 1; if (st < 6 && !it.picks[st] && it.steps[st].options[j]) pickStep(it.steps[st].options[j].id); else if (st === 6 && it.dxIds[j]) pickDx(it.dxIds[j]); }
    else if (e.key === 'Enter' && view.querySelector('.rd-next')) { e.preventDefault(); next(); }
  }
  function init() {
    A = root.ECGApp; E = root.ECGEngine; M = root.ECGMeasure; QC = root.ECGQuizCore;
    if (!A || !root.ECGQuiz || !root.ECGQuiz.registerMode) return false;
    root.ECGQuiz.registerMode('read', el => render(el));
    document.addEventListener('click', click, true); document.addEventListener('keydown', key);
    window.addEventListener('resize', () => { if (view && !view.hidden && DR && DR.i < DR.items.length && /^#quiz-read/.test(location.hash)) { const it = cur(); if (it && it.cv) { it.cv = null; const b = view.querySelector('#rdImg'); if (b) mountImg(b, it); } } });
    return true;
  }
  init();
})(typeof window !== 'undefined' ? window : globalThis);
