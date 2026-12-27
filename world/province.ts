// 各省的精细高程和水系：用 ETOPO 2022 的 15 角秒真实高程做底（先跑 world/dem.py），再离线算一遍降雨侵蚀，让谷网连通、河水顺流而下。
// 每个省的范围、底图、文件名在 regions.ts；--p=yunjian 选省，默认河谷。有大片平原的省，平原上的水网和海岸另做（plain.ts、coast.ts），侵蚀只管丘陵。
// 没有裁好的底图时退回 1 角分的底图，四公里以下的起伏全靠侵蚀。
//   npx esbuild world/province.ts --bundle --platform=node --format=esm --outfile=assets_src/province.mjs && node --max-old-space-size=9000 assets_src/province.mjs [--p=hegu] [--k=300] [--out=assets/earth] [--png=shots]
// 写出高程（HGT1，带 scale；有湖的省多一份湖面）和河网（STR1：干支流折线，每点经度、纬度、水位、半宽）。
// 原则：山脊和谷地的位置保持真实，侵蚀只负责疏通和磨出更细的支谷；天水、黄河、长江按 rivers.json 的走向做侵蚀基准面。改了 edit.py 或 rivers.json 以后要重跑。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { decodeHeights, sampleGrid, type HeightGrid } from '../src/shared/terrain.ts';
import { D2R, R } from '../src/shared/geo.ts';
import { G, gnoise3 as gn, ihash, smooth, clamp } from '../src/shared/noise.ts';
import { halfOf } from '../src/shared/water.ts';
import rivers from './rivers.json';
import { RIVER } from '../src/scenes/city/plan.ts';
import { corridor, dry, setCity } from './corridor.ts';
import { blur, Grid, MY, png, upsample } from './kit.ts';
import { masks, plainNet, settle, sideArms, untangle, type Chan, type Main, type Mouth, type Source } from './plain.ts';
import { finish } from './coast.ts';
import { CITIES, inCities } from './cities.ts';
import { REGIONS } from './regions.ts';
import { putBack } from './keep.ts';
import { snap, write } from './write.ts';

const arg = (k: string, d: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const RG = REGIONS[arg('p', 'hegu')], PL = RG.plain, K = +arg('k', String(RG.k)), OUT = arg('out', 'assets/earth'), PNG = arg('png', ''), [b0, b1, b2, b3] = arg('box', RG.box.join(',')).split(',').map(Number), [c0, c1, c2, c3] = arg('box', '') ? [b0, b1, b2, b3] : RG.calc ?? RG.box, BOX = { lon0: c0 - RG.pad, lon1: c1 + RG.pad, lat0: c2 - RG.pad, lat1: c3 + RG.pad }; // --box 只用来小范围试参数
const t0 = Date.now(), log = (...a: unknown[]) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4) + 's', ...a);
const gnoise3 = (x: number, y: number, z: number) => { gn(x, y, z); return G.v; };
const buf = readFileSync('assets/earth/height_hi.bin'), hi: HeightGrid = await decodeHeights(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) as ArrayBuffer);

// 真实高程，加上 edit.py 在 1 角分底图上做过的改动（大裂谷）。两份数据同源，相减正好是改动量
const dem: HeightGrid | undefined = existsSync(`assets_src/${RG.dem}`) ? (() => { const b = readFileSync(`assets_src/${RG.dem}`), n = b.readUInt32LE(4), m = JSON.parse(b.subarray(8, 8 + n).toString()); return { ...m, data: new (m.float ? Float32Array : Int16Array)(b.buffer.slice(b.byteOffset + 8 + n, b.byteOffset + b.length) as ArrayBuffer), ox: 0, oy: 0, cw: m.w, ch: m.h, scale: m.scale ?? .25 }; })() : undefined;
if (dem) RG.shape?.(dem, log);
const edit = dem && !PL ? (() => { const k = 4, w = dem.w / k, h = dem.h / k, d = new Int16Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) t += dem.data[(y * k + j) * dem.w + x * k + i]; const lon = dem.lon0 + (x + .5) / 60, lat = dem.lat1 - (y + .5) / 60, e = lat > 44.95 ? 0 : sampleGrid(hi, lon, lat) - t / (k * k) * .25; d[y * w + x] = Math.abs(e) < 3 ? 0 : Math.round(e); } return { ...dem, w, h, cw: w, ch: h, data: d, scale: 1 } as HeightGrid; })() : undefined;
const real = (lon: number, lat: number): number => { if (!dem || lat > 44.98) return sampleGrid(hi, lon, lat); const v = sampleGrid(dem, lon, lat) + (edit ? sampleGrid(edit, lon, lat) : 0), k = smooth(44.6, 44.97, lat); return k > 0 ? v + (sampleGrid(hi, lon, lat) - v) * k : v; };

if (!PL) setCity(RIVER.filter((_, i) => i % 8 === 0).map(q => [q[0] / 1000, -q[1] / 1000])); const belt = PL ? (_a: number, _b: number, v: number) => v : corridor(real); // 南部平原带
const top = (lon: number, lat: number): number => belt(lon, lat, real(lon, lat));

