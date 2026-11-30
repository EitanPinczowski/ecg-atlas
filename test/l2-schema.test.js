'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'data', 'explain');
const ANIMS = ['avnode-fatigue', 'reentry', 'kent', 'flutter-loop', 'af-wavelets', 'bbb-late',
  'injury-current', 'concordance', 'k-ap', 'pen'];
const NOTES = { BR: ['brady'], TA: ['tachy'], AB: ['abnormal', 'abnormal_b'], HS: ['heart'] };

// Pages that exist in extracted/ ("## p.12", "## p.21–23 — …", or a "- p.80 …" note bullet).
const pages = {};
for (const [tag, files] of Object.entries(NOTES)) {
  pages[tag] = new Set();
  for (const f of files) {
    const text = fs.readFileSync(path.join(ROOT, 'extracted', f + '.md'), 'utf8');
    for (const m of text.matchAll(/^(?:## pp?|- p)\.(\d+)(?:[–-](\d+))?/gm)) {
      for (let p = +m[1]; p <= +(m[2] || m[1]); p++) pages[tag].add(p);
    }
  }
}

const ids = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'conditions.index.json'), 'utf8'))
  .conditions.map((c) => c.id));
const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith('.json')) : [];

const HEBREW = /[֐-׿]/;
function both(o, where) {
  assert.ok(o && typeof o.he === 'string' && HEBREW.test(o.he), where + ': Hebrew missing');
  assert.ok(typeof o.en === 'string' && o.en.trim(), where + ': English missing');
}
function sourced(o, where) {
  const src = [].concat(o.src || []);
  assert.ok(src.length || o.external === true, where + ': needs src or external:true');
  for (const s of src) {
    const m = /^(BR|TA|AB|HS) p\.(\d+)$/.exec(s);
    assert.ok(m, where + ': bad src ' + s);
    assert.ok(pages[m[1]].has(+m[2]), where + ': page not in extracted/: ' + s);
  }
}

test('explain files exist', () => assert.ok(files.length > 0));

test('every condition has an explain file with cloze cards', () => {
  for (const id of ids) {
    const f = path.join(DIR, id + '.json');
    assert.ok(fs.existsSync(f), 'missing ' + id);
    assert.ok((JSON.parse(fs.readFileSync(f, 'utf8')).cloze || []).length, 'no cloze: ' + id);
  }
});

for (const f of files) {
  test('explain ' + f, () => {
    const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
    assert.strictEqual(d.id + '.json', f);
    assert.ok(ids.has(d.id), 'unknown condition id');
    both(d.analogy, 'analogy');
    for (const lang of ['he', 'en']) {
      assert.strictEqual(d.quick[lang].length, 3, 'quick.' + lang + ' needs 3 bullets');
      d.quick[lang].forEach((b) => assert.ok(b.trim()));
    }
    // A bullet that is pure notation ("RBBB + LAD = RBBB + LAHB") has no Hebrew words; English prose is still rejected.
    d.quick.he.forEach((b) => assert.ok(HEBREW.test(b) || !/\b[a-z]{3,}\b/.test(b), 'quick.he not Hebrew: ' + b));
    sourced(d.quick, 'quick');
    for (const k of ['exam', 'deep', 'trap']) { both(d[k], k); sourced(d[k], k); }

    assert.ok(d.story.length >= 5 && d.story.length <= 7, 'story needs 5–7 frames');
    d.story.forEach((fr, i) => {
      assert.ok(ANIMS.includes(fr.anim), 'frame ' + i + ': unknown anim ' + fr.anim);
      assert.ok(fr.params && typeof fr.params === 'object', 'frame ' + i + ': params');
      both(fr.cap, 'frame ' + i);
      sourced(fr, 'frame ' + i);
    });

    both(d.predict.q, 'predict.q');
    assert.ok(d.predict.options.length >= 2);
    d.predict.options.forEach((o, i) => both(o, 'option ' + i));
    assert.ok(Number.isInteger(d.predict.answer) && d.predict.options[d.predict.answer], 'predict.answer');

    for (const [i, c] of (d.cloze || []).entries()) {
      both(c, 'cloze ' + i);
      assert.match(c.he, /\{\{c1::[^}]+\}\}/);
      assert.match(c.en, /\{\{c1::[^}]+\}\}/);
      sourced(c, 'cloze ' + i);
    }
  });
}

// B9: the exam tab says the same thing in both languages (on-paper chain + thresholds), and the Hebrew threshold line is Hebrew.
test('exam.he mirrors exam.en, with a Hebrew threshold line', () => {
  const { THR_HE, thrKey } = require(path.join(ROOT, 'tools', 'gen-explain.js'));
  for (const f of files) {
    const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
    const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'conditions', f), 'utf8'));
    const p = c.causalChain.onPaper;
    assert.ok(d.exam.en.startsWith(p.en) && d.exam.he.startsWith(p.he), d.id + ': exam is not built from onPaper in both languages');
    const thr = c.thresholds.filter((t) => t.src && t.src.length);
    assert.strictEqual(/\nThresholds: /.test(d.exam.en), thr.length > 0, d.id + ': exam.en threshold line');
    assert.strictEqual(/\nערכי סף: /.test(d.exam.he), thr.length > 0, d.id + ': exam.he threshold line');
    for (const t of thr) {
      const he = t.he || THR_HE[thrKey(t)];
      assert.ok(he && (HEBREW.test(he) || !/\b[a-z]{3,}\b/.test(he)), d.id + ': no Hebrew for threshold "' + thrKey(t) + '" (add it to data/src/thresholds-he.js)');
      assert.ok(d.exam.he.includes(he), d.id + ': exam.he lacks the Hebrew threshold "' + he + '" (run node tools/gen-explain.js)');
    }
  }
});
