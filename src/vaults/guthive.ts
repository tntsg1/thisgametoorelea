// 市中心母巢的喉道、贲门和消化室（第 3、4 层），以及裹着它们的岩体。
// 原文：触须像毒牙一样尖，一头连在胃壁上（636、637）；黑色黏液流动，战斗机一头扎在塞满沙土的猩红色菌室里（637）；顶上的贲门能关死（637）。褶皱、环肌和尺寸是推测。
import { DROP, drop, gullet, hide, petal, tower, WELL, type V3 } from '../shared/maw.ts';
import { chip, clamp, CONC, cord, DARK, earth, feeler, fine, jet, KINDS, mix, mx, noise2, noise3, PALE, pods, pool, RED, rng, SAND, SCAR, smooth, SOIL, solid, waste } from './flesh.ts';
import { M, type Kit } from './kit.ts';
import { DEAD, EDGE, LEVELS, LIVE, SUNK, THROAT, UP } from './shive.ts';
void WELL; void UP;
const { sin, cos, PI, hypot, max, abs, atan2 } = Math, TAU = PI * 2;
/** 在井口坐标里画：y 是离井口地面的高度 */
export const world = (k: Kit, level: number, fn: () => void) => k.put(0, -LEVELS[level - 1].y, 0, 0, fn);
const CUT = LEVELS[2].y;
/** 消化室内壁和外壁的轮廓：[离轴距离, 高度] */
const INN = [[0, -147.6], [12, -148.2], [24, -148], [35, -145], [42.5, -138], [45.5, -129.5], [45, -124], [43.2, -117], [37, -109], [26.5, -103], [15, -99.6], [7, -98], [3.3, -97]], OUT = [[0, -152], [14, -152.4], [27, -152], [38.5, -149], [46.6, -141], [49.8, -130], [49.4, -124], [47.4, -115.4], [40.4, -105.4], [28, -98.6], [17, -95], [10.2, -93.4], [8.6, -92]];
const oval = (a: number, r: number) => 1 + (.09 * cos(2 * a) + .035 * sin(3 * a + 1)) * smooth(6, 30, r);
/** 胃壁的褶皱：一道道从底部往贲门收拢，弯弯曲曲 */
const fold = (a: number, y: number) => { const u = cos(a), w = sin(a), q = a * 17 + 3.4 * noise3(u * 2.2, y / 13, w * 2.2) + 1.6 * noise3(u * 6, y / 5, w * 6 + 4); return (.5 + .5 * cos(q)) ** 2.2 * smooth(-147, -140, y) * (1 - .6 * smooth(-104, -98, y)); };
const inner = (a: number, r: number, y: number): V3 => { const e = oval(a, r), f = fold(a, y) * 1.7 + .7 * noise3(cos(a) * r / 6, y / 6, sin(a) * r / 6), R = max(0, r * e - f * smooth(8, 26, r)); return [cos(a) * R, y + (r < 34 && y < -140 ? .7 * noise2(cos(a) * r / 5, sin(a) * r / 5, 87) : 0) + (y > -112 ? -f * .5 * smooth(8, 26, r) : 0), sin(a) * R]; };
const outer = (a: number, r: number, y: number): V3 => { const R = r * oval(a, r) + .55 * noise3(cos(a) * r / 5, y / 4, sin(a) * r / 5) * smooth(0, 8, r); return [cos(a) * R, y, sin(a) * R]; };
const part = (p: number[][], lo: number, hi: number) => p.filter(q => q[1] >= lo - .01 && q[1] <= hi + .01);
/** 胃壁的颜色：褶皱的脊上鲜红，沟里发黑，靠近底部被黏液染黑 */
const lining = (p: V3): number[] => { const a = atan2(p[2], p[0]), f = fold(a, p[1]), n = .5 + .5 * noise3(p[0] / 4, p[1] / 4, p[2] / 4), low = smooth(-139, -147, p[1]); return [...mx(mx(DARK, SCAR, .25 + .75 * f + .25 * n), DARK, low * .75), .5 + .5 * f]; };
const crust = (p: V3): number[] => [...mx(DARK, RED, .35 + .5 * noise3(p[0] / 3, p[1] / 3, p[2] / 3)), .8];
function wall(k: Kit, a: number[][], b: number[][], n: number, crease = 62) {
  const A = fine(a, 1.7, true), B = fine(b, 2.6, true).reverse(), P = [...A, ...B]; k.m(M.Flesh); solid(k, P, n, (t, r, y, j) => j < A.length ? inner(t, r, y) : outer(t, r, y), (p, j) => j < A.length ? lining(p) : crust(p), crease);
}
/** 胃壁上的点和朝里的法线。s 从 0（底部中心）到 1（贲门） */
const LINE = fine(INN, 1, true);
function onWall(a: number, s: number): { p: V3; d: V3 } { const q = (r: number) => LINE[Math.round(clamp(r) * (LINE.length - 1))], [r, y] = q(s), [r0, y0] = q(s - .02), [r1, y1] = q(s + .02), l = hypot(r1 - r0, y1 - y0) || 1, nr = -(y1 - y0) / l, ny = (r1 - r0) / l, p = inner(a, r, y); return { p: [p[0] - cos(a) * nr * .18, p[1] - ny * .18, p[2] - sin(a) * nr * .18], d: [cos(a) * nr, ny, sin(a) * nr] }; }
/** 一段平板状的岩体，中间是空腔 */
export function slab(k: Kit, y0: number, y1: number, cavity: (a: number, y: number) => number, floor?: number[][], dim = 1e9) {
  const n = 128, hole = fine([[0, floor ? floor[floor.length - 1][1] + .3 : y0], [0, y1]], 2.2).map(q => q[1]), edge = (a: number) => EDGE / max(abs(cos(a)), abs(sin(a))), m = 22, P: V3[][] = [];
  if (floor) for (const [r, y] of floor) P.push(Array.from({ length: n }, (_, i) => chip(i / n * TAU, r, y, .15))); hole.forEach((y, j) => P.push(Array.from({ length: n }, (_, i) => { const p = chip(i / n * TAU, cavity(i / n * TAU, y), y, .28); if (!floor && !j || j === hole.length - 1) p[1] = y; return p; }))); // 上下两块岩体的接缝要平，不然会互相穿出来
  for (let j = 1; j <= m; j++) P.push(Array.from({ length: n }, (_, i): V3 => { const a = i / n * TAU, r0 = cavity(a, y1) + .3, r = mix(r0, edge(a), (j / m) ** 1.35), x = cos(a) * r, z = sin(a) * r, rough = noise2(x / 13, z / 13, 88) * 1.5 + noise2(Math.floor(x / 4 + z / 9) * 2.1, Math.floor(z / 5) * 3.3, 89) * .5; return [x, y1 + (y1 > -70 ? rough * smooth(0, 6, r - r0) : 0), z]; }));
  P.push(Array.from({ length: n }, (_, i): V3 => { const a = i / n * TAU, r = edge(a); return [cos(a) * r, y0, sin(a) * r]; })); if (floor) P.push(Array.from({ length: n }, (): V3 => [0, y0, 0])); else P.push(P[0]);
  const ins = P.length - m - 2; // 贴着菌体的一面见不到光，压暗；坑壁敞着的部分照常
  k.m(M.Rock); k.grid(P, { close: true, crease: 34, dye: (j, i) => { const c = earth(P[j][i]), d = (j < ins || j === P.length - 1 && !floor) && P[j][i][1] < dim; return d ? [c[0] * .34, c[1] * .32, c[2] * .32, .35] : c; } });
}
/** 岩体空腔的半径：比胃的外壁大一圈，坡度缓的地方按上下各一米多取大的，免得菌肉戳进岩石 */
const thick = (a: number, y: number) => max(rim(a, y), rim(a, y - 1.7), rim(a, y + 1.7)) + .8;
const rim = (a: number, y: number) => { const L = OUT.filter(q => q[1] <= -92 && q[0] > 5); let r = 8.6; for (let i = 0; i + 1 < L.length; i++) if (y >= L[i][1] && y <= L[i + 1][1]) r = mix(L[i][0], L[i + 1][0], (y - L[i][1]) / (L[i + 1][1] - L[i][1] || 1)); return r * oval(a, r); };
export const throatHole = (a: number, y: number) => hide(a, y) + 1.1;
/** 巨口缩回以后坑壁的半径：反过来从坑的剖面求 */
export const pitR = (y: number) => { let lo = 24.2, hi = 44; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; drop(m, DROP.pit) < y ? lo = m : hi = m; } return lo; };

