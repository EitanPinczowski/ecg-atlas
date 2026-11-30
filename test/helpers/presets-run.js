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
  if (noise) return noiseLevel(noise);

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

// Realism > 0. The app draws the noisy tracing but measures, explains and grades the CLEAN one (src/ui/app.js gen():
// `meas = M.measure(clean)`), and the quiz never adds noise. So at realism > 0 the acceptance checks are not re-run on the
// noisy signal (r0 already gates them on the clean twin); instead every preset × seed must show that noise is cosmetic:
// the same beats and rhythm as the clean tracing, finite samples, and noise small next to the complexes.
const MAX_NOISE_RATIO = 0.35; // largest |noisy − clean| ÷ largest |clean| in II, V2, V5 (measured worst case ≈ 0.23, VF at realism 1)
function noiseLevel(noise) {
  const conds = loadConds();
  for (const c of conds) {
    nodeTest.test(`r${noise} ${c.id}: noise is cosmetic (same beats and rhythm, bounded amplitude)`, () => {
      const bad = [];
      for (let s = 1; s <= SEEDS; s++) {
        const o = { seed: s, conditions: [{ id: c.id }] }, a = E.generate(o), b = E.generate(Object.assign({ noise }, o));
        if (JSON.stringify(a.beats) !== JSON.stringify(b.beats) || JSON.stringify(a.rhythm) !== JSON.stringify(b.rhythm)) { bad.push(`seed ${s}: beats/rhythm changed`); continue; }
        let peak = 0, diff = 0;
        for (const L of ['II', 'V2', 'V5']) {
          const A = a.leads[L], B = b.leads[L];
          if (!A || !B || A.length !== B.length) { bad.push(`seed ${s}: lead ${L} missing`); break; }
          for (let i = 0; i < A.length; i++) { if (!Number.isFinite(B[i])) { bad.push(`seed ${s}: non-finite sample in ${L}`); break; } peak = Math.max(peak, Math.abs(A[i])); diff = Math.max(diff, Math.abs(A[i] - B[i])); }
        }
        if (diff === 0) bad.push(`seed ${s}: no noise added`);
        else if (diff / Math.max(peak, 0.05) > MAX_NOISE_RATIO) bad.push(`seed ${s}: noise ${(diff / peak).toFixed(2)} of peak`);
      }
      assert.equal(bad.length, 0, `${bad.length}/${SEEDS} failed: ${bad.slice(0, 3).join(' | ')}`);
    });
  }
  nodeTest.test(`r${noise} the app measures the clean tracing, not the noisy one`, () => {
    const app = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'app.js'), 'utf8');
    assert.match(app, /meas = M\.measure\(clean\b/);
  });
}

module.exports = { runLevel, loadConds, SEEDS };