// ── 干流：顺流水位 ──
const inBox = (x: number, y: number, m = 0) => x > BOX.lon0 - m && x < BOX.lon1 + m && y > BOX.lat0 - m && y < BOX.lat1 + m;
const riverSrc = arg('rivers', '') ? JSON.parse(readFileSync(arg('rivers', ''), 'utf8')) : rivers; // --rivers=别的河流表，试别的分支时用
function mains(): Main[] {
  const out: Main[] = [];
  for (const r of riverSrc as unknown as { id: string; width: number; pts: [number, number][]; lv?: (number | null)[]; even?: boolean }[]) {
    if (!r.pts.some(p => inBox(p[0], p[1]))) continue;
    let q = r.pts.map(p => [p[0], p[1]] as [number, number]); for (let k = 0; k < 3; k++) q = q.map((p, i) => i && i < q.length - 1 ? [p[0] * .5 + (q[i - 1][0] + q[i + 1][0]) * .25, p[1] * .5 + (q[i - 1][1] + q[i + 1][1]) * .25] : p);
    const m = q.map(p => { const k = 1 / Math.cos(p[1] * D2R); let v = sampleGrid(hi, p[0], p[1]); for (let a = 0; a < 6; a++) v = Math.min(v, sampleGrid(hi, p[0] + Math.sin(a) * .013 * k, p[1] + Math.cos(a) * .013)); return v; }), set = r.lv?.some(v => v != null) ? r.lv : undefined;
    // 与 buildRivers 同一套水位，接上行省外面的河段；再改成顺流不升
    let run = 1e9; const lv = m.map(v => { run = Math.min(run, v); return Math.max(run, v - 260); }); for (let k = 0; k < 4; k++) for (let i = 1, a = lv[0]; i < lv.length - 1; i++) { const b = lv[i]; lv[i] = b * .5 + (a + lv[i + 1]) * .25; a = b; }
    const n = q.length, hw = q.map((_, i) => halfOf(r, i / (n - 1))); let cut = -1, cut2 = -1;
    if (PL) { // 沿海的省：位置、水位、宽度和 buildRivers 算的一模一样，出省的地方不会错开
      let run = 1e9; const l = q.map((_, i) => { const v = r.lv?.[i]; if (v != null) { run = Math.min(run, v); return v; } run = Math.min(run, m[i]); return Math.max(run, m[i] - 260); }); for (let k = 0; k < 4; k++) for (let i = 1, a = l[0]; i < l.length - 1; i++) { const b = l[i]; l[i] = b * .5 + (a + l[i + 1]) * .25; a = b; } for (let i = 0; i < n; i++) l[i] = Math.max(.05, l[i] - 1.5); for (let i = 1; i < n; i++) l[i] = Math.min(l[i], l[i - 1]);
      let a = q.findIndex(p => inBox(p[0], p[1], .03)), b = n; while (b > a && !inBox(q[b - 1][0], q[b - 1][1], .03)) b--; if (b - a > 3) out.push({ id: r.id, p: q.slice(a, b), lv: l.slice(a, b), hw: hw.slice(a, b) }); continue;
    }
    if (r.id === 'huanghe') { // 大裂谷南端水流进谷底湖，下游从当地地面重新起算
      cut = q.findIndex(p => p[1] < 36.62 && p[0] > 110 && p[0] < 111); let v = 1e9; for (let i = 0; i < cut; i++) lv[i] = v = Math.min(v, m[i]); cut2 = q.findIndex((p, i) => i > cut && p[1] < 36.1); v = 1e9; for (let i = cut2; i < n; i++) lv[i] = v = Math.min(v, m[i]);
      for (let i = 0; i < n; i++) { if (i < cut) hw[i] *= smooth(0, 9, cut - i); else hw[i] *= .12 + .88 * smooth(0, 60, i - cut2); }
    } else if (r.id === 'tianshui') { const a = lv.map((_, i) => Math.min(...lv.slice(Math.max(0, i - 14), i + 15))); for (let i = 0; i < n; i++) lv[i] = a[i]; for (let i = n - 2; i >= 0; i--) lv[i] = Math.max(lv[i], lv[i + 1]); for (let i = 0; i < 14; i++) hw[i] *= .25 + .75 * smooth(0, 14, i); if (set) { let a = 0; for (let i = 0; i < n; i++) if (set[i] != null) { lv[i] = set[i]!; a = i; } for (let i = a + 1; i < n; i++) lv[i] = Math.min(lv[i], lv[i - 1]); } }
    else if (r.even) for (let i = 0; i < n; i++) lv[i] = set![i]!;
    else { let v = 1e9; for (let i = 0; i < n; i++) lv[i] = v = Math.min(v, m[i]); }
    for (let k = 0; k < 6; k++) for (let i = 1; i < n - 1; i++) if (i !== cut2 && i !== cut - 1 && !r.even) lv[i] = lv[i] * .5 + (lv[i - 1] + lv[i + 1]) * .25;
    const seg = (a: number, b: number) => { let s = a; while (s < b) { while (s < b && !inBox(q[s][0], q[s][1], .03)) s++; let e = s; while (e < b && inBox(q[e][0], q[e][1], .03)) e++; if (e - s > 3) out.push({ id: r.id, p: q.slice(s, e), lv: lv.slice(s, e).map(v => v - 1.5), hw: hw.slice(s, e) }); s = e; } };
    if (cut > 0) { seg(0, cut); seg(cut2, n); } else seg(0, n);
  }
  return out;
}
const MAIN = mains(); for (const m of MAIN) log(m.id, m.p.length, '点，水位', m.lv[0] | 0, '→', m.lv.at(-1)! | 0);

// ── 平原、湖、海的分区（只有沿海的省有）──
const G0 = new Grid(K, BOX), RAW = PL ? Float32Array.from({ length: G0.n }, (_, c) => real(G0.lon(c % G0.w), G0.lat(c / G0.w | 0))) : undefined;
const MK = PL ? masks(G0, RAW!, MAIN, PL, (lon, lat, wl, k) => gnoise3(lon * MY * .85 / wl, lat * MY / wl, k)) : undefined; if (MK) log('湖', MK.lakes.length, '其中平原上', MK.lakes.filter(q => q.plain).length); if (MK && PL!.isle) for (const m of MAIN) { let s = 0; for (let i = 1; i < m.p.length; i++) { const [x, y] = m.p[i], c = Math.min(G0.h - 1, Math.max(0, Math.floor((BOX.lat1 - y) * K))) * G0.w + Math.min(G0.w - 1, Math.max(0, Math.floor((x - BOX.lon0) * K))); s = MK.sea[c] === 1 ? s + Math.hypot((x - m.p[i - 1][0]) * Math.cos(y * D2R), y - m.p[i - 1][1]) * MY : 0; if (s > 9000) { for (const a of [m.p, m.lv, m.hw]) a.length = i + 1; break; } } } /* 出了海口几公里就不用再画 */ if (MK) { const q = sideArms(G0, MK, MAIN, inCities); MAIN.push(...q); log('大江的汊道', q.length); }

// ── 网格 ──
/** 黄土高原的范围 0..1：秦岭以北、长城沙地以南，厚黄土，沟壑特别密 */
function loess(lon: number, lat: number): number { const wob = gnoise3(lon * 1.7, lat * 1.7, 3.3) * .5; return smooth(34.75, 35.15, lat + wob * .4) * (1 - smooth(38.4 + (lon - 109) * .35, 39.2 + (lon - 109) * .35, lat + wob)) * smooth(103.4, 104.4, lon + wob) * (1 - smooth(111.6, 112.6, lon + wob)); }

