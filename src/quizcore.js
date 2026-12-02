/* Quiz logic without DOM (testable in Node): option shuffling, proof templating, per-step scoring,
   spaced repetition (short intervals, High-yield weighting, exam countdown), weakest-first queue, tracker statistics. */
(function (root) {
  'use strict';
  const MIN = 60e3, DAY = 864e5;
  // Leitner boxes in minutes; short because the exam is < 2 weeks away
  const BOX = [0, 10, 60, 6 * 60, 24 * 60, 3 * 24 * 60];
  const YW = { High: 2, Med: 1.3, Low: 1 };

  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffle(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // per step: shuffled option order (array of option ids)
  function shuffleOptions(q, seed) { const r = rng(seed); return q.steps.map(s => shuffle(s.options.map(o => o.id), r)); }

  // "{QRS} ms", "{ST.V5}", "{R.V5}" … → measured values from measure.js output
  function fill(tpl, m) {
    const f = (v, d) => (v == null || !isFinite(v) ? '–' : (+v).toFixed(d));
    return String(tpl).replace(/\{([A-Z]+)(?:\.([A-Za-z0-9]+))?\}/g, (all, k, lead) => {
      if (lead) { const L = m.leads[lead]; if (k === 'ST') return f(m.stMm[lead], 1); if (!L) return '–'; if (k === 'R') return f(L.R * 10, 1); if (k === 'S') return f(Math.abs(L.S) * 10, 1); if (k === 'T') return f(L.T * 10, 1); if (k === 'Q') return f(Math.abs(L.Q) * 10, 1); return all; }
      switch (k) {
        case 'HR': return f(m.hr, 0); case 'PR': return m.pWaves && m.pWaves.present ? f(m.pr, 0) : '–'; case 'QRS': return f(m.qrs, 0); case 'QT': return f(m.qt, 0); case 'QTC': return f(m.qtc, 0);
        case 'AXIS': return f(m.axis, 0); case 'ATRIAL': return m.atrial ? f(m.atrial.rate, 0) : '–'; case 'RRCV': return f(m.rrCV, 2); case 'SOKOLOW': return f(m.sokolow, 0); case 'CORNELL': return f(m.cornell, 0); case 'JTC': return f(m.jtc, 0);
        default: return all;
      }
    });
  }

  // a finished attempt: steps [{ok}] → fraction correct (multi-step scored per step)
  const frac = steps => (steps.length ? steps.filter(s => s.ok).length / steps.length : 0);

  // reading keywords hit/miss (case-insensitive, word-ish match)
  function keywords(text, kw) { const t = ' ' + String(text || '').toLowerCase() + ' '; const hit = [], miss = []; for (const k of kw || []) (t.includes(String(k).toLowerCase()) ? hit : miss).push(k); return { hit, miss }; }

  // exam date (user-confirmed): 13 Dec 2026, 08:00. The viewer can change it; old saved defaults (12 Dec) are migrated.
  const EXAM_DEFAULT = '2026-12-13';
  const examAt = d => new Date((d || EXAM_DEFAULT) + 'T08:00:00').getTime();
  // calendar days from today (local) to the exam day: the eve = 1, the exam day = 0, after it < 0. Changes at midnight, never at 08:00.
  function daysLeft(examDate, now) {
    const p = String(examDate || EXAM_DEFAULT).split('-').map(Number), n = new Date(now == null ? Date.now() : now);
    return Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / DAY);
  }
  // the ONE "last days before the exam" rule (review only, no new conditions): calendar days 0..2, changes at midnight.
  // Same boundary as SRS.isNewAllowed (review deck) and the home screen.
  const NO_NEW_DAYS = 2;
  const isReviewOnly = d => d != null && isFinite(d) && d >= 0 && d <= NO_NEW_DAYS;
  // one wording for every counter on every screen
  function countdownText(d, he) {
    if (d < 0) return he ? 'תאריך המבחן עבר' : 'Exam date passed';
    if (d === 0) return he ? 'המבחן היום' : 'Exam today';
    if (d === 1) return he ? 'המבחן מחר' : 'Exam tomorrow';
    return he ? `עוד ${d} ימים למבחן` : `${d} days to the exam`;
  }
  // which exam date wins when a progress code is pasted: the one set last (at); a date set by hand (set) beats a default
  function pickExamDate(cur, inc) {
    cur = cur || {}; inc = inc || {};
    if (!inc.date) return cur.date || EXAM_DEFAULT;
    if (!cur.date) return inc.date;
    if (cur.set && !inc.set) return cur.date;
    if (inc.set && !cur.set) return inc.date;
    return (inc.at || 0) > (cur.at || 0) ? inc.date : cur.date;
  }
  // merge one stored value from another device into this one, losing nothing.
  // srs: per card the newer review wins, logs unioned, undo stack cleared; terms: per card the newer answer wins;
  // arrays: union without duplicates; other objects: deep, this device wins on conflicts.
  const jkey = x => JSON.stringify(x);
  function unionArr(a, b) { const seen = new Set(), out = []; for (const x of [...(a || []), ...(b || [])]) { const k = jkey(x); if (!seen.has(k)) { seen.add(k); out.push(x); } } return out; }
  function newerReview(a, b) { const ka = [a.last || 0, a.reps || 0, a.lapses || 0], kb = [b.last || 0, b.reps || 0, b.lapses || 0]; for (let i = 0; i < 3; i++) if (ka[i] !== kb[i]) return ka[i] > kb[i] ? a : b; return null; }
  // the newer review decides the schedule; the suspension flag comes from the side that toggled it last (suspAt),
  // or, for old records without suspAt, a suspension wins over a card that never had the flag
  function newerCard(a, b) {
    if (!a || typeof a !== 'object') return b; if (!b || typeof b !== 'object') return a;
    let out = newerReview(a, b);
    if (!out) { const sa = a.suspAt || 0, sb = b.suspAt || 0; out = sa !== sb ? (sa > sb ? a : b) : !!a.suspended !== !!b.suspended ? (a.suspended ? a : b) : jkey(a) <= jkey(b) ? a : b; }
    const sa = a.suspAt || 0, sb = b.suspAt || 0;
    if (sa !== sb) { const s = sa > sb ? a : b; if (!!s.suspended !== !!out.suspended || s.suspAt !== out.suspAt) { out = Object.assign({}, out, { suspended: !!s.suspended, suspAt: s.suspAt }); } }
    else if (!sa && !!a.suspended !== !!b.suspended && !out.suspended) out = Object.assign({}, out, { suspended: true });
    return out;
  }
  // Hebrew term deck (views.js, Leitner {box, due[, t]}): the record answered last wins. Without a stored answer time,
  // it is estimated as due − the box interval (views.js DUE).
  const TERM_DUE = [0, 60e3, 10 * 60e3, 864e5, 3 * 864e5];
  const termAt = r => (r && isFinite(r.t) ? +r.t : r && isFinite(r.last) ? +r.last : r ? (+r.due || 0) - (TERM_DUE[r.box | 0] || 0) : 0);
  function mergeTerms(cur, inc) {
    if (!cur || typeof cur !== 'object' || Array.isArray(cur)) return inc; if (!inc || typeof inc !== 'object' || Array.isArray(inc)) return cur;
    const out = Object.assign({}, cur);
    for (const k of Object.keys(inc)) { const a = cur[k], b = inc[k]; if (!a || typeof a !== 'object') { out[k] = b; continue; } if (!b || typeof b !== 'object') continue; const ta = termAt(a), tb = termAt(b); out[k] = ta !== tb ? (ta > tb ? a : b) : jkey(a) <= jkey(b) ? a : b; }
    return out;
  }
  function deepMerge(cur, inc) {
    if (cur == null) return inc; if (inc == null) return cur;
    if (Array.isArray(cur) && Array.isArray(inc)) return unionArr(cur, inc);
    if (typeof cur === 'object' && typeof inc === 'object' && !Array.isArray(cur) && !Array.isArray(inc)) {
      const out = Object.assign({}, cur); for (const k of Object.keys(inc)) out[k] = k in cur ? deepMerge(cur[k], inc[k]) : inc[k]; return out;
    }
    return cur;
  }
  function mergeSrs(cur, inc) {
    cur = cur || {}; inc = inc || {}; const out = deepMerge(cur, inc), cards = {};
    for (const id of new Set([...Object.keys(cur.cards || {}), ...Object.keys(inc.cards || {})])) cards[id] = newerCard((cur.cards || {})[id], (inc.cards || {})[id]);
    out.cards = cards;
    const lk = e => e && [e.t, e.id, e.g].join('|'), seen = new Set(), log = [];
    for (const e of [...(cur.log || []), ...(inc.log || [])]) { const k = lk(e); if (!seen.has(k)) { seen.add(k); log.push(e); } }
    out.log = log.sort((a, b) => (a.t || 0) - (b.t || 0) || (lk(a) < lk(b) ? -1 : 1));
    out.undo = []; out.settings = Object.assign({}, inc.settings || {}, cur.settings || {});
    return out;
  }
  // the quiz db: attempts are unioned and the open mistakes are DERIVED from them (mistakes()), so a mistake made on either device survives
  function mergeStored(key, cur, inc) { if (cur == null) return inc; if (inc == null) return cur; return /(^|\.)srs$/.test(key) ? mergeSrs(cur, inc) : /(^|\.)terms$/.test(key) ? mergeTerms(cur, inc) : /(^|\.)quiz$/.test(key) && validDb(cur) && validDb(inc) ? merge(cur, inc) : deepMerge(cur, inc); }
  // spaced-repetition update. rec: {box, due, n, ok, last}
  // o.examAt (ms) + o.high: High-yield items get ≥ 3 reviews before the exam (interval ≤ time left ÷ (reviews still needed + 1))
  function srUpdate(rec, f, now, dLeft, o) {
    rec = Object.assign({ box: 0, due: 0, n: 0, ok: 0 }, rec || {});
    rec.n++; rec.ok += f; rec.last = now;
    if (f >= 0.999) rec.box = Math.min(BOX.length - 1, rec.box + 1); else if (f >= 0.5) rec.box = Math.max(1, rec.box); else rec.box = 1;
    let iv = BOX[rec.box] * MIN;
    if (dLeft != null && dLeft >= 0) iv = Math.min(iv, Math.max(30 * MIN, dLeft * DAY / 3)); // never schedule past the exam
    if (o && o.examAt && o.examAt > now) { const need = o.high ? Math.max(1, 3 - rec.n) : 1; iv = Math.min(iv, Math.max(10 * MIN, (o.examAt - now) / (need + 1))); }
    rec.due = now + iv;
    return rec;
  }
  // ---------- the mistakes loop ----------
  // A mistake is a question whose answer was wrong or partly wrong (frac < 1), from the quiz, the sprint or the mock. It stays open until it was
  // answered fully right MISTAKE_OUT times in a row, and it is due again within MISTAKE_DAYS of its last answer (the spaced queue never lets it wait longer).
  // The list is DERIVED from the attempts (nothing extra is stored), so merging two devices' attempts keeps the mistakes of both and old progress needs no migration.
  // Returns the open mistakes, the most recent first: { qid, since, last, streak, due, isDue }.
  const MISTAKE_DAYS = 2, MISTAKE_OUT = 2;
  const fracOf = a => (typeof a.frac === 'number' ? a.frac : frac(a.steps || []));
  function mistakes(db, now) {
    now = now == null ? Date.now() : now; const by = {}, sr = (db && db.sr) || {};
    for (const a of ((db && db.attempts) || []).slice().sort((x, y) => (x.t || 0) - (y.t || 0))) {
      if (!a || !a.qid) continue; const m = by[a.qid];
      if (fracOf(a) < 0.999) by[a.qid] = { qid: a.qid, since: m && m.open ? m.since : a.t, last: a.t, streak: 0, open: true };
      else if (m && m.open) { m.streak++; m.last = a.t; if (m.streak >= MISTAKE_OUT) m.open = false; }
    }
    return Object.values(by).filter(m => m.open).map(m => { const r = sr[m.qid], due = Math.min(r && r.due != null ? r.due : Infinity, m.last + MISTAKE_DAYS * DAY); return { qid: m.qid, since: m.since, last: m.last, streak: m.streak, due, isDue: due <= now }; })
      .sort((a, b) => b.last - a.last || (a.qid < b.qid ? -1 : 1));
  }
  // weakest-first queue: due items by (1 − accuracy) × yield weight × overdue; then new items (High first). Open mistakes come first.
  function queue(questions, db, o) {
    o = o || {}; const now = o.now || Date.now(), sr = (db && db.sr) || {}, yieldOf = o.yieldOf || (() => 'Med');
    const mk = new Map(mistakes(db, now).map(m => [m.qid, m]));
    const pool = questions.filter(q => (!o.cat || q.category === o.cat) && (!o.tier || q.tier === +o.tier));
    const scored = pool.map(q => {
      const r = sr[q.id], w = YW[yieldOf(q)] || 1, m = mk.get(q.id);
      if (!r) return { q, s: 0.9 * w + (m ? 5 : 0) + (o.r ? o.r() * 0.2 : 0), due: true, isNew: true };
      const acc = r.n ? r.ok / r.n : 0, over = Math.max(0, (now - r.due) / (60 * MIN));
      return { q, s: (1.2 - acc) * w * (1 + Math.min(over, 24) / 24) + (m ? 5 : 0) + (o.r ? o.r() * 0.1 : 0), due: r.due <= now || !!(m && m.isDue), isNew: false };
    });
    const due = scored.filter(x => x.due).sort((a, b) => b.s - a.s);
    return due.slice(0, o.n || 20).map(x => x.q.id);
  }

  // tracker statistics from attempts
  function stats(attempts, questions) {
    const Q = Object.fromEntries(questions.map(q => [q.id, q])), heat = {}, conf = { sure: [0, 0], think: [0, 0], guess: [0, 0] }, hinted = [0, 0], unaided = [0, 0], confusion = {}, tags = {}, kinds = {};
    for (const a of attempts) {
      const q = Q[a.qid]; if (!q) continue; const f = frac(a.steps);
      const c = (heat[q.category] = heat[q.category] || {}), t = (c[q.tier] = c[q.tier] || [0, 0]); t[0] += f; t[1]++;
      (a.hints ? hinted : unaided)[0] += f; (a.hints ? hinted : unaided)[1]++;
      for (const s of a.steps) {
        if (s.conf && conf[s.conf]) { conf[s.conf][0] += s.ok ? 1 : 0; conf[s.conf][1]++; }
        const k = (kinds[s.kind || 'other'] = kinds[s.kind || 'other'] || [0, 0]); k[0] += s.ok ? 1 : 0; k[1]++;
        if (!s.ok && s.trueCond && s.chosenCond && s.trueCond !== s.chosenCond) { const r = (confusion[s.trueCond] = confusion[s.trueCond] || {}); r[s.chosenCond] = (r[s.chosenCond] || 0) + 1; }
      }
      for (const tg of a.tags || []) tags[tg] = (tags[tg] || 0) + 1;
    }
    const pct = x => (x[1] ? x[0] / x[1] : null);
    return { heat, hinted: { n: hinted[1], acc: pct(hinted) }, unaided: { n: unaided[1], acc: pct(unaided) },
      calibration: Object.fromEntries(Object.entries(conf).map(([k, v]) => [k, { n: v[1], acc: pct(v) }])), confusion, tags,
      kinds: Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, { n: v[1], acc: pct(v) }])), n: attempts.length };
  }
  // ---------- the weakest subject, the next new condition, and the opening order of a session ----------
  // the weakest subject: the lowest accuracy over all tiers, with at least `minN` answers; null when there is no data. Ties go to the first subject met.
  function weakCategory(attempts, questions, minN) {
    minN = minN || 3; const heat = stats(attempts || [], questions || []).heat || {}; let best = null;
    for (const [cat, tiers] of Object.entries(heat)) {
      let a = 0, n = 0; for (const v of Object.values(tiers)) { a += v[0]; n += v[1]; }
      if (n >= minN && (!best || a / n < best.acc)) best = { cat, acc: a / n, n };
    }
    return best;
  }
  // ONE picker for "the next new condition" (Today's plan and the Learn tab): the highest-yield condition she has not opened,
  // in the weakest subject; with no data (weakCat null) or nothing left there, the first in list order.
  // o: {order: ids in list order (High yield first), cat: id -> subject, level: id -> 'High'|'Med'|'Low', skip: id -> truthy, weakCat}
  function pickNewCondition(o) {
    const rank = { High: 0, Med: 1, Low: 2 }, lv = id => (rank[o.level && o.level(id)] != null ? rank[o.level(id)] : 1);
    let pool = (o.order || []).filter(id => !(o.skip && o.skip(id)));
    if (o.weakCat) { const w = pool.filter(id => o.cat(id) === o.weakCat); if (w.length) pool = w; }
    let best = null; for (const id of pool) if (best == null || lv(id) < lv(best)) best = id; // the first of the best yield: list order breaks ties
    return best;
  }
  // a session never opens with a Tier 3 item (it forces a typed reading before the options): within the first k places a Tier 3 id is swapped with the next
  // non-Tier-3 id further down (the order is otherwise kept). tierOf: id -> tier. A list with too few other items keeps what it has.
  function noTier3First(ids, tierOf, k) {
    k = k == null ? 3 : k; const out = ids.slice(); let j = k;
    for (let i = 0; i < Math.min(k, out.length); i++) {
      if (tierOf(out[i]) !== 3) continue;
      while (j < out.length && tierOf(out[j]) === 3) j++;
      if (j >= out.length) break;
      const t = out[i]; out[i] = out[j]; out[j] = t; j++;
    }
    return out;
  }
  // calibration target: Sure ≈ 90 %+, Think ≈ 60–80 %, Guess ≈ 25–50 %
  const CAL_TARGET = { sure: 0.9, think: 0.7, guess: 0.35 };

  function validDb(db) { return db && typeof db === 'object' && Array.isArray(db.attempts) && typeof db.sr === 'object'; }
  function merge(a, b) { // import: union of attempts (by t+qid), sr = the more recent record
    const seen = new Set(a.attempts.map(x => x.t + x.qid)), out = { v: 1, attempts: a.attempts.slice(), sr: Object.assign({}, a.sr), examDate: b.examDate || a.examDate };
    for (const x of b.attempts) if (!seen.has(x.t + x.qid)) out.attempts.push(x);
    for (const [k, r] of Object.entries(b.sr || {})) if (!out.sr[k] || (r.last || 0) > (out.sr[k].last || 0)) out.sr[k] = r;
    out.attempts.sort((x, y) => x.t - y.t); return out;
  }

  // "Today's session" (~15 min): due reviews first, then the weakest category, then 1–2 new High-yield items; filled from the queue.
  function todayQueue(questions, db, o) {
    o = o || {}; const reviewOnly = isReviewOnly(o.daysLeft); /* last 2 days: review only, no new conditions */ const n = o.n || 8, now = o.now || Date.now(), sr = (db && db.sr) || {}, yieldOf = o.yieldOf || (() => 'Med'), r = o.r || Math.random;
    const out = [], add = id => { if (id && !out.includes(id) && out.length < n) out.push(id); };
    const qids = new Set(questions.map(q => q.id));
    mistakes(db, now).filter(m => m.isDue && qids.has(m.qid)).sort((a, b) => a.due - b.due).slice(0, Math.ceil(n / 2)).forEach(m => add(m.qid)); // open mistakes that are due come first
    const reviews = queue(questions, db, Object.assign({}, o, { n: 999 })).filter(id => sr[id]);
    reviews.slice(0, reviewOnly ? n : Math.ceil(n / 2)).forEach(add);
    if (reviewOnly) { const seen = new Set(Object.keys(sr)); const seenConds = new Set(questions.filter(q => seen.has(q.id)).flatMap(q => q.conditions)); shuffle(questions.filter(q => seen.has(q.id) || q.conditions.every(c => seenConds.has(c))), r).forEach(q => add(q.id)); return out; }
    const acc = {}; for (const q of questions) { const x = sr[q.id]; if (!x || !x.n) continue; const a = (acc[q.category] = acc[q.category] || [0, 0]); a[0] += x.ok; a[1] += x.n; }
    const weak = Object.entries(acc).map(([c, a]) => [c, a[0] / a[1]]).sort((a, b) => a[1] - b[1])[0];
    if (weak && weak[1] < 0.85) shuffle(questions.filter(q => q.category === weak[0] && !out.includes(q.id)), r).slice(0, 2).forEach(q => add(q.id));
    const fresh = shuffle(questions.filter(q => !sr[q.id] && yieldOf(q) === 'High'), r).sort((a, b) => a.tier - b.tier);
    // pace new High-yield items so each can still get 3 reviews: unseen ÷ (days left − 2) per day, 1–4
    const perDay = o.daysLeft != null && o.daysLeft > 2 ? Math.ceil(fresh.length / (o.daysLeft - 2)) : 2;
    fresh.slice(0, Math.max(1, Math.min(4, perDay, n - out.length))).forEach(q => add(q.id));
    queue(questions, db, Object.assign({}, o, { n: 999 })).forEach(add);
    shuffle(questions, r).forEach(q => add(q.id));
    return out;
  }
  // seen questions that are due now (never-seen questions are "new", not "due")
  function dueNow(questions, db, o) { const sr = (db && db.sr) || {}; return queue(questions, db, Object.assign({}, o, { n: 1e9 })).filter(id => sr[id]).length; }

  // progress code for copy/paste transfer between devices.
  //   "ECG2." + base64(deflate-raw(UTF-8 JSON))  CompressionStream, async, several times shorter
  //   "ECG1." + base64(UTF-8 JSON)               sync fallback when CompressionStream is missing; still read everywhere
  // The per-device undo stacks are left out: they only make sense on the device that made them.
  function slim(obj) {
    if (!obj || typeof obj !== 'object' || !obj.extra || typeof obj.extra !== 'object') return obj;
    const extra = {};
    for (const [k, v] of Object.entries(obj.extra)) {
      if (/(^|\.)srs$/.test(k) && v && typeof v === 'object' && !Array.isArray(v)) { const c = Object.assign({}, v); delete c.undo; extra[k] = c; } else extra[k] = v;
    }
    return Object.assign({}, obj, { extra });
  }
  const toB64 = b => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const fromB64 = t => { const bin = atob(t), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; };
  async function pipeBytes(bytes, ts) {
    const w = ts.writable.getWriter(); w.write(bytes).catch(() => {}); w.close().catch(() => {});
    const r = ts.readable.getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(value); n += value.length; }
    const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
  }
  const checked = x => { if (!x || typeof x !== 'object' || !validDb(x.quiz)) throw new Error('bad-code'); return x; };
  const clean = code => String(code || '').replace(/\s+/g, '');
  function encodeProgress(obj) { return 'ECG1.' + toB64(new TextEncoder().encode(JSON.stringify(slim(obj)))); }
  async function encodeProgressAsync(obj) {
    if (typeof CompressionStream === 'undefined') return encodeProgress(obj);
    try { return 'ECG2.' + toB64(await pipeBytes(new TextEncoder().encode(JSON.stringify(slim(obj))), new CompressionStream('deflate-raw'))); }
    catch (e) { return encodeProgress(obj); } // e.g. 'deflate-raw' not supported by this browser
  }
  function decodeProgress(code) {
    const m = clean(code).match(/ECG1\.([A-Za-z0-9+/=]+)/); if (!m) throw new Error('bad-code');
    let x; try { x = JSON.parse(new TextDecoder().decode(fromB64(m[1]))); } catch (e) { throw new Error('bad-code'); }
    return checked(x);
  }
  // reads ECG2 (compressed) and old ECG1 codes. Throws 'bad-code', or 'unsupported' (ECG2 on a browser without DecompressionStream)
  async function decodeProgressAsync(code) {
    const m = clean(code).match(/ECG2\.([A-Za-z0-9+/=]+)/);
    if (!m) return decodeProgress(code);
    if (typeof DecompressionStream === 'undefined') throw new Error('unsupported');
    let x; try { x = JSON.parse(new TextDecoder().decode(await pipeBytes(fromB64(m[1]), new DecompressionStream('deflate-raw')))); } catch (e) { throw new Error('bad-code'); }
    return checked(x);
  }

  // ---------- structured write-your-reading scoring (English + Hebrew) ----------
  const RHY = [ // checked in order; first match wins
    ['vf', /\bvf\b|ventricular fib|פרפור חדרים/i], ['vt', /\bvt\b|torsade|ventricular tachy|טכיקרדיה חדרית/i], ['paced', /pac(ed|ing|emaker)|קוצב|קיצוב/i],
    ['flutter', /flutter|רפרוף/i], ['af', /\ba\.?f\b|atrial fib|פרפור/i], ['cavb', /complete (heart |av )?block|\bcavb\b|third.degree|3rd.degree|dissociation|חסם מלא|דרגה שלישית|ניתוק/i],
    ['block2', /mobitz|wenckebach|2:1|second.degree|2nd.degree|דרגה שנייה|ונקבך/i], ['svt', /\bsvt\b|avnrt|avrt|re.?entr|על.?חדרית/i], ['atrial', /atrial tach|\bmat\b|multifocal|טכיקרדיה עלייתית/i],
    ['junctional', /junction|צומתי/i], ['sinus', /sinus|\bnsr\b|סינוס/i]];
  const RHY_OF = { vf: ['vf'], vt: ['vt_mono', 'tdp'], paced: ['vpaced'], flutter: ['flutter'], af: ['af', 'af_wpw', 'af_bbb'], cavb: ['cavb'], block2: ['mobitz1', 'mobitz2', 'avb21'], svt: ['avnrt', 'avrt_ortho', 'avrt_anti', 'svt_aberr'], atrial: ['atrial_tach', 'mat'], junctional: [] };
  function rhythmOf(ids) { for (const id of [].concat(ids).reverse()) for (const [k, v] of Object.entries(RHY_OF)) if (v.includes(id)) return k; return 'sinus'; }
  const NORM = t => ' ' + String(t || '').toLowerCase().replace(/[֑-ׇ]/g, '').replace(/[−–—]/g, '-').replace(/\s+/g, ' ') + ' ';
  const num = (t, re) => { const m = t.match(re); return m ? +m[1].replace('-', '-') : null; };
  const SYN = { ste: ['st elevation', 'עליית st', 'עליות st', 'st↑'], std: ['st depression', 'שקיעת st', 'שקיעות st', 'ירידת st', 'st↓'], twi: ['t inversion', 'inverted t', 'היפוך t', 'גלי t הפוכים', 't הפוך'],
    'u wave': ['גל u', 'גלי u'], u: ['גל u', 'גלי u'], peaked: ['מחודד', 'מחודדים'], wide: ['רחב'], narrow: ['צר'], irregular: ['לא סדיר'], regular: ['סדיר'], delta: ['דלתא'], q: ['גל q', 'גלי q'],
    sawtooth: ['שן מסור', 'שיני מסור'], reciprocal: ['הדדי', 'הדדיות', 'מראה'], concave: ['קעור'], coved: ['כיפתי'], flat: ['שטוח'], 'long qt': ['qt ארוך', 'הארכת qt'], 'short pr': ['pr קצר'], pause: ['הפוגה'], drop: ['נפילה', 'פעימה חסרה'], lbbb: ['חסם ענף שמאלי'], rbbb: ['חסם ענף ימני'], discordant: ['דיסקורדנטי'], concordant: ['קונקורדנטי'], 'av block': ['חסם av'] };
  const hasTerm = (t, k) => { const kk = String(k).toLowerCase(); return t.includes(kk) || (SYN[kk] || []).some(x => t.includes(x)); };
  function scoreReading(text, truth) {
    const t = NORM(text), out = {};
    const hr = num(t, /(?:rate|hr|דופק|sinus|סינוס|af|קצב|tachy|brady)\D{0,6}(\d{2,3})/i) ?? num(t, /(\d{2,3})\s*(?:bpm|\/min|לדקה)/i);
    out.rate = hr == null ? null : truth.hr != null && Math.abs(hr - truth.hr) <= Math.max(5, truth.hr * 0.1);
    let rh = null; for (const [k, re] of RHY) if (re.test(t)) { rh = k; break; }
    out.rhythm = rh == null ? null : rh === truth.rhythm || (truth.rhythm === 'junctional' && rh === 'sinus' && false);
    const ax = num(t, /(?:axis|ציר)[^\d+-]{0,4}([+-]?\d{1,3})/i), axc = /\blad\b|left axis|סטייה שמאלית|ציר שמאלי/.test(t) ? 'L' : /\brad\b|right axis|סטייה ימנית|ציר ימני/.test(t) ? 'R' : /normal axis|ציר תקין/.test(t) ? 'N' : null;
    const axCat = a => (a < -30 ? 'L' : a > 90 ? 'R' : 'N');
    out.axis = ax != null ? truth.axis != null && Math.abs(((ax - truth.axis + 540) % 360) - 180) <= 30 : axc ? truth.axis != null && axc === axCat(truth.axis) : null;
    const iv = (key, re, catRe, cat) => { const v = num(t, re); if (v != null) return truth[key] != null && Math.abs(v - truth[key]) <= 20; for (const [c, r] of catRe) if (r.test(t)) return truth[key] != null && c === cat(truth[key]); return null; };
    out.pr = truth.pr == null ? (/no p\b|אין p|ללא p|no p wave/.test(t) ? true : null) : iv('pr', /\bpr\D{0,3}(\d{2,3})/i, [['L', /long pr|pr ארוך|prolonged pr|1st.degree|first.degree|דרגה ראשונה/], ['S', /short pr|pr קצר/], ['N', /normal pr|pr תקין/]], v => (v > 200 ? 'L' : v < 120 ? 'S' : 'N'));
    out.qrs = iv('qrs', /\bqrs\D{0,3}(\d{2,3})/i, [['W', /wide|broad|רחב/], ['N', /narrow|צר/]], v => (v >= 120 ? 'W' : 'N'));
    out.qtc = iv('qtc', /\bqtc?\D{0,3}(\d{3})/i, [['L', /long qt|qt ארוך|הארכת qt|prolonged qt/], ['S', /short qt|qt קצר/], ['N', /normal qt|qt תקין/]], v => (v > (truth.qtcMax || 440) ? 'L' : v < 350 ? 'S' : 'N'));
    const kw = truth.kw || [], hit = kw.filter(k => hasTerm(t, k));
    out.findings = kw.length ? { hit, miss: kw.filter(k => !hit.includes(k)), ok: hit.length >= Math.ceil(kw.length / 2) } : null;
    const rx = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out.dx = (truth.dx || []).some(d => { const x = NORM(d).trim(); return x.length >= 2 && (x.length <= 4 ? new RegExp('(^|[^a-zא-ת])' + rx(x) + '([^a-zא-ת]|$)').test(t) : t.includes(x)); });
    const fields = ['rate', 'rhythm', 'axis', 'pr', 'qrs', 'qtc'].map(k => out[k]).concat([out.findings && out.findings.ok, out.dx]);
    out.score = fields.filter(x => x === true).length / fields.length;
    return out;
  }

  // readiness of one condition = retrievability now (SR memory model) × unaided accuracy × calibration (1 − Brier score of the confidence tags)
  const CONF_P = { sure: 0.9, think: 0.7, guess: 0.35 };
  function readiness(db, questions, condId, now) {
    now = now || Date.now(); const qs = questions.filter(q => q.conditions.includes(condId)), ids = new Set(qs.map(q => q.id)), sr = (db && db.sr) || {};
    const recs = qs.map(q => sr[q.id]).filter(r => r && r.last);
    if (!recs.length) return { R: 0, acc: null, cal: null, score: 0, n: 0 };
    const R = recs.reduce((a, r) => { const S = Math.max(10 * MIN, (r.due || r.last) - r.last); return a + Math.exp(Math.log(0.9) * Math.max(0, now - r.last) / S); }, 0) / recs.length;
    const att = ((db && db.attempts) || []).filter(a => ids.has(a.qid) && !a.hints).slice(-6), acc = att.length ? att.reduce((a, x) => a + x.frac, 0) / att.length : 0;
    const steps = ((db && db.attempts) || []).filter(a => ids.has(a.qid)).flatMap(a => a.steps || []).filter(x => CONF_P[x.conf]).slice(-12);
    const cal = steps.length ? 1 - steps.reduce((a, x) => a + (CONF_P[x.conf] - (x.ok ? 1 : 0)) ** 2, 0) / steps.length : 0.75;
    return { R, acc, cal, score: R * acc * cal, n: att.length };
  }

  const api = { BOX, rng, shuffle, shuffleOptions, fill, frac, keywords, daysLeft, countdownText, pickExamDate, mergeStored, srUpdate, queue, mistakes, MISTAKE_DAYS, MISTAKE_OUT, stats, CAL_TARGET, validDb, merge, EXAM_DEFAULT, examAt, todayQueue, weakCategory, pickNewCondition, noTier3First, reviewOnly: isReviewOnly, NO_NEW_DAYS, encodeProgress, decodeProgress, encodeProgressAsync, decodeProgressAsync, dueNow, scoreReading, rhythmOf, readiness };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ECGQuizCore = api;
})(typeof self !== 'undefined' ? self : this);
