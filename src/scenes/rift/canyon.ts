// 大裂谷全程的峡谷（用户要求：做成科罗拉多大峡谷那样一整条的超级大峡谷；447 章：山谷绵延几百公里）。
// 做法：离线算一张“爬升里程”图（world/canyon.ts）：从河边、支沟往外走，坡面每走一米加一米，沟里走一米只加零点几米，支沟因此能一直伸进塬里。
// 这里把里程换成高度：河滩、内谷崖壁、宽台地、一层层陡崖和缓坡、塬边。崖线就是里程的等值线，所以远近都是同一条，崖面多陡由剖面决定，不受网格粗细影响。
// 推测的：深度、宽度、每层的厚薄和颜色、支沟的走向。黄河的走向和水位、两侧塬面的高低来自真实地形和原来的河道。
import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';
import { Surf, type TerrainPatch } from '../../../contracts/world.ts';
import line from '../../../world/rift.json';
import { site } from '../../shared/geo.ts';
import { G, clamp, gnoise3, mix, smooth } from '../../shared/noise.ts';
import type { GroundX } from '../../shared/terrain.ts';
import { GRID } from './canyon.data.ts';

const SITE = 'daliegu:'; export const FAR = 23500;
export const LINE: [number, number][] = (() => { const f = site(SITE); return (line as [number, number][]).map(q => f.fromLL(q[0], q[1])); })();
const xs = LINE.map(p => p[0]), zs = LINE.map(p => p[1]); export const BOX: [number, number, number, number] = [Math.min(...xs) - FAR, Math.min(...zs) - 6000, Math.max(...xs) + FAR, Math.max(...zs) + 6000];
/** 到谷底线的距离：粗格子里预先算好，再双线性插值 */
const CELL = 1500; let field: Float32Array | undefined, fw = 0;
export function off(x: number, z: number): number {
  if (!field) { const p = LINE; fw = Math.ceil((BOX[2] - BOX[0]) / CELL) + 2; const fh = Math.ceil((BOX[3] - BOX[1]) / CELL) + 2; field = new Float32Array(fw * fh); for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) { const X = BOX[0] + i * CELL, Z = BOX[1] + j * CELL; let m = 1e18; for (let k = 0; k + 1 < p.length; k++) { const a = p[k], c = p[k + 1], u = c[0] - a[0], v = c[1] - a[1], t = clamp(((X - a[0]) * u + (Z - a[1]) * v) / (u * u + v * v)), e = X - a[0] - u * t, g = Z - a[1] - v * t; m = Math.min(m, e * e + g * g); } field[j * fw + i] = Math.sqrt(m); } }
  const X = (x - BOX[0]) / CELL, Z = (z - BOX[1]) / CELL, i = Math.floor(X), j = Math.floor(Z), u = X - i, v = Z - j, k = j * fw + i, F = field; return mix(mix(F[k], F[k + 1], u), mix(F[k + fw], F[k + fw + 1], u), v);
}
const table = (t: readonly (readonly [number, number])[], z: number) => { const k = z / 1000; let i = 1; while (i < t.length - 1 && t[i][0] < k) i++; const a = t[i - 1], b = t[i]; return mix(a[1], b[1], clamp((k - a[0]) / (b[0] - a[0]))); };
/** 黄河沿途的水位（z 公里，米），由 world/rivers.json 和高程算出 */
const LV: [number, number][] = [[-110, 985], [-92, 950], [-79, 801], [-65, 567], [-58, 364], [-53, 274], [-40, 254], [-25, 240], [-14, 209], [0, 190], [12, 178], [42, 178], [50, 167], [62, 121], [97, 118], [110, 112], [124, 87], [151, 74], [184, 70], [227, 64], [257, 65], [272, 130], [286, 275], [300, 360]];
export const level = (z: number) => table(LV, z);
const n1 = (v: number, s: number) => { gnoise3(v, s * 3.7 + .31, s * 1.9 + .17); return G.v; };

