// 开拓者号的外形数据，图鉴模型和地图上的（停驻地、残骸、车辙）共用。单位米，舰首朝 +z。
// 第 136 章：四座一样的履带运输平台排成两行两列，中间一条条管线连着，还能分开；每座长宽各 50 米，由四条近二十米长的履带托着；上面的长方体模块像集装箱那样堆，高低不齐。
// 第 151 章：四门近防炮在四座平台腰部的外侧，各管一面，第五门在其中一座的顶上。第 164 章：开走后留下十数道深辙。
// 推测：平台之间的距离、模块堆多高（约 52 米）、每条履带由左右两条带组成（参考运火箭的履带车）、四座各自的分工。
/** 平台半宽、平台中心距、平台面的高度、一层模块的高度、一格的边长 */
export const HALF = 24.8, PITCH = 80, DECK = 19.9, LAY = 5.4, CELL = 12.2;
/** 四座平台的中心 [x, z]：指挥、生产、燃料和散热、生活 */
export const AT: readonly [number, number][] = [[-PITCH / 2, PITCH / 2], [PITCH / 2, PITCH / 2], [-PITCH / 2, -PITCH / 2], [PITCH / 2, -PITCH / 2]];
/** 平台中间两列里面是舱室，这是舱室顶的高度 */ export const CORE = [37.2, 30.2, 33.7, 33.7] as const;
/** 两边两列各堆几层；每列四排，从后往前 */
const OUT = [[[5, 4, 3, 1], [4, 5, 2, 1]], [[6, 0, 0, 5], [5, 0, 0, 4]], [[4, 6, 5, 3], [3, 5, 6, 4]], [[5, 3, 4, 6], [6, 4, 3, 4]]] as const;
/** 舱室顶上再加几层 */ const TOP = [[2, 0, 0, 0], [4, 0, 0, 3], [0, 0, 0, 2], [3, 0, 0, 0]] as const;
/** 履带转向架的中心（离平台中心）、带宽、两条带离转向架中线多远、半长。后一组比前一组靠里一条带，不会压进前一组的沟里 */
export const BOGIE = { x: 18.2, back: 12.3, z: 14.8, w: 3.7, gap: 2.95, L: 9.7 } as const;
/** 腰上的近防炮：平台号、离平台中心 [x, z]、朝向（弧度，0 朝 +z） */
export const GUNS: readonly [number, number, number, number][] = [[0, 0, HALF, 0], [1, HALF, 0, Math.PI / 2], [3, 0, -HALF, Math.PI], [2, -HALF, 0, -Math.PI / 2]];
/** 一列的顶有多高 */
export const topOf = (s: number, i: number, j: number): number => i < 0 || j < 0 || i > 3 || j > 3 ? 0 : i === 1 || i === 2 ? CORE[s] + TOP[s][j] * LAY : DECK + OUT[s][i ? 1 : 0][j] * LAY;
const H = (a: number, b = 0, c = 0, d = 0) => { let h = Math.imul(a + 71, 374761393) ^ Math.imul(b + 13, 668265263) ^ Math.imul(c + 7, 2147483647 - 58) ^ Math.imul(d + 3, 1274126177); h = Math.imul(h ^ h >>> 15, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
/** 0 货箱、1 住人、2 机房、3 罐架 */ export type Kind = 0 | 1 | 2 | 3;
/** 一个模块：离平台中心的 x、z，底高 y，半长半宽，高。face 是露在外面的面：1 +x、2 −x、4 +z、8 −z、16 顶。core：只有外壳，里面是舱室 */
export interface Mod { x: number; y: number; z: number; a: number; b: number; h: number; kind: Kind; tone: number; face: number; core?: boolean; id: number }
const MIX: readonly (readonly number[])[] = [[.3, .8, 1], [.5, .55, .95], [.2, .25, .6], [.35, .9, .95]];
/** 一座平台上的全部模块 */
export function mods(s: number): Mod[] {
  const out: Mod[] = [], at = (i: number) => (i - 1.5) * CELL; let id = s * 1000;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const mid = i === 1 || i === 2, n = mid ? Math.round((CORE[s] - DECK) / LAY) : 0, hc = n ? (CORE[s] - DECK) / n : 0, all = mid ? n + TOP[s][j] : OUT[s][i ? 1 : 0][j], end = topOf(s, i, j);
    for (let k = 0; k < all; k++) {
      const core = k < n, h = core ? hc : LAY, y = core ? DECK + k * hc : mid ? CORE[s] + (k - n) * LAY : DECK + k * LAY, q = H(s, i, j, k), t = H(s + 9, i, j, k), open = (e: number, f: number) => topOf(s, i + e, j + f) < y + h * .6, m = MIX[s], kind = (core ? (q < .5 ? 1 : 0) : q < m[0] ? 0 : q < m[1] ? 1 : q < m[2] ? 2 : 3) as Kind;
      const F = (open(1, 0) ? 1 : 0) | (open(-1, 0) ? 2 : 0) | (open(0, 1) ? 4 : 0) | (open(0, -1) ? 8 : 0) | (y + h > end - .1 ? 16 : 0), put = (x: number, z: number, a: number, b: number, face: number, e: number) => { const d = core ? 0 : .12 + .5 * H(id, 5) ** 2; out.push({ x: at(i) + x, y, z: at(j) + z, a: a - d, b: b - d, h: h - (core ? 0 : .12), kind, tone: H(id++, 2), face, core: core || undefined, id }); void e; }, R = CELL / 2;
      if (core || t < .4) put(0, 0, R, R, F, 0); else if (t < .72) { put(0, -R / 2, R, R / 2, F & ~4, 1); put(0, R / 2, R, R / 2, F & ~8, 2); } else { put(-R / 2, 0, R / 2, R, F & ~1, 3); put(R / 2, 0, R / 2, R, F & ~2, 4); }
    }
  }
  return out;
}
/** 车辙：每道沟的中心离整车中线多远，一共十二道 */
export const RUTS: readonly number[] = [-1, 1].flatMap(p => [-1, 1].flatMap(b => [BOGIE.x + BOGIE.gap, (BOGIE.x + BOGIE.back) / 2, BOGIE.back - BOGIE.gap].map(d => p * PITCH / 2 + b * d))).sort((a, b) => a - b);
