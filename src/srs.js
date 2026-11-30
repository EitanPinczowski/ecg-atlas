/* SRS: FSRS-5 scheduler with Anki-style learning steps, capped by the exam date. Pure functions, no DOM (testable in Node).
   Card record: {state:'new'|'learning'|'review'|'relearning', step, S (stability, days), D (difficulty 1..10), due (ms), last (ms),
                 reps, lapses, ivl (days, review cards), leech?, leitner? (kept from migration)}
   Grades: 1 Again, 2 Hard, 3 Good, 4 Easy. */
(function (root) {
  'use strict';
  const MIN = 60e3, HOUR = 36e5, DAY = 864e5;
  // FSRS-5 default parameters (as shipped in Anki 24.11)
  const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925,
    1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  const DECAY = -0.5, FACTOR = 19 / 81;
  const EXAM_AT = new Date('2026-12-13T08:00:00').getTime();
  const DEFAULTS = {
    retention: 0.9, learnSteps: [1 * MIN, 10 * MIN], relearnSteps: [10 * MIN], newPerDay: 20, reviewsPerDay: 200,
    maxIvl: 36500, examAt: EXAM_AT, noNewDays: 2, easyDays: [], easyDayLoad: 0.5, leechLapses: 6, rollover: 4
  };
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const opts = o => { const r = Object.assign({}, DEFAULTS, o || {}); r.retention = clamp(+r.retention || 0.9, 0.7, 0.99); return r; };

  // --- FSRS core ---
  const retrievability = (t, S) => Math.pow(1 + FACTOR * t / S, DECAY);
  const ivlFor = (S, r) => S / FACTOR * (Math.pow(r, 1 / DECAY) - 1); // days, unrounded
  const initS = g => W[g - 1];
  const initD = g => clamp(W[4] - Math.exp(W[5] * (g - 1)) + 1, 1, 10);
  function nextD(D, g) {
    const d1 = D - W[6] * (g - 3), d2 = D + (d1 - D) * (10 - D) / 9; // linear damping
    return clamp(W[7] * initD(4) + (1 - W[7]) * d2, 1, 10); // mean reversion
  }
  function recallS(D, S, R, g) {
    const hard = g === 2 ? W[15] : 1, easy = g === 4 ? W[16] : 1;
    return S * (1 + Math.exp(W[8]) * (11 - D) * Math.pow(S, -W[9]) * (Math.exp(W[10] * (1 - R)) - 1) * hard * easy);
  }
  const forgetS = (D, S, R) => Math.min(S, W[11] * Math.pow(D, -W[12]) * (Math.pow(S + 1, W[13]) - 1) * Math.exp(W[14] * (1 - R)));
  const shortS = (S, g) => S * Math.exp(W[17] * (g - 3 + W[18]));

  // --- days (Anki-style rollover at 04:00 local) ---
  function dayKey(t, o) { const d = new Date(t - (o ? o.rollover : 4) * HOUR); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function dayStart(t, o) { const r = (o ? o.rollover : 4) * HOUR, d = new Date(t - r); d.setHours(0, 0, 0, 0); return d.getTime() + r; }

  // stable per-card hash → deterministic fuzz/balancing
  function hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  function newCard() { return { state: 'new', step: 0, S: 0, D: 0, due: 0, last: 0, reps: 0, lapses: 0, ivl: 0 }; }

  // calendar days from now (local) to the exam day: the eve = 1, the exam day = 0 (same count as ECGQuizCore.daysLeft)
  function daysLeft(examAt, now) {
    const e = new Date(examAt), n = new Date(now);
    return Math.round((Date.UTC(e.getFullYear(), e.getMonth(), e.getDate()) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / DAY);
  }
  // the ONE "last days before the exam" rule (review only, no new material): calendar days 0..n, changes at midnight
  const lastDays = (examAt, now, n) => { if (!examAt) return false; const d = daysLeft(examAt, now); return d >= 0 && d <= (n == null ? 2 : n); };

  // the exam cap: nothing is due after the eve of the exam (while the eve is still ahead), so every card gets one more look
  // before the exam and sits in the "Due before exam" deck. Capped cards are spread over the last 3 days up to the eve
  // (least-loaded day, then a per-card hash); the cap is the same for every grade, so Again ≤ Hard ≤ Good ≤ Easy holds.
  // From the eve on, the cap is the exam start. High-yield: ≥3 reviews before the exam.
  function capAt(now, o, id) {
    const eve = dayStart(o.examAt, o) - DAY;
    if (eve <= now) return o.examAt;
    const h = hash(id || ''), cand = [];
    for (let k = 0; k < 3; k++) { const t = eve - k * DAY; if (t > now) cand.push(t); }
    let best = cand[0], bs = Infinity;
    cand.forEach((t, i) => { const n = ((o.load && o.load[dayKey(t, o)]) || 0) + ((h >>> (i * 3)) & 7) / 10; if (n < bs) { bs = n; best = t; } });
    return best;
  }
  function capDue(now, delay, o, card, high) {
    let d = delay;
    if (o.examAt && o.examAt > now) {
      if (high) { const need = Math.max(1, 3 - (card.reps || 0)); d = Math.min(d, Math.max(10 * MIN, (o.examAt - now) / (need + 1))); }
      d = Math.min(d, capAt(now, o, o.id) - now);
    }
    return now + Math.max(0, d);
  }

  // load balancer + easy days: choose a day in the fuzz range with the lowest (weighted) load. load: {dayKey: count}
  function balance(ivlDays, id, now, o, load) {
    if (ivlDays < 2.5) return Math.round(ivlDays);
    const f = ivlDays < 7 ? 1 : Math.max(1, Math.round(ivlDays * 0.05));
    const lo = Math.max(2, Math.round(ivlDays) - f), hi = Math.min(o.maxIvl, Math.round(ivlDays) + f);
    let best = Math.round(ivlDays), bestScore = Infinity; const h = hash(id);
    for (let d = lo; d <= hi; d++) {
      const t = now + d * DAY, wd = new Date(t).getDay();
      let n = (load && load[dayKey(t, o)]) || 0;
      if (o.easyDays.includes(wd)) n = (n + 1) / o.easyDayLoad;
      const score = n + ((h >>> ((d - lo) % 24)) & 7) / 1000 + Math.abs(d - ivlDays) / 100; // tie-breaks: deterministic + prefer nearer
      if (score < bestScore) { bestScore = score; best = d; }
    }
    return best;
  }

  /* answer(card, grade, now, o) → {card: new card, log}. o: settings + {id, high, load}. Never mutates the input. */
  function answer(card, g, now, o) {
    o = opts(o); g = clamp(Math.round(g), 1, 4);
    const c = Object.assign(newCard(), card || {}), prev = Object.assign({}, c);
    const elapsed = c.last ? Math.max(0, (now - c.last) / DAY) : 0;
    const sameDay = c.last && dayKey(c.last, o) === dayKey(now, o);
    const R = c.state === 'new' || !c.S ? 1 : retrievability(elapsed, c.S);
    let delay;
    if (c.state === 'new') { c.S = initS(g); c.D = initD(g); }
    else if (sameDay || c.state === 'learning' || c.state === 'relearning') { c.S = sameDay ? shortS(c.S, g) : (g === 1 ? forgetS(c.D, c.S, R) : recallS(c.D, c.S, R, g)); c.D = nextD(c.D, g); }
    else { c.S = g === 1 ? forgetS(c.D, c.S, R) : recallS(c.D, c.S, R, g); c.D = nextD(c.D, g); }
    c.S = Math.max(0.01, c.S);
    const graduate = days => { c.state = 'review'; c.step = 0; c.ivl = days; delay = days * DAY; };
    const goodIvl = () => clamp(Math.max(1, balance(ivlFor(c.S, o.retention), o.id || '', now, o, o.load)), 1, o.maxIvl);
    if (c.state === 'new' || c.state === 'learning' || c.state === 'relearning') {
      const steps = c.state === 'relearning' ? o.relearnSteps : o.learnSteps;
      const step = c.state === 'new' ? 0 : c.step;
      if (c.state === 'new') c.state = 'learning';
      if (g === 1) { c.step = 0; delay = steps[0]; }
      else if (g === 2) { delay = step === 0 && steps.length > 1 ? (steps[0] + steps[1]) / 2 : steps[step] * (steps.length === 1 ? 1.5 : 1); }
      else if (g === 3) { if (step + 1 < steps.length) { c.step = step + 1; delay = steps[step + 1]; } else graduate(goodIvl()); }
      else { const gi = goodIvl(); graduate(Math.max(gi + 1, Math.round(ivlFor(c.S, o.retention)))); }
      if (!steps.length && delay == null) graduate(goodIvl());
    } else { // review
      if (g === 1) { c.lapses++; c.state = 'relearning'; c.step = 0; delay = o.relearnSteps[0] || DAY; if (!o.relearnSteps.length) { c.state = 'review'; c.ivl = 1; } }
      else {
        const cur = Math.max(1, c.ivl || 1);
        // keep Hard < Good < Easy (Anki's rule) using the sibling intervals for the same review
        const sib = k => Math.max(1, Math.round(ivlFor(recallS(prev.D, prev.S, R, k), o.retention)));
        const hard = clamp(Math.max(1, Math.min(sib(2), Math.round(cur * 1.2))), 1, o.maxIvl);
        const good = Math.max(hard + 1, sib(3)), easy = Math.max(good + 1, sib(4));
        const target = g === 2 ? hard : g === 3 ? good : easy;
        const days = g === 2 ? target : balance(target, o.id || '', now, o, o.load);
        c.ivl = clamp(g === 2 ? days : Math.max(days, g === 4 ? good + 1 : hard + 1), 1, o.maxIvl); delay = c.ivl * DAY;
      }
    }
    c.reps++; c.last = now;
    c.due = capDue(now, delay, o, c, o.high);
    if (c.lapses >= o.leechLapses) c.leech = true;
    return { card: c, prev, log: { t: now, id: o.id, g, from: prev.state, to: c.state, ivl: c.ivl, R: +R.toFixed(4), delay: c.due - now } };
  }

  // next-interval labels for the 4 buttons ("<1m", "10m", "1d", "4d")
  function fmt(ms) {
    if (ms < MIN) return '<1m'; if (ms < HOUR) return Math.round(ms / MIN) + 'm'; if (ms < DAY) return Math.round(ms / HOUR) + 'h';
    const d = ms / DAY; return d < 30 ? Math.round(d) + 'd' : d < 365 ? (d / 30).toFixed(1).replace(/\.0$/, '') + 'mo' : (d / 365).toFixed(1).replace(/\.0$/, '') + 'y';
  }
  function preview(card, now, o) { return [1, 2, 3, 4].map(g => { const r = answer(card, g, now, o); return { g, delay: r.card.due - now, label: fmt(r.card.due - now) }; }); }

  // --- undo (pure stack of {id, prev, key:{t,id}}) ---
  // undo removes exactly the log entry it recorded (t + id), so quiz answers and merged entries are never cut off.
  // Old stack entries ({logLen}) remove the last entry of that card. If the card was answered again since (quiz, other
  // device), the stale entry is dropped and nothing else changes.
  function pushUndo(stack, id, prev, entry) {
    const rec = { id, prev: Object.assign({}, prev) };
    if (entry && typeof entry === 'object') rec.key = { t: entry.t, id: entry.id == null ? id : entry.id }; else rec.logLen = entry;
    return (stack || []).concat([rec]).slice(-50);
  }
  function undo(cards, log, stack) {
    if (!stack || !stack.length) return null;
    const top = stack[stack.length - 1], out = Object.assign({}, cards), L = (log || []).slice(), rest = stack.slice(0, -1);
    let i = -1;
    if (top.key) { for (let j = L.length - 1; j >= 0; j--) if (L[j] && L[j].t === top.key.t && L[j].id === top.key.id) { i = j; break; } }
    else for (let j = L.length - 1; j >= 0; j--) if (L[j] && L[j].id === top.id) { i = j; break; }
    const now = cards && cards[top.id];
    if (top.key && now && now.last && now.last !== top.key.t) return { cards: out, log: L, stack: rest, id: top.id, stale: true };
    if (top.prev && top.prev.reps === 0 && top.prev.state === 'new' && !top.prev.last) delete out[top.id]; else out[top.id] = Object.assign({}, top.prev);
    if (i >= 0) L.splice(i, 1);
    return { cards: out, log: L, stack: rest, id: top.id };
  }

  // --- daily queue: limits, review-only in the last days, learning first ---
  const isNewAllowed = (now, o) => { o = opts(o); return !lastDays(o.examAt, now, o.noNewDays); };
  function doneToday(log, now, o) {
    const k = dayKey(now, o); let nw = 0, rv = 0;
    for (const e of log || []) if (dayKey(e.t, o) === k) { if (e.from === 'new') nw++; else if (e.from === 'review') rv++; }
    return { new: nw, review: rv };
  }
  /* queue(ids, cards, log, now, o) → {learning:[], review:[], new:[], next: id|null}. ids: all card ids in the deck (order = new order). */
  function queue(ids, cards, log, now, o) {
    o = opts(o); cards = cards || {};
    const done = doneToday(log, now, o), end = dayStart(now, o) + DAY;
    const learning = [], review = [], fresh = [];
    for (const id of ids) {
      const c = cards[id];
      if (c && c.suspended) continue;
      if (!c || c.state === 'new') { fresh.push(id); continue; }
      if (c.state === 'learning' || c.state === 'relearning') { if (c.due < end) learning.push(id); }
      else if (c.due < end) review.push(id);
    }
    learning.sort((a, b) => cards[a].due - cards[b].due);
    review.sort((a, b) => cards[a].due - cards[b].due || hash(a) - hash(b));
    const rv = review.slice(0, Math.max(0, o.reviewsPerDay - done.review));
    const nw = isNewAllowed(now, o) ? fresh.slice(0, Math.max(0, o.newPerDay - done.new)) : [];
    const dueLearn = learning.filter(id => cards[id].due <= now);
    const next = dueLearn[0] || rv[0] || nw[0] || null;
    return { learning, review: rv, new: nw, next, counts: { new: nw.length, learning: learning.length, review: rv.length } };
  }

  // load per day (for the balancer) and the forecast of due reviews until the exam
  function loadMap(cards, o) { o = opts(o); const m = {}; for (const c of Object.values(cards || {})) if (c && c.state === 'review' && !c.suspended) { const k = dayKey(c.due, o); m[k] = (m[k] || 0) + 1; } return m; }
  function forecast(cards, now, o) {
    o = opts(o); const out = [], until = Math.max(now, o.examAt || now + 30 * DAY);
    for (let t = dayStart(now, o); t <= until; t += DAY) out.push({ day: dayKey(t, o), n: 0 });
    const idx = {}; out.forEach((x, i) => (idx[x.day] = i));
    for (const c of Object.values(cards || {})) if (c && c.state !== 'new' && !c.suspended) { const k = dayKey(Math.max(c.due, now), o); if (k in idx) out[idx[k]].n++; }
    return out;
  }

  // --- Leitner (quizcore db.sr {box,due,n,ok,last}) → FSRS. Lossless: counts and last-seen kept, original record under .leitner ---
  const LEITNER_BOX_MIN = [0, 10, 60, 360, 1440, 4320];
  function fromLeitner(rec) {
    rec = rec || {}; const c = newCard(), n = rec.n || 0, ok = rec.ok || 0, box = rec.box || 0;
    c.leitner = Object.assign({}, rec); c.reps = n; c.lapses = Math.max(0, n - ok); c.last = rec.last || 0; c.due = rec.due || 0;
    if (!n && !box) return c;
    const acc = n ? ok / n : 0.5;
    c.D = clamp(10 - 9 * acc, 1, 10);
    c.S = Math.max(0.05, (LEITNER_BOX_MIN[clamp(box, 0, 5)] || 10) / 1440);
    if (box <= 1) { c.state = c.lapses && box === 1 ? 'relearning' : 'learning'; c.step = 0; }
    else { c.state = 'review'; c.ivl = Math.max(1, Math.round(c.S)); c.S = Math.max(c.S, 0.5); }
    return c;
  }
  function migrate(sr) { const out = {}; for (const [id, r] of Object.entries(sr || {})) out[id] = r && r.state ? Object.assign({}, r) : fromLeitner(r); return out; }

  // quiz → grade: wrong → Again; right → Hard ("think"/guess) / Good / Easy ("sure")
  function gradeFromQuiz(correct, confidence) { if (!correct) return 1; return confidence === 'sure' ? 4 : confidence === 'think' || confidence === 'guess' ? 2 : 3; }

  // seeded RNG (mulberry32) for tests and drills
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // --- Card model: SRS.cards(data) builds every reviewable card from the existing data. Pure; ids are stable across builds. ---
  // data = {conditions: [full condition objects], questions: [question objects]}
  // card = {id, type, cond, cat, hy, front:{en,he}, back:{en,he}, src:[], external?, ...type fields}
  //   term   : Hebrew↔English term (dir 'he2en' | 'en2he')
  //   cloze  : threshold with one number hidden (text with {{n}}, answer)
  //   ecg    : front = freshly generated tracing (gen has NO seed: the review screen picks a new one each time)
  //   occl   : tracing with a lead group hidden (hide: [...leads]); ask what changes are there
  //   terr   : territory → leads (dir 'name2leads') and leads → artery (dir 'leads2artery'), ischemia only
  //   quiz   : a quiz question as a card (qid)
  const CMP = /(?:[<>≥≤]=?|over|above|below)\s*(\d+(?:\.\d+)?)/;
  function clozeOf(value) {
    const s = String(value || ''); let m = CMP.exec(s), i, n;
    if (m) { n = m[1]; i = m.index + m[0].lastIndexOf(n); }
    else { m = /\d+(?:\.\d+)?/.exec(s); if (!m) return null; n = m[0]; i = m.index; }
    return { text: s.slice(0, i) + '{{' + n + '}}' + s.slice(i + n.length), answer: n };
  }
  const blank = t => t.replace(/\{\{[^}]*\}\}/g, '[…]'), fill = t => t.replace(/\{\{([^}]*)\}\}/g, '$1');
  const isArtery = a => a && !/^n\/a|^if /i.test(a);
  function cards(data) {
    data = data || {}; const out = [], seen = new Set();
    const add = c => { if (seen.has(c.id)) return; seen.add(c.id); out.push(c); };
    for (const c of data.conditions || []) {
      const base = { cond: c.id, cat: c.category || c.cat || 'other', hy: ((c.examYield && c.examYield.level) || c.yield) === 'High' };
      const nm = c.names || { en: c.en || c.id, he: c.he || c.en || c.id };
      (c.flashcards || []).forEach((f, i) => {
        if (!f.he || !f.en) return;
        add(Object.assign({ id: 'term:' + c.id + ':' + i + ':he2en', type: 'term', dir: 'he2en', front: { en: f.he, he: f.he }, back: { en: f.en, he: f.en }, src: f.src || [] }, base));
        add(Object.assign({ id: 'term:' + c.id + ':' + i + ':en2he', type: 'term', dir: 'en2he', front: { en: f.en, he: f.en }, back: { en: f.he, he: f.he }, src: f.src || [] }, base));
      });
      (c.thresholds || []).forEach((t, i) => {
        const z = clozeOf(t.value); if (!z) return;
        const text = (t.name ? t.name + ': ' : '') + z.text;
        add(Object.assign({ id: 'cloze:' + c.id + ':' + i, type: 'cloze', text, answer: z.answer,
          front: { en: blank(text), he: 'השלם: ' + blank(text) }, back: { en: fill(text), he: fill(text) },
          src: t.src || [], external: !!t.external || !(t.src || []).length }, base));
      });
      // hand-written cloze items from the explanation files (data/explain/<id>.json → window.ECG_EXPLAIN)
      ((data.explain && data.explain[c.id] && data.explain[c.id].cloze) || []).forEach((z, i) => {
        const m = /\{\{c\d+::([^}]*)\}\}/.exec(z.en || ''); if (!m) return;
        const bl = s => String(s || '').replace(/\{\{c\d+::[^}]*\}\}/g, '[…]'), fl = s => String(s || '').replace(/\{\{c\d+::([^}]*)\}\}/g, '$1');
        add(Object.assign({ id: 'xcloze:' + c.id + ':' + i, type: 'cloze', text: fl(z.en), answer: m[1],
          front: { en: bl(z.en), he: bl(z.he || z.en) }, back: { en: fl(z.en), he: fl(z.he || z.en) }, src: z.src || [], external: !(z.src || []).length }, base));
      });
      {
        add(Object.assign({ id: 'ecg:' + c.id, type: 'ecg', gen: { conditions: [c.id] },
          front: { en: 'What does this ECG show?', he: 'מה רואים באק"ג?' }, back: { en: nm.en, he: nm.he },
          src: [].concat((c.leads && c.leads.artery_src) || []) }, base));
      }
      const L = c.leads || {};
      if ((L.affected || []).length) {
        add(Object.assign({ id: 'occl:' + c.id, type: 'occl', gen: { conditions: [c.id] }, hide: L.affected.slice(),
          front: { en: nm.en + ': what is in the hidden leads (' + L.affected.join(', ') + ')?', he: nm.he + ': מה יש בחיבורים המוסתרים (' + L.affected.join(', ') + ')?' },
          back: { en: 'Affected: ' + L.affected.join(', ') + ((L.reciprocal || []).length ? ' · reciprocal: ' + L.reciprocal.join(', ') : ''),
            he: 'מעורבים: ' + L.affected.join(', ') + ((L.reciprocal || []).length ? ' · שיקוף: ' + L.reciprocal.join(', ') : '') },
          src: L.artery_src || [] }, base));
      }
      if (base.cat === 'ischemia' && (L.affected || []).length && isArtery(L.artery)) {
        const leads = L.affected.join(', ');
        add(Object.assign({ id: 'terr:' + c.id + ':name2leads', type: 'terr', dir: 'name2leads',
          front: { en: nm.en + ': which leads?', he: nm.he + ': באילו חיבורים?' }, back: { en: leads, he: leads }, src: L.artery_src || [] }, base));
        add(Object.assign({ id: 'terr:' + c.id + ':leads2artery', type: 'terr', dir: 'leads2artery',
          front: { en: 'ST elevation in ' + leads + ': territory and artery?', he: 'עליות ST ב-' + leads + ': איזה אזור ואיזה עורק?' },
          back: { en: nm.en + ' · ' + L.artery, he: nm.he + ' · ' + L.artery }, src: L.artery_src || [] }, base));
      }
    }
    const COND = {}; (data.conditions || []).forEach(c => (COND[c.id] = c));
    for (const q of data.questions || []) {
      if (!q || !q.id) continue;
      const c0 = COND[(q.conditions || [])[0]], st = q.stem || {};
      add({ id: 'q:' + q.id, type: 'quiz', qid: q.id, cond: (q.conditions || [])[0] || null, cat: q.category || (c0 && c0.category) || 'other',
        hy: !!(c0 && c0.examYield && c0.examYield.level === 'High'), front: { en: st.en || st.he || q.id, he: st.he || st.en || q.id },
        back: { en: '', he: '' }, src: q.lecture || [] });
    }
    return out;
  }
  // decks: per category + filtered (High-yield / My mistakes = lapses>0 / Due before exam)
  function deckIds(list, deck, state, now, o) {
    o = opts(o); state = state || {};
    if (deck === 'all') return list.map(c => c.id);
    if (deck === 'hy') return list.filter(c => c.hy).map(c => c.id);
    if (deck === 'mistakes') return list.filter(c => state[c.id] && state[c.id].lapses > 0).map(c => c.id);
    if (deck === 'exam') return list.filter(c => state[c.id] && state[c.id].state !== 'new' && state[c.id].due < o.examAt).map(c => c.id);
    return list.filter(c => c.cat === deck).map(c => c.id);
  }

  // --- leeches & contrast drill ---
  const leeches = (state, o) => { o = opts(o); return Object.keys(state || {}).filter(id => state[id] && (state[id].leech || state[id].lapses >= o.leechLapses)); };
  // 4-item contrast drill for a condition: the target + 3 look-alikes, the ones confused most often first (confusion = {true:{chosen:n}})
  function contrastDrill(condId, conditions, confusion, rnd) {
    const C = {}; (conditions || []).forEach(c => (C[c.id] = c)); const t = C[condId]; if (!t) return null;
    const score = {}, tells = {}; confusion = confusion || {};
    const bump = (id, n) => { if (id !== condId && C[id]) score[id] = (score[id] || 0) + n; };
    for (const [id, n] of Object.entries(confusion[condId] || {})) bump(id, 100 * n);
    for (const [tr, row] of Object.entries(confusion)) if (row && row[condId]) bump(tr, 100 * row[condId]);
    (t.lookAlikes || []).forEach((l, i) => { bump(l.id, 10 - i); if (l.tell) tells[l.id] = l.tell; });
    for (const c of conditions) if (c.category === t.category) bump(c.id, 0.5);
    const others = Object.keys(score).sort((a, b) => score[b] - score[a] || (a < b ? -1 : 1)).slice(0, 3);
    const opt = [condId].concat(others); rnd = rnd || Math.random;
    for (let i = opt.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [opt[i], opt[j]] = [opt[j], opt[i]]; }
    return { target: condId, options: opt, tells };
  }
  // --- cram mode (last 3 days before the exam): ignore intervals; missed cards (lapses) first, then high-yield, then weakest ---
  const isCram = (now, o) => { o = opts(o); return !!(o.examAt && o.examAt > now && o.examAt - now <= 3 * DAY); };
  function cramQueue(ids, state, now, hy) {
    const R = id => { const c = state[id]; return c && c.S ? retrievability(Math.max(0, (now - (c.last || now)) / DAY), c.S) : 0; };
    return ids.filter(id => state[id] && state[id].state !== 'new' && !state[id].suspended && (state[id].last || 0) < now - 10 * MIN)
      .sort((a, b) => (state[b].lapses > 0) - (state[a].lapses > 0) || ((hy && hy(b)) ? 1 : 0) - ((hy && hy(a)) ? 1 : 0) || R(a) - R(b) || (a < b ? -1 : 1));
  }

  // --- stats: reviews per day, streak (1 freeze per week), true retention ---
  function heatmap(log, o) { o = opts(o); const m = {}; for (const e of log || []) { const k = dayKey(e.t, o); m[k] = (m[k] || 0) + 1; } return m; }
  const keyToDate = k => new Date(Math.floor(k / 10000), Math.floor(k / 100) % 100 - 1, k % 100, 12);
  const k2 = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const weekOf = k => { const d = keyToDate(k); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return k2(d); }; // Monday of that week
  // streak of study days back from today; one missed day per calendar week (Mon–Sun) is bridged by a freeze
  function streak(log, now, o) {
    o = opts(o); const hm = heatmap(log, o), keys = Object.keys(hm).map(Number); if (!keys.length) return { days: 0, freezes: 0 };
    const minK = Math.min(...keys), used = {}, d = keyToDate(dayKey(now, o)); let days = 0, freezes = 0, lastFreeze = false;
    if (!hm[k2(d)]) d.setDate(d.getDate() - 1); // today not studied yet: the streak is still alive
    while (k2(d) >= minK) {
      const k = k2(d);
      if (hm[k]) { days++; lastFreeze = false; }
      else { const w = weekOf(k); if (used[w]) break; used[w] = 1; freezes++; lastFreeze = true; }
      d.setDate(d.getDate() - 1);
    }
    if (lastFreeze) freezes--; // a freeze that bridged nothing does not count
    return { days, freezes };
  }
  // true retention = share of reviews of mature-or-young review cards (from state 'review') not answered Again
  function trueRetention(log, since) { let n = 0, ok = 0; for (const e of log || []) if (e.from === 'review' && (!since || e.t >= since)) { n++; if (e.g > 1) ok++; } return { n, pct: n ? Math.round(100 * ok / n) : null }; }
  // browser search over front/back/id/notes, Hebrew or English, case- and niqqud-insensitive
  const norm = s => String(s || '').toLowerCase().replace(/[֑-ׇ]/g, '').replace(/[״"׳']/g, '');
  function search(list, q, notes) { const n = norm(q).trim(); if (!n) return list.slice(); const parts = n.split(/\s+/);
    return list.filter(c => { const h = norm([c.id, c.front && c.front.en, c.front && c.front.he, c.back && c.back.en, c.back && c.back.he, notes && notes[c.id]].join(' ')); return parts.every(p => h.includes(p)); }); }

  const api = { cards, clozeOf, deckIds, leeches, contrastDrill, isCram, cramQueue, heatmap, streak, trueRetention, search, W, DEFAULTS, EXAM_AT, MIN, DAY, opts, retrievability, ivlFor, initS, initD, nextD, newCard, answer, preview, fmt,
    pushUndo, undo, queue, daysLeft, lastDays, isNewAllowed, doneToday, loadMap, forecast, balance, dayKey, dayStart, fromLeitner, migrate, gradeFromQuiz, rng, hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SRS = Object.assign(root.SRS || {}, api);
})(typeof window !== 'undefined' ? window : globalThis);