// ───────── 剖面 ─────────
/** 起源城一带：台地正好在 780 米，和支谷坡顶接平 */
const pin = (z: number) => smooth(-34e3, -19e3, z) * (1 - smooth(5e3, 17e3, z));
/** 河滩宽、内谷崖宽、台地以上的宽窄 */
export const floorW = (z: number) => mix(230 + 240 * n1(z / 14000, 1), 430, pin(z) * .9), wide = (z: number) => mix(clamp(.98 + .85 * n1(z / 47000, 2), .55, 1.45) * mix(.42, 1, smooth(-88e3, -52e3, z)), 1, pin(z));
/** 内谷：坡脚碎石、五层砂岩夹泥岩、顶上的黄土。[高度占比, 退后占比] */
const LOW: readonly [number, number][] = [[0, 0], [.045, .08], [.17, .105], [.205, .19], [.235, .205], [.325, .37], [.5, .40], [.545, .49], [.575, .505], [.655, .63], [.79, .66], [.835, .76], [.955, .84], [1, 1]];
/** 台地以上：[高度占比, 从台地起点往外的米数]。陡的是硬砂岩和灰岩，缓的是泥岩；中间还有一层窄台 */
const UP: readonly [number, number][] = [[0, 0], [.035, 980], [.065, 1130], [.165, 1500], [.40, 1552], [.44, 1690], [.50, 1708], [.545, 1850], [.60, 1868], [.645, 2030], [.70, 2048], [.72, 2440], [.80, 2680], [.905, 2708], [.935, 2810], [1, 2836]];
export const UPW = 2836;
/** 剖面和它的积分，两米一格。积分用来按格子大小取平均：格子比崖面宽的时候，陡崖变成一段斜坡，不会一格高一格低 */
const lut = (t: readonly (readonly [number, number])[], n: number, k: number) => { const v = new Float64Array(n + 1), s = new Float64Array(n + 1); for (let i = 0, j = 1; i <= n; i++) { const u = i * k; while (j < t.length - 1 && t[j][1] < u) j++; const a = t[j - 1], b = t[j]; v[i] = a[0] + (b[0] - a[0]) * clamp((u - a[1]) / (b[1] - a[1])); s[i] = i ? s[i - 1] + (v[i] + v[i - 1]) / 2 : 0; } return { v, s, n }; };
const L1 = lut(LOW, 500, 1 / 500), L2 = lut(UP, UPW / 2, 2);
type Lut = typeof L1;
const area = (l: Lut, u: number) => { if (u <= 0) return 0; if (u >= l.n) return l.s[l.n] + (u - l.n); const i = Math.floor(u), f = u - i; return l.s[i] + f * (l.v[i] + f * .5 * (l.v[i + 1] - l.v[i])); };
/** u 处的平均值，窗口半宽 e，单位都是格 */
const mean = (l: Lut, u: number, e: number) => { e = Math.max(e, .02); return (area(l, u + e) - area(l, u - e)) / (2 * e); };
const inv = (l: Lut, k: number) => { let a = 0, b = l.n; while (b - a > 1) { const m = a + b >> 1; if (l.v[m] < k) a = m; else b = m; } return a + clamp((k - l.v[a]) / Math.max(1e-9, l.v[b] - l.v[a])); };
/** 一处的控制高程：河面、台地、塬面 */
export interface Sec { L: number; B: number; T: number; F: number; G: number; s: number }
export const section = (z: number, T: number, Tc: number, o: Sec): Sec => { const L = level(z); o.L = L; o.B = mix(L + .47 * (Tc - L), 780, pin(z)); o.T = Math.max(T, o.B + 60); o.F = floorW(z); o.G = 70 + .92 * (o.B - L); o.s = wide(z); return o; };
export const O = { h: 0, /** 0 河边 … 1 台地 … 2 塬面 */ k: 0 };
/** 爬升里程 → 高度；e 为格子大小的一半 */
export function rise(p: number, c: Sec, e: number): typeof O {
  const a = p - c.F, k1 = mean(L1, a / c.G * L1.n, e / c.G * L1.n), k2 = mean(L2, (a - c.G) / c.s / 2, e / c.s / 2); O.k = Math.min(1, k1) + Math.min(1, k2); O.h = c.L + 2.5 + 11 * smooth(20, c.F + 60, p) + (c.B - c.L - 13.5) * Math.min(1, k1) + (c.T - c.B) * Math.min(1, k2); return O;
}
/** 高度 → 爬升里程 */
export const climb = (h: number, c: Sec): number => h <= c.L + 14 ? c.F * clamp((h - c.L - 2) / 12) : h < c.B ? c.F + c.G * inv(L1, (h - c.L - 13.5) / (c.B - c.L - 13.5)) / L1.n : c.F + c.G + 2 * c.s * inv(L2, (h - c.B) / (c.T - c.B));
/** 塬边在哪里 */
export const edge = (c: Sec) => c.F + c.G + UPW * c.s;

