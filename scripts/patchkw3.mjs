// 一次性补关键词：让「孩子坐不住」「车钥匙掉座椅缝」这类口语也能落到场景
import { readFileSync, writeFileSync } from 'node:fs';

const path = new URL('../lib/db.js', import.meta.url);
let src = readFileSync(path, 'utf8');

const add = {
  baby: ['孩子', '娃', '宝宝', '坐不住', '哭闹', '尿布', '推车', '走散', '围兜', '带娃'],
  car: ['座椅', '缝隙', '钥匙', '后排', '后备箱', '掉进', '车内收纳'],
  summer: ['蚊子', '蚊子咬', '热得睡不着', '空调', '凉席', '蚊帐'],
  pantry: ['饺子', '淘米', '米虫', '米袋', '案板', '备餐'],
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
