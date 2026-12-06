import { analyze } from '../lib/engine.js';

export default function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
    return;
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const q = String(body.q || body.scene || '').trim();
    if (!q) {
      res.status(400).json({ ok: false, error: 'EMPTY_QUERY', message: '请先输入一个生活场景或一句英文抱怨' });
      return;
    }
    res.status(200).json(analyze(q));
  } catch (err) {
    res.status(500).json({ ok: false, error: 'INTERNAL', message: String(err?.message || err) });
  }
}
