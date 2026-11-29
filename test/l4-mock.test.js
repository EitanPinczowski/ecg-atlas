const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const M = require('../src/ui/mock.js'), E = require('../src/engine.js'), S = require('../src/quizcore.js');
const dir = path.join(__dirname, '..', 'data', 'conditions');
const conditions = fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
const questions = require('../data/questions.json').questions;
E.registerPresets(conditions);
const ids = new Set(conditions.map(c => c.id));

test('mock exam: 10 items, vignettes and plain tracings, every tracing generates', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const items = M.buildExam({ conditions, questions }, S.rng(seed));
    assert.strictEqual(items.length, 10);
    const vig = items.filter(i => i.type === 'vig'), plain = items.filter(i => i.type === 'plain');
    assert.strictEqual(vig.length, 4);
    assert.strictEqual(new Set(vig.map(i => i.qid)).size, 4);
    assert.strictEqual(new Set(plain.map(i => i.cond)).size, 6);
    for (const p of plain) {
      assert.strictEqual(new Set(p.order).size, 4);
      assert.ok(p.order.includes(p.cond));
      p.order.forEach(id => assert.ok(ids.has(id), id));
    }
  }
});

test('every condition that can be a plain item draws an ECG', () => {
  for (const c of conditions) assert.doesNotThrow(() => E.generate({ seed: 5, conditions: [c.id] }), c.id);
});

test('exam eve starts the day before the exam and ends after it', () => {
  const at = d => new Date(d).getTime();
  assert.ok(!M.isExamEve('2026-12-13', at('2026-12-11T23:00:00')));
  assert.ok(M.isExamEve('2026-12-13', at('2026-12-12T00:30:00')));
  assert.ok(M.isExamEve('2026-12-13', at('2026-12-13T07:00:00')));
  assert.ok(!M.isExamEve('2026-12-13', at('2026-12-14T01:00:00')));
});

test('"Again" history: review grade 1, lapses, and wrong quiz answers only', () => {
  const srs = { log: [{ id: 'a', g: 1 }, { id: 'b', g: 3 }], cards: { c: { lapses: 2 }, d: { lapses: 0 } } };
  const db = { attempts: [{ qid: 'X', frac: 0 }, { qid: 'Y', frac: 1 }] };
  assert.deepStrictEqual(M.againIds(srs, db).sort(), ['a', 'c', 'q:X']);
  assert.deepStrictEqual(M.againIds(null, null), []);
});

test('high-yield sheet: every line is bilingual and sourced', () => {
  const rows = M.sheet(conditions);
  assert.ok(rows.length >= 20);
  for (const r of rows) { assert.ok(r.en && /[֐-׿]/.test(r.he), r.id); assert.ok(r.src.length, r.id + ' src'); }
  for (const r of M.RULES) assert.ok(r.en && r.he && r.src.length);
});
