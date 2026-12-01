// The generated card system (src/cards.js): fidelity to the source data, coverage by exam weight, difficulty mix, Terms deck off by default.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const B = require('../src/cards.js');
const SRS = require('../src/srs.js');
const L = require('../tools/lint-content.js');

const DD = path.join(__dirname, '..', 'data');
const conditions = fs.readdirSync(path.join(DD, 'conditions')).filter(f => f.endsWith('.json')).sort().map(f => JSON.parse(fs.readFileSync(path.join(DD, 'conditions', f), 'utf8')));
const questions = JSON.parse(fs.readFileSync(path.join(DD, 'questions.json'), 'utf8')).questions;
const explain = {}; for (const f of fs.readdirSync(path.join(DD, 'explain')).filter(f => f.endsWith('.json'))) { const x = JSON.parse(fs.readFileSync(path.join(DD, 'explain', f), 'utf8')); explain[x.id] = x; }
const data = { conditions, questions, explain };
const byId = Object.fromEntries(conditions.map(c => [c.id, c]));
const all = B.buildCards(data);
const gen = all.filter(c => c.deck === 'main' && c.type !== 'quiz'); // the generated, source-built cards
const hasHe = s => /[֐-׿]/.test(s || '');
const yieldOf = c => c.examYield.level;

// ---- fidelity ----
const norm = s => String(s).replace(/\{\{c\d+::/g, '').replace(/\}\}/g, '').replace(/\s+/g, ' ').trim();
function resolve(root, p) {
  let o = root.startsWith('x:') ? explain[root.slice(2)] : byId[root]; assert.ok(o, 'unknown root ' + root);
  for (const k of p.split('.')) { o = o == null ? o : o[k]; }
  return Array.isArray(o) ? o.join(', ') : o;
}
test('fidelity: every copied field exists in the data and appears in the card text', () => {
  let n = 0;
  for (const c of gen) for (const r of c.refs) {
    const v = resolve(r.root, r.path); n++;
    assert.equal(typeof v, 'string', `${c.id}: ${r.root} ${r.path} is not a string`);
    assert.ok(norm(v).includes(norm(r.text)), `${c.id}: "${r.text}" is not in ${r.root} ${r.path}`);
    assert.ok(c[r.side][r.lang].includes(r.text), `${c.id}: ${r.side}.${r.lang} lost "${r.text}"`);
  }
  assert.ok(n > 2000, 'refs checked: ' + n);
});

test('fidelity: each back is the fixed template plus text copied from the source (nothing else)', () => {
  const names = []; conditions.forEach(c => { names.push(c.names.en, c.names.he); });
  const templates = B.templates().filter(t => t.length > 0).sort((a, b) => b.length - a.length);
  for (const c of gen) for (const lang of ['en', 'he']) {
    let rest = c.back[lang];
    for (const r of c.refs.filter(r => r.side === 'back' && r.lang === lang).sort((a, b) => b.text.length - a.text.length)) rest = rest.split(r.text).join(' ');
    for (const nm of names) rest = rest.split(nm).join(' ');
    for (const t of templates) rest = rest.split(t).join(' ');
    assert.equal(rest.replace(/[^A-Za-z֐-׿]/g, ''), '', `${c.id} back.${lang} has text that is neither template nor source: "${rest.trim().slice(0, 80)}"`);
  }
});

test('every generated card cites its source (src) or is tagged external', () => {
  for (const c of gen) assert.ok((c.src && c.src.length) || c.external === true, c.id + ' has neither src nor external');
});

test('wording lint (content rules) also passes on card text', () => {
  const items = gen.map(c => ({ where: 'card', id: c.id, value: [c.front.en, c.front.he, c.back.en, c.back.he] }));
  assert.deepEqual(L.checkWording(items), []);
});

// ---- ids, duplicates, Hebrew ----
test('card ids are unique and the ids of the kept types follow the old schemes', () => {
  assert.equal(new Set(all.map(c => c.id)).size, all.length);
  for (const c of all) {
    const re = { cloze: /^x?cloze:[^:]+:\d+$/, ecg: /^ecg:[^:]+(:[23])?$/, occl: /^occl:[^:]+$/, terr: /^terr:[^:]+:(name2leads|leads2artery)$/, quiz: /^q:/, term: /^term:[^:]+:\d+:(he2en|en2he)$/ }[c.type];
    if (re) assert.match(c.id, re);
  }
  assert.equal(all.filter(c => c.type === 'quiz').length, questions.length);
});

