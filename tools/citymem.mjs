// 城市后台线程的内存测量，只用 Node，不用浏览器：起三个线程，像真实页面那样派活，依次生成 42 公里、10 公里、3 公里、街道四个视角要的楼群区块和地面贴图。
//   node tools/citymem.mjs [--at=x,z,距离,朝向（把街道视角挪到别处）] [--ch=630] [--views=42公里,街道] [--threads=3] [--no-tiles] [--save=a.json] [--same=a.json] [--slow]
// 每个视角报：各线程生成过程中的峰值（含还没回收的垃圾）、回收后仍被占住的部分，都拆成“堆”和“数组”。
// --stage 改测打开图鉴前后：真的跑一遍 stream.ts 的加载和收缩（不开浏览器，网格只建对象），报城市几何占多少、收缩后还剩几块、回到地图后几帧内有没有空白。
// --save 记下每个区块产物和每张地面贴图画法的校验值，--same 拿来比对：改内存以后必须全部相同，画面内容才没有减少。
// 与浏览器的差别：画布是空壳（浏览器里画布和 Path2D 的内存不在脚本堆里）；没有高程和河道数据（引擎的，每块随请求附带）。
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const arg = (n, d) => { const a = process.argv.find(x => x === '--' + n || x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) || true : d; }, MB = v => (v / 1e6).toFixed(0).padStart(4), OUT = isMainThread ? resolve('dist', 'citymem-' + process.pid) : workerData.out;

if (!isMainThread) await work(); else if (arg('stage')) await stage(); else await main();

