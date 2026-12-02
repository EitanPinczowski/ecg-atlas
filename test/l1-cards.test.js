'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const SRS = require('../src/srs.js');

const DD = path.join(__dirname, '..', 'data');
const conditions = fs.readdirSync(path.join(DD, 'conditions')).filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(fs.readFileSync(path.join(DD, 'conditions', f), 'utf8')));
const questions = JSON.parse(fs.readFileSync(path.join(DD, 'questions.json'), 'utf8')).questions;
const data = { conditions, questions };

test('cards: every type present, ids unique and stable', () => {
  const a = SRS.cards(data), b = SRS.cards(data);
  assert.deepStrictEqual(a.map(c => c.id), b.map(c => c.id));
  assert.strictEqual(new Set(a.map(c => c.id)).size, a.length);
  for (const t of ['term', 'cloze', 'ecg', 'occl', 'terr', 'quiz']) assert.ok(a.some(c => c.type === t), 'missing ' + t);
  assert.strictEqual(a.filter(c => c.type === 'quiz').length, questions.length);
  assert.strictEqual(a.filter(c => /^ecg:[^:]+$/.test(c.id)).length, conditions.length); // one legacy ecg card per condition (+ seeded variants ecg:<id>:2/3)
});

test('cards: bilingual fronts/backs, citation or external flag', () => {
  for (const c of SRS.cards(data)) {
    assert.ok(c.front.en && c.front.he, c.id + ' front');
    if (c.type !== 'quiz') assert.ok(c.back.en && c.back.he, c.id + ' back');
    if (c.type === 'cloze') assert.ok(c.src.length || c.external, c.id + ' cite');
    assert.ok(c.cat, c.id + ' cat');
  }
});

test('term cards come in both directions', () => {
  const t = SRS.cards(data).filter(c => c.type === 'term');
  const he = t.filter(c => c.dir === 'he2en').length, en = t.filter(c => c.dir === 'en2he').length;
  assert.ok(he > 0 && he === en);
});

test('cloze hides the threshold number', () => {
  assert.deepStrictEqual(SRS.clozeOf('S V1 + R V5/V6 > 35 mm'), { text: 'S V1 + R V5/V6 > {{35}} mm', answer: '35' });
  assert.deepStrictEqual(SRS.clozeOf('120–200 ms'), { text: '{{120}}–200 ms', answer: '120' });
  assert.strictEqual(SRS.clozeOf('narrow'), null);
  const c = SRS.cards(data).find(x => x.id.startsWith('cloze:lvh:'));
  assert.ok(c && c.front.en.includes('[…]') && !c.front.en.includes('{{') && c.back.en.includes('35'));
});

test('ecg cards carry no seed (fresh tracing each time); occlusion hides affected leads', () => {
  const all = SRS.cards(data);
  const e = all.find(c => c.id === 'ecg:mobitz1');
  assert.ok(e && e.gen && !('seed' in e.gen) && e.hy);
  const o = all.find(c => c.id === 'occl:stemi_antsep');
  assert.deepStrictEqual(o.hide, ['V1', 'V2', 'V3', 'V4']);
});

test('territory reverse cards only for ischemia with a real artery', () => {
  const t = SRS.cards(data).filter(c => c.type === 'terr');
  assert.ok(t.some(c => c.id === 'terr:stemi_inf_rv:leads2artery' && /RCA/.test(c.back.en)));
  assert.ok(t.every(c => conditions.find(x => x.id === c.cond).category === 'ischemia'));
  assert.ok(!t.some(c => c.cond === 'lvh' || c.cond === 'mobitz1'));
});

test('decks: category, high-yield, mistakes, due before exam', () => {
  const list = SRS.cards(data), now = new Date('2026-12-01T10:00:00').getTime();
  const st = {};
  st[list[0].id] = Object.assign(SRS.newCard(), { state: 'review', lapses: 2, due: now + SRS.DAY });
  st[list[1].id] = Object.assign(SRS.newCard(), { state: 'review', lapses: 0, due: SRS.EXAM_AT + 5 * SRS.DAY });
  // "My mistakes" follows the quiz's open mistakes (their conditions), not a card's own lapses; never a quiz-case card
  assert.deepStrictEqual(SRS.deckIds(list, 'mistakes', st, now), []);
  const mk = SRS.deckIds(list, 'mistakes', st, now, { mistakeConds: [list[0].cond] });
  assert.ok(mk.length > 0 && mk.length <= 3 && mk.every(id => { const c = list.find(x => x.id === id); return c.cond === list[0].cond && c.type !== 'quiz' && c.deck !== 'terms'; }));
  assert.deepStrictEqual(SRS.deckIds(list, 'exam', st, now), [list[0].id]);
  assert.ok(SRS.deckIds(list, 'hy', st, now).length > 0);
  const ish = SRS.deckIds(list, 'ischemia', st, now);
  assert.ok(ish.length && ish.every(id => list.find(c => c.id === id).cat === 'ischemia'));
  assert.strictEqual(SRS.deckIds(list, 'all', st, now).length, list.filter(c => c.deck !== 'terms' && !SRS.hiddenByDefault(c)).length); // the Terms deck and the hidden-by-default types (quiz, ap, axis, range measure) are off by default
  assert.strictEqual(SRS.deckIds(list, 'all', st, now, { terms: true }).length, list.filter(c => !SRS.hiddenByDefault(c)).length);
  assert.ok(SRS.deckIds(list, 'terms', st, now).every(id => list.find(c => c.id === id).type === 'term'));
});
