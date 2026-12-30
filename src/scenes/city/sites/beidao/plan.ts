// 北岛（南群岛联邦的首都，后来是南海联盟的首都）的总体布局。坐标系 shanhu:beidao，米，x 向东、z 向南，原点在城的正中、公园南边。
// 写到的（括号里是章号）：九万出头的人，联邦最大的重工业基地和造船厂，十三艘军舰有九艘在这里造（722）；总统府前是大广场（722），底下有地堡（776）；船厂里有一艘只有骨架的驱逐舰（724），屋顶是穹顶，打仗时被炸开（774）；
// 军用港的港湾中间停着近四百米长的战列舰（726），码头上有龙门吊和自动装卸设备（777）；军营挨着港口，从军港到城区边上那一整片被舰炮犁平（774）；机场在岛的正中央，用公园的草坪改出来（774）；北岛重工是一栋大楼，楼下有广场，还有大库房（777、811）；北岛大酒店（782、806）；医院、超市、餐厅、港口区的街（776、777）；朝北的海滩划成演习场（784），路灯很多（820）；1043 叫工业区。
// 推测的：街道怎么走、每一处的具体位置、楼有多高、城区一章比一章大多少。
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { Field, Path, areaOf, centroid, curve, distLine, inset, obb, sdPoly, split, subdivide, type Cut, type P, type Poly } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { INNER, isleH, shore } from './isle.ts';

export const SITE = 'shanhu:beidao', BOX: [number, number, number, number] = [-5000, -9400, 5200, 10600];
/** 章号：故事开始时就有这座城；宵禁、战列舰离开码头、登陆战、停战、大酒店重新开张、五万劳工来重建、演习场、修好、路灯、更大（推测）、工业区 */
export const T = { night: 722, ship: 726, air: 761, war: 774, ruin: 776, inn: 782, build: 781, drill: 784, done: 804, lamps: 820, big: 904, heavy: 1043 } as const;
/** 城的朝向：轴线偏东六度 */
export const A = .11; const CA = Math.cos(A), SA = Math.sin(A);
/** 城的局部坐标（s 向东、t 向南）和世界坐标互换 */
export const U = (s: number, t: number): P => [CA * s - SA * t, SA * s + CA * t]; export const L = (x: number, z: number): P => [CA * x + SA * z, -SA * x + CA * z];
export const us = (p: P[]): P[] => p.map(q => U(q[0], q[1]));
export const rect = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; export const lot = (s0: number, t0: number, s1: number, t1: number): P[] => us(rect(s0, t0, s1, t1));

// ───────── 岸线：城前的石砌海堤、军港和船厂的直岸壁 ─────────
/** 城前这一段岸线 */
export const FRONT: P[] = curve(INNER.filter(p => p[1] < 2900).reverse(), 60);
/** 军港、船厂填出来的场地：前沿是直的 */
export const NAVY = { a: [1995, 2990] as P, b: [2330, 5010] as P, y: 3.7 }, YARD = { a: [-2300, 4560] as P, b: [-1895, 3040] as P, y: 3.7 };
const NL = Math.hypot(NAVY.b[0] - NAVY.a[0], NAVY.b[1] - NAVY.a[1]), YL = Math.hypot(YARD.b[0] - YARD.a[0], YARD.b[1] - YARD.a[1]);
/** 前沿的局部坐标：s 沿岸壁，−t 是陆地，+t 是水。navyF 从北往南，水在西边；yardF 从南往北，水在东边 */
export const navyF = { x: NAVY.a[0], z: NAVY.a[1], a: Math.atan2(NAVY.b[1] - NAVY.a[1], NAVY.b[0] - NAVY.a[0]), len: NL } as const, yardF = { x: YARD.a[0], z: YARD.a[1], a: Math.atan2(YARD.b[1] - YARD.a[1], YARD.b[0] - YARD.a[0]), len: YL } as const;
export const inF = (f: { x: number; z: number; a: number }, x: number, z: number): P => { const c = Math.cos(f.a), d = Math.sin(f.a), u = x - f.x, v = z - f.z; return [c * u + d * v, -d * u + c * v]; }; export const outF = (f: { x: number; z: number; a: number }, s: number, t: number): P => { const c = Math.cos(f.a), d = Math.sin(f.a); return [f.x + c * s - d * t, f.z + d * s + c * t]; };
/** 船厂的两座干船坞（局部 s 的范围、往里多深）和一座穹顶船台 */
export const DOCKS = [{ s0: 210, s1: 252, deep: 215 }, { s0: 330, s1: 366, deep: 180 }] as const, DOME = { s: 720, t: -176, a: 58, b: 152 } as const;
/** 离填海场地边上多远，里面是负数 */
const fillD = (f: typeof navyF, back: number, x: number, z: number): number => { const [s, t] = inF(f, x, z); return Math.max(-s, s - f.len, t, -t - back); };
export const navyD = (x: number, z: number): number => fillD(navyF, 520, x, z), yardD = (x: number, z: number): number => fillD(yardF, 460, x, z);
/** 干船坞里面 */ export const dockD = (x: number, z: number): number => { if (x > -1600 || z < 2800 || z > 4800) return 1e3; const [s, t] = inF(yardF, x, z); let d = 1e3; for (const k of DOCKS) d = Math.min(d, Math.max(k.s0 - s, s - k.s1, t - 30, -t - k.deep)); return d; };