/** 第 3 层：喉道、贲门、胃的上半部分 */
export const throat = (k: Kit) => world(k, 3, () => {
  k.at('岩', 0, THROAT); slab(k, CUT, -74.1, (a, y) => y < -92 ? thick(a, y) : throatHole(a, y)); k.at('岩', 0, SUNK); slab(k, CUT, -74.1, (a, y) => max(y < -92 ? thick(a, y) : 0, y < -97 ? 0 : pitR(y) + .8), undefined, -92);
  const top = (p: number[][], add: number[][]) => [...part(p, CUT, -99), ...add]; k.live(15, () => {
    k.at('胃壁', 0, THROAT); wall(k, part(INN, CUT, -97), part(OUT, CUT, -92), 176);
    k.at('胃壁', 0, SUNK); wall(k, top(INN, [[14, -99.4], [11.2, -98]]), [...part(OUT, CUT, -98), [19, -95.6], [13, -95.2]], 176);
    // 喉道：里面是环肌和纵褶，外面裹着一层韧皮
    k.at('喉', 0, THROAT); k.m(M.Flesh); const Y = Array.from({ length: 76 }, (_, j) => -96.7 + j * .676), O = Array.from({ length: 34 }, (_, j) => -46 - j * 1.42).filter(y => y > -93.5); O.push(-92.2);
    solid(k, [...Y.map(y => [0, y]), ...O.map(y => [1, y])], 96, (a, r, y) => { const R = r ? hide(a, y) : gullet(a, y); return [cos(a) * R, y, sin(a) * R]; }, (p, j) => { if (j >= Y.length) return crust(p); const g = .5 + .5 * sin(p[1] * 1.45 + .5 * sin(atan2(p[2], p[0]) * 2)); return [...mx(DARK, SCAR, .95 - .6 * g + .2 * noise3(p[0], p[1] / 2, p[2])), .55 + .45 * (1 - g)]; }, 66);
  });
  // 贲门：一圈厚厚的括约肌
  k.at('喉', 0, THROAT); k.live(15, () => { k.m(M.Flesh); for (const [y, R, w] of [[-97.3, 2.55, .95], [-95.3, 2.5, .8], [-93.5, 2.9, .7]]) k.sweep(Array.from({ length: 41 }, (_, i) => { const a = i / 40 * TAU, r = R + .35 * cos(a * 9); return [cos(a) * r, y + .2 * sin(a * 9), sin(a) * r]; }), t => w * (1 + .12 * cos(t * TAU * 9)), 12, { dye: (j, i) => [...mx(SCAR, DARK, .3 + .3 * cos(i / 12 * TAU)), .8] }); });
  // 倒垂的触须和孢囊
  const r = rng(631), hang = (when: [number, number], limp: boolean, burst: boolean) => { for (let i = 0; i < 120; i++) { const a = r() * TAU, s = .56 + .36 * r() ** 1.1, { p, d } = onWall(a, s), q = hypot(p[0], p[2]); if (p[1] < CUT + 1 || q < (burst ? 14 : 8)) continue; k.at('须', 0, when); const e: V3 = [d[0] + (r() - .5) * .8, d[1] * .5 + (limp ? -.7 : (r() - .5) * .7), d[2] + (r() - .5) * .8]; feeler(k, i, p, e, .55 + r() * .75, false, limp); if (i % 5 === 0) pods(k, i, p[0] * .97, p[1] - .3, p[2] * .97, 1 + r()); } }; hang(THROAT, false, false); hang([639, 639], false, true); hang(DEAD, true, true);
  // 第 639 章：花瓣瘫在坑底，藤蔓从贲门里顶上来
  k.at('瓣', 0, SUNK); maw(k, 'sunk'); vines(k, -99, -46, [639, 639]);
  k.at('土', 0, SUNK); const q = rng(639); for (let i = 0; i < 46; i++) { const a = q() * TAU, d = 17 + q() * 7.5; waste(k, i, cos(a) * d, -95.4 + q() * 1.2, sin(a) * d, .8 + q() * 1.4, q()); }
});
/** 七片花瓣，三种样子共用 shared/maw.ts 的外形 */
export function maw(k: Kit, state: 'shut' | 'up' | 'sunk', nu = 16, nv = 46) {
  k.m(M.Flesh); for (let i = 0; i < 7; i++) { const { inn, out } = petal(state, i, nu, nv), w = nu + 1, mid = (a: V3[]): V3[] => { const c = [0, 1, 2].map(q => a.reduce((s, p) => s + p[q], 0) / a.length) as V3; return a.map(() => c); }, R = inn.map((a, j) => [...a, ...[...out[j]].reverse()]);
    k.grid([mid(R[0]), ...R, mid(R[nv])], { close: true, crease: 64, dye: (j, e) => { const t = clamp((j - 1) / nv), p = R[clamp(j - 1, 0, nv)][e], n = noise3(p[0] / 1.7, p[1] / 1.7, p[2] / 1.7); if (e < w) { const s = -1 + 2 * e / nu, g = cos(s * 12.5) ** 2; return [...mx(DARK, SCAR, .72 + .3 * n - .35 * (1 - g) * (1 - t) + .15 * t), .6 + .4 * g]; } return [...mx(DARK, RED, .7 + .5 * n), .9]; } }); }
}
/** 菌塔的藤蔓在 y0 到 y1 之间的一段 */
export function vines(k: Kit, y0: number, y1: number, when: [number, number], zone = 'vine') { k.at(zone, 0, when); k.m(M.Flesh); for (const [i, { pts, rad }] of tower().entries()) { let a = pts.findIndex(p => p[1] > y0), b = pts.findIndex(p => p[1] > y1); a = max(0, a - 1); if (b < 0) b = pts.length - 1; if (b - a < 1) continue; const P = pts.slice(a, b + 1), R = rad.slice(a, b + 1), m = P.length - 1; k.sweep(P, t => R[Math.round(t * m)] ?? R[m], 9, { smooth: 2, dye: j => [...mx(PALE, SCAR, .18 + .3 * (.5 + .5 * sin(j * .9 + i))), .85] }); } }

