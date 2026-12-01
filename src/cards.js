/* Card generator: every review card is BUILT from the existing, source-checked data. Pure (no DOM, no engine): works in Node and the browser.
   buildCards({conditions, questions, explain}, opts?) -> [card]
   card = {id, type, level (1|2|3), deck ('main'|'terms'), cond, cat, hy, yield, front:{en,he}, back:{en,he}, src:[], external,
           image?: spec (front picture), imageBack?: spec (back picture), refs:[{side,lang,root,path,text}], heReal, ...type fields}
   Fidelity: card text = fixed question template + field text copied from the data. Nothing is written by hand and nothing is translated:
   when a field has no Hebrew (checklist, giveaways, thresholds, look-alikes) the Hebrew side shows the English field text verbatim
   next to a Hebrew template (heReal=false). `refs` lists every copied field (root = condition id, 'x:<id>' explain file, 'q:<id>' question)
   so test/cards.test.js can check each one against the data. Image specs are drawn by src/ui/card-images.js (renderCardImage).
   Types: giveaway cloze terr lecturer ecg recognize measure vignette manage never occl zoom axis dilemma compare why predict
          interv trap tf order explain ladder ap quiz term (term = the Terms deck, off by default). */
(function (root) {
  'use strict';
  const TEMPLATES = new Set(), T = s => { TEMPLATES.add(s); return s; };
  const S = (s, path, rt) => ({ s: String(s), path, root: rt });
  const YIELD_CAP = { High: [4, 6, 6], Med: [3, 4, 3], Low: [2, 2, 1] }; // cards per condition = L1 / L2 / L3 (≈16 / 10 / 5)
  const hash = s => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const seedOf = (id, k) => 1 + (hash(id + '#' + k) % 99999);
  const blank = t => t.replace(/\{\{[^}]*\}\}/g, '[…]'), fill = t => t.replace(/\{\{([^}]*)\}\}/g, '$1');
  const CMP = /(?:[<>≥≤]=?|over|above|below)\s*(\d+(?:\.\d+)?)/;
  function clozeOf(value) {
    const s = String(value || ''); let m = CMP.exec(s), i, n;
    if (m) { n = m[1]; i = m.index + m[0].lastIndexOf(n); } else { m = /\d+(?:\.\d+)?/.exec(s); if (!m) return null; n = m[0]; i = m.index; }
    return { text: s.slice(0, i) + '{{' + n + '}}' + s.slice(i + n.length), answer: n };
  }
  const isArtery = a => a && !/^n\/a|^if /i.test(a);
  const WALL = { stemi_antsep: 'anterior', stemi_ext_ant: 'anterior', stemi_antlat: 'lateral', stemi_inf_rv: 'inferior', stemi_post: 'posterior' };
  const STEP = { rate: ['קצב הלב', 'Rate'], rhythm: ['המקצב', 'Rhythm'], pPr: ['גל P ו-PR', 'P wave and PR'], qrs: ['ה-QRS', 'QRS'], axis: ['הציר', 'Axis'], stT: ['ST ו-T', 'ST and T'] };
  const IV = { exercise_atropine: ['מאמץ / אטרופין', 'Exercise / atropine'], vagal: ['תמרון ואגלי', 'A vagal manoeuvre'], adenosine: ['אדנוזין', 'Adenosine'], vagal_adenosine: ['תמרון ואגלי / אדנוזין', 'A vagal manoeuvre / adenosine'],
    adenosine_vagal: ['אדנוזין / תמרון ואגלי', 'Adenosine / a vagal manoeuvre'], av_blockers: ['חוסמי AV', 'AV-nodal blockers'], adenosine_av_blockers: ['אדנוזין / חוסמי AV', 'Adenosine / AV-nodal blockers'],
    procainamide: ['פרוקאינמיד', 'Procainamide'], calcium: ['סידן', 'Calcium'], insulin_glucose: ['אינסולין וגלוקוז', 'Insulin and glucose'], magnesium: ['מגנזיום', 'Magnesium'],
    nitrates: ['ניטרטים', 'Nitrates'], fluids: ['נוזלים', 'Fluids'], reperfusion: ['חידוש זרימה (ריפרפוזיה)', 'Reperfusion'], magnet: ['מגנט', 'A magnet'] };
  const AP_K = { hyperk: 7.5, hypok: 2.5 };
  const METRIC = [[/^(QTc?|QT)\b/i, 'qtc'], [/^PR\b/i, 'pr'], [/^QRS\b/i, 'qrs'], [/^axis/i, 'axis'], [/^(ventricular |atrial )?rate/i, 'hr']];
  const LEAD = /(^|[^A-Za-z0-9])(aVR|aVL|aVF|I{1,3}|V[1-6])(?![A-Za-z0-9])/g;
  const leadsIn = list => { const out = []; (list || []).forEach(s => { let m; LEAD.lastIndex = 0; while ((m = LEAD.exec(' ' + s + ' '))) if (!out.includes(m[2])) out.push(m[2]); }); return out; };

  // ---- composition: parts are template strings (registered) or S(text, path, root) source parts ----
  function flat(parts, side, lang, cid, refs) {
    let out = '';
    for (const p of parts) {
      if (p == null) continue;
      if (typeof p === 'string') { out += T(p); continue; }
      out += p.s; if (p.path) refs.push({ side, lang, root: p.root || cid, path: p.path, text: p.s });
    }
    return out;
  }
  function mk(c, id, type, level, front, back, o) {
    o = o || {}; const refs = [], cid = c.id;
    const card = Object.assign({ id, type, level, deck: 'main', cond: cid, cat: c.category || c.cat || 'other', hy: yieldOf(c) === 'High', yield: yieldOf(c),
      front: { en: flat(front.en, 'front', 'en', cid, refs), he: flat(front.he, 'front', 'he', cid, refs) },
      back: { en: flat(back.en, 'back', 'en', cid, refs), he: flat(back.he, 'back', 'he', cid, refs) } }, o.extra || {});
    const src = [...new Set([].concat(...(o.from || []).map(f => (f && f.src) || [])))];
    card.src = o.src || src; card.external = o.external != null ? o.external : (!card.src.length || (o.from || []).some(f => f && f.external === true));
    card.heReal = o.heReal !== false; card.refs = refs;
    if (o.image) card.image = o.image; if (o.imageBack) card.imageBack = o.imageBack;
    return card;
  }
  const yieldOf = c => (c.examYield && c.examYield.level) || c.yield || 'Low';
  const nameP = (c, rt) => ({ en: S(c.names.en, 'names.en', rt), he: S(c.names.he, 'names.he', rt) });
  // a {en, he} field → source parts; Hebrew falls back to the English text (heReal=false) when the field has no `he`
  const biP = (o, path, rt) => ({ en: S(o.en, path + '.en', rt), he: o.he ? S(o.he, path + '.he', rt) : S(o.en, path + '.en', rt), real: !!o.he });
  const both = (f, g) => ({ en: f.en, he: f.he, real: f.real && g.real });
  const bullets = (items, key) => { const en = [], he = []; items.forEach((it, i) => { en.push(i ? '\n• ' : '• ', it.en); he.push(i ? '\n• ' : '• ', it.he); }); return { en, he }; };
  const firstSrc = c => { for (const g of c.deadGiveaways || []) if ((g.src || []).length) return g.src; for (const b of c.defaultBullets || []) if ((b.src || []).length) return b.src; return ((c.causalChain || {}).onPaper || {}).src || []; };
  const pairSrc = (a, b) => [...new Set(firstSrc(a).concat(firstSrc(b)))];
  const img = (kind, p) => Object.assign({ kind }, p);

  // ---- candidate generators: each returns {key, make()} lists; make() builds the card lazily ----
  function candidates(c, ctx) {
    const nm = nameP(c), L1 = { fixed: [], pool: [], special: [] }, L2 = { fixed: [], pool: [], special: [] }, L3 = { fixed: [], pool: [], special: [] };
    const cat = c.category || c.cat, id = c.id, thr = c.thresholds || [], high = yieldOf(c) === 'High';
    const who = nm, ecgImg = (k, extra) => img('ecg', Object.assign({ cond: id, seed: seedOf(id, k) }, extra));
    const thumb = k => img('ecg', { cond: id, seed: seedOf(id, k), maxW: 520, thumb: true });
    const note = (arr, key, make) => arr.push({ key, make });

    // ---------- LEVEL 1 : remember ----------
    (c.deadGiveaways || []).forEach((g, i) => {
      if (!g.name || !g.en) return;
      note(i === 0 ? L1.fixed : L1.pool, 'gv' + i, () => mk(c, 'gv:' + id + ':' + i, 'giveaway', 1,
        { en: ['Sign: ', S(g.name, `deadGiveaways.${i}.name`), ' — which diagnosis?'], he: ['הסימן: ', S(g.name, `deadGiveaways.${i}.name`), ' — מה האבחנה?'] },
        { en: ['Diagnosis: ', who.en, ' — ', S(g.en, `deadGiveaways.${i}.en`)], he: ['האבחנה: ', who.he, ' — ', S(g.en, `deadGiveaways.${i}.en`)] }, { from: [g], heReal: false, extra: {} }));
    });
    const kept = []; // threshold clozes (ids kept from the old deck: cloze:<cond>:<threshold index>)
    thr.forEach((t, i) => {
      const z = clozeOf(t.value); if (!z) return; kept.push(z.answer);
      const text = (t.name ? t.name + ': ' : '') + z.text, tl = (t.name ? [S(t.name, `thresholds.${i}.name`), ': '] : []);
      note(kept.length === 1 ? L1.fixed : L1.pool, 'cl' + i, () => mk(c, 'cloze:' + id + ':' + i, 'cloze', 1,
        { en: [who.en, ' — ', blank(text)], he: ['השלם: ', who.he, ' — ', blank(text)] }, { en: ['Full line: '].concat(tl, [S(t.value, `thresholds.${i}.value`)]), he: ['השורה המלאה: '].concat(tl, [S(t.value, `thresholds.${i}.value`)]) },
        { from: [t], heReal: false, src: t.src || [], external: !!t.external || !(t.src || []).length, extra: { text, answer: z.answer } }));
    });
    ((ctx.explain && ctx.explain[id] && ctx.explain[id].cloze) || []).forEach((z, i) => {
      const m = /\{\{c\d+::([^}]*)\}\}/.exec(z.en || ''); if (!m || kept.includes(m[1])) return;
      const fl = s => String(s || '').replace(/\{\{c\d+::([^}]*)\}\}/g, '$1'), bl = s => String(s || '').replace(/\{\{c\d+::[^}]*\}\}/g, '[…]');
      note(L1.pool, 'xc' + i, () => { const k = mk(c, 'xcloze:' + id + ':' + i, 'cloze', 1, { en: [bl(z.en)], he: ['השלם: ', bl(z.he || z.en)] },
        { en: [S(fl(z.en), `cloze.${i}.en`, 'x:' + id)], he: [S(fl(z.he || z.en), `cloze.${i}.${z.he ? 'he' : 'en'}`, 'x:' + id)] }, { from: [z], heReal: !!z.he, src: z.src || [], external: !(z.src || []).length, extra: { text: fl(z.en), answer: m[1] } }); return k; });
    });
    const Lf = c.leads || {};
    if (cat === 'ischemia' && (Lf.affected || []).length && isArtery(Lf.artery)) {
      const leads = Lf.affected.join(', '), wall = WALL[id];
      note(L1.fixed, 'terr1', () => mk(c, 'terr:' + id + ':name2leads', 'terr', 1,
        { en: [who.en, ': which leads?'], he: [who.he, ': באילו חיבורים?'] }, { en: ['Leads: ', S(leads, 'leads.affected')], he: ['חיבורים: ', S(leads, 'leads.affected')] },
        { src: Lf.artery_src || [], external: !(Lf.artery_src || []).length, extra: { dir: 'name2leads' }, image: wall ? img('heart', { wall, cond: id }) : null }));
      note(L1.fixed, 'terr2', () => mk(c, 'terr:' + id + ':leads2artery', 'terr', 1,
        { en: ['ST elevation in ', S(leads, 'leads.affected'), ': territory and artery?'], he: ['עליות ST ב-', S(leads, 'leads.affected'), ': איזה אזור ואיזה עורק?'] },
        { en: [who.en, ' · ', S(Lf.artery, 'leads.artery')], he: [who.he, ' · ', S(Lf.artery, 'leads.artery')] },
        { src: Lf.artery_src || [], external: !(Lf.artery_src || []).length, extra: { dir: 'leads2artery' }, imageBack: wall ? img('heart', { wall, cond: id }) : null }));
    }
    if (c.lecturerWords && c.lecturerWords.he) note(L1.pool, 'lec', () => mk(c, 'lec:' + id, 'lecturer', 1,
      { en: ['What does the lecturer stress about ', who.en, '?'], he: ['מה המרצה מדגיש על ', who.he, '?'] },
      { en: [S(c.lecturerWords.he, 'lecturerWords.he')], he: [S(c.lecturerWords.he, 'lecturerWords.he')] }, { from: [c.lecturerWords] }));

    // ---------- LEVEL 2 : recognise / apply ----------
    note(L2.fixed, 'ecg1', () => mk(c, 'ecg:' + id, 'ecg', 2, { en: ['What does this ECG show?'], he: ['מה רואים באק"ג?'] }, { en: ['Diagnosis: ', who.en], he: ['האבחנה: ', who.he] },
      { src: firstSrc(c), extra: { gen: { conditions: [id] } }, imageBack: ecgImg('r', { annotate: true, label: ((c.deadGiveaways || [])[0] || {}).name || null }) }));
    if ((c.defaultBullets || []).length) {
      const bs = c.defaultBullets.filter(b => b.en), bp = bullets(bs.map((b, i) => biP(b, `defaultBullets.${i}`)));
      note(L2.fixed, 'recog', () => mk(c, 'rec:' + id, 'recognize', 2, { en: ['How do you recognise ', who.en, ' on the ECG? (reading steps)'], he: ['איך מזהים ', who.he, ' באק"ג? (לפי שלבי הקריאה)'] },
        { en: bp.en, he: bp.he }, { from: bs, imageBack: thumb('rec'), heReal: bs.every(b => b.he) }));
    }
    const doIt = (c.clinical && c.clinical.do || []).filter(d => d.en), nvr = (c.clinical && c.clinical.neverDo || []).filter(d => d.en);
    if (doIt.length) { const bp = bullets(doIt.map((d, i) => biP(d, `clinical.do.${i}`)));
      note(L2.fixed, 'manage', () => mk(c, 'man:' + id, 'manage', 2, { en: [who.en, ': what do you do?'], he: [who.he, ': מה עושים?'] }, { en: bp.en, he: bp.he }, { from: doIt, heReal: doIt.every(d => d.he) })); }
    if (nvr.length) { const bp = bullets(nvr.map((d, i) => biP(d, `clinical.neverDo.${i}`)));
      note(L2.pool, 'never', () => mk(c, 'nvr:' + id, 'never', 2, { en: [who.en, ': what must you avoid?'], he: [who.he, ': ממה להימנע?'] }, { en: bp.en, he: bp.he }, { from: nvr, heReal: nvr.every(d => d.he) })); }
    (c.vignettes || []).forEach((v, i) => {
      if (!v.en || !v.he || !v.answer) return;
      note(L2.pool, 'vig' + i, () => mk(c, 'vig:' + id + ':' + i, 'vignette', 2, { en: [S(v.en, `vignettes.${i}.en`)], he: [S(v.he, `vignettes.${i}.he`)] },
        { en: ['Diagnosis: ', who.en, ' — ', S(v.answer, `vignettes.${i}.answer`)], he: ['האבחנה: ', who.he, ' — ', S(v.answer, `vignettes.${i}.answer`)] }, { from: [v], heReal: false, imageBack: thumb('vig') }));
    });
    note(L2.pool, 'ecg2', () => mk(c, 'ecg:' + id + ':2', 'ecg', 2, { en: ['What does this ECG show?'], he: ['מה רואים באק"ג?'] }, { en: ['Diagnosis: ', who.en], he: ['האבחנה: ', who.he] },
      { src: firstSrc(c), image: ecgImg(2), imageBack: ecgImg(2, { annotate: true, label: ((c.deadGiveaways || [])[0] || {}).name || null }) }));
    note(L2.pool, 'ecg3', () => mk(c, 'ecg:' + id + ':3', 'ecg', 2, { en: ['What does this ECG show?'], he: ['מה רואים באק"ג?'] }, { en: ['Diagnosis: ', who.en], he: ['האבחנה: ', who.he] },
      { src: firstSrc(c), image: ecgImg(3), imageBack: ecgImg(3, { annotate: true, label: ((c.deadGiveaways || [])[1] || (c.deadGiveaways || [])[0] || {}).name || null }) }));
    if ((Lf.affected || []).length) note(L2.special, 'occl', () => mk(c, 'occl:' + id, 'occl', 2,
      { en: [who.en, ': what is in the hidden leads (' + Lf.affected.join(', ') + ')?'], he: [who.he, ': מה בחיבורים המוסתרים (' + Lf.affected.join(', ') + ')?'] },
      { en: ['Affected: ', S(Lf.affected.join(', '), 'leads.affected')].concat((Lf.reciprocal || []).length ? [' · reciprocal: ', S(Lf.reciprocal.join(', '), 'leads.reciprocal')] : []),
        he: ['מעורבים: ', S(Lf.affected.join(', '), 'leads.affected')].concat((Lf.reciprocal || []).length ? [' · שיקוף: ', S(Lf.reciprocal.join(', '), 'leads.reciprocal')] : []) },
      { src: Lf.artery_src || [], external: !(Lf.artery_src || []).length, extra: { gen: { conditions: [id] }, hide: Lf.affected.slice() } }));
    const ax = c.checklist && c.checklist.axis;
    if (ax && ax.status === 'ABNORMAL' && /deviation|LAD|RAD|°/i.test(ax.finding || '') && !/^(vf|tdp|vpaced|vt_mono)$/.test(id)) note(L2.special, 'axis', () => mk(c, 'axis:' + id, 'axis', 2,
      { en: ['What is the QRS axis here, and what does it mean?'], he: ['מה ציר ה-QRS כאן ומה משמעותו?'] }, { en: ['Diagnosis: ', who.en, ' — ', S(ax.finding, 'checklist.axis.finding')], he: ['האבחנה: ', who.he, ' — ', S(ax.finding, 'checklist.axis.finding')] },
      { from: [ax], heReal: false, image: img('axis', { cond: id, seed: seedOf(id, 'axis') }), imageBack: img('axis', { cond: id, seed: seedOf(id, 'axis'), reveal: true }) }));
    thr.forEach((t, i) => {
      const m = METRIC.find(x => x[0].test(t.name || '')); if (!m || !t.value) return;
      note(L2.pool, 'meas' + i, () => mk(c, 'meas:' + id + ':' + i, 'measure', 2,
        { en: ['Measure on this tracing: ', S(t.name, `thresholds.${i}.name`), ' — what is the value?'], he: ['מדדי בתרשים: ', S(t.name, `thresholds.${i}.name`), ' — מה הערך?'] },
        { en: ['Value: ', S(t.name, `thresholds.${i}.name`), ': ', S(t.value, `thresholds.${i}.value`)], he: ['הערך: ', S(t.name, `thresholds.${i}.name`), ': ', S(t.value, `thresholds.${i}.value`)] },
        { from: [t], heReal: false, extra: { range: /\d\s*[–\-−]\s*\d|[<>≥≤]/.test(t.value) }, image: ecgImg('m' + i), imageBack: ecgImg('m' + i, { measure: m[1] }) }));
    });
    ['stT', 'pPr', 'qrs', 'rate', 'rhythm'].forEach(k => {
      const ck = c.checklist && c.checklist[k]; if (!ck || ck.status !== 'ABNORMAL' || !ck.finding) return;
      const leads = leadsIn(ck.leads).slice(0, 4); if (!leads.length) leads.push('II');
      note(L2.pool, 'zoom_' + k, () => mk(c, 'zoom:' + id + ':' + k, 'zoom', 2,
        { en: ['Zoom on lead(s) ', leads.join(', '), ': what do you see in the ', STEP[k][1], '?'], he: ['הגדלה של ', leads.join(', '), ': מה רואים ב', STEP[k][0], '?'] },
        { en: [STEP[k][1], ': ', S(ck.finding, `checklist.${k}.finding`)], he: [STEP[k][0], ': ', S(ck.finding, `checklist.${k}.finding`)] },
        { from: [ck], heReal: false, image: img('zoom', { cond: id, seed: seedOf(id, 'z' + k), leads }), imageBack: img('zoom', { cond: id, seed: seedOf(id, 'z' + k), leads, annotate: true }) }));
    });

    // ---------- LEVEL 3 : reason / discriminate ----------
    // the back of a compare / dilemma card describes the ASKED condition (its own first lecture bullet), never the foil
    const own = () => biP((c.defaultBullets || [])[0] || { en: c.names.en, he: c.names.he }, (c.defaultBullets || [])[0] ? 'defaultBullets.0' : 'names');
    const look = (c.lookAlikes || []).filter(l => l.tell && ctx.byId[l.id]);
    const cmpI = look.length > 1 ? 1 : 0, other = i => ctx.byId[look[i].id];
    look.forEach((l, i) => { if (i === cmpI && look.length > 1) return; const o = other(i), on = nameP(o, o.id), sw = i % 2 === 1;
      const tellP = S(l.tell, `lookAlikes.${(c.lookAlikes || []).indexOf(l)}.tell`), ownP = own();
      note(i === 0 ? L3.fixed : L3.pool, 'dil' + i, () => mk(c, 'dil:' + id + ':' + o.id, 'dilemma', 3,
        { en: sw ? [on.en, ' or ', who.en, '? What separates them?'] : [who.en, ' or ', on.en, '? What separates them?'], he: sw ? [on.he, ' או ', who.he, '? מה מבדיל ביניהם?'] : [who.he, ' או ', on.he, '? מה מבדיל ביניהם?'] },
        { en: [who.en, ': ', ownP.en, '\n', on.en, ': ', tellP], he: [who.he, ': ', ownP.he, '\n', on.he, ': ', tellP] }, { src: pairSrc(c, o), external: false, from: [], heReal: false, imageBack: img('compare', { a: { cond: id, seed: seedOf(id, 'd' + i) }, b: { cond: o.id, seed: seedOf(id, 'd' + i) }, reveal: true, maxW: 700 }) })); });
    if (look.length) {
      const l = look[cmpI], o = other(cmpI), on = nameP(o, o.id), aIsX = hash(id + o.id) % 2 === 0, A = aIsX ? { cond: id } : { cond: o.id }, B = aIsX ? { cond: o.id } : { cond: id };
      const sd = seedOf(id, 'cmp'), ownP = own();
      const spec = rev => img('compare', { a: Object.assign({ seed: sd }, A), b: Object.assign({ seed: sd }, B), reveal: !!rev, answer: aIsX ? 'A' : 'B' });
      note(L3.fixed, 'cmp', () => mk(c, 'cmp:' + id + ':' + o.id, 'compare', 3, { en: ['Which tracing is ', who.en, ' — A or B?'], he: ['איזה תרשים הוא ', who.he, ' — A או B?'] },
        { en: ['Answer: ', aIsX ? 'A' : 'B', '. ', ownP.en], he: ['תשובה: ', aIsX ? 'A' : 'B', '. ', ownP.he] }, { src: pairSrc(c, o), external: false, heReal: ownP.real, image: spec(false), imageBack: spec(true), extra: { answer: aIsX ? 'A' : 'B' } }));
    }
    const cc = c.causalChain;
    if (cc && cc.whatBreaks && cc.vectorEffect && cc.onPaper) {
      const wb = biP(cc.whatBreaks, 'causalChain.whatBreaks'), ve = biP(cc.vectorEffect, 'causalChain.vectorEffect'), op = biP(cc.onPaper, 'causalChain.onPaper');
      note(L3.fixed, 'why', () => mk(c, 'why:' + id, 'why', 3, { en: ['Why does ', who.en, ' look like this?'], he: ['למה ', who.he, ' נראה כך?'] },
        { en: ['What breaks: ', wb.en, '\nVector: ', ve.en, '\nOn paper: ', op.en], he: ['מה נשבר: ', wb.he, '\nהוקטור: ', ve.he, '\nעל הנייר: ', op.he] },
        { from: [cc.whatBreaks, cc.vectorEffect, cc.onPaper], heReal: wb.real && ve.real && op.real, imageBack: thumb('why') }));
    }
    const ex = (ctx.explain && ctx.explain[id]) || null;
    if (ex && ex.predict && ex.predict.q && (ex.predict.options || []).length > 1 && ex.predict.answer != null && ex.predict.options[ex.predict.answer]) {
      const pr = ex.predict, qx = 'x:' + id, psrc = ((cc || {}).vectorEffect || {}).src || [];
      const opts = pr.options.map((o, i) => [String.fromCharCode(65 + i) + ') ', S(o.en, `predict.options.${i}.en`, qx)]), optsHe = pr.options.map((o, i) => [String.fromCharCode(65 + i) + ') ', S(o.he || o.en, `predict.options.${i}.${o.he ? 'he' : 'en'}`, qx)]);
      note(L3.pool, 'pred', () => mk(c, 'pred:' + id, 'predict', 3,
        { en: [S(pr.q.en, 'predict.q.en', qx)].concat(...opts.map(o => ['\n'].concat(o))), he: [S(pr.q.he || pr.q.en, 'predict.q.' + (pr.q.he ? 'he' : 'en'), qx)].concat(...optsHe.map(o => ['\n'].concat(o))) },
        { en: ['Answer: ', S(pr.options[pr.answer].en, `predict.options.${pr.answer}.en`, qx)], he: ['תשובה: ', S(pr.options[pr.answer].he || pr.options[pr.answer].en, `predict.options.${pr.answer}.${pr.options[pr.answer].he ? 'he' : 'en'}`, qx)] },
        { src: psrc, external: !psrc.length, heReal: pr.options.every(o => o.he) && !!pr.q.he, imageBack: thumb('pred') }));
    }
    if (ex && ex.trap && ex.trap.en) { const tp = biP(ex.trap, 'trap', 'x:' + id);
      note(L3.pool, 'trap', () => mk(c, 'trap:' + id, 'trap', 3, { en: ['What is the trap in ', who.en, '?'], he: ['מה המלכודת ב', who.he, '?'] }, { en: [tp.en], he: [tp.he] },
        { src: ex.trap.src || [], external: !(ex.trap.src || []).length, heReal: tp.real })); }
    if (ex && ex.exam && ex.exam.en) { const xp = biP(ex.exam, 'exam', 'x:' + id);
      note(L3.pool, 'expl', () => mk(c, 'exm:' + id, 'explain', 3, { en: ['Explain ', who.en, ' briefly, as in the exam.'], he: ['הסבירי בקצרה, כמו במבחן: ', who.he] }, { en: [xp.en], he: [xp.he] },
        { src: ex.exam.src || [], external: !(ex.exam.src || []).length, heReal: xp.real })); }
    // true / false: a source line as written, or the same line with a look-alike's value swapped in
    const swaps = [];
    thr.forEach((t, i) => { if (!t.name || !t.value || !(t.src || []).length) return;
      look.forEach(l => { const o = ctx.byId[l.id], j = (o.thresholds || []).findIndex(u => u.name && u.name.toLowerCase() === t.name.toLowerCase() && u.value && u.value !== t.value && !u.value.includes(t.value) && !t.value.includes(u.value) && (u.src || []).length);
        if (j >= 0) swaps.push({ i, t, o, j, u: o.thresholds[j], li: (c.lookAlikes || []).indexOf(l), l }); }); });
    const tfFalse = swaps[0];
    if (tfFalse) {
      const { i, t, o, j, u, li, l } = tfFalse, on = nameP(o, o.id), pre = S(t.name, `thresholds.${i}.name`);
      note(L3.pool, 'tfF', () => mk(c, 'tf:' + id + ':' + i + ':x:' + o.id, 'tf', 3,
        { en: ['True or false? ', who.en, ' — ', pre, ': ', S(u.value, `thresholds.${j}.value`, o.id)], he: ['נכון או לא נכון? ', who.he, ' — ', pre, ': ', S(u.value, `thresholds.${j}.value`, o.id)] },
        { en: ['False. For ', who.en, ': ', pre, ': ', S(t.value, `thresholds.${i}.value`), '. The value in the statement belongs to ', on.en, '.\n', S(l.tell, `lookAlikes.${li}.tell`)],
          he: ['לא נכון. ב', who.he, ': ', pre, ': ', S(t.value, `thresholds.${i}.value`), '. הערך בשאלה שייך ל', on.he, '.\n', S(l.tell, `lookAlikes.${li}.tell`)] },
        { src: [].concat(t.src, u.src), external: false, heReal: false, extra: { truth: false } }));
    }
    const tt = thr.findIndex((t, i) => t.name && t.value && (t.src || []).length && (!tfFalse || i !== tfFalse.i));
    const tt2 = tt >= 0 ? tt : thr.findIndex(t => t.name && t.value && (t.src || []).length);
    if (tt2 >= 0) { const t = thr[tt2];
      note(L3.pool, 'tfT', () => mk(c, 'tf:' + id + ':' + tt2 + ':t', 'tf', 3,
        { en: ['True or false? ', who.en, ' — ', S(t.name, `thresholds.${tt2}.name`), ': ', S(t.value, `thresholds.${tt2}.value`)], he: ['נכון או לא נכון? ', who.he, ' — ', S(t.name, `thresholds.${tt2}.name`), ': ', S(t.value, `thresholds.${tt2}.value`)] },
        { en: ['True. ', S(t.name, `thresholds.${tt2}.name`), ': ', S(t.value, `thresholds.${tt2}.value`)], he: ['נכון. ', S(t.name, `thresholds.${tt2}.name`), ': ', S(t.value, `thresholds.${tt2}.value`)] },
        { from: [t], heReal: false, extra: { truth: true } })); }
    // order: reading a source sequence "A → B → C"
    const seqs = [];
    if (cc && cc.onPaper) { const sp = s => String(s || '').split(/\s*[→←]\s*/).map(x => x.trim().replace(/\.$/, '')).filter(Boolean); const e = sp(cc.onPaper.en), h = sp(cc.onPaper.he);
      if (e.length >= 3 && e.length === h.length) seqs.push({ path: 'causalChain.onPaper', en: e, he: h, full: cc.onPaper, rt: id }); }
    if (c.evolutionNote && c.evolutionNote.en) { const e = c.evolutionNote.en.replace(/^[^:]*:\s*/, '').split(/\s*→\s*/).map(x => x.trim().replace(/\.$/, '')).filter(Boolean); if (e.length >= 3) seqs.push({ path: 'evolutionNote', en: e, he: null, full: c.evolutionNote, rt: id }); }
    thr.forEach((t, i) => { const e = String(t.value || '').split(/\s+·\s+/).map(x => x.trim()); if (e.length >= 3 && (t.src || []).length) seqs.push({ path: `thresholds.${i}.value`, en: e, he: null, full: { en: t.value, src: t.src }, rt: id, val: true }); });
    seqs.slice(0, 1).forEach(sq => {
      const n = sq.en.length, perm = [...Array(n).keys()], r = (k => () => (k = (Math.imul(k, 1103515245) + 12345) >>> 0, k / 4294967296))(hash(id + 'ord'));
      for (let tries = 0; tries < 8; tries++) { for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; } if (perm.some((p, i) => p !== i)) break; }
      const frag = (lang, i) => S(lang === 'he' && sq.he ? sq.he[i] : sq.en[i], sq.path + (sq.val ? '' : '.' + (lang === 'he' && sq.he ? 'he' : 'en')), id), L = i => String.fromCharCode(65 + i) + ') ';
      const frontP = lang => [lang === 'he' ? 'סדרי את השלבים: ' : 'Put in order: '].concat(...perm.map((p, i) => ['\n', L(i), frag(lang, p)]));
      const fullP = lang => (lang === 'he' && sq.he ? S(sq.full.he, sq.path + '.he', id) : S(sq.full.en, sq.path + (sq.val ? '' : '.en'), id));
      note(L3.pool, 'order', () => mk(c, 'ord:' + id, 'order', 3, { en: [who.en, '. '].concat(frontP('en')), he: [who.he, '. '].concat(frontP('he')) },
        { en: ['The order: ', fullP('en')], he: ['הסדר הנכון: ', fullP('he')] }, { src: sq.full.src || [], external: !(sq.full.src || []).length, heReal: !!sq.he }));
    });
    // intervention effects
    const iv = c.interventions || {}, ivk = Object.keys(iv).find(k => IV[k] && typeof iv[k] === 'string' && iv[k]);
    if (ivk) note(L3.pool, 'interv', () => mk(c, 'iv:' + id + ':' + ivk, 'interv', 3, { en: ['What happens in ', who.en, ' with ', IV[ivk][1], '?'], he: ['מה קורה ב', who.he, ' עם ', IV[ivk][0], '?'] },
      { en: ['Effect: ', S(iv[ivk], 'interventions.' + ivk)], he: ['ההשפעה: ', S(iv[ivk], 'interventions.' + ivk)] }, { src: iv.src || [], external: !(iv.src || []).length, heReal: false }));
    // pictures
    if (cc && cc.whatBreaks && c.preset && c.preset.ladder && (cat === 'brady' || cat === 'tachy' || cat === 'conduction')) {
      const wb = biP(cc.whatBreaks, 'causalChain.whatBreaks'), sd = seedOf(id, 'lad');
      note(L3.special, 'ladder', () => mk(c, 'lad:' + id, 'ladder', 3, { en: ['Which rhythm is this? (rhythm strip with the Lewis ladder)'], he: ['איזה קצב זה? (רצועת קצב עם דיאגרמת Lewis)'] },
        { en: ['Rhythm: ', who.en, ' — ', wb.en], he: ['הקצב: ', who.he, ' — ', wb.he] }, { from: [cc.whatBreaks], heReal: wb.real, image: img('ladder', { cond: id, seed: sd }), imageBack: img('ladder', { cond: id, seed: sd, reveal: true }) }));
    }
    if (AP_K[id] != null && cc && cc.onPaper) {
      const op = biP(cc.onPaper, 'causalChain.onPaper');
      note(L3.special, 'ap', () => mk(c, 'ap:' + id, 'ap', 3, { en: ['Which potassium disorder does this action potential show, and what happens to the T wave?'], he: ['איזו הפרעת אשלגן מתארת עקומת פוטנציאל הפעולה, ומה קורה לגל T?'] },
        { en: ['Disorder: ', who.en, ' — ', op.en], he: ['ההפרעה: ', who.he, ' — ', op.he] }, { from: [cc.onPaper], heReal: op.real, image: img('ap', { cond: id, k: AP_K[id] }), imageBack: img('ap', { cond: id, k: AP_K[id], reveal: true, seed: seedOf(id, 'ap') }) }));
    }
    return [L1, L2, L3];
  }

  // round-robin over the pool's kinds, starting at a per-condition rotation: each condition gets a different mix of types
  const kindOf = key => key.replace(/[0-9_].*$/, '').replace(/^xc$/, 'cl').replace(/^tf[FT]$/, 'tf');
  function spread(pool, h) {
    const kinds = [], by = {}; pool.forEach(p => { const k = kindOf(p.key); if (!by[k]) { by[k] = []; kinds.push(k); } by[k].push(p); });
    const r = kinds.length ? h % kinds.length : 0, rot = kinds.slice(r).concat(kinds.slice(0, r)), out = [];
    for (let round = 0; out.length < pool.length; round++) rot.forEach(k => { if (by[k][round]) out.push(by[k][round]); });
    return out;
  }
  // pick per level: fixed first, then specials, then a pool rotated by a per-condition hash (so every condition gets another mix of types)
  function select(c, lv) {
    const q = YIELD_CAP[yieldOf(c)] || YIELD_CAP.Low, out = [], left = [];
    lv.forEach((L, k) => {
      const order = L.fixed.concat(L.special, spread(L.pool, hash(c.id + 'L' + (k + 1)))), take = order.slice(0, q[k]);
      out.push(take); left.push(order.slice(q[k]));
    });
    // underfilled levels borrow from the leftovers of the others (L2, L3, L1), so each condition still reaches its cap
    for (let k = 0; k < 3; k++) { let need = q[k] - out[k].length; for (const j of [1, 2, 0]) { while (need > 0 && left[j].length && j !== k) { out[k].push(left[j].shift()); need--; } } }
    return out;
  }

  function buildCards(data, opts) {
    data = data || {}; opts = opts || {}; const out = [], seen = new Set();
    const conds = data.conditions || [], byId = {}; conds.forEach(c => (byId[c.id] = c));
    const ctx = { byId, explain: data.explain || {} }, ranked = [];
    const catOrder = []; conds.forEach(c => { const k = c.category || c.cat; if (!catOrder.includes(k)) catOrder.push(k); });
    conds.forEach((c, ci) => {
      const lv = candidates(c, ctx), sel = select(c, lv);
      sel.forEach((list, k) => list.forEach((cand, rank) => { const card = cand.make(); if (!card || seen.has(card.id)) return; if (!card.image) delete card.image; if (!card.imageBack) delete card.imageBack;
        // a borrowed card keeps its own level; sort position follows it
        seen.add(card.id); ranked.push({ card, key: [card.level, card.hy ? 0 : 1, rank, catOrder.indexOf(card.cat), ci] }); }));
      if (opts.terms !== false) (c.flashcards || []).forEach((f, i) => {
        if (!f.he || !f.en) return; const base = { cond: c.id, cat: c.category || c.cat || 'other', hy: yieldOf(c) === 'High', yield: yieldOf(c), level: 1, deck: 'terms', type: 'term', src: f.src || [], external: !(f.src || []).length, refs: [], heReal: true };
        [['he2en', f.he, f.en], ['en2he', f.en, f.he]].forEach(([dir, a, b]) => { const id = 'term:' + c.id + ':' + i + ':' + dir; if (seen.has(id)) return; seen.add(id);
          ranked.push({ card: Object.assign({ id, dir, front: { en: a, he: a }, back: { en: b, he: b } }, base), key: [9, 0, i, 0, ci] }); });
      });
    });
    ranked.sort((a, b) => { for (let i = 0; i < 5; i++) if (a.key[i] !== b.key[i]) return a.key[i] - b.key[i]; return 0; });
    ranked.forEach(r => out.push(r.card));
    // the 100 multi-step quiz cases stay their own type (level 3, after the generated cards of their yield)
    for (const q of data.questions || []) {
      if (!q || !q.id) continue; const c0 = byId[(q.conditions || [])[0]], st = q.stem || {}, id = 'q:' + q.id; if (seen.has(id)) continue; seen.add(id);
      out.push({ id, type: 'quiz', level: 3, deck: 'main', qid: q.id, cond: (q.conditions || [])[0] || null, cat: q.category || (c0 && c0.category) || 'other', hy: !!(c0 && yieldOf(c0) === 'High'), yield: c0 ? yieldOf(c0) : 'Low',
        front: { en: st.en || st.he || q.id, he: st.he || st.en || q.id }, back: { en: '', he: '' }, src: q.lecture || [], external: false, refs: [], heReal: true });
    }
    // terms last, quiz cases after the generated cards of the same difficulty: stable order = new-card order
    const rank = c => (c.deck === 'terms' ? 3 : c.type === 'quiz' ? 2 : 1);
    return out.map((c, i) => ({ c, i })).sort((a, b) => rank(a.c) - rank(b.c) || a.i - b.i).map(x => x.c);
  }
  buildCards.templates = () => [...TEMPLATES];
  buildCards.YIELD_CAP = YIELD_CAP;
  const api = { buildCards, clozeOf, seedOf, hash, WALL, templates: () => [...TEMPLATES], YIELD_CAP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ECGCards = api;
})(typeof window !== 'undefined' ? window : globalThis);
