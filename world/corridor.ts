// 河谷行省南部平原带（南部走廊）：横贯东西的平原，清泉市在中间，瑞谷市是西大门，远溪镇在最北边（15、155、240、249、304、321、373、375）。
// 真实地形这里是秦巴山地。做法：沿走廊把山压低成平原和零星丘陵，山脊的走向保留，边缘随噪声进退；西接真实的汉中盆地，东到天水河谷。
// 主河（真实的汉江，书里没有名字，走向是推测）：往西有湖有河，东边近百公里没有水源（304），所以河从西边平原流来，穿过清泉市南部，再从东南切山流出，汇入天水；
// 锦川交界处“奔腾在山间的江水”（728）就是这一段峡谷。
// 坐标：x 向东、n 向北，公里，原点是 404 号避难所。province.ts 用它改底图，world/corridor_color.py 用它写出的遮罩改颜色。
import { R, D2R } from '../src/shared/geo.ts';
import { G, clamp, gnoise3, smooth } from '../src/shared/noise.ts';

export const LON0 = 109.6011, LAT0 = 32.7491, KY = R * D2R / 1000, KX = KY * Math.cos(LAT0 * D2R);
export const toKm = (lon: number, lat: number): [number, number] => [(lon - LON0) * KX, (lat - LAT0) * KY];
export const toLL = (x: number, n: number): [number, number] => [LON0 + x / KX, LAT0 + n / KY];
type Tab = [number, number][];
/** 沿 x 的折线表，两点之间平滑过渡 */
const at = (t: Tab, x: number): number => { let i = 0; while (i < t.length - 2 && x > t[i + 1][0]) i++; const [a, u] = t[i], [b, v] = t[i + 1]; return u + (v - u) * smooth(a, b, x); };
/** 平原面海拔（米）。清泉市那一段和 scenes/city/terrain.ts 的平原同高 */
const LEVEL: Tab = [[-310, 575], [-240, 522], [-200, 495], [-148, 455], [-100, 412], [-50, 366], [-25, 346], [0, 338], [30, 330], [65, 300], [100, 236], [125, 176], [142, 128], [170, 108], [260, 100]];
/** 北界和南界 */
const NORTH: Tab = [[-310, 40], [-262, 46], [-235, 50], [-205, 38], [-175, 24], [-148, 27], [-122, 12], [-95, 17], [-60, 20], [-30, 31], [0, 34], [28, 27], [60, 8], [82, 10], [110, 15], [140, 24], [175, 26]];
const SOUTH: Tab = [[-310, 24], [-262, 22], [-235, 16], [-205, 2], [-175, -14], [-148, -26], [-122, -32], [-95, -30], [-60, -37], [-30, -47], [0, -50], [28, -46], [60, -38], [82, -40], [110, -27], [140, -20], [175, -14]];
const nz = (x: number, n: number, wl: number, s: number) => { gnoise3(x / wl, n / wl, s); return G.v; };
/** 平原面：西段向主河缓缓倾斜；东段中间略高，北山下来的河贴着山脚往东进天水，中间一大片没有河（304：东边近百公里没有水源） */
export function level(x: number, n: number): number { const N = at(NORTH, x), S = at(SOUTH, x), u = clamp((n - (N + S) / 2) / ((N - S) / 2), -1.2, 1.2), east = smooth(26, 48, x) * (1 - smooth(112, 134, x)); return at(LEVEL, x) + Math.min(40, riverKm(x, n)) * .42 * (1 - east) + 24 * (1 - u * u) * east; }
/** 到走廊边缘的距离（公里），里面是正的 */
export function edge(x: number, n: number): number {
  if (x < -330 || x > 185 || n < -75 || n > 75) return -99; const wob = nz(x, n, 34, 1.3) * 11 + nz(x, n, 11, 4.7) * 5 + nz(x, n, 4.2, 9.1) * 1.6;
  return Math.min(at(NORTH, x) - n, n - at(SOUTH, x), (x + 318) * .8, (168 - x) * .8) + wob;
}
/** 1 = 完全是平原，0 = 完全是真实地形 */
export const plainW = (x: number, n: number) => smooth(-11, 7, edge(x, n));
/** 零星丘陵：0–1 */
export const hill = (x: number, n: number) => { const e = edge(x, n), a = nz(x, n, 23, 21.5) + .35 * nz(x, n, 9, 3.9), town = Math.min(Math.hypot(x + 149, Math.max(0, n - 15, -5 - n)) / 11, Math.hypot(x - 59, n + 9) / 10, Math.hypot(x - 79.5, n + 27.6) / 9, 1) ** 2; return smooth(.12, .42, a + .14 * (1 - smooth(0, 14, e))) * town * smooth(2, 9, riverKm(x, n)); };

