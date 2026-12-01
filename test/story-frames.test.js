'use strict';
// "Watch it happen": the strip follows each frame (params.leads → params.territory → lead II), flip mirrors, every story renders.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { launch, open, go, noTour } = require('./helpers/browser.js');

const ROOT = path.join(__dirname, '..');
const dir = path.join(ROOT, 'data', 'explain');
const ids = fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).id);

const snap = page => page.evaluate(() => {
  const cv = document.querySelector('#stCv'); const s = cv.toDataURL(); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return { label: cv.getAttribute('aria-label'), hash: h, h: cv.height, cap: document.querySelector('.st-cap').textContent };
});
const next = async page => { await page.click('[data-st="next"]'); await page.waitForTimeout(40); };

let browser;
test.before(async () => { browser = await launch(); });
test.after(async () => { if (browser) await browser.close(); });

test('stemi_post: the strip changes per frame (II → V1–V3 → V2 flipped → V7–V9)', async t => {
  if (!browser) return t.skip('no browser');
  const { page, context, errors } = await open(browser, { init: noTour, reducedMotion: 'reduce', viewport: { width: 900, height: 900 } });
  await go(page, 'story-stemi_post');
  const seen = [await snap(page)];
  for (let i = 0; i < 4; i++) { await next(page); seen.push(await snap(page)); }
  const labels = seen.map(s => s.label);
  assert.match(labels[2], /^Leads V1, V2, V3$/, labels.join(' | '));
  assert.match(labels[3], /^Lead V2 \(flipped/, labels.join(' | '));
  assert.match(labels[4], /^Leads V7, V8, V9$/, labels.join(' | '));
  assert.ok(labels.every(l => !/rhythm strip/.test(l)), 'no frame is the plain lead-II strip: ' + labels.join(' | '));
  assert.ok(labels[0] === labels[1] && /V1, V2, V3/.test(labels[0]), 'territory frames draw the posterior mirror leads');
  assert.ok(new Set(seen.map(s => s.hash)).size >= 3, 'at least 3 different images');
  assert.ok(seen[2].h > seen[3].h && seen[4].h > seen[3].h, 'height grows with the number of rows');
  // flipped V2 is not the same picture as plain V2 / V1–V3
  assert.notStrictEqual(seen[2].hash, seen[3].hash);
  // tap-to-explain uses the drawn leads: tap the 3rd row of the V7–V9 frame
  const hit = await page.evaluate(() => { const cv = document.querySelector('#stCv'), r = cv.getBoundingClientRect(); return { x: r.left + r.width * 0.5, y: r.top + r.height * 5 / 6 }; });
  await page.mouse.click(hit.x, hit.y);
  assert.match(await page.textContent('.tx-bubble .tx-lead'), /^V9$/);
  assert.deepStrictEqual(errors, []);
  await context.close();
});

test('stemi_post: frames still animate (pen draws over time) unless reduced motion', async t => {
  if (!browser) return t.skip('no browser');
  const { page, context, errors } = await open(browser, { init: noTour, reducedMotion: 'no-preference', viewport: { width: 900, height: 900 } });
  await go(page, 'story-stemi_post');
  for (let i = 0; i < 2; i++) await next(page);
  const a = await snap(page); await page.waitForTimeout(1800); const b = await snap(page);
  assert.notStrictEqual(a.hash, b.hash, 'strip kept drawing after the frame appeared');
  assert.deepStrictEqual(errors, []);
  await context.close();
});

test('mobitz1 still draws lead II with the marks', async t => {
  if (!browser) return t.skip('no browser');
  const { page, context, errors } = await open(browser, { init: noTour, reducedMotion: 'reduce', viewport: { width: 900, height: 900 } });
  await go(page, 'story-mobitz1');
  const s = await snap(page);
  assert.strictEqual(s.label, 'Lead II rhythm strip');
  const st = await page.evaluate(() => {
    const ST = window.ECGStory, S = ST.load('mobitz1'), stub = ST.STUBS.mobitz1.frames.map(f => ST.resolve(f, S.ecg.beats).marks.length);
    return { rows: ST.rowsFor(S.frames[0], S.ecg.leads), stub, post: ST.load('stemi_post').frames.map(f => f.marks.length) };
  });
  assert.deepStrictEqual(st.rows, [{ lead: 'II', flip: false }]);
  assert.ok(st.stub.every(n => n > 0), 'beat-schedule marks still resolve');
  assert.ok(st.post[2] > 0 && st.post[0] === 0, 'focus: mirror highlights the ST segment, only on that frame');
  assert.deepStrictEqual(errors, []);
  await context.close();
});

test('all stories: every frame renders valid leads, no console errors', async t => {
  if (!browser) return t.skip('no browser');
  assert.strictEqual(ids.length, 54);
  const { page, context, errors } = await open(browser, { init: noTour, reducedMotion: 'reduce', viewport: { width: 700, height: 900 } });
  const counts = { leads: 0, territory: 0, flip: 0 };
  for (const id of ids) {
    await go(page, 'story-' + id);
    const info = await page.evaluate(id => {
      const S = window.ECGStory.load(id), out = []; if (!S || !S.ecg) return { bad: 'no story/ecg ' + id };
      for (const f of S.frames) { const rows = window.ECGStory.rowsFor(f, S.ecg.leads); out.push({ rows: rows.map(r => r.lead), flip: rows.some(r => r.flip), ok: rows.every(r => S.ecg.leads[r.lead] && S.ecg.leads[r.lead].length > 100), p: f.params || {} }); }
      return { out };
    }, id);
    assert.ok(!info.bad, info.bad);
    for (const f of info.out) {
      assert.ok(f.ok && f.rows.length, id + ' invalid leads ' + f.rows);
      if (f.p.leads) counts.leads++; else if (f.p.territory) counts.territory++;
      if (f.p.focus === 'flip') counts.flip++;
    }
    for (let i = 0; i < info.out.length; i++) {
      const s = await snap(page);
      assert.ok(s.h > 0 && s.label, id + ' frame ' + i);
      const want = info.out[i].rows, plain = want.length === 1 && want[0] === 'II' && !info.out[i].flip;
      assert.ok(plain ? s.label === 'Lead II rhythm strip' : s.label.startsWith(want.length > 1 ? 'Leads ' + want.join(', ') : 'Lead ' + want[0]), id + ' frame ' + i + ' label ' + s.label);
      if (i < info.out.length - 1) await next(page);
    }
  }
  assert.deepStrictEqual(errors, []);
  console.log('story frames using params.leads / territory / flip:', JSON.stringify(counts));
  await context.close();
});

// ---------- each frame shows the state its caption describes (own tracing per frame, same patient) ----------
const tracing = `(S, i) => (window.ECGStory.tracing ? window.ECGStory.tracing(S, i) : S.ecg)`;
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };

