/* Anki export (#anki). Two routes:
   1) "Copy as Anki text": tab-separated cloze notes (Anki's Cloze note type). Works everywhere, no images.
   2) .apkg file: one deck per category, Hebrew + English fields, tags, ECG PNGs. Only in the offline HTML file
      (the shared link cannot save files for viewers without a Claude account). Needs the vendored sql.js inlined by build.js.
   The note builder, zip writer and collection writer are pure and exported for Node tests. */
(function () {
  'use strict';
  const DECKS = { brady: 'Brady / AV block', tachy: 'Tachycardia', conduction: 'Conduction', ischemia: 'Ischaemia', electrolytes: 'Electrolytes', chambers: 'Chambers', ref: 'Basics' };
  const ROOT = 'ECG Atlas';

  // ---------------- notes ----------------
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[\t\r\n]+/g, ' ');
  // text inside a cloze: "::" and "}}" would end it early
  const inCloze = s => esc(s).replace(/::/g, ':').replace(/\}\}/g, '} }');
  const he = s => '<div dir="rtl">' + s + '</div>', en = s => '<div dir="ltr">' + s + '</div>';
  const tag = s => String(s).replace(/\s+/g, '_');
  const srcLine = (src, external) => (src && src.length ? src.join(' · ') : '') + (external || !(src && src.length) ? ' [external]' : '');

  // first number of a threshold value (after a comparator if there is one) becomes the cloze
  function clozeNumber(value) {
    const s = String(value || '');
    let m = /(?:[<>≥≤]=?|over|above|below)\s*(\d+(?:\.\d+)?)/.exec(s), i, n;
    if (m) { n = m[1]; i = m.index + m[0].lastIndexOf(n); } else { m = /\d+(?:\.\d+)?/.exec(s); if (!m) return null; n = m[0]; i = m.index; }
    return esc(s.slice(0, i)) + '{{c1::' + n + '}}' + esc(s.slice(i + n.length));
  }

  /* data = {conditions, questions}; opts: {cat, images}. note = {id, cat, kind, text, en, he, src, tags:[], cond?} */
  function buildNotes(data, opts) {
    const o = opts || {}, out = [], seen = new Set();
    const add = n => { if (seen.has(n.id) || (o.cat && n.cat !== o.cat)) return; seen.add(n.id); out.push(n); };
    for (const c of data.conditions || []) {
      const nm = c.names || { en: c.id, he: c.id };
      const base = { cat: c.category || 'ref', cond: c.id, tags: ['ECG', tag(c.category || 'ref'), tag(c.id)].concat(c.examYield && c.examYield.level === 'High' ? ['HighYield'] : []) };
      const b = (c.defaultBullets || [])[0];
      if (b && b.en) add(Object.assign({}, base, { id: 'dx:' + c.id, kind: 'dx', text: he(esc(b.he || b.en)) + en(esc(b.en)) + '<br>→ {{c1::' + inCloze(nm.en) + '}}', en: esc(nm.en), he: esc(nm.he), src: srcLine(b.src, b.external) }));
      if (o.images) add(Object.assign({}, base, { id: 'ecg:' + c.id, kind: 'ecg', image: 'ecg_' + c.id + '.png', text: '<img src="ecg_' + c.id + '.png"><br>' + he('מה רואים ב-ECG?') + en('What is on the ECG?') + '{{c1::' + inCloze(nm.en) + ' · ' + inCloze(nm.he) + '}}', en: b ? esc(b.en) : '', he: b ? esc(b.he || '') : '', src: b ? srcLine(b.src, b.external) : '' }));
      (c.thresholds || []).forEach((t, i) => {
        const z = clozeNumber(t.value); if (!z) return;
        add(Object.assign({}, base, { id: 'th:' + c.id + ':' + i, kind: 'cloze', text: en(esc(nm.en) + ' · ' + esc(t.name) + ': ' + z), en: '', he: esc(nm.he), src: srcLine(t.src, t.external) }));
      });
      (c.flashcards || []).forEach((f, i) => {
        if (!f.he || !f.en) return;
        add(Object.assign({}, base, { id: 'term:' + c.id + ':' + i, kind: 'term', text: he(esc(f.he)) + en('{{c1::' + inCloze(f.en) + '}}'), en: esc(f.en), he: esc(f.he), src: srcLine(f.src, f.external) }));
      });
    }
    const COND = Object.fromEntries((data.conditions || []).map(c => [c.id, c]));
    for (const q of data.questions || []) {
      const m = q.management, c = COND[q.atlas] || COND[(q.conditions || [])[0]];
      if (!m || !c || !(m.neverDo || []).length) continue;
      m.neverDo.forEach((x, i) => {
        const hx = (m.neverDoHe || [])[i];
        add({ id: 'never:' + c.id + ':' + x, cat: c.category || 'ref', cond: c.id, kind: 'never', tags: ['ECG', tag(c.category || 'ref'), tag(c.id), 'NeverDo'],
          text: en(esc(c.names.en) + ': what must you avoid?') + he(esc(c.names.he) + ': ממה להימנע?') + '{{c1::' + inCloze(x) + (hx ? ' · ' + inCloze(hx) : '') + '}}', en: esc(x), he: esc(hx || ''), src: srcLine(m.src) });
      });
    }
    return out;
  }

  // tab-separated text with Anki's file headers: Text, Back Extra, Tags
  function toText(notes) {
    const head = ['#separator:tab', '#html:true', '#notetype:Cloze', '#deck:' + ROOT, '#tags column:3'];
    return head.concat(notes.map(n => [n.text, [n.en && en(n.en), n.he && he(n.he), n.src && en('<small>' + esc(n.src) + '</small>')].filter(Boolean).join(''), n.tags.join(' ')].join('\t'))).join('\n') + '\n';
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
  const MODEL_ID = 1765000000001, deckId = cat => 1765000000100 + Math.max(0, Object.keys(DECKS).indexOf(cat));
  const strip = s => s.replace(/<img[^>]*src="([^"]+)"[^>]*>/g, ' $1 ').replace(/<[^>]+>/g, '');

  const SCHEMA = `CREATE TABLE col (id integer primary key, crt integer not null, mod integer not null, scm integer not null, ver integer not null, dty integer not null, usn integer not null, ls integer not null, conf text not null, models text not null, decks text not null, dconf text not null, tags text not null);
    CREATE TABLE notes (id integer primary key, guid text not null, mid integer not null, mod integer not null, usn integer not null, tags text not null, flds text not null, sfld integer not null, csum integer not null, flags integer not null, data text not null);
    CREATE TABLE cards (id integer primary key, nid integer not null, did integer not null, ord integer not null, mod integer not null, usn integer not null, type integer not null, queue integer not null, due integer not null, ivl integer not null, factor integer not null, reps integer not null, lapses integer not null, left integer not null, odue integer not null, odid integer not null, flags integer not null, data text not null);
    CREATE TABLE revlog (id integer primary key, cid integer not null, usn integer not null, ease integer not null, ivl integer not null, lastIvl integer not null, factor integer not null, time integer not null, type integer not null);
    CREATE TABLE graves (usn integer not null, oid integer not null, type integer not null);
    CREATE INDEX ix_notes_usn on notes (usn); CREATE INDEX ix_cards_usn on cards (usn); CREATE INDEX ix_revlog_usn on revlog (usn);
    CREATE INDEX ix_cards_nid on cards (nid); CREATE INDEX ix_cards_sched on cards (did, queue, due); CREATE INDEX ix_revlog_cid on revlog (cid); CREATE INDEX ix_notes_csum on notes (csum);`;

  function colRow(cats, nowS) {
    const fld = (name, ord) => ({ name, ord, sticky: false, rtl: false, font: 'Arial', size: 20, media: [] });
    const model = { id: MODEL_ID, name: 'ECG Atlas Cloze', type: 1, mod: nowS, usn: -1, sortf: 0, did: 1, tags: [], vers: [], req: [[0, 'any', [0]]],
      flds: ['Text', 'English', 'Hebrew', 'Source'].map(fld),
      tmpls: [{ name: 'Cloze', ord: 0, qfmt: '{{cloze:Text}}', afmt: '{{cloze:Text}}<hr><div dir="ltr">{{English}}</div><div dir="rtl">{{Hebrew}}</div><div class="src">{{Source}}</div>', did: null, bqfmt: '', bafmt: '' }],
      css: '.card{font-family:Arial;font-size:20px;text-align:center;color:black;background:white}.cloze{font-weight:bold;color:#0a6870}img{max-width:100%}.src{font-size:12px;color:#777;margin-top:8px}.nightMode.card{color:#eee;background:#222}',
      latexPre: '', latexPost: '' };
    const deck = (id, name) => ({ id, name, mod: nowS, usn: -1, lrnToday: [0, 0], revToday: [0, 0], newToday: [0, 0], timeToday: [0, 0], collapsed: false, browserCollapsed: false, desc: '', dyn: 0, conf: 1, extendNew: 0, extendRev: 0 });
    const decks = { 1: deck(1, 'Default'), [deckId('x') - 1]: deck(deckId('x') - 1, ROOT) };
    for (const c of cats) decks[deckId(c)] = deck(deckId(c), ROOT + '::' + (DECKS[c] || c));
    const dconf = { 1: { id: 1, name: 'Default', mod: 0, usn: 0, maxTaken: 60, autoplay: true, timer: 0, replayq: true, dyn: false,
      new: { delays: [1, 10], ints: [1, 4, 0], initialFactor: 2500, order: 1, perDay: 30, bury: false }, rev: { perDay: 200, ease4: 1.3, ivlFct: 1, maxIvl: 36500, bury: false, hardFactor: 1.2 }, lapse: { delays: [10], mult: 0, minInt: 1, leechFails: 8, leechAction: 1 } } };
    const conf = { activeDecks: [1], curDeck: 1, newSpread: 0, collapseTime: 1200, timeLim: 0, estTimes: true, dueCounts: true, curModel: MODEL_ID, nextPos: 1, sortType: 'noteFld', sortBackwards: false, addToCur: true };
    return [1, nowS, nowS * 1000, nowS * 1000, 11, 0, 0, 0, JSON.stringify(conf), JSON.stringify({ [MODEL_ID]: model }), JSON.stringify(decks), JSON.stringify(dconf), '{}'];
  }

  /* SQL = initialised sql.js module; media = {filename: Uint8Array}; notes whose image is missing are skipped */
  function buildApkg(SQL, notes, media, now) {
    const t = now || Date.now(), nowS = Math.floor(t / 1000), list = notes.filter(n => !n.image || media[n.image]);
    const db = new SQL.Database();
    try {
      db.run(SCHEMA);
      db.run('INSERT INTO col VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', colRow([...new Set(list.map(n => n.cat))], nowS));
      db.run('BEGIN');
      list.forEach((n, i) => {
        const nid = t + i, flds = [n.text, n.en || '', n.he || '', esc(n.src || '')].join('\x1f'), sfld = strip(n.text);
        db.run('INSERT INTO notes VALUES (?,?,?,?,?,?,?,?,?,?,?)', [nid, 'ecg' + sha1hex(n.id).slice(0, 12), MODEL_ID, nowS, -1, ' ' + n.tags.join(' ') + ' ', flds, sfld, parseInt(sha1hex(sfld).slice(0, 8), 16), 0, '']);
        db.run('INSERT INTO cards VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [nid, nid, deckId(n.cat), 0, nowS, -1, 0, 0, i + 1, 0, 0, 0, 0, 0, 0, 0, 0, '']);
      });
      db.run('COMMIT');
      const used = [...new Set(list.map(n => n.image).filter(Boolean))], map = {};
      used.forEach((name, i) => (map[i] = name));
      return zip([['collection.anki2', db.export()], ['media', utf8(JSON.stringify(map))], ...used.map((name, i) => [String(i), media[name]])]);
    } finally { db.close(); }
  }

  const api = { buildNotes, toText, clozeNumber, zip, crc32, sha1hex, buildApkg, DECKS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // ---------------- screen ----------------
  const root = window.ECGAnki = Object.assign(window.ECGAnki || {}, api);
  let A, cat = '', text = '', status = '', busy = false, sqlP = null;
  const T = (e, h) => (A.S.lang === 'he' ? h : e);
  const offline = () => location.protocol === 'file:';
  const hasSql = () => !!(document.getElementById('vSqlJs') && document.getElementById('vSqlWasm'));
  const say = s => { status = s; const el = document.getElementById('akStatus'); if (el) el.textContent = s; };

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
  function png(cond) {
    const cv = document.createElement('canvas'); A.sheet(cv, ECGEngine.generate({ seed: 7, conditions: [cond] }), { maxW: 1100, ladder: false });
    const small = document.createElement('canvas'), w = Math.min(1100, cv.width); small.width = w; small.height = Math.round(cv.height * w / cv.width);
    small.getContext('2d').drawImage(cv, 0, 0, small.width, small.height);
    const bin = atob(small.toDataURL('image/png').split(',')[1]), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function makeApkg() {
    const SQL = await loadSql(), notes = buildNotes(window.ECG_DATA, { cat, images: true }), media = {};
    const imgs = notes.filter(n => n.image);
    for (let i = 0; i < imgs.length; i++) {
      try { media[imgs[i].image] = png(imgs[i].cond); } catch (e) { /* a condition without a drawable tracing keeps its text notes */ }
      say(T(`Drawing tracings ${i + 1}/${imgs.length}…`, `מצייר רישומים ${i + 1}/${imgs.length}…`));
      await new Promise(r => setTimeout(r, 0));
    }
    return { bytes: buildApkg(SQL, notes, media), n: notes.filter(x => !x.image || media[x.image]).length };
  }
  root.makeApkg = makeApkg;
  async function download() {
    if (busy) return; busy = true;
    try {
      say(T('Preparing…', 'מכין…'));
      const r = await makeApkg(), a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([r.bytes], { type: 'application/octet-stream' })); a.download = 'ecg-atlas' + (cat ? '-' + cat : '') + '.apkg';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      say(T(`Done: ${r.n} cards. Open the file with Anki on the computer.`, `מוכן: ${r.n} כרטיסים. לפתוח את הקובץ עם Anki במחשב.`));
    } catch (e) { say(T('Could not build the file: ', 'לא הצלחתי לבנות את הקובץ: ') + e.message); }
    busy = false;
  }
  function copy() {
    text = toText(buildNotes(window.ECG_DATA, { cat }));
    const n = text.split('\n').filter(l => l && l[0] !== '#').length;
    const box = document.getElementById('akText'); box.hidden = false; box.value = text;
    const ok = () => say(T(`Copied ${n} cards.`, `הועתקו ${n} כרטיסים.`));
    const manual = () => { box.focus(); box.select(); let done = false; try { done = document.execCommand('copy'); } catch (e) { done = false; } if (done) ok(); else say(T(`${n} cards are in the box below: select all and copy.`, `${n} כרטיסים בתיבה למטה: לסמן הכול ולהעתיק.`)); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, manual); else manual();
  }

  function render(el) {
    const rtl = A.S.lang === 'he';
    const apkg = offline() && hasSql()
      ? `<button class="btn on" data-ak="apkg">${T('Download .apkg (with ECG images)', 'להוריד קובץ ‎.apkg (עם רישומי ECG)')}</button>`
      : `<p class="legend">${offline() ? T('The .apkg builder is not included in this build.', 'בניית ‎.apkg לא כלולה בגרסה הזו.') : T('The .apkg file (with ECG images) is made only from the offline file: open ecg-study.html on the computer, come to this page and download. Then import into Anki desktop; AnkiWeb syncs it to the phone.', 'קובץ ‎.apkg (עם רישומי ECG) נוצר רק מהקובץ הלא-מקוון: לפתוח את ecg-study.html במחשב, להיכנס לדף הזה ולהוריד. אחר כך לייבא ל-Anki במחשב; AnkiWeb מסנכרן לטלפון.')}</p>`;
    el.innerHTML = `<section class="ak" data-noi18n dir="${rtl ? 'rtl' : 'ltr'}" lang="${rtl ? 'he' : 'en'}" style="max-width:720px;margin:0 auto;padding:0 8px">
      <h1>${T('Take the cards into Anki', 'להעביר את הכרטיסים ל-Anki')}</h1>
      <p><label>${T('Which cards', 'אילו כרטיסים')} <select id="akCat"><option value="">${T('All', 'הכול')}</option>${Object.entries(DECKS).map(([k, l]) => `<option value="${k}" ${k === cat ? 'selected' : ''}>${l}</option>`).join('')}</select></label></p>
      <h2 class="sec">${T('Copy as text (works everywhere, no images)', 'העתקה כטקסט (עובד בכל מקום, בלי תמונות)')}</h2>
      <p>${T('Paste into a text file, save it as .txt, and choose File → Import in Anki.', 'להדביק בקובץ טקסט, לשמור כ-‎.txt, ולבחור ב-Anki:‏ File → Import.')}</p>
      <button class="btn on" data-ak="copy">${T('Copy as Anki text', 'להעתיק כטקסט ל-Anki')}</button>
      <textarea id="akText" rows="6" readonly hidden dir="ltr" style="width:100%;margin-top:8px"></textarea>
      <h2 class="sec">.apkg</h2>${apkg}
      <p id="akStatus" role="status">${A.esc(status)}</p></section>`;
    const s = el.querySelector('#akCat'); s.addEventListener('change', () => { cat = s.value; status = ''; });
  }
  function click(t, ds) { if (!ds.ak) return false; if (ds.ak === 'copy') copy(); else download(); return true; }
  root.init = function () {
    A = window.ECGApp; const U = window.ECGUI; if (!A || !U || !U.registerRoute) return false;
    U.registerRoute('anki', render, { click, label: 'Anki' });
    return true;
  };
  root.init();
})();
