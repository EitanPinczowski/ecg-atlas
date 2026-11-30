// L4 screens in the built app (skips without Playwright): mock exam end to end + exam-eve page, Hebrew and English, 390 px wide.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path'), cp = require('child_process');
let pw = null; try { pw = require('playwright'); } catch (e) { /* optional */ }

test('mock exam + exam eve in the built app', { skip: !pw && 'playwright not installed' }, async () => {
  const r = cp.spawnSync(process.execPath, [path.join(__dirname, '..', 'tools', 'build.js')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const b = await pw.chromium.launch(), errs = [];
  try {
    for (const lang of ['he', 'en']) {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      await pg.addInitScript(l => { try { localStorage.setItem('ecg.lang', JSON.stringify(l)); localStorage.setItem('ecg.tourDone', 'true'); } catch (e) {} }, lang);
      const wide = async where => assert.ok(await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 1, `${lang} ${where} scrolls sideways`);
      await pg.goto('file://' + path.join(__dirname, '..', 'dist', 'ecg-study.html') + '#mock'); await pg.waitForTimeout(250);
      await pg.click('[data-mk="start"]'); await pg.waitForSelector('#mkCv');
      for (let i = 0; i < 10; i++) {
        await pg.click('.mk [data-mk="pick"] >> nth=0');
        await wide('item ' + (i + 1));
        if (i < 9) await pg.click('[data-mk="next"]');
      }
      await pg.click('[data-mk="finish"]'); await pg.waitForSelector('[data-mkrev="0"]');
      assert.match(await pg.textContent('.mk .qbig'), /^\d+\/10$/);
      await pg.click('[data-mkrev="0"] summary'); await pg.waitForTimeout(150);
      assert.ok(await pg.evaluate(() => document.getElementById('mkR0').width > 0));
      await wide('results');
      await pg.evaluate(() => { location.hash = 'mock-eve'; }); await pg.waitForTimeout(200);
      assert.ok(await pg.evaluate(() => document.querySelectorAll('.mk p a[href^="#atlas-"]').length >= 20), 'high-yield sheet rows');
      await wide('exam eve');
      await ctx.close();
    }
  } finally { await b.close(); }
  assert.deepEqual(errs, []);
});

test('anki page: text copy, and a real .apkg built in the browser from the offline file', { skip: !pw && 'playwright not installed' }, async () => {
  const fs = require('fs'), V = f => path.join(__dirname, '..', 'vendor', f);
  const b = await pw.chromium.launch(), errs = [];
  try {
    const pg = await b.newPage({ viewport: { width: 390, height: 844 } }); pg.on('pageerror', e => errs.push(e.message));
    await pg.addInitScript(() => { try { localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.lang', '"he"'); } catch (e) {} });
    await pg.goto('file://' + path.join(__dirname, '..', 'dist', 'ecg-study.html') + '#anki'); await pg.waitForTimeout(250);
    await pg.click('[data-ak="copy"]');
    assert.ok((await pg.inputValue('#akText')).startsWith('#separator:tab'));
    assert.ok(await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 1);
    // same inert elements as the build.js hook in night/state/L4.requests.md (added here if the build does not have them yet)
    await pg.evaluate(([js, wasm]) => {
      for (const [id, body] of [['vSqlJs', js], ['vSqlWasm', wasm]]) if (!document.getElementById(id)) { const s = document.createElement('script'); s.type = 'text/plain'; s.id = id; s.textContent = body; document.body.appendChild(s); }
    }, [fs.readFileSync(V('sql-wasm.js'), 'utf8'), fs.readFileSync(V('sql-wasm.wasm')).toString('base64')]);
    const r = await pg.evaluate(async () => { const x = await ECGAnki.makeApkg(); return { n: x.n, size: x.bytes.length, magic: x.bytes[0] + x.bytes[1] * 256, imgs: Object.keys(window.ECG_DATA.conditions).length }; });
    assert.equal(r.magic, 0x4b50);
    assert.ok(r.n > 250, 'cards ' + r.n);
    console.log(`apkg: ${r.n} cards, ${(r.size / 1048576).toFixed(1)} MB`);
  } finally { await b.close(); }
  assert.deepEqual(errs, []);
});