/** 到干流的距离场：每格最近干流的水位、离水边的距离（米） */
function riverField(g: Grid, reach: number): { d: Float32Array; lv: Float32Array } {
  const d = new Float32Array(g.n).fill(1e9), lv = new Float32Array(g.n);
  for (const m of MAIN) for (let i = 0; i + 1 < m.p.length; i++) {
    const [ax, ay] = m.p[i], [bx, by] = m.p[i + 1], c = Math.cos((ay + by) / 2 * D2R), ex = (bx - ax) * c * MY, ey = (by - ay) * MY, l2 = ex * ex + ey * ey, rad = reach + 700, px = rad / (MY * c), py = rad / MY;
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - px - BOX.lon0) * g.k)), x1 = Math.min(g.w - 1, Math.ceil((Math.max(ax, bx) + px - BOX.lon0) * g.k)), y0 = Math.max(0, Math.floor((BOX.lat1 - Math.max(ay, by) - py) * g.k)), y1 = Math.min(g.h - 1, Math.ceil((BOX.lat1 - Math.min(ay, by) + py) * g.k));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const qx = (g.lon(x) - ax) * c * MY, qy = (g.lat(y) - ay) * MY, t = clamp((qx * ex + qy * ey) / l2), e = Math.hypot(qx - ex * t, qy - ey * t) - (m.hw[i] + (m.hw[i + 1] - m.hw[i]) * t), k = y * g.w + x; if (e < d[k]) { d[k] = e; lv[k] = m.lv[i] + (m.lv[i + 1] - m.lv[i]) * t; } }
  }
  return { d, lv };
}

const DX = [-1, 0, 1, -1, 1, -1, 0, 1], DY = [-1, -1, -1, 0, 0, 1, 1, 1];
interface State { g: Grid; z: Float32Array; base: Float32Array; ks: Float32Array; fix: Uint8Array; fz: Float32Array; A: Float32Array; rec: Int32Array; order: Int32Array }
let FEED: [number, number][] | undefined; /** 计算范围比写出的往北多出几行：随机数还按原来的行号取，已经盖好场地的地方才不会变 */ const ROW = Math.round((BOX.lat1 - b3 - RG.pad) * K);
/** 从出口往上淹没（桶队列）：得到无洼地的流向和从低到高的顺序 */
function route(s: State, wk: { rank: Int32Array; next: Int32Array; head: Int32Array; tail: Int32Array; seen: Uint8Array }): void {
  const { g, z, fix, rec, order } = s, { w, h, n } = g, { rank, next, head, tail, seen } = wk, Q = 5, NB = head.length; head.fill(-1); seen.fill(0); rank.fill(-1); let cnt = 0;
  const push = (c: number, b: number) => { next[c] = -1; if (head[b] < 0) head[b] = c; else next[tail[b]] = c; tail[b] = c; }, bk = (v: number) => Math.max(0, Math.min(NB - 1, (v + 50) * Q | 0));
  for (let c = 0; c < n; c++) { const x = c % w, y = c / w | 0; if (fix[c] || !x || !y || x === w - 1 || y === h - 1) { seen[c] = 1; rec[c] = c; push(c, bk(z[c])); } }
  for (let b = 0; b < NB; b++) while (head[b] >= 0) {
    const c = head[b]; head[b] = next[c]; rank[c] = cnt; order[cnt++] = c; const x = c % w, y = c / w | 0;
    if (rec[c] !== c) { const dx = g.dx[y], dy = g.dy, dg = Math.hypot(dx, dy); let bs = 0, br = rec[c]; const hs = ihash(x, y - ROW, 7); for (let i = 0; i < 8; i++) { const e = c + DY[i] * w + DX[i]; if (rank[e] < 0) continue; const sl = (z[c] - z[e]) / (DX[i] ? DY[i] ? dg : dx : dy) * (1 - JIT * .5 + JIT * ((hs >>> i * 3 & 7) / 7)); if (sl > bs) { bs = sl; br = e; } } rec[c] = br; }
    for (let i = 0; i < 8; i++) { const X = x + DX[i], Y = y + DY[i]; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const e = Y * w + X; if (seen[e]) continue; seen[e] = 1; rec[e] = c; push(e, Math.max(b, bk(z[e]))); }
  }
}
/** 省外流进来的大河：最低的谷底那一格，和要加上的上游面积（平方米） */
function feeds(g: Grid, z: ArrayLike<number>): [number, number][] { return (RG.feed ?? []).map(([lon, lat, km2]) => { const X = Math.floor((lon - BOX.lon0) * g.k), Y = Math.floor((BOX.lat1 - lat) * g.k), ns = lat < c3 && lat > c2, R = Math.round(.18 * g.k); let b = -1; for (let i = -R; i <= R; i++) { const x = ns ? X : X + i, y = ns ? Y + i : Y; if (x < 2 || y < 2 || x > g.w - 3 || y > g.h - 3) continue; const c = y * g.w + x; if (b < 0 || z[c] < z[b]) b = c; } return [b, km2 * 1e6]; }); }
function drain(s: State): void { const { g, A, rec, order } = s; for (let c = 0; c < g.n; c++) A[c] = g.dx[c / g.w | 0] * g.dy; for (const [c, a] of FEED ??= feeds(g, s.base)) A[c] += a; for (let i = g.n - 1; i >= 0; i--) { const c = order[i], r = rec[c]; if (r !== c) A[r] += A[c]; } }

