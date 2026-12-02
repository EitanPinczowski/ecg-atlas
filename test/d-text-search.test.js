// agent D: search ranking and the header overlay, mixed Hebrew/English text, arrows, the Anki page on a phone, Escape, touch targets, headings
'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const H = require('./helpers/browser.js');

const browsers = {};
after(async () => { for (const b of Object.values(browsers)) if (b) await b.close(); });
const get = async e => (e in browsers ? browsers[e] : (browsers[e] = await H.launch(e).catch(() => null)));
const HE = `try { localStorage.setItem('ecg.lang', '"he"'); localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.tourV', '3'); } catch (e) { /* blocked */ }`;
const EN = `try { localStorage.setItem('ecg.lang', '"en"'); localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.tourV', '3'); } catch (e) { /* blocked */ }`;
const he = new Function(HE), en = new Function(EN); // init scripts are serialised into the page: no closures
const PHONE = { width: 390, height: 844 };

test('search: the obvious condition comes first (J5 queries)', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const { page, context, errors } = await H.open(b, { init: en });
  const want = { LBBB: 'lbbb', WPW: 'wpw', AVNRT: 'avnrt', 'delta wave': 'wpw', 'גל דלתא': 'wpw', 'חסם שמאלי': 'lbbb', 'פרפור': 'af' };
  for (const [q, id] of Object.entries(want)) {
    const got = await page.evaluate(q => ECGApp.searchIds(q), q);
    assert.equal(got[0], id, `"${q}" first result: ${got.slice(0, 4)}`);
  }
  // an exact abbreviation beats a name that merely contains it
  const lb = await page.evaluate(() => ECGApp.searchIds('LBBB'));
  assert.ok(lb.indexOf('lbbb') < lb.indexOf('af_bbb'), 'LBBB before AF with BBB');
  assert.equal(await page.evaluate(() => ECGApp.searchIds('')), null);
  assert.deepEqual(await page.evaluate(() => ECGApp.searchIds('zzzzqqq')), []);
  assert.deepEqual(errors, []);
  await context.close();
});

for (const lang of ['he', 'en']) test(`search overlay on a quiz question: no route change, quiz kept, Escape closes (${lang})`, async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const { page, context, errors } = await H.open(b, { viewport: PHONE, init: lang === 'he' ? he : en, hash: 'quiz' });
  await page.evaluate(() => ECGQuiz.start('practice', { cat: '', cond: '', len: 0 }));
  await page.waitForSelector('.qopt, .qread');
  const before = await page.evaluate(() => ({ hash: location.hash, id: ECGQuiz._session().cur.q.id, i: ECGQuiz._session().i, pick: ECGQuiz._session().cur.pick }));
  assert.ok(await page.locator('#bSearch').isVisible(), 'search icon in the header');
  await page.click('#bSearch');
  await page.waitForSelector('#srchOv #srchQ');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'srchQ', 'the field has focus');
  await page.keyboard.type('LBBB');
  await page.keyboard.press('1'); await page.keyboard.press('Backspace'); // a digit goes to the field, not to a quiz option
  assert.equal(await page.evaluate(() => ECGQuiz._session().cur.pick), before.pick, 'the key did not answer the question');
  await page.waitForSelector('.srch-row');
  assert.match(await page.textContent('.srch-row'), /LBBB|צרור שמאלי|bundle/i, 'LBBB is the first row');
  await page.click('.srch-row >> nth=0');
  await page.waitForSelector('.srch-prev .srch-open');
  const prev = await page.textContent('.srch-prev');
  assert.match(prev, lang === 'he' ? /פתחי את הדף/ : /Open the page/, 'link text');
  assert.match(prev, /Sgarbossa|QRS|V1|V6/, 'giveaways or thresholds are shown');
  const mid = await page.evaluate(() => ({ hash: location.hash, id: ECGQuiz._session().cur.q.id, i: ECGQuiz._session().i, pick: ECGQuiz._session().cur.pick }));
  assert.deepEqual(mid, before, 'route and quiz untouched while the preview is open');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#srchOv').count(), 0, 'Escape closes');
  const after_ = await page.evaluate(() => ({ hash: location.hash, id: ECGQuiz._session().cur.q.id, i: ECGQuiz._session().i, pick: ECGQuiz._session().cur.pick }));
  assert.deepEqual(after_, before);
  assert.ok(await page.locator('.qopt, .qread').first().isVisible(), 'the question is still there');
  // the ✕ button closes too; the link is the only thing that navigates
  await page.click('#bSearch'); await page.keyboard.type('WPW'); await page.click('.srch-row >> nth=0'); await page.click('#srchX');
  assert.equal(await page.locator('#srchOv').count(), 0);
  await page.click('#bSearch'); await page.keyboard.type('WPW'); await page.click('.srch-row >> nth=0'); await page.click('.srch-open');
  await page.waitForFunction(() => location.hash === '#atlas-wpw');
  await page.waitForSelector('#srchOv', { state: 'detached' }); // closed after navigating
  assert.deepEqual(errors, []);
  await context.close();
});

