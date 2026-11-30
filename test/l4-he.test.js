const test = require('node:test'), assert = require('node:assert');
const { HE, apply } = require('../data/src/questions-he.js');
const all = require('../data/questions.json').questions;
const heb = s => typeof s === 'string' && /[֐-׿]/.test(s);
const byId = new Map(all.map(q => [q.id, q]));

test('every Hebrew entry matches its question shape', () => {
  for (const [id, t] of Object.entries(HE)) {
    const q = byId.get(id);
    assert.ok(q, 'unknown question id ' + id);
    assert.deepStrictEqual(t.o.map(s => s.length), q.steps.map(s => s.options.length), id + ' options');
    assert.strictEqual(t.h.length, q.hints.length, id + ' hints');
    const m = q.management;
    if (m && !m.doHe) assert.strictEqual((t.do || []).length, m.do.length, id + ' do');
    if (m && !m.neverDoHe) assert.strictEqual((t.no || []).length, m.neverDo.length, id + ' never');
  }
});

test('translated questions have Hebrew for every displayed field', () => {
  for (const id of Object.keys(HE)) {
    const q = apply(structuredClone(byId.get(id)));
    assert.ok(heb(q.stem.he), id + ' stem');
    for (const s of q.steps) {
      assert.ok(heb(s.ask.he), id + ' ask');
      // option text may be a bare Latin medical term; the explanation must be Hebrew
      for (const o of s.options) { assert.ok(o.text_he, id + ' text'); assert.ok(heb(o.why_he), `${id} why: ${o.why_he}`); }
    }
    for (const h of q.hints) assert.ok(heb(h.he), id + ' hint');
    for (const c of q.chain || []) assert.ok(heb(c.he), id + ' chain');
    if (q.management) {
      assert.strictEqual(q.management.doHe.length, q.management.do.length, id + ' doHe');
      assert.strictEqual(q.management.neverDoHe.length, q.management.neverDo.length, id + ' neverDoHe');
    }
  }
});

const missing = all.filter(q => !HE[q.id]);
test(`coverage: ${all.length - missing.length}/${all.length} questions have Hebrew`, { todo: missing.length ? missing.length + ' left' : false }, () => {
  assert.strictEqual(missing.length, 0, missing.map(q => q.id).join(' '));
});
