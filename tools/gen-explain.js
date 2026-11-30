#!/usr/bin/env node
'use strict';
/*
 * Builds data/explain/<id>.json.
 * quick / exam (and their src) are pre-filled from data/conditions/<id>.json on every run.
 * exam.en and exam.he say the same thing: the on-paper chain plus the sourced thresholds; the Hebrew threshold
 * text comes from the threshold's own `he`, else from data/src/thresholds-he.js (keyed by the English "name: value").
 * analogy / deep / trap / story / predict / cloze are hand-written and preserved.
 *
 *   node tools/gen-explain.js                     refresh the pre-filled fields of existing files
 *   node tools/gen-explain.js --merge batch.json  merge hand-written {id: {...}} and (re)write those files
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const COND = path.join(ROOT, 'data', 'conditions');
const OUT = path.join(ROOT, 'data', 'explain');
const HAND = ['analogy', 'deep', 'trap', 'story', 'predict', 'cloze'];

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const uniq = (a) => [...new Set(a)];
const THR_HE = require(path.join(ROOT, 'data', 'src', 'thresholds-he.js'));
const missingHe = new Set();
const thrKey = (t) => `${t.name}: ${t.value}`;
function thrHe(t) {
  if (t.he) return t.he;
  const k = thrKey(t);
  if (THR_HE[k]) return THR_HE[k];
  missingHe.add(k);
  return k;
}

function prefill(c) {
  const bullets = c.defaultBullets.slice(0, 3);
  const quick = {
    he: bullets.map((b) => b.he),
    en: bullets.map((b) => b.en),
    src: uniq(bullets.flatMap((b) => b.src || []))
  };
  const paper = c.causalChain.onPaper;
  const thr = c.thresholds.filter((t) => t.src && t.src.length);
  const list = thr.map(thrKey).join('; ');
  const listHe = thr.map(thrHe).join('; ');
  const exam = {
    he: paper.he + (listHe ? `\nערכי סף: ${listHe}` : ''),
    en: paper.en + (list ? `\nThresholds: ${list}` : ''),
    src: uniq([...(paper.src || []), ...thr.flatMap((t) => t.src)])
  };
  for (const s of [quick, exam]) if (!s.src.length) s.external = true;
  return { quick, exam };
}

function build(id, hand) {
  const c = readJson(path.join(COND, id + '.json'));
  const file = path.join(OUT, id + '.json');
  const prev = fs.existsSync(file) ? readJson(file) : {};
  const merged = Object.assign({}, prev, hand);
  const { quick, exam } = prefill(c);
  const out = { id, analogy: merged.analogy, quick, exam };
  for (const k of HAND.slice(1)) if (merged[k] !== undefined) out[k] = merged[k];
  fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
}

function main(argv) {
  fs.mkdirSync(OUT, { recursive: true });
  const i = argv.indexOf('--merge');
  const batch = i >= 0 ? readJson(argv[i + 1]) : {};
  const ids = i >= 0
    ? Object.keys(batch)
    : fs.readdirSync(OUT).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  for (const id of ids) build(id, batch[id] || {});
  console.log(`gen-explain: ${ids.length} file(s) written`);
  if (missingHe.size) {
    console.warn(`gen-explain: ${missingHe.size} threshold(s) have no Hebrew text; add them to data/src/thresholds-he.js:\n  ` + [...missingHe].join('\n  '));
    process.exitCode = 1;
  }
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { prefill, THR_HE, thrKey };