test('search overlay works on the Today screen and from the keyboard', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const { page, context } = await H.open(b, { init: he, hash: 'home' });
  await page.focus('#bSearch'); await page.keyboard.press('Enter');
  await page.waitForSelector('#srchQ');
  await page.keyboard.type('פרפור'); await page.keyboard.press('Enter');
  await page.waitForSelector('.srch-prev');
  assert.match(await page.textContent('.srch-prev h2'), /פרפור עליות/, 'Enter opens the first result');
  assert.equal(await page.evaluate(() => location.hash), '#home');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'bSearch', 'focus returns to the icon');
  await context.close();
});

test('bidi helper: Latin runs are isolated in Hebrew mode, plain in English', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  let r = await H.open(b, { init: he });
  const hb = await r.page.evaluate(() => ({ mixed: ECGUI.bidi('QRS רחב שמחמיר עם atropine או מאמץ'), only: ECGUI.bidi('PR 40-20, constant'), heb: ECGUI.bidi('אין Latin'), esc: ECGUI.bidi('a<b ו-c'), dir: ECGUI.dirAttr() }));
  assert.match(hb.mixed, /<bdi dir="ltr">QRS<\/bdi> רחב שמחמיר עם <bdi dir="ltr">atropine<\/bdi> או מאמץ/);
  assert.equal(hb.only, '<bdi dir="ltr">PR 40-20, constant</bdi>', 'a text with no Hebrew is one isolated run');
  assert.match(hb.esc, /a&lt;b/);
  assert.equal(hb.dir, 'dir="rtl"');
  await r.context.close();
  r = await H.open(b, { init: en });
  const eb = await r.page.evaluate(() => ({ s: ECGUI.bidi('QRS <b> x'), dir: ECGUI.dirAttr() }));
  assert.equal(eb.s, 'QRS &lt;b&gt; x'); assert.equal(eb.dir, '');
  await r.context.close();
});

test('Hebrew mode: a quiz option with English text is an RTL line, right-aligned, Latin in <bdi>', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const { page, context } = await H.open(b, { viewport: PHONE, init: he, hash: 'quiz' });
  for (let k = 0; k < 12 && !(await page.locator('.qopt').count()); k++) { await page.evaluate(() => ECGQuiz.start('practice', { cat: '', cond: '', len: 0 })); await page.waitForTimeout(150); } // tier 3 asks for a reading first
  await page.waitForSelector('.qopt');
  const info = await page.evaluate(() => [...document.querySelectorAll('.qopt')].map(o => {
    const s = o.querySelector('span[dir]'), r = document.createRange(); r.selectNodeContents(s); const rr = r.getBoundingClientRect(), sr = s.getBoundingClientRect();
    return { dir: s.getAttribute('dir'), bdi: s.querySelectorAll('bdi[dir="ltr"]').length, gapEnd: Math.round(sr.right - rr.right), gapStart: Math.round(rr.left - sr.left), text: s.textContent.slice(0, 40) };
  }));
  assert.ok(info.length >= 2);
  for (const o of info) {
    assert.equal(o.dir, 'rtl', 'option is RTL: ' + o.text);
    if (/[A-Za-z]/.test(o.text)) assert.ok(o.bdi >= 1, 'Latin text is isolated: ' + o.text); // short Hebrew-only names have no Latin run
    assert.ok(o.gapEnd <= 2, 'right-aligned (text ends at the right edge): ' + JSON.stringify(o));
  }
  assert.equal(await page.locator('.qopt span[dir="auto"]').count(), 0, 'no dir=auto left on options');
  await context.close();
});

