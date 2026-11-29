// E10: builds review/high-yield-check.html, the human content sign-off sheet.
//   node review/gen-high-yield-check.js
// One row per High-yield condition (claims, thresholds, sources, ✓/✗) + a fixed 20% sample of the rest.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const dir = path.join(ROOT, 'data', 'conditions');
const index = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'conditions.index.json'), 'utf8')).conditions;
const conds = index.map(c => Object.assign(JSON.parse(fs.readFileSync(path.join(dir, c.id + '.json'), 'utf8')), { yieldLevel: c.yield }));
const high = conds.filter(c => c.yieldLevel === 'High');
const rest = conds.filter(c => c.yieldLevel !== 'High').filter((c, i) => i % 5 === 0); // every 5th = 20%

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const src = x => (x.src && x.src.length ? `<span class="src">${esc(x.src.join(', '))}</span>` : '<span class="src ext">external / no page</span>');
const box = key => `<span class="vote" data-k="${esc(key)}"><button type="button" data-v="ok" aria-label="correct">✓</button><button type="button" data-v="no" aria-label="wrong">✗</button></span>`;
const items = (id, kind, list, text) => (list || []).map((x, i) => `<li>${box(`${id}.${kind}${i + 1}`)}<div>${text(x)} ${src(x)}</div></li>`).join('');

const row = c => `<tr id="${esc(c.id)}"><th scope="row">${esc(c.names.en)}<br><span dir="rtl" lang="he">${esc(c.names.he)}</span><br><small>${esc(c.id)} · ${esc(c.yieldLevel)}</small></th>
<td><ul>${items(c.id, 'claim', c.defaultBullets, x => `${esc(x.en)}<br><span dir="rtl" lang="he">${esc(x.he)}</span>`)}</ul></td>
<td><ul>${items(c.id, 'thr', c.thresholds, x => `<b>${esc(x.name)}:</b> ${esc(x.value)}`)}</ul></td></tr>`;
const table = list => `<table><thead><tr><th>Condition</th><th>Claims</th><th>Thresholds</th></tr></thead><tbody>${list.map(row).join('\n')}</tbody></table>`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>High-yield content check</title>
<style>
body{font:15px/1.45 system-ui,sans-serif;margin:16px;color:#111;background:#fff}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:8px;vertical-align:top;text-align:left}
ul{list-style:none;margin:0;padding:0}li{display:flex;gap:8px;margin:0 0 10px}
.vote{white-space:nowrap}.vote button{min-width:44px;min-height:44px;border:1px solid #777;background:#fff;border-radius:6px;font-size:18px}
.vote button[aria-pressed=true][data-v=ok]{background:#1b7f3b;color:#fff}.vote button[aria-pressed=true][data-v=no]{background:#b3261e;color:#fff}
.src{color:#555;font-size:13px}.ext{color:#8a5a00}
.bar{position:sticky;top:0;background:#fff;padding:8px 0;border-bottom:1px solid #bbb}
@media (max-width:700px){thead{display:none}tr,th,td{display:block}}
</style></head><body>
<h1>High-yield content check / בדיקת תוכן</h1>
<p>Compare every line with the cited lecture page, then tap ✓ (correct) or ✗ (wrong). Ticks are saved in this browser. When done, copy the ✗ list.<br>
<span dir="rtl" lang="he">השוו כל שורה לעמוד המצוין בהרצאה וסמנו ✓ או ✗. בסוף העתיקו את רשימת ה-✗.</span></p>
<div class="bar"><span id="count"></span> <button type="button" id="copy">Copy ✗ list / העתקת רשימת ✗</button></div>
<textarea id="out" rows="6" style="width:100%" hidden></textarea>
<h2>High-yield (${high.length})</h2>
${table(high)}
<h2>20% sample of Med / Low yield (${rest.length})</h2>
${table(rest)}
<script>
const KEY='ecg.review';let v={};try{v=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
const all=[...document.querySelectorAll('.vote')];
function paint(){let ok=0,no=0;for(const s of all){const x=v[s.dataset.k];if(x==='ok')ok++;if(x==='no')no++;for(const b of s.children)b.setAttribute('aria-pressed',String(b.dataset.v===x))}
document.getElementById('count').textContent=ok+' ✓ · '+no+' ✗ · '+(all.length-ok-no)+' left'}
document.addEventListener('click',e=>{const b=e.target.closest('.vote button');if(!b)return;const k=b.parentNode.dataset.k;v[k]=v[k]===b.dataset.v?undefined:b.dataset.v;try{localStorage.setItem(KEY,JSON.stringify(v))}catch(err){}paint()});
document.getElementById('copy').addEventListener('click',()=>{const out=document.getElementById('out');out.hidden=false;
out.value=all.filter(s=>v[s.dataset.k]==='no').map(s=>s.dataset.k+': '+s.nextElementSibling.textContent.trim()).join('\\n')||'no ✗ marked';
out.select();if(navigator.clipboard)navigator.clipboard.writeText(out.value).catch(()=>{})});
paint();
</script></body></html>
`;
fs.writeFileSync(path.join(__dirname, 'high-yield-check.html'), html);
console.log(`review/high-yield-check.html: ${high.length} High-yield + ${rest.length} sampled conditions, ${(html.match(/class="vote"/g) || []).length} lines to check`);
