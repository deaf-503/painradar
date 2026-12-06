import { analyze, getScenes } from '../lib/engine.js';

let fail = 0;
const ok = (cond, msg) => { if (!cond) { fail++; console.log('  x ' + msg); } };

console.log('PainRadar 自检\n');

// 1. 每个场景都要能跑通
for (const s of getScenes()) {
  const r = analyze(s.id);
  ok(r.ok === true, `${s.id} 返回 ok`);
  if (!r.ok) continue;
  ok(r.pains.length >= 1, `${s.id} 至少一条痛点`);
  const items = r.pains.flatMap(p => p.supply);
  ok(items.length >= 1, `${s.id} 至少一个供给`);
  for (const it of items) {
    ok(it.total >= 0 && it.total <= 100, `${it.id} 总分在 0-100（${it.total}）`);
    const raw = it.painScore + it.scores.supply + it.scores.feasibility + it.scores.blue - it.scores.risk;
    const cap = it.pen >= 5 ? 74 : it.pen === 4 ? 79 : 100;
    ok(it.total === Math.min(Math.max(raw, 0), cap), `${it.id} 分项加和一致（含渗透度封顶）`);
    ok(!(it.pen >= 4 && it.verdict.level === 'go'), `${it.id} 已铺满/已起来的品不给「可直接试单」`);
    ok(!!it.verdict?.level, `${it.id} 有结论标签`);
    ok(Array.isArray(it.fixes), `${it.id} 有改造清单字段`);
    ok(it.margin.pct > -100 && it.margin.pct < 100, `${it.id} 毛利率合理（${it.margin.pct}%）`);
    ok(it.pen >= 1 && it.pen <= 5, `${it.id} 渗透度在 1-5（${it.pen}）`);
    ok(/^https:\/\/s\.1688\.com\//.test(it.buy.a1688), `${it.id} 有 1688 搜索入口`);
  }
  console.log(`  ${s.zh} 痛点 ${r.pains.length} · 品 ${items.length} · 均分 ${r.summary.avgScore} · 空白 ${r.summary.blueCount}`);
}

// 2. 输入方式：中文 / 英文 / 关键词 / 无意义输入
ok(analyze('厨房台面').ok, '中文场景名可命中');
ok(analyze('Kitchen counter').ok, '英文场景名可命中');
ok(analyze('garment steamer').ok, '关键词可命中');
ok(analyze('冰箱制冰太慢').ok, '一句中文吐槽可命中');
ok(analyze('my faucet splashes everywhere').ok, '一句英文吐槽可命中');
const bad = analyze('量子永动机');
// 不给死路：无关输入退到最近场景，但必须标成 weak，不能冒充「听懂了」
ok(bad.ok === true && bad.match.weak === true, '无关输入退到最近场景且标记 weak');

// 3. 结论分布要有区分度
const all = (() => {
  const seen = new Set();
  return getScenes()
    .flatMap(s => analyze(s.id).pains.flatMap(p => p.supply))
    .filter(x => (seen.has(x.id) ? false : (seen.add(x.id), true)));
})();
const dist = all.reduce((m, x) => (m[x.verdict.level] = (m[x.verdict.level] || 0) + 1, m), {});
console.log('\n结论分布：', JSON.stringify(dist));
ok(Object.keys(dist).length >= 2, '结论不是清一色（有区分度）');

// 4. 「海外空白」的品应该比「已铺满」的品得分高（同痛点下）
const blue = all.filter(x => x.pen <= 2);
const full = all.filter(x => x.pen >= 4);
if (blue.length && full.length) {
  const avgBlue = blue.reduce((s, x) => s + x.total, 0) / blue.length;
  const avgFull = full.reduce((s, x) => s + x.total, 0) / full.length;
  console.log(`空白品均分 ${avgBlue.toFixed(1)} vs 已铺满 ${avgFull.toFixed(1)}`);
  ok(avgBlue > avgFull, '空白品平均分高于已铺满的品');
}

// 5. 知识库规模：场景与空白品要有厚度
const sceneCount = getScenes().length;
const blueCount = blue.length;
console.log(`场景 ${sceneCount} 个 · 候选品 ${all.length} 个（其中海外空白 ${blueCount} 个）`);
ok(sceneCount >= 12, '场景数 ≥ 12');
ok(blueCount >= 8, '海外空白候选品 ≥ 8');

console.log(fail === 0 ? '\n全部通过' : `\n${fail} 项未通过`);
process.exit(fail === 0 ? 0 : 1);
