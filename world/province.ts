// 河谷行省的精细高程和水系：用 ETOPO 2022 的 15 角秒真实高程做底（先跑 world/dem.py），再离线算一遍降雨侵蚀，让谷网连通、河水顺流而下。
// 没有 assets_src/dem15.bin 时退回 1 角分的底图，四公里以下的起伏全靠侵蚀。
//   npx esbuild world/province.ts --bundle --platform=node --format=esm --outfile=assets_src/province.mjs && node --max-old-space-size=9000 assets_src/province.mjs [--k=300] [--out=assets/earth] [--png=shots]
// 写出 province.bin（HGT1，带 scale）和 streams.bin（STR1：干支流折线，每点经度、纬度、水位、半宽）。
// 原则：山脊和谷地的位置保持真实，侵蚀只负责疏通和磨出更细的支谷；天水、黄河、长江按 rivers.json 的走向做侵蚀基准面。改了 edit.py 或 rivers.json 以后要重跑。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { decodeHeights, sampleGrid, type HeightGrid } from '../src/shared/terrain.ts';
import { D2R, R } from '../src/shared/geo.ts';
import { G, gnoise3 as gn, ihash, smooth, clamp } from '../src/shared/noise.ts';
import { halfOf } from '../src/shared/water.ts';
import riverSrc from './rivers.json';
import { RIVER } from '../src/scenes/city/plan.ts';
import { corridor, dry, setCity } from './corridor.ts';

const arg = (k: string, d: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const K = +arg('k', '300'), OUT = arg('out', 'assets/earth'), PNG = arg('png', ''), [b0, b1, b2, b3] = arg('box', '103.2,114.7,29.1,45.7').split(',').map(Number), BOX = { lon0: b0, lon1: b1, lat0: b2, lat1: b3 }; // --box 只用来小范围试参数
const t0 = Date.now(), log = (...a: unknown[]) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4) + 's', ...a);
const MY = D2R * R; // 一度的米数
const gnoise3 = (x: number, y: number, z: number) => { gn(x, y, z); return G.v; };
const buf = readFileSync('assets/earth/height_hi.bin'), hi: HeightGrid = await decodeHeights(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) as ArrayBuffer);

// 真实高程，加上 edit.py 在 1 角分底图上做过的改动（大裂谷）。两份数据同源，相减正好是改动量
const dem: HeightGrid | undefined = existsSync('assets_src/dem15.bin') ? (() => { const b = readFileSync('assets_src/dem15.bin'), n = b.readUInt32LE(4), m = JSON.parse(b.subarray(8, 8 + n).toString()); return { ...m, data: new Int16Array(b.buffer.slice(b.byteOffset + 8 + n, b.byteOffset + b.length) as ArrayBuffer), ox: 0, oy: 0, cw: m.w, ch: m.h, scale: .25 }; })() : undefined;
const edit = dem ? (() => { const k = 4, w = dem.w / k, h = dem.h / k, d = new Int16Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) t += dem.data[(y * k + j) * dem.w + x * k + i]; const lon = dem.lon0 + (x + .5) / 60, lat = dem.lat1 - (y + .5) / 60, e = lat > 44.95 ? 0 : sampleGrid(hi, lon, lat) - t / (k * k) * .25; d[y * w + x] = Math.abs(e) < 3 ? 0 : Math.round(e); } return { ...dem, w, h, cw: w, ch: h, data: d, scale: 1 } as HeightGrid; })() : undefined;
const real = (lon: number, lat: number): number => { if (!dem || lat > 44.98) return sampleGrid(hi, lon, lat); const v = sampleGrid(dem, lon, lat) + sampleGrid(edit!, lon, lat), k = smooth(44.6, 44.97, lat); return k > 0 ? v + (sampleGrid(hi, lon, lat) - v) * k : v; };

setCity(RIVER.filter((_, i) => i % 8 === 0).map(q => [q[0] / 1000, -q[1] / 1000])); const belt = corridor(real); // 南部平原带
const top = (lon: number, lat: number): number => belt(lon, lat, real(lon, lat));

