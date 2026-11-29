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
const BASE = ['src/engine.js', 'src/measure.js', 'src/paper.js', 'src/quizcore.js', 'src/labmath.js', 'src/ui/savefile.js', 'src/ui/i18n-he.js', 'src/ui/i18n.js', 'src/ui/app.js', 'src/ui/views.js', 'src/ui/quiz.js', 'src/ui/lab.js', 'src/ui/home.js'];
// extension points, in fixed sorted order after the base files: src/ui/i18n/*.js (call ECGUI.registerI18n),
// other src/ui/*.js (call ECGUI.registerRoute / registerHomeCard), src/ui/css/*.css (appended after style.css)
const ls = (d, ext) => (fs.existsSync(R(d)) ? fs.readdirSync(R(d)).filter(f => f.endsWith(ext)).sort().map(f => d + '/' + f) : []);
const jsFiles = [...BASE, ...ls('src/ui/i18n', '.js'), ...ls('src/ui', '.js').filter(f => !BASE.includes(f))];
const js = jsFiles.filter(f => fs.existsSync(R(f))).map(read).join('\n;\n');
const css = [read('src/ui/style.css'), ...ls('src/ui/css', '.css').map(read)].join('\n');
const html = read('tools/template.html')
  .replace('/*CSS*/', () => css)
  .replace('/*DATA*/', () => data)
  .replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync(R('dist'), { recursive: true });
fs.writeFileSync(R('dist/ecg-study.html'), html);
console.log('dist/ecg-study.html', (html.length / 1024).toFixed(0) + ' KB', conds.length + ' conditions');
