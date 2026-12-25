// 锦川盆地：书里从尘埃镇、锦河市到卫河北岸是一整片平原，真实地形是贵州、广西的山地（495、728）。这里只有范围和地面高度，
// 离线脚本（world/jinchuan.ts）按它修底图，引擎按它收掉峰林、换地面。宽窄、高度是推测。
import { clamp, G, gnoise3, smooth } from './noise.ts';
type P = readonly [number, number];
const KX = 101.2, KY = 111.195, LO = 107.978, LA = 24.0, at = (lon: number, lat: number): P => [(lon - LO) * KX, (lat - LA) * KY];
/** 平地的范围（公里，原点在卫府城南边的河上）。南边以卫河为界，由 bank() 收住 */
const RIM: P[] = [at(107.75, 23.80), at(107.752, 24.10), at(107.74, 24.30), at(107.765, 24.47), at(107.90, 24.53), at(108.06, 24.51), at(108.19, 24.47), at(108.205, 24.28), at(108.20, 24.08), at(108.22, 23.75)];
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
  const x = (lon - LO) * KX, y = (lat - LA) * KY; if (x < -90 || x > 90 || y < -40 || y > 110) return 99; let d = 1e18, s = 1; for (let i = 0, j = RIM.length - 1; i < RIM.length; j = i++) { const [ax, ay] = RIM[i], [bx, by] = RIM[j], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)); d = Math.min(d, (x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2); if (ay > y !== by > y && x < ex * (y - ay) / ey + ax) s = -s; }
  return Math.sqrt(d) * s + 4.4 * n3(x / 13, y / 13, 3.1) + 2 * n3(x / 5.2, y / 5.2, 8.4);
}
/** 盆地的程度：1 平地，0 真实的山；中间是丘陵 */
export function basin(lon: number, lat: number): number { const e = rim(lon, lat); if (e >= FOOT) return 0; const b = bank(lon, lat); return b.d < -.4 ? 0 : (1 - clamp(e / FOOT)) * smooth(-.4, .1, b.d); }
/** 只看平原的范围，不扣南岸：河边长什么用 */ export const open = (lon: number, lat: number): number => lon < 106.9 || lon > 109 || lat < 23.6 || lat > 27.4 ? 0 : 1 - clamp(rim(lon, lat) / FOOT);
const smin = (a: number, b: number, k: number): number => { const h = clamp(.5 + (b - a) / (2 * k)); return b + (a - b) * h - k * h * (1 - h); }, smax = (a: number, b: number, k: number): number => -smin(-a, -b, k);
/** 平地的地面：河岸比水面高四米半，往北每公里升两米一（卫府城的场地用同一个坡度，两边接得上），七公里以外差不多就平了，到北缘二百米 */
export function level(lon: number, lat: number, b = bank(lon, lat)): number {
  const x = (lon - LO) * KX, y = (lat - LA) * KY, d = Math.max(0, b.d), L = 194.6 + 6 * smooth(.08, .5, lat - 24) - (lon - LO) * 6, near = smin(b.w + 4.6 + 2.1 * smin(d, 7, .8), smax(L + 2.4, b.w + 6.5, 2), 1.5), B = smax(near + (L - near) * smooth(6, 20, d), b.w + 4.6 + Math.min(1.4, d), 1);
  return B + (1.3 * n3(x / 6.4, y / 6.4, 1.7) + .5 * n3(x / 1.7, y / 1.7, 5.9)) * smooth(.3, 3, b.d);
}
/** 地面着色器用的小图：每格两个数，平原的程度、地面大约多高（两米半一档）。南岸的山不在这里扣，着色器按“比平地高多少、多陡”自己分 */
export function plainCells(g: { w: number; h: number; lon0: number; lon1: number; lat0: number; lat1: number }): Uint8Array {
  const o = new Uint8Array(g.w * g.h * 2); for (let j = 0; j < g.h; j++) { const lat = g.lat1 - (j + .5) / g.h * (g.lat1 - g.lat0); for (let i = 0; i < g.w; i++) { const lon = g.lon0 + (i + .5) / g.w * (g.lon1 - g.lon0), e = rim(lon, lat); if (e >= FOOT) continue; const k = (j * g.w + i) * 2; o[k] = Math.round(255 * (1 - clamp(e / FOOT))); o[k + 1] = Math.round(clamp(level(lon, lat) / 637.5) * 255); } }
  return o;
}