test('no duplicate fronts (text + picture)', () => {
  const seen = new Map();
  for (const c of gen) {
    const key = [c.front.en, c.front.he, JSON.stringify(c.image || c.gen || null)].join('|');
    assert.ok(!seen.has(key), `duplicate front: ${c.id} = ${seen.get(key)}`); seen.set(key, c.id);
  }
});

test('no card without Hebrew; the Hebrew side is a Hebrew template plus Hebrew or verbatim source text', () => {
  for (const c of gen) {
    assert.ok(c.front.he && hasHe(c.front.he), c.id + ' front has no Hebrew');
    assert.ok(c.back.he && hasHe(c.back.he), c.id + ' back has no Hebrew');
    assert.equal(typeof c.heReal, 'boolean', c.id);
  }
  // text with a real `he` source field is copied from it, never from the English field
  for (const c of gen.filter(c => c.type === 'why')) assert.ok(c.refs.filter(r => r.lang === 'he').every(r => /\.he$/.test(r.path)), c.id);
});

// ---- coverage by exam weight ----
const PLAN_SUBJECT = { tachy: 200, ischemia: 180, brady: 110, conduction: 90, chambers: 55, electrolytes: 32, ref: 16 };
const PLAN_YIELD = { High: 28 * 16, Med: 20 * 10, Low: 6 * 5 };
test('counts per subject and per yield are within 15% of the plan', () => {
  const sub = {}, yl = {}; for (const c of gen) { sub[c.cat] = (sub[c.cat] || 0) + 1; yl[c.yield] = (yl[c.yield] || 0) + 1; }
  for (const [k, n] of Object.entries(PLAN_SUBJECT)) assert.ok(Math.abs(sub[k] - n) <= 0.15 * n, `${k}: ${sub[k]} vs ${n}`);
  for (const [k, n] of Object.entries(PLAN_YIELD)) assert.ok(Math.abs(yl[k] - n) <= 0.15 * n, `${k}: ${yl[k]} vs ${n}`);
  assert.ok(Math.abs(gen.length - 678) <= 0.15 * 678, 'total ' + gen.length);
});

test('every High-yield condition has an ECG, recognize, why and manage card, and a dilemma when it has look-alikes', () => {
  for (const c of conditions.filter(c => yieldOf(c) === 'High')) {
    const mine = gen.filter(x => x.cond === c.id), has = t => mine.some(x => x.type === t);
    for (const t of ['ecg', 'recognize', 'why', 'manage']) assert.ok(has(t), `${c.id} lacks ${t}`);
    if ((c.lookAlikes || []).some(l => byId[l.id])) assert.ok(has('dilemma'), `${c.id} lacks a dilemma`);
  }
});

test('level mix per yield follows the plan (L1/L2/L3 = 4/6/6, 3/4/3, 2/2/1 per condition)', () => {
  const want = { High: [4, 6, 6], Med: [3, 4, 3], Low: [2, 2, 1] };
  for (const c of conditions) {
    const mine = gen.filter(x => x.cond === c.id), got = [1, 2, 3].map(l => mine.filter(x => x.level === l).length), w = want[yieldOf(c)];
    assert.equal(mine.length, w[0] + w[1] + w[2], `${c.id} total`);
    got.forEach((n, i) => assert.ok(Math.abs(n - w[i]) <= 2, `${c.id} level ${i + 1}: ${n} vs ${w[i]}`));
  }
  const lv = [1, 2, 3].map(l => gen.filter(x => x.level === l).length), tot = lv[0] + lv[1] + lv[2];
  assert.ok(lv[0] / tot > 0.22 && lv[0] / tot < 0.32 && lv[2] / tot > 0.3 && lv[2] / tot < 0.4, 'overall mix ' + lv);
});

