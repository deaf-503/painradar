const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const state = { scenes: [], snapshot: null, last: null, busy: false, live: { available: false, on: false, busy: false } };

const INLINE = !!window.__PAINRADAR_INLINE__;

const VERDICT_CLASS = { go: 'go', warm: 'warm', fix: 'fix', no: 'no' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------------- boot ---------------- */
init();

async function init() {
  bind();
  await loadSnapshot();
  renderChips(state.scenes);
  stamp();
  fillStats();
  // 窄屏换成短提示，避免输入框里被截断
  if (window.innerWidth < 560) {
    $('#q').placeholder = '吐槽一句：冰箱制冰太慢';
  }
  probeLive();
}

/* ---------------- 实时检索（仅本地服务端可用） ----------------
 * 静态包（file:// 或纯静态托管）里没有 /api/live，开关不出现；
 * 跑 npm start 时由 server.js 调本机 zhihu-cli，密钥不进前端。
 */
async function probeLive() {
  if (INLINE || !location.protocol.startsWith('http')) return;
  try {
    const r = await fetch('/api/live/health');
    const j = await r.json();
    if (!j.available) return;
    state.live.available = true;
    state.live.on = localStorage.getItem('pr-live') === '1';
    const btn = $('#btn-live');
    btn.hidden = false;
    btn.classList.toggle('on', state.live.on);
    btn.addEventListener('click', () => {
      state.live.on = !state.live.on;
      btn.classList.toggle('on', state.live.on);
      localStorage.setItem('pr-live', state.live.on ? '1' : '0');
      if (!state.live.on) clearLive();
      else if (state.last) renderLivePending(String(state.last.match?.q || ''));
    });
  } catch { /* 没有服务端就静默跳过 */ }
}

function clearLive() {
  const box = $('#livebox');
  if (box) { box.innerHTML = ''; box.classList.remove('on'); }
}

function renderLivePending(q) {
  if (!q || !state.live.on) return;
  const box = $('#livebox');
  box.innerHTML = `<div class="lv"><div class="lv-h"><i class="lv-dot"></i>实时检索中<span>正在调知乎开放平台搜索「${esc(q)}」</span></div></div>`;
  box.classList.add('on');
}

async function runLive(q) {
  if (!state.live.on || !state.live.available || state.live.busy || !q) return;
  state.live.busy = true;
  renderLivePending(q);
  const box = $('#livebox');
  try {
    const r = await fetch('/api/live', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ q }),
    });
    const j = await r.json();
    if (!state.live.on) { clearLive(); return; }
    if (!j.ok) {
      const msg = j.error === 'QUOTA' ? '今天的检索额度用完了（30001），下面还是用内置证据'
        : j.error === 'COOLDOWN' ? `刚查过，${Math.ceil((j.waitMs || 0) / 1000)} 秒后再试`
          : j.error === 'NO_CLI' ? '本机没找到 zhihu-cli'
            : `实时检索失败：${esc(j.message || j.error || '未知原因')}`;
      box.innerHTML = `<div class="lv lv-fail"><div class="lv-h"><i class="lv-dot"></i>实时检索没成功<span>${msg}</span></div></div>`;
      return;
    }
    const items = j.items || [];
    if (!items.length) {
      box.innerHTML = `<div class="lv lv-fail"><div class="lv-h"><i class="lv-dot"></i>实时检索没命中<span>换一种说法再试，或直接用下面的证据</span></div></div>`;
      return;
    }
    box.innerHTML = `<div class="lv">
      <div class="lv-h"><i class="lv-dot"></i>实时检索结果<span>刚用开放平台「${j.channel === 'zhihu_search' ? '知乎搜索' : '全网搜索'}」查了 1 次${j.cached ? '（本次命中缓存，未重复消耗额度）' : ''}</span></div>
      <ul class="lv-list">${items.map((it) => `<li>
        <a href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${esc(it.title || it.url)}</a>
        <i>${esc(it.src)}</i>
        ${it.snippet ? `<p>${esc(it.snippet)}</p>` : ''}
      </li>`).join('')}</ul>
      <p class="lv-note">这几条是刚搜到的原始资料，不是我们预先写好的证据——翻车也照实显示。</p>
    </div>`;
  } catch (e) {
    if (state.live.on) {
      box.innerHTML = `<div class="lv lv-fail"><div class="lv-h"><i class="lv-dot"></i>实时检索不可用<span>${esc(String(e.message || e))}</span></div></div>`;
    }
  } finally {
    state.live.busy = false;
  }
}

