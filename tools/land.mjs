// 常驻的截图服务，给没有显卡的机器反复看同一批机位用：浏览器和页面一直开着，省掉每次半分多钟的启动。
//   node build/build.mjs --serve &   node tools/land.mjs --serve &        开服务，端口 5190
//   node tools/land.mjs --reload                                         代码改过以后重新载入页面
//   node tools/land.mjs --file=views.json [--name=前缀] [--size=1280x720] [--frames=10] [--quality=high]
// 机位格式与 shot.mjs 相同：{"n","ll":[经,纬] 或 "xz":[x,z] 或 "site":"键","dist","tilt","heading","hour","ch","weather","js"}
// 等数据时画布缩到 192×108，地块照常按镜头加载，软件渲染的时间都留给后台线程；数据到齐才放大，连画 frames 帧让时间抗锯齿收敛。
// 关掉哪些模块由 --off 决定，默认只留地面（scenes 也关掉时城市不出现，野外快很多）。
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
const arg = (n, d) => { const a = process.argv.find(x => x === '--' + n || x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) || true : d; }, PORT = +arg('port', 5190);
if (!arg('serve')) {
  const q = arg('reload') ? { cmd: 'reload', off: arg('off') } : arg('stop') ? { cmd: 'stop' } : arg('eval') ? { cmd: 'eval', js: arg('eval') } : { cmd: 'shots', views: JSON.parse(await readFile(arg('file'), 'utf8')).filter(v => !arg('only') || String(arg('only')).split(',').some(o => v.n.includes(o))), name: arg('name', 'v'), size: arg('size', '1280x720'), frames: +arg('frames', 10), quality: arg('quality', 'medium'), wait: +arg('wait', 90000) };
  const r = await fetch(`http://127.0.0.1:${PORT}/`, { method: 'POST', body: JSON.stringify(q) }), rd = r.body.getReader(), dec = new TextDecoder(); for (;;) { const { done, value } = await rd.read(); if (done) break; process.stdout.write(dec.decode(value)); } process.exit(0);
}
const url = arg('url', 'http://localhost:5180/'); let off = arg('off', 'atlas,ui,audio,gallery,vaults,space,scenes');
const b = await chromium.launch({ headless: true, executablePath: arg('chrome', process.env.CHROME_PATH || '/opt/pw-browsers/chromium'), args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-watchdog'] });
let p, errs = [];
const open = async () => {
  await p?.close(); errs = []; p = await b.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1, reducedMotion: 'reduce' }); p.setDefaultTimeout(240000); p.on('pageerror', e => errs.push(String(e).slice(0, 600))); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 1200)); });
  // 不出图时扣住动画帧，省得软件渲染一直占着处理器
  await p.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); let q = []; window.__hold = false; window.requestAnimationFrame = f => window.__hold ? (q.push(f), 0) : raf(f); window.__run = on => { window.__hold = !on; if (on) { const a = q; q = []; a.forEach(f => raf(f)); } }; });
  const t = Date.now(); await p.goto(`${url}?t=${t}#off=${off}`); await p.waitForFunction(() => window.world && !document.getElementById('boot') || /启动失败/.test(document.body.textContent), null, { timeout: 240000 }); await p.evaluate(() => { document.querySelector('.offer')?.remove(); window.world?.set({ quality: 'medium' }); dbg.scaler.on = false; dbg.ground.K = 2.1; }); await p.evaluate(() => __run(false)); return ((Date.now() - t) / 1000).toFixed(1);
};
const shots = async (q, say) => {
  const [W, H] = q.size.split('x').map(Number); await mkdir('shots', { recursive: true }); await p.evaluate(() => __run(true));
  for (const v of q.views) {
    if (q.gone) break; // 客户端已经断开，不再白画
    const t = Date.now(); await p.setViewportSize({ width: 192, height: 108 });
    const r = await p.evaluate(async ([v, q]) => {
      const w = window.world, frame = () => new Promise(r => requestAnimationFrame(r)); w.set({ hour: v.hour ?? 15, weather: v.weather ?? 'clear', quality: v.quality ?? q.quality }); dbg.scaler.on = false; if (v.ch !== undefined) w.setChapter(v.ch);
      const f = v.ll ? { lon: v.ll[0], lat: v.ll[1] } : { siteKey: v.site ?? 'qingquan:', x: v.xz[0], z: v.xz[1], y: v.y }; await w.flyTo({ ...f, distance: v.dist, tilt: v.tilt ?? 0, heading: v.heading ?? 0, seconds: .01 }); if (v.js) await (0, eval)(`(async()=>{${v.js}})()`);
      // 等数据期间不真正绘制，只跑选地块和上传；画过几帧让大气查找表先就位，等完再让植被图和阴影重画
      // 软件渲染一帧要两三秒，风和水按真实时间走会在多帧累积里拖成横条；改成每帧固定走六十分之一秒，和真机一样
      const T = dbg.ground.uniforms.uTime; if (T && !T.fix) { let n = 0; T.fix = true; Object.defineProperty(T, 'value', { get: () => 100 + n / 60, set: () => { n++; } }); }
      for (let i = 0; i < 3; i++) await frame(); const R = dbg.renderer, draw = R.render; R.render = () => {}; const s = performance.now(); let calm = 0, fr = 0; /* 城市判断自己有没有被山挡住要连着采四十八帧，跑不够就会把看不见的楼也算进三角形 */
      try { while (performance.now() - s < q.wait && (calm < 5 || fr < 60)) { await frame(); fr++; const z = w.stats(); calm = !z.pending && !z.inflight && !z.wanted ? calm + 1 : 0; } } finally { R.render = draw; }
      const V = dbg.veg; V.fc = [1e9, 0]; V.nc = [1e9, 0]; V.wc = [1e9, 0]; V.slice = -1; V.ver = V.nver = -1; dbg.shadows.invalidate(); dbg.post.cut(); return { late: calm < 5, ms: performance.now() - s };
    }, [v, q]); const t1 = Date.now();
    await p.setViewportSize({ width: W, height: H }); const s = await p.evaluate(async n => { const frame = () => new Promise(r => requestAnimationFrame(r)); await frame(); await frame(); const w = window.world; for (let i = 0, c = 0; i < 60 && c < 3; i++) { await frame(); const z = w.stats(); c = !z.pending && !z.inflight ? c + 1 : 0; } for (let i = 0; i < n; i++) await frame(); const s = w.stats(), g = dbg.ground.stat, c = w.camera; return `调用 ${s.mainCalls} 三角 ${(s.mainTris / 1e4).toFixed(0)} 万 地块 ${g.drawn} 帧 ${s.p50.toFixed(0)} 毫秒 显存 ${(s.bytes / 1e6).toFixed(0)} MB 离地 ${c.agl.toFixed(0)} 米`; }, v.frames ?? q.frames);
    await p.screenshot({ path: `shots/${q.name}_${v.n}.jpg`, type: 'jpeg', quality: 90 }); say(`${v.n} 数据 ${((t1 - t) / 1000).toFixed(1)} 秒${r.late ? '（没到齐）' : ''}，出图 ${((Date.now() - t1) / 1000).toFixed(1)} 秒，${s}\n`);
  }
  await p.evaluate(() => __run(false));
  if (errs.length) { say('错误 ' + errs.length + '\n' + [...new Set(errs)].slice(0, 5).join('\n') + '\n'); errs = []; }
};
let line = open().then(t => console.log('启动 ' + t + ' 秒'), e => console.log(String(e)));
createServer((req, res) => { let s = ''; req.on('data', c => s += c); req.on('end', () => { res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }); const q = JSON.parse(s), say = x => res.write(x); res.on('close', () => { q.gone = true; });
  line = line.then(async () => { try { if (q.cmd === 'stop') { res.end(); await b.close(); process.exit(0); } if (q.cmd === 'reload') { if (q.off !== undefined) off = q.off === true ? '' : q.off; say(`启动 ${await open()} 秒\n` + errs.slice(0, 4).join('\n')); } else if (q.cmd === 'eval') say(JSON.stringify(await p.evaluate(q.js), null, 1) + '\n'); else await shots(q, say); } catch (e) { say('失败 ' + String(e).slice(0, 1500) + '\n' + errs.slice(0, 4).join('\n') + '\n'); } res.end(); }); }); }).listen(PORT, '127.0.0.1');