const CREEP = +arg('creep', dem ? '.15' : '.6'), LP = +arg('lp', dem ? '380' : '1800'), TAL = +arg('tal', dem ? '1.1' : '.45'), NOI = +arg('noi', '.5'), GAIN = +arg('gain', dem ? '.6' : '.2'), ADP = +arg('adp', '.01'), JIT = +arg('jit', '.9'), KS = +arg('ks', '1');
function erode(s: State, iters: number, dt: number, lpR: number): void {
  const { g, z, base, ks, fix, fz, A, rec, order } = s, { w, h, n } = g, wk = { rank: new Int32Array(n), next: new Int32Array(n), head: new Int32Array(32000), tail: new Int32Array(32000), seen: new Uint8Array(n) }, LB = blur(base, w, h, lpR);
  const AC = 7e5, T = new Float32Array(w * 2); const H = RG.firm && RG.hold ? Float32Array.from({ length: n }, (_, c) => fix[c] ? 0 : RG.hold!(g.lon(c % w), g.lat(c / w | 0))) : undefined; // 汇水不到 0.7 平方公里的是坡面，不下切
  for (let it = 0; it < iters; it++) {
    const last = it === iters - 1; if (last || !(it & 1)) { route(s, wk); drain(s); }
    for (let i = 0; i < n; i++) {
      const c = order[i], r = rec[c]; if (r === c) { if (fix[c]) z[c] = fz[c]; continue; }
      const y = c / w | 0, dx = c % w - r % w, dy = y - (r / w | 0), dist = dx ? dy ? Math.hypot(g.dx[y], g.dy) : g.dx[y] : g.dy, a = A[c], F = dt * Math.pow(a, .45) * (a < AC * 3 ? a * a / (a * a + AC * AC) : 1) / dist, u = z[c] + (last ? 0 : dt * ks[c]);
      let v = (u + F * z[r]) / (1 + F); if (v < z[r] + .02) v = z[r] + .02 + (c * 7919 & 63) * .004; const m = z[r] + TAL * dist; z[c] = v > m ? m : v; if (H && H[c] > 0) z[c] += (base[c] - z[c]) * H[c];
    }
    if (!last) { const LZ = blur(z, w, h, lpR); let e = 0; for (let c = 0; c < n; c++) { const d = LB[c] - LZ[c]; e += Math.abs(d); if (!fix[c]) { z[c] += d * GAIN; const q = ks[c] + clamp(d, -120, 120) * ADP; ks[c] = q < .4 ? .4 : q > 110 ? 110 : q; } } if (it % 10 === 9) log(`  k=${g.k} 第 ${it + 1} 轮，低频偏差 ${(e / n).toFixed(1)} 米`); }
    // 坡面蠕动：坡面磨圆，沟床不动
    for (let y = 0; y < h; y++) { const b = y * w, cur = (y & 1) * w, pre = (y & 1 ^ 1) * w; for (let x = 0; x < w; x++) T[cur + x] = z[b + x]; if (!y || y === h - 1) continue; for (let x = 1; x < w - 1; x++) { const c = b + x; if (fix[c]) continue; const l = (T[pre + x] + z[c + w] + T[cur + x - 1] + T[cur + x + 1]) * .25 - T[cur + x]; z[c] += l * CREEP * (l < 0 ? 1 : 1 - smooth(4e5, 5e6, A[c])); } }
  }
  route(s, wk); drain(s);
}

/** 山间平地 */ const BS = RG.basin && PL ? Float32Array.from({ length: G0.n }, (_, c) => RG.basin!.weight(G0.lon(c % G0.w), G0.lat(c / G0.w | 0))) : undefined;
/** 某一级的底图、陡度和干流 */
function setup(k: number, prev?: State): State {
  const g = new Grid(k, BOX), base = new Float32Array(g.n), reach = 9000; for (let y = 0, c = 0; y < g.h; y++) for (let x = 0; x < g.w; x++, c++) base[c] = top(g.lon(x), g.lat(y));
  const km = Math.max(1, Math.round(2600 / g.dy)), m = blur(base, g.w, g.h, km), sq = new Float32Array(g.n); for (let c = 0; c < g.n; c++) { const d = base[c] - m[c]; sq[c] = d * d; } const v = blur(sq, g.w, g.h, km);
  const f = riverField(g, reach), ks = prev ? upsample(prev.ks, prev.g, g) : new Float32Array(g.n), fix = new Uint8Array(g.n), fz = new Float32Array(g.n), z = prev ? upsample(prev.z, prev.g, g) : new Float32Array(g.n);
  for (let y = 0, c = 0; y < g.h; y++) { const la = g.lat(y), cl = Math.cos(la * D2R); for (let x = 0; x < g.w; x++, c++) {
    const lo = g.lon(x), X = Math.sin(lo * D2R) * cl * R, Y = Math.sin(la * D2R) * R, Z = Math.cos(lo * D2R) * cl * R, sd = Math.sqrt(v[c]), ll = loess(lo, la);
    // 离干流越远允许越高：干流两侧形成自然的河谷，不是一道直壁
    let b = base[c]; if (f.d[c] < reach && !(BS && BS[c] > 0)) { const wob = 1 + gnoise3(X / 3100, Y / 3100, Z / 3100) * .9, gg = RG.gorge ? smooth(160, 420, sd) : 0, wf = (350 + 900 * (1 - smooth(20, 160, sd))) * Math.max(.35, wob) * (1 - .62 * gg), e = Math.max(0, f.d[c] - wf), cap = f.lv[c] + 3 + e * (.045 + .16 * smooth(10, 130, sd) + .5 * gg) + e * e * 6e-6; if (b > cap) b = cap + (b - cap) * smooth(4500, reach, f.d[c]); const lo2 = f.lv[c] + 2.5; if (b < lo2) b += (lo2 - b) * (1 - smooth(3000, reach, f.d[c]));
      if (f.d[c] < Math.max(wf, g.dy * .5)) { fix[c] = 1; fz[c] = f.d[c] < 0 ? f.lv[c] - 1 : f.lv[c] + 2.2 + 1.6 * gnoise3(X / 900, Y / 900, Z / 900) + Math.min(5, f.d[c] * .004); } }
    base[c] = b; if (prev) ks[c] = Math.max(.4, ks[c]); else ks[c] = KS * Math.max(.8, Math.max(sd * .42 * (1 - smooth(240, 420, sd) * .25), ll * Math.min(34, 6 + sd * .9)));
    // 起始噪声：给水系一个不规则的起点
    let q = 0; const amp = Math.min(130, .8 + sd * .5 + ll * 14) * NOI; if (dem) { const wl = g.dy * 4.5; z[c] = b + gnoise3(X / wl, Y / wl, Z / wl) * Math.min(10, .2 + sd * .05); if (BS && BS[c] > 0) z[c] += BS[c] * RG.basin!.shun(lo, la) + BS[c] * RG.basin!.wander(lo, la) * (5 * gnoise3(X / 5200, Y / 5200, Z / 5200) + 2.6 * gnoise3(X / 1900, Y / 1900, Z / 1900)); /* 平地上的河弯着走 */ } else if (!prev) { q = gnoise3(X / 5200, Y / 5200, Z / 5200) + .6 * gnoise3(X / 2500, Y / 2500, Z / 2500); z[c] = b + q * amp; } else { const wl = g.dy * 4.5; q = gnoise3(X / wl, Y / wl, Z / wl); z[c] += q * amp * (prev.g.k < 100 ? .32 : .16); }
    if (MK && (MK.plain[c] || MK.sea[c])) { fix[c] = 1; fz[c] = MK.sea[c] ? Math.min(0, RAW![c]) : MK.lake[c] ? MK.lakes[MK.lake[c] - 1].lv : Math.max(1, base[c]); } else if (MK?.lake[c]) base[c] = z[c] = MK.lakes[MK.lake[c] - 1].lv; // 山里的水库：河从里面穿过去，不当出口
    if (fix[c]) z[c] = fz[c];
  } }
  return { g, z, base, ks, fix, fz, A: new Float32Array(g.n), rec: new Int32Array(g.n), order: new Int32Array(g.n) };
}