// 首屏数字从快照里数出来，避免改了知识库忘了改文案
function fillStats() {
  const res = state.snapshot?.results || {};
  const scenes = Object.keys(res).length;
  let pains = 0;
  let products = 0;
  const ids = new Set();
  for (const r of Object.values(res)) {
    pains += (r.pains || []).length;
    for (const p of r.pains || []) {
      for (const it of p.supply || []) {
        if (!ids.has(it.id)) { ids.add(it.id); products += 1; }
      }
    }
  }
  const set = (id, v) => { const el = document.getElementById(id); if (el && v) el.textContent = String(v); };
  set('stat-scenes', scenes);
  set('stat-pains', pains);
  set('stat-products', products);
}

function bind() {
  $('#form').addEventListener('submit', (e) => {
    e.preventDefault();
    run($('#q').value);
  });
  $('#btn-about').addEventListener('click', (e) => { e.preventDefault(); $('#modal').classList.add('on'); });
  $('#modal').addEventListener('click', (e) => {
    if (e.target.dataset.close !== undefined) $('#modal').classList.remove('on');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') $('#modal').classList.remove('on');
    if (e.key === '/' && document.activeElement !== $('#q')) { e.preventDefault(); $('#q').focus(); }
  });
  $$('.excard').forEach((b) => b.addEventListener('click', () => run(b.dataset.q)));
  $('#btn-copy').addEventListener('click', copyResult);
  $('#btn-json').addEventListener('click', downloadJson);
}

function stamp() {
  const d = new Date();
  $('#build-stamp').textContent = `构建于 ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* ---------------- data ---------------- */
async function loadSnapshot() {
  try {
    let snap = window.__SNAPSHOT__;
    if (!snap) {
      const r = await fetch('/data/snapshot.json', { cache: 'no-cache' });
      snap = await r.json();
    }
    state.snapshot = snap;
    state.scenes = snap.scenes || [];
    const s = snap.stats;
    if (s) {
      $('#stat-scenes').textContent = s.scenes;
      $('#stat-pains').textContent = s.pains;
      $('#stat-products').textContent = s.products;
    }
  } catch (err) {
    state.scenes = [];
    console.warn('snapshot missing', err);
  }
}

const STOP = new Set(['the', 'and', 'but', 'for', 'with', 'that', 'this', 'these', 'those', 'have', 'has', 'had',
  'was', 'were', 'are', 'you', 'your', 'his', 'her', 'its', 'our', 'their', 'from', 'into', 'when', 'what',
  'always', 'never', 'too', 'very', 'really', 'just', 'every', 'some', 'any', 'can', 'cannot', 'dont', 'doesnt',
  'there', 'here', 'how', 'why', 'all', 'one', 'two', 'get', 'got', 'make', 'made', 'like', 'want', 'need']);

function tokensOf(raw) {
  const s = String(raw || '').toLowerCase();
  const en = (s.match(/[a-z][a-z'’\-]{2,}/g) || []).filter((w) => !STOP.has(w));
  const zh = s.match(/[\u4e00-\u9fa5]{2,}/g) || [];
  const bigrams = [];
  for (const c of zh) for (let i = 0; i < c.length - 1; i++) bigrams.push(c.slice(i, i + 2));
  return { en, zh, bigrams };
}

function sceneHay(id) {
  const s = state.scenes.find((x) => x.id === id) || {};
  const ps = (state.snapshot?.results?.[id]?.pains) || [];
  const names = ps.flatMap((p) => (p.supply || []).map((x) => `${x.name} ${x.en || ''}`));
  return {
    core: [s.zh, s.en, ...(s.kw || [])].join(' ').toLowerCase(),
    extra: [...ps.map((p) => `${p.text} ${p.en || ''} ${p.cluster || ''}`), ...names].join(' ').toLowerCase(),
  };
}

// 与 lib/engine.js 的 resolveSceneMatch 同构：一句话 → 场景 + 命中词
// core≥6 正常认；3–5 认但标 weak；<3 不认，只在建议里给最近的三条
function resolveClient(q) {
  const raw = String(q || '').trim();
  const ql = raw.toLowerCase();
  if (!ql) return { scene: null, score: 0, hits: [], weak: false };

  const exact = state.scenes.find((s) => s.id === ql || s.zh === raw || String(s.en || '').toLowerCase() === ql);
  if (exact) return { scene: exact, score: 100, hits: [exact.zh], weak: false };

  const tk = tokensOf(raw);
  const ranked = [];

  for (const s of state.scenes) {
    const { extra } = sceneHay(s.id);
    const hits = [];
    let coreScore = 0;

    // 主判据：场景关键词是否原样出现在这句话里
    for (const k of (s.kw || [])) {
      const kw = String(k).toLowerCase();
      if (!kw || !ql.includes(kw)) continue;
      const len = kw.replace(/\s+/g, '').length;
      coreScore += len >= 4 ? 11 : len === 3 ? 9 : len === 2 ? 7 : 6;
      hits.push(String(k));
    }
    coreScore = Math.min(22, coreScore);

    // 英文按词再补一次：splash / splashes 这类没有原样出现
    for (const w of tk.en) {
      if (hits.some((h) => h.toLowerCase().includes(w))) continue;
      if (ql.split(/[^a-z'’\-]+/).includes(w) && (s.kw || []).some((k) => String(k).toLowerCase().includes(w))) {
        coreScore += 7; hits.push(w);
      }
    }
    coreScore = Math.min(26, coreScore);

    // 辅助分：词在该场景痛点描述里出现过 —— 用来兜「没完全听懂」这一档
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
  return { scene: null, score: best.score, hits: [], weak: false, nearest: ranked.slice(0, 3) };
}

/* 开放检索：和 lib/engine.js 的 openProbe 同构。品类池随 snapshot 一起打包，离线也能跑 */
const PEN_LABEL = { 1: '几乎空白', 2: '少见', 3: '有但小众', 4: '已经起来', 5: '已铺满' };

function probeClient(q, sceneId) {
  const raw = String(q || '').trim();
  const ql = raw.toLowerCase();
  const tk = tokensOf(raw);
  const cat = state.snapshot?.catalog || [];
  const sceneZh = (id) => (state.scenes.find((s) => s.id === id) || {}).zh || id;

  const scored = cat.map((c) => {
    let sc = 0;
    const hits = [];
    for (const k of c.kw || []) {
      const kw = String(k).toLowerCase();
      if (!kw || !ql.includes(kw)) continue;
      sc += kw.length >= 3 ? 6 : kw.length === 2 ? 4 : 2;
      hits.push(k);
    }
    const nameL = `${c.zh} ${c.en}`.toLowerCase();
    for (const b of tk.bigrams) if (nameL.includes(b)) sc += 2;
    for (const w of tk.en) if (String(c.en).toLowerCase().includes(w)) sc += 3;
    if (sc > 0 && sceneId && c.scene === sceneId) sc += 3;
    return { c, sc, hits };
  }).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 4).filter((x) => x.sc >= 4);

  const items = scored.map(({ c, sc, hits }) => ({
    id: c.id, zh: c.zh, en: c.en, scene: c.scene, sceneZh: sceneZh(c.scene),
    pen: c.pen, penLabel: PEN_LABEL[c.pen] || '未评级', cn: c.cn, gap: c.gap,
    hits: hits.slice(0, 4), score: sc,
    buy: {
      a1688: `https://s.1688.com/selloffer/offer_search.htm?keywords=${encodeURIComponent(c.zh)}`,
      amzn: `https://www.amazon.com/s?k=${encodeURIComponent(c.en)}`,
    },
  }));

  const qq = encodeURIComponent(raw || '生活 小物');
  return {
    items,
    matched: items.length > 0,
    clue: {
      zhihu: `https://www.zhihu.com/search?type=content&q=${qq}`,
      a1688: `https://s.1688.com/selloffer/offer_search.htm?keywords=${qq}`,
      amzn: `https://www.amazon.com/s?k=${qq}`,
    },
  };
}

