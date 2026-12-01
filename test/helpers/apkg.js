const assert = require('node:assert');
const K = require('../../src/ui/anki-export.js');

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

// re-opens an .apkg with sql.js and checks it against the notes it was built from (also used by the in-browser test in l4-browser.test.js)
function inspectApkg(SQL, bytes, notes, minPictures) {
  const files = unzip(bytes), map = JSON.parse(files.media.toString('utf8'));
  const db = new SQL.Database(new Uint8Array(files['collection.anki2'])), one = q => db.exec(q)[0].values[0][0];
  assert.strictEqual(one('SELECT count(*) FROM notes'), notes.length);
  assert.strictEqual(one('SELECT count(*) FROM cards'), notes.length);
  assert.strictEqual(one('SELECT count(*) FROM cards c JOIN notes n ON n.id = c.nid'), notes.length);
  assert.strictEqual(one('SELECT count(DISTINCT guid) FROM notes'), notes.length);
  assert.strictEqual(one('SELECT ver FROM col'), 11);
  assert.deepStrictEqual(db.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")[0].values.map(v => v[0]), ['cards', 'col', 'graves', 'notes', 'revlog']);
  const [models, decks, dconf] = db.exec('SELECT models, decks, dconf FROM col')[0].values[0].map(s => JSON.parse(s));
  const ms = Object.values(models).sort((a, b) => a.type - b.type);
  assert.deepStrictEqual(ms.map(m => [m.type, m.flds.map(f => f.name).join('/')]), [[0, 'Front/Back'], [1, 'Text/Extra']], 'Basic + Cloze models');
  assert.strictEqual(ms[0].tmpls[0].qfmt, '{{Front}}'); assert.strictEqual(ms[0].tmpls[0].afmt, '{{FrontSide}}<hr id=answer>{{Back}}');
  assert.match(ms[0].css, /direction:rtl/);
  assert.strictEqual(dconf[1].new.perDay, 40);
  const names = Object.values(decks).map(d => d.name);
  for (const k of new Set(notes.map(n => n.deckKey))) assert.ok(names.includes('ECG Atlas::' + (k === 'terms' ? K.TERMS_DECK : K.DECKS[k])), 'deck ' + k);
  assert.strictEqual(names.includes('ECG Atlas::' + K.TERMS_DECK), notes.some(n => n.deckKey === 'terms'), 'Terms subdeck only when included');
  assert.match(Object.values(decks).find(d => d.name === 'ECG Atlas').desc, /40/);
  const ids = new Set(Object.keys(decks).map(Number));
  for (const [did] of db.exec('SELECT DISTINCT did FROM cards')[0].values) assert.ok(ids.has(did), 'card deck exists ' + did);
  const usedModels = db.exec('SELECT mid, count(*) FROM notes GROUP BY mid')[0].values.map(v => v[0]);
  assert.strictEqual(usedModels.length, 2, 'both note types are used');
  const rows = db.exec('SELECT n.flds, n.tags, c.due FROM notes n JOIN cards c ON c.nid = n.id ORDER BY c.due')[0].values;
  const used = new Set(), mediaNames = new Set(Object.values(map));
  for (const [flds, tags] of rows) {
    assert.strictEqual(flds.split('\x1f').length, 2); assert.match(tags, /^ ECG .* $/); assert.match(tags, /level::[123]/);
    for (const m of flds.matchAll(/<img src="([^"]+)"/g)) { used.add(m[1]); assert.ok(mediaNames.has(m[1]), 'img has media entry: ' + m[1]); }
  }
  for (const k of Object.keys(map)) assert.ok(files[k] && files[k].length > 0, 'media body ' + k);
  assert.strictEqual(mediaNames.size, used.size, 'no unused media');
  assert.ok(used.size >= (minPictures || 0), 'pictures ' + used.size);
  assert.ok(rows.some(r => /[֐-׿]/.test(r[0])), 'Hebrew survives UTF-8');
  assert.match(rows.map(r => r[0]).join(''), /מה רואים באק"ג\?/);
  // due order = buildNotes order = level, then High-yield first
  assert.deepStrictEqual(db.exec('SELECT due FROM cards ORDER BY nid')[0].values.map(v => v[0]), notes.map(n => n.order));
  const lvl = db.exec("SELECT n.tags FROM notes n JOIN cards c ON c.nid = n.id WHERE n.tags NOT LIKE '%type::quiz%' AND n.tags NOT LIKE '%type::term%' ORDER BY c.due")[0].values;
  let prevL = 0, prevH = 0;
  for (const [tags] of lvl) { const L = +/level::(\d)/.exec(tags)[1], hy = / HighYield /.test(tags) ? 0 : 1; assert.ok(L > prevL || (L === prevL && hy >= prevH), 'due order ' + tags); prevL = L; prevH = hy; }
  db.close();
  return { n: notes.length, size: bytes.length, media: Object.keys(map).length };
}
module.exports = { inspectApkg, unzip };