/** 第 4 层：消化室的下半部分，里面的泥沙、废料、黏液和触须 */
const SILT = (x: number, z: number) => { const d = hypot(x, z), a = atan2(z, x); return -147.5 + 6.4 * Math.exp(-(((x - 9) / 17) ** 2 + ((z + 6) / 13) ** 2)) + 2.6 * Math.exp(-(((x + 20) / 12) ** 2 + ((z + 16) / 10) ** 2)) + .8 * noise2(x / 5, z / 5, 90) + .35 * noise2(x / 1.7, z / 1.7, 91) - .9 * smooth(20, 34, d) * (.6 + .4 * sin(a * 3)); };
/** 胃底的高度，和 inner() 画的那一面对得上 */
const base = (x: number, z: number) => { const d = hypot(x, z), a = atan2(z, x); let r = d; for (let i = 0; i < 4; i++) r = d / oval(a, r); let y = LINE[0][1]; for (let i = 0; i + 1 < LINE.length && LINE[i][1] < -120; i++) if (r >= LINE[i][0] && r <= LINE[i + 1][0]) { y = mix(LINE[i][1], LINE[i + 1][1], (r - LINE[i][0]) / (LINE[i + 1][0] - LINE[i][0] || 1)); break; } return y + .7 * noise2(cos(a) * r / 5, sin(a) * r / 5, 87) * (1 - smooth(32, 35, r)); };
/** 一堆土：底面 lo，顶面 hi，从中心往外找到两面相交的地方收边 */
function mound(k: Kit, lo: (x: number, z: number) => number, hi: (x: number, z: number) => number, R: number, n: number, m: number, dye: (p: V3) => number[]) {
  const edge = Array.from({ length: n }, (_, i) => { const a = -i / n * TAU; let r = R * .3; while (r < R && hi(cos(a) * r, sin(a) * r) > lo(cos(a) * r, sin(a) * r) + .05) r += .4; return r; }), ring = (t: number, f: (x: number, z: number) => number): V3[] => edge.map((e, i) => { const a = -i / n * TAU, x = cos(a) * e * t, z = sin(a) * e * t; return [x, f(x, z), z]; });
  const P: V3[][] = []; for (let j = 0; j <= 9; j++) P.push(ring(j / 9, lo)); for (let j = m; j >= 0; j--) P.push(ring(j / m, (x, z) => max(hi(x, z), lo(x, z) + .02))); k.m(M.Dirt); k.grid(P, { close: true, crease: 60, dye: (j, i) => dye(P[j][i]) });
}
export const stomach = (k: Kit) => world(k, 4, () => {
  k.at('岩'); slab(k, -158, CUT - .015, (a, y) => thick(a, max(y, -151.4)), [[0, -153.6], [12, -154], [24, -153.4], [29, -152.8]]);
  k.at('胃壁'); k.live(15, () => { const low = (p: number[][]) => part(p, -200, CUT).map(([r, y]) => [r, y > CUT - .01 ? CUT - .015 : y]); wall(k, low(INN), low(OUT), 176); });
  // 吞下去的沙土：一大一小两堆，低处被黏液淹着
  k.at('土堆'); mound(k, (x, z) => base(x, z) + .06, SILT, 36, 80, 24, p => { const w = smooth(-147, -145.2, p[1]), c = mx(mx(DARK, SOIL, .45), mx(SOIL, SAND, .5 + .5 * noise2(p[0] / 4, p[2] / 4, 92)), w); return [...c, .55 + .45 * w]; });
  const r = rng(637); for (let i = 0; i < 190; i++) { const a = r() * TAU, d = 32 * r() ** .6, x = cos(a) * d + 3, z = sin(a) * d - 2, y = max(SILT(x, z), base(x, z)); if (hypot(x, z) > 33) continue; waste(k, i, x, y + .05, z, .35 + r() ** 2 * 1.5, (r() - .5) * .8); }
  for (const [x, z, a, b, s] of [[-24, 15, 12, 8.5, 1], [22, 19, 10, 7, 2], [-6, 26, 9, 5, 3], [29, -11, 6, 8, 4], [-30, -4, 5, 8, 5], [2, -27, 9, 4.5, 6]]) pool(k, x, -147.15, z, a, b, s);
  // 触须：长在胃壁上，越往下越密
  const t = rng(636), grow = (when: [number, number], limp: boolean) => { for (let i = 0; i < 150; i++) { const a = t() * TAU, s = .3 + .3 * t(), { p, d } = onWall(a, s); if (p[1] > CUT - .5 || p[1] < -146) continue; k.at('须', 0, when); feeler(k, i, p, [d[0] + (t() - .5) * .9, d[1] * .6 + (limp ? -.5 : .25 + (t() - .5) * .7), d[2] + (t() - .5) * .9], .5 + t() * .85, false, limp); if (i % 3 === 0) pods(k, i, p[0] * .985, p[1], p[2] * .985, .8 + t() * 1.3); } }; grow(LIVE, false); grow(DEAD, true);
  // 地上的菌索和零散的孢囊
  k.at('索'); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + t() * .3, b = a + (t() - .5) * 1.4, q: number[][] = []; for (let j = 0; j <= 6; j++) { const e = j / 6, d = mix(41, 9 + t() * 6, e), c = mix(a, b, e) + .16 * sin(j * 2 + i), x = cos(c) * d * oval(c, d), z = sin(c) * d * oval(c, d); q.push([x, max(SILT(x, z), -147.3) + (j ? .15 : 2.5), z]); } cord(k, q, .85, .16, i, { c: mx(SCAR, RED, .5) }); } for (let i = 0; i < 26; i++) { const a = t() * TAU, d = 30 + t() * 8; pods(k, i, cos(a) * d, -146.9 + smooth(34, 38, d) * 2, sin(a) * d, 1 + t() * 1.4); }
  // 第 637 章喂进来的战斗机，头朝下扎在沙里
  k.at('机', 0, [638, 1e9]); k.pose([13, SILT(13, 12) + 3.1, 12], [0, 0, 0], () => k.pose([0, 0, 0], [.35, .9, -1.12], () => jet(k)));
  vines(k, -150, -97, [639, 639], '须');
  // 菌体枯死以后，坑底的土从贲门的破口塌进来
  k.at('土堆', 0, DEAD); mound(k, (x, z) => max(SILT(x, z), base(x, z)) + .05, (x, z) => { const d = hypot(x - 1, z) / (1 + .16 * noise2(x / 9, z / 9, 93)); return -149 + 17 * (1 - d / 25) + 1.1 * noise2(x / 4, z / 4, 94); }, 30, 56, 20, p => [...mx(SOIL, CONC, .3 + .4 * noise2(p[0] / 3, p[2] / 3, 95)), .8]); k.at('塌', 0, DEAD); const u = rng(640); for (let i = 0; i < 90; i++) { const a = u() * TAU, d = 27 * u() ** .7; waste(k, i, cos(a) * d + 1, -149 + 17 * max(0, 1 - d / 25) + .3, sin(a) * d, .7 + u() * 1.7, u() - .5); }
});
export { KINDS };