function fromSnapshot(q) {
  const m = resolveClient(q);
  // 和引擎一致：没完全听懂也退到最近场景，标 weak，不给死路
  let scene = m.scene;
  let weak = !!m.weak;
  if (!scene && m.nearest?.length) {
    scene = m.nearest[0].scene;
    weak = true;
  }
  if (!scene || !state.snapshot?.results?.[scene.id]) {
    // 完全没有可退的场景：走开放检索，给品类线索，而不是一句「没找到」
    return {
      ok: true,
      mode: 'open',
      scene: null,
      match: { q: String(q || ''), hits: [], score: 0, weak: true },
      probe: probeClient(q, null),
      suggest: state.scenes.slice(0, 4).map((s) => ({ id: s.id, zh: s.zh })),
      pains: [],
      summary: { painCount: 0, productCount: 0, avgScore: 0, topScore: 0, evidenceCount: 0, blueCount: 0 },
      pipeline: [],
      offline: true,
    };
  }
  const base = state.snapshot.results[scene.id];
  const probe = probeClient(q, scene.id);
  // 和引擎一致：weak 时如果品类池里有明显更对路的东西，就不硬塞场景结果
  if (weak && (!probe.items.length || probe.items[0].score >= 8)) {
    return {
      ok: true,
      mode: 'open',
      scene: null,
      match: { q: String(q || ''), hits: [], score: 0, weak: true },
      probe,
      suggest: [{ id: scene.id, zh: scene.zh }, ...state.scenes.filter((s) => s.id !== scene.id).slice(0, 3).map((s) => ({ id: s.id, zh: s.zh }))],
      pains: [],
      summary: { painCount: 0, productCount: 0, avgScore: 0, topScore: 0, evidenceCount: 0, blueCount: 0 },
      pipeline: [],
      offline: true,
    };
  }
  // 客户端也按「和这句话最像的痛点」排序，否则输入具体抱怨时先看到的还是通用条目
  const tk = tokensOf(String(q || ''));
  const relOf = (p) => {
    const hay = `${p.text} ${p.en} ${p.cluster} ${p.fact || ''}`.toLowerCase();
    let hit = 0;
    for (const w of tk.en) if (hay.includes(w)) hit += 2;
    for (const c of tk.zh) if (hay.includes(c)) hit += 2;
    for (const b of tk.bigrams) if (hay.includes(b)) hit += 1;
    return hit;
  };
  const pains = (base.pains || [])
    .map((p) => ({ ...p, rel: relOf(p) }))
    .sort((a, b) => (b.rel - a.rel) || ((b.score || 0) - (a.score || 0)));

  return {
    ...base,
    pains,
    offline: true,
    mode: weak ? 'weak' : 'scene',
    probe,
    match: { q: String(q || ''), hits: m.hits, score: m.score, weak },
  };
}