// ───────── 街 ─────────
/** 海滨大道：沿着湾头，海堤里面 */
export const BIN: P[] = (() => { const o: P[] = []; for (let i = 1; i < FRONT.length - 1; i++) { const a = FRONT[i - 1], b = FRONT[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; o.push([FRONT[i][0] + (b[1] - a[1]) / l * 44, FRONT[i][1] - (b[0] - a[0]) / l * 44]); } return curve(o.filter((_, i) => i % 3 === 0), 60); })();
/** 轴线大道、从广场往港口散开的两条斜街 */
export const AXIS: P[] = us([[0, 610], [0, 1690]]), FANW: P[] = us([[-150, 610], [-640, 1130], [-1120, 1640], [-1300, 1830]]), FANE: P[] = us([[150, 610], [660, 1130], [1190, 1660], [1330, 1800]]);
/** 广场、总统府、公园（后来的机场）、大酒店、医院、超市 */
export const LOT = { square: lot(-172, 322, 172, 596), palace: lot(-168, -31, 168, 322), park: lot(-1030, -636, 1030, -49), hotel: lot(-1030, 1950, -734, 2284), clinic: lot(-1330, -31, -1052, 292), mart: lot(876, 616, 1031, 754) } as const;
/** 跑道：公园的长草坪上铺出来的，一千八百米 */
export const STRIP = { s0: -905, s1: 905, t: -330, w: 20, y: 13.4 } as const;
/** 重工业区和它的大楼、码头后面的军营 */
export const HEAVY: P[] = ([...lot(2430, -900, 4100, -560), ...us([[4180, 200], [4080, 1500], [3560, 1960], [2700, 2140], [2260, 1900]]), [2280, 1500], [2420, 380]] as P[]).filter((_, k) => k !== 3), HQ = { x: 2500, z: 800, a: A } as const;
/** 军营：挨着军港，按岸壁的方向排 */
export const CAMP: P[] = ([[60, -560], [60, -1180], [900, -1260], [1500, -1130], [1950, -900], [1950, -560]] as P[]).map(q => outF(navyF, q[0], q[1]));
/** 去北海滩、去东西两个湾口炮台的路 */
export const BEI: P[] = curve([U(0, -2330), [420, -3000], [250, -3900], [-120, -4700], [-260, -5500], [-60, -6300], [-420, -7100], [-560, -7640]], 80), DONG: P[] = curve([[1990, 2520], [2330, 2600], [2570, 3000], [2690, 3700], [2840, 4600], [2960, 5500], [2960, 6500], [2640, 7600], [2560, 8600]], 80), XI: P[] = curve([[-1720, 2330], [-2320, 2820], [-2790, 3600], [-2960, 4600], [-3260, 5300], [-3340, 6300], [-2560, 7700], [-2200, 8900]], 80);
/** 北海滩后面的沿海路 */
export const HAI: P[] = curve([[-3900, -7120], [-2900, -7330], [-1800, -7480], [-900, -7600], [100, -7830], [1000, -8220]], 80);
export const FORTS: [number, number, number][] = [[-1960, 9260, .5], [2450, 9020, -.4]], LIGHT: P = [-3950, 10950];

const reachOf = (l: P[], r = 420) => new Path([l], r), pb = reachOf(BIN), pa = reachOf(AXIS, 700), pw = new Path([FANW, FANE], 500), pr = new Path([BEI, DONG, XI, HAI], 700);
export const binD = (x: number, z: number): number => pb.near(x, z)?.d ?? 1e4, axisD = (x: number, z: number): number => pa.near(x, z)?.d ?? 1e4, fanD = (x: number, z: number): number => pw.near(x, z)?.d ?? 1e4, roadD = (x: number, z: number): number => pr.near(x, z)?.d ?? 1e4;
export const LINES: Line[] = [
  road('bin', BIN, 7, RoadCls.Art, { ruin: 0, through: true, lamps: false }),
  road('bei', BEI, 4.2, RoadCls.St, { ruin: .05, through: true, lamps: false }), road('dong', DONG, 5, RoadCls.St, { ruin: .05, through: true, lamps: false }), road('xi', XI, 4, RoadCls.New, { ruin: .05, through: true, lamps: false }), road('hai', HAI, 3.4, RoadCls.New, { ruin: .05, through: true, lamps: false }),
];

// ───────── 城 ─────────
/** 城区能铺到的范围：南边是海滨大道，西边到山脚，东边挨着厂区 */
export const CITY: P[] = [...us([[-1900, 2180], [-2440, 1640], [-2960, 1240], [-3120, 640], [-2760, 90], [-2220, -140], [-2330, -900], [-1960, -1480], [-1300, -1560], [-1120, -2260], [-420, -2600], [430, -2520], [600, -1930], [1300, -1880], [2010, -2010], [2440, -1560], [2360, -700]]), [2230, 400], [2010, 1480], [1990, 2280], ...BIN.filter(q => q[0] > -1760 && q[1] < 2480).reverse()];
const cityF = new Field(BOX[0], -4000, BOX[2], 4000, 50, (x, z) => sdPoly(CITY, x, z)); export const cityD = (x: number, z: number): number => z < -3900 || z > 3900 ? 1e4 : cityF.at(x, z);
/** 每章城铺到多大：九万出头的人（722）按每人三十来平方米的楼面估出来是一千一百米上下，重建以后一圈圈往外长，1043 章长满 */
export const STAGES = [1, T.build, T.done, T.big, T.heavy], SIZE = [1060, 1130, 1320, 1470, 1640], FARMS = 430; export const grown = (ch: number): number => { let r = SIZE[0]; STAGES.forEach((c, i) => { if (ch >= c) r = SIZE[i]; }); return r; };
/** 一块地排第几：离广场越远越晚，沿着三条出城的路和往厂区的方向先长出去，边上参差 */
export const ordAt = (x: number, z: number): number => { const [s, t] = L(x, z), w = roadD(x, z), arm = w < 700 ? 520 * Math.exp(-((w / 190) ** 2)) : 0; return Math.max(10, Math.hypot(s * (s > 0 ? .7 : .82), (t - 480) * (t < 480 ? .86 : .76)) - arm - 240 * Math.exp(-(((t - 606) / 170) ** 2)) * smooth(700, 1300, Math.abs(s)) + 230 * wn(x, z, 640, 71) + 80 * wn(x, z, 230, 72)); };
const ordF = new Field(BOX[0], -4000, BOX[2], 4000, 40, ordAt);
/** 离这一章的城区边上多远（大约的米数，里面是负数） */
export const townD = (x: number, z: number, ch: number): number => z < -3900 || z > 3900 ? 1e4 : Math.max(cityD(x, z), (ordF.at(x, z) - grown(ch) - 50) * 1.2);
/** 登陆战炸平的一片（774）：整个军港、军营，一直到城区东南边上 */
const HIT: P[] = [[1240, 2180], [1420, 1660], [1900, 1420], [2500, 1700], [3180, 2350], [3560, 3200], [3560, 4500], [3150, 5150], [2200, 5250], [1900, 3300]]; export const hitD = (x: number, z: number): number => x < 900 || z < 1000 || x > 4000 || z > 5700 ? 1e3 : sdPoly(HIT, x, z) + 90 * wn(x, z, 330, 91) + 40 * wn(x, z, 110, 92);
export interface Lot { p: P[]; c: P; A: number; ord: number; seed: number; ux: number; uz: number; s: number; t: number }
/** 笔直的街，先后就是切分的先后（局部坐标） */
const GRID: [P[], number][] = [
  [[[-3700, 606], [3700, 606]], 9], [[[-3700, -40], [3700, -40]], 7], [[[-3700, -646], [3700, -646]], 7], [[[0, 570], [0, 2400]], 13], [[[-128, 586], [-640, 1130], [-1120, 1640], [-1800, 2360]], 8], [[[126, 586], [660, 1130], [1190, 1660], [1700, 2160]], 8],
  [[[-1040, 2400], [-1040, -2900]], 8], [[[1040, 2400], [1040, -2900]], 8], [[[0, -600], [0, -2900]], 8], [[[-1900, 2400], [-1900, -2900]], 6], [[[1800, 2400], [1800, -2900]], 6], [[[-3700, 1180], [3700, 1180]], 6], [[[-3700, -1260], [3700, -1260]], 6], [[[-3700, -1840], [3700, -1840]], 5.4], [[[-176, 640], [-176, -80]], 6], [[[176, 640], [176, -80]], 6], [[[-540, 640], [-540, -80]], 5], [[[560, 640], [560, -80]], 5], [[[-3700, 300], [-150, 300]], 5], [[[150, 300], [3700, 300]], 5], [[[-1336, -46], [-1336, 308]], 4], [[[260, 762], [1050, 762]], 4], [[[870, 598], [870, 768]], 4], [[[-1048, 1944], [6, 1944]], 4.6], [[[-727, 1936], [-727, 2500]], 4.6], [[[-520, -600], [-520, -2900]], 5], [[[520, -600], [520, -2900]], 5],
];
let NET: WeakRef<{ lots: Lot[]; cuts: Cut[] }> | undefined; const shut = Object.values(LOT);
/** 街坊各章共用一套 */
export function net() {
  const had = NET?.deref(); if (had) return had; const cuts: Cut[] = []; let q: Poly[] = [{ p: CITY, e: CITY.map(() => 0) }]; for (const [l, h] of GRID) q = q.flatMap(a => split(a, us(l), h, cuts)); const own = (p: P[]) => { const c = centroid(p); return shut.some(s => sdPoly(s, c[0], c[1]) < 0); };
  const r = rng(7220); q = q.filter(a => !own(a.p)).flatMap(a => subdivide(a, c => { const [s, t] = L(c[0], c[1]); return (t > 1180 && Math.abs(s) < 1500 ? 8200 : t > 606 && Math.abs(s) < 1040 ? 14000 : Math.hypot(s, t - 460) < 900 ? 19000 : 21000) * (1 + .4 * wn(c[0], c[1], 320, 73)); }, a1 => a1 > 6e4 ? 5 : a1 > 2.4e4 ? 4.2 : 3.4, r, cuts));
  const lots = q.map((a, i): Lot | undefined => { const p = inset(a, 2.6)?.p; if (!p || areaOf(p) < 380) return; const c = centroid(p); if (shut.some(s => sdPoly(s, c[0], c[1]) < 4 || p.some(v => sdPoly(s, v[0], v[1]) < 2))) return; const o = obb(p), h = Math.abs(o.ux) >= .7071 ? [o.ux, o.uz] : [-o.uz, o.ux], f = h[0] < 0 ? -1 : 1; return { p, c, s: c[0], t: c[1], A: areaOf(p), seed: 1000 + i * 17, ux: h[0] * f, uz: h[1] * f, ord: ordAt(c[0], c[1]) }; }).filter((a): a is Lot => !!a && a.ord < SIZE[SIZE.length - 1] + 330).sort((a, b) => a.ord - b.ord);
  const o = { lots, cuts }; NET = new WeakRef(o); return o;
}
export type Kind = 'arcade' | 'office' | 'slab' | 'row' | 'garden' | 'ware' | 'park' | 'civic';
/** 每块地盖什么：港口区是骑楼，轴线两边是机关和高楼，往北往西是住宅，靠厂区是工人的排屋和仓库 */
export function kindOf(l: Lot): Kind {
  const [s, t] = L(l.c[0], l.c[1]), r = (l.seed * 5923 % 997) / 997, q = (l.seed * 7919 % 991) / 991; if (r < .035) return 'park'; if (q < .035 && l.A > 5200) return 'civic'; const main = Math.min(axisD(l.c[0], l.c[1]), Math.abs(t - 606) + Math.max(0, Math.abs(s) - 1000));
  if (t > 1180 && Math.abs(s) < 1500) return main < 70 && r > .3 ? 'office' : 'arcade'; if (s > 1500 && t > -500) return r < .3 ? 'ware' : 'row'; if (main < 100 || Math.hypot(s, t - 460) < 330) return r < .7 ? 'office' : 'arcade'; if (fanD(l.c[0], l.c[1]) < 90) return 'arcade';
  if (s < -1900 || t < -1900) return r < .75 ? 'garden' : 'row'; if (t < -646) return r < .66 ? 'slab' : r < .9 ? 'row' : 'arcade'; return r < .5 ? 'slab' : r < .74 ? 'arcade' : 'row';
}
void clamp; void mix; void noise2; void smooth; void distLine; void isleH; void shore;