async function main() {
  mkdirSync(OUT, { recursive: true });
  await build({ stdin: { contents: `export { tasks } from './src/engine/tasks.ts'; export { cityTasks, NEAR, SIZE, LOD, chunk } from './src/scenes/city/chunk.ts'; export { town } from './src/scenes/city/town.ts'; export { SITES } from './src/scenes/city/sites/index.ts'; export { site, R } from './src/shared/geo.ts'; export { FACES } from './src/engine/cube.ts'; export { overlays } from './src/scenes/ground.ts';`, resolveDir: resolve('.'), loader: 'ts' }, outfile: join(OUT, 'lib.mjs'), bundle: true, minify: !arg('alloc'), charset: 'ascii', platform: 'node', format: 'esm', target: 'node22', loader: { '.glsl': 'text' }, external: ['node:*'], logLevel: 'error' });
  stubs(); const L = await import(pathToFileURL(join(OUT, 'lib.mjs')).href + '?' + Date.now()), ch = +arg('ch', 630), SID = arg('site', 'qingquan'), DEF = L.SITES.find(d => d.id === SID); if (!DEF) throw new Error('没有登记的场地 ' + SID); const groundY = (x, z) => L.town(SID).y(x, z), f = L.site(DEF.siteKey), src = readFileSync('src/scenes/city/stream.ts', 'utf8'), NEAR = L.NEAR, HOLD = JSON.parse(/HOLD = (\[[^\]]+\])/.exec(src)[1]), LAST = L.SIZE.length - 1;
  // 机位：镜头对准的地面点、距离、倾角（0 为正下方）、朝向（0 为北，顺时针）
  const [CX, CZ] = L.town(SID).s.center, VIEWS = SID !== 'qingquan' ? { '42公里': [CX, CZ, 42000, 62, 20], '10公里': [CX, CZ, 10000, 62, 20], '3公里': [CX, CZ, 3600, 74, 160], '街道': [CX, CZ, 160, 80, 170] } : { '42公里': [0, 0, 42000, 62, 20], '10公里': [4000, 9000, 10000, 62, 20], '3公里': [-2500, 12500, 3600, 74, 160], '街道': [-2500, 9000, 160, 80, 170] }, at = arg('at')?.split(',').map(Number), only = arg('views'), D = Math.PI / 180; if (at) VIEWS['街道'] = [at[0], at[1], at[2] ?? 160, 70, at[3] ?? 170];
  const Y0 = groundY(CX, CZ); const camera = ([x, z, d, t, h]) => { const F = [Math.sin(h * D) * Math.sin(t * D), -Math.cos(t * D), -Math.cos(h * D) * Math.sin(t * D)]; return { p: [x - F[0] * d, groundY(x, z) - F[1] * d, z - F[2] * d], F }; };
  /** 与 stream.ts 的 plan() 同一套规则：该显示的那一级，加上没到齐时占位的两级；按画面里占的大小排先后 */
  const chunks = ({ p, F }) => {
    const out = [], S0 = L.SIZE[0], [x0, z0, x1, z1] = DEF.bounds, visit = (lv, i, j) => {
      const S = L.SIZE[lv], X = i * S, Z = j * S, dx = Math.max(X - p[0], p[0] - X - S, 0), dz = Math.max(Z - p[2], p[2] - Z - S, 0), dy = Math.max(0, p[1] - groundY(X + S / 2, Z + S / 2) - 60), d = Math.hypot(dx, dy, dz), sub = lv < LAST && d < NEAR[lv];
      const back = (X + S / 2 - p[0]) * F[0] + (Z + S / 2 - p[2]) * F[2] - p[1] * F[1] < -S * .75; if (!sub || HOLD.includes(lv)) out.push({ task: 'scenes:chunk', q: SID === 'qingquan' ? { lv, i, j, ch } : { site: SID, lv, i, j, ch }, pri: 1000 + 44 + 6 * Math.log2(S / (d + S * .25)) - (back ? 14 : 0) }); if (sub) for (let k = 0; k < 4; k++) visit(lv + 1, i * 2 + k % 2, j * 2 + (k >> 1)); };
    for (let i = Math.floor(x0 / S0); i * S0 < x1; i++) for (let j = Math.floor(z0 / S0); j * S0 < z1; j++) visit(0, i, j); return out;
  };
  /** 会画城市图层的地块：镜头离地块小于 2.1 倍边长就细分，镜头背后的只留一半精度 */
  const tiles = ({ p, F }) => {
    const out = [], b = DEF.bounds, seen = new Set(), visit = (face, l, x, y) => {
      const du = 2 / 2 ** l, [n, a, c] = L.FACES[face], u = -1 + (x + .5) * du, v = -1 + (y + .5) * du, w = n.map((e, i) => e + a[i] * u + c[i] * v), k = Math.hypot(...w), q = f.toLocal(w.map(e => e / k * (L.R + Y0))), size = L.R * du * .8, r = size * .7; if (l > 5 && (Number.isNaN(q[0]) || q[0] + r < b[0] || q[0] - r > b[2] || q[2] + r < b[1] || q[2] - r > b[3])) return;
      if (l > 5) { const d = Math.max(0, Math.hypot(q[0] - p[0], p[1] - Y0, q[2] - p[2]) - r), front = ((q[0] - p[0]) * F[0] + (q[1] - p[1]) * F[1] + (q[2] - p[2]) * F[2]) > -r, K = front ? 2.1 : 1.05; if (size * 1.25 < 4e5) out.push({ task: 'earth:tile', q: { face, level: l, x, y, chapter: ch }, pri: l < 12 ? 100 : 52 }); if (l >= 18 || d >= K * size) return; }
      for (let i = 0; i < 4; i++) visit(face, l + 1, x * 2 + (i & 1), y * 2 + (i >> 1)); };
    const o = f.dir((b[0] + b[2]) / 2, (b[1] + b[3]) / 2), face = L.FACES.reduce((m, [n], i) => n[0] * o[0] + n[1] * o[1] + n[2] * o[2] > m[0] ? [n[0] * o[0] + n[1] * o[1] + n[2] * o[2], i] : m, [-1, 0])[1], [n, a, c] = L.FACES[face], k = o[0] * n[0] + o[1] * n[1] + o[2] * n[2], u = (o[0] * a[0] + o[1] * a[1] + o[2] * a[2]) / k, v = (o[0] * c[0] + o[1] * c[1] + o[2] * c[2]) / k;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const x = Math.floor((u + 1) * 32) + i, y = Math.floor((v + 1) * 32) + j; if (x >= 0 && y >= 0 && x < 64 && y < 64 && !seen.has(x * 64 + y)) { seen.add(x * 64 + y); visit(face, 6, x, y); } } return out;
  };

  const N = +arg('threads', 3), W = Array.from({ length: N }, () => ({ w: new Worker(new URL(import.meta.url), { workerData: { out: OUT, hash: !!(arg('save') || arg('same')), slow: !!arg('slow') }, argv: process.argv.slice(2) }), peak: [0, 0, 0], ms: 0 })), sums = {}, done = new Set();
  const call = (t, m) => new Promise((ok, no) => { t.w.once('message', r => r.error ? no(new Error(r.error)) : ok(r)); t.w.postMessage(m); });
  await Promise.all(W.map(t => call(t, { task: 'init' }))); let on = false, all = [0, 0, 0];
  /* 22.16 以前的 Node 不能从外面读线程的堆，退一步：每块算完由线程自己报一次。算到一半的尖峰看不见，数字偏低 */ const OWN = typeof W[0].w.getHeapStatistics === 'function'; if (!OWN) console.log('（这个 Node 读不到线程算到一半的内存，下面的峰值是每块算完那一刻的，偏低）');
  const watch = (async () => { for (;;) { await new Promise(r => setTimeout(r, 4)); if (on === undefined) return; if (on && OWN) await Promise.all(W.map(async t => { const s = await t.w.getHeapStatistics(), h = s.used_heap_size, e = s.external_memory; if (h + e > t.peak[0] + t.peak[1]) { t.peak = [h, e]; t.on = t.cur; } })); } })();
  const show = a => a.map(([h, e]) => `${MB(h + e)}（堆${MB(h)} + 数组${MB(e)}）`).join('  ');
  console.log(`章 ${ch}，${N} 个线程，单位 MB。空载回收后：` + show((await Promise.all(W.map(t => call(t, { task: 'gc' })))).map(r => r.mem)));
  for (const [name, v] of Object.entries(VIEWS)) {
    if (only && !String(only).split(',').includes(name)) continue; const cam = camera(v), Q = [...chunks(cam), ...(arg('no-tiles') ? [] : tiles(cam))].filter(q => { const k = q.task + JSON.stringify(q.q); if (done.has(k)) return false; done.add(k); return true; }).sort((a, b) => b.pri - a.pri), nc = Q.filter(q => q.task === 'scenes:chunk').length, nt = Q.length - nc, t0 = performance.now(); let bytes = 0, tris = 0, boxes = 0, worst = 0, slow = '';
    for (const t of W) { t.peak = [0, 0]; t.live = [0, 0]; t.ms = 0; } on = true;
    await Promise.all(W.map(async t => { while (Q.length) { const q = Q.shift(); t.cur = q; const r = await call(t, q); if (!OWN && r.top[0] + r.top[1] > t.peak[0] + t.peak[1]) { t.peak = r.top; t.on = q; } bytes += r.bytes; tris += r.tris; boxes += r.boxes; t.ms += r.ms; if (r.ms > worst) { worst = r.ms; slow = JSON.stringify(q.q); } if (r.live && r.live[0] + r.live[1] > t.live[0] + t.live[1]) { t.live = r.live; t.at = JSON.stringify(q.q); } if (r.sum) sums[q.task + JSON.stringify(q.q)] = r.sum; } })); on = false; const rest = await Promise.all(W.map(t => call(t, { task: 'gc' })));
    console.log(`\n${name}：楼群 ${nc} 块、地面 ${nt} 块，${((performance.now() - t0) / 1000).toFixed(1)} 秒；产物 ${MB(bytes).trim()} MB，三角 ${(tris / 1e4).toFixed(0)} 万，方块 ${(boxes / 1e4).toFixed(1)} 万个；最慢一块 ${worst.toFixed(0)} 毫秒 ${slow}`);
    console.log('  峰值    ' + show(W.map(t => t.peak)) + '  当时在算 ' + W.map(t => t.on ? `${t.on.task.slice(-5)} ${t.on.q.lv ?? t.on.q.level}` : '').join('、')); if (arg('slow')) console.log('  逐块回收后的最大值 ' + show(W.map(t => t.live)) + ' ' + W.map(t => t.at).join(' ')); console.log('  回收后  ' + show(rest.map(r => r.mem)));
    all = W.map((t, i) => t.peak[0] + t.peak[1] > (all[i]?.[0] ?? 0) + (all[i]?.[1] ?? 0) ? t.peak : all[i]);
  }
  on = undefined; await watch; if (arg('alloc')) console.log('\n第一个线程分配最多的函数（MB，含已回收）\n' + (await call(W[0], { task: 'alloc' })).top.join('\n')); console.log('\n全程峰值  ' + show(all)); await Promise.all(W.map(t => t.w.terminate())); rmSync(OUT, { recursive: true, force: true });
  if (arg('save')) writeFileSync(arg('save'), JSON.stringify(sums));
  if (arg('same')) { const A = JSON.parse(readFileSync(arg('same'), 'utf8')), K = Object.keys(sums), bad = K.filter(k => A[k] !== sums[k]); console.log(`与 ${arg('same')} 比对：${K.length} 块，${bad.length} 块不同${bad.length ? '：\n  ' + bad.slice(0, 12).map(k => `${k}  ${A[k]} → ${sums[k]}`).join('\n  ') : ''}`); if (bad.length) process.exitCode = 1; }
}

