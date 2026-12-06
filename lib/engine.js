import { scenes, pains, products } from './db.js';
import { catalog } from './catalog.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const round = (v, d = 0) => Number(v.toFixed(d));

const CERT_LABEL = {
  none: '无需认证',
  ETL: '需 ETL（美规电器）',
  FCC: '需 FCC（含射频）',
  CE: '需 CE（欧盟）',
  'FDA（食品接触）': '需 FDA 食品接触报告',
};

// 海外渗透度：1 几乎空白 … 5 已铺满。这是「空白度」的来源，也是这份知识库的立场
const PEN_LABEL = { 1: '几乎空白', 2: '少见', 3: '有但小众', 4: '已经起来', 5: '已铺满' };
const BLUE_TABLE = { 1: 15, 2: 12, 3: 9, 4: 5, 5: 2 };

export function getScenes() {
  return scenes.map(s => ({ ...s, painCount: pains.filter(p => p.scene === s.id).length }));
}

const STOP = new Set(['the', 'and', 'but', 'for', 'with', 'that', 'this', 'these', 'those', 'have', 'has', 'had',
  'was', 'were', 'are', 'you', 'your', 'his', 'her', 'its', 'our', 'their', 'from', 'into', 'when', 'what',
  'always', 'never', 'too', 'very', 'really', 'just', 'every', 'some', 'any', 'can', 'cannot', 'dont', 'doesnt',
  'there', 'here', 'how', 'why', 'all', 'one', 'two', 'get', 'got', 'make', 'made', 'like', 'want', 'need']);

