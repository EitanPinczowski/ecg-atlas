// E3: content and data integrity
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const L = require('../tools/lint-content.js');
const H = require('./helpers/browser.js');

const r = L.lint();
test('content lint: schema, source pages, one correct answer, explanations, duplicates, thresholds, numeric keys (20 seeds)', () => {
  assert.deepEqual(r.errors, []);
  assert.ok(r.numeric > 0, 'no numeric answer key was checked');
});
test('known content gaps: Hebrew step prompts, Sokolow key on every seed', { todo: 'awaiting L4 / see L3.requests.md' }, () => {
  assert.ok(!r.pending.length, r.pending.length + ' pending, first: ' + r.pending.slice(0, 2).join('; '));
});
test('option shuffle is uniform (chi-square, every step of every question)', () => {
  // df = 3; 22 keeps the family-wise false-alarm rate low over ~200 steps (the seeds are fixed)
  for (const q of L.bank()) assert.ok(L.chiSquare(q, 1200) < 22, q.id);
});

// DOM scan: no stray English in Hebrew mode (medical terms are allowed)
const ALLOW = new Set(('PR QRS QT QTc ST STEMI NSTEMI AF AFL AV AVB AVNRT AVRT SVT VT VF WPW LBBB RBBB LAHB LPHB LVH RVH LAE RAE PVC PAC PEA MI ACS PE ' +
  'III aVR aVL aVF mm mVms bpm Hz Sgarbossa Anki rSR Cornell Sokolow Lyon Brugada Wellens Winter Wenckebach Mobitz Torsades Osborn Epsilon delta ECG EKG ' +
  'adenosine atropine amiodarone verapamil digoxin Adenosine Atropine BR TA AB HS English Aa Enter Space Esc FSRS APD ERP Ashman IVCD HOCM ARVC CPVT SSS TdP').split(' '));
describe('Hebrew mode DOM scan', () => {
  let browser;
  before(async () => { browser = await H.launch(); });
  after(async () => { if (browser) await browser.close(); });
  for (const route of ['home', 'help', 'terms']) {
    test(`no stray English on #${route}`, async t => {
      if (!browser) return t.skip('chromium not installed');
      const { page, context } = await H.open(browser, { init: () => { localStorage.setItem('ecg.lang', '"he"'); localStorage.setItem('ecg.uiLang', '"he"'); localStorage.setItem('ecg.tourDone', 'true'); } });
      await H.go(page, route);
      const words = await page.evaluate(() => {
        const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n; while ((n = w.nextNode())) {
          const el = n.parentElement;
          if (el.closest('script,style,canvas,kbd,code,[data-noi18n]') || !el.getClientRects().length) continue;
          out.push(...(n.nodeValue.match(/[A-Za-z]{3,}/g) || []));
        }
        return out;
      });
      await context.close();
      const stray = [...new Set(words.filter(x => !ALLOW.has(x)))];
      assert.deepEqual(stray, [], `stray English on #${route} in Hebrew mode: ${stray.join(', ')}`);
    });
  }
});
const KNOWN_LABELS = ['2.5 s columns', 'All 12', 'Extra leads: V4R · V7 · V8 · V9 (right-sided and posterior)']; // filed in L3.requests.md
test('every static UI label in the page template has a Hebrew entry', () => {
  const fs = require('fs'), path = require('path');
  const html = fs.readFileSync(path.join(H.ROOT, 'tools', 'template.html'), 'utf8').replace(/<(script|style)[\s\S]*?<\/\1>/g, '');
  global.window = {};
  require('../src/ui/i18n-he.js');
  const dir = path.join(H.ROOT, 'src', 'ui', 'i18n');
  const HE = global.window.ECG_HE;
  if (fs.existsSync(dir)) { global.ECGUI = global.window.ECGUI = { registerI18n: (l, tb) => l === 'he' && Object.assign(HE, tb) }; for (const f of fs.readdirSync(dir)) require(path.join(dir, f)); }
  const labels = [...html.matchAll(/<(button|label|h[1-3]|option)\b([^>]*)>([^<]+)</g)].filter(m => !/lang="he"|data-noi18n/.test(m[2])).map(m => m[3].trim()).filter(s => /[A-Za-z]{3}/.test(s) && !s.split(/\s+/).every(w => ALLOW.has(w) || !/[A-Za-z]{3}/.test(w)) && !KNOWN_LABELS.includes(s));
  delete global.window; delete global.ECGUI;
  assert.deepEqual(labels.filter(s => HE[s] == null && HE[s.replace(/^[^A-Za-z]+/, '')] == null), []);
});
