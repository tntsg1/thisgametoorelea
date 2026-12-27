// 白虎城：虎州最大的聚居地，织布和做衣服的城。坐标 ll:85.0,19.7，米，x 向东、z 向南，河从北边的山口出来，往西南流向海边。规划和分期。
// 写到的：城里有全州最大的布市，摊位前立着黑板写价钱，两个壮汉看场子；裁缝铺、作坊、给庄园做衣服的下人都来买布；郊区有全州最早的制衣厂，厂房十来亩，里面几百台脚踏缝纫机，军阀杰哈买下来又扩建；军爷们开的钱庄；纺织厂的库存被买光；种棉花、甘蔗的农场主和庄园；荒地上捡红土的人（785）。
//   军阀买了十二辆征服者十号、三十六辆五号轻坦、四十八门火炮（813）；和金加仑港之间只有几条公路，是军阀花钱修的（836）；大片的田改种棉花，粮食从外面买（840）；年轻的工人、军官、学生上街（849）；打仗的时候和金加仑港的部队合在一起（868）；后来并进婆罗国（1032）。
// 推测：城在河的西岸、司令部靠着西边的山脚、街网、每样东西的位置、大小、哪一年盖的；染坊、码头、白虎石像、糖厂、轧棉厂是按这座城做的买卖加上的。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { Course } from '../../course.ts';
import { sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { RIVERS, dem } from './dem.ts';

export const SITE = 'll:85.0,19.7', BOX: [number, number, number, number] = [-6200, -4400, 4600, 6400];
/** 第一家制衣厂、纺织业传进来、禁运解除后军阀买厂、布价疯涨、倒掉一批作坊、缓过来、公路、买来坦克、改种棉花、上街、打仗、并进婆罗国、后来的新厂 */
export const T = { mill: 713, trade: 740, buy: 783, boom: 785, crash: 786, calm: 800, road: 806, arms: 816, cotton: 838, march: 849, ease: 852, war: 862, home: 870, join: 890, late: 960 } as const;

// ───────── 河 ─────────
const course = new Course(RIVERS, 900); export const riverAt = (x: number, z: number): ReturnType<Course['at']> => course.at(x, z), riverD = (x: number, z: number): number => course.d(x, z);
const seg = (L: P[], x: number, z: number): [number, number] => { let d = 1e9, u = 0; for (let i = 0; i + 1 < L.length; i++) { const [a, b] = L[i], p = L[i + 1][0] - a, q = L[i + 1][1] - b, k = clamp(((x - a) * p + (z - b) * q) / (p * p + q * q)), e = Math.hypot(x - a - p * k, z - b - q * k); if (e < d) { d = e; u = i + k; } } return [d, u]; };

// ───────── 街道 ─────────
/** 布市南口的大路口，白虎石像立在这里 */ export const HUB: P = [-620, 1160];
/** 老砖桥：两头的位置 */ export const BR: [P, P] = [[204, 1273], [248, 1309]];
const QIAO: P[] = [HUB, [-330, 1120], [-80, 1140], [110, 1203], BR[0]], QIAO2: P[] = [BR[1], [430, 1440], [900, 1640], [1500, 1680], [2400, 1440], [3500, 1350], [4800, 1250]];
/** 往金加仑港的公路 */ export const GUO: P[] = [HUB, [-860, 1470], [-1230, 2010], [-1720, 2620], [-2330, 3350], [-3050, 4210], [-4180, 5380], [-5400, 6600]];
const BEI: P[] = [HUB, [-560, 800], [-340, 340], [40, -150], [620, -640], [1200, -1200], [1720, -2000], [2280, -2850], [2620, -3700], [2820, -4600]], XI: P[] = [HUB, [-980, 1080], [-1480, 830], [-2000, 480], [-2450, 190], [-2740, -70]], SHAN: P[] = [[-2000, 480], [-2560, 1100], [-3000, 1900], [-3700, 2660], [-4800, 3260], [-6500, 3700]];
const NAN: P[] = [HUB, [-610, 1560], [-690, 2140], [-960, 2780], [-1240, 3460], [-1560, 4380], [-2080, 5300], [-2380, 6600]];
const D = RoadCls.Dirt, S = RoadCls.St, A = RoadCls.Art, N = RoadCls.New;
export const LINES: Line[] = [
  road('qiao', QIAO, 5, S, { ruin: .16 }), road('qiao2', QIAO2, 4, D), road('guo', GUO, 5.5, D, { to: T.road, ruin: .2 }), road('guon', GUO, 7, N, { from: T.road, ruin: .05 }), road('bei', BEI, 4.5, S, { ruin: .2 }), road('xi', XI, 5, A, { ruin: .12 }), road('shan', SHAN, 3, D), road('nan', NAN, 3.6, D),
  road('he', [[-960, 2780], [-640, 2600], [-400, 2340], [-234, 2048], [-108, 1684], [0, 1430], [110, 1203], [330, 1020], [510, 852], [616, 720], [860, 500], [1160, 230], [1400, -120], [1430, -560], [1200, -1200]], 3, D),
  road('n1', [[-1480, 830], [-1180, 420], [-760, 160], [-340, 340]], 2.8, D), road('n2', [[-340, 340], [120, 420], [420, 560], [616, 720]], 2.8, D), road('n3', [[-860, 1470], [-1300, 1420], [-1840, 1240], [-2560, 1100]], 3, D), road('n4', [[-610, 1560], [-300, 1640], [-108, 1684]], 2.8, D), road('n5', [[-690, 2140], [-960, 2080], [-1230, 2010]], 2.8, D), road('n6', [[-690, 2140], [-470, 2150], [-234, 2048]], 2.8, D),
  road('m1', [[-1720, 2620], [-2160, 2360], [-2700, 2380], [-3000, 1900]], 3.4, D), road('m2', [[-1240, 3460], [-1720, 3300], [-2020, 2980]], 3.4, D), road('m3', [[-2330, 3350], [-1960, 3780], [-1560, 4380]], 3.4, D), road('m4', [[-2330, 3350], [-2800, 3180], [-3300, 3260], [-3700, 2660]], 3, D),
  road('e1', [[900, 1640], [820, 2300], [640, 3100], [900, 4100], [700, 5200], [860, 6600]], 2.6, D), road('e2', [[1500, 1680], [1840, 860], [2300, 200], [2700, -900], [3500, -2000], [4800, -2700]], 2.6, D), road('e3', [[640, 3100], [1700, 3000], [2900, 3300], [4800, 3500]], 2.4, D),
];
const ln = (id: string): P[] => LINES.find(q => q.id === id)!.pts, raw = (id: string, pts: P[], hw = 3.6): Line => ({ id, pts, hw, cls: D, raw: true });
/** 每条都从一条边界切到另一条边界 */
export const CUTS: Line[] = [
  raw('k0', [[2900, -9000], ...ln('bei').slice().reverse(), ...ln('guon').slice(1), [-7600, 9000]], 6), raw('k1', [[-660, 1190], ...ln('qiao').slice(1), ...ln('qiao2'), [9000, 1000]], 5), raw('k2', [[-590, 1140], ...ln('xi').slice(1), [-3200, -900], [-3600, -9000]], 5), raw('k3', [[-1970, 450], ...ln('shan').slice(1), [-11000, 4900]]), raw('k4', [[-600, 1120], ...ln('nan').slice(1), [-2700, 11000]]),
  raw('k5', [[-1010, 2800], ...ln('he').slice(1, -1), [1240, -1240]]), raw('j1', [[-1500, 860], ...ln('n1').slice(1, -1), [-310, 350]]), raw('j2', [[-370, 330], ...ln('n2').slice(1, -1), [650, 750]]), raw('j3', [[-820, 1480], ...ln('n3').slice(1, -1), [-2600, 1090]]), raw('j4', [[-650, 1550], ...ln('n4').slice(1, -1), [-70, 1692]]), raw('j5', [[-650, 2150], ...ln('n5').slice(1, -1), [-1270, 2000]]), raw('j6', [[-730, 2130], ...ln('n6').slice(1, -1), [-196, 2032]]),
  raw('m1', [[-1680, 2640], ...ln('m1').slice(1, -1), [-3040, 1850]]), raw('m2', [[-1200, 3470], ...ln('m2').slice(1, -1), [-2060, 2940]]), raw('m3', [[-2360, 3320], ...ln('m3').slice(1, -1), [-1520, 4410]]), raw('m4', [[-2290, 3370], ...ln('m4').slice(1, -1), [-3740, 2620]]),
  raw('e1', [[890, 1600], ...ln('e1').slice(1), [900, 9000]]), raw('e2', [[1480, 1720], ...ln('e2').slice(1), [9000, -4300]]), raw('e3', [[600, 3110], ...ln('e3').slice(1), [9000, 3700]]),
];
const main: P[][] = [QIAO, GUO, BEI, XI, NAN]; export const mainD = (x: number, z: number): number => Math.min(...main.map(l => seg(l, x, z)[0])) - 5.5;
export const guoD = (x: number, z: number): number => seg(GUO, x, z)[0];

// ───────── 一块一块单独做的地方 ─────────
export interface Lot { id: string; x: number; z: number; r: number; a: number; b: number; /** 坡脚多宽 */ foot?: number }
export const LOTS: Lot[] = [
  { id: 'market', x: -432, z: 1006, r: -.14, a: 112, b: 68, foot: 40 }, { id: 'bank', x: -748, z: 1060, r: .22, a: 44, b: 52, foot: 30 }, { id: 'inn', x: -821, z: 1324, r: -.912, a: 62, b: 44, foot: 30 }, { id: 'dye', x: -107, z: 1878, r: -1.235, a: 190, b: 46 }, { id: 'dock', x: 605, z: 822, r: -.895, a: 80, b: 34 },
  { id: 'farhan', x: -1880, z: 2330, r: .6, a: 150, b: 96, foot: 90 }, { id: 'mill1', x: -1700, z: 3060, r: .84, a: 128, b: 92, foot: 80 }, { id: 'mill2', x: -2760, z: 3560, r: .87, a: 150, b: 96, foot: 90 }, { id: 'gin', x: -2420, z: 3997, r: .87, a: 130, b: 88, foot: 80 }, { id: 'sugar', x: -1190, z: 4140, r: 1.22, a: 120, b: 84, foot: 70 },
  { id: 'hq', x: -2930, z: -250, r: .7, a: 200, b: 160, foot: 120 }, { id: 'villa', x: -2358, z: 94, r: .58, a: 84, b: 66, foot: 60 }, { id: 'tanks', x: -3420, z: 2010, r: .83, a: 190, b: 130, foot: 110 }, { id: 'toll', x: -3449, z: 4623, r: .77, a: 56, b: 34 },
  { id: 'clay', x: -2550, z: 1560, r: .9, a: 170, b: 110 }, { id: 'estate', x: 2350, z: 2280, r: .12, a: 150, b: 110, foot: 60 }, { id: 'v1', x: 1230, z: 2900, r: .1, a: 130, b: 90 }, { id: 'v2', x: 2620, z: -240, r: -.4, a: 130, b: 90 }, { id: 'v3', x: -4300, z: 3260, r: .4, a: 130, b: 86 },
];
export const lotOf = (id: string): Lot => LOTS.find(q => q.id === id)!;
export const lotPoly = (id: string, m = 0): P[] => { const q = lotOf(id), c = Math.cos(q.r), s = Math.sin(q.r), a = q.a + m, b = q.b + m; return ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [q.x + u * c - v * s, q.z + u * s + v * c]); };
/** 到地块边的距离，里面为负 */ const lotE = (q: Lot, x: number, z: number): number => { const dx = x - q.x, dz = z - q.z, c = Math.cos(q.r), s = Math.sin(q.r); return Math.max(Math.abs(dx * c + dz * s) - q.a, Math.abs(dz * c - dx * s) - q.b); };
export const lotAt = (x: number, z: number, m = 0): string | undefined => { for (const q of LOTS) if (lotE(q, x, z) < m) return q.id; return undefined; };

