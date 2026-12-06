import fs from 'node:fs';

const p = 'lib/db.js';
let s = fs.readFileSync(p, 'utf8');

const extra = {
  ice: ["'冰箱'", "'制冷'", "'夏天'"],
  laundry: ["'衣服'", "'皱'", "'出差'"],
};

let n = 0;
for (const [id, words] of Object.entries(extra)) {
  const re = new RegExp(`(\\{ id: '${id}',[^}]*kw: \\[[^\\]]*?)(\\s*\\])`);
  if (!re.test(s)) { console.log('MISS', id); continue; }
  s = s.replace(re, (m, a, b) => `${a}, ${words.join(', ')}${b}`);
  n++;
}
fs.writeFileSync(p, s);
console.log('patched', n, 'scenes');
