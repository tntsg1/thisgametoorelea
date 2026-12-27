// 塔桑河上的河堤和大坝，在猛犸城上游一百多公里。坐标 ll:88.36,22.70，米，x 向东、z 向南，河从北往南流。规划和分期。
// 写到的：沿河的贵族合起来在最宽的一条河道上修了河堤，好灌溉自家的庄园；抵抗军守着河边的一处高地，地方军号称十万人围在四周；爆响来自西北边的河面，河堤炸开，河边十几二十公里成了沼泽（778）；
//   原来的河堤不高（807）；后来修了更大的堤坝，带发电机，用西帆港的水泥，划出蓄洪区，水渠一直通到安置流民的村子（848）；内战最后一仗，婆罗国想炸掉大坝，守军守住了（1032）；工程师在坝上调研，想再装发电机组（1032）。
// 推测：在河上的哪一段，堤和坝有多长多高，厂房放在西岸，水渠、庄园、村子、蓄洪区的位置，修了多久。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { Course } from '../../course.ts';
import { sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { RIVERS, dem } from './dem.ts';

export const SITE = 'll:88.36,22.7', BOX: [number, number, number, number] = [-4000, -4000, 4000, 4000];
/** 对峙、河堤炸开、水退、贵族的地分掉、开工、合龙、蓄水发电、水泥房、北边的战线、最后一仗、停战 */
export const T = { camp: 776, flood: 778, wet: 779, drain: 780, share: 783, work: 842, close: 845, dam: 848, red: 930, war: 968, last: 1030, peace: 1032 } as const;

// ───────── 河 ─────────
const course = new Course(RIVERS, 1200); export const riverAt = (x: number, z: number): ReturnType<Course['at']> => course.at(x, z), riverD = (x: number, z: number): number => course.d(x, z);
/** 新坝：正好横在河上。旧河堤：上游六百多米，跟着河稍微斜一点 */
export const DAM: P = [257, 700], OLD: P = [136, 60], OA = -.23;
/** 新坝的高程：坝顶、上游水面、下游水面、河床 */ export const TOP = 13, HEAD = 8.3, TAIL = 2, BED = -7;
/** 沿河方向到旧河堤多远，下游为正 */ export const oldT = (x: number, z: number): number => -(x - OLD[0]) * Math.sin(OA) + (z - OLD[1]) * Math.cos(OA);
const fade = (z: number): number => smooth(-3900, -1300, z);
/** 这一章河面比平时高多少 */
export const riseAt = (x: number, z: number, ch: number): number => ch < T.flood ? (oldT(x, z) < 0 ? 1.5 * fade(z) : 0) : ch >= T.dam ? (z < DAM[1] ? (HEAD - 2.05) * fade(z) : 0) : 0;
/** 大堤的顶有多高 */
export const crestAt = (z: number, lv: number, ch: number): number => { const ramp = TOP - Math.max(0, Math.abs(z - DAM[1]) - 12) * .04; return ch < T.work ? lv + 4.7 : ch < T.dam ? Math.max(lv + 4.7, ramp - 3) : Math.max(z < DAM[1] ? lv + mix(4.9, 8.6, fade(z)) : lv + 5, ramp); };

/** 施工的围堰：先围西半边，合龙以后围东半边。圈里抽干，返回到中心的相对距离 */ export const COFFER = { a: 178, b: 62 }, cofferX = (ch: number): number => DAM[0] + (ch < T.close ? -150 : 130), cofferAt = (x: number, z: number, ch: number): number => ch < T.work || ch >= T.dam ? 9 : Math.hypot((x - cofferX(ch)) / COFFER.a, (z - DAM[1] - 4) / COFFER.b);

// ───────── 水渠、蓄洪区、高地 ─────────
export const CANALS: P[][] = [
  [[-64, 770], [-240, 800], [-470, 930], [-880, 1330], [-1260, 1530], [-1840, 2010], [-2480, 2330], [-2990, 2900], [-3260, 3460]], [[-1260, 1530], [-1500, 2160], [-1560, 2860], [-1840, 3480]],
  [[578, 770], [700, 820], [820, 1140], [860, 1760], [1010, 2320], [1620, 2660], [2380, 2700], [3180, 2520], [3560, 2720]], [[1620, 2660], [1740, 3120], [1660, 3560]],
];
const seg = (L: P[], x: number, z: number): number => { let d = 1e9; for (let i = 0; i + 1 < L.length; i++) { const [a, b] = L[i], p = L[i + 1][0] - a, q = L[i + 1][1] - b, k = clamp(((x - a) * p + (z - b) * q) / (p * p + q * q)), e = Math.hypot(x - a - p * k, z - b - q * k); if (e < d) d = e; } return d; };
/** 离水渠的边多远，渠里为负。旧渠窄，848 以后加宽 */
export const canalAt = (x: number, z: number, ch: number): number => { if (z < 640) return 1e4; const n = 5 * wn(x, z, 260, 11); return Math.min(...CANALS.map((c, i) => seg(c, x + n, z - n) - (ch >= T.dam ? 8 : 4.5) * (i % 2 ? .6 : 1))); };
/** 蓄洪区：一圈矮堤围起来的低地，平时放牛（848） */
export const BASIN: P[] = [[960, -3050], [1900, -3260], [2720, -2900], [3040, -2080], [2820, -1240], [2140, -760], [1350, -820], [880, -1420], [830, -2300]];
export const basinD = (x: number, z: number): number => sdPoly(BASIN, x, z) + 60 * wn(x, z, 600, 12);
/** 抵抗军守的高地：河东岸，旧河堤在它的西北边（778） */ export const HILL: P = [1430, 1560];
export const hillAt = (x: number, z: number): number => { const u = x - HILL[0], v = z - HILL[1], c = .8, s = .6, a = u * c + v * s, b = v * c - u * s, d = Math.hypot(a / 520, b / 300) + .16 * wn(x, z, 300, 13) + .07 * wn(x, z, 110, 14); return 7.4 * smooth(1, .28, d); };

// ───────── 房子和场地 ─────────
export interface Lot { id: string; x: number; z: number; r: number; a: number; b: number }
export const LOTS: Lot[] = [{ id: 'manor', x: -1480, z: 760, r: .18, a: 130, b: 110 }, { id: 'yard', x: -330, z: 560, r: 0, a: 74, b: 52 }, { id: 'v1', x: -2560, z: -1180, r: .35, a: 170, b: 120 }, { id: 'v2', x: 2960, z: 1500, r: -.3, a: 160, b: 110 }, { id: 'v3', x: -2160, z: 3060, r: .1, a: 150, b: 110 }, { id: 'v4', x: -1950, z: 1180, r: .18, a: 190, b: 130 }];
export const lotOf = (id: string): Lot => LOTS.find(q => q.id === id)!;
export const lotPoly = (id: string, m = 0): P[] => { const q = lotOf(id), c = Math.cos(q.r), s = Math.sin(q.r), a = q.a + m, b = q.b + m; return ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [q.x + u * c - v * s, q.z + u * s + v * c]); };
export const lotAt = (x: number, z: number): string | undefined => { for (const q of LOTS) { const dx = x - q.x, dz = z - q.z, c = Math.cos(q.r), s = Math.sin(q.r); if (Math.abs(dx * c + dz * s) < q.a && Math.abs(dz * c - dx * s) < q.b) return q.id; } return undefined; };