// ───────── 分区 ─────────
/** 房子顺着几条路往外长：[起点, 终点, 起点多宽, 终点多宽] */
const ARMS: [number, number, number, number, number, number][] = [[-700, 1050, 60, 1180, 717, 422], [-760, 1300, -1420, 2260, 602, 294], [-560, 900, 480, -520, 550, 218], [-800, 1080, -1850, 600, 538, 218], [-640, 1500, -960, 2760, 602, 256], [440, 1450, 1080, 1660, 269, 141], [-300, 1700, -60, 820, 422, 333]];
const arm = (x: number, z: number, [a, b, c, q, r0, r1]: (typeof ARMS)[number], e: number, f: number): number => { const u = c - a, v = q - b, k = clamp(((x + e - a) * u + (z + f - b) * v) / (u * u + v * v)); return Math.hypot(x + e - a - u * k, z + f - b - v * k) - mix(r0, r1, k); };
/** 老城的范围：往外为正（米） */
export const outAt = (x: number, z: number): number => { const e = 130 * wn(x, z, 620, 23), f = 130 * wn(z, x, 620, 25); let d = 1e9; for (const q of ARMS) d = Math.min(d, arm(x, z, q, e, f)); return d + 150 * wn(x, z, 520, 26) + 60 * wn(x, z, 220, 24); };
/** 公路边的厂区；工人住的排房；后来在路南接着盖的 */
const MILLS: (typeof ARMS)[number][] = [[-1700, 2480, -2900, 3900, 380, 300], [-1650, 3080, -1180, 4100, 240, 190]], ROWS: (typeof ARMS)[number][] = [[-1180, 2560, -1420, 3180, 210, 170], [-1300, 3320, -2000, 4360, 190, 150], [-2480, 2620, -3000, 3000, 210, 150]], SLUM: [number, number, number][] = [[-2060, 1560, 300], [-2380, 1980, 220], [860, -760, 210], [380, -330, 230], [620, 2050, 190], [-3320, 4060, 200], [-700, 3040, 170]];
export const millAt = (x: number, z: number): number => Math.min(...MILLS.map(q => arm(x, z, q, 60 * wn(x, z, 300, 27), 0))) + 50 * wn(x, z, 260, 28), rowAt = (x: number, z: number): number => Math.min(...ROWS.map(q => arm(x, z, q, 0, 0))) + 70 * wn(x, z, 320, 29);
export const slumAt = (x: number, z: number): number => { let d = 1e9; for (const [a, b, r] of SLUM) d = Math.min(d, Math.hypot(x - a, z - b) - r); return d + 170 * wn(x, z, 420, 38) + 70 * wn(x, z, 170, 39); };
export type Ward = 'old' | 'mill' | 'rows' | 'slum' | 'edge' | 'field' | 'far' | 'none';
export function ward(x: number, z: number): Ward {
  if (riverD(x, z) < 12) return 'none'; const o = outAt(x, z), n = wn(x, z, 500, 31), steep = slopeAt(x, z); if (o < 0) return 'old'; if (millAt(x, z) < 0) return 'mill'; if (rowAt(x, z) < 0) return 'rows'; if (slumAt(x, z) < 0 && steep < .1) return 'slum'; const m = Math.min(o, millAt(x, z), rowAt(x, z), slumAt(x, z));
  if (m < 150 + 70 * n && steep < .12) return 'edge'; return steep < .07 && dem(x, z) < 92 && m < 1500 + 900 * wn(x, z, 1400, 37) + 200 * n || steep < .05 && riverD(x, z) < 1500 + 500 * n ? 'field' : 'far';
}
/** 坡有多陡（高差比水平距离） */ export const slopeAt = (x: number, z: number): number => Math.hypot(dem(x + 90, z) - dem(x - 90, z), dem(x, z + 90) - dem(x, z - 90)) / 180;
export const denseAt = (x: number, z: number): number => { const w = ward(x, z); return w === 'field' || w === 'far' ? .2 : w === 'edge' ? .5 : 1; };
export const zoneAt = (x: number, z: number, p: string | undefined): Z => { if (p) return Z.Place; const w = ward(x, z); return w === 'none' || w === 'far' ? Z.Wild : w === 'field' ? Z.Field : w === 'mill' ? Z.Industry : Z.OldRes; };
export const alleyAt = (x: number, z: number, area: number): number | undefined => { const w = ward(x, z); return w === 'old' || w === 'slum' || w === 'edge' ? area > 6e4 ? 2.6 : 1.7 : w === 'rows' ? 2.6 : undefined; };

// ───────── 地面 ─────────
/** 平整过的地块取正中间的真实高程 */ const FLATS = LOTS.filter(q => q.foot).map(q => ({ q, y: Math.max(dem(q.x, q.z), .5 * (dem(q.x, q.z) + dem(q.x + 60, q.z + 60))) }));
export const plain = (x: number, z: number): number => { let h = dem(x, z) + .5 * wn(x, z, 260, 35) + .22 * wn(x, z, 90, 36); const r = riverAt(x, z); if (r && r.d < 160) h = Math.max(h, mix(r.lv + 2.6, h, smooth(20, 160, r.d))); for (const { q, y } of FLATS) { const e = lotE(q, x, z); if (e < q.foot!) h = mix(h, y, smooth(q.foot!, 0, e)); } return h; };
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(6, 620, e + Math.min(60, Math.max(0, e) * .5) * wn(x, z, 400, 41)); };
export { clamp, dem, mix, sdPoly, smooth, wn, type P };