// ── 干流：顺流水位 ──
interface Main { id: string; p: [number, number][]; lv: number[]; hw: number[] }
const inBox = (x: number, y: number, m = 0) => x > BOX.lon0 - m && x < BOX.lon1 + m && y > BOX.lat0 - m && y < BOX.lat1 + m;
function mains(): Main[] {
  const out: Main[] = [];
  for (const r of riverSrc as unknown as { id: string; width: number; pts: [number, number][]; lv?: (number | null)[]; even?: boolean }[]) {
    if (!r.pts.some(p => inBox(p[0], p[1]))) continue;
    let q = r.pts.map(p => [p[0], p[1]] as [number, number]); for (let k = 0; k < 3; k++) q = q.map((p, i) => i && i < q.length - 1 ? [p[0] * .5 + (q[i - 1][0] + q[i + 1][0]) * .25, p[1] * .5 + (q[i - 1][1] + q[i + 1][1]) * .25] : p);
    const m = q.map(p => { const k = 1 / Math.cos(p[1] * D2R); let v = sampleGrid(hi, p[0], p[1]); for (let a = 0; a < 6; a++) v = Math.min(v, sampleGrid(hi, p[0] + Math.sin(a) * .013 * k, p[1] + Math.cos(a) * .013)); return v; }), set = r.lv?.some(v => v != null) ? r.lv : undefined;
    // 与 buildRivers 同一套水位，接上行省外面的河段；再改成顺流不升
    let run = 1e9; const lv = m.map(v => { run = Math.min(run, v); return Math.max(run, v - 260); }); for (let k = 0; k < 4; k++) for (let i = 1, a = lv[0]; i < lv.length - 1; i++) { const b = lv[i]; lv[i] = b * .5 + (a + lv[i + 1]) * .25; a = b; }
    const n = q.length, hw = q.map((_, i) => halfOf(r, i / (n - 1))); let cut = -1, cut2 = -1;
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

// ── 网格 ──
class Grid {
  w: number; h: number; n: number; dy: number; dx: Float64Array;
  constructor(public k: number) { this.w = Math.round((BOX.lon1 - BOX.lon0) * k); this.h = Math.round((BOX.lat1 - BOX.lat0) * k); this.n = this.w * this.h; this.dy = MY / k; this.dx = new Float64Array(this.h); for (let y = 0; y < this.h; y++) this.dx[y] = this.dy * Math.cos(this.lat(y) * D2R); }
  lat(y: number) { return BOX.lat1 - (y + .5) / this.k; } lon(x: number) { return BOX.lon0 + (x + .5) / this.k; }
}
const tmpB = { a: new Float64Array(0) };
/** 两次盒式模糊，半径 r 格；边缘夹住 */
function blur(a: Float32Array, w: number, h: number, r: number, times = 2): Float32Array {
  if (tmpB.a.length < Math.max(w, h) + 2 * r + 2) tmpB.a = new Float64Array(Math.max(w, h) + 2 * r + 2); const P = tmpB.a, o = Float32Array.from(a), k = 1 / (2 * r + 1);
  for (let t = 0; t < times; t++) {
    for (let y = 0; y < h; y++) { const b = y * w; let s = 0; for (let i = 0; i < w + 2 * r + 1; i++) { P[i] = s; s += o[b + Math.max(0, Math.min(w - 1, i - r))]; } P[w + 2 * r + 1] = s; for (let x = 0; x < w; x++) o[b + x] = (P[x + 2 * r + 1] - P[x]) * k; }
    const C = 64; const S = new Float64Array((h + 2 * r + 2) * C); for (let x0 = 0; x0 < w; x0 += C) { const c = Math.min(C, w - x0); for (let i = 0; i < h + 2 * r + 1; i++) { const b = Math.max(0, Math.min(h - 1, i - r)) * w + x0; for (let j = 0; j < c; j++) S[(i + 1) * C + j] = S[i * C + j] + o[b + j]; } for (let y = 0; y < h; y++) for (let j = 0; j < c; j++) o[y * w + x0 + j] = (S[(y + 2 * r + 1) * C + j] - S[y * C + j]) * k; }
  }
  return o;
}
function upsample(a: Float32Array, g: Grid, G2: Grid): Float32Array { // 双三次
  const o = new Float32Array(G2.n), r = g.k / G2.k, cr = (t: number) => { const t2 = t * t, t3 = t2 * t; return [.5 * (-t3 + 2 * t2 - t), .5 * (3 * t3 - 5 * t2 + 2), .5 * (-3 * t3 + 4 * t2 + t), .5 * (t3 - t2)]; };
  const WX = Array.from({ length: G2.w }, (_, x) => { const f = (x + .5) * r - .5, i = Math.floor(f); return { i, w: cr(f - i) }; }), cx = (i: number) => Math.max(0, Math.min(g.w - 1, i));
  const row = new Map<number, Float32Array>(), get = (j: number) => { j = Math.max(0, Math.min(g.h - 1, j)); let q = row.get(j); if (!q) { q = new Float32Array(G2.w); const b = j * g.w; for (let x = 0; x < G2.w; x++) { const { i, w } = WX[x]; q[x] = a[b + cx(i - 1)] * w[0] + a[b + cx(i)] * w[1] + a[b + cx(i + 1)] * w[2] + a[b + cx(i + 2)] * w[3]; } row.set(j, q); if (row.size > 8) row.delete(row.keys().next().value!); } return q; };
  for (let y = 0; y < G2.h; y++) { const f = (y + .5) * r - .5, j = Math.floor(f), w = cr(f - j), A = get(j - 1), B = get(j), C = get(j + 1), D = get(j + 2); for (let x = 0; x < G2.w; x++) o[y * G2.w + x] = A[x] * w[0] + B[x] * w[1] + C[x] * w[2] + D[x] * w[3]; }
  return o;
}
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

/** 定点校准：没有场景的城市（瑞谷市在南部平原带里，不用校准），中心点的高度要和真实高程一致。周围两公里的起伏收到三成（城建在缓坡上；成品取样时还会偏几百米，坡太陡就对不准），也不让侵蚀把中心放到细小的山脊或沟里。[经度, 纬度, 真实高程, 半径（米）] */
const ANCHOR: [number, number, number, number][] = [[107.2, 33.6, 1639, 2000]];
function anchor(g: Grid, f: (c: number, w: number, a: number) => void): void { ANCHOR.forEach(([lo, la, , r], a) => { const cx = (lo - BOX.lon0) * g.k, cy = (BOX.lat1 - la) * g.k, m = Math.ceil(r * 2.4 / g.dy); for (let y = Math.max(1, Math.floor(cy) - m); y < Math.min(g.h - 1, cy + m); y++) for (let x = Math.max(1, Math.floor(cx - m * 1.4)); x < Math.min(g.w - 1, cx + m * 1.4); x++) { const w = 1 - smooth(r * .6, r * 2.2, Math.hypot((x + .5 - cx) * g.dx[y], (y + .5 - cy) * g.dy)); if (w > 0) f(y * g.w + x, w, a); } }); }

const DX = [-1, 0, 1, -1, 1, -1, 0, 1], DY = [-1, -1, -1, 0, 0, 1, 1, 1];
interface State { g: Grid; z: Float32Array; base: Float32Array; ks: Float32Array; fix: Uint8Array; fz: Float32Array; A: Float32Array; rec: Int32Array; order: Int32Array }
/** 从出口往上淹没（桶队列）：得到无洼地的流向和从低到高的顺序 */
function route(s: State, wk: { rank: Int32Array; next: Int32Array; head: Int32Array; tail: Int32Array; seen: Uint8Array }): void {
  const { g, z, fix, rec, order } = s, { w, h, n } = g, { rank, next, head, tail, seen } = wk, Q = 5, NB = head.length; head.fill(-1); seen.fill(0); rank.fill(-1); let cnt = 0;
  const push = (c: number, b: number) => { next[c] = -1; if (head[b] < 0) head[b] = c; else next[tail[b]] = c; tail[b] = c; }, bk = (v: number) => Math.max(0, Math.min(NB - 1, (v + 50) * Q | 0));
  for (let c = 0; c < n; c++) { const x = c % w, y = c / w | 0; if (fix[c] || !x || !y || x === w - 1 || y === h - 1) { seen[c] = 1; rec[c] = c; push(c, bk(z[c])); } }
  for (let b = 0; b < NB; b++) while (head[b] >= 0) {
    const c = head[b]; head[b] = next[c]; rank[c] = cnt; order[cnt++] = c; const x = c % w, y = c / w | 0;
    if (rec[c] !== c) { const dx = g.dx[y], dy = g.dy, dg = Math.hypot(dx, dy); let bs = 0, br = rec[c]; const hs = ihash(x, y, 7); for (let i = 0; i < 8; i++) { const e = c + DY[i] * w + DX[i]; if (rank[e] < 0) continue; const sl = (z[c] - z[e]) / (DX[i] ? DY[i] ? dg : dx : dy) * (1 - JIT * .5 + JIT * ((hs >>> i * 3 & 7) / 7)); if (sl > bs) { bs = sl; br = e; } } rec[c] = br; }
    for (let i = 0; i < 8; i++) { const X = x + DX[i], Y = y + DY[i]; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const e = Y * w + X; if (seen[e]) continue; seen[e] = 1; rec[e] = c; push(e, Math.max(b, bk(z[e]))); }
  }
}
function drain(s: State): void { const { g, A, rec, order } = s; for (let c = 0; c < g.n; c++) A[c] = g.dx[c / g.w | 0] * g.dy; for (let i = g.n - 1; i >= 0; i--) { const c = order[i], r = rec[c]; if (r !== c) A[r] += A[c]; } }

const CREEP = +arg('creep', dem ? '.15' : '.6'), LP = +arg('lp', dem ? '380' : '1800'), TAL = +arg('tal', dem ? '1.1' : '.45'), NOI = +arg('noi', '.5'), GAIN = +arg('gain', dem ? '.6' : '.2'), ADP = +arg('adp', '.01'), JIT = +arg('jit', '.9'), KS = +arg('ks', '1');
function erode(s: State, iters: number, dt: number, lpR: number): void {
  const { g, z, base, ks, fix, fz, A, rec, order } = s, { w, h, n } = g, wk = { rank: new Int32Array(n), next: new Int32Array(n), head: new Int32Array(32000), tail: new Int32Array(32000), seen: new Uint8Array(n) }, LB = blur(base, w, h, lpR);
  const AC = 7e5, T = new Float32Array(w * 2); // 汇水不到 0.7 平方公里的是坡面，不下切
  for (let it = 0; it < iters; it++) {
    const last = it === iters - 1; if (last || !(it & 1)) { route(s, wk); drain(s); }
    for (let i = 0; i < n; i++) {
      const c = order[i], r = rec[c]; if (r === c) { if (fix[c]) z[c] = fz[c]; continue; }
      const y = c / w | 0, dx = c % w - r % w, dy = y - (r / w | 0), dist = dx ? dy ? Math.hypot(g.dx[y], g.dy) : g.dx[y] : g.dy, a = A[c], F = dt * Math.pow(a, .45) * (a < AC * 3 ? a * a / (a * a + AC * AC) : 1) / dist, u = z[c] + (last ? 0 : dt * ks[c]);
      let v = (u + F * z[r]) / (1 + F); if (v < z[r] + .02) v = z[r] + .02 + (c * 7919 & 63) * .004; const m = z[r] + TAL * dist; z[c] = v > m ? m : v;
    }
    if (!last) { const LZ = blur(z, w, h, lpR); let e = 0; for (let c = 0; c < n; c++) { const d = LB[c] - LZ[c]; e += Math.abs(d); if (!fix[c]) { z[c] += d * GAIN; const q = ks[c] + clamp(d, -120, 120) * ADP; ks[c] = q < .4 ? .4 : q > 110 ? 110 : q; } } if (it % 10 === 9) log(`  k=${g.k} 第 ${it + 1} 轮，低频偏差 ${(e / n).toFixed(1)} 米`); }
    // 坡面蠕动：坡面磨圆，沟床不动
    for (let y = 0; y < h; y++) { const b = y * w, cur = (y & 1) * w, pre = (y & 1 ^ 1) * w; for (let x = 0; x < w; x++) T[cur + x] = z[b + x]; if (!y || y === h - 1) continue; for (let x = 1; x < w - 1; x++) { const c = b + x; if (fix[c]) continue; const l = (T[pre + x] + z[c + w] + T[cur + x - 1] + T[cur + x + 1]) * .25 - T[cur + x]; z[c] += l * CREEP * (l < 0 ? 1 : 1 - smooth(4e5, 5e6, A[c])); } }
    anchor(g, (c, q) => { if (!fix[c]) z[c] += (base[c] - z[c]) * q * .85; });
  }
  route(s, wk); drain(s);
}

/** 某一级的底图、陡度和干流 */
function setup(k: number, prev?: State): State {
  const g = new Grid(k), base = new Float32Array(g.n), reach = 9000; for (let y = 0, c = 0; y < g.h; y++) for (let x = 0; x < g.w; x++, c++) base[c] = top(g.lon(x), g.lat(y));
  const km = Math.max(1, Math.round(2600 / g.dy)), m = blur(base, g.w, g.h, km), sq = new Float32Array(g.n); for (let c = 0; c < g.n; c++) { const d = base[c] - m[c]; sq[c] = d * d; } const v = blur(sq, g.w, g.h, km);
  const f = riverField(g, reach), ks = prev ? upsample(prev.ks, prev.g, g) : new Float32Array(g.n), fix = new Uint8Array(g.n), fz = new Float32Array(g.n), z = prev ? upsample(prev.z, prev.g, g) : new Float32Array(g.n);
  for (let y = 0, c = 0; y < g.h; y++) { const la = g.lat(y), cl = Math.cos(la * D2R); for (let x = 0; x < g.w; x++, c++) {
    const lo = g.lon(x), X = Math.sin(lo * D2R) * cl * R, Y = Math.sin(la * D2R) * R, Z = Math.cos(lo * D2R) * cl * R, sd = Math.sqrt(v[c]), ll = loess(lo, la);
    // 离干流越远允许越高：干流两侧形成自然的河谷，不是一道直壁
    let b = base[c]; if (f.d[c] < reach) { const wob = 1 + gnoise3(X / 3100, Y / 3100, Z / 3100) * .9, wf = (350 + 900 * (1 - smooth(20, 160, sd))) * Math.max(.35, wob), e = Math.max(0, f.d[c] - wf), cap = f.lv[c] + 3 + e * (.045 + .16 * smooth(10, 130, sd)) + e * e * 6e-6; if (b > cap) b = cap + (b - cap) * smooth(4500, reach, f.d[c]); const lo2 = f.lv[c] + 2.5; if (b < lo2) b += (lo2 - b) * (1 - smooth(3000, reach, f.d[c]));
      if (f.d[c] < Math.max(wf, g.dy * .5)) { fix[c] = 1; fz[c] = f.d[c] < 0 ? f.lv[c] - 1 : f.lv[c] + 2.2 + 1.6 * gnoise3(X / 900, Y / 900, Z / 900) + Math.min(5, f.d[c] * .004); } }
    base[c] = b; if (prev) ks[c] = Math.max(.4, ks[c]); else ks[c] = KS * Math.max(.8, Math.max(sd * .42 * (1 - smooth(240, 420, sd) * .25), ll * Math.min(34, 6 + sd * .9)));
    // 起始噪声：给水系一个不规则的起点
    let q = 0; const amp = Math.min(130, .8 + sd * .5 + ll * 14) * NOI; if (dem) { const wl = g.dy * 4.5; z[c] = b + gnoise3(X / wl, Y / wl, Z / wl) * Math.min(10, .2 + sd * .05); } else if (!prev) { q = gnoise3(X / 5200, Y / 5200, Z / 5200) + .6 * gnoise3(X / 2500, Y / 2500, Z / 2500); z[c] = b + q * amp; } else { const wl = g.dy * 4.5; q = gnoise3(X / wl, Y / wl, Z / wl); z[c] += q * amp * (prev.g.k < 100 ? .32 : .16); }
    if (fix[c]) z[c] = fz[c];
  } }
  anchor(g, (c, q, a) => { if (fix[c]) return; const v = ANCHOR[a][2], d = (v - base[c]) * .7 * q; base[c] += d; z[c] += d; });
  return { g, z, base, ks, fix, fz, A: new Float32Array(g.n), rec: new Int32Array(g.n), order: new Int32Array(g.n) };
}

const plan = (dem ? [[300, +arg('it', '5'), +arg('dt', '.6')]] : [[37.5, 90, 3], [75, 45, 2.2], [150, 30, 1.4], [300, 20, 1]]).filter(p => p[0] <= K);
let S: State | undefined; for (const [k, it, dt] of plan) { S = setup(k, S); log(`k=${k} ${S.g.w}×${S.g.h}`); erode(S, it, dt, Math.max(1, Math.round(LP / S.g.dy))); }
const s = S!, base2 = s.base, g = s.g, { w, h, n } = g, z = s.z;

// ── 河网：汇水面积够大的格子连成折线 ──
interface Line { lon: number[]; lat: number[]; lv: number[]; hw: number[]; main?: string }
const arid = (lon: number, lat: number) => smooth(37.8, 40, lat + (109 - lon) * .25), lines: Line[] = MAIN.map(m => ({ lon: m.p.map(p => p[0]), lat: m.p.map(p => p[1]), lv: m.lv, hw: m.hw, main: m.id }));
{
  const thr = (c: number) => { const lo = g.lon(c % w), la = g.lat(c / w | 0), a = arid(lo, la); return la > 40.9 || la > 39.2 && lo < 107.3 ? 1e18 : (dry(lo, la) ? 900 : 110 + 700 * a) * 1e6; }, isC = new Uint8Array(n), best = new Int32Array(n).fill(-1), into = new Uint8Array(n);
  for (let c = 0; c < n; c++) if (s.A[c] > thr(c) && !s.fix[c]) isC[c] = 1;
  // 汇水面积从上游往下只增不减，但干旱区门槛会升高：一旦成河就一直往下画
  for (let i = n - 1; i >= 0; i--) { const c = s.order[i]; if (isC[c]) { const r = s.rec[c]; if (r !== c && !s.fix[r]) isC[r] = 1; } }
  for (let c = 0; c < n; c++) if (isC[c]) { const r = s.rec[c]; if (r === c) continue; if (best[r] < 0 || s.A[c] > s.A[best[r]]) best[r] = c; into[r] = 1; }
  const raw: { L: Line; cells: number[] }[] = [];
  let tot = 0; for (let c0 = 0; c0 < n; c0++) { if (!isC[c0] || into[c0]) continue; const L: Line = { lon: [], lat: [], lv: [], hw: [] }; let c = c0, cells: number[] = [c0];
    for (;;) { const r = s.rec[c]; if (r === c) break; cells.push(r); if (s.fix[r] || best[r] !== c) break; c = r; }
    if (cells.length < 6) continue; tot += cells.length;
    let X = cells.map(q => g.lon(q % w)), Y = cells.map(q => g.lat(q / w | 0)); const V = cells.map(q => z[q]), A = cells.map((q, i) => s.fix[q] || i === cells.length - 1 ? s.A[cells[Math.max(0, i - 1)]] : s.A[q]);
    for (let k = 0; k < 5; k++) { const sm = (a: number[]) => a.map((v, i) => i && i < a.length - 1 ? v * .5 + (a[i - 1] + a[i + 1]) * .25 : v); X = sm(X); Y = sm(Y); } for (let i = V.length - 2; i >= 0; i--) V[i] = Math.max(V[i], V[i + 1]);
    const step = 2, last = cells.length - 1; for (let i = 0; i <= last; i += step) { const j = i + step > last ? last : i; const a = A[j] / 1e6, lon = X[j], lat = Y[j], hw = clamp(Math.pow(a, .5) * (1 - .55 * arid(lon, lat)), 6, 260) * (.35 + .65 * smooth(0, 12, j)); L.lon.push(lon); L.lat.push(lat); L.lv.push(V[j] - .8); L.hw.push(hw); if (j === last) break; }
    // 汇入干流时一直接到河心
    const e = cells[last]; if (s.fix[e]) { let bd = 1e9, bp: number[] | undefined; for (const m of MAIN) for (let i = 0; i < m.p.length; i++) { const d = Math.hypot((m.p[i][0] - X[last]) * Math.cos(Y[last] * D2R), m.p[i][1] - Y[last]); if (d < bd) { bd = d; bp = [m.p[i][0], m.p[i][1], m.lv[i]]; } } if (bp && bd < .1) { const u = Math.min(1, .013 / Math.max(.001, bd)); L.lon.push(bp[0]); L.lat.push(bp[1]); L.lv.push(bp[2]); L.hw.push(L.hw.at(-1)! * 1.25); for (let i = L.lv.length - 2; i >= 0 && L.lv[i] < bp[2]; i--) L.lv[i] = bp[2]; void u; } }
    raw.push({ L, cells }); lines.push(L); }
  // 汇入别的支流时接到人家磨顺以后的河线上：磨顺会让河线偏开原来的格子一两百米，不接回去，支流就在河边断头
  { const own = new Int32Array(n).fill(-1), at = new Int32Array(n); raw.forEach(({ cells }, k) => { for (let i = 0; i + 1 < cells.length; i++) { own[cells[i]] = k; at[cells[i]] = i; } });
    const done = new Uint8Array(raw.length), snap = (j: number): void => { if (done[j]) return; done[j] = 1; const { L, cells } = raw[j], e = cells[cells.length - 1], k = own[e]; if (s.fix[e] || k < 0 || k === j) return; snap(k); /* 先接好下游那条 */
      const T = raw[k].L, q = at[e] / 2, m = L.lon.length - 1, c = Math.cos(L.lat[m] * D2R); let b = 1e9, X = 0, Y = 0, V = 0; for (let i = Math.max(0, Math.floor(q) - 4); i <= Math.min(T.lon.length - 2, q + 4); i++) { const ex = (T.lon[i + 1] - T.lon[i]) * c, ey = T.lat[i + 1] - T.lat[i], px = (L.lon[m] - T.lon[i]) * c, py = L.lat[m] - T.lat[i], t = clamp((px * ex + py * ey) / (ex * ex + ey * ey || 1)), d = Math.hypot(px - ex * t, py - ey * t); if (d < b) { b = d; X = T.lon[i] + (T.lon[i + 1] - T.lon[i]) * t; Y = T.lat[i] + ey * t; V = T.lv[i] + (T.lv[i + 1] - T.lv[i]) * t; } }
      if (b > .02) return; const dx = X - L.lon[m], dy = Y - L.lat[m], W = Math.min(6, m); for (let i = 0; i < W; i++) { const f = smooth(0, 1, 1 - i / W); L.lon[m - i] += dx * f; L.lat[m - i] += dy * f; } L.lv[m] = V; for (let i = m - 1; i >= 0 && L.lv[i] < L.lv[i + 1]; i--) L.lv[i] = L.lv[i + 1]; }; for (let j = 0; j < raw.length; j++) snap(j); }
  log('河网', lines.length, '条，点', lines.reduce((a, l) => a + l.lon.length, 0), '约', Math.round(tot * .4), '公里');
}
// ── 谷底：沿平滑后的河线把谷底压平，河漫滩宽度随汇水面积变化 ──
for (const L of lines) for (let i = 0; i + 1 < L.lon.length; i++) {
  const ax = L.lon[i], ay = L.lat[i], c = Math.cos(ay * D2R), ex = (L.lon[i + 1] - ax) * c * MY, ey = (L.lat[i + 1] - ay) * MY, l2 = Math.max(1, ex * ex + ey * ey), wf = L.main ? 0 : Math.min(1500, L.hw[i] * 3.2), rad = L.hw[i] + wf + 900, px = rad / (MY * c), py = rad / MY, bx = ax + ex / c / MY, by = ay + ey / MY;
  const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - px - BOX.lon0) * g.k)), x1 = Math.min(w - 1, Math.ceil((Math.max(ax, bx) + px - BOX.lon0) * g.k)), y0 = Math.max(0, Math.floor((BOX.lat1 - Math.max(ay, by) - py) * g.k)), y1 = Math.min(h - 1, Math.ceil((BOX.lat1 - Math.min(ay, by) + py) * g.k));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const qx = (g.lon(x) - ax) * c * MY, qy = (g.lat(y) - ay) * MY, t = clamp((qx * ex + qy * ey) / l2), d = Math.hypot(qx - ex * t, qy - ey * t) - L.hw[i] - wf, lv = L.lv[i] + (L.lv[i + 1] - L.lv[i]) * t, top = lv + 2 + Math.max(0, d) * .22 + Math.max(0, d) ** 2 * 2.2e-4, k = y * w + x; if (z[k] > top) z[k] = top; }
}

