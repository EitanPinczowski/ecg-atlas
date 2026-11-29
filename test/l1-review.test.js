'use strict';
// Smoke test of src/ui/review.js against a tiny fake DOM (no browser).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const conditions = fs.readdirSync(path.join(ROOT, 'data/conditions')).filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/conditions', f), 'utf8')));
const questions = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/questions.json'), 'utf8')).questions;

function setup() {
  const mem = { examDate: '"2099-01-01"' }, routes = {}; // far exam date: new cards always allowed in these tests
  const el = { innerHTML: '', clientWidth: 390, querySelector: () => null, querySelectorAll: () => [] };
  const win = {
    ECG_DATA: { conditions, questions },
    ECGApp: { S: { lang: 'en' }, CATS: [['brady', 'Brady / AV block', 'ברדי'], ['ischemia', 'Ischaemia & mimics', 'איסכמיה']], esc: s => s, theme: () => ({}), sheet: () => null, go() {},
      store: { get: (k, d) => (k in mem ? JSON.parse(mem[k]) : d), set: (k, v) => { mem[k] = JSON.stringify(v); } } },
    ECGUI: { registerRoute: (n, r, o) => { routes[n] = Object.assign({ render: r }, o); }, registerHomeCard: (id, r) => { routes['home:' + id] = r; } }
  };
  win.SRS = require('../src/srs.js');
  const ctx = vm.createContext({ window: win, location: { hash: '' }, Math, Date, JSON, Object, Array, Set, String, document: {} });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/ui/review.js'), 'utf8'), ctx);
  return { win, el, routes, mem, R: win.ECGReview };
}

test('review route registers and runs the Anki loop with undo', () => {
  const { el, routes, mem, R } = setup();
  assert.ok(routes.review && routes.review.click && routes.review.key);
  routes.review.render(el, 'hy');
  assert.match(el.innerHTML, /Show answer/);
  const k = e => routes.review.key(Object.assign({ preventDefault() {} }, e));
  k({ key: ' ' });
  assert.match(el.innerHTML, /data-g="1"/); assert.match(el.innerHTML, /Again/); assert.match(el.innerHTML, />1m</); assert.match(el.innerHTML, />10m</);
  k({ key: '3' });
  const st = JSON.parse(mem.srs);
  assert.strictEqual(st.log.length, 1); assert.strictEqual(Object.keys(st.cards).length, 1); assert.strictEqual(st.undo.length, 1);
  k({ key: 'z' });
  const st2 = JSON.parse(mem.srs);
  assert.strictEqual(st2.log.length, 0); assert.strictEqual(Object.keys(st2.cards).length, 0);
  assert.match(el.innerHTML, /Show answer/);
});

test('decks page and home card show New/Learning/Due counts', () => {
  const { el, routes } = setup();
  assert.ok(routes.decks && routes['home:l1-today']);
  routes.decks.render(el, '');
  for (const d of ['all', 'hy', 'mistakes', 'exam', 'brady', 'ischemia']) assert.match(el.innerHTML, new RegExp('#review-' + d + '"'));
  assert.match(el.innerHTML, /class="n-new">20</);
  const h = routes['home:l1-today']();
  assert.match(h, /Today's study/); assert.match(h, /#review-all/);
});

test('drill route renders 4 options and reveals after a pick', () => {
  const { win, el, routes } = setup();
  win.ECGApp.COND = Object.fromEntries(conditions.map(c => [c.id, c]));
  routes.drill.render(el, 'mobitz1');
  assert.strictEqual((el.innerHTML.match(/data-rv="dpick"/g) || []).length, 4);
  assert.ok(routes.drill.click({}, { rv: 'dpick', i: '0' }));
  assert.match(el.innerHTML, /New tracings/); assert.match(el.innerHTML, /dr-item ok/);
});

test('grade buttons go through click()', () => {
  const { el, routes, mem } = setup();
  routes.review.render(el, 'all');
  assert.ok(routes.review.click({}, { rv: 'show' }));
  assert.ok(routes.review.click({}, { rv: 'grade', g: '1' }));
  const st = JSON.parse(mem.srs), rec = Object.values(st.cards)[0];
  assert.strictEqual(rec.state, 'learning');
  assert.strictEqual(routes.review.click({}, {}), false);
});
