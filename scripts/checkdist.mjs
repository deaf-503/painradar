import fs from 'node:fs';
const s = fs.readFileSync('dist/index.html', 'utf8');
const hasApi = /fetch\(\s*['"]\/api/.test(s);
const hasHttp = /https?:\/\/(?![\w.-]*zhihu)/.test(s.replace(/zhuanlan\.zhihu\.com|www\.zhihu\.com|zhihu\.com/g, 'ZH'));
console.log('dist bytes:', s.length);
console.log('calls /api:', hasApi);
console.log('inline snapshot:', /__SNAPSHOT__|__PAINRADAR_INLINE__/.test(s));