const plan = (dem ? [[PL ? K : 300, +arg('it', '5'), +arg('dt', '.6')]] : [[37.5, 90, 3], [75, 45, 2.2], [150, 30, 1.4], [300, 20, 1]]).filter(p => p[0] <= K);
let S: State | undefined; for (const [k, it, dt] of plan) { S = setup(k, S); log(`k=${k} ${S.g.w}×${S.g.h}`); erode(S, it, dt, Math.max(1, Math.round(LP / S.g.dy))); }
const s = S!, base2 = s.base, g = s.g, { w, h, n } = g, z = s.z;
if (BS) for (let c = 0; c < n; c++) if (BS[c] > 0) z[c] += (base2[c] - z[c]) * BS[c];

// ── 河网：汇水面积够大的格子连成折线 ──
type Line = Chan;
const springs: Source[] = [];
/** 山里的河弯：相邻两点间按样条补一个点，再用同一个位移场推开一两百米。支流和干流一起推，汇口不会错开；接大江干流、平原水网和入海的一头不动 */
const WD = RG.wind ? 2 : 1;
function wind(L: Line, still: boolean): void {
  const n = L.lon.length, D: Line = { lon: [], lat: [], lv: [], hw: [] }, cr = (a: number[], i: number) => (9 * (a[i] + a[i + 1]) - (a[Math.max(0, i - 1)] + a[Math.min(n - 1, i + 2)])) / 16;
  for (let i = 0; i < n; i++) { D.lon.push(L.lon[i]); D.lat.push(L.lat[i]); D.lv.push(L.lv[i]); D.hw.push(L.hw[i]); if (i < n - 1) { D.lon.push(cr(L.lon, i)); D.lat.push(cr(L.lat, i)); D.lv.push((L.lv[i] + L.lv[i + 1]) / 2); D.hw.push((L.hw[i] + L.hw[i + 1]) / 2); } }
  const m = D.lon.length, a = 190 / MY; for (let i = 0; i < m; i++) { const f = still ? smooth(0, 14, m - 1 - i) : 1, X = D.lon[i] * 64, Y = D.lat[i] * 70; D.lon[i] += a * f * (gnoise3(X, Y, 5.5) + .5 * gnoise3(X * 2.3, Y * 2.3, 9.5)) * 1.9; D.lat[i] += a * f * (gnoise3(X, Y, 25.5) + .5 * gnoise3(X * 2.3, Y * 2.3, 29.5)) * 1.9; }
  L.lon = D.lon; L.lat = D.lat; L.lv = D.lv; L.hw = D.hw;
}
const arid = (lon: number, lat: number) => smooth(37.8, 40, lat + (109 - lon) * .25), lines: Line[] = MAIN.map(m => ({ lon: m.p.map(p => p[0]), lat: m.p.map(p => p[1]), lv: m.lv, hw: m.hw, main: m.id }));
{
  const thr = (c: number) => { const lo = g.lon(c % w), la = g.lat(c / w | 0), a = arid(lo, la); return RG.dry && RG.dry(lo, la) > .4 || la > 40.9 || la > 39.2 && lo < 107.3 ? 1e18 : (PL ? RG.basin?.least?.(lo, la) ?? 45 : dry(lo, la) ? 900 : 110 + 700 * a) * 1e6; }, isC = new Uint8Array(n), best = new Int32Array(n).fill(-1), into = new Uint8Array(n);
  for (let c = 0; c < n; c++) if (s.A[c] > thr(c) && !s.fix[c]) isC[c] = 1;
  // 汇水面积从上游往下只增不减，但干旱区门槛会升高：一旦成河就一直往下画
  for (let i = n - 1; i >= 0; i--) { const c = s.order[i]; if (isC[c]) { const r = s.rec[c]; if (r !== c && !s.fix[r]) isC[r] = 1; } }
  for (let c = 0; c < n; c++) if (isC[c]) { const r = s.rec[c]; if (r === c) continue; if (best[r] < 0 || s.A[c] > s.A[best[r]]) best[r] = c; into[r] = 1; }
  const raw: { L: Line; cells: number[] }[] = [];
  let tot = 0; for (let c0 = 0; c0 < n; c0++) { if (!isC[c0] || into[c0]) continue; const L: Line = { lon: [], lat: [], lv: [], hw: [] }; let c = c0, cells: number[] = [c0];
    for (;;) { const r = s.rec[c]; if (r === c) break; cells.push(r); if (s.fix[r] || best[r] !== c) break; c = r; }
    if (cells.length < 6) continue; tot += cells.length;
    let X = cells.map(q => g.lon(q % w)), Y = cells.map(q => g.lat(q / w | 0)); const V = cells.map(q => MK?.lake[q] ? MK.lakes[MK.lake[q] - 1].lv + .8 : BS && BS[q] > 0 ? z[q] - BS[q] * Math.min(3.6, 1.4 + .16 * Math.sqrt(s.A[q] / 1e6)) : z[q])
    const A = cells.map((q, i) => s.fix[q] || i === cells.length - 1 ? s.A[cells[Math.max(0, i - 1)]] : s.A[q]);
    for (let k = 0; k < (RG.wind ? 10 : 5); k++) { const sm = (a: number[]) => a.map((v, i) => i && i < a.length - 1 ? v * .5 + (a[i - 1] + a[i + 1]) * .25 : v); X = sm(X); Y = sm(Y); } for (let i = V.length - 2; i >= 0; i--) V[i] = Math.max(V[i], V[i + 1]);
    const step = 2, last = cells.length - 1; for (let i = 0; i <= last; i += step) { const j = i + step > last ? last : i; const a = A[j] / 1e6, lon = X[j], lat = Y[j], hw = clamp(Math.pow(a, .5) * (1 - .55 * arid(lon, lat)), 6, 260) * (.35 + .65 * smooth(0, 12, j)); L.lon.push(lon); L.lat.push(lat); L.lv.push(V[j] - .8); L.hw.push(Math.min(RG.basin?.cap?.(lon, lat) ?? 1e9, RG.basin && hw > 14 ? hw - (hw - 14) * .68 * RG.basin.narrow(lon, lat) : hw)); if (j === last) break; }
    // 汇入干流时一直接到河心
    const e = cells[last]; if (MK && MK.plain[e] && !MK.sea[e]) springs.push({ lon: g.lon(e % w), lat: g.lat(e / w | 0), km2: s.A[cells[last - 1]] / 1e6, lv: V[last], line: L }); else if (MK?.sea[e]) { for (let i = 0; i < L.lv.length; i++) L.lv[i] = Math.max(.05, L.lv[i]); L.lv[L.lv.length - 1] = .05; } else if (s.fix[e]) { let bd = 1e9, bp: number[] | undefined; for (const m of MAIN) for (let i = 0; i < m.p.length; i++) { const d = Math.hypot((m.p[i][0] - X[last]) * Math.cos(Y[last] * D2R), m.p[i][1] - Y[last]); if (d < bd) { bd = d; bp = [m.p[i][0], m.p[i][1], m.lv[i]]; } } if (bp && bd < .1) { const u = Math.min(1, .013 / Math.max(.001, bd)); L.lon.push(bp[0]); L.lat.push(bp[1]); L.lv.push(bp[2]); L.hw.push(L.hw.at(-1)! * 1.25); for (let i = L.lv.length - 2; i >= 0 && L.lv[i] < bp[2]; i--) L.lv[i] = bp[2]; void u; } }
    if (RG.wind) wind(L, !!s.fix[e] || !!MK && (!!MK.plain[e] || !!MK.sea[e])); raw.push({ L, cells }); lines.push(L); }
  // 汇入别的支流时接到人家磨顺以后的河线上：磨顺会让河线偏开原来的格子一两百米，不接回去，支流就在河边断头
  { const own = new Int32Array(n).fill(-1), at = new Int32Array(n); raw.forEach(({ cells }, k) => { for (let i = 0; i + 1 < cells.length; i++) { own[cells[i]] = k; at[cells[i]] = i; } });
    const done = new Uint8Array(raw.length), snap = (j: number): void => { if (done[j]) return; done[j] = 1; const { L, cells } = raw[j], e = cells[cells.length - 1], k = own[e]; if (s.fix[e] || k < 0 || k === j) return; snap(k); /* 先接好下游那条 */
      const T = raw[k].L, q = at[e] / 2 * WD, m = L.lon.length - 1, c = Math.cos(L.lat[m] * D2R); let b = 1e9, X = 0, Y = 0, V = 0; for (let i = Math.max(0, Math.floor(q) - 4 * WD); i <= Math.min(T.lon.length - 2, q + 4 * WD); i++) { const ex = (T.lon[i + 1] - T.lon[i]) * c, ey = T.lat[i + 1] - T.lat[i], px = (L.lon[m] - T.lon[i]) * c, py = L.lat[m] - T.lat[i], t = clamp((px * ex + py * ey) / (ex * ex + ey * ey || 1)), d = Math.hypot(px - ex * t, py - ey * t); if (d < b) { b = d; X = T.lon[i] + (T.lon[i + 1] - T.lon[i]) * t; Y = T.lat[i] + ey * t; V = T.lv[i] + (T.lv[i + 1] - T.lv[i]) * t; } }
      if (b > .02) return; const dx = X - L.lon[m], dy = Y - L.lat[m], W = Math.min(6 * WD, m); for (let i = 0; i < W; i++) { const f = smooth(0, 1, 1 - i / W); L.lon[m - i] += dx * f; L.lat[m - i] += dy * f; } L.lv[m] = V; for (let i = m - 1; i >= 0 && L.lv[i] < L.lv[i + 1]; i--) L.lv[i] = L.lv[i + 1]; }; for (let j = 0; j < raw.length; j++) snap(j); }
  log('河网', lines.length, '条，点', lines.reduce((a, l) => a + l.lon.length, 0), '约', Math.round(tot * .4), '公里');
}
const hill = lines.length; let lakes: Float32Array | undefined, mouths: Mouth[] = [];
if (PL && MK) { for (const [lon, lat, km2] of PL.inflow) springs.push({ lon, lat, km2, lv: NaN }); const q = plainNet(g, z, MK, MAIN, springs, PL, inCities, CITIES.flatMap(c => c.ports()), log); lines.push(...q.chans); mouths = q.mouths; }
// ── 谷底：沿平滑后的河线把谷底压平，河漫滩宽度随汇水面积变化 ──
for (const L of lines.slice(0, hill)) for (let i = 0; i + 1 < L.lon.length; i++) {
  const ax = L.lon[i], ay = L.lat[i], c = Math.cos(ay * D2R), ex = (L.lon[i + 1] - ax) * c * MY, ey = (L.lat[i + 1] - ay) * MY, l2 = Math.max(1, ex * ex + ey * ey), wf = L.main ? 0 : Math.min(1500, L.hw[i] * 3.2) * (RG.basin ? 1 - .85 * RG.basin.weight(ax, ay) : 1), rad = L.hw[i] + wf + 900, px = rad / (MY * c), py = rad / MY, bx = ax + ex / c / MY, by = ay + ey / MY;
  const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - px - BOX.lon0) * g.k)), x1 = Math.min(w - 1, Math.ceil((Math.max(ax, bx) + px - BOX.lon0) * g.k)), y0 = Math.max(0, Math.floor((BOX.lat1 - Math.max(ay, by) - py) * g.k)), y1 = Math.min(h - 1, Math.ceil((BOX.lat1 - Math.min(ay, by) + py) * g.k));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const qx = (g.lon(x) - ax) * c * MY, qy = (g.lat(y) - ay) * MY, t = clamp((qx * ex + qy * ey) / l2), d = Math.hypot(qx - ex * t, qy - ey * t) - L.hw[i] - wf, lv = L.lv[i] + (L.lv[i + 1] - L.lv[i]) * t, top = lv + 2 + Math.max(0, d) * .22 + Math.max(0, d) ** 2 * 2.2e-4, k = y * w + x; if (z[k] > top && !MK?.plain[k]) z[k] = top; }
}
// 场地里照修过的底图；别处的山溪也不许把岸上切到海面以下（底图离海近，侵蚀会一路切到海床的深度）
if (PL && MK && RG.hold) { let k = 0; for (let c = 0; c < n; c++) { if (MK.sea[c] || MK.lake[c]) continue; const u = RG.hold(g.lon(c % w), g.lat(c / w | 0)); if (u > 0) z[c] += (RAW![c] - z[c]) * u; if (RAW![c] > .5 && z[c] < .4) { z[c] = .4; k++; } } log('切到海面以下的岸垫回来', k, '格'); }
if (PL && MK) lakes = finish(g, z, RAW!, MK, lines, MAIN, mouths, inCities, log, PL.mud, PL.wild); if (PL && MK && RG.hold) for (let c = 0; c < n; c++) if (MK.sea[c]) { /* 滩涂不填有意留深的水道，也不进港 */ const r = RAW![c], u = Math.max(RG.hold(g.lon(c % w), g.lat(c / w | 0)), r < z[c] ? smooth(-2, -5, r) : 0); if (u > 0) z[c] += (r - z[c]) * u; } if (RG.id === 'haiya' || RG.id === 'baiyue') toSea(lines, (lon, lat) => { const x = (lon - BOX.lon0) * g.k - .5, y = (BOX.lat1 - lat) * g.k - .5, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return 99; const c = j * w + i; return (z[c] * (1 - u) + z[c + 1] * u) * (1 - v) + (z[c + w] * (1 - u) + z[c + w + 1] * u) * v; }); putBack(`world/keep-${RG.id}.bin`, g, z, lines, log); for (const l of PL ? lines : []) snap(l, { lon0: b0, lon1: b1, lat0: b2, lat1: b3 }); if (PL) { const c = Math.cos((BOX.lat0 + BOX.lat1) / 2 * D2R); untangle(lines, c, log); settle(lines, c, log); }