/* ---------------- pipeline ---------------- */
function renderPipeline(steps, silent) {
  const box = $('#pipeline');
  if (!steps.length) {
    box.innerHTML = [
      ['检索', '找真实体验类内容'], ['抽取', '抽出具体麻烦'], ['聚类', '归并同类抱怨'],
      ['匹配', '召回中国供给'], ['体检', '给能不能卖下结论'],
    ].map(([k, d], i) => `<div class="pstep"><div class="k">STEP ${i + 1}</div><div class="t">${k}</div><div class="d">${d}</div></div>`).join('');
    box.classList.remove('on');
    return;
  }
  box.innerHTML = steps.map((s, i) => `<div class="pstep" data-i="${i}"><div class="k">STEP ${i + 1}</div><div class="t">${esc(s.step)}</div><div class="d">${esc(s.detail)}</div></div>`).join('');
  box.classList.add('on');
  if (silent) return;
  $$('.pstep', box).forEach((el, i) => setTimeout(() => el.classList.add('on'), 90 * i));
}

/* ---------------- search ---------------- */
async function run(q) {
  const query = String(q || '').trim();
  if (!query || state.busy) return;

  state.busy = true;
  $('#go').disabled = true;
  $('#q').value = query;
  $$('.chip').forEach((c) => c.classList.toggle('on', c.dataset.q === query));
  $('#empty').style.display = 'none';
  $('#resultbar').style.display = 'none';
  $('#summary').innerHTML = '';
  $('#pains').innerHTML = skeleton();
  $('#pipeline').classList.remove('on');
  $('#degraded').classList.remove('on');
  clearLive();

  let data;
  let offline = false;

  if (INLINE) {
    data = fromSnapshot(query);
    offline = true;
  } else {
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 9000);
      const r = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ q: query }),
        signal: ctl.signal,
      });
      clearTimeout(t);
      if (!r.ok && r.status !== 400) throw new Error('HTTP ' + r.status);
      data = await r.json();
    } catch (err) {
      data = fromSnapshot(query);
      offline = true;
    }
  }

  state.busy = false;
  $('#go').disabled = false;
  state.last = data;

  if (!data || data.ok === false) {
    $('#pains').innerHTML = '';
    $('#resultbar').style.display = 'none';
    $('#summary').innerHTML = '';
    $('#pipeline').innerHTML = '';
    $('#degraded').classList.remove('on');
    renderError(data || { message: '分析失败，请稍后重试' });
    return;
  }

  if (offline || data.offline) {
    const el = $('#degraded');
    const local = location.protocol === 'file:';
    const n = state.scenes.length || 14;
    el.textContent = INLINE
      ? (local
        ? `离线演示版：${n} 个场景的结果已随页面打包，断网也能跑完整条链路；库里没有的场景会走开放检索，给你品类线索。`
        : `演示版使用内置的 ${n} 个场景数据（已对齐知乎公开内容）；实时版会把这一步接到知乎检索与 1688 供给库，输入任意场景现算。`)
      : '实时接口未连通，已切换到内置快照。分数与证据一致，可完整体验。';
    el.classList.toggle('info', INLINE);
    el.classList.add('on');
  }

  render(data);
  runLive(query);
}