test('avnrt: sinus, PAC, tachycardia starts, adenosine stops it (pause, then slower sinus beats with P waves)', async t => {
  if (!browser) return t.skip('no browser');
  const { page, context, errors } = await open(browser, { init: noTour, reducedMotion: 'reduce', viewport: { width: 900, height: 900 } });
  await go(page, 'story-avnrt');
  const r = await page.evaluate(`(() => {
    const ST = window.ECGStory, S = ST.load('avnrt'), tr = ${tracing}, out = [];
    const same = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
    for (let i = 0; i < S.frames.length; i++) { const e = tr(S, i), m = window.ECGMeasure.measure(e); out.push({ q: e.beats.filter(b => b.q != null).map(b => b.q).sort((a, b) => a - b), pOn: m.beats.filter(b => b.pOn != null).map(b => b.t) }); }
    return { out, d35: !same(tr(S, 3).leads.II, tr(S, 5).leads.II), d03: !same(tr(S, 0).leads.II, tr(S, 3).leads.II), d13: !same(tr(S, 1).leads.II, tr(S, 3).leads.II), g: S.frames.map(f => f.key) };
  })()`);
  const rr = q => q.slice(1).map((x, i) => x - q[i]);
  assert.ok(r.d35, 'terminate frame differs from the fast-up frame');
  assert.ok(r.d03 && r.d13, 'sinus and onset frames differ from the tachycardia');
  // 0: sinus rhythm with P waves
  assert.ok(median(rr(r.out[0].q)) > 0.6 && r.out[0].pOn.length >= 6, 'frame 0 is sinus rhythm with P waves');
  // 1-2: slow sinus beats first, then a fast regular run
  const rr1 = rr(r.out[1].q); assert.ok(median(rr1.slice(0, 3)) > 0.6 && median(rr1.slice(-6)) < 0.4, 'frame 1: sinus, then the tachycardia starts ' + rr1.map(x => x.toFixed(2)));
  assert.strictEqual(r.g[1], r.g[2]);
  // 3-4: the tachycardia: regular, over 150/min, never pauses
  const rr3 = rr(r.out[3].q); assert.ok(median(rr3) < 0.4 && Math.max(...rr3) < 0.6, 'frame 3 is a regular tachycardia');
  assert.strictEqual(r.g[3], r.g[4]);
  // 5: the run stops in the adenosine window, a pause, then slower sinus beats with a P before each QRS
  const q5 = r.out[5].q, rr5 = rr(q5), gap = Math.max(...rr5), gi = rr5.indexOf(gap), before = rr5.slice(0, gi), after = rr5.slice(gi + 1);
  assert.ok(gap > 1.2, 'a pause after the run: ' + gap.toFixed(2));
  assert.ok(before.length >= 5 && median(before) < 0.4, 'tachycardia (over 150/min) before the pause');
  assert.ok(after.length >= 3 && median(after) > 0.6, 'slower sinus beats after the pause');
  assert.ok(r.out[5].pOn.filter(p => p > q5[gi + 1] - 0.4).length >= 3, 'P waves before the post-pause beats');
  assert.ok(q5[gi] < 4 && q5[gi] > 1, 'the run stops early in the strip');
  assert.deepStrictEqual(errors, []);
  await context.close();
});

