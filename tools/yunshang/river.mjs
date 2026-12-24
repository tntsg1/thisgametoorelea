// 把云上市的江写进 world/rivers.json（id 是 yunshang），并用引擎的取样函数检查从头到尾有没有断。
//   node tools/yunshang/river.mjs [--warp=1] [--check] [--png=输出.png] [--at=中心x,中心z,半幅米]
// 什么时候要重跑：改了 sites/yunshang/plan.ts 的 COURSE；或者这一带有了精细地形。
// 引擎查河网以前先把坐标扭曲一次，所以写进去的点要按同样的办法换算。扭曲的力度：没有精细地形的地方是 1（默认），
// 有精细地形的省里减半，等于 src/shared/terrain.ts 的 WARP_IN，那时候加 --warp=0.5。力度写错，江会在场地边上错开几百米，--check 会报出来。
// --check 只检查、不改文件。--png 画一张俯视水面图：蓝是水，发灰的一圈是场地和外面地形的过渡带。
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const arg = (n, d) => { const a = process.argv.find(x => x === '--' + n || x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) || true : d; }, FILE = 'world/rivers.json', dir = `dist/ysriver-${process.pid}`; mkdirSync(dir, { recursive: true });
try {
  await build({ stdin: { contents: `export { Terrain, decodeHeights, prominence, warpLL, waterTop } from './src/shared/terrain.ts'; export { site } from './src/shared/geo.ts'; export { Rivers, buildRivers, decodeStreams } from './src/shared/water.ts'; export { patches } from './src/scenes/city/town.ts'; export { resample } from './src/scenes/city/roads.ts'; export { RIVER, RIVER_HW, LV, SITE, weightAt } from './src/scenes/city/sites/yunshang/plan.ts'; export { png } from './tools/png.ts';`, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: dir + '/lib.mjs', logLevel: 'error', loader: { '.glsl': 'text' } });
  const L = await import(pathToFileURL(dir + '/lib.mjs').href), f = L.site(L.SITE), all = JSON.parse(readFileSync(FILE, 'utf8')), r5 = v => Math.round(v * 1e5) / 1e5;
  if (!arg('check')) {
    // 扭曲里最细的一层波长四百多米，点距取 100 米才跟得上；水位写成想要的水位加 1.5 米（buildRivers 会减掉）
    const q = L.resample(L.RIVER, 100).map(k => k.p), warp = +arg('warp', 1), N = 40, hw = Array.from({ length: N + 1 }, (_, i) => Math.round(L.RIVER_HW[Math.round(i / N * (L.RIVER_HW.length - 1))]));
    const r = { id: 'yunshang', width: 3, hw, inBook: false, pts: q.map(p => L.warpLL(f.dir(p[0], p[1]), warp).map(r5)), lv: q.map(() => L.LV + 1.5) }, i = all.findIndex(k => k.id === r.id); if (i < 0) all.push(r); else all[i] = r;
    writeFileSync(FILE, JSON.stringify(all)); console.log(`写好 ${FILE}：yunshang ${q.length} 点，半宽 ${Math.min(...hw)}–${Math.max(...hw)} 米，扭曲力度 ${warp}`);
  }
  const raw = n => { const b = readFileSync(`assets/earth/${n}.bin`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, read = n => L.decodeHeights(raw(n));
  const t = new L.Terrain(...await Promise.all([read('height_lo'), read('height_hi')]), L.patches); t.rivers = new L.Rivers(L.buildRivers(all, (a, b) => t.raw(a, b), await L.decodeStreams(raw('streams')))); t.pv = await read('province'); t.tp = L.prominence(t.pv);
  const g = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 }, wet = (x, z, d) => { const v = f.dir(x, z); t.sample(v, 1, t.near(v, .001), g, d); return L.waterTop(g) > g.h; };
  // 沿江每 60 米取一个断面，量中线两侧连续有水的宽度，应当接近半宽。江心洲那一段中线上本来就没有水
  let dry = 0, thin = 0, k = 0; const P = L.resample(L.RIVER, 60), bad = []; for (const q of P) { const i = Math.round(k++ / P.length * (L.RIVER_HW.length - 1)), H = L.RIVER_HW[i], n = [Math.cos(q.a ?? 0), Math.sin(q.a ?? 0)]; let c = 0, m = 0; const a = P[Math.max(0, k - 3)].p, b = P[Math.min(P.length - 1, k + 1)].p, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; n[0] = -(b[1] - a[1]) / l; n[1] = (b[0] - a[0]) / l; for (let s = -.8; s <= .81; s += .2) { m++; if (wet(q.p[0] + n[0] * H * s, q.p[1] + n[1] * H * s, 30)) c++; } if (!c) dry++; if (c < m - 2) { thin++; bad.push(`${Math.round(q.p[0])},${Math.round(q.p[1])} 有水 ${c}/${m} 场地权重 ${L.weightAt(q.p[0], q.p[1]).toFixed(2)}`); } }
  console.log(`沿江 ${P.length} 个断面：完全没水 ${dry} 个，明显变窄 ${thin} 个`); for (const s of bad.filter((_, i) => i % Math.ceil(bad.length / 20) === 0)) console.log('  ' + s);
  const out = arg('png'); if (out) { const [cx, cz, half] = String(arg('at', '-18000,7000,9000')).split(',').map(Number), N = 600, px = new Uint8Array(N * N * 3); let i = 0; for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const x = cx + (a / N - .5) * 2 * half, z = cz + (b / N - .5) * 2 * half, w = wet(x, z, 60), e = L.weightAt(x, z), y = Math.max(0, Math.min(1, g.h / 14)); px[i++] = w ? 30 : 90 + 130 * y; px[i++] = w ? 100 : 120 + 100 * y; px[i++] = w ? 200 : 80 + 90 * y + (e > 0 && e < 1 ? 40 : 0); } writeFileSync(out, L.png(px, N, N)); console.log('水面图', out); }
  process.exitCode = dry ? 1 : 0;
} finally { rmSync(dir, { recursive: true, force: true }); }
