// E1 coverage gate: runs the Node unit tests with coverage and fails below the thresholds.
//   node tools/lint-coverage.js   → ≥90% lines on each core file, ≥80% lines overall (src/ without the DOM-only src/ui/)
'use strict';
const cp = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..');
const CORE = /(^|\/)src\/(quizcore|measure|srs|scheduler|fsrs|sched\w*)\.js$/; // srs.js = the FSRS review scheduler
const BROWSER_ONLY = /^(e2-engine|e2-presets|e4-|e5-|e6-|e7-|e8-|e10-|dist|tour|b-counter-ui|c-(a11y|explain|layout|perf|terms)|l4-browser)/;

module.exports = { CORE, BROWSER_ONLY };
if (require.main === module) main();

function main() {
  const tests = fs.readdirSync(path.join(ROOT, 'test')).filter(f => f.endsWith('.test.js') && !BROWSER_ONLY.test(f)).map(f => 'test/' + f);
  const out = path.join(os.tmpdir(), `ecg-lcov-${process.pid}.info`);
  const r = cp.spawnSync(process.execPath, ['--test', '--experimental-test-coverage', '--test-coverage-include=src/**/*.js', '--test-coverage-exclude=src/ui/**',
    '--test-reporter=dot', '--test-reporter-destination=stdout', '--test-reporter=lcov', `--test-reporter-destination=${out}`, ...tests],
    // fewer seeds: line coverage does not need them, and the full sweep runs in the ordinary test step
    { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8, env: Object.assign({ ECG_SEEDS: '5' }, process.env) });

  const files = [];
  for (const block of (fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '').split('end_of_record')) {
    const name = /SF:(.*)/.exec(block), lf = /\nLF:(\d+)/.exec(block), lh = /\nLH:(\d+)/.exec(block);
    if (name && lf) files.push({ file: name[1].trim().replace(/\\/g, '/'), found: +lf[1], hit: +lh[1] });
  }
  fs.rmSync(out, { force: true });

  const problems = [];
  if (r.status !== 0) problems.push('unit tests failed:\n' + r.stdout.slice(-2000));
  if (!files.length) problems.push('no coverage data');
  const pct = (h, f) => (f ? 100 * h / f : 100);
  let found = 0, hit = 0;
  for (const f of files) {
    found += f.found; hit += f.hit;
    const p = pct(f.hit, f.found), core = CORE.test(f.file);
    console.log(`${p.toFixed(1).padStart(5)}%  ${core ? 'core ' : '     '}${f.file}`);
    if (core && p < 90) problems.push(`${f.file}: ${p.toFixed(1)}% < 90%`);
  }
  const all = pct(hit, found);
  console.log(`${all.toFixed(1).padStart(5)}%  overall`);
  if (all < 80) problems.push(`overall ${all.toFixed(1)}% < 80%`);
  if (problems.length) { console.error('COVERAGE FAIL\n' + problems.join('\n')); process.exit(1); }
  console.log('coverage ok');
}
