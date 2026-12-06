import fs from 'node:fs';

const p = 'lib/db.js';
let src = fs.readFileSync(p, 'utf8');

const facts = {
  p01: 'TikTok 卖 $10.99 的汤勺托架 28 天 1.83 万单；1688 同款拿货 2–3 元。',
  p02: '1440° 万向龙头延长器 $9.9，7 天卖出 6949 件。',
  p03: '防油溅面罩在美区卖 $12.99；「国货 12 件」清单里被反复提到。',
  p04: '中式菜刀 28 天 50 万美元、2.21 万单 / GMV 33.24 万美元。',
  p05: '手持挂烫机做到美区家电销量第 1：累计 40.9 万件 / GMV 1267 万美元，$29.99（原价 $84.99）。',
  p06: '同一款挂烫机在「出差旅行」场景被重复买单，客单 $29.99。',
  p07: '7 合 1 蒸汽拖把 28 天 6400+ 单、月销 57 万美元，售价不到 $100。',
  p08: '120℃ 蒸汽清洁不用化学剂；美国家庭 #SpringCleaning 话题播放 43 亿+。',
  p09: '便携制冰机单月 2.17 万台、单品 1980 万美元；美国人年均吃冰 400 磅。',
  p10: '93% 美国家庭有制冰设备，70% 露营用户把制冰当标配。',
  p11: '电热冰淇淋勺上线即成 TikTok 科技类新品，专治「冻硬的桶装冰淇淋」。',
  p12: '六爪旋转挂钩卖 $8.99，一个钩挂六件。',
  p13: '伸缩折叠凳在「国货 12 件」清单里被点名，带娃出门高频。',
  p14: '一次性马桶刷 $14.99，刷头即用即弃、不藏污。',
  p15: '国产烧烤盘 28 天成交近 500 万，拿下 TikTok 类目第一。',
  p16: '义乌「伴飞小鸟」15 天卖 200 万只，10 倍利润空间。',
  p17: '万向龙头延长器 $9.9，10 天赚 90 万（报道口径）。',
};

let count = 0;
for (const [id, fact] of Object.entries(facts)) {
  const at = src.indexOf(`id: '${id}',`);
  if (at < 0) { console.log('MISS', id); continue; }
  const enIdx = src.indexOf('\n    en: ', at);
  if (enIdx < 0) { console.log('NOEN', id); continue; }
  if (src.slice(at, enIdx).includes('\n    fact:')) { console.log('SKIP', id); continue; }
  const lineEnd = src.indexOf('\n', enIdx + 1);
  src = src.slice(0, lineEnd + 1) + `    fact: ${JSON.stringify(fact)},\n` + src.slice(lineEnd + 1);
  count++;
}

fs.writeFileSync(p, src, 'utf8');
console.log('inserted', count);
