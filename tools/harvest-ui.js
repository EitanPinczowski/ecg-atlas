// Dev tool: open dist in headless Chromium, walk every route (+ a quiz run), and list English UI strings that have no
// Hebrew in src/ui/i18n-he.js yet. Strings that come from the data (conditions/questions = content) are skipped.
// Usage: node tools/harvest-ui.js > missing.txt
const path = require('path'), fs = require('fs');
const pw = require('playwright');
(async () => {
  const b = await pw.chromium.launch(); const pg = await b.newPage({ viewport: { width: 1300, height: 900 } });
  await pg.addInitScript(() => { try { localStorage.setItem('ecg.lang', '"en"'); localStorage.setItem('ecg.tourDone', 'true'); localStorage.setItem('ecg.adv', 'true'); } catch (e) {} });
  await pg.goto('file://' + path.join(__dirname, '..', 'dist', 'ecg-study.html') + '#home'); await pg.waitForTimeout(300);
  const found = new Set();
  const grab = async () => { const xs = await pg.evaluate(() => {
    const out = [], skip = el => !el || el.closest('canvas,script,style,textarea,.he,[lang="he"]:not(html),[data-noi18n],kbd,code');
    const data = JSON.stringify(window.ECG_DATA);
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n;
    const push = s => { s = (s || '').trim(); if (s && /[A-Za-z]{2}/.test(s) && !/[֐-׿]/.test(s) && !data.includes(JSON.stringify(s).slice(1, -1))) out.push(s); };
    while ((n = w.nextNode())) { if (n.nodeType === 3) { if (!skip(n.parentElement)) push(n.nodeValue); } else if (!skip(n)) for (const a of ['title', 'aria-label', 'placeholder']) if (n.hasAttribute(a)) push(n.getAttribute(a)); }
    return out; }); xs.forEach(x => found.add(x)); };
  const go = async h => { await pg.evaluate(x => { location.hash = x; }, h); await pg.waitForTimeout(120); await grab(); };
  const conds = fs.readdirSync(path.join(__dirname, '..', 'data', 'conditions')).map(f => f.replace('.json', ''));
  for (const h of ['#home', '#help', '#traps', '#trees', '#trees-ste', '#trees-brady', '#trees-narrow', '#trees-wide', '#trees-wideqrs', '#trees-axis', '#sandbox', '#ref', '#terms', '#quiz', '#quiz-tracker', ...['heart', 'vector', 'ap', 'artifact', 'draw', 'serial', 'teach', 'ready', 'anki'].map(t => '#lab-' + t), ...conds.map(c => '#atlas-' + c)]) await go(h);
  const clickAll = async sel => { for (const el of await pg.$$(sel)) { try { await el.click({ timeout: 300 }); await pg.waitForTimeout(60); await grab(); } catch (e) {} } };
  await go('#atlas-stemi_antsep'); await clickAll('#panel button[data-pred]'); await clickAll('#panel button.linkbtn, #panel summary');
  await go('#traps'); await clickAll('.pmain .btn');
  for (const m of ['practice', 'today', 'exam', 'sprint', 'flash', 'drill']) {
    await go('#quiz'); await pg.evaluate(m => ECGQuiz.start(m), m); await pg.waitForTimeout(150); await grab();
    for (let k = 0; k < 4; k++) { await clickAll('#qHint'); const o = await pg.$('.qopt:not([disabled]), [data-qsp]'); if (o) { await o.click(); await pg.waitForTimeout(80); }
      const c = await pg.$('[data-qconf]'); if (c) await c.click(); const s = await pg.$('#qSubmit'); if (s) await s.click(); await pg.waitForTimeout(80); await grab();
      const r = await pg.$('#qReading'); if (r) { await r.fill('sinus rhythm 80 normal axis'); const ok = await pg.$('#qReadOk'); if (ok) await ok.click(); }
      for (const id of ['#qNext', '#qNext', '#qNext', '#qSpNext', '#qNextQ']) { const n = await pg.$(id); if (n) { await n.click(); await pg.waitForTimeout(80); await grab(); } } }
  }
  await go('#quiz-tracker'); await go('#home'); await clickAll('[data-sync=paste]');
  await b.close();
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui', 'i18n-he.js'), 'utf8');
  const HE = new Function('window', src + '; return window.ECG_HE;')({});
  const key = s => s.replace(/[−-]?\d+(?:[.,]\d+)?/g, '#');
  const miss = [...found].filter(s => HE[s] == null && HE[key(s)] == null).map(key);
  console.log(JSON.stringify([...new Set(miss)].sort(), null, 0).replace(/","/g, '",\n"'));
})();
