// 把 index.html + styles.css + app.js + snapshot.json 打成单文件 dist/index.html
// 目的：让 Demo 可以丢到任何静态托管（甚至本地双击打开）都能完整体验。
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const read = (p) => readFile(join(root, p), 'utf8');

const [html, css, js, snapshot] = await Promise.all([
  read('public/index.html'),
  read('public/styles.css'),
  read('public/app.js'),
  read('public/data/snapshot.json'),
]);

const safeJson = JSON.stringify(JSON.parse(snapshot)).replace(/</g, '\\u003c');
const safeJs = js.replace(/<\/script/gi, '<\\/script');

let out = html
  .replace('<link rel="stylesheet" href="/styles.css" />', () => `<style>\n${css}\n</style>`)
  .replace(
    '<script src="/app.js" type="module"></script>',
    () => `<script>window.__PAINRADAR_INLINE__ = true; window.__SNAPSHOT__ = ${safeJson};</script>\n<script type="module">\n${safeJs}\n</script>`
  );

out = out.replace('<title>', () => '<meta name="painradar-build" content="inline" />\n<title>');

await mkdir(join(root, 'dist'), { recursive: true });
await writeFile(join(root, 'dist/index.html'), out, 'utf8');

const kb = (Buffer.byteLength(out, 'utf8') / 1024).toFixed(0);
console.log(`dist/index.html 已生成（${kb} KB，单文件，零依赖）`);
