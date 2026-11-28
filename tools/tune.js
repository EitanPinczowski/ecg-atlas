// Dev runner: node tools/tune.js [id ...] [--seeds N] → failure counts per check (presets read straight from data/src/presets.js + data/conditions)
const fs = require('fs'), path = require('path'), E = require('../src/engine.js');
const P = require('../data/src/presets.js'), dir = path.join(__dirname, '..', 'data', 'conditions');
E.registerPresets(fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))));
E.registerPresets(Object.keys(P).map(id => ({ id, preset: P[id].preset })));
const C = require('../test/checks.js');
const args = process.argv.slice(2), ni = args.indexOf('--seeds'), N = ni >= 0 ? +args[ni + 1] : 50, ids = args.filter((a, i) => !a.startsWith('--') && (ni < 0 || i !== ni + 1));
for (const id of (ids.length ? ids : Object.keys(C))) for (const [name, fn] of C[id]) {
  const bad = []; for (let s = 1; s <= N; s++) { try { fn(s); } catch (e) { bad.push(s + ': ' + e.message.split('\n')[0]); } }
  console.log((bad.length ? 'FAIL ' : 'ok   ') + id + ' / ' + name + (bad.length ? ` (${bad.length}/${N}) ` + bad.slice(0, 3).join(' | ') : ''));
}
