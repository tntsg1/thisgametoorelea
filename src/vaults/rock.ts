// 避难所周围的岩土：开挖面。坐标相对避难所中心和入口地面，在 Worker 里生成。
// 地层顺序：表土、心土、黏土、风化岩、基岩。原文没写地质，这里按山前丘陵的常见剖面推测。
import { clamp, noise2 as raw, rng, smooth } from '../shared/noise.ts';
/** 共享噪声的范围是 -1 到 1，这里换成 0 到 1，中值 0.5 */
const noise2 = (x: number, y: number, seed: number) => clamp(raw(x, y, seed) * .8 + .5);
/** 坑壁一侧能覆盖的范围：避难所两侧的余量加上朝镜头放宽的最大值 */
export interface Dig { /** 西、北、南三侧离中心多远 */ h: number; /** 南侧另算时的距离 */ south?: number; east: number; extra: number; deep: number; /** 全貌坑底的高度 */ bed: number; /** 不要这一侧的岩壁（0 西 1 北 2 东 3 南）：剖面自己画土层 */ bare?: number; /** 坑壁和坑底的格距，坑很大时放宽，默认按深度定 */ du?: number; s?: number }
export const REACH: Dig = { h: 94, east: 184, extra: 165, deep: 132, bed: -114.5 };
/** 分段：贴图名、上下界（米） */
export interface Part { tex: 'dirt' | 'gravel' | 'cliff' | 'steel'; pos: Float32Array; nor: Int8Array; uv: Float32Array; col: Uint8Array; idx: Uint32Array; /** 坑沿跟随地面：每个顶点受地面起伏影响的比例按深度算，只有土层需要 */ rim: boolean; /** 很高的岩台单独成一块，镜头转到这个 x 以东时不画，免得挡住后面的竖井 */ ledge?: number; /** 岩台在西边：崖面朝东，规则反过来 */ west?: boolean; /** 三角形按方块分组，画不到的组不提交。每组十个数：起点、个数、球心三个、半径、x 和 z 的范围 */ tiles: Float32Array }
const SOIL = 11, WEATH = 27, BENCHES = [11.5, 36, 63, 90, 131, 175, 222, 270, 318, 366, 414, 462];
type C3 = [number, number, number]; const lerp = (a: C3, b: C3, t: number): C3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** 基岩的层序：厚薄不一，硬层突出，软层凹进 */
const BEDS = (() => { const r = rng(77), o: { d: number; hard: number; c: C3 }[] = [], P: C3[] = [[.33, .285, .225], [.2, .185, .165], [.42, .36, .275], [.125, .12, .115], [.27, .205, .15], [.38, .35, .305]]; let d = 14, last = 0; while (d < 960) { let c = r() * P.length | 0; if (c === last) c = (c + 1) % P.length; last = c; const hard = r(); o.push({ d, hard, c: P[c] }); d += hard > .45 ? 3 + r() * 6 : 1.3 + r() * 2.2; } return o; })();
const bed = (s: number) => { let a = 0, b = BEDS.length - 1; while (a < b) { const m = a + b + 1 >> 1; BEDS[m].d <= s ? a = m : b = m - 1; } return a; };
/** 每个深度的行：土层密，深处疏，层界和台阶处加密 */
const rowsOf = (deep: number, BENCH: number[], du = 0) => { const o = [0, .22, .5, .62, 1.1, 1.8, 2.6, 3.4, 4]; for (let d = 5; d < SOIL; d++) o.push(d); for (let d = SOIL; d < deep; d += Math.max(d < 130 ? 1.6 : 2.7, du * (d < 60 ? .5 : 1))) o.push(d); for (const b of BENCH) o.push(b + .02, b + .75); return o.sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > .12); };
const parts = () => ({ pos: [] as number[], nor: [] as number[], uv: [] as number[], col: [] as number[], idx: [] as number[] }); type Raw = ReturnType<typeof parts>;
const pack = (tex: Part['tex'], r: Raw, rim = false): Part => { const pos = new Float32Array(r.pos), idx = new Uint32Array(r.idx), tiles = tile(pos, idx); return { tex, rim, tiles, pos, nor: new Int8Array(r.nor.map(v => Math.round(clamp(v, -1, 1) * 127))), uv: new Float32Array(r.uv), col: new Uint8Array(r.col.map(v => clamp(v * 2) * 255)), idx }; };
/** 把三角形按所在的方块重新排序，同一块的连在一起。整面岩壁长几百米到一公里，镜头里往往只有一小段 */
export function tile(pos: Float32Array, idx: Uint32Array): Float32Array {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { const e = i % 3; if (pos[i] < lo[e]) lo[e] = pos[i]; if (pos[i] > hi[e]) hi[e] = pos[i]; }
  const span = Math.max(...hi.map((v, e) => v - lo[e])), T = span > 700 ? 90 : 60, n = lo.map((v, e) => hi[e] - v < T * .7 ? 1 : Math.ceil((hi[e] - v) / T)), N = idx.length / 3, cell = new Uint32Array(N), num = new Uint32Array(n[0] * n[1] * n[2] + 1), at = (t: number, e: number) => (pos[idx[t * 3] * 3 + e] + pos[idx[t * 3 + 1] * 3 + e] + pos[idx[t * 3 + 2] * 3 + e]) / 3;
  for (let t = 0; t < N; t++) { let c = 0; for (let e = 0; e < 3; e++) c = c * n[e] + Math.min(n[e] - 1, Math.floor((at(t, e) - lo[e]) / T)); cell[t] = c; num[c + 1]++; } for (let i = 1; i < num.length; i++) num[i] += num[i - 1];
  const src = idx.slice(), put = num.slice(), out: number[] = []; for (let t = 0; t < N; t++) { const q = put[cell[t]]++ * 3; idx[q] = src[t * 3]; idx[q + 1] = src[t * 3 + 1]; idx[q + 2] = src[t * 3 + 2]; }
  for (let c = 0; c + 1 < num.length; c++) { const a = num[c] * 3, b = num[c + 1] * 3; if (a === b) continue; const l = [1e9, 1e9, 1e9], h = [-1e9, -1e9, -1e9]; for (let i = a; i < b; i++) for (let e = 0; e < 3; e++) { const v = pos[idx[i] * 3 + e]; if (v < l[e]) l[e] = v; if (v > h[e]) h[e] = v; } out.push(a, b - a, (l[0] + h[0]) / 2, (l[1] + h[1]) / 2, (l[2] + h[2]) / 2, Math.hypot(h[0] - l[0], h[1] - l[1], h[2] - l[2]) / 2, l[0], h[0], l[2], h[2]); }
  return new Float32Array(out);
}

