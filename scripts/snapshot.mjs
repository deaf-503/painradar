import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { analyze, getScenes } from '../lib/engine.js';
import { pains, products } from '../lib/db.js';
import { catalog } from '../lib/catalog.js';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'public', 'data');
const scenes = getScenes();

const results = {};
for (const s of scenes) {
  const r = analyze(s.id);
  if (!r.ok) throw new Error(`场景 ${s.id} 分析失败`);
  results[s.id] = r;
}

const payload = {
  generatedAt: new Date().toISOString(),
  stats: { scenes: scenes.length, pains: pains.length, products: products.length, catalog: catalog.length },
  scenes,
  catalog,          // 离线版要自己跑「开放检索」，所以品类候选池也一起打包
  results,
};

await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, 'snapshot.json'), JSON.stringify(payload, null, 2), 'utf8');

const rows = Object.values(results).map(r => `${r.scene.id.padEnd(11)} 痛点 ${r.summary.painCount} · 品 ${r.summary.productCount} · 均分 ${r.summary.avgScore} · 最高 ${r.summary.topScore}`);
console.log(`snapshot → public/data/snapshot.json（${scenes.length} 个场景）`);
console.log(rows.join('\n'));
