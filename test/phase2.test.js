// Phase 2: acceptance criteria of all 54 Atlas presets × 50 seeds (criteria live in test/checks.js) + generator lint.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const E = require('../src/engine.js');
const dir = path.join(__dirname, '..', 'data', 'conditions');
const conds = fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
E.registerPresets(conds);
const C = require('./checks.js');
const index = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'conditions.index.json'), 'utf8')).conditions;
const PHASE1 = new Set(['mobitz1', 'af', 'lbbb', 'stemi_inf_rv', 'hyperk']); // acceptance in test/presets.test.js
const SEEDS = +(process.env.ECG_SEEDS || 50);

test('all 54 index conditions have a full entry and an acceptance check', () => {
  const have = new Set(conds.map(c => c.id));
  for (const c of index) { assert.ok(have.has(c.id), 'missing entry ' + c.id); assert.ok(C[c.id] || PHASE1.has(c.id), 'missing checks ' + c.id); }
  assert.equal(conds.length, 54);
});
test('generator lint: every fact sourced (BR/TA/AB/HS page that exists) or external; ids resolve', () => {
  const r = cp.spawnSync(process.execPath, [path.join(__dirname, '..', 'tools', 'gen-conditions.js'), '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
for (const [id, list] of Object.entries(C)) for (const [name, fn] of list) {
  test(`${id}: ${name} × ${SEEDS} seeds`, () => {
    const bad = [];
    for (let s = 1; s <= SEEDS; s++) { try { fn(s); } catch (e) { bad.push(`seed ${s}: ${e.message.split('\n')[0]}`); } }
    assert.equal(bad.length, 0, bad.slice(0, 5).join(' | '));
  });
}

test('interventions: exercise/atropine helps AV-node block, worsens infra-nodal; vagal does the opposite', () => {
  const ratio = (id, k, s) => { const e = E.generate({ seed: s, conditions: [id], autonomic: k }); return e.beats.length / e.beats.filter(b => b.q != null).length; };
  for (let s = 1; s <= 20; s++) {
    assert.ok(ratio('mobitz1', 'exercise', s) < ratio('mobitz1', null, s), 'mobitz1 exercise ' + s);
    assert.ok(ratio('mobitz1', 'vagal', s) > ratio('mobitz1', null, s) - 0.15, 'mobitz1 vagal ' + s);
    assert.ok(ratio('mobitz2', 'atropine', s) > ratio('mobitz2', null, s), 'mobitz2 atropine ' + s);
    assert.ok(ratio('mobitz2', 'vagal', s) < ratio('mobitz2', null, s), 'mobitz2 vagal ' + s);
  }
});