// 没人住过的海岸：陆地里跟海不通的低坑垫到和四周一样高，不然会被当成海岸，在林子中间铺出一圈沙滩
if (PL?.wild && lakes) { const lake = lakes; const sea = new Uint8Array(n), Q: number[] = [], N4 = [-w, -1, 1, w], put = (c: number) => { if (!sea[c] && z[c] < .58 && !(lake[c] > 0)) { sea[c] = 1; Q.push(c); } }; for (let x = 0; x < w; x++) { put(x); put(n - w + x); } for (let y = 0; y < h; y++) { put(y * w); put(y * w + w - 1); } while (Q.length) { const c = Q.pop()!, x = c % w; for (const d of N4) { const e = c + d; if (e >= 0 && e < n && Math.abs(e % w - x) < 2) put(e); } }
  const seen = new Uint8Array(n); let k = 0, m = 0; for (let c0 = 0; c0 < n; c0++) { if (seen[c0] || z[c0] >= .8 || sea[c0] || lake[c0] > 0) continue; const S = [c0]; seen[c0] = 1; let rim = 0, q = 0, wet = false; for (let i = 0; i < S.length; i++) { const c = S[i], x = c % w; for (const d of N4) { const e = c + d; if (e < 0 || e >= n || Math.abs(e % w - x) > 1 || sea[e] || lake[e] > 0) wet = true; else if (z[e] >= .8) { rim += Math.min(z[e], 6); q++; } else if (!seen[e]) { seen[e] = 1; S.push(e); } } } if (wet || !q) continue; for (const c of S) z[c] = Math.max(1.4, rim / q * .85); k++; m += S.length; }
  // 一两米高的格子夹在几十米的坡中间，插值会冲过头落到海面以下，也抬起来
  const o = z.slice(); let l = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const c = y * w + x; if (o[c] >= 6 || sea[c] || lake[c] > 0) continue; let t = 0, near = false; for (const d of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) { if (sea[c + d]) near = true; t += Math.min(o[c + d], 60); } if (!near && t / 8 * .45 > o[c]) { z[c] = t / 8 * .45; l++; } }
  log('垫平跟海不通的低坑', k, '处', m, '格；山里的低格子', l); }

