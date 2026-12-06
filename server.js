import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { dirname, extname, join, normalize } from 'node:path';
import { analyze, getScenes } from './lib/engine.js';

const here = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(here, 'public');
const PORT = Number(process.env.PORT || 3000);

/* ------------------------------------------------------------------
 * 实时检索：只在有服务端的时候可用（npm start / 自己的服务器）。
 * 密钥留在本机的 zhihu-cli 凭证里，前端只跟自己的 /api/live 说话。
 * 静态单文件包不含这段逻辑，也没有任何密钥。
 * ------------------------------------------------------------------ */
const CLI = 'C:\\Users\\33112\\AppData\\Local\\ZhihuCLI\\current\\zhihu-cli.exe';
const run = promisify(execFile);
const liveCache = new Map();      // q -> payload
let lastCallAt = 0;               // 冷却，防止连点把当日额度打光
const COOLDOWN_MS = 8000;

async function zhihuSearch(q) {
  const hasZh = /[\u4e00-\u9fa5]/.test(q);
  const args = hasZh
    ? ['search', 'zhihu', '--query', q, '--count', '8']
    : ['search', 'global', '--query', q, '--count', '8', '--search-db', 'all'];
  const { stdout } = await run(CLI, args, { timeout: 25000, maxBuffer: 8 * 1024 * 1024, windowsHide: true });
  const json = JSON.parse(stdout);
  const code = Number(json.Code ?? -1);
  if (code !== 0) {
    return { ok: false, error: code === 30001 ? 'QUOTA' : 'UPSTREAM', code, message: String(json.Message || '') };
  }
  const seen = new Set();
  const items = (json.Data?.Items || []).map(it => ({
    title: String(it.Title || '').slice(0, 120),
    url: String(it.Url || ''),
    snippet: String(it.ContentText || '').replace(/\s+/g, ' ').trim().slice(0, 160),
    src: hasZh ? '知乎' : '全网',
    votes: Number(it.VoteUpCount || 0),
  })).filter(it => {
    if (!it.url || seen.has(it.url)) return false;   // 同一篇文章会在结果里重复出现
    seen.add(it.url);
    return true;
  }).slice(0, 4);
  return { ok: true, channel: hasZh ? 'zhihu_search' : 'global_search', items };
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => {
      data += c;
      if (data.length > 64 * 1024) { reject(new Error('BODY_TOO_LARGE')); req.destroy(); }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/api/analyze') {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'METHOD_NOT_ALLOWED' });
    try {
      const raw = await readBody(req);
      const body = raw ? JSON.parse(raw) : {};
      const q = String(body.q || body.scene || '').trim();
      if (!q) return sendJson(res, 400, { ok: false, error: 'EMPTY_QUERY', message: '请先输入一个生活场景或一句英文抱怨' });
      return sendJson(res, 200, analyze(q));
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: 'INTERNAL', message: String(err?.message || err) });
    }
  }

  if (url.pathname === '/api/scenes') {
    return sendJson(res, 200, { ok: true, scenes: getScenes() });
  }

  if (url.pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      app: 'painradar',
      scenes: getScenes().length,
      uptime: Math.round(process.uptime()),
    });
  }

  if (url.pathname === '/api/live/health') {
    const available = existsSync(CLI);
    return sendJson(res, 200, { ok: true, available, channel: 'zhihu-cli' });
  }

  if (url.pathname === '/api/live') {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'METHOD_NOT_ALLOWED' });
    if (!existsSync(CLI)) {
      return sendJson(res, 200, { ok: false, error: 'NO_CLI', message: '本机没找到 zhihu-cli，实时检索不可用' });
    }
    let q = '';
    try {
      const raw = await readBody(req);
      q = String((raw ? JSON.parse(raw) : {}).q || '').trim().slice(0, 120);
    } catch {
      return sendJson(res, 400, { ok: false, error: 'BAD_BODY' });
    }
    if (!q) return sendJson(res, 400, { ok: false, error: 'EMPTY_QUERY' });

    const hit = liveCache.get(q);
    if (hit) return sendJson(res, 200, { ...hit, cached: true });

    const gap = Date.now() - lastCallAt;
    if (gap < COOLDOWN_MS) {
      return sendJson(res, 200, { ok: false, error: 'COOLDOWN', waitMs: COOLDOWN_MS - gap, message: '刚查过，先等几秒（额度按次计）' });
    }
    lastCallAt = Date.now();

    try {
      const out = await zhihuSearch(q);
      if (out.ok && liveCache.size < 80) liveCache.set(q, out);
      return sendJson(res, 200, { ...out, q });
    } catch (err) {
      return sendJson(res, 200, { ok: false, error: 'FAILED', message: String(err?.message || err).slice(0, 200) });
    }
  }

  let path = url.pathname === '/' ? '/index.html' : url.pathname;
  path = normalize(path).replace(/^([/\\])+/, '');
  const abs = join(PUBLIC, path);
  if (!abs.startsWith(PUBLIC)) return sendJson(res, 403, { ok: false, error: 'FORBIDDEN' });

  try {
    const buf = await readFile(abs);
    res.writeHead(200, {
      'content-type': MIME[extname(abs).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    res.end(buf);
  } catch {
    // SPA 兜底：把未知路径交回首页
    try {
      const html = await readFile(join(PUBLIC, 'index.html'));
      res.writeHead(200, { 'content-type': MIME['.html'] });
      res.end(html);
    } catch {
      sendJson(res, 404, { ok: false, error: 'NOT_FOUND' });
    }
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`PainRadar running: http://localhost:${PORT}`);
});
