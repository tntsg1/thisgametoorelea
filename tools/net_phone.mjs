// 手机网页：把端点云单独打成一个文件夹，用 https 打开。node tools/net_phone.mjs [--fresh]
//   网站用：node tools/net_phone.mjs --web=<日期>-wasteland-cloud-v<n> → dist/web/<版本>/（压平的文件名，文字压成 gz）和 dist/web/cloud.html（放到 public/stellar/wasteland/cloud/index.html）。
//   出在 dist/net-phone/：index.html、app.js、net/（图片、资料、线条）。--fresh 重算线条和点（楼的平面、商城展品或图鉴模型改了以后）。
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const OUT = 'dist/net-phone', W = 'dist/net-phone-work', fresh = process.argv.includes('--fresh'), WEB = process.argv.find(a => a.startsWith('--web='))?.slice(6); mkdirSync(W + '/net/lines', { recursive: true });
if (fresh || !existsSync(W + '/models.json')) {
  await build({ entryPoints: ['tools/net_phone.ts'], outfile: W + '/data.mjs', bundle: true, platform: 'node', format: 'esm', target: 'node22', external: ['node:*'], loader: { '.glsl': 'text', '.css': 'text' }, define: { __WORKER__: 'false', __VERSION__: '"0"', __MODELS__: '"0"', __PHONE__: 'false' }, logLevel: 'error' });
  const r = spawnSync(process.execPath, [W + '/data.mjs', W + '/net/lines'], { stdio: 'inherit' }); if (r.status) process.exit(r.status ?? 1);
}
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const none = resolve('src/net/phone/none.ts'), models = readFileSync(W + '/models.json', 'utf8');
const r = await build({
  entryPoints: ['src/net/phone/main.ts'], outfile: OUT + '/app.js', bundle: true, minify: true, format: 'iife', target: ['safari16.4', 'chrome111'], charset: 'utf8', metafile: true, logLevel: 'error',
  loader: { '.glsl': 'text', '.css': 'text' }, define: { __WORKER__: 'false', __VERSION__: '"0"', __PHONE__: 'true' },
  plugins: [{ name: 'phone', setup(b) {
    b.onResolve({ filter: /gallery\/index\.ts$|ui\/card\.ts$|\/(island|zone|ideal|five)\.ts$/ }, a => /src[\\/]net/.test(a.importer) ? { path: none } : undefined);
    b.onLoad({ filter: /gallery[\\/]models[\\/]list\.ts$/ }, () => ({ contents: `export const MODELS = ${models};`, loader: 'js' }));
  } }],
});
cpSync(W + '/net', OUT + '/net', { recursive: true }); mkdirSync(OUT + '/net/db', { recursive: true });
for (const f of readdirSync('assets/net')) if (f.endsWith('.webp') && !/^g_(five|ideal|island|zone)/.test(f)) cpSync('assets/net/' + f, `${OUT}/net/${f}`);
// 模型的小图合成 24 份，分法和 src/net/phone/pack.ts 的 packAt 一样（直接从那里打包出来用）
await build({ entryPoints: ['src/net/phone/pack.ts'], outfile: W + '/pack.mjs', bundle: true, platform: 'node', format: 'esm', logLevel: 'error' }); const { packAt } = await import(pathToFileURL(resolve(W + '/pack.mjs')).href), P = {};
for (const f of readdirSync('assets/net/m')) { const id = f.slice(0, -5); (P[packAt(id)] ??= {})[id] = readFileSync('assets/net/m/' + f).toString('base64'); } mkdirSync(OUT + '/net/m', { recursive: true }); for (const k in P) writeFileSync(`${OUT}/net/m/${k}.json`, JSON.stringify(P[k]));
for (const f of readdirSync('assets/net/db')) cpSync('assets/net/db/' + f, `${OUT}/net/db/${f}`);
writeFileSync(OUT + '/net/earth.json', JSON.stringify(readFileSync('assets/net/earth.bin').toString('base64')));
writeFileSync(OUT + '/index.html', `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>端点云</title>
<meta name="claude:search" content="端点云：小说《这游戏也太真实了》废土世界的资料站，手机版。可以看势力评分、人物、图鉴、编年、百科条目和各年的热榜评论，左右拖动线条画成的地球，换到全书任意一章。白底、细线、一种蓝。类似维基百科加新闻头条。">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#ffffff"><meta name="color-scheme" content="light"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22%3E%3Cpath d=%22M2 8h9%22 stroke=%22%230a56ff%22 stroke-width=%221.6%22/%3E%3Ccircle cx=%2212%22 cy=%228%22 r=%222.6%22 fill=%22%230a56ff%22/%3E%3C/svg%3E">
<style>html,body{margin:0;height:100%;background:#fff;color:#0b1a2c;overflow:hidden;font:16px/1.6 "PingFang SC","Noto Sans SC","Microsoft YaHei UI",sans-serif;-webkit-text-size-adjust:100%}#ui{position:fixed;inset:0}#boot{position:fixed;inset:0;display:grid;place-content:center;justify-items:center;gap:14px}#boot b{font-weight:300;font-size:34px}#boot i{width:120px;height:1px;background:#0a56ff;position:relative;transform-origin:0 50%;animation:b 1.6s cubic-bezier(.5,0,.14,1) infinite}#boot i::after{content:"";position:absolute;right:-3px;top:-3px;width:7px;height:7px;border-radius:50%;background:#0a56ff}#boot p{margin:0;color:#66768a;font-size:14px}@keyframes b{from{transform:translateX(-60px)}50%{transform:translateX(60px)}to{transform:translateX(-60px)}}@media(prefers-reduced-motion:reduce){#boot i{animation:none}}</style>
</head><body><div id="ui"></div><div id="boot"><b>端点云</b><i></i><p>正在读取资料</p></div>
<script src="app.js"></script></body></html>
`);
// 不该带进手机网页的：射击和飞行游戏、图鉴模型的做法、本机路径。带进来就停下
const bad = Object.entries(Object.values(r.metafile.outputs)[0].inputs).filter(([k, v]) => v.bytesInOutput && /src\/net\/games\/(island|zone|ideal|five)\.ts|src\/gallery\/(models\/(?!list)|index)|src\/scenes\/|src\/vaults\//.test(k)).map(x => x[0]), code = readFileSync(OUT + '/app.js', 'utf8');
if (bad.length || /[A-Za-z]:\\{1,2}(Users|CODE)|\/Users\/|@outlook|@gmail/i.test(code)) { console.error('手机网页里有不该带的东西', bad.slice(0, 6)); process.exit(1); }
const o = Object.values(r.metafile.outputs)[0], g = {}; for (const [k, v] of Object.entries(o.inputs)) { const n = k.replace(/^(src\/[^/]+|data\/[^/]+|node_modules\/[^/]+).*/, '$1'); g[n] = (g[n] ?? 0) + v.bytesInOutput; }
let n = 0, size = 0; const walk = d => { for (const f of readdirSync(d, { withFileTypes: true })) f.isDirectory() ? walk(d + '/' + f.name) : (n++, size += statSync(d + '/' + f.name).size); }; walk(OUT);
if (n > 256 || size > 64e6) { console.error('一次发布最多 256 个文件、64MB，现在是', n, size); process.exit(1); }
console.log(OUT, n + ' 个文件', (size / 1e6).toFixed(1) + 'MB', '程序', (o.bytes / 1e6).toFixed(2) + 'MB', Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${(v / 1e3).toFixed(0)}K`).join('，'));
// 网站版：每个版本一个目录，发出去以后不再改。打开页自己下载、解压主程序，显示进度
if (WEB) {
  if (!/^\d{8}-wasteland-cloud-v\d+$/.test(WEB)) { console.error('版本号写成 <日期>-wasteland-cloud-v<n>'); process.exit(1); }
  const D = 'dist/web/' + WEB; rmSync(D, { recursive: true, force: true }); mkdirSync(D, { recursive: true }); let sum = 0, js = 0; const put = (k, b) => { if (!/^[\w.-]+$/.test(k)) throw Error('文件名里有网站不认的字符 ' + k); writeFileSync(D + '/' + k, b); sum += b.length; };
  const flat = (d, at) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = d + '/' + f.name, k = at + f.name; if (f.isDirectory()) flat(p, k + '_'); else if (k === 'index.html') continue; else if (/\.(json|js)$/.test(k)) { const z = gzipSync(readFileSync(p), { level: 9 }); if (k === 'app.js') js = z.length; put(k + '.gz', z); } else put(k, readFileSync(p)); } }; flat(OUT, '');
  const page = readFileSync(OUT + '/index.html', 'utf8'), shell = readFileSync('build/cloud.html', 'utf8').replace('__CLOUD_AT__', () => JSON.stringify({ base: `/stellar/game/${WEB}/`, size: js })); if (!page.includes('<script src="app.js"></script>')) throw Error('打开页的写法变了');
  writeFileSync('dist/web/cloud.html', page.replace('<script src="app.js"></script>', () => shell).replace('<title>端点云</title>', '<title>端点云 · 手机版</title>')); console.log(D, readdirSync(D).length + ' 个文件', (sum / 1e6).toFixed(1) + 'MB，主程序', (js / 1e6).toFixed(2) + 'MB');
}