test('types and picture specs: every image kind is used and carries the fields its renderer needs', () => {
  const kinds = new Set(); const need = { ecg: ['cond', 'seed'], zoom: ['cond', 'seed', 'leads'], ladder: ['cond', 'seed'], compare: ['a', 'b'], heart: ['wall'], axis: ['cond', 'seed'], ap: ['k'] };
  for (const c of gen) for (const s of [c.image, c.imageBack]) if (s) { kinds.add(s.kind); for (const k of need[s.kind] || ['!unknown kind ' + s.kind]) assert.ok(k in s && s[k] != null, `${c.id}: ${s.kind} spec lacks ${k}`); }
  for (const k of Object.keys(need)) assert.ok(kinds.has(k), 'no card uses the ' + k + ' picture');
  for (const t of ['giveaway', 'cloze', 'terr', 'lecturer', 'ecg', 'recognize', 'measure', 'vignette', 'manage', 'never', 'occl', 'zoom', 'axis', 'dilemma', 'compare', 'why', 'predict', 'trap', 'tf', 'order', 'explain', 'ladder', 'ap'])
    assert.ok(gen.some(c => c.type === t), 'no ' + t + ' card');
  // each High-yield condition has at least two seeded tracings besides the territory/axis pictures
  for (const c of conditions.filter(c => yieldOf(c) === 'High')) assert.ok(gen.filter(x => x.cond === c.id && (x.type === 'ecg' || x.type === 'compare')).length >= 2, c.id + ' has fewer than 2 tracing cards');
});

test('true/false cards only swap in a value that the data gives for a look-alike', () => {
  for (const c of gen.filter(c => c.type === 'tf' && c.truth === false)) {
    const r = c.refs.find(r => r.side === 'front' && r.root !== c.cond && /thresholds\.\d+\.value$/.test(r.path));
    assert.ok(r, c.id + ' has no swapped value'); assert.ok((byId[c.cond].lookAlikes || []).some(l => l.id === r.root), c.id + ' swaps in a condition that is not a look-alike');
  }
  assert.ok(gen.some(c => c.type === 'tf' && c.truth === true) && gen.some(c => c.type === 'tf' && c.truth === false));
});

// ---- decks ----
test('the Terms deck holds every term card and is off by default', () => {
  const terms = all.filter(c => c.type === 'term');
  assert.equal(terms.length, 654); assert.ok(terms.every(c => c.deck === 'terms' && /^term:/.test(c.id)));
  const now = new Date('2026-12-01T10:00:00').getTime(), st = {};
  for (const d of ['all', 'hy', 'brady', 'tachy', 'ischemia', 'lv1', 'lv2', 'lv3', 'ty-ecg'])
    assert.equal(SRS.deckIds(all, d, st, now).filter(id => id.startsWith('term:')).length, 0, d + ' contains term cards');
  assert.equal(SRS.deckIds(all, 'terms', st, now).length, 654);
  assert.equal(SRS.deckIds(all, 'all', st, now, { terms: true }).length, all.filter(c => !SRS.hiddenByDefault(c)).length); // with the Terms switched on: everything except the types kept out of the default queue
  assert.equal(SRS.DEFAULTS.terms, false); assert.equal(SRS.DEFAULTS.newPerDay, 40);
});

test('new-card order: level 1 before 2 before 3, High-yield first, conditions interleaved', () => {
  const ids = SRS.deckIds(all, 'all', {}, 0), by = Object.fromEntries(all.map(c => [c.id, c])), main = ids.map(i => by[i]).filter(c => c.type !== 'quiz');
  let last = 0; for (const c of main) { assert.ok(c.level >= last, 'level order broken at ' + c.id); last = c.level; }
  const first40 = main.slice(0, 40); assert.ok(first40.every(c => c.hy && c.level === 1), 'the first 40 new cards are High-yield level 1');
  assert.ok(new Set(first40.map(c => c.cond)).size >= 25, 'day 1 spreads over many conditions');
});

test('SRS.cards delegates to buildCards with the old signature', () => {
  assert.deepEqual(SRS.cards(data).map(c => c.id), all.map(c => c.id));
  assert.deepEqual(SRS.cards({}), []);
});
