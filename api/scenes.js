import { getScenes } from '../lib/engine.js';

export default function handler(req, res) {
  res.setHeader('cache-control', 'public, max-age=300');
  res.status(200).json({ ok: true, scenes: getScenes() });
}
