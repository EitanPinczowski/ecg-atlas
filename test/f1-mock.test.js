'use strict';
// fix/f1: mock exam (C10 escaped history, C17 no second correct answer among plain-item distractors) + C20 coverage gate.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const M = require('../src/ui/mock.js');
const QC = require('../src/quizcore.js');

const ROOT = path.join(__dirname, '..');
const conditions = fs.readdirSync(path.join(ROOT, 'data/conditions')).filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/conditions', f), 'utf8')));
const questions = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/questions.json'), 'utf8')).questions;
const byId = Object.fromEntries(conditions.map(c => [c.id, c]));

test('C10: mock history from a pasted code renders as text, numbers only', () => {
  const X = '"><img src=x onerror="window.__xss=1">';
  const mem = { mock: JSON.stringify([{ t: 1, score: X, n: X }, { t: X, score: 7, n: 10 }]) }, routes = {};
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const win = {
    ECGApp: { S: { lang: 'en' }, COND: byId, esc, srcChips: () => '', examDate: () => '2026-12-13', route() {},
      store: { get: (k, d) => (k in mem ? JSON.parse(mem[k]) : d), set: (k, v) => { mem[k] = JSON.stringify(v); } } },
    ECGUI: { registerRoute: (n, r, o) => { routes[n] = Object.assign({ render: r }, o); } },
    ECG_DATA: { conditions, questions }, ECGQuizCore: QC
  };
  const ctx = vm.createContext({ window: win, document: { querySelector: () => null }, location: { hash: '' }, Math, Date, JSON, Object, Array, Set, String, Number });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/ui/mock.js'), 'utf8'), ctx);
  const el = { innerHTML: '' }; routes.mock.render(el, '');
  assert.doesNotMatch(el.innerHTML, /<img/);
  assert.match(el.innerHTML, /7\/10/);
  assert.match(el.innerHTML, /0\/0/, 'a non-number score shows as 0');
});

const FAMILY = ['stemi_antsep', 'stemi_antlat', 'stemi_ext_ant', 'hyperacute'];
test('C17: plain mock items never offer a same-family superset/subset STEMI as a "wrong" answer', () => {
  for (const id of FAMILY) {
    for (let s = 1; s <= 200; s++) {
      const d = M.distractors(byId[id], byId, QC.rng(s));
      assert.equal(d.length, 3);
      const bad = d.filter(x => FAMILY.includes(x));
      assert.deepEqual(bad, [], `${id} seed ${s}: ${bad}`);
    }
  }
  // whole exams too
  for (let s = 1; s <= 300; s++) for (const it of M.buildExam({ conditions, questions }, QC.rng(s))) {
    if (it.type !== 'plain' || !FAMILY.includes(it.cond)) continue;
    assert.deepEqual(it.order.filter(x => x !== it.cond && FAMILY.includes(x)), [], `seed ${s}`);
  }
  // other conditions are unaffected: a family member may still be a distractor elsewhere
  const others = new Set(); for (let s = 1; s <= 200; s++) M.distractors(byId.pericarditis, byId, QC.rng(s)).forEach(x => others.add(x));
  assert.ok(FAMILY.some(x => others.has(x)));
});

test('C20: the coverage gate counts src/srs.js as a core file', () => {
  const { CORE } = require('../tools/lint-coverage.js');
  for (const f of ['src/srs.js', 'src/quizcore.js', 'src/measure.js']) assert.ok(CORE.test(f), f);
  assert.ok(!CORE.test('src/ui/review.js'));
});