function skeleton() {
  return `<div class="skeleton">
    <div class="sk" style="height:118px"></div>
    <div class="sk" style="height:210px"></div>
    <div class="sk" style="height:150px"></div>
  </div>`;
}

function renderError(data) {
  const suggest = (data.suggest || []).map((s) => `<button class="chip" data-q="${esc(s.id)}">${esc(s.zh)}</button>`).join('');
  $('#pains').innerHTML = `<div class="errbox">
    <b>${esc(data.message || '没能完成分析')}</b>
    <div class="hint">${data.error === 'SCENE_NOT_FOUND' ? '换一个更具体的场景词试试，比如「厨房台面」「露营」「冰饮」。' : '稍后重试，或换一个场景。'}</div>
    <div class="chips" style="margin-top:10px">${suggest}</div>
  </div>`;
  $$('#pains .chip').forEach((c) => c.addEventListener('click', () => run(c.dataset.q)));
}

/* ---------------- 开放检索：库里没有的场景 ---------------- */
function clueRow(clue) {
  return `<div class="clue">
    <span class="clue-t">自己再搜一遍：</span>
    <a href="${esc(clue.zhihu)}" target="_blank" rel="noopener noreferrer">知乎搜这句 ↗</a>
    <a href="${esc(clue.a1688)}" target="_blank" rel="noopener noreferrer">1688 搜 ↗</a>
    <a href="${esc(clue.amzn)}" target="_blank" rel="noopener noreferrer">亚马逊搜 ↗</a>
  </div>`;
}

function probeCard(it) {
  return `<article class="pcard">
    <div class="pc-top"><b>${esc(it.zh)}</b><i class="pen p${it.pen}">${esc(it.penLabel)}</i></div>
    <div class="pc-en">${esc(it.en)}</div>
    <p class="pc-cn"><span>国内怎么用</span>${esc(it.cn)}</p>
    <p class="pc-gap"><span>海外为什么还没有</span>${esc(it.gap)}</p>
    <div class="pc-foot">
      <span class="pc-scene">${esc(it.sceneZh)}</span>
      <a href="${esc(it.buy.a1688)}" target="_blank" rel="noopener noreferrer">1688 找同款 ↗</a>
      <a href="${esc(it.buy.amzn)}" target="_blank" rel="noopener noreferrer">亚马逊看同类 ↗</a>
    </div>
  </article>`;
}

function renderOpen(data) {
  const q = String(data.match?.q || '').trim();
  $('#resultbar').style.display = 'none';
  $('#summary').innerHTML = '';
  $('#pipeline').innerHTML = '';
  const probe = data.probe || { items: [], clue: {} };
  const cards = probe.items.length
    ? `<div class="probe-grid">${probe.items.map(probeCard).join('')}</div>
       <p class="probe-note">这些是<b>品类线索</b>，没有核过售价与成本，所以不给分数——真要下手，先拿上面的搜索页比三家。</p>`
    : `<p class="probe-note">这句里的关键词在品类池里一个也没对上。与其硬塞几个不相关的货，不如直接去搜：老外怎么说，比我们猜得准。</p>`;
  const chips = (data.suggest || []).map((s) => `<button class="chip" data-q="${esc(s.id)}">${esc(s.zh)}</button>`).join('');
  $('#pains').innerHTML = `<div class="openbox">
    <div class="ob-k">开放检索</div>
    <div class="ob-h">「${esc(q)}」还没进货库，先给你能查的东西</div>
    <p class="ob-sub">已经收录的 ${state.scenes.length} 个场景会直接给评分；没收录的就退一步：按关键词在 ${(state.snapshot?.catalog || []).length} 个品类里找最接近的中国货，再给你三个搜索入口。</p>
    ${cards}
    ${probe.clue?.zhihu ? clueRow(probe.clue) : ''}
    <div class="ob-sug"><span>或者从已收录的场景进：</span>${chips}</div>
  </div>`;
  $$('#pains .chip').forEach((c) => c.addEventListener('click', () => run(c.dataset.q)));
}

function probeStrip(probe) {
  if (!probe || !probe.items?.length) return '';
  const top = probe.items[0];
  if (top.score < 6) return '';
  return `<div class="pstrip">
    <span class="ps-k">顺带</span>
    <span class="ps-t">这句话里还提到了别的品类，这几条可能更对路：</span>
    <span class="ps-items">${probe.items.slice(0, 3).map((it) =>
      `<a href="${esc(it.buy.a1688)}" target="_blank" rel="noopener noreferrer" title="${esc(it.cn)}">${esc(it.zh)}<i>${esc(it.penLabel)}</i> ↗</a>`).join('')}</span>
  </div>`;
}

