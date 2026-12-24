// 地下居住层入口的三个下沉广场：往下挖多少，由这里说了算，地面（index.ts）和构件（marks/cells.ts）都照着这份尺寸。
// 坑口是圆角长方形；坑口往外再掏进去 DEEP 米是一圈店面和走廊，上面盖着广场的板。坑壁一米多的斜坡藏在店面后墙里面。
import { mix } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { LOT } from './plan.ts';

/** 坑口往外掏进去多少 */ export const DEEP = 9;
export interface Court { s: number; t: number; a: number; b: number; R: number; /** 坑底离广场多深 */ y: number }
/** 主坑两层，两个小坑各一层 */
export const COURTS: Court[] = [{ s: -70, t: 6, a: 56, b: 48, R: 26, y: 12.6 }, { s: 64, t: 46, a: 44, b: 27, R: 18, y: 6.6 }, { s: 78, t: -36, a: 34, b: 24, R: 16, y: 6.6 }];
/** 坑底往两边去的地下街：[起点 s, 终点 s, 中线 t, 半宽, 深]。从店面后墙再往里挖 */
export const TUBES = [[-155, -133, 6, 7, 12.6], [115, 141, 46, 6, 6.6], [120, 142, -36, 6, 6.6]] as const;
const p = LOT.cells, O: P = [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2], L = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), C = (p[1][0] - p[0][0]) / L, D = (p[1][1] - p[0][1]) / L;
const box = (s: number, t: number, a: number, b: number, R: number) => { const u = Math.abs(s) - a + R, v = Math.abs(t) - b + R; return Math.hypot(Math.max(0, u), Math.max(0, v)) + Math.min(0, Math.max(u, v)) - R; };
/** 挖过以后的地面高度；没挖到的地方原样返回 */
export function dug(x: number, z: number, h: number): number {
  const X = x - O[0], Z = z - O[1]; if (Math.abs(X) > 200 || Math.abs(Z) > 200) return h; const s = X * C + Z * D, t = Z * C - X * D; let y = h; const cut = (d: number, q: number) => { if (d < 1.2) y = Math.min(y, d <= 0 ? h - q : mix(h - q, h, d / 1.2)); };
  for (const c of COURTS) cut(box(s - c.s, t - c.t, c.a + DEEP, c.b + DEEP, c.R + DEEP), c.y + .2); for (const [s0, s1, m, w, q] of TUBES) cut(box(s - (s0 + s1) / 2, t - m, (s1 - s0) / 2, w, .1), q + .2); return y;
}