// ───────── 地面 ─────────
export const plain = (x: number, z: number): number => { const h = Math.max(4.7, dem(x, z)) + .32 * wn(x, z, 300, 15) + .16 * wn(x, z, 90, 16); return h + hillAt(x, z); };
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(6, 460, e + Math.min(40, Math.max(0, e) * .4) * wn(x, z, 360, 17)); };
/** 炸开以后的水面：低处全淹，往外慢慢变浅（778）；779 剩水洼 */
export const floodY = (x: number, z: number, ch: number): number => ch === T.flood ? 6.55 + .1 * wn(x, z, 900, 18) : ch === T.wet ? 4.95 + .1 * wn(x, z, 900, 18) : -Infinity;

const D = RoadCls.Dirt, N = RoadCls.New;
/** 过坝的路（848 起）、沿河的土路、去庄园的路 */
export const LINES: Line[] = [
  road('baxi', [[-3990, 160], [-3100, 330], [-2200, 420], [-1300, 520], [-620, 640], [-160, 700], [-52, 700]], 4.5, N, { from: T.work, ruin: .16 }), road('badong', [[566, 700], [700, 700], [1200, 610], [2000, 470], [2900, 330], [3990, 240]], 4.5, N, { from: T.dam, ruin: .16 }),
  road('xi', [[-1080, -3990], [-960, -3000], [-900, -2200], [-700, -1500], [-380, -700], [-330, 100], [-300, 460], [-160, 700]], 2.8, D), road('dong', [[-440, -3990], [-230, -3000], [-200, -2300], [150, -1500], [440, -700], [520, 100], [640, 460], [700, 700]], 2.8, D),
  road('zhuang', [[-1300, 520], [-1340, 640], [-1450, 990], [-1760, 1180], [-2330, 1240], [-3200, 1500], [-3990, 1700]], 2.8, D), road('cun1', [[-2200, 420], [-2300, -300], [-2560, -1180], [-2900, -2400], [-3000, -3990]], 2.6, D), road('cun2', [[2000, 470], [2440, 900], [2960, 1500], [3500, 1800], [3990, 1900]], 2.6, D), road('cun3', [[-2330, 1240], [-2700, 2000], [-2160, 3060], [-2000, 3990]], 2.6, D),
];