/* ---------------- render ---------------- */
function render(data) {
  if (data.mode === 'open') { renderOpen(data); return; }
  $('#resultbar').style.display = '';
  $('#res-title').textContent = `${data.scene.zh} · ${data.scene.en}`;
  $('#res-sub').textContent = data.scene.hint || '';

  const raw = String(data.match?.q || '').trim();
  // 用 id 触发时（点芯片/示例卡）把输入框换回中文场景名，保留自由输入的原句
  if (/^[a-z]+$/.test(raw)) $('#q').value = data.scene.zh;

  // 把「我理解成什么」讲出来：自由输入 → 命中词 → 归到哪个场景
  const hits = (data.match?.hits || []).filter((h) => h && h !== data.scene.zh);
  const el = $('#res-match');
  const weak = !!data.match?.weak;
  el.classList.toggle('weak', weak);
  if (raw && (hits.length || weak)) {
    el.style.display = '';
    el.innerHTML = weak
      ? `没完全听懂，先按最接近的 <b>${esc(data.scene.zh)}</b> 给你看${hits.length ? ' · 沾到 ' + hits.map((h) => `<i>${esc(h)}</i>`).join(' / ') : ''}`
      : `我把 <b>${esc(raw)}</b> 理解为 ${esc(data.scene.zh)} · 命中 ${hits.map((h) => `<i>${esc(h)}</i>`).join(' / ')}`;
  } else {
    el.style.display = 'none';
    el.textContent = '';
  }

  renderPipeline(data.pipeline || []);

  const sum = data.summary || {};
  $('#summary').innerHTML = [
    ['痛点', sum.painCount, '条'],
    ['候选品', sum.productCount, '个'],
    ['平均分', sum.avgScore, ''],
    ['海外空白', sum.blueCount, '个'],
  ].map(([l, n, u]) => `<div class="tile"><div class="n">${n ?? '—'}<small>${u}</small></div><div class="l">${l}</div></div>`).join('');

  $('#pains').innerHTML = probeStrip(data.probe) + (data.pains || []).map((p, i) => painBlock(p, i)).join('');

  $$('.prod-head').forEach((h) => h.addEventListener('click', () => h.parentElement.classList.toggle('open')));

  $$('.src-btn').forEach((b) => b.addEventListener('click', () => {
    const panel = document.querySelector(`.ev-panel[data-ev="${b.dataset.ev}"]`);
    if (!panel) return;
    const open = panel.classList.toggle('on');
    b.classList.toggle('on', open);
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
  }));

  $$('.src-copy').forEach((b) => b.addEventListener('click', () => {
    copyText(b.dataset.url).then((ok) => {
      if (ok) { flash(b, '已复制'); return; }
      flash(b, '请手动复制');
      window.prompt('浏览器不允许自动复制，请按 Ctrl+C 复制这个链接：', b.dataset.url);
    });
  }));
}

function painBlock(p, idx) {
  const s = (p.sources && p.sources[0]) || null;
  const isZhihu = !!(s && /zhihu\.com/.test(s.u || ''));
  const openLabel = isZhihu ? '打开知乎 ↗' : '1688 看同类 ↗';
  const openTitle = isZhihu
    ? '在新标签打开知乎原文；若返回「请求存在异常」，改用旁边的「复制链接」粘贴到地址栏或知乎 App'
    : '打开 1688 同类页，核验国内确实有这个东西';
  const jump = s
    ? `<a class="src-open" href="${esc(s.u)}" target="_blank" rel="noopener noreferrer" title="${openTitle}">${openLabel}</a><button class="src-copy" type="button" data-url="${esc(s.u)}" title="复制链接，粘贴到地址栏或 App 里打开">复制链接</button>`
    : '';
  const rows = (p.supply || []).map(prodRow).join('');
  const fact = p.fact ? `<div class="pain-fact"><span class="src-lb">数据</span>${esc(p.fact)}</div>` : '';
  const panel = s
    ? `<div class="ev-panel" data-ev="${esc(p.id)}">
        <div class="ev-head"><span class="src-lb">出处</span><span class="ev-title">${esc(s.t)}</span></div>
        <p class="ev-body">${esc(p.excerpt || p.fact || '')}</p>
        <div class="ev-foot"><a href="${esc(s.u)}" target="_blank" rel="noopener noreferrer">${isZhihu ? '在知乎打开原文 ↗' : '在 1688 看国内同类 ↗'}</a><span class="ev-note">${isZhihu ? '打不开就复制链接，粘贴到地址栏或知乎 App' : '品类观察：国内已普及、海外货架上少见，属于「还没被搬过去」的东西'}</span></div>
      </div>`
    : '';
  const toggle = s
    ? `<button class="src-btn" type="button" data-ev="${esc(p.id)}" aria-expanded="false">原文要点<i class="cv">▾</i></button>`
    : '';
  return `<section class="pain">
    <div class="pain-head">
      <div class="pain-top">
        <span class="tag">痛点 ${String(idx + 1).padStart(2, '0')}</span>
        <span class="tag warn">${esc(p.cluster)}</span>
        <span class="tag dim">提及 ${p.mentions} · 情绪 ${p.emotion}/5</span>
        <span class="p-score">pain ${p.score}/40</span>
      </div>
      <p class="pain-text">${esc(p.text)}</p>
      <p class="pain-en">${esc(p.en)}</p>
      ${fact}
      <div class="pain-src">${toggle}${jump}</div>
      ${panel}
    </div>
    <div class="prods">${rows || '<div class="prods" style="padding:14px 12px;color:#8d96a8;font-size:13px">这个痛点暂时没召回到合适的国货供给 —— 空白本身就是机会。</div>'}</div>
  </section>`;
}

