/* Anki export (#anki). Two routes:
   1) "Copy as Anki text": tab-separated Basic notes (Front, Back, Tags). Works everywhere, no pictures.
   2) .apkg file: Basic + Cloze notes built from ECGCards.buildCards (src/cards.js), one subdeck per subject (+ Terms if asked), tags,
      new-card order (`due`) = level 1 -> 3 with High-yield first, and JPEG pictures drawn by renderCardImage (src/ui/card-images.js).
      Only in the offline HTML file (the shared link cannot save files for viewers without a Claude account). Needs the vendored sql.js inlined by build.js.
   The note builder, zip writer and collection writer are pure and exported for Node tests. */
(function () {
  'use strict';
  const DECKS = { brady: 'Brady / AV block', tachy: 'Tachycardia', conduction: 'Conduction', ischemia: 'Ischaemia', electrolytes: 'Electrolytes', chambers: 'Chambers', ref: 'Basics', other: 'Other' };
  const TERMS_DECK = 'Terms / מונחים', ROOT = 'ECG Atlas', DECK_KEYS = Object.keys(DECKS).concat(['terms']);
  const Cards = typeof module !== 'undefined' && module.exports ? require('../cards.js') : window.ECGCards;

  // ---------------- notes ----------------
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\t/g, ' ');
  const escBr = s => esc(String(s == null ? '' : s).replace(/\r/g, '')).replace(/\n/g, '<br>');
  // text inside a cloze: "::" and "}}" would end it early
  const inCloze = s => escBr(s).replace(/::/g, ':').replace(/\}\}/g, '} }');
  const he = s => '<div class="he" dir="rtl">' + s + '</div>', en = s => '<div class="en" dir="ltr">' + s + '</div>';
  const tag = s => String(s).replace(/\s+/g, '_');
  const srcHtml = (src, external) => (src = [].concat(src || []), src.length ? '<div class="src" dir="ltr">' + esc(src.join(' · ')) + '</div>' : '') + (external ? '<div class="src"><span class="ext">[חיצוני]</span> <span class="ext" dir="ltr">[external]</span></div>' : '');
  // Hebrew first, English below (only when the English is a real second language, not the same text)
  const bi = (o, real) => he(escBr(o.he)) + (real !== false && o.en && o.en !== o.he ? en(escBr(o.en)) : '');

  // first number of a threshold value (after a comparator if there is one) becomes the cloze
  function clozeNumber(value) {
    const s = String(value || '');
    let m = /(?:[<>≥≤]=?|over|above|below)\s*(\d+(?:\.\d+)?)/.exec(s), i, n;
    if (m) { n = m[1]; i = m.index + m[0].lastIndexOf(n); } else { m = /\d+(?:\.\d+)?/.exec(s); if (!m) return null; n = m[0]; i = m.index; }
    return esc(s.slice(0, i)) + '{{c1::' + n + '}}' + esc(s.slice(i + n.length));
  }
  // buildCards writes a cloze as "...{{350}}..." -> Anki's "{{c1::350}}"
  const ankiCloze = t => String(t).split(/(\{\{[^}]*\}\})/).map(p => { const m = /^\{\{([^}]*)\}\}$/.exec(p); return m ? '{{c1::' + inCloze(m[1]) + '}}' : escBr(p); }).join('');

  const stable = o => (o && typeof o === 'object' ? (Array.isArray(o) ? '[' + o.map(stable).join(',') + ']' : '{' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + stable(o[k])).join(',') + '}') : JSON.stringify(o));
  // picture widths (px): the whole .apkg has to stay under ~30 MB, and a 12-lead tracing is JPEG-heavy (grid lines), so tracings are about 520 wide
  const WIDTH = { ecg: { front: 520, back: 500 }, compare: { front: 400, back: 400 }, zoom: { front: 700, back: 700 }, ladder: { front: 700, back: 700 } };
  const sized = (spec, side) => Object.assign({}, spec, { maxW: spec.thumb ? Math.min(spec.maxW || 480, 480) : spec.maxW || ((WIDTH[spec.kind] || {})[side]) || 1100 });
  const mediaName = spec => 'ecg_' + sha1hex(stable(spec)).slice(0, 14) + '.jpg';

  // quiz cards keep their text in the questions file: the correct option of every step
  function quizBack(q) {
    return (q.steps || []).map(s => { const ok = (s.options || []).find(o => o.correct); if (!ok) return '';
      return he('<b>' + escBr(s.ask.he || s.ask.en) + '</b><br>' + escBr(ok.text_he || ok.text) + (ok.why ? '<br><small>' + escBr(ok.why_he || ok.why) + '</small>' : '')); }).join('');
  }
  // the front picture of a card: its own spec, else (legacy ECG / hidden-leads / quiz cards) a plain tracing with a fixed seed
  function frontSpec(c, q) {
    if (c.image) return c.image;
    if (c.type === 'quiz' && q && q.ecg && q.ecg.c && q.ecg.c.length) return { kind: 'ecg', cond: q.ecg.c[0].id, cs: q.ecg.c, seed: Cards.seedOf(c.id, 'exp') };
    if ((c.type === 'ecg' || c.type === 'occl') && c.cond) return { kind: 'ecg', cond: c.cond, seed: c.imageBack && c.imageBack.seed ? c.imageBack.seed : Cards.seedOf(c.id, 'exp') };
    return null;
  }
  const backSpec = c => c.imageBack || (c.type === 'occl' && c.cond ? { kind: 'ecg', cond: c.cond, seed: Cards.seedOf(c.id, 'exp'), annotate: true } : null);

  /* data = {conditions, questions, explain}; opts: {cat, terms (default false), images (default false)}.
     note = {id, cat, deckKey, kind:'basic'|'cloze', type, level, yield, cond, tags, front, back (html, no pictures), text/extra (cloze),
             src (text), specFront?, specBack?, imgFront?, imgBack? (media file names), order}   in buildCards order (= Anki new-card order). */
  function buildNotes(data, opts) {
    const o = opts || {}, names = Object.fromEntries((data.conditions || []).map(c => [c.id, c.names || { en: c.id, he: c.id }]));
    const Q = Object.fromEntries((data.questions || []).map(q => [q.id, q]));
    const cards = Cards.buildCards({ conditions: data.conditions, questions: data.questions, explain: data.explain || {} }, { terms: !!o.terms });
    const out = [];
    for (const c of cards) {
      if (o.cat && c.cat !== o.cat) continue;
      const q = c.qid ? Q[c.qid] : null, nm = names[c.cond] || { en: c.cond, he: c.cond };
      const tail = srcHtml(c.src, c.external);
      const n = { id: c.id, cat: c.cat, deckKey: c.deck === 'terms' ? 'terms' : (DECKS[c.cat] ? c.cat : 'other'), type: c.type, level: c.level, yield: c.yield, cond: c.cond, kind: 'basic',
        tags: ['ECG', tag(c.cat), tag(c.cond || 'none'), 'level::' + c.level, 'type::' + c.type].concat(c.hy ? ['HighYield'] : []),
        src: [].concat(c.src || []).join(' · ') + (c.external ? ' [external]' : ''), order: out.length + 1 };
      n.front = bi(c.front, c.heReal);
      n.back = (q ? quizBack(q) : bi(c.back, c.heReal)) + tail;
      if (c.type === 'cloze' && c.text && /\{\{[^}]*\}\}/.test(c.text)) {
        n.kind = 'cloze';
        n.text = he('השלם: ' + escBr(nm.he)) + en(ankiCloze(c.text));
        n.extra = (c.heReal ? he(escBr(c.back.he)) : '') + tail;
      }
      if (o.images) {
        const f = frontSpec(c, q), b = backSpec(c);
        if (f && n.kind === 'basic') { n.specFront = sized(f, 'front'); n.imgFront = mediaName(n.specFront); }
        if (b) { n.specBack = sized(b, 'back'); n.imgBack = mediaName(n.specBack); }
      }
      out.push(n);
    }
    return out;
  }
  // {file name: spec} of every picture the notes need (identical specs share one file)
  function mediaSpecs(notes) { const m = {}; for (const n of notes) { if (n.imgFront) m[n.imgFront] = n.specFront; if (n.imgBack) m[n.imgBack] = n.specBack; } return m; }

  // tab-separated text with Anki's file headers: Basic note type, Front, Back, Tags. No pictures.
  function toText(notes) {
    const head = ['#separator:tab', '#html:true', '#notetype:Basic', '#deck:' + ROOT, '#tags column:3'];
    return head.concat(notes.map(n => [n.front, n.back, n.tags.join(' ')].map(s => s.replace(/[\t\r\n]+/g, ' ')).join('\t'))).join('\n') + '\n';
  }

  // ---------------- zip (stored, no compression) ----------------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  const utf8 = s => new TextEncoder().encode(s);
  // files: [[name, Uint8Array]]
  function zip(files) {
    const parts = [], central = []; let off = 0;
    const rec = (size, fill) => { const b = new Uint8Array(size), v = new DataView(b.buffer); fill(v, b); return b; };
    for (const [name, data] of files) {
      const nm = utf8(name), crc = crc32(data);
      const local = rec(30 + nm.length, (v, b) => { v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x800, true); v.setUint16(12, 0x21, true); v.setUint32(14, crc, true); v.setUint32(18, data.length, true); v.setUint32(22, data.length, true); v.setUint16(26, nm.length, true); b.set(nm, 30); });
      central.push(rec(46 + nm.length, (v, b) => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); v.setUint16(6, 20, true); v.setUint16(8, 0x800, true); v.setUint16(14, 0x21, true); v.setUint32(16, crc, true); v.setUint32(20, data.length, true); v.setUint32(24, data.length, true); v.setUint16(28, nm.length, true); v.setUint32(42, off, true); b.set(nm, 46); }));
      parts.push(local, data); off += local.length + data.length;
    }
    const cdSize = central.reduce((s, c) => s + c.length, 0);
    const end = rec(22, v => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, cdSize, true); v.setUint32(16, off, true); });
    const all = [...parts, ...central, end], out = new Uint8Array(all.reduce((s, c) => s + c.length, 0)); let p = 0;
    for (const c of all) { out.set(c, p); p += c.length; }
    return out;
  }

  // ---------------- collection ----------------
  function sha1hex(str) {
    const m = utf8(str), n = ((m.length + 8 >> 6) + 1) * 16, w = new Int32Array(n);
    for (let i = 0; i < m.length; i++) w[i >> 2] |= m[i] << (24 - (i % 4) * 8);
    w[m.length >> 2] |= 0x80 << (24 - (m.length % 4) * 8); w[n - 1] = m.length * 8;
    const h = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476, 0xc3d2e1f0 | 0], x = new Int32Array(80), rol = (v, s) => (v << s) | (v >>> (32 - s));
    for (let i = 0; i < n; i += 16) {
      let [a, b, c, d, e] = h;
      for (let j = 0; j < 80; j++) {
        x[j] = j < 16 ? w[i + j] : rol(x[j - 3] ^ x[j - 8] ^ x[j - 14] ^ x[j - 16], 1);
        const f = j < 20 ? ((b & c) | (~b & d)) + 0x5a827999 : j < 40 ? (b ^ c ^ d) + 0x6ed9eba1 : j < 60 ? ((b & c) | (b & d) | (c & d)) - 0x70e44324 : (b ^ c ^ d) - 0x359d3e2a;
        const t = (rol(a, 5) + f + e + x[j]) | 0; e = d; d = c; c = rol(b, 30); b = a; a = t;
      }
      [a, b, c, d, e].forEach((v, k) => (h[k] = (h[k] + v) | 0));
    }
    return h.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
  }

  const MODEL_ID = 1765000000001, BASIC_ID = 1765000000002, deckId = key => 1765000000100 + Math.max(0, DECK_KEYS.indexOf(key));
  const strip = s => s.replace(/<img[^>]*src="([^"]+)"[^>]*>/g, ' $1 ').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const imgTag = f => (f ? '<div class="pic"><img src="' + f + '"></div>' : '');
  const deckName = key => ROOT + '::' + (key === 'terms' ? TERMS_DECK : DECKS[key] || key);
  const DESC = 'ECG Atlas. Cards run level 1 (remember) → 2 (recognize) → 3 (reason), High-yield first. Suggested: about 40 new cards a day.<br>' +
    'מסודר לפי רמות: 1 לזכור, 2 לזהות, 3 לנמק; High-yield קודם. מומלץ בערך 40 כרטיסים חדשים ביום.';

  const SCHEMA = `CREATE TABLE col (id integer primary key, crt integer not null, mod integer not null, scm integer not null, ver integer not null, dty integer not null, usn integer not null, ls integer not null, conf text not null, models text not null, decks text not null, dconf text not null, tags text not null);
    CREATE TABLE notes (id integer primary key, guid text not null, mid integer not null, mod integer not null, usn integer not null, tags text not null, flds text not null, sfld integer not null, csum integer not null, flags integer not null, data text not null);
    CREATE TABLE cards (id integer primary key, nid integer not null, did integer not null, ord integer not null, mod integer not null, usn integer not null, type integer not null, queue integer not null, due integer not null, ivl integer not null, factor integer not null, reps integer not null, lapses integer not null, left integer not null, odue integer not null, odid integer not null, flags integer not null, data text not null);
    CREATE TABLE revlog (id integer primary key, cid integer not null, usn integer not null, ease integer not null, ivl integer not null, lastIvl integer not null, factor integer not null, time integer not null, type integer not null);
    CREATE TABLE graves (usn integer not null, oid integer not null, type integer not null);
    CREATE INDEX ix_notes_usn on notes (usn); CREATE INDEX ix_cards_usn on cards (usn); CREATE INDEX ix_revlog_usn on revlog (usn);
    CREATE INDEX ix_cards_nid on cards (nid); CREATE INDEX ix_cards_sched on cards (did, queue, due); CREATE INDEX ix_revlog_cid on revlog (cid); CREATE INDEX ix_notes_csum on notes (csum);`;

  const CSS = '.card{font-family:Arial,"Segoe UI",sans-serif;font-size:20px;text-align:start;color:black;background:white;max-width:760px;margin:0 auto}' +
    '.he{direction:rtl;text-align:right;margin:4px 0}.en{direction:ltr;text-align:left;color:#444;font-size:17px;margin:4px 0}' +
    '.cloze{font-weight:bold;color:#0a6870}img{max-width:100%;height:auto}.pic{text-align:center;margin:8px 0}' +
    '.src{font-size:12px;color:#777;margin-top:8px;text-align:left}.ext{color:#b45309;font-weight:bold}small{color:#555}' +
    '.nightMode.card,.night_mode.card{color:#eee;background:#222}.nightMode .en,.night_mode .en{color:#bbb}';

  function colRow(deckKeys, nowS, nNotes) {
    const fld = (name, ord) => ({ name, ord, sticky: false, rtl: false, font: 'Arial', size: 20, media: [] });
    const base = { mod: nowS, usn: -1, sortf: 0, did: 1, tags: [], vers: [], css: CSS, latexPre: '', latexPost: '' };
    const tm = (name, qfmt, afmt) => [{ name, ord: 0, qfmt, afmt, did: null, bqfmt: '', bafmt: '' }];
    const cloze = Object.assign({ id: MODEL_ID, name: 'ECG Atlas Cloze', type: 1, req: [[0, 'any', [0]]], flds: ['Text', 'Extra'].map(fld), tmpls: tm('Cloze', '{{cloze:Text}}', '{{cloze:Text}}<hr id=answer>{{Extra}}') }, base);
    const basic = Object.assign({ id: BASIC_ID, name: 'ECG Atlas Basic', type: 0, req: [[0, 'all', [0]]], flds: ['Front', 'Back'].map(fld), tmpls: tm('Card 1', '{{Front}}', '{{FrontSide}}<hr id=answer>{{Back}}') }, base);
    const deck = (id, name, desc) => ({ id, name, mod: nowS, usn: -1, lrnToday: [0, 0], revToday: [0, 0], newToday: [0, 0], timeToday: [0, 0], collapsed: false, browserCollapsed: false, desc: desc || '', dyn: 0, conf: 1, extendNew: 0, extendRev: 0 });
    const rootId = deckId('x') - 1, decks = { 1: deck(1, 'Default'), [rootId]: deck(rootId, ROOT, DESC) };
    for (const k of deckKeys) decks[deckId(k)] = deck(deckId(k), deckName(k));
    const dconf = { 1: { id: 1, name: 'Default', mod: 0, usn: 0, maxTaken: 60, autoplay: true, timer: 0, replayq: true, dyn: false,
      new: { delays: [1, 10], ints: [1, 4, 0], initialFactor: 2500, order: 1, perDay: 40, bury: false }, rev: { perDay: 200, ease4: 1.3, ivlFct: 1, maxIvl: 36500, bury: false, hardFactor: 1.2 }, lapse: { delays: [10], mult: 0, minInt: 1, leechFails: 8, leechAction: 1 } } };
    const conf = { activeDecks: [1], curDeck: 1, newSpread: 0, collapseTime: 1200, timeLim: 0, estTimes: true, dueCounts: true, curModel: BASIC_ID, nextPos: nNotes + 1, sortType: 'noteFld', sortBackwards: false, addToCur: true };
    return [1, nowS, nowS * 1000, nowS * 1000, 11, 0, 0, 0, JSON.stringify(conf), JSON.stringify({ [MODEL_ID]: cloze, [BASIC_ID]: basic }), JSON.stringify(decks), JSON.stringify(dconf), '{}'];
  }

  /* SQL = initialised sql.js module; media = {filename: Uint8Array}; a picture whose file is missing is left out, the note stays.
     `due` = the note's place in buildCards order, so Anki introduces level 1 -> 3, High-yield first. */
  function buildApkg(SQL, notes, media, now) {
    const t = now || Date.now(), nowS = Math.floor(t / 1000), has = f => (f && media[f] ? f : null);
    const db = new SQL.Database(), used = [];
    const use = f => { if (f && !used.includes(f)) used.push(f); return f; };
    try {
      db.run(SCHEMA);
      db.run('INSERT INTO col VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', colRow([...new Set(notes.map(n => n.deckKey))], nowS, notes.length));
      db.run('BEGIN');
      notes.forEach((n, i) => {
        const nid = t + i, f = use(has(n.imgFront)), b = use(has(n.imgBack));
        const flds = (n.kind === 'cloze' ? [n.text, n.extra + imgTag(b)] : [n.front + imgTag(f), n.back + imgTag(b)]).join('\x1f');
        const sfld = strip(n.kind === 'cloze' ? n.text : n.front + imgTag(f));
        db.run('INSERT INTO notes VALUES (?,?,?,?,?,?,?,?,?,?,?)', [nid, 'ecg' + sha1hex(n.id).slice(0, 12), n.kind === 'cloze' ? MODEL_ID : BASIC_ID, nowS, -1, ' ' + n.tags.join(' ') + ' ', flds, sfld, parseInt(sha1hex(sfld).slice(0, 8), 16), 0, '']);
        db.run('INSERT INTO cards VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [nid, nid, deckId(n.deckKey), 0, nowS, -1, 0, 0, n.order || i + 1, 0, 0, 0, 0, 0, 0, 0, 0, '']);
      });
      db.run('COMMIT');
      const map = {}; used.forEach((name, i) => (map[i] = name));
      return zip([['collection.anki2', db.export()], ['media', utf8(JSON.stringify(map))], ...used.map((name, i) => [String(i), media[name]])]);
    } finally { db.close(); }
  }

  const api = { buildNotes, mediaSpecs, toText, clozeNumber, zip, crc32, sha1hex, buildApkg, mediaName, DECKS, TERMS_DECK };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // ---------------- screen ----------------
  const root = window.ECGAnki = Object.assign(window.ECGAnki || {}, api);
  let A, cat = '', terms = false, text = '', status = '', busy = false, sqlP = null;
  const T = (e, h) => (A.S.lang === 'he' ? h : e);
  const offline = () => location.protocol === 'file:';
  const hasSql = () => !!(document.getElementById('vSqlJs') && document.getElementById('vSqlWasm'));
  const say = s => { status = s; const el = document.getElementById('akStatus'); if (el) el.textContent = s; };
  const dataNow = () => Object.assign({}, window.ECG_DATA, { explain: window.ECG_EXPLAIN || {} });

  // sql.js is inlined by build.js as inert text and only evaluated when an .apkg is first requested
  function loadSql() {
    return sqlP || (sqlP = new Promise((res, rej) => {
      try {
        const s = document.createElement('script'); s.textContent = document.getElementById('vSqlJs').textContent + '\n;window.ECGInitSql=initSqlJs;'; document.head.appendChild(s);
        const bin = atob(document.getElementById('vSqlWasm').textContent.trim()), wasm = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) wasm[i] = bin.charCodeAt(i);
        window.ECGInitSql({ wasmBinary: wasm }).then(res, rej);
      } catch (e) { rej(e); }
    }));
  }
  const JPEG_Q = 0.7; // 0.8 gave ~45 MB; 0.7 with the widths above fits the 30 MB budget
  // one picture -> JPEG bytes (white background, at most spec.maxW px wide)
  async function jpeg(spec) {
    const cv = window.renderCardImage(spec); await cv.ready;
    const w = Math.min(cv.width, spec.maxW || 1100), h = Math.max(1, Math.round(cv.height * w / cv.width)), o = document.createElement('canvas');
    o.width = w; o.height = h; const ctx = o.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(cv, 0, 0, w, h);
    const bin = atob(o.toDataURL('image/jpeg', JPEG_Q).split(',')[1]), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function makeApkg(o) {
    o = o || {};
    const SQL = await loadSql(), notes = buildNotes(dataNow(), { cat: o.cat != null ? o.cat : cat, terms: o.terms != null ? o.terms : terms, images: true }), specs = mediaSpecs(notes), names = Object.keys(specs), media = {};
    let failed = 0;
    for (let i = 0; i < names.length; i++) {
      try { media[names[i]] = await jpeg(specs[names[i]]); } catch (e) { failed++; /* a picture that cannot be drawn leaves its note as text */ }
      if (i % 5 === 0 || i === names.length - 1) { say(T(`Drawing pictures ${i + 1}/${names.length}…`, `מצייר תמונות ${i + 1}/${names.length}…`)); await new Promise(r => setTimeout(r, 0)); }
    }
    say(T('Packing the file…', 'אורז את הקובץ…')); await new Promise(r => setTimeout(r, 0));
    return { bytes: buildApkg(SQL, notes, media), n: notes.length, media: Object.keys(media).length, failed };
  }
  root.makeApkg = makeApkg;
  // phone: a narrow or touch-first screen. There the file is opened with AnkiDroid, not imported on a computer.
  const phone = () => { try { return matchMedia('(max-width: 700px)').matches || matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } };
  const fileName = () => 'ecg-atlas' + (cat ? '-' + cat : '') + '.apkg';
  let lastFile = null; // the built file, kept so a second tap on "Share" is instant (the browser wants the share to follow a tap)
  const mkFile = r => (typeof File === 'function' ? new File([r.bytes], fileName(), { type: 'application/octet-stream' }) : null);
  const canShare = () => { try { const f = new File([new Uint8Array(1)], 'x.apkg', { type: 'application/octet-stream' }); return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [f] })); } catch (e) { return false; } };
  async function build() {
    say(T('Preparing…', 'מכין…'));
    const r = await makeApkg(), mb = (r.bytes.length / 1048576).toFixed(1);
    return Object.assign(r, { mb, key: fileName() });
  }
  const doneLine = r => (phone()
    ? T(`Done: ${r.n} cards, ${r.media} pictures, ${r.mb} MB. Tap the file that was downloaded and choose AnkiDroid.`, `מוכן: ${r.n} כרטיסים, ${r.media} תמונות, ${r.mb} MB. הקישי על הקובץ שירד ובחרי AnkiDroid.`)
    : T(`Done: ${r.n} cards, ${r.media} pictures, ${r.mb} MB. Open the file with Anki on the computer.`, `מוכן: ${r.n} כרטיסים, ${r.media} תמונות, ${r.mb} MB. לפתוח את הקובץ עם Anki במחשב.`)) + (r.failed ? T(` (${r.failed} pictures could not be drawn.)`, ` (${r.failed} תמונות לא נוצרו.)`) : '');
  async function download() {
    if (busy) return; busy = true;
    try {
      const r = await build(), a = document.createElement('a');
      lastFile = r;
      a.href = URL.createObjectURL(new Blob([r.bytes], { type: 'application/octet-stream' })); a.download = fileName();
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      say(doneLine(r));
    } catch (e) { say(T('Could not build the file: ', 'לא הצלחתי לבנות את הקובץ: ') + e.message); }
    busy = false;
  }
  // share sheet (Android: choose AnkiDroid there). The file is built on the first tap; if the browser wants a fresh tap for the sheet, the second tap opens it at once.
  async function share() {
    if (busy) return; busy = true;
    try {
      if (!lastFile || lastFile.key !== fileName()) lastFile = await build();
      const f = mkFile(lastFile);
      try { await navigator.share({ files: [f], title: 'ECG Atlas' }); say(T('Shared. Choose AnkiDroid in the list.', 'השיתוף נפתח. בחרי AnkiDroid ברשימה.')); }
      catch (e) { if (e && e.name === 'AbortError') say(T('Sharing was cancelled.', 'השיתוף בוטל.')); else say(T('The file is ready: tap Share once more and choose AnkiDroid.', 'הקובץ מוכן: הקישי שוב על "לשתף" ובחרי AnkiDroid.')); }
    } catch (e) { say(T('Could not build the file: ', 'לא הצלחתי לבנות את הקובץ: ') + e.message); }
    busy = false;
  }
  function copy() {
    const notes = buildNotes(dataNow(), { cat, terms });
    text = toText(notes);
    const n = notes.length;
    const box = document.getElementById('akText'); box.hidden = false; box.value = text;
    const ok = () => say(T(`Copied ${n} cards.`, `הועתקו ${n} כרטיסים.`));
    const manual = () => { box.focus(); box.select(); let done = false; try { done = document.execCommand('copy'); } catch (e) { done = false; } if (done) ok(); else say(T(`${n} cards are in the box below: select all and copy.`, `${n} כרטיסים בתיבה למטה: לסמן הכול ולהעתיק.`)); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, manual); else manual();
  }

  const DECK_HE = { brady: 'ברדיקרדיה וחסמי AV', tachy: 'טכיקרדיה', conduction: 'הולכה', ischemia: 'איסכמיה', electrolytes: 'אלקטרוליטים', chambers: 'חללי הלב', ref: 'יסודות', other: 'אחר' };
  function render(el) {
    const rtl = A.S.lang === 'he', ph = phone();
    // Latin words stay in order inside the Hebrew lines (U10)
    const B = s => (rtl ? ECGUI.bidi(s, true) : A.esc(s));
    const sql = hasSql(), wait = !sql && document.readyState === 'loading'; // the sql.js text sits after the app script: ask again when the page has loaded (U20)
    const apkg = offline() && sql
      ? `<button class="btn on ak-btn" data-ak="apkg">${B(T('Download .apkg (with pictures)', 'להוריד קובץ .apkg (עם תמונות)'))}</button>${canShare() ? `<button class="btn ak-btn" data-ak="share">${B(T('Share to AnkiDroid…', 'לשתף ל-AnkiDroid…'))}</button>` : ''}`
      : `<p class="legend">${offline() ? (wait ? T('Loading…', 'טוען…') : T('The .apkg builder is not included in this build.', 'בניית .apkg לא כלולה בגרסה הזו.')) : B(T('The .apkg file (with pictures) is made only from the offline file: open ecg-study.html on the computer, come to this page and download.', 'קובץ .apkg (עם תמונות) נוצר רק מהקובץ הלא-מקוון: לפתוח את ecg-study.html במחשב, להיכנס לדף הזה ולהוריד.'))}</p>`;
    const recipe = ph ? `<div class="ak-recipe" id="akRecipe"><h2 class="sec">${T('On the phone: 3 steps with AnkiDroid', 'בטלפון: 3 צעדים עם AnkiDroid')}</h2><ol>
        <li>${B(T('Tap "Download .apkg" below and allow the download.', 'להקיש למטה על "להוריד קובץ .apkg" ולאשר את ההורדה.'))}</li>
        <li>${B(T('Tap the downloaded file (in the notification, or in the Downloads folder).', 'להקיש על הקובץ שירד (בהתראה או בתיקיית ההורדות).'))}</li>
        <li>${B(T('Choose AnkiDroid from the list of apps, then tap Import.', 'לבחור ב-AnkiDroid ברשימת האפליקציות ולהקיש Import.'))}</li></ol></div>` : '';
    const intro = ph
      ? T('The deck: ECG pictures, dilemmas (X or Y?), how to recognise, cases and management, in 3 levels, High-yield first. On a phone, open the file with AnkiDroid.', 'החפיסה: תמונות ECG, דילמות (X או Y?), איך מזהים, מקרים וטיפול, בשלוש רמות, High-yield קודם. בטלפון פותחים את הקובץ עם AnkiDroid.')
      : T('The deck: ECG pictures, dilemmas (X or Y?), how to recognise, cases and management, in 3 levels (1 remember, 2 recognise, 3 reason), High-yield first. Import it in Anki on the computer (File → Import); AnkiWeb syncs it to the phone.', 'החפיסה: תמונות ECG, דילמות (X או Y?), איך מזהים, מקרים וטיפול, בשלוש רמות (1 לזכור, 2 לזהות, 3 לנמק), High-yield קודם. מייבאים ב-Anki במחשב (File → Import); AnkiWeb מסנכרן לטלפון.');
    const how = ph
      ? T('Paste into a notes app, save it as a .txt file and import it from AnkiDroid (menu → Import). Basic cards, front and back as text.', 'להדביק באפליקציית הערות, לשמור כקובץ .txt ולייבא מתוך AnkiDroid (תפריט ← Import). כרטיסי Basic, חזית וגב בטקסט.')
      : T('Paste into a text file, save it as .txt, and choose File → Import in Anki. Basic cards, front and back as text.', 'להדביק בקובץ טקסט, לשמור כ-.txt, ולבחור ב-Anki: File → Import. כרטיסי Basic, חזית וגב בטקסט.');
    el.innerHTML = `<section class="ak" data-noi18n dir="${rtl ? 'rtl' : 'ltr'}" lang="${rtl ? 'he' : 'en'}" style="max-width:720px;margin:0 auto;padding:0 8px">
      <h1>${B(T('Take the cards into Anki', 'להעביר את הכרטיסים ל-Anki'))}</h1>
      <p>${B(intro)}</p>${recipe}
      <p><label>${T('Which cards', 'אילו כרטיסים')} <select id="akCat"><option value="">${T('All', 'הכול')}</option>${Object.entries(DECKS).filter(([k]) => k !== 'other').map(([k, l]) => `<option value="${k}" ${k === cat ? 'selected' : ''}>${rtl ? DECK_HE[k] : l}</option>`).join('')}</select></label></p>
      <p><label class="ak-chk"><input type="checkbox" id="akTerms" ${terms ? 'checked' : ''}> <span>${T('Include translation (term) cards', 'כולל כרטיסי תרגום (מונחים)')}</span></label></p>
      <h2 class="sec">${T('Copy as text (works everywhere, no pictures)', 'העתקה כטקסט (עובד בכל מקום, בלי תמונות)')}</h2>
      <p>${B(how)}</p>
      <p class="legend" id="akPicNote">${B(T('The pictures come only in the .apkg file, which is made from the offline file on the laptop.', 'התמונות מגיעות רק בקובץ ה-.apkg, שנוצר מהקובץ הלא-מקוון במחשב הנייד.'))}</p>
      <button class="btn on ak-btn" data-ak="copy">${B(T('Copy as Anki text', 'להעתיק כטקסט ל-Anki'))}</button>
      <textarea id="akText" rows="6" readonly hidden dir="ltr" style="width:100%;margin-top:8px"></textarea>
      <h2 class="sec">.apkg</h2>${apkg}
      <p id="akStatus" role="status">${A.esc(status)}</p></section>`;
    const s = el.querySelector('#akCat'); s.addEventListener('change', () => { cat = s.value; status = ''; });
    const tc = el.querySelector('#akTerms'); tc.addEventListener('change', () => { terms = tc.checked; status = ''; });
    if (wait) document.addEventListener('DOMContentLoaded', () => { if (A.S.view === 'anki') A.route(); }, { once: true });
  }
  function click(t, ds) { if (!ds.ak) return false; if (ds.ak === 'copy') copy(); else if (ds.ak === 'share') share(); else download(); return true; }
  root.init = function () {
    A = window.ECGApp; const U = window.ECGUI; if (!A || !U || !U.registerRoute) return false;
    U.registerRoute('anki', render, { click, label: 'Anki' });
    return true;
  };
  root.init();
})();