const ln = (id: string): P[] => LINES.find(q => q.id === id)!.pts, raw = (id: string, pts: P[], hw = 3.4): Line => ({ id, pts, hw, cls: RoadCls.Dirt, raw: true });
export const CUTS: Line[] = [
  raw('k0', [[-9000, -100], ...ln('baxi'), ...ln('badong'), [9000, 60]], 5), raw('k1', [[-1500, -9000], ...ln('xi').slice(0, -1), [-160, 760]]), raw('k2', [[-600, -9000], ...ln('dong').slice(0, -1), [702, 760]]), raw('k3', [[-1290, 480], ...ln('zhuang').slice(1), [-9000, 2600]]), raw('k4', [[-2196, 460], ...ln('cun1').slice(1), [-3000, -9000]]), raw('k5', [[1990, 430], ...ln('cun2').slice(1), [9000, 2400]]), raw('k6', [[-2320, 1200], ...ln('cun3').slice(1), [-1900, 9000]]),
  raw('q0', [[-60, 660], [-60, 760], ...CANALS[0].slice(1), [-3500, 9000]], 14), raw('q1', [[-1240, 1490], ...CANALS[1].slice(1), [-2100, 9000]], 10), raw('q2', [[576, 660], [576, 760], ...CANALS[2].slice(1), [9000, 3600]], 14), raw('q3', [[1600, 2630], ...CANALS[3].slice(1), [1500, 9000]], 10),
];
/** 田开在两岸的平地上，边上参差不齐；水边、高地、蓄洪区不种 */
export const zoneAt = (x: number, z: number): Z => lotAt(x, z) ? Z.Place : riverD(x, z) < 70 || basinD(x, z) < 40 || Math.hypot(x - HILL[0], z - HILL[1]) < 640 || Math.abs(x) + 700 * wn(x, z, 900, 19) + 260 * wn(x, z, 300, 20) > 3150 || Math.abs(z) + 500 * wn(z, x, 800, 21) > 3300 ? Z.Wild : Z.Field;
export { clamp, dem, mix, sdPoly, smooth, wn, type P };
