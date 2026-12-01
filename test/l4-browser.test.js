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

test('anki page: text copy (no terms, no pictures), and a real .apkg built in the browser from the offline file', { skip: !pw && 'playwright not installed' }, async () => {
  const fs = require('fs'), V = f => path.join(__dirname, '..', 'vendor', f), K = require('../src/ui/anki-export.js'), { inspectApkg } = require('./helpers/apkg.js'), { data } = require('./helpers/anki-data.js');
  const b = await pw.chromium.launch(), errs = [];
  try {
    const pg = await b.newPage({ viewport: { width: 390, height: 844 } }); pg.on('pageerror', e => errs.push(e.message));
    await pg.addInitScript(() => { try { localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.lang', '"he"'); } catch (e) {} });
    await pg.goto('file://' + path.join(__dirname, '..', 'dist', 'ecg-study.html') + '#anki'); await pg.waitForTimeout(250);
    assert.equal(await pg.isChecked('#akTerms'), false, 'terms are off by default');
    assert.match(await pg.textContent('#akPicNote'), /apkg/);
    await pg.click('[data-ak="copy"]');
    const txt = await pg.inputValue('#akText');
    assert.ok(txt.startsWith('#separator:tab') && txt.includes('#notetype:Basic'));
    assert.ok(!/<img/i.test(txt), 'text export has no pictures');
    const plain = txt.split('\n').filter(l => l && l[0] !== '#').length;
    assert.equal(plain, K.buildNotes(data).length, 'text export = cards without terms');
    await pg.check('#akTerms'); await pg.click('[data-ak="copy"]');
    assert.ok((await pg.inputValue('#akText')).split('\n').filter(l => l && l[0] !== '#').length > plain + 300, 'terms checkbox adds the term cards');
    await pg.uncheck('#akTerms');
    assert.ok(await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 1);
    // same inert elements as the build.js hook (added here if the build does not have them yet)
    await pg.evaluate(([js, wasm]) => {
      for (const [id, body] of [['vSqlJs', js], ['vSqlWasm', wasm]]) if (!document.getElementById(id)) { const s = document.createElement('script'); s.type = 'text/plain'; s.id = id; s.textContent = body; document.body.appendChild(s); }
    }, [fs.readFileSync(V('sql-wasm.js'), 'utf8'), fs.readFileSync(V('sql-wasm.wasm')).toString('base64')]);
    const r = await pg.evaluate(async () => {
      const x = await ECGAnki.makeApkg({ terms: false }); let s = ''; const CH = 0x8000;
      for (let i = 0; i < x.bytes.length; i += CH) s += String.fromCharCode.apply(null, x.bytes.subarray(i, i + CH));
      return { n: x.n, media: x.media, failed: x.failed, size: x.bytes.length, b64: btoa(s) };
    });
    const bytes = Buffer.from(r.b64, 'base64');
    assert.equal(r.failed, 0, 'every picture drew');
    assert.ok(r.size < 30 * 1048576, 'size ' + r.size);
    const SQL = await require(V('sql-wasm.js'))({ wasmBinary: fs.readFileSync(V('sql-wasm.wasm')) });
    const notes = K.buildNotes(data, { images: true });
    assert.equal(r.n, notes.length);
    const info = inspectApkg(SQL, bytes, notes, 300);
    assert.equal(info.media, Object.keys(K.mediaSpecs(notes)).length, 'one media file per unique picture');
    // JPEG files, not placeholders
    const files = require('./helpers/apkg.js').unzip(bytes), first = files['0'];
    assert.ok(first[0] === 0xff && first[1] === 0xd8, 'media are JPEG');
    console.log(`apkg: ${info.n} notes/cards, ${info.media} pictures, ${(info.size / 1048576).toFixed(1)} MB`);
    const t = await pg.evaluate(async () => { const x = await ECGAnki.makeApkg({ terms: true, cat: 'electrolytes' }); return { n: x.n, size: x.bytes.length }; });
    assert.equal(t.n, K.buildNotes(data, { terms: true, cat: 'electrolytes' }).length);
  } finally { await b.close(); }
  assert.deepEqual(errs, []);
});
