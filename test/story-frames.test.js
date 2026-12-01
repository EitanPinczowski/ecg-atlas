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
