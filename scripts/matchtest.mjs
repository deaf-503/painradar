import { analyze } from '../lib/engine.js';

const cases = [
  ['厨房台面', 'kitchen'],
  ['my faucet splashes everywhere', 'kitchen'],
  ['The lid always ends up on the counter and sauce drips down', 'kitchen'],
  ['冰箱制冰太慢，夏天根本不够用', 'ice'],
  ['熨衣服太麻烦，出差衬衫全是褶', 'laundry'],
  ['small apartment, no place to hang anything', 'smallspace'],
  ['马桶刷头老是有味道', 'bathroom'],
  ['camping with kids, need a grill', 'camping'],
  ['road trip snacks get cold', 'car'],
  ['floor is always sticky after cooking', 'floor'],
];

let fails = 0;
for (const [q, want] of cases) {
  const r = analyze(q);
  const got = r.ok ? r.scene.id : '(none)';
  const ok = got === want;
  if (!ok) fails++;
  const hits = r.ok ? (r.match?.hits || []).join(',') : '-';
  console.log(`${ok ? '✓' : '✗'} ${q.slice(0, 46).padEnd(48)} → ${got.padEnd(11)} [${hits}]`);
}

const none = analyze('量子永动机');
console.log(`${!none.ok ? '✓' : '✗'} 量子永动机 → ${none.ok ? none.scene.id : 'SCENE_NOT_FOUND'}`);

console.log(fails === 0 ? '\n匹配全部正确 ✓' : `\n${fails} 条不对 ✗`);
process.exit(fails ? 1 : 0);
