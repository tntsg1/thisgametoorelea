// 逐个机位截图。机位写成 JSON 数组：[{"n":"名字","ll":[经度,纬度],"xz":[x,z],"dist":米,"tilt":度,"heading":度,"hour":时,"ch":章,"weather":"clear","js":"额外脚本","click":[x,y]}]
//   node tools/shot.mjs --url=http://localhost:5180/ --file=views.json [--size=2000x712] [--name=前缀]
// xz 是清泉市坐标系（'qingquan:'，末尾有冒号）里的米，别的城市加 "site":"bugela:"。没有显卡的机器（云端）加 --soft，用处理器渲染，浏览器取环境变量 CHROME_PATH 或 --chrome=路径：
//   node tools/shot.mjs --file=views.json --soft [--size=1000x356] [--quality=low] [--wait=180000] [--frames=12]
// 软件渲染时，等数据的阶段把画面临时缩小、每八帧才画一次、立刻清空上传队列，后台线程多开两个，到齐后恢复原画质再画几帧，成图不受影响。先跑一次 python tools/bake.py 会快很多。--weather 固定天气（自动天气每天不同，前后对比要固定）。
// --args="…" 完全自定浏览器参数；--wait 每个机位最多等多少毫秒；--frames 数据到齐后至少再画几帧（软件渲染一帧要几秒，按时间等不够）；--off=scenes,atlas 关掉部分模块。
// 每张图报耗时、帧时间、三角形和各进程内存（Linux 读 /proc 的实际占用）。显卡上下文丢失时写明是哪个机位、当时的数字，并以退出码 2 结束。
import { chromium } from 'playwright-core';
import { mkdir, readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
const arg = (n, d) => { const a = process.argv.find(x => x === '--' + n || x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) || true : d; };
const soft = !!arg('soft'), [W, H] = arg('size', soft ? '1000x356' : '2000x712').split('x').map(Number), V = JSON.parse(await readFile(arg('file'), 'utf8')), name = arg('name', 'v'), quality = arg('quality', soft ? 'low' : ''), weather = arg('weather', ''), wait = +arg('wait', soft ? 180000 : 30000), frames = +arg('frames', soft ? 12 : 0), slow = soft ? 600000 : 90000;
const GPU = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'], SOFT = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-watchdog'];
const exe = arg('chrome', soft ? process.env.CHROME_PATH : ''), own = arg('args'), off = arg('off'), url = arg('url', 'http://localhost:5180/') + (off ? '#off=' + off : '');
const b = await chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : { channel: 'chrome' }), args: own ? own.split(' ') : soft ? SOFT : GPU }); let lost = '';
const cdp = await b.newBrowserCDPSession(), mem = async () => { if (process.platform !== 'linux') return ''; const { processInfo: P } = await cdp.send('SystemInfo.getProcessInfo'), m = {}; for (const p of P) try { const kb = +/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${p.id}/status`, 'utf8'))[1]; m[p.type] = (m[p.type] ?? 0) + kb / 1024; } catch {} return '，内存 ' + Object.entries(m).filter(e => e[1] > 60).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' ') + ' MB'; };
try {
  await mkdir('shots', { recursive: true }); const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, reducedMotion: 'reduce' }), errs = []; p.setDefaultTimeout(slow); p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); }); p.on('crash', () => { lost ||= '页面崩溃'; });
  if (soft) await p.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 7 })); // 页面按处理器数开后台线程，云端只有 4 核会只开 2 个
  await p.addInitScript(() => addEventListener('webglcontextlost', e => { if (e.target.id === 'view') window.glLost = performance.now(); }, true));
  const t0 = Date.now(); await p.goto(url); await p.waitForFunction(() => window.glLost || window.world && !document.getElementById('boot'), null, { timeout: slow }); await p.evaluate(([quality, weather]) => { document.querySelector('.offer')?.remove(); window.world?.set({ ...(quality && { quality }), ...(weather && { weather }) }); }, [quality, weather]); console.log('启动', ((Date.now() - t0) / 1000).toFixed(1) + ' 秒' + await mem());
  for (const v of V) {
    const t = Date.now(), r = await p.evaluate(async ([v, wait, frames, soft]) => {
      const w = window.world, o = {}, frame = () => new Promise(r => requestAnimationFrame(r)); if (v.hour !== undefined) o.hour = v.hour; if (v.ch !== undefined) w.setChapter(v.ch); if (v.weather) o.weather = v.weather; if (Object.keys(o).length) w.set(o);
      const q = v.ll ? { lon: v.ll[0], lat: v.ll[1] } : v.xz ? { siteKey: v.site ?? 'qingquan:', x: v.xz[0], z: v.xz[1], y: v.y } : undefined; if (q) await w.flyTo({ ...q, distance: v.dist, tilt: v.tilt ?? 0, heading: v.heading ?? 0, seconds: .01 }); if (v.js) await (0, eval)(`(async()=>{${v.js}})()`);
      const g = soft ? window.dbg : undefined, scale = g?.post.scale; if (g) { g.post.scale = .12; g.weather.first = true; if (!g.skip) { const R = g.renderer, draw = R.renderBufferDirect; g.skip = { on: false }; R.renderBufferDirect = (...a) => { if (!(g.skip.on && g.gate.on && g.gate.frame % 8)) draw(...a); }; } g.skip.on = true; }
      const s = performance.now(); let calm = 0; while (performance.now() - s < (v.wait ?? wait) && calm < 6 && !window.glLost) { if (g) for (const e = performance.now() + 250; performance.now() < e;) { await frame(); g.pool.flush(100); } else { await new Promise(r => setTimeout(r, 250)); if (frames) await frame(); } const z = w.stats(); calm = !z.pending && !z.inflight ? calm + 1 : 0; }
      const late = calm < 6; if (g) { g.skip.on = false; g.post.scale = scale; g.post.cut(); g.clouds.cut(); g.shadows.invalidate(); /* 地块刚换细时阴影图还是旧地形的，会留下大片黑影 */ g.times.length = 0; } await new Promise(r => setTimeout(r, 1200)); for (let i = 0; i < frames && !window.glLost; i++) await frame(); return { late, lost: window.glLost };
    }, [v, wait, frames, soft]);
    if (v.click) { await p.mouse.click(...v.click); await p.waitForTimeout(1500); }
    if (r.lost) lost = `机位 ${v.n}`; else await p.screenshot({ path: `shots/${name}_${v.n}.jpg`, type: 'jpeg', quality: 88 });
    const s = await p.evaluate(() => { const s = window.world.stats(); return `${s.p50.toFixed(1)} 毫秒 P95 ${s.p95.toFixed(1)} 三角 ${(s.tris / 1e4).toFixed(0)} 万，显存记账 ${(s.bytes / 1e6).toFixed(0)} MB，脚本堆 ${(performance.memory.usedJSHeapSize / 1e6).toFixed(0)} MB`; }); console.log(v.n, ((Date.now() - t) / 1000).toFixed(1) + ' 秒', s + await mem(), r.late ? '（没等到数据到齐）' : ''); if (lost) break;
  }
  if (errs.length) console.log('错误', errs.length, [...new Set(errs)].slice(0, 6));
} finally { await b.close(); }
if (lost) { console.log('WebGL 上下文丢失：' + lost); process.exit(2); }
