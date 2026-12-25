// 修底图的共用工具：各省的 shape（haiya.ts、baiyue.ts）在 15 角秒底图上改几处地势，再交给 province.ts 算河。
import { clamp, G, gnoise3, smooth } from '../src/shared/noise.ts';
import { D2R } from '../src/shared/geo.ts';
import { MY } from './kit.ts';

/** province.ts 读进来的底图：每度 k 格，行从北到南，data 乘 scale 是米 */
export interface Dem { w: number; h: number; lon0: number; lat1: number; data: Int16Array; scale?: number }
export type P = readonly [number, number];
export const noise = (x: number, y: number, k: number): number => { gnoise3(x, y, k); return G.v; };
/** 到多边形边界的距离（米），里面为负 */
export function sd(poly: readonly P[], x: number, y: number): number { let d = 1e18, s = 1; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[i], [bx, by] = poly[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)); d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2); if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) s = -s; } return s * Math.sqrt(d); }
/** 到折线的距离和走到第几段 */
export const near = (l: readonly P[], x: number, y: number): [number, number] => { let d = 1e18, u = 0; for (let i = 0; i + 1 < l.length; i++) { const ex = l[i + 1][0] - l[i][0], ey = l[i + 1][1] - l[i][1], t = clamp(((x - l[i][0]) * ex + (y - l[i][1]) * ey) / (ex * ex + ey * ey)), q = (x - l[i][0] - ex * t) ** 2 + (y - l[i][1] - ey * t) ** 2; if (q < d) { d = q; u = i + t; } } return [Math.sqrt(d), u]; };
/** 沿折线的数值按 near 给的位置插值 */
export const lerp = (l: readonly number[], u: number): number => { const i = Math.min(l.length - 2, Math.floor(u)); return l[i] + (l[i + 1] - l[i]) * (u - i); };

/** 一张底图上的修改器：z 是米，改完 commit 写回 */
export function shaper(m: Dem, k: number) {
  const { w, h } = m, SC = m.scale ?? 1, z = Float32Array.from(m.data, v => v * SC);
  /** 以一点为原点，半径 rad 米以内的格子都改一遍：x 东、y 北（米） */
  const each = (lon: number, lat: number, rad: number, f: (x: number, y: number, z: number, c: number) => number) => { const c = Math.cos(lat * D2R) * MY, X = (lon - m.lon0) * k, Y = (m.lat1 - lat) * k, rx = rad / c * k, ry = rad / MY * k; for (let j = Math.max(0, Math.ceil(Y - ry - .5)); j < Math.min(h, Y + ry); j++) for (let i = Math.max(0, Math.ceil(X - rx - .5)); i < Math.min(w, X + rx); i++) { const x = (i + .5 - X) / k * c, y = (Y - j - .5) / k * MY, q = j * w + i; if (x * x + y * y < rad * rad) z[q] = f(x, y, z[q], q); } };
  /** 一片缓坡平地：r 以内只留 keep 成的起伏，到 r + fade 回到原样。lv 是中心海拔，se、sn 是往东、往北每米升多少；dome 让中间略高，溪流从两边绕过去 */
  const flat = (lon: number, lat: number, r: number, fade: number, lv: number, o: { keep?: number; se?: number; sn?: number; dome?: number } = {}) => each(lon, lat, r + fade, (x, y, v) => { const d = Math.hypot(x, y), p = lv + x * (o.se ?? 0) + y * (o.sn ?? 0) + (o.dome ?? 0) * (1 - smooth(0, r + fade * .6, d)); return v + (p + (v - p) * (o.keep ?? .08) - v) * (1 - smooth(r, r + fade, d)); });
  /** 一格的经纬度 */ const lon = (c: number) => m.lon0 + (c % w + .5) / k, lat = (c: number) => m.lat1 - ((c / w | 0) + .5) / k;
  return { z, each, flat, lon, lat, commit: () => { for (let c = 0; c < z.length; c++) m.data[c] = Math.round(z[c] / SC); } };
}
