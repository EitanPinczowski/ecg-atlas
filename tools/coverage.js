// Prints the condition x PDF/page coverage table from data/conditions.index.json
const fs = require('fs');
const d = JSON.parse(fs.readFileSync(process.argv[2] || 'data/conditions.index.json', 'utf8'));
const cats = { ref: 'Reference', brady: 'Brady', tachy: 'Tachy', cond: 'Conduction', isch: 'Ischemia & mimics', lytes: 'Electrolytes', chamb: 'Chambers' };
const cols = ['BR', 'TA', 'AB', 'HS'];
let out = '| Cat | Condition | Yield | ' + cols.join(' | ') + ' | Gaps → [external] |\n|---|---|---|' + cols.map(() => '---').join('|') + '|---|\n';
const counts = {};
for (const c of d.conditions) {
  counts[c.cat] = (counts[c.cat] || 0) + 1;
  const cells = cols.map(k => (c.src[k] || []).join(', ') || '—');
  out += `| ${cats[c.cat]} | ${c.en} | ${c.yield} | ${cells.join(' | ')} | ${c.gaps.join('; ') || '—'} |\n`;
}
out += `\n${d.conditions.length} entries (` + Object.entries(counts).map(([k, v]) => `${cats[k]} ${v}`).join(', ') + ').\n';
const only = d.conditions.filter(c => Object.keys(c.src).length === 1).map(c => `${c.en} (${Object.keys(c.src)[0]} only)`);
out += `Single-source conditions: ${only.join('; ')}.\n`;
process.stdout.write(out);
