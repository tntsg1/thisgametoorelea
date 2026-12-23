// 西洲预览：在多场地接口出来之前，把清泉市引擎里的数据模块换成 as/ 里的西洲替身，用真正的引擎、材质和光照截图。接口合并后删除，改用 tools/shot.mjs。
//   node tools/xizhou/preview.mjs 机位.json [--size=960x540] [--name=前缀] [--frames=6] [--only=名字开头,…] [--quality=high]
// 机位：[{"n":"名字","xz":[x,z],"dist":米,"tilt":度,"heading":度,"hour":时,"ch":章,"y":看向的高度}]，坐标是 xizhou:。图存到 shots/（不进仓库）。
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { existsSync, statSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), AS = join(ROOT, 'tools/xizhou/as'), CITY = join(ROOT, 'src/scenes/city') + sep;
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const V0 = JSON.parse(await readFile(process.argv[2], 'utf8')), only = arg('only', '').split(',').filter(Boolean), V = only.length ? V0.filter(v => only.some(o => v.n.startsWith(o))) : V0, [W, H] = arg('size', '960x540').split('x').map(Number), name = arg('name', 'xz'), frames = +arg('frames', 6), port = +arg('port', 5199);
const SWAP = new Set(['city.ts', 'plan.ts', 'terrain.ts', 'places.ts']), USER = new Set(['boxes.ts', 'chunk.ts', 'mass.ts', 'mega.ts', 'overlay.ts', 'roads.ts', 'stream.ts', 'fx.ts']);
const swap = { name: 'xizhou', setup(b) {
  b.onResolve({ filter: /\?real$/ }, a => ({ path: resolve(a.resolveDir, a.path.slice(0, -5)) }));
  b.onResolve({ filter: /\.ts$/ }, a => { const p = resolve(a.resolveDir, a.path); if (p.startsWith(CITY) && !p.slice(CITY.length).includes(sep) && SWAP.has(p.slice(CITY.length)) && a.importer.startsWith(CITY) && USER.has(a.importer.slice(CITY.length))) return { path: join(AS, p.slice(CITY.length)) }; const s = join(ROOT, 'src/scenes') + sep; if (p.startsWith(s) && ['index.ts', 'tasks.ts', 'ground.ts'].includes(p.slice(s.length)) && !a.importer.startsWith(AS)) return { path: join(AS, p.slice(s.length)) }; });
} };
const base = { bundle: true, format: 'iife', target: 'chrome120', charset: 'ascii', loader: { '.glsl': 'text', '.css': 'text' }, logLevel: 'error', write: false };
const worker = await build({ ...base, entryPoints: [join(ROOT, 'src/app/worker.ts')], define: { __WORKER__: 'true', __VERSION__: '"0"' }, plugins: [swap] });
const main = await build({ ...base, entryPoints: [join(ROOT, 'src/app/main.ts')], define: { __WORKER__: 'false', __VERSION__: '"0"' }, plugins: [swap, { name: 'worker', setup(b) { b.onResolve({ filter: /^virtual:worker$/ }, a => ({ path: a.path, namespace: 'w' })); b.onLoad({ filter: /.*/, namespace: 'w' }, () => ({ contents: worker.outputFiles[0].text, loader: 'text' })); } }] });
const js = main.outputFiles[0].text, html = (await readFile(join(ROOT, 'src/app/index.html'), 'utf8')).replace('<!--BUNDLE-->', '<script src="/bundle.js"></script>'), MIME = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json' };
const srv = createServer(async (q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), send = (c, t, b) => { r.writeHead(c, { 'content-type': t }); r.end(b); }; if (u === '/') return send(200, 'text/html; charset=utf-8', html); if (u === '/bundle.js') return send(200, 'text/javascript', js); const f = resolve(join(ROOT, u)); if (['assets', 'reference'].some(d => f.startsWith(join(ROOT, d) + sep)) && existsSync(f) && statSync(f).isFile()) return send(200, MIME[extname(f)] ?? 'application/octet-stream', await readFile(f)); send(404, 'text/plain', ''); }).listen(port, '127.0.0.1');
const b = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-watchdog'] });
try {
  await mkdir(join(ROOT, 'shots'), { recursive: true }); const p = await b.newPage({ viewport: { width: W, height: H }, reducedMotion: 'reduce' }), errs = []; p.setDefaultTimeout(600000); p.on('pageerror', e => errs.push(String(e).slice(0, 400))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 400)); });
  await p.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 7 })); const t0 = Date.now(); await p.goto(`http://127.0.0.1:${port}/#off=${arg('off', 'vaults,gallery,ui,audio,space,atlas')}`); await p.waitForFunction(() => window.world && !document.getElementById('boot'), null); await p.evaluate(q => { document.querySelector('.offer')?.remove(); window.world.set({ quality: q, weather: 'clear' }); }, arg('quality', 'high')); console.log('启动', ((Date.now() - t0) / 1000).toFixed(0) + ' 秒');
  for (const v of V) { const t = Date.now(), r = await p.evaluate(async ([v, frames]) => {
      const w = window.world, g = window.dbg, frame = () => new Promise(r => requestAnimationFrame(r)); w.set({ hour: v.hour ?? 14, chapter: v.ch ?? 630, weather: v.weather ?? 'clear' }); await w.flyTo({ siteKey: 'xizhou:', x: v.xz[0], z: v.xz[1], y: v.y, distance: v.dist, tilt: v.tilt ?? 0, heading: v.heading ?? 0, seconds: .01 });
      const scale = g.post.scale; g.post.scale = .12; g.weather.first = true; if (!g.skip) { const R = g.renderer, draw = R.renderBufferDirect; g.skip = { on: false }; R.renderBufferDirect = (...a) => { if (!(g.skip.on && g.gate.on && g.gate.frame % 8)) draw(...a); }; } g.skip.on = true;
      const s = performance.now(); let calm = 0; while (performance.now() - s < (v.wait ?? 240000) && calm < 6) { for (const e = performance.now() + 250; performance.now() < e;) { await frame(); g.pool.flush(100); } const z = w.stats(); calm = !z.pending && !z.inflight ? calm + 1 : 0; }
      g.skip.on = false; g.post.scale = scale; g.post.cut(); g.clouds.cut(); g.times.length = 0; await new Promise(r => setTimeout(r, 700)); for (let i = 0; i < frames; i++) await frame(); return { late: calm < 6, s: window.modules.scenes.stats() };
    }, [v, frames]); await p.screenshot({ path: join(ROOT, `shots/${name}_${v.n}.jpg`), type: 'jpeg', quality: 86 }); console.log(v.n, ((Date.now() - t) / 1000).toFixed(0) + ' 秒', '区块', r.s.chunks, '三角', (r.s.tris / 1e4).toFixed(0) + ' 万', 'gen', r.s.gen50 + '/' + r.s.genMax, r.s.failed ? '失败 ' + r.s.failed : '', r.late ? '（没等到数据到齐）' : ''); }
  if (errs.length) console.log('错误', errs.length, [...new Set(errs)].slice(0, 8));
} finally { await b.close(); srv.close(); }
