// 补最后一轮关键词：毛巾、晾衣、刷牙杯、信号这类常见口语
import { readFileSync, writeFileSync } from 'node:fs';

const path = new URL('../lib/db.js', import.meta.url);
let src = readFileSync(path, 'utf8');

const add = {
  bathroom: ['毛巾', '毛巾潮', '刷牙杯', '漱口杯', '发霉', '浴帘', '浴室'] ,
  laundry: ['晾衣', '阳台', '衣架', '晒衣服', '没地方晾', '晒'],
  desk: ['wifi', '信号', '路由器', '上网', '网线'],
  floor: ['头发', '狗毛', '扫地', '灰尘'],
};

let touched = 0;
for (const [id, words] of Object.entries(add)) {
  const re = new RegExp(`(id:\\s*'${id}'[\\s\\S]*?kw:\\s*\\[)([\\s\\S]*?)(\\])`);
  const m = src.match(re);
  if (!m) { console.log('未找到场景', id); continue; }
  const existing = m[2];
  const fresh = words.filter(w => !existing.includes(`'${w}'`));
  if (!fresh.length) continue;
  const insert = fresh.map(w => `'${w}'`).join(', ');
  const next = `${m[1]}${existing.replace(/\s*$/, '')}${existing.trim().endsWith(',') ? ' ' : ', '}${insert}${m[3]}`;
  src = src.replace(m[0], next);
  touched += fresh.length;
  console.log(`+ ${id}: ${fresh.join(' ')}`);
}

writeFileSync(path, src, 'utf8');
console.log(`共补 ${touched} 个词`);