// ── 写出 ──
const SC = 4, H = new Int16Array(n), rough = blur(Float32Array.from(z, (v, c) => c % w ? Math.abs(v - z[c - 1]) : 0), w, h, 6, 1); // 平地 0.25 米一级，山地 1–2 米一级，山里省一半体积
for (let c = 0; c < n; c++) { const q = rough[c] > 24 ? 8 : rough[c] > 7 ? 4 : rough[c] > 2 ? 2 : 1; H[c] = Math.round(z[c] * SC / q) * q; }
{
  const lo = new Uint8Array(n * 2); for (let y = 0, c = 0; y < h; y++) for (let x = 0; x < w; x++, c++) { const p = !y ? x ? H[c - 1] : 0 : !x ? H[c - w] : H[c - 1] + H[c - w] - H[c - w - 1], d = H[c] - p & 0xffff; lo[c] = d & 255; lo[c + n] = d >> 8; }
  // 起伏换算：让两公里内起伏的读数与 1 角分底图一致
  const head = Buffer.from(JSON.stringify({ lon0: BOX.lon0, lon1: BOX.lon1, lat0: BOX.lat0, lat1: BOX.lat1, w, h, scale: 1 / SC, pred: 2 })), pre = Buffer.alloc(8); pre.write('HGT1'); pre.writeUInt32LE(head.length, 4); const body = deflateSync(lo, { level: 9 }); writeFileSync(`${OUT}/province.bin`, Buffer.concat([pre, head, body])); log('province.bin', (body.length / 1e6).toFixed(1), 'MB');
}
{
  const N = lines.reduce((a, l) => a + l.lon.length, 0), U = new Uint16Array(N * 4); let i = 0; const off: number[] = [0]; for (const l of lines) { for (let k = 0; k < l.lon.length; k++, i++) { U[i] = clamp((l.lon[k] - BOX.lon0 + .1) / (BOX.lon1 - BOX.lon0 + .2)) * 65535; U[i + N] = clamp((l.lat[k] - BOX.lat0 + .1) / (BOX.lat1 - BOX.lat0 + .2)) * 65535; U[i + N * 2] = Math.max(0, Math.round((l.lv[k] + 100) * 10)); U[i + N * 3] = Math.round(l.hw[k] * 10); } off.push(i); }
  const ends = MAIN.map((m, k) => ({ id: m.id, line: k })), D = new Uint16Array(N * 4); for (let b = 0; b < 4; b++) for (let k = 0; k < N; k++) D[b * N + k] = U[b * N + k] - (k ? U[b * N + k - 1] : 0); const by = new Uint8Array(N * 8); for (let k = 0; k < N * 4; k++) { by[k] = D[k] & 255; by[k + N * 4] = D[k] >> 8; }
  const head = Buffer.from(JSON.stringify({ box: [BOX.lon0 - .1, BOX.lon1 + .1, BOX.lat0 - .1, BOX.lat1 + .1], n: N, len: lines.map(l => l.lon.length), main: ends })), pre = Buffer.alloc(8); pre.write('STR1'); pre.writeUInt32LE(head.length, 4); const body = deflateSync(by, { level: 9 }); writeFileSync(`${OUT}/streams.bin`, Buffer.concat([pre, head, body])); log('streams.bin', ((body.length + head.length) / 1e3).toFixed(0), 'KB'); void off;
}
if (PNG) { // 晕渲图，自查用
  const PV = 1, save = (name: string, lon0: number, lon1: number, lat0: number, lat1: number, W: number) => { const x0 = Math.round((lon0 - BOX.lon0) * g.k), x1 = Math.round((lon1 - BOX.lon0) * g.k), y0 = Math.round((BOX.lat1 - lat1) * g.k), y1 = Math.round((BOX.lat1 - lat0) * g.k), st = Math.max(1, (x1 - x0) / W), HH = Math.floor((y1 - y0) / st * 1.2), WW = Math.floor((x1 - x0) / st), o = Buffer.alloc(HH * (WW * 3 + 1));
    for (let y = 0; y < HH; y++) for (let x = 0; x < WW; x++) { const X = Math.min(w - 2, Math.max(1, x0 + Math.floor(x * st))), Y = Math.min(h - 2, Math.max(1, y0 + Math.floor(y * st / 1.2))), c = Y * w + X, e = (z[c + 1] - z[c - 1]) / 2 / g.dx[Y], q = (z[c - w] - z[c + w]) / 2 / g.dy, l = clamp((.707 + (e * .5 - q * .5) * PV) / Math.sqrt(1 + (e * e + q * q) * PV * PV)) ** 1.3 * 1.25, t = clamp(z[c] / 3000), riv = s.fix[c] && z[c] < 1e9 ? 1 : s.A[c] > 3e8 ? .7 : 0, i = y * (WW * 3 + 1) + 1 + x * 3; o[i] = l * (110 + 120 * t) * (1 - riv * .7); o[i + 1] = l * (140 + 70 * t) * (1 - riv * .4); o[i + 2] = l * (100 + 100 * t) + riv * 90; }
    writeFileSync(`${PNG}/${name}.png`, png(WW, HH, o)); };
  if (process.argv.some(a => a.startsWith('--box='))) { let sm = 0, big = 0, nn = 0; const q = blur(z, w, h, 3), q9 = blur(z, w, h, 14); for (let c = 0; c < n; c++) { sm += (z[c] - q[c]) ** 2; big += (q[c] - q9[c]) ** 2; nn++; } let sl = 0; for (let c = 1; c < n; c++) sl += Math.abs(z[c] - z[c - 1]) / g.dx[c / w | 0]; { const Q = blur(base2, w, h, 3), Q2 = blur(base2, w, h, 14); let a = 0, b = 0; for (let c = 0; c < n; c++) { a += (base2[c] - Q[c]) ** 2; b += (Q[c] - Q2[c]) ** 2; } log('底图 小尺度', Math.sqrt(a / nn).toFixed(0), '中尺度', Math.sqrt(b / nn).toFixed(0)); } log('起伏 小尺度', Math.sqrt(sm / nn).toFixed(0), '中尺度', Math.sqrt(big / nn).toFixed(0), '平均东西坡度', (sl / nn).toFixed(2)); save('pv_box', b0, b1, b2, b3, 1100); process.exit(0); } save('pv_all', BOX.lon0, BOX.lon1, BOX.lat0, BOX.lat1, 1000); save('pv_xizhou', 108.7, 110.7, 33.1, 34.5, 1100); save('pv_loess', 109, 111.5, 36.2, 38.4, 1100); save('pv_ruigu', 107, 109.4, 32.2, 33.8, 1100);
}
function png(w: number, h: number, raw: Buffer): Buffer { const T = new Int32Array(256).map((_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xedb88320 : c >>> 1; return c; }), ch = (t: string, d: Buffer) => { const b = Buffer.concat([Buffer.from(t), d]); let c = -1; for (const x of b) c = T[(c ^ x) & 255] ^ c >>> 8; const o = Buffer.alloc(8 + b.length); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeInt32BE(~c, b.length + 4); return o; }, q = Buffer.alloc(13); q.writeUInt32BE(w, 0); q.writeUInt32BE(h, 4); q[8] = 8; q[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', q), ch('IDAT', deflateSync(raw)), ch('IEND', Buffer.alloc(0))]); }
log('完成');
