'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const E = require('../src/engine.js');
const conditions = fs.readdirSync(path.join(ROOT, 'data/conditions')).filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/conditions', f), 'utf8')));
if (E.registerPresets) E.registerPresets(conditions);

function setup() {
  const routes = {}, el = { innerHTML: '', clientWidth: 390, querySelector: () => null };
  const win = { ECGEngine: E, ECGApp: { S: { lang: 'en', view: 'story' }, theme: () => ({}), go() {} },
    ECGUI: { registerRoute: (n, r, o) => { routes[n] = Object.assign({ render: r }, o); } } };
  const ctx = vm.createContext({ window: win, document: { hidden: false, documentElement: { dir: 'ltr' }, addEventListener() {} },
    matchMedia: () => ({ matches: true }), requestAnimationFrame: () => 0, cancelAnimationFrame() {}, performance: { now: () => 0 }, Math, Date, JSON, Object, Array, String });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/ui/story.js'), 'utf8'), ctx);
  return { win, el, routes, ST: win.ECGStory };
}

test('mobitz1 stub frames follow the engine beat schedule', () => {
  const { ST } = setup();
  const s = ST.load('mobitz1');
  assert.ok(s && s.ecg, 'generated');
  const beats = s.ecg.beats.slice().sort((a, b) => (a.p ?? a.q) - (b.p ?? b.q));
  const blk = beats.findIndex(b => b.conducted === false);
  assert.ok(blk > 0, 'mobitz1 strip has a dropped beat');
  const [f1, f2] = s.frames;
  assert.ok(f1.t1 < beats[blk].p, 'frame 1 stops before the dropped P');
  assert.ok(f2.t1 > beats[blk].p && f2.t1 > f1.t1, 'frame 2 shows the drop');
  // PR marks in frame 1 lengthen beat by beat (Wenckebach), frame 2 marks the dropped P and a shorter PR after it
  const prs = f1.marks.map(m => m.t1 - m.t0);
  assert.ok(prs.length >= 2); for (let i = 1; i < prs.length; i++) assert.ok(prs[i] >= prs[i - 1] - 1e-6, 'PR grows');
  assert.ok(f2.marks.some(m => m.color === 'danger' && m.beat === blk));
  const after = f2.marks.find(m => m.color === 'inspect');
  assert.ok(after && after.t1 - after.t0 < prs[prs.length - 1], 'PR after the drop is shorter');
});

test('player: captions, next/prev, predict question, swipe-free keys', () => {
  const { el, routes } = setup();
  routes.story.render(el, 'mobitz1');
  assert.match(el.innerHTML, /AV node tires/); assert.match(el.innerHTML, /BR p\.3/); assert.match(el.innerHTML, /aria-live/);
  routes.story.click({}, { st: 'next' }); assert.match(el.innerHTML, /not conducted/);
  routes.story.key({ key: 'ArrowRight', preventDefault() {} }); assert.match(el.innerHTML, /Predict the next frame/);
  routes.story.click({}, { st: 'pick', i: '1' });
  assert.match(el.innerHTML, /st-opt ok/); assert.match(el.innerHTML, /st-opt bad/); assert.match(el.innerHTML, /recovered/);
  routes.story.click({}, { st: 'prev' }); assert.match(el.innerHTML, /not conducted/);
  routes.story.render(el, 'nope_x'); assert.match(el.innerHTML, /No story/);
});

test('resolve: explicit time window and missing beats are safe', () => {
  const { ST } = setup();
  assert.strictEqual(JSON.stringify(ST.resolve({ upto: { t: 3 } }, [])), JSON.stringify({ t1: 3, marks: [] }));
  assert.strictEqual(ST.resolve({ upto: { beat: 'blocked', at: 'p' }, marks: [{ beat: 'blocked', what: 'p' }] }, [{ p: 0.2, q: 0.36 }]).marks.length, 0);
});