test('avnrt: the frame canvas follows its tracing and tap-to-explain measures that frame', async t => {
  if (!browser) return t.skip('no browser');
  const { page, context, errors } = await open(browser, { init: noTour, reducedMotion: 'reduce', viewport: { width: 900, height: 900 } });
  await go(page, 'story-avnrt');
  const seen = [await snap(page)]; for (let i = 0; i < 5; i++) { await next(page); seen.push(await snap(page)); }
  assert.ok(new Set(seen.map(s => s.hash)).size >= 5, 'the frames draw different pictures');
  // last frame: tap in the post-adenosine pause (3.7 s): the bubble is the TP segment of the frame's own tracing, with its own rate
  const hit = await page.evaluate(() => { const cv = document.querySelector('#stCv'), r = cv.getBoundingClientRect(), wmm = 9 + 250 + 2; return { x: r.left + r.width * (9 + 25 * 3.7) / wmm, y: r.top + r.height / 2 }; });
  await page.mouse.click(hit.x, hit.y);
  const val = await page.textContent('.tx-bubble .tx-val'), name = await page.textContent('.tx-bubble b');
  const hr = await page.evaluate(() => { const S = window.ECGStory.load('avnrt'); return Math.round(window.ECGStory.frameMeas(S, 5).hr); });
  assert.match(name, /TP segment/);
  assert.ok(val.startsWith(hr + ' bpm'), val + ' vs ' + hr);
  assert.ok(hr < 130, 'the measured rate is the slowed rhythm, not the tachycardia: ' + hr);
  assert.deepStrictEqual(errors, []);
  await context.close();
});

