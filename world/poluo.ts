// 婆罗行省：一条东西向的长带，永流河从西边的高原一路流到东海岸。底子是真实地形，这里只修书里写到的几处，再交给 province.ts 算河。
// 依据：金加仑港在冲积平原上，总督府在西北、罗威尔营地在东北，两处连线和海岸平行，所以海在南面（696、699）；营地以北、靠近永流河是荒原（703）；
//       蕉头湾在停火线南段，支流从这里入海，近十公里的岸线，南北两条地势高的半岛，南边那条像半截香蕉（714）；千柱之城东面是山林，东郊看得见永流河（709、711）。
// 推测：半岛的高度和长短、近岸的水深、西边那条汊河的走线。
import { clamp, smooth } from '../src/shared/noise.ts';
import { MY } from './kit.ts';
import { away, blobs } from './plain.ts';
import { lerp, near, noise, sd, shaper, type Dem, type P } from './shape.ts';

/** 和 world/layout.py、data/coords.json 一致 */
export const JJL: P = [82.10, 16.46], JIAOTOU: P = [81.215, 16.17];
/** 照修过的底图来的范围：全照的半径、到哪里放开（米） */
const HOLD: [P, number, number][] = [[JJL, 8500, 12500], [JIAOTOU, 7200, 10500]];
export const holdPoluo = (lon: number, lat: number): number => { let u = 0; for (const [p, a, b] of HOLD) { if (Math.abs(lat - p[1]) > .13 || Math.abs(lon - p[0]) > .13) continue; u = Math.max(u, 1 - smooth(a, b, Math.hypot((lon - p[0]) * .959, lat - p[1]) * MY)); } return u; };

/** 金加仑港的岸线：中间十来公里正对南方，两头接回真实海岸。米，x 东、y 北 */
export const JCOAST: P[] = [[-17000, -7700], [-13500, -6300], [-10600, -4500], [-8200, -2300], [-6300, -900], [-4200, -200], [-2000, 0], [0, 0], [2400, 40], [4600, 260], [6600, 900], [8600, 2200], [10800, 4300], [13600, 6700], [17000, 8800]];
/** 蕉头湾的两条半岛：走线、半宽、脊高。湾口朝东。真实海岸在这里从东北斜向西南，两条半岛从岸上伸出去 */
export const JTCAPES: { p: P[]; w: number[]; h: number[] }[] = [
  { p: [[-900, 5500], [1500, 5250], [3700, 4800], [5400, 3900], [6500, 2600]], w: [950, 1000, 950, 820, 480], h: [14, 34, 54, 48, 22] },
  { p: [[-3000, -4500], [-900, -5200], [1400, -5400], [3700, -4900], [5700, -3600], [6700, -1900]], w: [1000, 1050, 1050, 980, 800, 430], h: [20, 56, 96, 108, 78, 28] }];
/** 湾的水面，东边一段是湾口 */ export const JTBAY: P[] = [[4300, 4000], [1700, 4150], [-700, 3500], [-1950, 2400], [-2500, 1000], [-2560, -500], [-2200, -1950], [-1300, -3250], [500, -4250], [2700, -4150], [4700, -3000], [6300, -1500], [9200, -1100], [9200, 1700], [6300, 2000]];

export function shapePoluo(m: Dem, log: (...a: unknown[]) => void): void {
  const { w, h } = m, k = 240; if (Math.round(w / 12.4) !== k) throw new Error('婆罗的底图要 15 角秒'); const { z, each, commit } = shaper(m, k);
  // 底图近岸有错误的深坑（三角洲的潟湖里有六七十米），按离岸远近给水深一个上限
  { const main = new Uint8Array(z.length); blobs(w, h, c => z[c] > 0, q => { if (q.length > 1500) for (const c of q) main[c] = 1; }); const off = away(w, h, c => main[c] === 1, 20), KM = MY / k / 1000 * .97; let n = 0;
    for (let c = 0; c < z.length; c++) if (z[c] < 0) { const D = off[c] * KM, v = D < 6 ? -(5 + 6 * D) : -1e9; if (z[c] < v) { z[c] = v; n++; } } log('婆罗：近岸错误的深坑削平', n, '格'); }
  // ── 金加仑港：朝南的一段海岸，岸后是平的冲积平原，往北到永流河 ──
  { const from = (x: number, y: number): number => { const co = JCOAST; let i = 0; while (i < co.length - 2 && x > co[i + 1][0]) i++; const a = co[i], b = co[i + 1], Y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]), d = near(co, x, y)[0]; return y > Y ? d : -d; };
    each(JJL[0], JJL[1], 19000, (x, y, v) => { const d = from(x, y), e = smooth(17000, 12000, Math.abs(x)); if (e <= 0) return v;
      if (d < 0) { const D = -d, t = -Math.min(24, .8 + D * .0085 + Math.max(0, D - 1200) * .001); return v + (t - v) * e * smooth(7500, 4200, D); }
      const p = Math.min(2.6, .6 + d * .009) + Math.min(5.4, d * .00042) + .7 * noise(x / 1900, y / 1900, 5.3) * smooth(300, 1200, d); return v + (p + clamp(v - p, -.6, 14) * .2 - v) * e * smooth(16500, 11500, d); }); log('婆罗：金加仑港的岸'); }
  // ── 蕉头湾 ──
  each(JIAOTOU[0], JIAOTOU[1], 13000, (x, y, v) => {
    const f = smooth(12800, 9500, Math.hypot(x, y)); if (f <= 0) return v; let q = v;
    const north = near(JTCAPES[0].p, x, y), south = near(JTCAPES[1].p, x, y), D = sd(JTBAY, x, y), mouth = Math.hypot(x - 9500, y - 200);
    if (D < 0) q = Math.min(-Math.min(12.5, .5 - D * .0058), x > 4800 ? v : 0); else if (x < 1500 && D < 5200 && y > -4900 && y < 5400) q = Math.max(v, Math.min(5.5, .9 + D * .0016) + .5 * noise(x / 1500, y / 1500, 3.1)); else if (x > 3500 && mouth < 5600 && v < 0) q = Math.min(v, -12.5 * (1 - smooth(2600, 5600, mouth)));
    for (const [c, [d, u]] of [[JTCAPES[0], north], [JTCAPES[1], south]] as const) { const W = lerp(c.w, u) * (1 + .1 * noise(x / 1100, y / 1100, 6.1)), H = lerp(c.h, u) * (1 + .24 * noise(x / 900, y / 900, 2.6)), t = d / W; if (t < 1) q = Math.max(q, 1.5 + H * (1 - smooth(.1, 1, t))); else if (t < 1.6 && q < 0) q = Math.max(q, -1 - (t - 1) * 11); }
    return v + (q - v) * f; }); log('婆罗：蕉头湾');
  commit();
}