test('arrows follow the reading direction (he and en)', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  let r = await H.open(b, { init: en, hash: 'decks' });
  assert.deepEqual(await r.page.evaluate(() => [ECGUI.arrow('back'), ECGUI.arrow('next'), ECGUI.arrow('back', true), ECGUI.arrow('next', true)]), ['←', '→', '‹', '›']);
  await r.context.close();
  r = await H.open(b, { init: he, hash: 'decks' });
  assert.deepEqual(await r.page.evaluate(() => [ECGUI.arrow('back'), ECGUI.arrow('next'), ECGUI.arrow('back', true), ECGUI.arrow('next', true)]), ['→', '←', '›', '‹']);
  // on screen: the hub's back link and the review "Decks" button
  await H.go(r.page, 'atlas-lbbb');
  assert.match(await r.page.textContent('.hub-top .linkbtn'), /^\s*→\s*כל המצבים/);
  await H.go(r.page, 'review-all');
  await r.page.waitForSelector('[data-rv=decks]');
  assert.match(await r.page.textContent('[data-rv=decks]'), /^\s*→\s*חפיסות/);
  await r.context.close();
  r = await H.open(b, { init: en, hash: 'atlas-lbbb' });
  assert.match(await r.page.textContent('.hub-top .linkbtn'), /^\s*←\s*All conditions/);
  await r.context.close();
});

test('Anki page on a phone: the 3-step AnkiDroid recipe is shown; the laptop shows the import text', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  let r = await H.open(b, { viewport: PHONE, init: he, hash: 'anki', hasTouch: true, isMobile: true });
  await r.page.waitForSelector('.ak');
  assert.equal(await r.page.locator('#akRecipe li').count(), 3, 'three steps');
  const txt = await r.page.textContent('#akRecipe');
  assert.match(txt, /AnkiDroid/); assert.match(txt, /Import/);
  assert.ok(!/במחשב/.test(await r.page.textContent('.ak p')), 'the intro does not send her to the computer');
  const cats = await r.page.$$eval('#akCat option', o => o.map(x => x.textContent));
  assert.ok(cats.length >= 6 && cats.every(c => !/[A-Za-z]{4,}/.test(c)), 'Hebrew category names: ' + cats);
  await r.context.close();
  r = await H.open(b, { viewport: { width: 1280, height: 800 }, init: he, hash: 'anki' });
  await r.page.waitForSelector('.ak');
  assert.equal(await r.page.locator('#akRecipe').count(), 0, 'no phone recipe on a laptop');
  assert.match(await r.page.textContent('.ak p'), /במחשב/);
  await r.context.close();
  r = await H.open(b, { viewport: PHONE, init: en, hash: 'anki', hasTouch: true, isMobile: true });
  await r.page.waitForSelector('.ak');
  assert.match(await r.page.textContent('#akRecipe'), /Tap the downloaded file/);
  await r.context.close();
});

test('Anki page: Share button appears where the browser can share a file', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const stub = () => { navigator.canShare = () => true; navigator.share = async () => { window.__shared = true; }; try { localStorage.setItem('ecg.lang', '"he"'); localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.tourV', '3'); } catch (e) { /* blocked */ } };
  const url = 'file:///' + path.join(H.ROOT, 'dist', 'ecg-study.html').replace(/\\/g, '/');
  H.build();
  const context = await b.newContext({ viewport: PHONE, hasTouch: true, isMobile: true }); await context.addInitScript(stub);
  const page = await context.newPage(); await page.goto(url + '#anki');
  await page.waitForSelector('[data-ak=apkg]');
  assert.equal(await page.locator('[data-ak=share]').count(), 1, 'Share button');
  await context.close();
});

test('direct load of #anki from the file does not say the builder is missing', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const url = 'file:///' + path.join(H.ROOT, 'dist', 'ecg-study.html').replace(/\\/g, '/');
  H.build();
  for (const lang of ['en', 'he']) {
    const context = await b.newContext({ viewport: { width: 1100, height: 800 } });
    await context.addInitScript(lang === 'he' ? he : en);
    const page = await context.newPage(); await page.goto(url + '#anki');
    await page.waitForSelector('.ak');
    await page.waitForSelector('[data-ak=apkg]', { timeout: 10000 });
    assert.ok(!/not included|לא כלולה/.test(await page.textContent('.ak')), 'no false "not included" message (' + lang + ')');
    await context.close();
  }
});

