# fix/c requests (hooks in files fix/c does not own)

## 1. [srs] Add the L2 cloze items (data/explain/*.json `cloze`) to the deck builder — `src/srs.js`
`SRS.cards()` only makes cloze cards from `thresholds`; the hand-written `cloze` items in `window.ECG_EXPLAIN` are unused.
In `src/srs.js`, inside `cards(data)`, right after the `(c.thresholds || []).forEach(...)` block, add:
```js
      ((data.explain && data.explain[c.id] && data.explain[c.id].cloze) || []).forEach((z, i) => {
        const m = /\{\{c\d+::([^}]*)\}\}/.exec(z.en || ''); if (!m) return;
        const bl = s => String(s || '').replace(/\{\{c\d+::[^}]*\}\}/g, '[…]'), fl = s => String(s || '').replace(/\{\{c\d+::([^}]*)\}\}/g, '$1');
        add(Object.assign({ id: 'xcloze:' + c.id + ':' + i, type: 'cloze', text: fl(z.en), answer: m[1],
          front: { en: bl(z.en), he: bl(z.he || z.en) }, back: { en: fl(z.en), he: fl(z.he || z.en) }, src: z.src || [], external: !(z.src || []).length }, base));
      });
```
and in `src/ui/review.js` line 25 change `window.SRS.cards({ conditions: D.conditions, questions: D.questions })` to `window.SRS.cards({ conditions: D.conditions, questions: D.questions, explain: window.ECG_EXPLAIN || {} })`.

## 2. [perf] Text-first Atlas page switch — `src/ui/app.js` (owner: fix/b)
Measured: ~650 ms per page switch at 4× CPU, of which `M.measure` ≈ 400 ms (two calls: `meas` + `measN`) and `E.generate` ≈ 45 ms.
fix/c already caches `E.generate`/`M.measure` results per option set (condition, stage, variant, morph, seed) in `src/ui/c-atlas.js`,
so revisits are fast, and dims the old tracing via the CSS class `tracing-wait`. The first visit needs this change in app.js
(verified on a scratch copy: E7 "Atlas page switch" median 21 ms, max 71 ms at 4× CPU; full suite run on that copy too):

a) replace the one-line `function renderAll() { … }` (line ~358) with
```js
  // text first: on a condition switch, paint the tabs + panel now; generate, measure and draw the tracing two frames later
  let rTok = 0, lastId = null;
  function renderAll() {
    const tok = ++rTok, sw = lastId !== null && lastId !== S.id; lastId = S.id;
    const tip = $('.tx-bubble'); if (tip) tip.remove();
    if (!sw) { gen(); renderTabs(); renderPanel(); drawAll(); explainTap(); return; }
    ecg = clean = normal = meas = measN = null; renderTabs(); renderPanel(); $('#atlasView').classList.add('tracing-wait');
    requestAnimationFrame(() => requestAnimationFrame(() => { if (tok !== rTok) return; gen(); renderPanel(); drawAll(); explainTap(); $('#atlasView').classList.remove('tracing-wait'); }));
  }
```
b) first line inside `function measHtml() {`: `    if (!meas) return '<p class="legend">Measuring…</p>';`
c) first line inside `function axisHtml() {`: `    if (!meas) return '';`
d) in the `const API = window.ECGApp = { …` literal, change `views: {}, onClick: null,` to `views: {}, textFirst: true, onClick: null,`
   (test/e7-perf.test.js turns the page-switch test from todo into a hard test when `ECGApp.textFirst` is set).
A script that applies a)–d): `node night/state/fixC-apply-textfirst.js src/ui/app.js`.
