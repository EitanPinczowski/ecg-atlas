/* Generator + linter for the Atlas entries.
   Input: data/src/text-*.js (hand-written teaching text, compact form) + data/src/presets.js (engine presets + acceptance).
   Fills the repetitive fields from data/conditions.index.json (names, category, yield level, look-alike links) and writes
   data/conditions/<id>.json in the gold schema (data/gold/mobitz1.json). Lints every entry (including the Phase-1 five):
   sources must be BR/TA/AB/HS p.N on a page that exists in extracted/*.md, or flagged external; links must resolve.
   Run: node tools/gen-conditions.js [--check] */
const fs = require('fs'), path = require('path');
const R = (...p) => path.join(__dirname, '..', ...p);
const index = JSON.parse(fs.readFileSync(R('data/conditions.index.json'), 'utf8')).conditions;
const IDX = Object.fromEntries(index.map(c => [c.id, c]));
const ALIAS = { pre_excited_af: 'af_wpw', paced: 'vpaced', stemi_ant: 'stemi_antlat', at: 'atrial_tach', avrt: 'avrt_ortho', vt: 'vt_mono', sinus_arrhythmia: 'normal', lv_aneurysm: 'old_mi' };
const CAT = { ref: 'ref', brady: 'brady', tachy: 'tachy', cond: 'conduction', isch: 'ischemia', lytes: 'electrolytes', chamb: 'chambers' };
const PRESETS = require(R('data/src/presets.js'));

