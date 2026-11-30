// E2 runner: every preset's acceptance checks × N seeds at one realism (noise) level.
// FULL=1 → 200 seeds, otherwise 50. Combinations listed in e2-known.json run as `todo` (see night/state/L3.requests.md).
'use strict';
const nodeTest = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const E = require(path.join(ROOT, 'src', 'engine.js'));
const SEEDS = +(process.env.ECG_SEEDS || (process.env.FULL ? 200 : 50));
const PHASE1 = ['normal', 'mobitz1', 'af', 'lbbb', 'stemi_inf_rv', 'hyperk'];

const loadConds = () => {
  const dir = path.join(ROOT, 'data', 'conditions');
  return fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
};

// The Phase-1 criteria live inline in presets.test.js: evaluate that file with a collecting `test` to reuse them.
function phase1Checks() {
  const file = path.join(ROOT, 'test', 'presets.test.js');
  const src = fs.readFileSync(file, 'utf8')
    .replace('Array.from({ length: 50 }', `Array.from({ length: ${SEEDS} }`);
  const list = [];
  const req = id => id === 'node:test' ? { test: (name, fn) => list.push([name, fn]) }
    : id.startsWith('.') ? require(path.join(ROOT, 'test', id)) : require(id);
  new Function('require', '__dirname', src)(req, path.join(ROOT, 'test'));
  // static data tests are not seed sweeps
  return list.filter(([n]) => !/gold-schema|3D/.test(n));
}

function runLevel(noise) {
  E.registerPresets(loadConds());
  const gaps = JSON.parse(fs.readFileSync(path.join(__dirname, 'e2-known.json'), 'utf8'));
  // "<level>-full" gaps only show up beyond 50 seeds, so the default run still enforces those checks
  const known = new Set([...(gaps[noise] || []), ...(SEEDS > 50 ? gaps[noise + '-full'] || [] : [])]);
  const raw = E.generate;
  if (noise) E.generate = o => raw(Object.assign({ noise }, o));

  const test = (name, fn) => nodeTest.test(`r${noise} ${name}`, known.has(name) ? { todo: 'known gap on noisy tracings' } : {}, fn);

  const C = require(path.join(ROOT, 'test', 'checks.js'));
  for (const [id, list] of Object.entries(C)) {
    if (id === 'normal') continue; // covered by the Phase-1 normal check
    for (const [name, fn] of list) {
      test(`${id}: ${name}`, () => {
        const bad = [];
        for (let s = 1; s <= SEEDS; s++) { try { fn(s); } catch (e) { bad.push(`seed ${s}: ${e.message.split('\n')[0]}`); } }
        assert.equal(bad.length, 0, `${bad.length}/${SEEDS} failed: ${bad.slice(0, 3).join(' | ')}`);
      });
    }
  }
  for (const [name, fn] of phase1Checks()) test(`phase1 ${name}`, fn);
  nodeTest.test(`r${noise} every one of the 54 presets has a check`, () => {
    const conds = loadConds();
    assert.equal(conds.length, 54);
    for (const c of conds) assert.ok(C[c.id] || PHASE1.includes(c.id), 'no check for ' + c.id);
  });
}

module.exports = { runLevel, loadConds, SEEDS };
