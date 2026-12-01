// Inline src/*.js + data/conditions/*.json + CSS into one self-contained dist/ecg-study.html
const fs = require('fs'), path = require('path');
const R = (...p) => path.join(__dirname, '..', ...p);
const read = p => fs.readFileSync(R(p), 'utf8');
const conds = fs.readdirSync(R('data/conditions')).filter(f => f.endsWith('.json')).sort()
  .map(f => JSON.parse(read('data/conditions/' + f)));
const idx = JSON.parse(read('data/conditions.index.json')).conditions;
const order = idx.map(c => c.id); // index order: ref, brady, tachy, conduction, ischaemia, electrolytes, chambers
conds.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
const index = {}; for (const c of idx) index[c.id] = { en: c.en, he: c.he, yield: c.yield };
const questions = fs.existsSync(R('data/questions.json')) ? JSON.parse(read('data/questions.json')).questions : [];
const data = 'window.ECG_DATA=' + JSON.stringify({ conditions: conds, index, questions }).replace(/</g, '\\u003c') + ';';
const explain = {}; // L2 story / explanation data, read by src/ui/story.js
if (fs.existsSync(R('data/explain'))) for (const f of fs.readdirSync(R('data/explain')).filter(f => f.endsWith('.json')).sort()) { const x = JSON.parse(read('data/explain/' + f)); explain[x.id] = x; }
const explainJs = 'window.ECG_EXPLAIN=' + JSON.stringify(explain).replace(/</g, '\\u003c') + ';';
const BASE = ['src/engine.js', 'src/measure.js', 'src/paper.js', 'src/quizcore.js', 'src/cards.js', 'src/srs.js', 'src/labmath.js', 'src/ui/savefile.js', 'src/ui/i18n-he.js', 'src/ui/i18n.js', 'src/ui/app.js', 'src/ui/views.js', 'src/ui/quiz.js', 'src/ui/lab.js', 'src/ui/home.js'];
// extension points, in fixed sorted order after the base files: src/ui/i18n/*.js (call ECGUI.registerI18n),
// other src/ui/*.js (call ECGUI.registerRoute / registerHomeCard), src/ui/css/*.css (appended after style.css)
const ls = (d, ext) => (fs.existsSync(R(d)) ? fs.readdirSync(R(d)).filter(f => f.endsWith(ext)).sort().map(f => d + '/' + f) : []);
const jsFiles = [...BASE, ...ls('src/ui/i18n', '.js'), ...ls('src/ui', '.js').filter(f => !BASE.includes(f))];
const js = jsFiles.filter(f => fs.existsSync(R(f))).map(read).join('\n;\n');
const css = [read('src/ui/style.css'), ...ls('src/ui/css', '.css').map(read)].join('\n');
const html = read('tools/template.html')
  .replace('/*CSS*/', () => css)
  .replace('/*DATA*/', () => data + '\n' + explainJs)
  .replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'));
// version tag: read by tools/smoke-live.js and src/ui/report.js
let sha = 'nogit'; try { sha = require('child_process').execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: R(), encoding: 'utf8' }).trim(); } catch (e) { /* not a git checkout */ }
const meta = '<meta name="ecg-version" content="' + new Date().toISOString().slice(0, 10) + '-' + sha + '">';
let out = /<meta charset[^>]*>/i.test(html) ? html.replace(/<meta charset[^>]*>/i, m => m + meta) : meta + html;
// vendored sql.js for the .apkg export: inert text, evaluated only when an .apkg is requested
const vend = fs.existsSync(R('vendor/sql-wasm.js'))
  ? '<script type="text/plain" id="vSqlJs">' + read('vendor/sql-wasm.js').replace(/<\/script/gi, '<\\/script') + '</script>\n<script type="text/plain" id="vSqlWasm">' + fs.readFileSync(R('vendor/sql-wasm.wasm')).toString('base64') + '</script>\n'
  : '';
const end = out.lastIndexOf('</body>');
out = end >= 0 ? out.slice(0, end) + vend + out.slice(end) : out + vend;
fs.mkdirSync(R('dist'), { recursive: true });
fs.writeFileSync(R('dist/ecg-study.html'), out);
console.log('dist/ecg-study.html', (out.length / 1024).toFixed(0) + ' KB', conds.length + ' conditions');