/** side：0 西（朝东）、1 北（朝南）、2 东、3 南。几何以坑沿平面为 0，朝坑内为正；沿墙坐标 u 是固定的世界位置，坑壁平移时地层不会跟着滑动 */
export function rockWall(side: number, dig = REACH): Part[] {
  const REACH = dig, DU = dig.du ?? (dig.deep > 200 ? 2.7 : 1.8), BENCH = BENCHES.filter(b => b < dig.deep - 30 || b < 91), ROWS = rowsOf(dig.deep, BENCH, dig.du);
  const alongZ = side % 2 === 0, sgn = side < 2 ? 1 : -1, u0 = -REACH.h - REACH.extra - 6, u1 = (alongZ ? Math.max(REACH.h, REACH.south ?? 0) : REACH.east) + REACH.extra + 6, nu = Math.round((u1 - u0) / DU), sd = side * 41.7 + 3;
  const fault = [-61, -40, 33, 72][side], thr = [3.4, -2.6, 4.2, -3.1][side]; // 每面一条小断层，两侧地层错开几米
  const strat = (u: number, d: number) => d + u * .035 + (noise2(u / 70, d / 90, sd) - .5) * 9 + (noise2(u / 13, d / 21, sd + 1) - .5) * 1.4 + (u > fault + d * .3 ? thr : 0);
  const face = (u: number, d: number) => { // 朝坑内突出多少米
    let v = Math.min(d, SOIL) * .17; for (const b of BENCH) v += 1.55 * smooth(0, .7, d - b - (noise2(u / 26, b, sd + 2) - .5) * 1.6); const fresh = smooth(SOIL + 2, WEATH, d), s = strat(u, d), k = bed(s), e = s - BEDS[k].d, th = (BEDS[k + 1]?.d ?? 999) - BEDS[k].d;
    const joint = noise2(Math.floor((u + k * 1.7) / 3.4) * 3.71, k * 5.3, sd + 3) - .5; v += fresh * ((BEDS[k].hard - .5) * 1.15 * smooth(0, .5, Math.min(e, th - e)) + joint * .8 + (noise2(u / 2.6, d / 2.1, sd + 4) - .5) * .5); v += (1 - fresh) * ((noise2(u / 7, d / 5, sd + 5) - .5) * 1.1 + (noise2(u / 2.4, d / 2, sd + 6) - .5) * .45);
    v -= smooth(.84, 1, noise2(u / 9, d / 40, sd + 7)) * .5 * (1 - fresh); return v * smooth(0, 1.6, d); };
  const colour = (u: number, d: number): C3 => { const n = noise2(u / 5, d / 3.1, sd + 8), w = d + (noise2(u / 16, d / 9, sd + 9) - .5) * Math.min(d, 5) * 1.1; if (w < .55) return [.07, .052, .036]; const soil = lerp([.2, .145, .095], [.27, .185, .115], smooth(3.2, 5, w)), wea = lerp([.31, .24, .165], [.27, .235, .19], smooth(SOIL, WEATH, w)), s = strat(u, d), b = BEDS[bed(s)].c; let c = w < SOIL ? soil : lerp(wea, b, smooth(WEATH - 9, WEATH + 1, w)); const seep = smooth(.86, 1, noise2(u / 6, d / 46, sd + 10)) * smooth(8, 20, d); c = lerp(c, [c[0] * .62, c[1] * .62, c[2] * .64], seep * .7); const g = .9 + .2 * n; return [c[0] * g, c[1] * g, c[2] * g]; };
  const W = nu + 1, H = ROWS.length, F = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) F[j * W + i] = face(u0 + i * DU, ROWS[j]);
  const at = (i: number, j: number): C3 => { const u = u0 + i * DU, f = F[j * W + i] * sgn; return alongZ ? [f, -ROWS[j], u] : [u, -ROWS[j], f]; }, out: Part[] = [];
  for (const [tex, d0, d1, m] of [['dirt', 0, SOIL, 2.4], ['gravel', SOIL, WEATH, 2], ['cliff', WEATH, 1e9, 13]] as const) {
    const r = parts(), a = Math.max(0, ROWS.findIndex(d => d >= d0) - (d0 ? 1 : 0)); let b = ROWS.findIndex(d => d >= d1); if (b < 0) b = H - 1;
    for (let j = a; j <= b; j++) for (let i = 0; i < W; i++) {
      const p = at(i, j), i0 = Math.max(0, i - 1), i1 = Math.min(W - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(H - 1, j + 1), fu = (F[j * W + i1] - F[j * W + i0]) / ((i1 - i0) * DU), fd = (F[j1 * W + i] - F[j0 * W + i]) / (ROWS[j1] - ROWS[j0]), l = Math.hypot(1, fu, fd), n = 1 / l * sgn;
      r.pos.push(...p); alongZ ? r.nor.push(n, fd / l, -fu / l, 0) : r.nor.push(-fu / l, fd / l, n, 0); r.uv.push((u0 + i * DU) / m, -(ROWS[j] + Math.abs(F[j * W + i]) * .7) / m); const occl = 1 - .35 * smooth(0, .6, (F[Math.max(0, j - 1) * W + i] - F[j * W + i])); r.col.push(...colour(u0 + i * DU, ROWS[j]).map(v => v * occl), .5);
      if (i < nu && j < b) { const q = (j - a) * W + i; (alongZ ? sgn > 0 : sgn < 0) ? r.idx.push(q, q + 1, q + W, q + 1, q + W + 1, q + W) : r.idx.push(q, q + W, q + 1, q + 1, q + W, q + W + 1); }
    }
    out.push(pack(tex, r, d0 < WEATH));
  }
  // 台阶内侧的钢围檩和锚头：每级台阶下方一道
  const st = parts(), box = (c: C3, h: C3, k: number) => { for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const o = st.pos.length / 3, a = (ax + 1) % 3, b = (ax + 2) % 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[ax] = c[ax] + h[ax] * s; p[a] = c[a] + h[a] * x * s; p[b] = c[b] + h[b] * y; st.pos.push(p[0], p[1], p[2]); const n = [0, 0, 0, 0]; n[ax] = s; st.nor.push(...n); st.uv.push(p[a] / 1.6, p[b] / 1.6); st.col.push(.2 * k, .19 * k, .175 * k, .5); } st.idx.push(o, o + 1, o + 2, o, o + 2, o + 3); } };
  for (const d of BENCH.slice(0, -1).map(b => b + 6)) { const L = 6.5; for (let u = u0 + 8; u < u1 - 8; u += L) { let f = 0; for (let q = 0; q < L; q += 1.3) f = Math.max(f, face(u + q, d), face(u + q, d + .4)); const c = (off: number, uu: number, y: number): C3 => alongZ ? [(f + off) * sgn, -y, uu] : [uu, -y, (f + off) * sgn], h = (n: number, along: number, y: number): C3 => alongZ ? [n, y, along] : [along, y, n]; for (const y of [d - .2, d + .2]) box(c(.1, u + L / 2, y), h(.12, L / 2, .07), 1); box(c(.28, u + L / 2, d), h(.08, .2, .24), 1.5); box(c(.45, u + L / 2, d), h(.12, .07, .07), .7); } }
  out.push(pack('steel', st)); return out;
}
/** 坑底：凿过的岩面。朝镜头放宽的那一侧按台阶逐级升高，和真的开挖面一样；全貌时伸出去的翼和隧道坐在岩台上（bench）。
 *  all 为真时 y 是相对入口地面的高度，坑底在 dig.bed；否则坑底为 0，由显示端放到所看楼层下面 */