/** 主河：x、n、水位、半宽。清泉市里面那一段由 scenes/city/plan.ts 的 RIVER 接手，两头的走向一致 */
export const COURSE: [number, number, number][] = [[-296, 33, 551], [-272, 37, 530], [-242, 33.5, 507], [-218, 27, 490], [-196, 15, 474], [-174, 4, 457], [-152, -5, 440], [-130, -14, 420], [-110, -10, 402], [-90, -18.5, 385], [-72, -13, 369], [-57, -19, 351], [-45, -14, 338], [-36, -17.4, 327]];
export const COURSE_OUT: [number, number, number][] = [[36, -35.6, 317], [47, -43.5, 303], [61, -50, 281], [78, -52, 254], [96, -60, 225], [116, -57, 193], [135, -50, 160], [153, -47, 126], [170, -40, 95]];
let line: [number, number][] = [];
/** 清泉市里的河道点（公里），由调用方给 */
export function setCity(p: [number, number][]) { line = [...COURSE.map(q => [q[0], q[1]] as [number, number]), ...p, ...COURSE_OUT.map(q => [q[0], q[1]] as [number, number])]; }
export function riverKm(x: number, n: number): number { let m = 1e9; for (let i = 0; i + 1 < line.length; i++) { const [ax, ay] = line[i], ex = line[i + 1][0] - ax, ey = line[i + 1][1] - ay, t = clamp(((x - ax) * ex + (n - ay) * ey) / (ex * ex + ey * ey || 1)); m = Math.min(m, Math.hypot(x - ax - ex * t, n - ay - ey * t)); } return m; }
/** 城东近百公里没有水源：这里不画小河 */
export const dry = (lon: number, lat: number) => { const [x, n] = toKm(lon, lat); return x > 30 && x < 122 && plainW(x, n) > .55; };

/** 改底图：raw 是真实高程。返回 (经度, 纬度, 原高程) → 新高程 */
export function corridor(raw: (lon: number, lat: number) => number): (lon: number, lat: number, v: number) => number {
  // 谷底包络：半径五公里取最低，再抹平。山高出谷底多少，压低以后按比例留下来
  const ST = 1.5, X0 = -345, N0 = -100, W = Math.ceil((205 - X0) / ST), H = Math.ceil(200 / ST), a = new Float32Array(W * H), F = 3; let env = new Float32Array(W * H).fill(1e9);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let m = 1e9; for (let q = 0; q < F; q++) for (let p = 0; p < F; p++) { const [lo, la] = toLL(X0 + (i + (p + .5) / F) * ST, N0 + (j + (q + .5) / F) * ST); m = Math.min(m, raw(lo, la)); } a[j * W + i] = m; }
  const r = 3; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let m = 1e9; for (let q = -r; q <= r; q++) for (let p = -r; p <= r; p++) if (p * p + q * q <= r * r + 1) m = Math.min(m, a[clamp(j + q, 0, H - 1) * W + clamp(i + p, 0, W - 1)]); env[j * W + i] = m; }
  for (let k = 0; k < 4; k++) { const o = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, c = 0; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const y = j + q, x = i + p; if (x < 0 || y < 0 || x >= W || y >= H) continue; s += env[y * W + x]; c++; } o[j * W + i] = s / c; } env = o; }
  const E = (x: number, n: number) => { const u = clamp((x - X0) / ST - .5, 0, W - 1.001), v = clamp((n - N0) / ST - .5, 0, H - 1.001), i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, k = j * W + i; return (env[k] * (1 - p) + env[k + 1] * p) * (1 - q) + (env[k + W] * (1 - p) + env[k + W + 1] * p) * q; };
  return (lon, lat, v) => {
    const [x, n] = toKm(lon, lat); if (x < -330 || x > 190 || n < -90 || n > 90) return v; const e = edge(x, n); if (e < -34) return v;
    const w = smooth(-11, 7, e), b = E(x, n), P = level(x, n), up = Math.max(0, v - b);
    // 走廊外三十公里内的谷底抬到平原面以上，山里的小河才能流进平原；河出山的东南口和东头不抬
    const gate = 1 - smooth(20, 60, x) * smooth(-24, -34, n), lift = smooth(-34, -6, e) * gate * (1 - smooth(118, 150, x)); const rough = v + Math.max(0, P + 14 + Math.max(0, -e) * 1.1 - b) * lift;
    if (w <= 0) return rough;
    const k = .02 + .5 * hill(x, n), flat = P + nz(x, n, 6.5, 31.7) * 7 + nz(x, n, 2.3, 12.9) * 2.6 + 420 * k * (1 - Math.exp(-up / 420));
    return rough + (flat - rough) * w;
  };
}