test('hyperk / hypok: the K+ frames draw their own level, in the right direction', async t => {
  if (!browser) return t.skip('no browser');
  const { page, context, errors } = await open(browser, { init: noTour, reducedMotion: 'reduce', viewport: { width: 900, height: 900 } });
  await go(page, 'story-hyperk');
  const m = await page.evaluate(`(() => {
    const ST = window.ECGStory, tr = ${tracing}, one = id => { const S = ST.load(id); return S.frames.map((f, i) => { const e = tr(S, i), x = window.ECGMeasure.measure(e), b = x.beats[3] || x.beats[0]; return { k: (f.params || {}).k, qrs: x.qrs, pr: x.pr, qt: x.qt, T: b.lead.V3.T, st: b.lead.V3.st, pAmp: b.pAmp }; }); };
    return { hyperk: one('hyperk'), hypok: one('hypok') };
  })()`);
  const hk = k => m.hyperk.find(x => x.k === k), lk = k => m.hypok.find(x => x.k === k);
  assert.ok(hk(7).T > hk(4).T * 1.8, 'K 7: peaked T ' + hk(7).T + ' vs ' + hk(4).T);
  assert.ok(hk(7).qrs < 110, 'K 7: QRS still narrow');
  assert.ok(hk(8).qrs > hk(4).qrs * 1.4 && hk(8).qrs >= 120, 'K 8: QRS widens ' + hk(8).qrs);
  assert.ok(hk(10).qrs > hk(8).qrs, 'K 10: sine wave, wider still');
  assert.ok(m.hyperk[2].pAmp == null || m.hyperk[2].pAmp < hk(4).pAmp * 0.5, 'P-loss frame: the P is flattened');
  assert.ok(m.hyperk[2].pr > hk(4).pr, 'P-loss frame: PR lengthens');
  assert.ok(lk(3).T < lk(4).T * 0.8, 'K 3: T flattens');
  assert.ok(lk(2).st < lk(4).st - 0.04, 'K 2: ST sags ' + lk(2).st);
  assert.ok(lk(2).qt > lk(4).qt * 1.3, 'K 2: long QT(U)');
  assert.ok(new Set([4, 7, 8, 10].map(k => Math.round(hk(k).qrs * 100 + hk(k).T * 1000))).size === 4, 'four different K levels');
  assert.deepStrictEqual(errors, []);
  await context.close();
});

test('stemi_antsep / hyperacute: ST, Q and T change across the evolution frames', async t => {
  if (!browser) return t.skip('no browser');
  const { page, context, errors } = await open(browser, { init: noTour, reducedMotion: 'reduce', viewport: { width: 900, height: 900 } });
  await go(page, 'story-stemi_antsep');
  const m = await page.evaluate(`(() => {
    const ST = window.ECGStory, tr = ${tracing}, one = (id, lead) => { const S = ST.load(id); return S.frames.map((f, i) => { const x = window.ECGMeasure.measure(tr(S, i)), b = x.beats[3] || x.beats[0], L = b.lead[lead]; return { st: L.st, T: L.T, Q: L.Q, R: L.R }; }); };
    return { a: one('stemi_antsep', 'V2'), h: one('hyperacute', 'V2') };
  })()`);
  const a = m.a; // 0 occlude, 1 hyperacute T, 2 baseline (STE), 3 STE, 4 Q, 5 T inversion
  assert.ok(a[3].st > a[0].st + 0.15, 'STE appears after the occlusion frame: ' + a[0].st + ' to ' + a[3].st);
  assert.ok(a[1].T > 0.9, 'hyperacute T is tall');
  assert.ok(a[4].Q < -0.5 && a[0].Q > -0.1, 'Q wave appears later');
  assert.ok(a[4].R < a[3].R * 0.8, 'R is lost');
  assert.ok(a[5].T < 0 && a[5].T < a[3].T - 0.8, 'T inverts at the end');
  assert.ok(a[5].st < a[3].st * 0.5, 'ST comes back down by the T-inversion stage');
  assert.ok(m.h[3].st > m.h[0].st + 0.15 && m.h[4].T < 0, 'hyperacute story: STE, then Q and inverted T');
  assert.deepStrictEqual(errors, []);
  await context.close();
});