// 产品缩略图：emoji + 品类色块（离线可用，无外链图片）
const P_ICON = {
  k01: '🥄', k02: '🚰', k03: '🥽', k04: '🔪', k05: '🥢',
  l01: '👔', l02: '👖',
  f01: '🧹', f02: '🪣',
  i01: '🧊', i02: '🍨',
  s01: '🪝', s02: '🪑',
  b01: '🧻', b02: '🕳️', b03: '🚽',
  c01: '🍳', c02: '🐦',
  x01: '🥞', x02: '🥛', x03: '🥣', x04: '🍚', x05: '🥟', x06: '🍥',
  x07: '🛏️', x08: '🦟', x09: '👶', x10: '🧷', x11: '🤝', x12: '🧺', x13: '🚗',
  t01: '🐱', t02: '🐕', d01: '🔌', d02: '🖥️',
};
const P_TINT = {
  k: '#eef4ff', l: '#eef1ff', f: '#eefaf3', i: '#e9f7ff',
  s: '#f6f0ff', b: '#eafaf7', c: '#fff5e9', x: '#fff3ea',
  t: '#eefbf6', d: '#f4f2ff',
};

function thumb(prod) {
  const icon = P_ICON[prod.id] || '📦';
  const tint = P_TINT[prod.id[0]] || '#f2f4f9';
  return `<span class="prod-thumb" style="background:${tint}" title="${esc(prod.name)}"><i>${icon}</i></span>`;
}

