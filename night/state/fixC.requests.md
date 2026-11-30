# fix/c requests (hooks in files fix/c does not own)

## 1. [srs] Add the L2 cloze items (data/explain/*.json `cloze`) to the deck builder — `src/srs.js`
`SRS.cards()` only makes cloze cards from `thresholds`; the hand-written `cloze` items in `window.ECG_EXPLAIN` are unused.
In `src/srs.js`, inside `cards(data)`, right after the `(c.thresholds || []).forEach(...)` block, add:
```js
      ((data.explain && data.explain[c.id] && data.explain[c.id].cloze) || []).forEach((z, i) => {
        const m = /\{\{c\d+::([^}]*)\}\}/.exec(z.en || ''); if (!m) return;
        const bl = s => String(s || '').replace(/\{\{c\d+::[^}]*\}\}/g, '[…]'), fl = s => String(s || '').replace(/\{\{c\d+::([^}]*)\}\}/g, '$1');
        add(Object.assign({ id: 'xcloze:' + c.id + ':' + i, type: 'cloze', text: fl(z.en), answer: m[1],
          front: { en: bl(z.en), he: bl(z.he || z.en) }, back: { en: fl(z.en), he: fl(z.he || z.en) }, src: z.src || [], external: !(z.src || []).length }, base));
      });
```
and in `src/ui/review.js` line 25 change `window.SRS.cards({ conditions: D.conditions, questions: D.questions })` to `window.SRS.cards({ conditions: D.conditions, questions: D.questions, explain: window.ECG_EXPLAIN || {} })`.