/** 打开图鉴前后各占多少。数字是要交给显卡的字节数，与浏览器里 stats().city.mb 同一口径 */
async function stage() {
  mkdirSync(OUT, { recursive: true }); await build({ stdin: { contents: `export { fake, settle } from './tests/scenes/fake.ts'; export { CityStream } from './src/scenes/city/stream.ts';`, resolveDir: resolve('.'), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', target: 'es2023', loader: { '.glsl': 'text' }, outfile: join(OUT, 'stage.mjs') });
  const L = await import(pathToFileURL(join(OUT, 'stage.mjs')).href), V = { '42公里': [0, 0, 42000, 62, 20], '10公里': [4000, 9000, 10000, 62, 20], '3公里': [-2500, 12500, 3600, 74, 160], '街道': [-2500, 9000, 160, 80, 170] }, only = arg('views');
  for (const [name, v] of Object.entries(V)) {
    if (only && !String(only).split(',').includes(name)) continue; const f = L.fake(), s = new L.CityStream(f.world), t0 = performance.now(), at = () => { const q = s.stats(); return `${String(q.mb).padStart(4)} MB（没在画的 ${q.spare}），${q.chunks} 块，在画 ${q.shown}`; }; f.look('qingquan', ...v); await L.settle(f, s);
    console.log(`\n${name}（加载 ${((performance.now() - t0) / 1000).toFixed(0)} 秒）\n  地图上        ${at()}`); s.trim(1); console.log(`  刚打开图鉴    ${at()}`); s.trim(2); console.log(`  停留 20 秒后  ${at()}`); const g = f.gen.length, k = await L.settle(f, s); console.log(`  回到地图补齐  ${at()}，重做 ${f.gen.length - g} 块、${k} 帧`); s.dispose();
  }
  rmSync(OUT, { recursive: true, force: true });
}

/** 浏览器才有的画布，用空壳代替：只让规划代码照常跑一遍。要比对时，把画了什么（坐标、颜色、先后）折进 INK */
let INK = 0; const f64 = new Float64Array(1), i32 = new Int32Array(f64.buffer);
function stubs(ink = false) {
  const nop = () => {}, num = v => { f64[0] = v; INK = Math.imul(INK ^ i32[0], 16777619); INK = Math.imul(INK ^ i32[1], 16777619); }, str = s => { for (let i = 0; i < s.length; i++) INK = Math.imul(INK ^ s.charCodeAt(i), 16777619); };
  const eat = (k, a) => { str(k); for (const v of a) if (typeof v === 'number') num(v); else if (typeof v === 'string') str(v); else if (Array.isArray(v)) v.forEach(num); else if (v instanceof Path2D) num(v.h); }, grad = { addColorStop: ink ? (...a) => eat('stop', a) : nop };
  globalThis.Path2D ??= ink ? class { h = 7; at(x, y) { const k = INK; INK = this.h; num(x); num(y); this.h = INK; INK = k; } moveTo(x, y) { this.at(x, y); } lineTo(x, y) { this.at(x, y); } quadraticCurveTo(a, b, x, y) { this.at(a, b); this.at(x, y); } closePath() {} } : class { moveTo() {} lineTo() {} quadraticCurveTo() {} closePath() {} };
  globalThis.OffscreenCanvas ??= class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return this.g ??= new Proxy({}, { get: (_, k) => k === 'createRadialGradient' ? () => grad : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(255) }) : ink ? (...a) => eat(k, a) : nop, set: (_, k, v) => { if (ink) eat(k, [v]); return true; } }); } };
}
async function work() {
  const { setFlagsFromString, getHeapStatistics } = await import('node:v8'), { runInNewContext } = await import('node:vm'); setFlagsFromString('--expose-gc'); const gc = runInNewContext('gc'); stubs(workerData.hash); const L = await import(pathToFileURL(join(OUT, 'lib.mjs')).href), T = { ...L.tasks, ...L.cityTasks };
  const mem = () => { gc(); gc(); const m = process.memoryUsage(); return [m.heapUsed, m.arrayBuffers]; }, fnv = bs => { let h = 2166136261; for (const b of bs) { const u = new Uint8Array(b), w = new Uint32Array(b.byteLength % 4 ? u.slice(0, b.byteLength & ~3).buffer : b); for (let i = 0; i < w.length; i++) h = Math.imul(h ^ w[i], 16777619); h = Math.imul(h ^ b.byteLength, 16777619); } return (h >>> 0).toString(36); };
  // --alloc：按函数统计分配了多少（含已经回收的），线程收工时打印前 25 名。--alloc=old 只算活过小回收、要等完整回收才归还的，峰值多半是它们撑起来的
  let prof; const alloc = arg('alloc'); if (alloc) { const { Session } = await import('node:inspector/promises'); prof = new Session(); prof.connect(); }
  parentPort.on('message', async m => {
    try {
      if (m.task === 'init') { await prof?.post('HeapProfiler.startSampling', { samplingInterval: 65536, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: alloc !== 'old' }); return parentPort.postMessage({}); }
      if (m.task === 'alloc') { const { profile } = await prof.post('HeapProfiler.stopSampling'), M = new Map(), line = f => `${f.functionName || '匿名'}:${f.lineNumber + 1}`, visit = (n, up) => { const k = line(n.callFrame) + ' ← ' + up; M.set(k, (M.get(k) ?? 0) + n.selfSize); for (const c of n.children) visit(c, line(n.callFrame)); }; visit(profile.head, ''); return parentPort.postMessage({ top: [...M].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${MB(v)}  ${k}`) }); } if (m.task === 'gc') return parentPort.postMessage({ mem: mem() });
      INK = 2166136261; const t0 = performance.now(), [r, tr = []] = await T[m.task](m.q), ms = performance.now() - t0, hs = getHeapStatistics(), z = { ms, top: [hs.used_heap_size, hs.external_memory], bytes: tr.reduce((s, b) => s + b.byteLength, 0), tris: ((r.geo?.idx.length ?? 0) + (r.leaf?.idx.length ?? 0)) / 3, boxes: r.box?.n ?? 0, sum: !workerData.hash ? undefined : m.task === 'scenes:chunk' ? fnv(tr) + '/' + r.n + '/' + [...r.at].sort((a, b) => a - b).join(',') : fnv(tr) + '/' + (INK >>> 0).toString(36) };
      parentPort.postMessage(z.sum !== undefined || workerData.slow ? { ...z, live: workerData.slow ? mem() : undefined } : z, tr);
    } catch (e) { parentPort.postMessage({ error: m.task + ' ' + JSON.stringify(m.q) + ' ' + (e.stack ?? e) }); }
  });
}
