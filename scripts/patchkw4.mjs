// 一次性补关键词：衣柜/裤子/掉东西这类口语也要能落到场景
import { readFileSync, writeFileSync } from 'node:fs';

const path = new URL('../lib/db.js', import.meta.url);
let src = readFileSync(path, 'utf8');

const add = {
  laundry: ['裤子', '抽一条', '衣柜', '叠放', '衣服堆', '衬衫', '衣服'],
  pet: ['狗碗', '猫碗', '喂狗', '遛狗', '铲屎', '掉毛', '宠物毛'],
  desk: ['线材', '桌下', '桌面乱', '显示器', '增高架'],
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