test('Escape closes a notice and a confirm prompt', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const { page, context } = await H.open(b, { init: he, hash: 'home' });
  await page.evaluate(() => ECGUI.notice('hello', { ms: 60000 }));
  assert.equal(await page.locator('.notices .notice').count(), 1);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.notices .notice').count(), 0, 'notice closed');
  await page.evaluate(() => { window.__ran = false; ECGUI.ask('sure?', 'Yes', () => { window.__ran = true; }); });
  assert.equal(await page.locator('.notices .notice').count(), 1);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.notices .notice').count(), 0, 'prompt closed');
  assert.equal(await page.evaluate(() => window.__ran), false, 'Escape cancels, it does not confirm');
  await context.close();
});

test('touch targets of the changed controls are at least 44 px on a phone', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const { page, context } = await H.open(b, { viewport: PHONE, init: he, hash: 'anki', hasTouch: true, isMobile: true });
  const size = async sel => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; }, sel);
  await page.waitForSelector('.ak');
  for (const sel of ['#bSearch', '.ak-chk', '#akCat', '.ak-btn']) { const s = await size(sel); assert.ok(s && s.h >= 44 && s.w >= 44, `${sel} ${JSON.stringify(s)}`); }
  await H.go(page, 'quiz');
  await page.evaluate(() => { const d = document.querySelector('#qMore'); if (d && d.tagName === 'DETAILS') d.open = true; document.querySelectorAll('details').forEach(x => { x.open = true; }); });
  const qr = await size('.chk:has(#qRead)'); if (qr) assert.ok(qr.h >= 44, 'quiz reading checkbox label ' + JSON.stringify(qr));
  // table links (tracker matrix, mistakes list)
  await page.evaluate(() => { document.querySelector('#pageView').hidden = false; const d = document.createElement('div'); d.id = 'tt'; d.innerHTML = '<table class="meas"><tbody><tr><td><button class="linkbtn">x</button></td></tr></tbody></table>'; document.body.appendChild(d); });
  const tl = await size('#tt .linkbtn'); assert.ok(tl.h >= 44, 'table link ' + JSON.stringify(tl));
  await context.close();
});

test('headings and canvas labels: Review, Cards and Story have an h1; Atlas and Lab canvases are labelled', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const { page, context, errors } = await H.open(b, { init: he, hash: 'review-all' });
  const h1 = async () => page.$$eval('h1', h => h.map(x => x.textContent.trim()).filter(Boolean));
  await page.waitForSelector('section.rv');
  assert.ok((await h1()).length >= 1, 'Review h1: ' + await h1());
  await H.go(page, 'decks'); await page.waitForSelector('.dk');
  assert.deepEqual((await h1()).filter(x => /כרטיסים/.test(x)).length >= 1, true, 'Cards h1');
  await H.go(page, 'story-lbbb'); await page.waitForSelector('.st-story');
  assert.ok((await h1()).some(x => /סיפור/.test(x)), 'Story h1: ' + await h1());
  await H.go(page, 'atlas-lbbb'); await page.waitForTimeout(500);
  const unl = async () => page.$$eval('canvas', c => c.filter(x => x.id !== 'ov' && x.offsetParent !== null && !x.getAttribute('aria-label')).map(x => x.id || x.className));
  assert.deepEqual(await unl(), [], 'Atlas canvases are labelled');
  assert.equal(await page.getAttribute('#ecg', 'aria-label'), 'אק"ג 12 חיבורים');
  await H.go(page, 'lab-heart'); await page.waitForTimeout(500);
  assert.deepEqual(await unl(), [], 'Lab canvases are labelled');
  assert.deepEqual(errors, []);
  await context.close();
});

test('Hebrew screens: condition names are Hebrew, the type buttons are translated', async t => {
  const b = await get('chromium'); if (!b) return t.skip('chromium not installed');
  const { page, context } = await H.open(b, { init: he, hash: 'atlas-sinus' });
  assert.equal(await page.evaluate(() => ECGApp.cname('lbbb')), 'חסם צרור שמאלי (LBBB)');
  assert.equal(await page.evaluate(() => ECGApp.cname('avnrt')), 'AVNRT');
  await H.go(page, 'lab-ready'); await page.waitForTimeout(400);
  assert.ok(!/Left bundle branch block/.test(await page.textContent('#pageView')), 'Lab list shows Hebrew names');
  await H.go(page, 'atlas-sinus'); await page.waitForTimeout(500);
  const txt = await page.textContent('#panel');
  assert.ok(!/\bBaseline\b|Vagal manoeuvre/.test(txt), 'autonomic buttons are Hebrew');
  await context.close();
});
