// 锦川盆地：书里从尘埃镇、锦河市到卫河北岸是一整片平原，真实地形是贵州、广西的山地（495、728）。这里只有范围和地面高度，
// 离线脚本（world/jinchuan.ts）按它修底图，南边在 haiya.bin 里，北边在 jinchuan.bin 里，引擎按它收掉峰林、换地面。宽窄、高度是推测。
import { clamp, G, gnoise3, smooth } from './noise.ts';
type P = readonly [number, number];
const KX = 101.2, KY = 111.195, LO = 107.978, LA = 24.0, at = (lon: number, lat: number): P => [(lon - LO) * KX, (lat - LA) * KY];
/** 平地的范围（公里，原点在卫府城南边的河上）。南边以卫河为界，由 bank() 收住 */
const RIM: P[] = [at(107.75, 23.80), at(107.752, 24.10), at(107.74, 24.30), at(107.765, 24.47), at(107.70, 24.62), at(107.66, 24.78), at(107.52, 24.95), at(107.38, 25.2), at(107.28, 25.45), at(107.42, 25.7), at(107.38, 25.95), at(107.33, 26.2), at(107.22, 26.45), at(107.20, 26.70), at(107.42, 26.87), at(107.65, 26.90), at(107.95, 26.98), at(108.14, 26.88), at(108.07, 26.62), at(108.06, 26.4), at(107.98, 26.15), at(107.99, 25.95), at(108.10, 25.7), at(108.20, 25.42), at(108.45, 25.22), at(108.60, 24.92), at(108.55, 24.68), at(108.36, 24.52), at(108.19, 24.44), at(108.205, 24.28), at(108.20, 24.08), at(108.22, 23.75)];
/** 平地外面用多少公里的丘陵过渡到真实山地 */ export const FOOT = 22;
/** 卫河：经度、纬度、水面海拔（haiya_rivers.bin 里量的） */
export const WEI: readonly (readonly [number, number, number])[] = [[107.30, 23.90, 215], [107.55, 23.915, 203], [107.6815, 23.9594, 194], [107.7243, 23.9647, 188.9], [107.7659, 23.9774, 185], [107.7848, 23.9888, 183.7], [107.8254, 23.9775, 182.1], [107.8688, 23.9869, 180.5], [107.8891, 23.9939, 179.9], [107.9303, 24.0053, 177.7], [107.9501, 24.0076, 176.1], [107.9737, 24.0078, 174.3], [107.994, 24.0007, 172.2], [108.0141, 23.9803, 170.9], [108.0364, 23.9604, 170.5], [108.0563, 23.9391, 169.8], [108.0743, 23.9223, 168.2], [108.0961, 23.9112, 166.2], [108.16, 23.865, 163], [108.20, 23.89, 161], [108.24, 23.925, 159], [108.31, 23.945, 156], [108.38, 24.0, 152], [108.42, 24.03, 150], [108.60, 23.96, 146]];
const n3 = (x: number, y: number, k: number) => { gnoise3(x, y, k); return G.v; };
export interface Bank { /** 离卫河多少公里，北岸为正 */ d: number; /** 最近处的水面 */ w: number }
export function bank(lon: number, lat: number): Bank {
  const x = (lon - LO) * KX, y = (lat - LA) * KY; let b = 1e18, w = 0, s = 1; for (let i = 0; i + 1 < WEI.length; i++) { const p = WEI[i], q = WEI[i + 1], ax = (p[0] - LO) * KX, ay = (p[1] - LA) * KY, ex = (q[0] - p[0]) * KX, ey = (q[1] - p[1]) * KY, u = ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), t = i ? i === WEI.length - 2 ? Math.max(0, u) : clamp(u) : Math.min(1, u), dx = x - ax - ex * t, dy = y - ay - ey * t, d = dx * dx + dy * dy; if (d < b) { b = d; w = p[2] + (q[2] - p[2]) * clamp(t); s = ex * dy - ey * dx >= 0 ? 1 : -1; } }
  return { d: Math.sqrt(b) * s, w };
}
/** 卫河的河床：荒原这一段的位置和水位是定死的 */
export const channel = (lon: number, d: number): boolean => Math.abs(d) < .27 && lon > 107.69 && lon < 108.1;
/** 到平地边缘多少公里，里面为负。边缘弯弯曲曲 */
export function rim(lon: number, lat: number): number {
  const x = (lon - LO) * KX, y = (lat - LA) * KY; if (x < -112 || x > 96 || y < -40 || y > 366) return 99; let d = 1e18, s = 1; for (let i = 0, j = RIM.length - 1; i < RIM.length; j = i++) { const [ax, ay] = RIM[i], [bx, by] = RIM[j], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)); d = Math.min(d, (x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2); if (ay > y !== by > y && x < ex * (y - ay) / ey + ax) s = -s; }
  return Math.sqrt(d) * s + 4.4 * n3(x / 13, y / 13, 3.1) + 2 * n3(x / 5.2, y / 5.2, 8.4);
}
/** 盆地的程度：1 平地，0 真实的山；中间是丘陵 */
export function basin(lon: number, lat: number): number { const e = rim(lon, lat); if (e >= FOOT) return 0; const b = bank(lon, lat); return b.d < -.4 ? 0 : (1 - clamp(e / FOOT)) * smooth(-.4, .1, b.d); }
/** 只看平原的范围，不扣南岸：河边长什么用 */ export const open = (lon: number, lat: number): number => lon < 106.88 || lon > 108.92 || lat < 23.6 || lat > 27.3 ? 0 : 1 - clamp(rim(lon, lat) / FOOT);
const smin = (a: number, b: number, k: number): number => { const h = clamp(.5 + (b - a) / (2 * k)); return b + (a - b) * h - k * h * (1 - h); }, smax = (a: number, b: number, k: number): number => -smin(-a, -b, k);
/** 场地四周放平：经度、纬度、公里（锦河市、奇点城、尘埃镇、希望镇、马夫镇） */ export const CALM: readonly (readonly [number, number, number])[] = [[107.6, 26.35, 10.5], [107.85, 26.35, 7.5], [107.48, 26.8, 2.6], [107.78, 26.8, 2.6], [108.0, 25.0, 3.6]];
/** 一处离场地多近：0 在场地里，1 在五公里以外 */ export function calm(lon: number, lat: number): number { let k = 1; for (const [a, b, r] of CALM) { const d = Math.hypot((lon - a) * 99.8, (lat - b) * KY); if (d < r + 5) k = Math.min(k, smooth(r, r + 5, d)); } return k; }
/** 平原上的干流走在宽而浅的谷里：经度、纬度、水面。绕过锦河市西南角的一条、奇点城东边的一条、西边的一条、东南的一条，都汇进从西往东的那条江，再顺真实河谷往东南流走。走向和高度是推测 */
const TRUNKS: readonly (readonly (readonly [number, number, number])[])[] = [
  [[107.25, 26.72, 512], [107.40, 26.58, 492], [107.515, 26.455, 470], [107.525, 26.37, 459], [107.545, 26.295, 452], [107.60, 26.262, 447], [107.69, 26.24, 440], [107.79, 26.14, 420], [107.84, 25.98, 387], [107.86, 25.8, 354], [107.93, 25.6, 320], [107.99, 25.42, 288], [108.09, 25.24, 256], [108.115, 25.04, 226], [108.15, 24.88, 196], [108.25, 24.715, 164]],
  [[107.93, 26.90, 522], [107.99, 26.72, 502], [107.965, 26.52, 482], [107.975, 26.34, 460], [107.92, 26.16, 432], [107.84, 25.98, 387]],
  [[107.42, 26.06, 408], [107.50, 25.86, 372], [107.54, 25.62, 332], [107.60, 25.38, 292], [107.72, 25.16, 254], [107.84, 24.96, 222], [107.93, 24.80, 198], [108.02, 24.72, 186]],
  [[108.33, 25.24, 246], [108.36, 25.05, 214], [108.42, 24.84, 176], [108.46, 24.62, 138]],
  [[107.72, 24.76, 205], [107.86, 24.745, 196], [108.02, 24.72, 186], [108.25, 24.715, 164], [108.46, 24.62, 138], [108.66, 24.50, 117], [108.9, 24.47, 104]],
];
/** 干流河谷：离干流多少公里，谷里的地面该有多高 */
export function trunk(lon: number, lat: number): { d: number; v: number } {
  let d = 99, v = 1e9; if (lat < 24.3) return { d, v }; let x = (lon - LO) * 100, y = (lat - LA) * KY; /* 河弯：离场地近的地方弯得小，不往城里拐 */ const a = .35 + .65 * calm(lon, lat), u = x, w = y; x += a * (3.4 * n3(u / 11, w / 11, 41.3) + 1.5 * n3(u / 4.1, w / 4.1, 44.9)); y += a * (3.4 * n3(u / 11, w / 11, 51.3) + 1.5 * n3(u / 4.1, w / 4.1, 54.9)); for (const T of TRUNKS) for (let i = 0; i + 1 < T.length; i++) { const p = T[i], q = T[i + 1], ax = (p[0] - LO) * 100, ay = (p[1] - LA) * KY, ex = (q[0] - p[0]) * 100, ey = (q[1] - p[1]) * KY, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)), e = Math.hypot(x - ax - ex * t, y - ay - ey * t); if (e > 40) continue; d = Math.min(d, e); v = Math.min(v, p[2] + (q[2] - p[2]) * t + 4.4 + 2.1 * e); } return { d, v };
}
/** 平原从南到北慢慢升高：纬度、海拔 */ const RISE: P[] = [[24.5, 200.6], [24.8, 216], [25.0, 243], [25.3, 288], [25.7, 354], [26.0, 404], [26.35, 468], [26.6, 501], [26.8, 523], [27.0, 541], [27.4, 565]];
const rise = (lat: number): number => { let i = 0; while (i + 2 < RISE.length && lat > RISE[i + 1][0]) i++; const [a, h] = RISE[i], [b, k] = RISE[i + 1]; return h + (k - h) * clamp((lat - a) / (b - a)); };
/** 平地的地面：卫河岸比水面高四米半，往北每公里升两米一（卫府城的场地用同一个坡度，两边接得上），七公里以外差不多就平了，到荒原北缘二百米；再往北过了那条江，一路缓缓升到五百多米，有几十米的起伏 */
export function level(lon: number, lat: number, b = bank(lon, lat)): number {
  const x = (lon - LO) * KX, y = (lat - LA) * KY, d = Math.max(0, b.d), up = smooth(24.62, 25.3, lat); let L = lat < 24.5 ? 194.6 + 6 * smooth(.08, .5, lat - 24) : rise(lat); L -= (lon - LO + .2 * up) * (6 + 14 * up);
  if (lat > 24.3) { const T = trunk(lon, lat), k = up > 0 ? up * calm(lon, lat) * smooth(.4, 6, T.d) : 0; if (k > 0) L += k * (13 * n3(x / 13.5, y / 13.5, 21.3) + 6 * n3(x / 4.7, y / 4.7, 27.7) + 2 * n3(x / 1.9, y / 1.9, 33.1)); /* 孤立的低丘，三五成群，几十米高 */ if (k > 0) { const g = n3(x / 17, y / 17, 61.7), q = clamp((n3(x / 2.3, y / 2.3, 65.1) + .16 * n3(x / .8, y / .8, 67.9) - .08) / .46) ** 1.35 * smooth(-.02, .22, g); if (q > 0) L += k * smooth(1.5, 5, T.d) * q * (60 + 120 * Math.max(0, g + .3 * n3(x / 3.1, y / 3.1, 71.3))); } L = smin(L, T.v, 3); }
  const near = smin(b.w + 4.6 + 2.1 * smin(d, 7, .8), smax(L + 2.4, b.w + 6.5, 2), 1.5), B = d > 20 ? L : smax(near + (L - near) * smooth(6, 20, d), b.w + 4.6 + Math.min(1.4, d), 1);
  return B + (1.3 * n3(x / 6.4, y / 6.4, 1.7) + .5 * n3(x / 1.7, y / 1.7, 5.9)) * smooth(.3, 3, b.d);
}
/** 地面着色器用的小图：每格两个数，平原的程度、地面大约多高（两米半一档）。南岸的山不在这里扣，着色器按“比平地高多少、多陡”自己分 */
export function plainCells(g: { w: number; h: number; lon0: number; lon1: number; lat0: number; lat1: number }): Uint8Array {
  const o = new Uint8Array(g.w * g.h * 2); for (let j = 0; j < g.h; j++) { const lat = g.lat1 - (j + .5) / g.h * (g.lat1 - g.lat0); for (let i = 0; i < g.w; i++) { const lon = g.lon0 + (i + .5) / g.w * (g.lon1 - g.lon0), e = rim(lon, lat); if (e >= FOOT) continue; const k = (j * g.w + i) * 2; o[k] = Math.round(255 * (1 - clamp(e / FOOT))); o[k + 1] = Math.round(clamp(level(lon, lat) / 637.5) * 255); } }
  return o;
}