function tokensOf(raw) {
  const s = String(raw || '').toLowerCase();
  const en = (s.match(/[a-z][a-z'’\-]{2,}/g) || []).filter(w => !STOP.has(w));
  const zh = s.match(/[\u4e00-\u9fa5]{2,}/g) || [];
  const bigrams = [];
  for (const c of zh) for (let i = 0; i < c.length - 1; i++) bigrams.push(c.slice(i, i + 2));
  return { en, zh, bigrams };
}

function sceneHaystack(sceneId) {
  const s = scenes.find(x => x.id === sceneId);
  const ps = pains.filter(p => p.scene === sceneId);
  const prodNames = products
    .filter(pr => (pr.pains || []).some(pid => ps.some(p => p.id === pid)))
    .map(pr => `${pr.name} ${pr.en}`);
  const core = [s.zh, s.en, ...(s.kw || [])].join(' ').toLowerCase();
  const extra = [...ps.map(p => `${p.text} ${p.en} ${p.cluster || ''}`), ...prodNames].join(' ').toLowerCase();
  return { core, extra };
}

// 从任意一句话里判定「这大概是哪个生活场景」，并回传命中的词，供界面说明「我理解成什么」
// 门槛分三档：core≥6 正常认；3–5 认但标 weak（界面会说「没完全听懂，先按最接近的给你看」）；<3 不认
export function resolveSceneMatch(input) {
  const raw = String(input || '').trim();
  const ql = raw.toLowerCase();
  if (!ql) return { scene: null, score: 0, hits: [], weak: false };

  const exact = scenes.find(s => s.id === ql || s.zh === raw || (s.en || '').toLowerCase() === ql);
  if (exact) return { scene: exact, score: 100, hits: [exact.zh], weak: false };

  const tk = tokensOf(raw);
  const ranked = [];

  for (const s of scenes) {
    const { extra } = sceneHaystack(s.id);
    const hits = [];
    let coreScore = 0;

    // 主判据：场景关键词是否原样出现在这句话里（中文不分词也能命中「狗」「裤子」这种单字名词）
    for (const k of (s.kw || [])) {
      const kw = String(k).toLowerCase();
      if (!kw) continue;
      if (!ql.includes(kw)) continue;
      const len = kw.replace(/\s+/g, '').length;
      coreScore += len >= 4 ? 11 : len === 3 ? 9 : len === 2 ? 7 : 6;
      hits.push(String(k));
    }
    coreScore = Math.min(22, coreScore);

    // 英文按词再补一次，处理 "splash" 与 "splashes" 这类没有原样出现的词
    for (const w of tk.en) {
      if (hits.some(h => h.toLowerCase().includes(w))) continue;
      if (ql.split(/[^a-z'’\-]+/).includes(w) && (s.kw || []).some(k => String(k).toLowerCase().includes(w))) {
        coreScore += 7; hits.push(w);
      }
    }
    coreScore = Math.min(26, coreScore);

    // 辅助分：这句话里的词在该场景的痛点描述里出现过（用来兜「没完全听懂」这一档）
    let weak = 0;
    for (const w of tk.en) if (extra.includes(w)) weak += 2;
    for (const c of tk.zh) if (extra.includes(c)) weak += 2;
    for (const b of tk.bigrams) if (extra.includes(b)) weak += 1;
    weak = Math.min(9, weak);

    ranked.push({ scene: s, score: coreScore + weak, core: coreScore, hits: [...new Set(hits)].slice(0, 4) });
  }

  ranked.sort((a, b) => (b.core - a.core) || (b.score - a.score));
  const best = ranked[0];

  if (best.core >= 6) return { ...best, weak: false };
  if (best.core >= 3) return { ...best, weak: true };
  return { scene: null, score: best ? best.score : 0, hits: [], weak: false, nearest: ranked.slice(0, 3) };
}

function resolveScene(input) {
  return resolveSceneMatch(input).scene;
}

function scorePain(pain) {
  const srcBonus = Math.min(6, pain.sources.length * 3);
  return clamp(round(pain.mentions * 4 + pain.emotion * 4 + srcBonus), 8, 40);
}

function scoreSupply(prod) {
  const midCost = (prod.cost[0] + prod.cost[1]) / 2;
  const ratio = (prod.price * 7.2) / midCost;            // 售价（折人民币）/ 拿货价
  return clamp(round(8 + 5 * Math.log2(Math.max(ratio, 1.2))), 4, 25);
}

// 可落地 0–20：认证、电压、体积重、内容可拍性
function scoreFeasibility(prod) {
  let s = 20;
  if (prod.cert && prod.cert !== 'none') s -= 6;
  if (prod.voltage === '110V') s -= 3;
  s -= Math.min(5, prod.vw * 0.7);
  s -= (5 - prod.content) * 1.0;
  return clamp(round(s), 3, 20);
}

// 空白度 0–15：海外还没普及，才有位置留给中国供给
function scoreBlue(prod) {
  return BLUE_TABLE[prod.pen] ?? BLUE_TABLE[3];
}

function riskOf(prod) {
  let r = 0;
  if (prod.patent === 'mid') r += 2;
  if (prod.patent === 'high') r += 5;
  if (prod.fragile) r += 2;
  if (prod.pen >= 4) r += 2;            // 已经起来的赛道，进场就是打价格战
  return r;
}

function fixesOf(prod) {
  const list = [];
  if (prod.voltage === '110V') list.push('换 110V 电机 / 加热体，配美规插头');
  if (prod.cert && prod.cert !== 'none') list.push(`补 ${prod.cert}，预留 4–6 周`);
  if (prod.vw >= 2) list.push(`包装改小降体积重（当前约 ${prod.vw} kg），否则运费吃掉毛利`);
  if (prod.fragile) list.push('改防摔包装，加跌落测试');
  if (prod.content < 4) list.push('产品本身不够「上镜」，需重写 15 秒内容钩子');
  if (prod.patent === 'mid') list.push('先查外观专利，避开通版造型');
  if (prod.pen <= 2) list.push('海外没有这个品类词：得先教会用户「这是什么」，内容成本比货更高');
  if (prod.pen === 3) list.push('已经有人在小范围卖：找一个更具体的场景切进去，别做通版');
  if (prod.pen >= 4) list.push('这条路已经跑通、也开始卷：别拼同款，换场景切法或做套装');
  return list;
}

function marginOf(prod) {
  const midCost = (prod.cost[0] + prod.cost[1]) / 2;
  const revenue = prod.price * 7.2;
  const shipping = prod.vw * 45;           // 空运体积重估算，人民币
  const gross = revenue - midCost - shipping;
  return { revenue: round(revenue), shipping: round(shipping), cost: round(midCost), gross: round(gross), pct: round((gross / revenue) * 100) };
}

function verdictOf(score) {
  if (score >= 80) return { level: 'go', label: '可直接试单', desc: '空白 + 毛利都成立，先小批量空运测款' };
  if (score >= 65) return { level: 'warm', label: '值得试单', desc: '有一到两项改造，先算清认证与运费' };
  if (score >= 50) return { level: 'fix', label: '需改造', desc: '改造周期长，适合有供应链资源的团队' };
  return { level: 'no', label: '暂不建议', desc: '毛利、门槛或市场位置不成立，换品更快' };
}

// 已经铺满的品，其他维度再漂亮也不该给「可直接试单」：进场即价格战
function capByPen(total, pen) {
  if (pen >= 5) return Math.min(total, 74);
  if (pen === 4) return Math.min(total, 79);
  return total;
}

// 采购入口：不给具体 SKU（会失效、也有拿别人链接的风险），给搜索页，自己比价
function buyOf(prod) {
  const q1 = encodeURIComponent(prod.name);
  const q2 = encodeURIComponent(prod.en);
  return {
    a1688: `https://s.1688.com/selloffer/offer_search.htm?keywords=${q1}`,
    amzn: `https://www.amazon.com/s?k=${q2}`,
  };
}

function buildProduct(prod) {
  const supply = scoreSupply(prod);
  const feasibility = scoreFeasibility(prod);
  const blue = scoreBlue(prod);
  const risk = riskOf(prod);
  return {
    ...prod,
    certLabel: CERT_LABEL[prod.cert] || prod.cert,
    penLabel: PEN_LABEL[prod.pen] || '未评级',
    scores: { supply, feasibility, blue, risk },
    margin: marginOf(prod),
    fixes: fixesOf(prod),
    buy: buyOf(prod),
  };
}

// 开放检索：知识库里没有这个场景时，不装懂、也不给死路。
// 做法是在「品类候选池」里按词面找最接近的 4 个中国货，并明确标注「这是线索，不是评分」——
// 因为这里没有逐条核过的售价与成本，只有「国内在用什么」这一层判断。
export function openProbe(input, sceneId) {
  const raw = String(input || '').trim();
  const ql = raw.toLowerCase();
  const tk = tokensOf(raw);

  const scored = catalog.map(c => {
    let sc = 0;
    const hits = [];
    for (const k of c.kw) {
      const kw = k.toLowerCase();
      if (!kw || !ql.includes(kw)) continue;
      sc += kw.length >= 3 ? 6 : kw.length === 2 ? 4 : 2;
      hits.push(k);
    }
    const nameL = `${c.zh} ${c.en}`.toLowerCase();
    for (const b of tk.bigrams) if (nameL.includes(b)) sc += 2;
    for (const w of tk.en) if (c.en.toLowerCase().includes(w)) sc += 3;
    if (sc > 0 && sceneId && c.scene === sceneId) sc += 3;   // 同一场景的品类优先（只在已经命中时加分）
    return { c, sc, hits };
  }).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc);

  // 一个都没命中就不硬凑：只给检索入口，让用户自己去搜，比塞四个不相关的东西诚实
  const picked = scored.slice(0, 4).filter(x => x.sc >= 4);

  const sceneZh = (id) => (scenes.find(s => s.id === id) || {}).zh || id;
  const items = picked.map(({ c, sc, hits }) => {
    const q1 = encodeURIComponent(c.zh);
    const q2 = encodeURIComponent(c.en);
    return {
      id: c.id,
      zh: c.zh,
      en: c.en,
      scene: c.scene,
      sceneZh: sceneZh(c.scene),
      pen: c.pen,
      penLabel: PEN_LABEL[c.pen] || '未评级',
      cn: c.cn,
      gap: c.gap,
      hits: hits.slice(0, 4),
      score: sc,
      buy: {
        a1688: `https://s.1688.com/selloffer/offer_search.htm?keywords=${q1}`,
        amzn: `https://www.amazon.com/s?k=${q2}`,
      },
    };
  });

  const q = encodeURIComponent(raw || '生活 小物');
  return {
    items,
    matched: scored.length > 0,
    clue: {
      zhihu: `https://www.zhihu.com/search?type=content&q=${q}`,
      a1688: `https://s.1688.com/selloffer/offer_search.htm?keywords=${q}`,
      amzn: `https://www.amazon.com/s?k=${q}`,
    },
  };
}

export function analyze(input) {
  const match = resolveSceneMatch(input);
  // 没完全听懂也不给死路：退到最近的一个场景，但明确标成 weak，界面上说清楚「先按最接近的给你看」
  let scene = match.scene;
  let weak = !!match.weak;
  if (!scene && match.nearest?.length) {
    scene = match.nearest[0].scene;
    weak = true;
  }
  if (!scene) {
    const suggest = scenes.slice(0, 4).map(s => ({ id: s.id, zh: s.zh }));
    return {
      ok: true,
      mode: 'open',
      match: { q: String(input || ''), hits: [], score: 0, weak: true },
      probe: openProbe(input, null),
      suggest,
      pains: [],
      summary: { painCount: 0, productCount: 0, avgScore: 0, topScore: 0, evidenceCount: 0, blueCount: 0 },
      pipeline: [],
    };
  }

  const seen = new Set();
  const tk = tokensOf(input || '');
  // 一句话输入时，把「和这句话最像的痛点」排到前面：先看词面重合，再看严重度
  const relOf = (p) => {
    const hay = `${p.text} ${p.en} ${p.cluster} ${(p.fact || '')}`.toLowerCase();
    let hit = 0;
    for (const w of tk.en) if (hay.includes(w)) hit += 2;
    for (const c of tk.zh) if (hay.includes(c)) hit += 2;
    for (const b of tk.bigrams) if (hay.includes(b)) hit += 1;
    return hit;
  };
  const scenePains = pains.filter(p => p.scene === scene.id).map(p => {
    const painScore = scorePain(p);
    const items = products
      .filter(prod => prod.pains.includes(p.id))
      .map(buildProduct)
      .map(prod => {
        const raw = painScore + prod.scores.supply + prod.scores.feasibility + prod.scores.blue - prod.scores.risk;
        const total = capByPen(clamp(raw, 0, 100), prod.pen);
        const reuse = seen.has(prod.id);
        seen.add(prod.id);
        return { ...prod, painScore, total, reuse, verdict: verdictOf(total) };
      })
      .sort((a, b) => b.total - a.total);
    return { ...p, score: painScore, rel: relOf(p), supply: items };
  }).sort((a, b) => (b.rel - a.rel) || (b.score - a.score));

  const all = scenePains.flatMap(p => p.supply);
  const avg = all.length ? round(all.reduce((s, x) => s + x.total, 0) / all.length) : 0;
  const blueCount = all.filter(x => x.pen <= 2).length;
  const probe = openProbe(input, scene.id);
  const strongProbe = probe.items.length > 0 && probe.items[0].score >= 8;

  // 「最接近的场景」里没有一条品类对得上，或者品类池里有明显更对路的东西：
  // 就别硬把场景结果塞给用户，直接给品类线索 + 检索入口。硬塞比空手更误导。
  if (weak && (probe.items.length === 0 || strongProbe)) {
    return {
      ok: true,
      mode: 'open',
      scene: null,
      match: { q: String(input || ''), hits: match.hits, score: match.score, weak: true },
      probe,
      suggest: [{ id: scene.id, zh: scene.zh }, ...scenes.filter(s => s.id !== scene.id).slice(0, 3).map(s => ({ id: s.id, zh: s.zh }))],
      pains: [],
      summary: { painCount: 0, productCount: 0, avgScore: 0, topScore: 0, evidenceCount: 0, blueCount: 0 },
      pipeline: [],
    };
  }

  return {
    ok: true,
    mode: weak ? 'weak' : 'scene',
    scene: { id: scene.id, zh: scene.zh, en: scene.en, hint: scene.hint },
    match: { q: String(input || ''), hits: match.hits, score: match.score, weak },
    // 场景只是「最接近」时，再补一批候选品类：宁可多给几条线索，也别让用户以为库里只有这点东西
    probe,
    pains: scenePains,
    summary: {
      painCount: scenePains.length,
      productCount: all.length,
      avgScore: avg,
      topScore: all.length ? Math.max(...all.map(x => x.total)) : 0,
      evidenceCount: scenePains.reduce((s, p) => s + p.sources.length, 0),
      blueCount,
    },
    pipeline: [
      { step: '检索', detail: `在知乎与 1688 找到 ${scenePains.reduce((s, p) => s + p.sources.length, 0)} 条相关证据` },
      { step: '抽取', detail: `从长文里抽出 ${scenePains.length} 条「具体麻烦」` },
      { step: '聚类', detail: `归并成 ${new Set(scenePains.map(p => p.cluster)).size} 类痛点` },
      { step: '匹配', detail: `从供给库里召回 ${all.length} 个中国家庭已经在用的东西` },
      { step: '体检', detail: `按认证 / 电压 / 体积重 / 海外渗透度打分，其中 ${blueCount} 个在海外还算空白` },
    ],
  };
}
