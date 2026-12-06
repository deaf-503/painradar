import fs from 'node:fs';

const p = 'lib/db.js';
let s = fs.readFileSync(p, 'utf8');

const extra = {
  kitchen: ["'lid'", "'spatula'", "'faucet'", "'sink'", "'counter'", "'锅盖'", "'铲勺'", "'水龙头'", "'油污'"],
  laundry: ["'iron'", "'steamer'", "'wrinkle'", "'suitcase'", "'shirt'", "'熨'", "'衬衫'", "'褶皱'", "'挂烫'"],
  floor: ["'floor'", "'sticky floor'", "'mop'", "'grout'", "'tile'", "'拖地'", "'地板'", "'瓷砖缝'", "'油渍'"],
  ice: ["'ice'", "'fridge ice'", "'制冰'", "'冰块'", "'冰饮'", "'冰淇淋'"],
  smallspace: ["'storage'", "'closet'", "'收纳'", "'挂钩'", "'折叠'", "'省空间'"],
  bathroom: ["'toilet'", "'brush'", "'mold'", "'shower'", "'马桶'", "'刷头'", "'卫生间'"],
  camping: ["'grill'", "'tent'", "'campfire'", "'户外'", "'露营'", "'烧烤'", "'便携'"],
  car: ["'road trip'", "'snack'", "'trunk'", "'kids in car'", "'车载'", "'自驾'", "'车内'", "'后备箱'"],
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
