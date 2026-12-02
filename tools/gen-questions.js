/* Question bank generator + linter.
   Input: data/src/questions.js (hand-written Tier 2/3) + data/conditions/*.json (auto Tier 1 "what's on this ECG?").
   Output: data/questions.json. Run: node tools/gen-questions.js [--check]
   Lint: 4 options per step, exactly one correct, sources are BR/TA/AB/HS pages that exist in extracted/ (or external),
   condition ids exist and every ECG generates, ≥7 per category, ≥12 per tier, ≥45 total, every High-yield condition covered,
   lecture vignettes present, look-alike distractors in diagnosis steps. */
const fs = require('fs'), path = require('path');
const R = (...p) => path.join(__dirname, '..', ...p);
const E = require(R('src/engine.js'));
const conds = fs.readdirSync(R('data/conditions')).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(R('data/conditions', f), 'utf8')));
const C = Object.fromEntries(conds.map(c => [c.id, c]));
E.registerPresets(conds);
const index = JSON.parse(fs.readFileSync(R('data/conditions.index.json'), 'utf8')).conditions;

const PAGES = { BR: new Set(), TA: new Set(), AB: new Set(), HS: new Set() };
for (const [tag, files] of Object.entries({ BR: ['brady.md'], TA: ['tachy.md'], AB: ['abnormal.md', 'abnormal_b.md'], HS: ['heart.md'] }))
  for (const f of files) for (const m of fs.readFileSync(R('extracted', f), 'utf8').matchAll(/^(?:## |- )p\.(\d+)(?:[–-](\d+))?/gm)) for (let p = +m[1]; p <= +(m[2] || m[1]); p++) PAGES[tag].add(p);
PAGES.TA.add(1); PAGES.TA.add(2);
function S(str) {
  if (!str || str === 'X') return [];
  const out = [];
  for (const tok of String(str).split(/\s+/).filter(Boolean)) { if (tok === 'X') continue; const m = tok.match(/^(BR|TA|AB|HS)([\d,]+)$/); if (!m) throw new Error('bad src token ' + tok); for (const p of m[2].split(',')) out.push(`${m[1]} p.${p}`); }
  return out;
}
const isExt = s => !s || s === 'X' || /(^|\s)X$/.test(s);
const leadList = s => (s || '').split('|').filter(Boolean);
const LETTERS = ['a', 'b', 'c', 'd'];

function expand(q) {
  const out = { id: q.id, category: q.cat, tier: q.tier, conditions: q.conds, multiStep: q.steps.length > 1, stem: q.stem, ecg: q.ecg,
    steps: q.steps.map(s => ({ ask: { en: s.ask, he: s.he }, kind: s.kind, ecg: s.ecg, options: s.opts.map((o, i) => Object.assign({ id: LETTERS[i], text: o[0], correct: !!o[1], why: o[2], src: S(o[3]) }, isExt(o[3]) ? { external: true } : {}, o[4] ? { cond: o[4] } : {})) })),
    hints: (q.hints || []).map(([text, l], i) => ({ n: i + 1, text, spotlight: leadList(l) })),
    proof: q.proof || [], kw: q.kw || [], management: q.mg ? { do: q.mg.do, neverDo: q.mg.no, src: S(q.mg.src) } : null,
    atlas: q.atlas || q.conds[0], lecture: q.lecture || null, external: q.ext || [], gold: !!q.gold, ...(q.review ? { review: q.review } : {}) };
  const c0 = C[q.conds[0]];
  if (!out.management && c0 && c0.clinical && q.tier === 1) out.management = { do: c0.clinical.do.slice(0, 3).map(x => x.en), neverDo: c0.clinical.neverDo.slice(0, 2).map(x => x.en), doHe: c0.clinical.do.slice(0, 3).map(x => x.he), neverDoHe: c0.clinical.neverDo.slice(0, 2).map(x => x.he), src: [...new Set([...c0.clinical.do, ...c0.clinical.neverDo].flatMap(x => x.src || []))] };
  const cc = q.chain || (c0 && c0.causalChain);
  if (cc) out.chain = ['whatBreaks', 'vectorEffect', 'onPaper'].map(k => ({ en: cc[k].en, he: cc[k].he, src: cc[k].src || [] }));
  return out;
}

// ---------- auto Tier 1 from the Atlas entries ----------
const KW = ['PR', 'QRS', 'wide', 'narrow', 'P wave', 'no P', 'delta', 'STE', 'ST elevation', 'STD', 'ST depression', 'Q', 'T inversion', 'TWI', 'U', 'peaked', 'irregular', 'regular', 'LAD', 'RAD', 'axis', 'rSR′', 'notched', 'sawtooth', 'pause', 'drop', 'dissociation', 'reciprocal', 'aVR', 'V4R', 'V7', 'concave', 'coved', 'J', 'PR depression', 'tall R', 'spike', 'Sokolow', 'biphasic', '2:1', 'escape', 'fusion'];
function kwOf(text) { const t = ' ' + text + ' '; return [...new Set(KW.filter(k => new RegExp('(^|[^A-Za-z])' + k.replace(/[.*+?^${}()|[\]\\′]/g, '\\$&') + '(?![A-Za-z])', 'i').test(t)))].slice(0, 6); }
function tier1(c) {
  const la = (c.lookAlikes || []).filter(l => C[l.id] && l.id !== c.id);
  const opts = [{ cond: c.id, correct: true, why: `${c.causalChain.onPaper.en}${c.deadGiveaways[0] ? ' Dead giveaway: ' + c.deadGiveaways[0].name + '.' : ''}`, src: c.causalChain.onPaper.src.length ? c.causalChain.onPaper.src : c.defaultBullets[0].src }];
  for (const l of la) { if (opts.length >= 4) break; if (!opts.some(o => o.cond === l.id)) opts.push({ cond: l.id, correct: false, why: `Look-alike trap. ${l.tell}`, src: (C[l.id].causalChain.onPaper.src || []).slice(0, 2) }); }
  const same = conds.filter(x => x.category === c.category && x.id !== c.id && !opts.some(o => o.cond === x.id)).sort((a, b) => (a.examYield.level === 'High' ? 0 : 1) - (b.examYield.level === 'High' ? 0 : 1));
  for (const x of same) { if (opts.length >= 4) break; opts.push({ cond: x.id, correct: false, why: `${x.names.en} would show: ${x.causalChain.onPaper.en}`, src: (x.causalChain.onPaper.src || []).slice(0, 2) }); }
  const ab = Object.entries(c.checklist).filter(([, v]) => v.status === 'ABNORMAL');
  const hints = ab.slice(0, 2).map(([k, v], i) => ({ n: i + 1, text: `Check the ${({ rate: 'rate', rhythm: 'rhythm', pPr: 'P waves and PR', qrs: 'QRS', axis: 'axis', stT: 'ST and T' })[k]}.`, spotlight: v.leads.filter(l => E.ALL.includes(l)) }));
  if (c.deadGiveaways[0]) hints.push({ n: hints.length + 1, text: c.deadGiveaways[0].en, spotlight: (c.leads.affected || []).filter(l => E.ALL.includes(l)) });
  const aff = (c.leads.affected || []).filter(l => E.ALL.includes(l)).slice(0, 2);
  return { id: `T1-${c.category.toUpperCase().slice(0, 5)}-${c.id}`, category: c.category, tier: 1, conditions: [c.id], multiStep: false, auto: true,
    stem: { en: 'What is the main diagnosis on this ECG?', he: 'מה האבחנה העיקרית באק"ג?' }, ecg: { c: [c.id] },
    steps: [{ ask: { en: 'Diagnosis?', he: 'אבחנה?' }, kind: 'dx', options: opts.map((o, i) => ({ id: LETTERS[i], text: C[o.cond].names.en, correct: o.correct, why: o.why, src: o.src, cond: o.cond })) }],
    hints, proof: ['Rate {HR} bpm', 'PR {PR} ms', 'QRS {QRS} ms', 'QTc {QTC} ms', 'Axis {AXIS}°', ...aff.map(l => `ST ${l} {ST.${l}} mm`)],
    kw: kwOf(c.causalChain.onPaper.en + ' ' + ab.map(([, v]) => v.finding).join(' ')),
    management: { do: c.clinical.do.slice(0, 2).map(x => x.en), neverDo: c.clinical.neverDo.slice(0, 1).map(x => x.en), src: [...new Set([...(c.clinical.do[0] || {}).src || [], ...((c.clinical.neverDo[0] || {}).src || [])])] },
    atlas: c.id, lecture: null, external: [], gold: false };
}

const hand = [...require(R('data/src/questions.js')), ...require(R('data/src/questions-t1.js')), ...require(R('data/src/questions-e.js'))].map(expand);
const handConds = new Set(hand.flatMap(q => q.conditions));
// auto Tier-1 only for conditions that no hand-written question covers
const auto = conds.filter(c => c.id !== 'normal' && !handConds.has(c.id)).sort((a, b) => index.findIndex(x => x.id === a.id) - index.findIndex(x => x.id === b.id)).map(tier1);
// Short names for the exam views (mock, timed round): the name part of "Name: criterion" (before the first colon), or an
// explicit override from data/src/short-names.js keyed "<question id>:<step index>:<option index>" → [en, he].
// Practice mode keeps the full text; the full criterion is shown in the feedback.
const SHORT_OVR = require(R('data/src/short-names.js'));
// a colon between two digits is a ratio ("2:1 AV block"), never the name/criterion separator
const nameColon = t => { for (let i = t.indexOf(':'); i >= 0; i = t.indexOf(':', i + 1)) if (!(/\d/.test(t[i - 1] || '') && /\d/.test(t[i + 1] || ''))) return i; return -1; };
const shortOf = t => { t = String(t || ''); const i = [nameColon(t),t.indexOf(' → ')].filter(x => x > 0).sort((a, b) => a - b)[0]; return (i > 0 && i <= 60 ? t.slice(0, i) : t).replace(/[‎‏]+$/g, '').trim(); };
function addShort(q) {
  q.steps.forEach((s, si) => s.options.forEach((o, oi) => { const ov = SHORT_OVR[`${q.id}:${si}:${oi}`]; o.short = { en: ov ? ov[0] : shortOf(o.text), he: ov ? ov[1] : shortOf(o.text_he) }; }));
  return q;
}
const all = [...hand, ...auto].map(q => addShort(require(R('data/src/questions-he.js')).apply(q)));

// ---------- lint ----------
const problems = [], warn = [];
const CATS = ['brady', 'tachy', 'conduction', 'ischemia', 'electrolytes', 'chambers'];
const ids = new Set();
for (const q of all) {
  if (ids.has(q.id)) problems.push('duplicate id ' + q.id); ids.add(q.id);
  if (!CATS.includes(q.category)) problems.push(`${q.id}: category ${q.category}`);
  for (const id of q.conditions) if (!C[id]) problems.push(`${q.id}: unknown condition ${id}`);
  const tryGen = (ecg, where) => { try { for (const s of [1, 2]) E.generate(Object.assign({ seed: s, conditions: ecg.c }, ecg.o || {})); } catch (e) { problems.push(`${q.id} ${where}: ECG fails: ${e.message}`); } };
  tryGen(q.ecg, 'stem');
  q.steps.forEach((s, si) => {
    if (s.ecg) tryGen(s.ecg, 'step ' + (si + 1));
    if (s.options.length !== 4) problems.push(`${q.id} step ${si + 1}: ${s.options.length} options`);
    const nc = s.options.filter(o => o.correct).length; if (nc !== 1) problems.push(`${q.id} step ${si + 1}: ${nc} correct options`);
    if (new Set(s.options.map(o => o.text)).size !== s.options.length) problems.push(`${q.id} step ${si + 1}: duplicate option text`);
    for (const lang of ['en', 'he']) if (new Set(s.options.map(o => o.short[lang])).size !== s.options.length || s.options.some(o => !o.short[lang])) problems.push(`${q.id} step ${si + 1}: short names (${lang}) are empty or not unique`);
    for (const o of s.options) {
      if (!o.why) problems.push(`${q.id} step ${si + 1} ${o.id}: no explanation`);
      if (!o.src.length && !o.external) problems.push(`${q.id} step ${si + 1} ${o.id}: no source`);
      for (const src of o.src) { const m = src.match(/^(BR|TA|AB|HS) p\.(\d+)/); if (!m || !PAGES[m[1]].has(+m[2])) problems.push(`${q.id}: source ${src} not in extracted/`); }
      if (o.cond && !C[o.cond]) problems.push(`${q.id}: option cond ${o.cond} unknown`);
    }
    if (s.kind === 'dx') { const cor = s.options.find(o => o.correct); const la = cor && cor.cond && C[cor.cond] ? (C[cor.cond].lookAlikes || []).map(l => l.id) : []; if (cor && cor.cond && !s.options.some(o => !o.correct && la.includes(o.cond))) warn.push(`${q.id} step ${si + 1}: no Atlas look-alike among distractors`); }
  });
  if (q.tier === 3 && q.steps.length < 3) problems.push(`${q.id}: tier 3 needs ≥ 3 steps`);
}
const count = (k, v) => all.filter(q => q[k] === v).length;
for (const c of CATS) if (count('category', c) < 7) problems.push(`category ${c}: ${count('category', c)} < 7`);
for (const t of [1, 2, 3]) if (count('tier', t) < 12) problems.push(`tier ${t}: ${count('tier', t)} < 12`);
if (all.length < 45) problems.push(`only ${all.length} questions`);
const covered = new Set(all.flatMap(q => q.conditions));
for (const c of index.filter(c => c.yield === 'High' && c.id !== 'normal')) if (!covered.has(c.id)) problems.push('High-yield not covered: ' + c.id);
const LECTURE = ['T2-BRADY-RUNNER', 'T3-BRADY-CAVB78', 'T3-LYTES-DIALYSIS', 'T3-ISCH-V4R', 'T3-TACHY-ADENOSINE-FLUTTER', 'T2-TACHY-AVNRT-ADENOSINE', 'T3-BRADY-ATROPINE-INFRANODAL', 'T3-TACHY-WPW-AF', 'T3-ISCH-CBL1', 'T3-ISCH-CBL2'];
for (const id of LECTURE) if (!ids.has(id)) problems.push('missing lecture vignette ' + id);

// review/new-questions-2026-12.md: every question tagged review: 'pending', for a doctor to check (stem, options, answer, explanation, source pages)
// wording the student re-check flagged in questions we did NOT edit (the doctor decides); printed under each such question in the review doc
const PROPOSED = {
  'E-BRADY-SB-ATHLETE': 'Explanation, last sentence: replace "The same rate in an 85-year-old would be pathologic." with "The same rate in an older person, or with symptoms, needs a work-up for a pathologic cause." Option 2: replace "any rate below 60 needs one" with "because the rate is in the 40s" (the current option is a straw man).',
  'E-TACHY-PVC-ABERR': '"PAC with aberrant conduction" is not one of the 54 conditions and the source reads only HS p.83 / TA p.5. If the lecture does not teach aberrancy, replace the stem with "A wide early beat with no P in front of it. What is it?" (answer: PVC; distractors: aberrant PAC, PJC, escape beat) and add the lecture page to the source.',
  'E-TACHY-PAC-MEASURE': 'Option 1: "The interval around the early beat is usually shorter than 2 normal R–R (non-compensatory pause)"; option 2: "equals 2 normal R–R (full compensatory pause), as after a PVC". Confirm the lecture states this as a rule, since a PAC can leave a nearly full pause.'
};
function writeReviewDoc() {
  const pend = all.filter(q => q.review === 'pending'), L = [];
  L.push('# New questions awaiting medical review (Dec 2026)', '',
    `${pend.length} questions, all tagged \`review: 'pending'\` in data/questions.json. Source: data/src/questions-e.js (English) and data/src/questions-he-08.js (Hebrew). Generated by \`node tools/gen-questions.js\`: do not edit by hand.`,
    'Every fact comes from the lecture notes in extracted/ (TA = tachy, BR = brady, HS = heart system, AB = abnormal); the page is shown next to each option. Please check: the answer, the explanation, and that no option states a threshold the lecture does not give. Mark a question OK or write the correction next to it.', '',
    'Edited after the student re-check of 2 Dec 2026 (wording only, still pending): FLUTTER-RATE and FLUTTER-VAR (stems no longer say sawtooth; they describe regular atrial waves at ~300/min without an isoelectric baseline), AVRT-RP (stem no longer states RP < PR; option 1 rewritten), PVC-PAUSE (the interval around the PVC equals 2 normal R–R), ANTIDROMIC-OLD (spelling "אנטידרומי"; option 4 is now "regularity excludes VT"), SB-CAUSE (distractors are now complete AV block, 2:1 block, sinus arrest; the answer is "drug effect"). SB-ATHLETE, PVC-ABERR and PAC-MEASURE are not edited: a proposed wording is printed under each.', '');
  for (const q of pend) {
    const st = q.steps[0], cor = st.options.findIndex(o => o.correct);
    L.push(`## ${q.id} (tier ${q.tier}, ${q.category}; tracing: ${q.conditions.join(', ')})`, '', `**Stem:** ${q.stem.en}`, `**Stem (he):** ${q.stem.he}`, `**Ask:** ${st.ask.en}`, '');
    st.options.forEach((o, i) => L.push(`${i + 1}. ${i === cor ? '**[ANSWER]** ' : ''}${o.text} _(${o.short.en})_ — ${o.why} — src: ${(o.src || []).join(', ') || 'external'}`));
    L.push('', `**Explanation of the answer:** ${st.options[cor].why}`, `**Source pages:** ${[...new Set(st.options.flatMap(o => o.src || []))].join(', ')}`, ...(PROPOSED[q.id] ? [`**Proposed wording (for the doctor):** ${PROPOSED[q.id]}`] : []), `**Review:** [ ] OK  [ ] needs a fix: …`, '');
  }
  fs.writeFileSync(R('review/new-questions-2026-12.md'), L.join('\n'));
  console.log('wrote review/new-questions-2026-12.md');
}
const summary = `${all.length} questions (hand ${hand.length}, auto Tier-1 ${auto.length}); tiers ${[1, 2, 3].map(t => t + ':' + count('tier', t)).join(' ')}; categories ${CATS.map(c => c + ':' + count('category', c)).join(' ')}`;
if (require.main === module) {
  console.log(summary);
  if (warn.length) console.log(warn.length + ' warnings (look-alike distractors):\n  ' + warn.join('\n  '));
  if (problems.length) { console.log(problems.length + ' problems:\n' + problems.slice(0, 50).join('\n')); process.exitCode = 1; }
  else {
    console.log('lint ok');
    if (!process.argv.includes('--check')) { fs.writeFileSync(R('data/questions.json'), JSON.stringify({ _about: 'Generated by tools/gen-questions.js from data/src/questions.js + data/conditions. Do not edit by hand.', questions: all }, null, 1) + '\n'); console.log('wrote data/questions.json'); writeReviewDoc(); }
  }
}
module.exports = { all, problems, warn };