/** 断在岸边几百米以内的河，接着往最近的海里伸，到水下半米为止 */
function toSea(L: Line[], at: (lon: number, lat: number) => number): void {
  let k = 0; for (const l of L) { const m = l.lon.length - 1, lon = l.lon[m], lat = l.lat[m], c = Math.cos(lat * D2R) * MY; if (l.lv[m] > 3.2 || at(lon, lat) < .3) continue; if (L.some(o => o !== l && o.lon.some((x, i) => Math.abs(x - lon) * c < 260 && Math.abs(o.lat[i] - lat) * MY < 260))) continue;
    let b = 1300, bx = 0, by = 0; for (let q = 0; q < 64; q++) { const e = Math.cos(q * Math.PI / 32), f = Math.sin(q * Math.PI / 32); for (let r = 60; r < b; r += 30) if (at(lon + e * r / c, lat + f * r / MY) < .1) { b = r; bx = e; by = f; } } if (b >= 1300) continue;
    const N = Math.max(2, Math.ceil((b + 160) / 180)), lv = l.lv[m]; for (let i = 1; i <= N; i++) { const d = (b + 160) * i / N; l.lon.push(lon + bx * d / c); l.lat.push(lat + by * d / MY); l.lv.push(Math.max(.05, lv * (1 - i / N))); l.hw.push(l.hw[m] * (1 + .5 * i / N)); } k++; }
  log('接到海里的河口', k);
}

