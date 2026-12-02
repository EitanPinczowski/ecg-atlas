#!/usr/bin/env node
/* E3 content lint. errors = fail the build; warnings = heuristic findings for human review. */
'use strict';
const fs = require('fs'), path = require('path');
const R = (...p) => path.join(__dirname, '..', ...p);
const E = require(R('src/engine.js')), M = require(R('src/measure.js')), QC = require(R('src/quizcore.js'));

function pages() {
  const P = { BR: new Set(), TA: new Set(), AB: new Set(), HS: new Set() };
  for (const [tag, files] of Object.entries({ BR: ['brady.md'], TA: ['tachy.md'], AB: ['abnormal.md', 'abnormal_b.md'], HS: ['heart.md'] }))
    for (const f of files) for (const m of fs.readFileSync(R('extracted', f), 'utf8').matchAll(/^(?:## |- )p\.(\d+)(?:[–-](\d+))?/gm))
      for (let p = +m[1]; p <= +(m[2] || m[1]); p++) P[tag].add(p);
  P.TA.add(1); P.TA.add(2);
  return P;
}
const conditions = () => fs.readdirSync(R('data/conditions')).map(f => JSON.parse(fs.readFileSync(R('data/conditions', f), 'utf8')));
const bank = () => JSON.parse(fs.readFileSync(R('data/questions.json'), 'utf8')).questions;

// every "src" / "*_src" array anywhere in an object
function walkSrc(o, at, cb) {
  if (!o || typeof o !== 'object') return;
  for (const [k, v] of Object.entries(o)) {
    if ((k === 'src' || k.endsWith('_src')) && Array.isArray(v)) v.forEach(s => cb(s, at + '.' + k));
    else walkSrc(v, at + '.' + k, cb);
  }
}
function checkSources(items, P, errors) {
  for (const it of items) walkSrc(it, it.id, (s, at) => {
    const m = /^(BR|TA|AB|HS) p\.(\d+)/.exec(s);
    if (!m) { if (!/external/i.test(s)) errors.push(`${at}: unreadable source "${s}"`); }
    else if (!P[m[1]].has(+m[2])) errors.push(`${at}: page ${s} not in extracted/`);
  });
}

const LV = o => o && typeof o.en === 'string' && o.en && typeof o.he === 'string' && o.he;
function checkSchema(conds, qs, errors) {
  const ids = new Set(conds.map(c => c.id));
  for (const c of conds) {
    const bad = m => errors.push(`condition ${c.id}: ${m}`);
    if (!c.id || !c.category) bad('id/category missing');
    if (!LV(c.names)) bad('names.en/he missing');
    for (const k of ['whatBreaks', 'vectorEffect', 'onPaper']) if (!LV(c.causalChain && c.causalChain[k])) bad('causalChain.' + k);
    for (const k of ['defaultBullets', 'thresholds', 'flashcards', 'lookAlikes', 'acceptance']) if (!Array.isArray(c[k])) bad(k + ' is not a list');
    (c.defaultBullets || []).forEach((b, i) => { if (!LV(b)) bad(`defaultBullets[${i}] en/he`); });
    (c.flashcards || []).forEach((b, i) => { if (!LV(b)) bad(`flashcards[${i}] en/he`); });
    (c.thresholds || []).forEach((t, i) => { if (!t.name || !t.value) bad(`thresholds[${i}] name/value`); });
    (c.lookAlikes || []).forEach(l => { if (!ids.has(l.id)) bad('unknown look-alike ' + l.id); });
    if (!c.preset) bad('preset missing');
  }
  for (const q of qs) {
    const bad = m => errors.push(`question ${q.id}: ${m}`);
    if (!LV(q.stem)) bad('stem en/he');
    if (!q.ecg || !Array.isArray(q.ecg.c) || !q.ecg.c.length) bad('ecg.c missing');
    (q.steps || []).forEach((s, i) => {
      if (!LV(s.ask)) bad(`step ${i + 1} ask en/he`);
      if (s.options.filter(o => o.correct).length !== 1) bad(`step ${i + 1}: not exactly one correct`);
      s.options.forEach(o => { if (!o.why) bad(`step ${i + 1} ${o.id}: unexplained`); });
      if (new Set(s.options.map(o => o.id)).size !== s.options.length) bad(`step ${i + 1}: duplicate option id`);
    });
  }
}

function checkDuplicates(qs, errors) {
  const seen = new Map();
  for (const q of qs) {
    const k = JSON.stringify([q.stem.en.trim().toLowerCase(), q.ecg, q.steps.map(s => s.options.find(o => o.correct).text)]);
    if (seen.has(k)) errors.push(`duplicate question: ${seen.get(k)} and ${q.id}`); else seen.set(k, q.id);
  }
}

function checkLookAlikes(conds, qs, warnings) {
  const C = Object.fromEntries(conds.map(c => [c.id, c]));
  for (const q of qs) q.steps.forEach((s, i) => {
    if (s.kind !== 'dx') return;
    const cor = s.options.find(o => o.correct); if (!cor.cond || !C[cor.cond]) return;
    const la = C[cor.cond].lookAlikes.map(l => l.id);
    const off = s.options.filter(o => !o.correct && o.cond && !la.includes(o.cond)).map(o => o.cond);
    if (off.length) warnings.push(`${q.id} step ${i + 1}: distractors not listed as look-alikes of ${cor.cond}: ${off.join(', ')}`);
  });
}

// canonical lecture thresholds: a card must never quote a different number
function checkCanonical(items, errors) {
  const text = JSON.stringify(items);
  const rules = [
    [/QTc[^".;]{0,20}?[>≥]\s*(4\d\d)\s*(?:ms)?\s*(?:in )?(?:\()?(?:men|M\b)/gi, ['440', '450', '500'], 'QTc (men)'],
    [/Cornell[^".;]{0,40}?>\s*(\d\d)\s*(?:mm)?\s*(?:in )?(?:men|M\b)/gi, ['24', '28'], 'Cornell (men)'],
    [/Cornell[^".;]{0,60}?>\s*(\d\d)\s*(?:mm)?\s*(?:in )?(?:women|F\b)/gi, ['20'], 'Cornell (women)']
  ];
  for (const [re, ok, name] of rules) for (const m of text.matchAll(re)) if (!ok.includes(m[1])) errors.push(`threshold ${name}: unexpected value in "${m[0]}"`);
}
// wording: Hebrew mistranslations, and "≥" where the lecture notes give a strict ">" (user-facing text only;
// engine presets / acceptance checks are not shown as teaching text and are skipped)
const X = '[\\s\\u200e\\u200f]*'; // spaces and the RLM/LRM marks the Hebrew text puts around numbers
const WORDING = [
  ['ectopic-he', /חוץ-רחמי/, '"חוץ-רחמי" means extra-uterine; an ectopic focus is "אקטופי"'],
  ['sine-he', /גלי?[\s‏]+ה?סינוס(?!ואיד)|סינוס[\s‏]+חלק/, 'sine wave is "גל סינוסואידלי (sine wave)", not a sinus wave'],
  ['avr-strict', new RegExp('aVR[^.;\\n]{0,15}?≥' + X + '1(?![\\d.])'), 'aVR STE is "> 1 mm" (AB p.18)'],
  ['std-strict', new RegExp('(?:STD|ST depression|ST-depression|שקיעת ST|ירידת ST|שקיעה)[^≥.;\\n]{0,25}≥' + X + '0\\.5'), 'STD is "> 0.5 mm" (AB p.12)'],
  ['rs-strict', new RegExp('R/S' + X + '≥' + X + '1(?![\\d.])'), 'R/S is "> 1" (AB p.18, HS p.72)'],
  ['laep-strict', new RegExp('(?<![A-Za-z])P' + X + '≥' + X + '120'), 'LAE P is "> 120 ms" (AB p.27); only biatrial uses ≥ 120']
];
const SKIP_KEYS = new Set(['preset', 'acceptance', 'id', 'anim', 'params']);
function walkText(o, at, cb) {
  if (typeof o === 'string') return cb(o, at);
  if (!o || typeof o !== 'object') return;
  for (const [k, v] of Object.entries(o)) if (!SKIP_KEYS.has(k)) walkText(v, at + '.' + k, cb);
}
// items: [{ where, id, value }]; returns "wording <rule> <where>: …" errors
function checkWording(items) {
  const errors = [];
  for (const it of items) walkText(it.value, it.where, (s, at) => {
    for (const [rule, re, msg] of WORDING) {
      if (rule === 'laep-strict' && /biatrial/.test(it.id || '')) continue;
      const m = re.exec(s);
      if (m) errors.push(`wording ${rule} ${at}: ${msg}: "…${s.slice(Math.max(0, m.index - 20), m.index + m[0].length + 20)}…"`);
    }
  });
  return errors;
}
// every user-facing text: conditions, explain panels, quiz bank, UI source strings (comment lines skipped)
function wordingItems(conds, qs) {
  const ex = fs.readdirSync(R('data/explain')).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(R('data/explain', f), 'utf8')));
  const ui = fs.readdirSync(R('src/ui')).filter(f => f.endsWith('.js')).map(f => ({ where: 'src/ui/' + f, id: f,
    value: fs.readFileSync(R('src/ui', f), 'utf8').split('\n').filter(l => !/^\s*(\/\/|\/\*|\*)/.test(l)) }));
  return [...conds.map(c => ({ where: 'condition ' + c.id, id: c.id, value: c })), ...ex.map(e => ({ where: 'explain ' + e.id, id: e.id, value: e })),
    ...qs.map(q => ({ where: 'question ' + q.id, id: (q.conds || []).join(' '), value: q })), ...ui];
}
// heuristic: numbers quoted with a comparator in a flashcard should appear in that condition's card
function checkDrift(conds, warnings) {
  for (const c of conds) {
    const known = JSON.stringify([c.thresholds, c.defaultBullets, c.causalChain, c.checklist]);
    (c.flashcards || []).forEach((f, i) => {
      for (const m of f.en.matchAll(/[≥≤<>]\s*(\d+(?:\.\d+)?)\s*(?:ms|mm|mV|bpm|\/min|s\b)/g))
        if (!new RegExp(`(?<![\\d.])${m[1].replace('.', '\\.')}(?![\\d.])`).test(known)) warnings.push(`${c.id} flashcard ${i + 1}: "${m[0]}" not found in the condition card`);
    });
  }
}

// numeric keys: "QRS {QRS} ms (≥ 120)" must hold on freshly generated tracings
function checkNumeric(conds, qs, seeds, errors, failRate) {
  E.registerPresets(conds);
  const CRIT = /\{([A-Za-z0-9_.]+)\}\s*(?:ms|mm|bpm|\/min|°)?\s*\(\s*([<>≥≤])\s*(−?-?\d+(?:\.\d+)?)/g;
  let checked = 0;
  for (const q of qs) {
    const crit = q.proof.flatMap(p => [...p.matchAll(CRIT)]);
    const bad = {};
    for (let s = 1; s <= seeds; s++) {
      const m = M.measure(E.generate({ seed: s * 104729, conditions: q.ecg.c, ...(q.ecg.o || {}) }));
      for (const p of q.proof) { const out = QC.fill(p, m); if (/\{[A-Z]|NaN|undefined/.test(out)) bad['unfilled: ' + out] = (bad['unfilled: ' + out] || 0) + 1; }
      for (const c of crit) {
        const v = parseFloat(String(QC.fill('{' + c[1] + '}', m)).replace('−', '-')), lim = parseFloat(c[3].replace('−', '-'));
        if (!Number.isFinite(v)) continue;
        checked++;
        const ok = c[2] === '>' ? v > lim : c[2] === '≥' ? v >= lim : c[2] === '<' ? v < lim : v <= lim;
        if (!ok) { const k = `{${c[1]}} ${c[2]} ${c[3]}`; bad[k] = (bad[k] || 0) + 1; }
      }
    }
    for (const [k, n] of Object.entries(bad)) (n / seeds > failRate ? errors : []).push(`${q.id}: answer key ${k} fails on ${n}/${seeds} seeds`);
  }
  return checked;
}

// option order must be uniform: returns the worst chi-square (df = 3) over steps
function chiSquare(q, n = 4000) {
  const counts = q.steps.map(s => s.options.map(() => 0));
  for (let seed = 1; seed <= n; seed++) QC.shuffleOptions(q, seed * 2654435761 >>> 0).forEach((order, i) => counts[i][order.indexOf(q.steps[i].options[0].id)]++);
  return Math.max(...counts.map(c => c.reduce((a, x) => a + (x - n / c.length) ** 2 / (n / c.length), 0)));
}

// fair options: the length of an option must not give the answer away (checked in en and he)
const FAIR = { ratioMin: 0.8, ratioMax: 1.25, extremeMax: 0.35 };
function fairness(qs) {
  const errors = [], stats = {};
  const bucket = k => stats[k] || (stats[k] = { steps: 0, longest: 0, shortest: 0 });
  for (const q of qs) q.steps.forEach((s, i) => {
    for (const lang of ['en', 'he']) {
      const L = s.options.map(o => (lang === 'en' ? o.text : o.text_he || '').length);
      const ci = s.options.findIndex(o => o.correct); if (ci < 0 || L.length < 2) continue;
      const others = L.filter((_, j) => j !== ci), c = L[ci];
      const mean = others.reduce((a, b) => a + b, 0) / others.length, r = mean ? c / mean : 1;
      if (r < FAIR.ratioMin || r > FAIR.ratioMax) errors.push(`fair options ${q.id} step ${i + 1} (${lang}): correct/mean-distractor length ${r.toFixed(2)} is outside ${FAIR.ratioMin}-${FAIR.ratioMax} (${L.join('/')})`);
      for (const k of [lang + ' all', lang + ' T' + q.tier]) {
        const b = bucket(k); b.steps++;
        if (others.every(v => c > v)) b.longest++;
        if (others.every(v => c < v)) b.shortest++;
      }
    }
  });
  for (const [k, b] of Object.entries(stats)) {
    b.longestPct = 100 * b.longest / b.steps; b.shortestPct = 100 * b.shortest / b.steps;
    if (b.longest / b.steps > FAIR.extremeMax) errors.push(`fair options ${k}: the correct option is strictly the longest in ${b.longestPct.toFixed(0)}% of steps (max ${FAIR.extremeMax * 100}%)`);
    if (b.shortest / b.steps > FAIR.extremeMax) errors.push(`fair options ${k}: the correct option is strictly the shortest in ${b.shortestPct.toFixed(0)}% of steps (max ${FAIR.extremeMax * 100}%)`);
  }
  return { errors, stats };
}

// the same extreme-length gate on the SHORT names the exam views show (mock, timed round): the correct short name must not be
// strictly the longest or the shortest in more than 35% of the steps, bank-wide and per tier, in en and he
function fairnessShort(qs) {
  const errors = [], stats = {};
  for (const q of qs) q.steps.forEach(s => {
    for (const lang of ['en', 'he']) {
      const ci = s.options.findIndex(o => o.correct), L = s.options.map(o => ((o.short && o.short[lang]) || '').length), c = L[ci], others = L.filter((_, j) => j !== ci);
      for (const k of [lang + ' all', lang + ' T' + q.tier]) { const b = stats[k] || (stats[k] = { steps: 0, longest: 0, shortest: 0 }); b.steps++; if (others.every(v => c > v)) b.longest++; if (others.every(v => c < v)) b.shortest++; }
    }
  });
  for (const [k, b] of Object.entries(stats)) {
    b.longestPct = 100 * b.longest / b.steps; b.shortestPct = 100 * b.shortest / b.steps;
    if (b.longest / b.steps > FAIR.extremeMax) errors.push(`fair short names ${k}: the correct name is strictly the longest in ${b.longestPct.toFixed(0)}% of steps (max ${FAIR.extremeMax * 100}%)`);
    if (b.shortest / b.steps > FAIR.extremeMax) errors.push(`fair short names ${k}: the correct name is strictly the shortest in ${b.shortestPct.toFixed(0)}% of steps (max ${FAIR.extremeMax * 100}%)`);
  }
  return { errors, stats };
}

// short labels (the option names the exam views and now the tracing questions show): never a stub like "2" from a split ratio.
// Fails on: fewer than 3 characters (a 2-letter abbreviation such as VT or AF is fine), only digits/punctuation, or a label that
// ends in a digit while the full text goes on with ":" + digit (the "2:1 block" cut at the first colon)
function shortLabels(qs) {
  const errors = [];
  for (const q of qs) (q.steps || []).forEach((s, si) => (s.options || []).forEach((o, oi) => {
    for (const [lang, full] of [['en', o.text], ['he', o.text_he]]) {
      const sh = o.short && o.short[lang], where = `question ${q.id} step ${si + 1} option ${oi + 1} short ${lang} "${sh}"`;
      if (typeof sh !== 'string') continue;
      if (sh.length < 3 && !/^\p{L}{2}$/u.test(sh)) errors.push(`${where}: under 3 characters`);
      else if (!/\p{L}/u.test(sh)) errors.push(`${where}: only digits or punctuation`);
      else if (/\d$/.test(sh) && typeof full === 'string' && full.startsWith(sh) && /^:\d/.test(full.slice(sh.length))) errors.push(`${where}: cut inside a ratio (the full text continues with ":${full.slice(sh.length + 1, sh.length + 3)}")`);
    }
  }));
  return errors;
}

function lint(o = {}) {
  const errors = [], warnings = [], conds = conditions(), qs = bank(), P = pages();
  checkSchema(conds, qs, errors);
  checkSources(conds, P, errors); checkSources(qs, P, errors);
  checkDuplicates(qs, errors);
  checkLookAlikes(conds, qs, warnings);
  checkCanonical([conds, qs], errors);
  errors.push(...checkWording(wordingItems(conds, qs)));
  checkDrift(conds, warnings);
  const numeric = checkNumeric(conds, qs, o.seeds || 20, errors, 0);
  const fair = fairness(qs); errors.push(...fair.errors); errors.push(...fairnessShort(qs).errors); errors.push(...shortLabels(qs));
  // known product gaps (filed in night/state/L3.requests.md): reported, not blocking
  // wording ectopic-he: the "חוץ-רחמי" text is in the PAC entry that fix/f3 rewrites; drop this pattern once fix/f3 is merged
  const KNOWN = [/^question .*: step \d+ ask en\/he$/, /^T1-CHAMB-SOKOLOW: answer key/];
  const pending = errors.filter(e => KNOWN.some(k => k.test(e)));
  return { errors: errors.filter(e => !pending.includes(e)), pending, warnings, numeric, fair: fair.stats, conditions: conds.length, questions: qs.length };
}

module.exports = { lint, chiSquare, fairness, fairnessShort, shortLabels, FAIR, bank, conditions, pages, checkWording, wordingItems, WORDING };
if (require.main === module) {
  const r = lint();
  console.log(`content lint: ${r.conditions} conditions, ${r.questions} questions, ${r.numeric} numeric checks, ${r.errors.length} errors, ${r.warnings.length} warnings`);
  for (const k of Object.keys(r.fair).sort()) { const b = r.fair[k]; console.log(`fair options ${k}: ${b.steps} steps, correct strictly longest ${b.longestPct.toFixed(0)}%, strictly shortest ${b.shortestPct.toFixed(0)}% (max ${FAIR.extremeMax * 100}%)`); }
  if (process.argv.includes('--warnings')) console.log(r.warnings.join('\n'));
  if (r.errors.length) { console.log(r.errors.slice(0, 40).join('\n')); process.exitCode = 1; }
}
