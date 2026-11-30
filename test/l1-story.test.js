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

test('tap-to-explain: P, PR, QRS/delta, ST, T/QTc, TP from the measured tracing', () => {
  const { ST } = setup();
  const M = require('../src/measure.js');
  const g = E.generate({ seed: 3, conditions: [{ id: 'avb1' }] }), m = M.measure(g, { sex: 'F' });
  const b = m.beats.find(x => x.pOn != null && x.on > 1);
  const at = t => ST.explainAt(m, 'II', t, { sex: 'F' });
  assert.strictEqual(at(b.pOn + 0.03).key, 'p');
  const pr = at(b.on - 0.01); assert.strictEqual(pr.key, 'pr'); assert.match(pr.value, /ms/); assert.ok(pr.abnormal, '1st-degree block → long PR'); assert.match(pr.meaning.en, /Long PR/);
  assert.ok(pr.src.includes('BR p.2'));
  assert.strictEqual(at((b.on + b.off) / 2).key, 'qrs');
  assert.strictEqual(at(b.off + 0.03).key, 'st');
  const t = at((b.off + 0.1 + b.tEnd) / 2); assert.strictEqual(t.key, 't'); assert.match(t.normal, /460/);
  assert.strictEqual(at(b.tEnd + 0.05).key, 'tp');
  // WPW: short PR + wide QRS → delta wave, cites TA p.7
  const w = M.measure(E.generate({ seed: 3, conditions: [{ id: 'wpw' }] })), wb = w.beats[1];
  const d = ST.explainAt(w, 'II', (wb.on + wb.off) / 2); assert.strictEqual(d.key, 'delta'); assert.ok(d.src.includes('TA p.7'));
  // STE threshold 2 mm in V2–V3, 1 mm elsewhere
  const fake = { beats: [{ on: 1, off: 1.1, tEnd: 1.4, t: 1, qrs: 90, pr: 160, pOn: 0.84, lead: { V2: { st: 0.15 }, I: { st: 0.15 } } }], qtc: 400, hr: 70 };
  assert.ok(!ST.explainAt(fake, 'V2', 1.12).abnormal); assert.ok(ST.explainAt(fake, 'I', 1.12).abnormal);
  // STD flagged beyond 0.5 mm (AB p.12), cites AB p.11–12; TP bubble cites AB p.10 + HS p.41
  const dep = v => ({ beats: [{ on: 1, off: 1.1, tEnd: 1.4, t: 1, qrs: 90, pr: 160, pOn: 0.84, lead: { II: { st: v } } }], qtc: 400, hr: 70 });
  assert.ok(ST.explainAt(dep(-0.06), 'II', 1.12).abnormal); assert.ok(!ST.explainAt(dep(-0.05), 'II', 1.12).abnormal);
  assert.deepStrictEqual([...ST.explainAt(dep(-0.06), 'II', 1.12).src], ['AB p.11', 'AB p.12']);
  assert.deepStrictEqual([...ST.explainAt(dep(0), 'II', 1.6).src], ['AB p.10', 'HS p.41']);
  assert.strictEqual(ST.explainAt({ beats: [] }, 'II', 1), null);
});

test('F7 replay: same-seed morph, differing leads, look-alike tell, registered on ECGUI', () => {
  const { win, ST } = setup();
  assert.strictEqual(win.ECGUI.replayWrong, ST.replayWrong);
  const a = E.generate(ST.morphSpec('stemi_inf_rv', 'stemi_antsep', 0, 5)), b = E.generate(ST.morphSpec('stemi_inf_rv', 'stemi_antsep', 1, 5));
  const top = ST.diffLeads(a, b).slice(0, 6).map(o => o.lead);
  assert.ok(top.length > 0);
  assert.ok(top.some(l => /^V[1-4]$/.test(l)) && top.some(l => /^(II|III|aVF)$/.test(l)), 'inferior vs anteroseptal differ in V1–V4 and II/III/aVF: ' + top);
  const same = ST.diffLeads(a, E.generate(ST.morphSpec('stemi_inf_rv', 'stemi_antsep', 0, 5)));
  assert.strictEqual(same.length, 0, 'deterministic');
  assert.match(ST.pairTell(conditions, 'mobitz2', 'mobitz1'), /constant/);
  assert.strictEqual(ST.pairTell(conditions, 'normal', 'vf'), null);
  assert.strictEqual(ST.replayWrong('x', 'y'), null);
});

test('resolve: explicit time window and missing beats are safe', () => {
  const { ST } = setup();
  assert.strictEqual(JSON.stringify(ST.resolve({ upto: { t: 3 } }, [])), JSON.stringify({ t1: 3, marks: [] }));
  assert.strictEqual(ST.resolve({ upto: { beat: 'blocked', at: 'p' }, marks: [{ beat: 'blocked', what: 'p' }] }, [{ p: 0.2, q: 0.36 }]).marks.length, 0);
});