// ── 写出 ──
// 戈壁里没有常流水：河出了山就渗进沙里。穿过戈壁的几段去掉，断头处慢慢变窄
if (RG.dry && lines.length) { const all: Line[] = []; for (const l of lines) { if (l.main) { all.push(l); continue; } const wet = l.lon.map((lo, i) => RG.dry!(lo, l.lat[i]) < .5); let s0 = -1; for (let i = 0; i <= wet.length; i++) { if (i < wet.length && wet[i]) { if (s0 < 0) s0 = i; continue; } if (s0 >= 0 && i - s0 > 7) { const hw = l.hw.slice(s0, i), n = hw.length; hw.forEach((v, j) => { hw[j] = v * (s0 ? .2 + .8 * smooth(0, 14, j) : 1) * (i < wet.length ? .15 + .85 * smooth(0, 14, n - 1 - j) : 1); }); all.push({ ...l, lon: l.lon.slice(s0, i), lat: l.lat.slice(s0, i), lv: l.lv.slice(s0, i), hw }); } s0 = -1; } } log('戈壁里去掉的溪流', lines.reduce((a, l) => a + l.lon.length, 0) - all.reduce((a, l) => a + l.lon.length, 0), '点'); lines.length = 0; lines.push(...all); }
if (PL) for (const r of [{ ...RG, box: [b0, b1, b2, b3] as const }, ...RG.also ?? []]) await write(g, z, lakes!, lines, r, { lon0: r.box[0], lon1: r.box[1], lat0: r.box[2], lat1: r.box[3] }, OUT, log);
const SC = 4, H = new Int16Array(n), rough = blur(Float32Array.from(z, (v, c) => c % w ? Math.abs(v - z[c - 1]) : 0), w, h, 6, 1); // 平地 0.25 米一级，山地 1–2 米一级，山里省一半体积
for (let c = 0; c < n; c++) { const q = rough[c] > 24 ? 8 : rough[c] > 7 ? 4 : rough[c] > 2 ? 2 : 1; H[c] = Math.round(z[c] * SC / q) * q; }
if (!PL) {
  const lo = new Uint8Array(n * 2); for (let y = 0, c = 0; y < h; y++) for (let x = 0; x < w; x++, c++) { const p = !y ? x ? H[c - 1] : 0 : !x ? H[c - w] : H[c - 1] + H[c - w] - H[c - w - 1], d = H[c] - p & 0xffff; lo[c] = d & 255; lo[c + n] = d >> 8; }
  // 起伏换算：让两公里内起伏的读数与 1 角分底图一致
  const head = Buffer.from(JSON.stringify({ lon0: BOX.lon0, lon1: BOX.lon1, lat0: BOX.lat0, lat1: BOX.lat1, w, h, scale: 1 / SC, pred: 2 })), pre = Buffer.alloc(8); pre.write('HGT1'); pre.writeUInt32LE(head.length, 4); const body = deflateSync(lo, { level: 9 }); writeFileSync(`${OUT}/province.bin`, Buffer.concat([pre, head, body])); log('province.bin', (body.length / 1e6).toFixed(1), 'MB');
}
if (!PL) {
  const N = lines.reduce((a, l) => a + l.lon.length, 0), U = new Uint16Array(N * 4); let i = 0; const off: number[] = [0]; for (const l of lines) { for (let k = 0; k < l.lon.length; k++, i++) { U[i] = clamp((l.lon[k] - BOX.lon0 + .1) / (BOX.lon1 - BOX.lon0 + .2)) * 65535; U[i + N] = clamp((l.lat[k] - BOX.lat0 + .1) / (BOX.lat1 - BOX.lat0 + .2)) * 65535; U[i + N * 2] = Math.max(0, Math.round((l.lv[k] + 100) * 10)); U[i + N * 3] = Math.round(l.hw[k] * 10); } off.push(i); }
  const ends = MAIN.map((m, k) => ({ id: m.id, line: k })), D = new Uint16Array(N * 4); for (let b = 0; b < 4; b++) for (let k = 0; k < N; k++) D[b * N + k] = U[b * N + k] - (k ? U[b * N + k - 1] : 0); const by = new Uint8Array(N * 8); for (let k = 0; k < N * 4; k++) { by[k] = D[k] & 255; by[k + N * 4] = D[k] >> 8; }
  const head = Buffer.from(JSON.stringify({ box: [BOX.lon0 - .1, BOX.lon1 + .1, BOX.lat0 - .1, BOX.lat1 + .1], n: N, len: lines.map(l => l.lon.length), main: ends })), pre = Buffer.alloc(8); pre.write('STR1'); pre.writeUInt32LE(head.length, 4); const body = deflateSync(by, { level: 9 }); writeFileSync(`${OUT}/streams.bin`, Buffer.concat([pre, head, body])); log('streams.bin', ((body.length + head.length) / 1e3).toFixed(0), 'KB'); void off;
}
if (PNG) { // 晕渲图，自查用
  const PV = 1, save = (name: string, lon0: number, lon1: number, lat0: number, lat1: number, W: number) => { const x0 = Math.round((lon0 - BOX.lon0) * g.k), x1 = Math.round((lon1 - BOX.lon0) * g.k), y0 = Math.round((BOX.lat1 - lat1) * g.k), y1 = Math.round((BOX.lat1 - lat0) * g.k), st = Math.max(1, (x1 - x0) / W), HH = Math.floor((y1 - y0) / st * 1.2), WW = Math.floor((x1 - x0) / st), o = Buffer.alloc(HH * (WW * 3 + 1));
    for (let y = 0; y < HH; y++) for (let x = 0; x < WW; x++) { const X = Math.min(w - 2, Math.max(1, x0 + Math.floor(x * st))), Y = Math.min(h - 2, Math.max(1, y0 + Math.floor(y * st / 1.2))), c = Y * w + X, e = (z[c + 1] - z[c - 1]) / 2 / g.dx[Y], q = (z[c - w] - z[c + w]) / 2 / g.dy, l = clamp((.707 + (e * .5 - q * .5) * PV) / Math.sqrt(1 + (e * e + q * q) * PV * PV)) ** 1.3 * 1.25, t = clamp(z[c] / 3000), riv = s.fix[c] && z[c] < 1e9 ? 1 : s.A[c] > 3e8 ? .7 : 0, i = y * (WW * 3 + 1) + 1 + x * 3; o[i] = l * (110 + 120 * t) * (1 - riv * .7); o[i + 1] = l * (140 + 70 * t) * (1 - riv * .4); o[i + 2] = l * (100 + 100 * t) + riv * 90; }
    writeFileSync(`${PNG}/${name}.png`, png(WW, HH, o)); };
  if (process.argv.some(a => a.startsWith('--box='))) { let sm = 0, big = 0, nn = 0; const q = blur(z, w, h, 3), q9 = blur(z, w, h, 14); for (let c = 0; c < n; c++) { sm += (z[c] - q[c]) ** 2; big += (q[c] - q9[c]) ** 2; nn++; } let sl = 0; for (let c = 1; c < n; c++) sl += Math.abs(z[c] - z[c - 1]) / g.dx[c / w | 0]; { const Q = blur(base2, w, h, 3), Q2 = blur(base2, w, h, 14); let a = 0, b = 0; for (let c = 0; c < n; c++) { a += (base2[c] - Q[c]) ** 2; b += (Q[c] - Q2[c]) ** 2; } log('底图 小尺度', Math.sqrt(a / nn).toFixed(0), '中尺度', Math.sqrt(b / nn).toFixed(0)); } log('起伏 小尺度', Math.sqrt(sm / nn).toFixed(0), '中尺度', Math.sqrt(big / nn).toFixed(0), '平均东西坡度', (sl / nn).toFixed(2)); save('pv_box', b0, b1, b2, b3, 1100); process.exit(0); } if (PL) { save(`${RG.id}_all`, b0, b1, b2, b3, 1000); for (const [n, a, b, c, d] of RG.views ?? []) save(`${RG.id}_${n}`, a, b, c, d, 1100); log('完成'); process.exit(0); } save('pv_all', BOX.lon0, BOX.lon1, BOX.lat0, BOX.lat1, 1000); save('pv_xizhou', 108.7, 110.7, 33.1, 34.5, 1100); save('pv_loess', 109, 111.5, 36.2, 38.4, 1100); save('pv_ruigu', 107, 109.4, 32.2, 33.8, 1100);
}
log('完成');