test('flutter: the ratio frames change the ventricular rate; ablation restores sinus', async t => {
  if (!browser) return t.skip('no browser');
  const { page, context, errors } = await open(browser, { init: noTour, reducedMotion: 'reduce', viewport: { width: 900, height: 900 } });
  await go(page, 'story-flutter');
  const r = await page.evaluate(`(() => { const ST = window.ECGStory, S = ST.load('flutter'), tr = ${tracing}; return S.frames.map((f, i) => { const e = tr(S, i); return { q: e.beats.filter(b => b.q != null).map(b => b.q).sort((a, b) => a - b), f: e.beats.some(b => b.flutter) }; }); })()`);
  const rate = i => 60 / median(r[i].q.slice(1).map((x, j) => x - r[i].q[j]));
  assert.ok(rate(3) > 125 && rate(3) < 175, '2:1 gives about 150: ' + rate(3));
  assert.ok(rate(4) > 60 && rate(4) < 90 && rate(3) > rate(4) * 1.7, '4:1 gives about 75: ' + rate(4));
  assert.ok(r[3].f && r[4].f && !r[5].f, 'flutter in the ratio frames, none after ablation');
  assert.ok(rate(5) > 55 && rate(5) < 100, 'sinus after ablation');
  assert.deepStrictEqual(errors, []);
  await context.close();
});

test('mapping report: which frames show their own tracing (all 54 stories, every tracing valid, no console errors)', async t => {
  if (!browser) return t.skip('no browser');
  assert.strictEqual(ids.length, 54);
  const { page, context, errors } = await open(browser, { init: noTour, reducedMotion: 'reduce', viewport: { width: 700, height: 900 } });
  await go(page, 'story-' + ids[0]);
  const rep = await page.evaluate(`(() => { const ST = window.ECGStory, out = {}; for (const id of ${JSON.stringify(ids)}) { const S = ST.load(id), tr = ${tracing}; out[id] = ST.mapping(id).map((m, i) => { const e = tr(S, i); return Object.assign({}, m, { ok: !!(e && e.leads && e.leads.II && e.leads.II.length > 100 && e.beats) }); }); } return out; })()`);
  const CHANGE = /\b(stops?|starts?|begins?|appears?|vanish\w*|lost|widen\w*|lengthen\w*|inverts?|rises?|slows?|returns?|becomes?|evolv\w*|later|finally|then|reperfus\w*|ablat\w*|resum\w*)\b/i;
  let own = 0, total = 0, tracings = 0; const lines = [], staticChange = [];
  for (const id of ids) {
    const m = rep[id]; assert.ok(m.every(x => x.ok), id + ' has an invalid tracing');
    const keys = Array.from(new Set(m.map(x => x.key))); tracings += keys.length; own += m.filter(x => x.own).length; total += m.length;
    lines.push(id.padEnd(14) + ' tracings ' + keys.length + ', own state ' + m.filter(x => x.own).length + '/' + m.length + ' [' + m.map(x => (x.own ? keys.indexOf(x.key) + 1 : '.')).join(' ') + ']');
    m.filter(x => !x.rule && x.prev && CHANGE.test(x.caption)).forEach(x => staticChange.push(id + '#' + x.i + ' ' + x.anim + ' ' + JSON.stringify(x.params) + ' "' + x.caption.slice(0, 70) + '"'));
  }
  console.log('frame to tracing map (. = no state mapped, the story base tracing):\n' + lines.join('\n'));
  console.log('frames with no mapped state, the same tracing as the frame before, and a caption that may describe a change (' + staticChange.length + '):\n' + staticChange.join('\n'));
  console.log('frames with own state: ' + own + '/' + total + ', distinct tracings: ' + tracings);
  assert.ok(own >= 50, 'at least 50 frames map to their own state: ' + own);
  assert.deepStrictEqual(errors, []);
  await context.close();
});