export const BED = REACH.bed;
/** 岩台：[x0, z0, x1, z1, 高出坑底多少米]。几百米高、又在西边的，x0 写成比 x1 大：崖在 x0，台面往西 */
export type Bench = [number, number, number, number, number];
/** 很高的岩台：西侧是一面和坑壁同样层理的崖，顶上是凿平的岩面。坑底的高度网格画不了几百米高的陡壁，所以单独做 */
function ledge([a0, , a1, , H]: Bench, dig: Dig): Part {
  const west = a0 > a1, a = west ? -a0 : a0;
  const w = rockWall(2, dig).find(p => p.tex === 'cliff')!, top = dig.bed + H, r = parts(), n = w.pos.length / 3, map = new Int32Array(n).fill(-1); let rim: number[] = [];
  for (let i = 0; i < n; i++) { const y = w.pos[i * 3 + 1]; if (y > top - .4) continue; map[i] = r.pos.length / 3; r.pos.push(a + 10 + w.pos[i * 3] + (top - y) * .035, y, w.pos[i * 3 + 2]); for (let e = 0; e < 3; e++) r.nor.push(w.nor[i * 4 + e] / 127); r.nor.push(0); r.uv.push(w.uv[i * 2], w.uv[i * 2 + 1]); for (let e = 0; e < 3; e++) r.col.push(w.col[i * 4 + e] / 510); r.col.push(.5); }
  for (let i = 0; i < w.idx.length; i += 3) { const q = [0, 1, 2].map(e => map[w.idx[i + e]]); if (q.every(v => v >= 0)) r.idx.push(...q); }
  const y1 = r.pos[1]; for (let i = 0; i < r.pos.length / 3 && r.pos[i * 3 + 1] === y1; i++) rim.push(i);
  let last = rim; for (const [e, dx] of [0, .8, 3, 6, 10, 15, 21, 28, 36, 46, 60, 80, 120, 200, 700].entries()) { const row = rim.map(i => { const x = r.pos[i * 3] + dx, z = r.pos[i * 3 + 2], q = noise2(x / 21, z / 21, 61), b = noise2(Math.floor(x / 5 + q * 2) * 3.1, Math.floor(z / 6 + q) * 4.3, 62), d = [.195, .176, .15].map((v, j) => (v + ([.15, .14, .127][j] - v) * q) * (e ? 1 : .8)), o = r.pos.length / 3; r.pos.push(x, e ? top + (q - .5) * .5 + (b - .5) * .9 - .4 : y1, z); r.nor.push(e ? 0 : -.6, e ? 1 : .8, 0, 0); r.uv.push(x / 13, z / 13); r.col.push(d[0], d[1], d[2], .5); return o; }); if (e) for (let i = 0; i + 1 < row.length; i++) r.idx.push(last[i], last[i + 1], row[i], row[i], last[i + 1], row[i + 1]); last = row; }
  if (west) { for (let i = 0; i < r.pos.length; i += 3) r.pos[i] *= -1; for (let i = 0; i < r.nor.length; i += 4) r.nor[i] *= -1; for (let i = 0; i < r.idx.length; i += 3) { const t = r.idx[i]; r.idx[i] = r.idx[i + 1]; r.idx[i + 1] = t; } }
  return { ...pack('cliff', r), ledge: a0, ...west && { west } };
}
export function rockFloor(all: boolean, benches: Bench[] = [], clear = 0, dig = REACH): Part[] {
  const bench = benches.filter(b => b[4] <= 200);
  const REACH = dig, BED = dig.bed;
  const S = dig.s ?? (dig.extra > 200 ? 3.8 : 2.8), X = REACH.extra + 4, x0 = -REACH.h - X, x1 = REACH.east + X, z1 = REACH.h + X, nx = Math.round((x1 - x0) / S), nz = Math.round((z1 + Math.max(REACH.h, REACH.south ?? 0) + X) / S), W = nx + 1, r = parts(), r2 = rng(5), step = 7;
  const hgt = (x: number, z: number) => {
    const q = noise2(x / 21, z / 21, 61), b = noise2(Math.floor(x / 5 + q * 2) * 3.1, Math.floor(z / 6 + q) * 4.3, 62), rough = (q - .5) * .5 + (b - .5) * .95 + (noise2(Math.floor(x / 2.7 + b * 3) * 2.3, Math.floor(z / 3.3 + q * 4) * 3.9, 63) - .5) * .5, out = Math.max(-REACH.h + 2 - x, x - REACH.east + 2, -z - REACH.h + 2, z - (REACH.south ?? REACH.h) + 2) + (noise2(x / 34, z / 34, 66) - .5) * 9; let y = 0;
    if (out > 0) { const t = out * .62 / step, f = Math.floor(t); y = Math.min(BED * -1 - 12, (f + smooth(.62, .96, t - f)) * step); }
    if (all) for (const [a, c, d, f, H] of bench) { const n = (q - .5) * 2, e = clear ? Math.max(0, Math.min(1, (Math.hypot(x, z) - clear - n) / 2.4)) : 1, k = smooth(a, a + 3, x + n * .5) * smooth(c, c + 3, z) * (1 - smooth(d - 3, d, x)) * (1 - smooth(f - 3, f, z)) * e; y = Math.max(y, k * H - (k > .5 ? .5 - rough * .4 : 0)); }
    return y + rough; };
  const g = new Float32Array(W * (nz + 1)), O = all ? BED : 0; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) g[j * W + i] = hgt(x0 + i * S, -z1 + j * S);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * S, z = -z1 + j * S, h = g[j * W + i], a = (g[j * W + Math.min(nx, i + 1)] - g[j * W + Math.max(0, i - 1)]) / S / 2, b = (g[Math.min(nz, j + 1) * W + i] - g[Math.max(0, j - 1) * W + i]) / S / 2, l = Math.hypot(a, 1, b), flat = smooth(.55, .85, 1 / l), n = noise2(x / 24, z / 24, 64), d = -(h + (all ? BED : -90)), be = BEDS[bed(d + x * .03 + (noise2(x / 50, z / 50, 67) - .5) * 8)].c, dust = lerp([.195, .176, .15], [.15, .14, .127], n), c = lerp(be, dust, flat * .7).map(v => v * (.88 + .24 * noise2(x / 5, z / 5, 65)) * (1 - .3 * flat * smooth(.86, 1, noise2(x / 13, z / 13, 68)))); r.pos.push(x, h + O, z); r.nor.push(-a / l, 1 / l, -b / l, 0); r.uv.push((x + h * Math.sign(a) * -1) / 13, (z + h * Math.sign(b) * -1) / 13); r.col.push(c[0], c[1], c[2], .5); if (i < nx && j < nz) { const q = j * W + i; r.idx.push(q, q + W, q + 1, q + 1, q + W, q + W + 1); } }
  // 碎块：成堆落在台阶脚下
  const s = parts(); for (let k = 0; k < 230; k++) { const px = -REACH.h - 60 + r2() * (REACH.h + REACH.east + 120), pz = (r2() - .5) * (REACH.h * 2 + 120), n = 3 + r2() * 12 | 0; if (Math.hypot(px, pz) < REACH.h * .915 || all && bench.some(b => px > b[0] - 3 && px < b[2] + 3 && pz > b[1] - 3 && pz < b[3] + 3)) continue; for (let i = 0; i < n; i++) { const a = r2() * 6.283, d = r2() * r2() * 5, R = .25 + r2() * r2() * 1.15, x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d, y = hgt(x, z) + R * .3 + O, q = r2() * 6.283, cs = Math.cos(q), sn = Math.sin(q), V = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, .75, 0], [.6, .55, .6], [-.6, .5, .5]].map(v => { const j = .75 + r2() * .5, vx = v[0] * j * 1.2, vz = v[2] * j; return [x + (vx * cs - vz * sn) * R, y + v[1] * R * (.6 + r2() * .6), z + (vx * sn + vz * cs) * R]; }), t = .16 + r2() * .12; for (const [i0, i1, i2] of [[0, 5, 1], [1, 5, 4], [0, 4, 5], [1, 6, 2], [1, 4, 6], [2, 6, 4], [2, 4, 3], [3, 4, 0]]) { const A = V[i0], B = V[i1], C = V[i2], u = B.map((v, e) => v - A[e]), w = C.map((v, e) => v - A[e]); let N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...N) || 1, up = N[1] < 0; N = N.map(v => v / l * (up ? -1 : 1)); const o = s.pos.length / 3; for (const p of [A, B, C]) { s.pos.push(p[0], p[1], p[2]); s.nor.push(N[0], N[1], N[2], 0); s.uv.push((p[0] + p[2]) / 6, (p[1] * 2 + p[2]) / 6); s.col.push(t * 1.05, t, t * .88, .5); } up ? s.idx.push(o, o + 2, o + 1) : s.idx.push(o, o + 1, o + 2); } } }
  return [pack('cliff', r), pack('cliff', s), ...all ? benches.filter(b => b[4] > 200).map(b => ledge(b, dig)) : []];
}
