const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const K = require('../src/ui/anki-export.js');
const { apply } = require('../data/src/questions-he.js');
const dir = path.join(__dirname, '..', 'data', 'conditions');
const data = {
  conditions: fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))),
  questions: require('../data/questions.json').questions.map(q => apply(structuredClone(q)))
};

test('text export: Anki headers, 3 tab fields per line, every note is a cloze with tags, Hebrew present', () => {
  const notes = K.buildNotes(data), lines = K.toText(notes).trimEnd().split('\n');
  assert.deepStrictEqual(lines.slice(0, 5), ['#separator:tab', '#html:true', '#notetype:Cloze', '#deck:ECG Atlas', '#tags column:3']);
  assert.strictEqual(lines.length - 5, notes.length);
  assert.ok(notes.length > 200, 'notes ' + notes.length);
  for (const l of lines.slice(5)) {
    const f = l.split('\t');
    assert.strictEqual(f.length, 3, l.slice(0, 80));
    assert.strictEqual((f[0].match(/\{\{c1::[^]*?\}\}/g) || []).length, 1, f[0].slice(0, 120));
    assert.match(f[2], /^ECG /);
  }
  assert.match(lines.join(''), /[֐-׿]/);
  assert.strictEqual(new Set(notes.map(n => n.id)).size, notes.length);
});

test('category filter and cloze number', () => {
  const only = K.buildNotes(data, { cat: 'brady' });
  assert.ok(only.length && only.every(n => n.cat === 'brady'));
  assert.strictEqual(K.clozeNumber('≥120 ms'), '≥{{c1::120}} ms');
  assert.strictEqual(K.clozeNumber('none'), null);
});

test('sha1 and crc32 match Node', () => {
  for (const s of ['', 'abc', 'שלום ECG', 'x'.repeat(200)]) assert.strictEqual(K.sha1hex(s), crypto.createHash('sha1').update(s).digest('hex'));
  if (zlib.crc32) assert.strictEqual(K.crc32(Buffer.from('hello')), zlib.crc32(Buffer.from('hello')));
});

// reader for stored (uncompressed) zips
function unzip(buf) {
  const b = Buffer.from(buf), out = {}; let p = 0;
  while (b.readUInt32LE(p) === 0x04034b50) {
    const size = b.readUInt32LE(p + 18), n = b.readUInt16LE(p + 26), x = b.readUInt16LE(p + 28), name = b.toString('utf8', p + 30, p + 30 + n);
    const body = b.subarray(p + 30 + n + x, p + 30 + n + x + size);
    assert.strictEqual(K.crc32(body), b.readUInt32LE(p + 14), name + ' crc');
    out[name] = body; p += 30 + n + x + size;
  }
  assert.strictEqual(b.readUInt32LE(p), 0x02014b50, 'central directory follows');
  assert.strictEqual(b.readUInt32LE(b.length - 22), 0x06054b50, 'end record');
  return out;
}

const vendored = path.join(__dirname, '..', 'vendor', 'sql-wasm.js');
test('.apkg reopens: notes, cards, media, UTF-8 Hebrew, collection schema', { skip: !fs.existsSync(vendored) && 'sql.js not vendored' }, async () => {
  const SQL = await require(vendored)({ wasmBinary: fs.readFileSync(path.join(__dirname, '..', 'vendor', 'sql-wasm.wasm')) });
  const notes = K.buildNotes(data, { images: true }), media = {};
  const imgs = notes.filter(n => n.image);
  imgs.slice(1).forEach(n => (media[n.image] = new Uint8Array([0x89, 0x50, 0x4e, 0x47, n.image.length])));
  const files = unzip(K.buildApkg(SQL, notes, media, 1765000000000));
  const map = JSON.parse(files.media.toString('utf8'));
  assert.strictEqual(Object.keys(map).length, imgs.length - 1);
  for (const k of Object.keys(map)) assert.ok(files[k] && media[map[k]], 'media ' + k);
  const db = new SQL.Database(new Uint8Array(files['collection.anki2']));
  const one = q => db.exec(q)[0].values[0][0];
  assert.strictEqual(one('SELECT count(*) FROM notes'), notes.length - 1, 'the note whose image is missing is skipped');
  assert.strictEqual(one('SELECT count(*) FROM cards'), notes.length - 1);
  assert.strictEqual(one('SELECT count(*) FROM cards c JOIN notes n ON n.id = c.nid'), notes.length - 1);
  assert.strictEqual(one('SELECT count(DISTINCT guid) FROM notes'), notes.length - 1);
  assert.strictEqual(one('SELECT ver FROM col'), 11);
  assert.deepStrictEqual(db.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")[0].values.map(v => v[0]), ['cards', 'col', 'graves', 'notes', 'revlog']);
  const [models, decks] = db.exec('SELECT models, decks FROM col')[0].values[0].map(s => JSON.parse(s));
  const model = Object.values(models)[0];
  assert.strictEqual(model.type, 1, 'cloze model');
  assert.deepStrictEqual(model.flds.map(f => f.name), ['Text', 'English', 'Hebrew', 'Source']);
  const names = Object.values(decks).map(d => d.name);
  for (const c of new Set(notes.map(n => n.cat))) assert.ok(names.includes('ECG Atlas::' + K.DECKS[c]), 'deck ' + c);
  const ids = new Set(Object.keys(decks).map(Number));
  for (const [did] of db.exec('SELECT DISTINCT did FROM cards')[0].values) assert.ok(ids.has(did), 'card deck exists ' + did);
  for (const [flds, tags] of db.exec('SELECT flds, tags FROM notes')[0].values) { assert.strictEqual(flds.split('\x1f').length, 4); assert.match(tags, /^ ECG .* $/); }
  assert.match(one("SELECT flds FROM notes WHERE flds LIKE '%מה רואים%' LIMIT 1"), /מה רואים ב-ECG\?/);
  db.close();
});
