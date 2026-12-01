// the data buildNotes needs (conditions, questions with Hebrew applied, explain files), loaded from the source files
const fs = require('fs'), path = require('path');
const { apply } = require('../../data/src/questions-he.js');
const root = path.join(__dirname, '..', '..', 'data'), json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const explain = {};
for (const f of fs.readdirSync(path.join(root, 'explain'))) if (f.endsWith('.json')) explain[f.slice(0, -5)] = json(path.join(root, 'explain', f));
const data = {
  conditions: fs.readdirSync(path.join(root, 'conditions')).filter(f => f.endsWith('.json')).map(f => json(path.join(root, 'conditions', f))),
  questions: require('../../data/questions.json').questions.map(q => apply(structuredClone(q))), explain
};
module.exports = { data };
