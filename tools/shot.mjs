// 逐个机位截图。机位写成 JSON 数组：[{"n":"名字","ll":[经度,纬度],"xz":[x,z],"dist":米,"tilt":度,"heading":度,"hour":时,"ch":章,"js":"额外脚本","click":[x,y]}]
//   node tools/shot.mjs --url=http://localhost:5180/ --file=views.json [--size=2000x712] [--name=前缀]
import { chromium } from 'playwright-core';
import { mkdir, readFile } from 'node:fs/promises';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const [W, H] = arg('size', '2000x712').split('x').map(Number), V = JSON.parse(await readFile(arg('file'), 'utf8')), name = arg('name', 'v');
const b = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
try {
  await mkdir('shots', { recursive: true }); const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, reducedMotion: 'reduce' }), errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.goto(arg('url', 'http://localhost:5180/')); await p.waitForFunction(() => window.world && !document.getElementById('boot'), null, { timeout: 90000 }); await p.evaluate(() => document.querySelector('.offer')?.remove());
  for (const v of V) {
    const t = Date.now(); await p.evaluate(async v => { const w = window.world, o = {}; if (v.hour !== undefined) o.hour = v.hour; if (v.ch !== undefined) o.chapter = v.ch; if (Object.keys(o).length) w.set(o); const q = v.ll ? { lon: v.ll[0], lat: v.ll[1] } : v.xz ? { siteKey: 'qingquan', x: v.xz[0], z: v.xz[1], y: v.y } : undefined; if (q) await w.flyTo({ ...q, distance: v.dist, tilt: v.tilt ?? 0, heading: v.heading ?? 0, seconds: .01 }); if (v.js) await (0, eval)(`(async()=>{${v.js}})()`); const s = performance.now(); let calm = 0; while (performance.now() - s < (v.wait ?? 30000) && calm < 6) { await new Promise(r => setTimeout(r, 250)); const z = w.stats(); calm = !z.pending && !z.inflight ? calm + 1 : 0; } await new Promise(r => setTimeout(r, 1200)); }, v);
    await p.screenshot({ path: `shots/${name}_${v.n}.jpg`, type: 'jpeg', quality: 88 }); const s = await p.evaluate(() => { const s = window.world.stats(); return `${s.p50.toFixed(1)} 毫秒 P95 ${s.p95.toFixed(1)} 三角 ${(s.tris / 1e4).toFixed(0)} 万`; }); console.log(v.n, ((Date.now() - t) / 1000).toFixed(1) + ' 秒', s);
  }
  if (errs.length) console.log('错误', errs.length, [...new Set(errs)].slice(0, 6));
} finally { await b.close(); }