// ───────── 里程图 ─────────
let D: Int16Array | undefined, TOP: Int16Array | undefined;
function unpack() { const b = atob(GRID.data), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); const r = unzlibSync(u), { nx: w, nz: h } = GRID, N = w * h, d = new Int16Array(N); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) d[i] = (r[i] | r[i + N] << 8) + (!y ? x ? d[i - 1] : 0 : !x ? d[i - w] : d[i - 1] + d[i - w] - d[i - w - 1]); D = d; TOP = Int16Array.from(GRID.top); }
/** 爬升里程（米），三次 B 样条 */
function miles(x: number, z: number): number {
  const w = GRID.nx, fx = (x - GRID.x0) / GRID.step, fz = (z - GRID.z0) / GRID.step, i = Math.max(1, Math.min(w - 3, Math.floor(fx))), j = Math.max(1, Math.min(GRID.nz - 3, Math.floor(fz))), t = clamp(fx - i), v = clamp(fz - j), a = 1 - t, b = 1 - v, A = D!;
  const x0 = a * a * a / 6, x1 = (3 * t * t * t - 6 * t * t + 4) / 6, x3 = t * t * t / 6, x2 = 1 - x0 - x1 - x3, y0 = b * b * b / 6, y1 = (3 * v * v * v - 6 * v * v + 4) / 6, y3 = v * v * v / 6, y2 = 1 - y0 - y1 - y3; let o = (j - 1) * w + i - 1, s = 0;
  for (const y of [y0, y1, y2, y3]) { s += y * (A[o] * x0 + A[o + 1] * x1 + A[o + 2] * x2 + A[o + 3] * x3); o += w; } return s * GRID.q;
}
/** 塬面高度，四公里一格 */
export function topAt(x: number, z: number, t: ArrayLike<number> = TOP!): number { const w = GRID.tnx, fx = clamp((x - GRID.x0) / GRID.ts, 0, w - 1.001), fz = clamp((z - GRID.z0) / GRID.ts, 0, GRID.tnz - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = smooth(0, 1, fx - i), v = smooth(0, 1, fz - j), k = j * w + i; return mix(mix(t[k], t[k + 1], u), mix(t[k + w], t[k + w + 1], u), v); }
/** 谷底线在 z 处的 x */
export const axis = (z: number) => { let i = 1; while (i < LINE.length - 1 && LINE[i][1] < z) i++; const a = LINE[i - 1], b = LINE[i]; return a[0] + (b[0] - a[0]) * clamp((z - a[1]) / (b[1] - a[1])); };

// ───────── 对地面的改动 ─────────
const nz = (x: number, z: number, wl: number, s: number, y = 0) => { gnoise3(x / wl + s * 7.31, s * 3.17 + y, z / wl - s * 5.7); return G.v; };
/** 冲沟网：噪声过零的地方是沟底，0…1 */
const wash = (x: number, z: number, wl: number, s: number, w: number) => 1 - smooth(0, w, Math.abs(nz(x + 90 * nz(x, z, wl * .3, s + 1), z, wl, s)));
/** 峡谷占多少：离谷底线二十公里左右让给原来的地形；北端是浅谷的开头 */
export const share = (x: number, z: number, near: number) => (1 - smooth(14500, FAR - 1800, near + 2600 * nz(x, z, 9000, 1))) * smooth(-110e3, -86e3, z);
const C: Sec = { L: 0, B: 0, T: 0, F: 0, G: 0, s: 1 }; let zc = 1e9, tc = 0;
export const canyon: TerrainPatch = {
  id: 'rift:strata', siteKey: SITE, order: 1, bounds: BOX,
  apply(x, z, _c, g) {
    const near = off(x, z); if (near > FAR) return; const w = share(x, z, near); if (w <= 0) return; if (!D) unpack(); const q = g as GroundX, dt = q.detail ?? 4; if (g.water > -1e8) { g.veg *= 1 - .6 * w; return; }
    if (z !== zc) { zc = z; tc = topAt(axis(z), z); } section(z, topAt(x, z), tc, C); let p = miles(x, z); const W = edge(C);
    // 崖嘴和崖间的凹槽：大的七八百米，小的几米。尖棱朝外，凹处是圆的；再细一级反过来，是雨水冲的沟。噪声沿里程方向也在变，上下几层崖线才不会互相平行
    const k0 = smooth(C.F * .6, C.F + 90, p), on = k0 * (1 - .75 * smooth(W, W + 900, p)); if (on > 0) { let d = 0; const y = p / 210; for (const [wl, a, s, v] of WAVES) { const m = smooth(dt, dt * 2.2, wl); if (m <= 0) break; const n = nz(x, z, wl, s, y * v); d += m * a * wl * (s & 1 ? .30 - Math.abs(n) * 1.5 : Math.abs(n) * 1.5 - .30); } p += d * on; }
    const o = rise(Math.max(0, p), C, dt * .55); let h = o.h; const k = o.k;
    // 台地和缓坡上的起伏和干沟；塬面上是平缓的黄土梁，沟顺着往崖边走
    const up = smooth(W - 60, W + 1500, p), fine = (wl: number) => smooth(dt, dt * 2, wl), low = k0 * (1 - up); h += k0 * (1.7 * nz(x, z, 46, 21) * fine(46) + 8 * nz(x, z, 330, 22) * fine(330)) + low * (20 * nz(x, z, 1500, 25) * smooth(C.F + C.G, C.F + C.G + 700, p) - 15 * wash(x, z, 1250, 26, .16) * fine(400) - 6 * wash(x, z, 460, 28, .2) * fine(180));
    const gul = up * wash(x, z, 2900, 30, .15); h += up * (34 * nz(x, z, 4200, 23) + 13 * nz(x, z, 1300, 24) - 30 * gul - 12 * wash(x, z, 980, 32, .16) * fine(300));
    // 水边：河岸由河道那一步定，往外几十米接上来；岸比水高，也不是直壁
    const d = q.nd ?? 1e9; if (d < 700) { const lv = q.nl ?? 0, c = clamp(h, lv + .6 + Math.min(4, d * .03), lv + 2 + d * .8 + d * d * .003); h = mix(c, h, smooth(380, 700, d)); h = mix(g.h, h, smooth(5, 60, d)); }
    g.h = mix(g.h, h, w); const flat = smooth(.9, 1, k) * (1 - smooth(1.03, 1.1, k)) + smooth(1.94, 2, k); g.veg *= mix(1, .1 + .62 * flat + .42 * up, w); g.surf = Surf.Strata; g.surfW = w * (1 - .14 * flat - .72 * up) * smooth(4, 40, d); q.wet = mix(q.wet ?? .5, 1 - k * .25, smooth(0, .12, w)); q.ridge = (q.ridge ?? 0) * (1 - w);
  },
};
/** 波长、幅度（占波长的比例）、种子、沿里程方向变得多快；种子单数的尖棱朝外，双数的是冲沟 */
export const WAVES: readonly [number, number, number, number][] = [[1500, .13, 3, .25], [640, .21, 5, .45], [270, .24, 4, .8], [115, .25, 7, 1], [48, .22, 6, 1], [20, .18, 9, 1], [9, .13, 8, 1]];
