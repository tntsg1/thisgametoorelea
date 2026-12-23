// 帧时间测试：在独立的隐藏浏览器里飞固定航线，报 P50/P95/P99、绘制调用、三角形和显卡分段耗时。
// 必须经资源守卫启动：python <资源守卫 run_limited.py> --report r.json --output r.log -- node build/bench.mjs --url=http://localhost:5181/
// --free 关掉垂直同步，看余量；--size=2560x1080；--seg=down,up,low,sea,still 只跑其中几段；--quality=high
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const arg = (n, d) => { const a = process.argv.find(x => x === '--' + n || x.startsWith('--' + n + '=')); return a ? (a.includes('=') ? a.slice(a.indexOf('=') + 1) : true) : d; };
const [W, H] = String(arg('size', '2560x1080')).split('x').map(Number), url = arg('url', 'http://localhost:5180/'), segs = String(arg('seg', 'down,up,low,sea,still')).split(',');
const b = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', ...(arg('free') ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] });
try {
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); const errs = []; p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 200)); }); p.on('pageerror', e => errs.push(String(e).slice(0, 300)));
  await p.goto(url + (url.includes('?') ? '&' : '?') + 'bench'); await p.waitForFunction(() => window.dbg, null, { timeout: 60000 }); await p.waitForTimeout(2500);
  const cdp = arg('prof') ? await p.context().newCDPSession(p) : undefined; if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
  if (arg('mem')) { // --mem：逐个机位等载入完，报各进程私有内存、显存登记和脚本堆
    const { execFileSync } = await import('node:child_process'), sys = await b.newBrowserCDPSession();
    const procs = async () => { const { processInfo: q } = await sys.send('SystemInfo.getProcessInfo'), t = execFileSync('powershell', ['-NoProfile', '-Command', `Get-Process -Id ${q.map(x => x.id).join(',')} -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Id) $($_.PrivateMemorySize64)" }`], { encoding: 'utf8', windowsHide: true }), m = new Map(t.trim().split(/\r?\n/).map(l => l.split(' ').map(Number))), o = {}; let s = 0; for (const x of q) { const v = (m.get(x.id) ?? 0) / 1048576; o[x.type] = Math.round((o[x.type] ?? 0) + v); s += v; } return `合计 ${Math.round(s)} MB ${JSON.stringify(o)}`; };
    for (const v of String(arg('views', '太空:112,25,16000000,0;清泉市40公里:0/0,42000,62;清泉市3公里:0/0,3000,74;街道:-2500/9000,160,80;太空再看:112,25,16000000,0')).split(';')) {
      const [n, r] = v.split(':'), q = r.split(','), t = q[0].includes('/') ? { siteKey: 'qingquan:', x: +q[0].split('/')[0], z: +q[0].split('/')[1], distance: +q[1], tilt: +q[2] } : { lon: +q[0], lat: +q[1], distance: +q[2], tilt: +q[3] };
      const s = await p.evaluate(async t => { await world.flyTo({ ...t, seconds: 1.5 }); const a = performance.now(); let calm = 0; while (performance.now() - a < 16000 && calm < 8) { await new Promise(r => setTimeout(r, 200)); calm = dbg.ground.settled && !world.jobs.pending ? calm + 1 : 0; } const s = world.stats(), M = x => Math.round(x / 1048576); return `显存登记 ${M(s.bytes)} MB（最高 ${M(s.peakBytes)}，地面 ${M(s.groundBytes)}），脚本堆 ${M(performance.memory.usedJSHeapSize)} MB，程序 ${s.programs}，地块 ${s.tiles}/用 ${s.used}，道路层 ${s.overlays}，调用 ${s.calls}，三角 ${(s.tris / 1e6).toFixed(2)}M\n   ` + dbg.vram.list().slice(0, 14).join('\n   '); }, t); console.log(n, await procs(), '\n  ', s);
    } console.log('错误', errs.length, errs.slice(0, 4).join('\n')); throw 0;
  }
  if (arg('run')) { console.log(await p.evaluate(await readFile(String(arg('run')), 'utf8'))); throw 0; } // --run=脚本：在页面里执行一段测量脚本
  if (arg('cost')) { // --cost：固定机位，逐项关掉部件看整帧耗时差（同步等待显卡，不是帧率）
    const r = await p.evaluate(async views => {
      const D = Math.PI / 180, w = dbg.world, o = w.site('qingquan:').toLL(0, 0), out = [], raf = () => new Promise(requestAnimationFrame), med = a => a.sort((x, y) => x - y)[a.length >> 1]; w.set({ hour: 10 });
      const gl = w.renderer.getContext(), px = new Uint8Array(4), done = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }, G = dbg.ground, S = dbg.post.scale;
      // 每个配置画 6 帧并等显卡做完，各配置轮流测 7 轮取中位数，互相之间受到的外部干扰相同
      const cfg = { 全部: [() => {}, () => {}], 半分辨率: [() => { dbg.post.scale = S / 2; }, () => { dbg.post.scale = S; }], 无地面: [() => { G.mesh.visible = false; }, () => { G.mesh.visible = true; }], 无水面: [() => { G.water.visible = false; }, () => { G.water.visible = true; }], 无阴影: [() => { dbg.shadows.enabled = false; }, () => { dbg.shadows.enabled = true; }], 无遮蔽: [() => { dbg.post.aoOn = false; }, () => { dbg.post.aoOn = true; }] };
      for (const [dist, tilt] of views) { const a = o.lat * D, b = o.lon * D, d = [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]; dbg.rig.set({ dir: d, h: Math.max(0, w.groundAt('qingquan:', 0, 0)), dist, tilt: tilt * D, heading: .5 }); const t = performance.now(); while (performance.now() - t < 6000 && !(performance.now() - t > 700 && dbg.ground.settled)) await raf();
        const T = {}; for (let r = 0; r < 7; r++) { for (const [k, [on, back]] of Object.entries(cfg)) { on(); dbg.tick(); done(); const a = performance.now(); for (let i = 0; i < 6; i++) dbg.tick(); done(); (T[k] ??= []).push((performance.now() - a) / 6); back(); } await raf(); }
        out.push(dist + ' 米  ' + Object.entries(T).map(([k, v]) => k + ' ' + med(v).toFixed(1)).join('  ') + '  地块 ' + G.stat.drawn + '  收敛 ' + G.settled); }
      return out;
    }, String(arg('views', '3e6:0,8e5:30,1e5:50,1e4:60,1e3:70,160:76')).split(',').map(v => v.split(':').map(Number))); console.log(r.join('\n')); throw 0;
  }
  const out = await p.evaluate(async ({ segs, quality }) => {
    const D = Math.PI / 180, dir = (lon, lat) => { const a = lat * D, o = lon * D, c = Math.cos(a); return [c * Math.sin(o), Math.sin(a), c * Math.cos(o)]; }, s = k => k * k * (3 - 2 * k), w = dbg.world; w.set({ hour: 10, quality }); const q = w.site('qingquan:').toLL(0, 0), R = {};
    const g = w.renderer.getContext(), ext = g.getExtension('WEBGL_debug_renderer_info');
    const h = d => Math.max(0, dbg.terrain.sample(d, 700, dbg.terrain.near(d, 0), {}, 4).h);
    const put = (lon, lat, dist, tilt, head) => { const d = dir(lon, lat); dbg.rig.set({ dir: d, h: h(d), dist, tilt: tilt * D, heading: head * D }); dbg.rig.collide(); };
    const path = {
      down: [14, k => put(q.lon, q.lat, Math.exp(Math.log(1.6e7) + (Math.log(120) - Math.log(1.6e7)) * s(k)), 72 * Math.min(1, s(k) * 1.2), 40 * k)], up: [9, k => put(q.lon, q.lat, Math.exp(Math.log(120) + (Math.log(1.6e7) - Math.log(120)) * s(k)), 72 * (1 - s(k)), 40)],
      low: [12, k => put(q.lon + k * .022, q.lat + k * .004, 160, 76, 70 + 25 * Math.sin(k * 6))], sea: [7, k => put(124 + k * .02, 30, 260, 74, 60 + 30 * k)], still: [4, () => put(q.lon, q.lat, 400, 65, 30)],
    };
    for (const n of segs) { const [T, f] = path[n]; f(0); const wait = performance.now(); while (n !== 'up' && performance.now() - wait < (n === 'down' ? 1500 : 5000) && !(performance.now() - wait > 800 && dbg.ground.settled)) await new Promise(requestAnimationFrame);
      for (const k in dbg.gpu.ms) delete dbg.gpu.ms[k]; dbg.stats(); const t0 = await new Promise(requestAnimationFrame), dt = []; let last = t0, calls = 0, tris = 0, tiles = 0, cpu = 0, m = 0; const gp = {}, slow = []; let np = w.renderer.info.programs.length; for (;;) { const t = await new Promise(requestAnimationFrame), k = (t - t0) / 1e3 / T; dt.push(t - last); { const q = w.renderer.info.programs; if (t - last > 33.4) slow.push([Math.round(t - last), '高度 ' + Math.round(dbg.rig.agl), ...q.slice(np).map(x => '新着色器 ' + (x.name || x.id))]); np = q.length; } last = t; if (k >= 1) break; f(k); const a = performance.now(); void a; const i = w.renderer.info.render; calls = Math.max(calls, i.calls); tris = Math.max(tris, i.triangles); tiles = Math.max(tiles, dbg.ground.stat.drawn); if (++m % 20 === 0) { const z = dbg.stats(); cpu = Math.max(cpu, z.cpuMs); for (const e in dbg.gpu.ms) (gp[e] ??= []).push(dbg.gpu.ms[e]); } }
      dt.sort((a, b) => a - b); const P = x => +dt[Math.min(dt.length - 1, dt.length * x | 0)].toFixed(1); if (slow.length) R[n + ' 卡顿'] = slow.slice(0, 8); R[n] = { frames: dt.length, fps: +(dt.length / T).toFixed(1), p50: P(.5), p95: P(.95), p99: P(.99), max: P(1), over33: dt.filter(x => x > 33.4).length, calls, tris: +(tris / 1e6).toFixed(2), tiles, cpuMs: +cpu.toFixed(2), gpu: Object.fromEntries(Object.entries(gp).map(([k, v]) => [k.slice(4), [+(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2), +Math.max(...v).toFixed(2)]])) }; }
    return { gpu: ext && g.getParameter(ext.UNMASKED_RENDERER_WEBGL), size: [w.renderer.domElement.width, w.renderer.domElement.height], scale: dbg.post.scale, heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576), texMB: Math.round(dbg.ground.stat.bytes / 1048576), R };
  }, { segs, quality: arg('quality', 'high') });
  console.log(out.gpu, out.size.join('x'), '渲染比例', out.scale, 'JS 堆', out.heapMB, 'MB 地形显存', out.texMB, 'MB'); for (const [k, v] of Object.entries(out.R)) console.log(k.padEnd(6), JSON.stringify(v)); if (errs.length) console.log('报错', errs.slice(0, 5));
  if (cdp) { // --prof：按函数统计主线程自身耗时和含子调用耗时
    const { profile: q } = await cdp.send('Profiler.stop'), T = new Map(), kids = new Map(q.nodes.map(n => [n.id, n])), self = new Map(); q.samples.forEach((s, i) => self.set(s, (self.get(s) ?? 0) + q.timeDeltas[i] / 1000)); const tot = {}, name = n => n.callFrame.functionName + ':' + (n.callFrame.lineNumber + 1), walk = (n, st) => { const k = name(n); let t = self.get(n.id) ?? 0; T.set(k, (T.get(k) ?? 0) + t); const seen = st.has(k); const s2 = new Set(st).add(k); for (const c of n.children ?? []) t += walk(kids.get(c), s2); if (!seen) tot[k] = (tot[k] ?? 0) + t; return t; }; walk(q.nodes[0], new Set());
    const fr = Object.values(out.R).reduce((a, v) => a + (v.frames ?? 0), 0), top = (o, n) => o.sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => k + ' ' + (v / fr).toFixed(3)).join(' | '); console.log('每帧自身毫秒', top([...T], 22)); console.log('每帧含子调用毫秒', top(Object.entries(tot), 34));
  }
  if (arg('shot')) await p.screenshot({ path: String(arg('shot')) });
} catch (e) { if (e !== 0) throw e; } finally { await b.close(); }