// pages that exist per source file (from the "## p.N" / "## p.N–M" headers of the extracted notes)
const PAGES = { BR: new Set(), TA: new Set(), AB: new Set(), HS: new Set() };
for (const [tag, files] of Object.entries({ BR: ['brady.md'], TA: ['tachy.md'], AB: ['abnormal.md', 'abnormal_b.md'], HS: ['heart.md'] })) {
  for (const f of files) for (const m of fs.readFileSync(R('extracted', f), 'utf8').matchAll(/^(?:## |- )p\.(\d+)(?:[–-](\d+))?/gm)) { for (let p = +m[1]; p <= +(m[2] || m[1]); p++) PAGES[tag].add(p); }
}
PAGES.TA.add(1); PAGES.TA.add(2); // tachy.md p.1–2 headers are inline in the first block

// "BR3,5 HS78" → ['BR p.3', 'BR p.5', 'HS p.78'];  'X' → [] (external)
function S(str) {
  if (!str || str === 'X') return [];
  const out = [];
  for (const tok of String(str).split(/\s+/).filter(Boolean)) {
    const m = tok.match(/^(BR|TA|AB|HS)([\d,]+)$/); if (!m) throw new Error('bad src token ' + tok);
    for (const p of m[2].split(',')) out.push(`${m[1]} p.${p}`);
  }
  return out;
}
const ext = s => s === 'X' || /(^|\s)X$/.test(String(s || ''));
const T3 = ([en, he, src]) => { const o = { en }; if (he) o.he = he; o.src = S(src); if (ext(src) || !o.src.length) o.external = true; return o; };
const KEYS = { rate: 'rate', rhythm: 'rhythm', pPr: 'pPr', qrs: 'qrs', axis: 'axis', stT: 'stT' };
const DX = { r: 'afterRate', rh: 'afterRhythm', p: 'afterPPr', q: 'afterQrs', ax: 'afterAxis', st: 'afterStT' };

function build(id, t) {
  const ix = IDX[id]; if (!ix) throw new Error('not in index: ' + id);
  const P = PRESETS[id]; if (!P) throw new Error('no preset: ' + id);
  const leadList = s => (s || '').split('|').map(x => x.trim()).filter(Boolean);
  const e = {
    id, category: CAT[ix.cat] || ix.cat,
    names: { en: ix.en, he: ix.he, aka: t.aka || [] },
    examYield: { level: ix.yield, why: t.why },
    risk: { level: t.risk[0], en: t.risk[1], he: t.risk[2], src: S(t.risk[3]) },
    causalChain: { whatBreaks: T3(t.cc[0]), vectorEffect: T3(t.cc[1]), onPaper: T3(t.cc[2]) },
    defaultBullets: t.bul.map(T3),
    digDeeper: Object.assign({ en: t.dig[0] }, t.dig[2] ? { he: t.dig[2] } : {}, { src: S(t.dig[1]) }),
    checklist: {},
    differentialNarrowing: {},
    thresholds: t.thr.map(([name, value, src]) => Object.assign({ name, value, src: S(src) }, ext(src) ? { external: true } : {})),
    leads: { inspect: leadList(t.ld[0]), affected: leadList(t.ld[1]), reciprocal: leadList(t.ld[2]), artery: t.ld[3] || 'n/a', artery_src: S(t.ld[4]) },
    deadGiveaways: t.give.map(([name, en, src]) => Object.assign({ name, en, src: S(src) }, ext(src) ? { external: true } : {})),
    mnemonics: (t.mn || []).map(x => Array.isArray(x) ? { text: x[0], src: S(x[1]) } : { text: x, external: true }),
    clinical: { do: t.do.map(T3), neverDo: (t.no || []).map(T3), pacing: Object.assign({ rule: t.pace[0], src: S(t.pace[1]) }, ext(t.pace[1]) ? { external: true } : {}) },
    vignettes: (t.vig ? [t.vig] : []).map((v, i) => ({ id: id.toUpperCase() + '-v' + (i + 1), he: v[0], en: v[1], answer: v[2], src: S(v[3]), external: true })),
    lookAlikes: t.la.map(([lid, tell]) => ({ id: ALIAS[lid] || lid, tell })),
    interventions: Object.assign({}, t.iv, { src: S(t.iv && t.iv.src) }),
    lecturerWords: { he: t.lw[0], src: S(t.lw[1]) },
    preset: P.preset, acceptance: P.acc,
    flashcards: t.fc.map(([he, en, src]) => ({ he, en, src: S(src), note: 'Hebrew clinical term; English gloss. Page = where the concept is taught.' }))
  };
  for (const k of Object.keys(KEYS)) {
    const c = t.ck[k]; if (!c) throw new Error(id + ' checklist ' + k);
    e.checklist[k] = { finding: c[1], leads: leadList(c[2]), status: c[0] === 'A' ? 'ABNORMAL' : 'NORMAL', src: S(c[3]) };
    if (c[4]) e.checklist[k].external = [].concat(c[4]);
  }
  for (const k of Object.keys(DX)) if (t.dx[k]) e.differentialNarrowing[DX[k]] = t.dx[k].map(x => ALIAS[x] || x);
  e.differentialNarrowing.rule = t.dx.rule;
  if (t.evo) e.evolutionNote = { en: t.evo[0], src: S(t.evo[1]) };
  return e;
}

// ---------- lint ----------
const problems = [];
function lint(c) {
  const where = c.id;
  JSON.stringify(c, function (k, v) {
    if ((k === 'src' || k === 'artery_src') && Array.isArray(v)) for (const s of v) {
      const m = String(s).match(/^(BR|TA|AB|HS) p\.(\d+)/);
      if (!m) problems.push(`${where}: bad source "${s}"`); else if (!PAGES[m[1]].has(+m[2])) problems.push(`${where}: ${s} is not a page in extracted/`);
    }
    return v;
  });
  const isId = x => IDX[x] || ALIAS[x];
  for (const l of c.lookAlikes) if (!isId(l.id)) problems.push(`${where}: look-alike ${l.id} unknown`);
  for (const [k, v] of Object.entries(c.differentialNarrowing)) if (Array.isArray(v)) for (const x of v) if (!isId(x)) problems.push(`${where}: ddx ${k} ${x} unknown`);
  if (!c.flashcards || c.flashcards.length < 5 || c.flashcards.some(f => !/[֐-׿]/.test(f.he) || !f.src.length)) problems.push(`${where}: needs ≥5 Hebrew flashcards`);
  for (const k of Object.keys(KEYS)) if (!c.checklist[k]) problems.push(`${where}: checklist ${k}`);
  for (const b of c.defaultBullets) if (!b.src.length && !b.external) problems.push(`${where}: bullet without source`);
  if (!c.names.he || !c.risk || !c.preset) problems.push(`${where}: names/risk/preset`);
}

const texts = {};
for (const f of fs.readdirSync(R('data/src')).filter(f => /^text-.*\.js$/.test(f))) Object.assign(texts, require(R('data/src', f)));
const check = process.argv.includes('--check');
let wrote = 0;
for (const [id, t] of Object.entries(texts)) {
  let e; try { e = build(id, t); } catch (err) { problems.push(`${id}: ${err.message}`); continue; }
  lint(e);
  if (!check) { fs.writeFileSync(R('data/conditions', id + '.json'), JSON.stringify(e, null, 2) + '\n'); wrote++; }
}
// Phase-1 entries: normalise look-alike / ddx ids to index ids, then lint
for (const f of fs.readdirSync(R('data/conditions')).filter(f => f.endsWith('.json'))) {
  const id = f.replace('.json', ''); if (texts[id]) continue;
  const c = JSON.parse(fs.readFileSync(R('data/conditions', f), 'utf8'));
  let changed = false;
  for (const l of c.lookAlikes) if (ALIAS[l.id]) { l.id = ALIAS[l.id]; changed = true; }
  for (const [k, v] of Object.entries(c.differentialNarrowing)) if (Array.isArray(v)) c.differentialNarrowing[k] = [...new Set(v.map(x => { if (ALIAS[x]) changed = true; return ALIAS[x] || x; }))];
  if (changed && !check) fs.writeFileSync(R('data/conditions', f), JSON.stringify(c, null, 2) + '\n');
  lint(c);
}
// Hebrew look-alike lines (data/src/lookalikes-he.js): lookAlikes[].he next to the English tell; every pair must have one
{
  const HE = require(R('data/src/lookalikes-he.js')); let added = 0;
  for (const f of fs.readdirSync(R('data/conditions')).filter(f => f.endsWith('.json'))) {
    const c = JSON.parse(fs.readFileSync(R('data/conditions', f), 'utf8')); let ch = false;
    for (const l of c.lookAlikes) { const h = HE[c.id + '>' + l.id]; if (!h) { problems.push(`${c.id}: no Hebrew look-alike line for ${l.id}`); } else if (l.he !== h) { l.he = h; ch = true; added++; } }
    if (ch && !check) fs.writeFileSync(R('data/conditions', f), JSON.stringify(c, null, 2) + '\n');
  }
  if (added) console.log(`Hebrew look-alike lines ${check ? 'to add' : 'written'}: ${added}`);
}
const have = new Set(fs.readdirSync(R('data/conditions')).map(f => f.replace('.json', '')));
const missing = index.filter(c => !have.has(c.id) && !texts[c.id]).map(c => c.id);
console.log(`wrote ${wrote} entries; ${have.size} on disk; missing: ${missing.join(', ') || 'none'}`);
if (problems.length) { console.log(problems.length + ' lint problems:\n' + problems.slice(0, 40).join('\n')); process.exitCode = 1; } else console.log('lint ok');
