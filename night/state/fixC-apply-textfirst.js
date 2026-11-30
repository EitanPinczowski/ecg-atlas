// applies the fix/c text-first request to a copy of src/ui/app.js (argv[2])
const fs = require('fs'), f = process.argv[2]; let s = fs.readFileSync(f, 'utf8');
const r = (a, b) => { if (!s.includes(a)) throw new Error('not found: ' + a.slice(0, 60)); s = s.replace(a, b); };
r("  function renderAll() { gen(); renderTabs(); renderPanel(); drawAll(); const tip = $('.tx-bubble'); if (tip) tip.remove(); explainTap(); }",
`  // text first: on a condition switch, paint the tabs + panel now; generate, measure and draw the tracing two frames later
  let rTok = 0, lastId = null;
  function renderAll() {
    const tok = ++rTok, sw = lastId !== null && lastId !== S.id; lastId = S.id;
    const tip = $('.tx-bubble'); if (tip) tip.remove();
    if (!sw) { gen(); renderTabs(); renderPanel(); drawAll(); explainTap(); return; }
    ecg = clean = normal = meas = measN = null; renderTabs(); renderPanel(); $('#atlasView').classList.add('tracing-wait');
    requestAnimationFrame(() => requestAnimationFrame(() => { if (tok !== rTok) return; gen(); renderPanel(); drawAll(); explainTap(); $('#atlasView').classList.remove('tracing-wait'); }));
  }`);
r('  function measHtml() {\n', "  function measHtml() {\n    if (!meas) return '<p class=\"legend\">Measuring…</p>';\n");
r('  function axisHtml() {\n', "  function axisHtml() {\n    if (!meas) return '';\n");
r('views: {}, onClick: null,', 'views: {}, textFirst: true, onClick: null,');
fs.writeFileSync(f, s);