function prodRow(prod) {
  const v = prod.verdict || { level: 'fix', label: '待定' };
  const m = prod.margin || {};
  const sc = prod.scores || {};
  const total = prod.total ?? 0;
  const bars = [
    ['痛点强度', prod.painScore ?? sc.pain ?? 0, 40, ''],
    ['供给空间', sc.supply ?? 0, 25, ''],
    ['可落地', sc.feasibility ?? 0, 20, ''],
    ['海外空白', sc.blue ?? 0, 15, 'blue'],
    ['风险扣分', sc.risk ?? 0, 10, 'risk'],
  ].map(([lb, val, max, cls]) => `<div class="bar-row"><span class="lb">${lb}</span>
      <span class="bar-track"><span class="bar-fill ${cls}" style="width:${Math.min(100, (val / max) * 100)}%"></span></span>
      <span class="vl">${cls === 'risk' && val > 0 ? '-' : ''}${val}<i>/${max}</i></span></div>`).join('');

  const kv = [
    ['终端售价', `$${prod.price}`],
    ['1688 拿货', `¥${prod.cost?.[0]}–${prod.cost?.[1]}`],
    ['毛利估算', m.pct != null ? `${m.pct}%` : '—'],
    ['认证', prod.certLabel || '—'],
    ['电压', prod.voltage === '110V' ? '110V' : (prod.voltage === 'USB' ? 'USB 供电' : '无需')],
    ['体积重', `${prod.vw} kg`],
    ['海外渗透', `${prod.penLabel || '—'}（${prod.pen || 3}/5）`],
    ['产业带', prod.belt || '—'],
    ['起订量', `${prod.moq} 件`],
  ].map(([k, val]) => `<div><div class="k">${k}</div><div class="v">${esc(val)}</div></div>`).join('');

  const gapBox = prod.cn || prod.gap ? `<div class="gapbox">
    <div><span class="src-lb">国内怎么用</span><p>${esc(prod.cn || '—')}</p></div>
    <div><span class="src-lb gap">海外为什么还没有</span><p>${esc(prod.gap || '—')}</p></div>
  </div>` : '';

  const fixes = (prod.fixes || []).length
    ? `<div class="fixes"><h5>出口前要改的</h5><ul>${prod.fixes.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div>`
    : `<div class="fixes"><h5>出口前要改的</h5><ul><li>结构简单、无需认证，可直接小批量空运试款。</li></ul></div>`;

  const buy = prod.buy ? `<div class="buy"><span class="src-lb">找货</span>
      <a href="${esc(prod.buy.a1688)}" target="_blank" rel="noopener noreferrer" title="在 1688 搜同款，自己比价">1688 搜同款 ↗</a>
      <a href="${esc(prod.buy.amzn)}" target="_blank" rel="noopener noreferrer" title="在亚马逊搜同类，看有没有人已经在卖">亚马逊看同类 ↗</a>
      <span class="src-hint">给的是搜索页而不是某个 SKU：同款随时换供应商</span>
    </div>` : '';

  const isZhihu = /zhihu\.com/.test(prod.url || '');
  const srcLine = `<div class="src-line"><a href="${esc(prod.url)}" target="_blank" rel="noopener noreferrer" title="${isZhihu ? '打开知乎原文；若提示「请求存在异常」，是知乎对未登录访问的风控，登录后重试' : '打开 1688 同类页，核验国内确实有这个东西'}">${isZhihu ? '知乎原文 ↗' : '1688 同类页 ↗'}</a><span class="src-hint">${isZhihu ? '知乎可能要求登录，无账号可先看上面的「数据」行' : '品类观察：没有单篇报道，依据是国内已普及、海外货架上少见'}</span></div>`;

  return `<div class="prod">
    <button class="prod-head" type="button">
      ${thumb(prod)}
      ${ring(total)}
      <span class="prod-name">${esc(prod.name)}<small>${esc(prod.en)}${prod.reuse ? ' · 同一款，在上一个痛点里也出现' : ''}</small></span>
      <span class="prod-meta">$${prod.price} · ¥${prod.cost?.[0]}–${prod.cost?.[1]}</span>
      <span class="verdict ${VERDICT_CLASS[v.level] || 'fix'}">${esc(v.label)}</span>
      <span class="chev">▶</span>
    </button>
    <div class="prod-body">
      <div class="bd-title">这个分数怎么来的</div>
      <div class="bars">${bars}</div>
      ${gapBox}
      <div class="kv">${kv}</div>
      <div class="note">${esc(prod.note || '')}</div>
      ${fixes}
      ${buy}
      ${srcLine}
    </div>
  </div>`;
}

function ring(score) {
  const c = 2 * Math.PI * 22;
  const color = score >= 80 ? '#0f9d6e' : score >= 65 ? '#d98213' : score >= 50 ? '#c2410c' : '#b42318';
  return `<span class="ring"><svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
    <circle cx="26" cy="26" r="22" fill="none" stroke="#eef1f7" stroke-width="5"/>
    <circle cx="26" cy="26" r="22" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"
      stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - Math.min(score, 100) / 100)).toFixed(1)}"/>
  </svg><span class="val">${score}</span></span>`;
}

/* ---------------- export ---------------- */
function copyResult() {
  const d = state.last;
  if (!d || d.ok === false) return;
  const lines = [`【PainRadar】${d.scene.zh}（${d.scene.en}）`];
  (d.pains || []).forEach((p, i) => {
    lines.push(`\n${i + 1}. ${p.text}`);
    (p.supply || []).forEach((s) => lines.push(`   · ${s.name} — 总分 ${s.total}／${s.verdict.label}，$${s.price}，拿货 ¥${s.cost[0]}–${s.cost[1]}，毛利约 ${s.margin.pct}%`));
  });
  copyText(lines.join('\n')).then(
    (ok) => flash($('#btn-copy'), ok ? '已复制' : '复制失败')
  );
}

function downloadJson() {
  if (!state.last || state.last.ok === false) return;
  const blob = new Blob([JSON.stringify(state.last, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `painradar-${state.last.scene.id}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function flash(btn, text) {
  const old = btn.textContent;
  btn.textContent = text;
  setTimeout(() => { btn.textContent = old; }, 1200);
}

function renderChips(scenes) {
  const box = $('#chips');
  box.innerHTML = scenes.map((s) => `<button class="chip" data-q="${esc(s.id)}">${esc(s.zh)} <span style="opacity:.5">${esc(s.en)}</span></button>`).join('');
  $$('.chip', box).forEach((c) => c.addEventListener('click', () => run(c.dataset.q)));
}

// 复制：优先 clipboard API，file:// 或权限受限时回退到 execCommand
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* 继续回退 */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch { return false; }
}
