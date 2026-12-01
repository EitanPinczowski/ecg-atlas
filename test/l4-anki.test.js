const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const K = require('../src/ui/anki-export.js'), C = require('../src/cards.js');
const { data } = require('./helpers/anki-data.js');
const nCards = terms => C.buildCards(data, { terms }).length;

test('text export: Basic headers, 3 tab fields per line, no term cards by default, no pictures, Hebrew present', () => {
  const notes = K.buildNotes(data), lines = K.toText(notes).trimEnd().split('\n');
  assert.deepStrictEqual(lines.slice(0, 5), ['#separator:tab', '#html:true', '#notetype:Basic', '#deck:ECG Atlas', '#tags column:3']);
  assert.strictEqual(lines.length - 5, notes.length);
  assert.strictEqual(notes.length, nCards(false), 'one note per buildCards card');
  assert.ok(notes.every(n => n.type !== 'term') && !notes.some(n => n.deckKey === 'terms'), 'no term cards by default');
  assert.ok(notes.length > 600, 'notes ' + notes.length);
  for (const l of lines.slice(5)) {
    const f = l.split('\t');
    assert.strictEqual(f.length, 3, l.slice(0, 80));
    assert.ok(f[0].length && f[1].length, 'front and back are filled');
    assert.match(f[2], /^ECG .*level::[123]/);
  }
  assert.ok(!/<img/i.test(lines.join('\n')), 'the text export has no pictures');
  assert.match(lines.join(''), /[֐-׿]/);
  assert.strictEqual(new Set(notes.map(n => n.id)).size, notes.length);
  assert.ok(notes.every(n => !n.imgFront && !n.imgBack), 'no picture files without images:true');
});

test('terms option adds the term cards in their own deck; category filter; cloze helper', () => {
  const all = K.buildNotes(data, { terms: true });
  assert.strictEqual(all.length, nCards(true));
  const t = all.filter(n => n.deckKey === 'terms');
  assert.ok(t.length > 300 && t.every(n => n.type === 'term'), 'terms ' + t.length);
  const only = K.buildNotes(data, { cat: 'brady' });
  assert.ok(only.length && only.every(n => n.cat === 'brady'));
  assert.strictEqual(K.clozeNumber('≥120 ms'), '≥{{c1::120}} ms');
  assert.strictEqual(K.clozeNumber('none'), null);
});

test('notes follow buildCards order: level, then High-yield first; tags and cloze syntax', () => {
  const notes = K.buildNotes(data, { terms: true });
  const gen = notes.filter(n => n.type !== 'quiz' && n.deckKey !== 'terms');
  let prev = [0, 0];
  for (const n of gen) { const k = [n.level, n.yield === 'High' ? 0 : 1]; assert.ok(k[0] > prev[0] || (k[0] === prev[0] && k[1] >= prev[1]), n.id + ' out of order'); prev = k; }
  assert.deepStrictEqual(notes.map(n => n.order), notes.map((_, i) => i + 1));
  for (const n of notes) {
    assert.ok(n.tags.includes('ECG') && n.tags.includes('level::' + n.level) && n.tags.includes('type::' + n.type) && n.tags.includes(n.cat), n.id);
    assert.strictEqual(n.tags.includes('HighYield'), n.yield === 'High', n.id);
  }
  const cl = notes.filter(n => n.kind === 'cloze');
  assert.ok(cl.length > 30);
  for (const n of cl) assert.strictEqual((n.text.match(/\{\{c1::[^]*?\}\}/g) || []).length, 1, n.text.slice(0, 120));
});

test('picture specs: every ECG-type card gets a front picture, backs share files, widths are capped', () => {
  const notes = K.buildNotes(data, { images: true }), specs = K.mediaSpecs(notes);
  for (const n of notes) if (n.type === 'ecg' || n.type === 'quiz' || n.type === 'compare' || n.type === 'ladder') assert.ok(n.imgFront, n.id + ' has a front picture');
  for (const [name, s] of Object.entries(specs)) { assert.match(name, /^ecg_[0-9a-f]{14}\.jpg$/); assert.ok(s.maxW <= 1100 && (s.thumb ? s.maxW <= 520 : true), name); }
  assert.ok(Object.keys(specs).length > 300 && Object.keys(specs).length < 1400, 'unique pictures ' + Object.keys(specs).length);
  assert.strictEqual(K.mediaName(specs[Object.keys(specs)[0]]), Object.keys(specs)[0]);
});

test('sha1 and crc32 match Node', () => {
  for (const s of ['', 'abc', 'שלום ECG', 'x'.repeat(200)]) assert.strictEqual(K.sha1hex(s), crypto.createHash('sha1').update(s).digest('hex'));
  if (zlib.crc32) assert.strictEqual(K.crc32(Buffer.from('hello')), zlib.crc32(Buffer.from('hello')));
});

const { inspectApkg } = require('./helpers/apkg.js');
const vendored = path.join(__dirname, '..', 'vendor', 'sql-wasm.js');


test('.apkg reopens: Basic + Cloze models, notes = cards, media for every img, UTF-8 Hebrew, due order, size', { skip: !fs.existsSync(vendored) && 'sql.js not vendored' }, async () => {
  const SQL = await require(vendored)({ wasmBinary: fs.readFileSync(path.join(__dirname, '..', 'vendor', 'sql-wasm.wasm')) });
  for (const terms of [false, true]) {
    const notes = K.buildNotes(data, { images: true, terms }), media = {};
    assert.strictEqual(notes.length, nCards(terms));
    for (const f of Object.keys(K.mediaSpecs(notes))) media[f] = new Uint8Array([0xff, 0xd8, 0xff, f.length]);
    const r = inspectApkg(SQL, K.buildApkg(SQL, notes, media, 1765000000000), notes, 100);
    assert.ok(r.size < 30 * 1048576, 'size ' + r.size);
  }
  // a picture whose file is missing is left out; the note stays
  const notes = K.buildNotes(data, { images: true, cat: 'brady' });
  const r = inspectApkg(SQL, K.buildApkg(SQL, notes, {}, 1765000000000), notes, 0);
  assert.strictEqual(r.n, notes.length); assert.strictEqual(r.media, 0);
});
