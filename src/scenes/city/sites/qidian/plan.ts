// 松果木农庄（558–613）和奇点城（614 起）的平面。坐标 ll:107.85,26.35，米，原点在赵府主楼正中。这里全部用城自己的坐标 (s, t)：s 大致向东、t 大致向南，整座城比正北偏了八度，用 at() 换成场地坐标。
// 写到的（括号里是章号）：高墙、几座城门、北门有守卫长，正中是赵府，一角是带天井的五层别馆，中心街上有商店、饭店、宾馆，兴隆饭店离庄园最近（558–583）；大门边一家旅馆、有地下室的教堂（583）；墙外是果园、卡姆树林和农田，五万多人里三四万住在墙外；
// 改名奇点城以后由仿生人代管：铲掉墙外的树林，烧地，到处是工地；十人一组、十组一队、十队一区，住成一个个“方块”（614–617）；铁路从清泉市修来（616）；902 年二十万人，一条宽敞的公路从入口直通最深处的庄园，两边是一样的路灯、绿化带和预制板楼，西边是一望无际的稻田，城外车站铺瓷砖的月台。
// 推测的：墙和街的走向、方块的尺寸和数目、每一阶段城有多大、厂和学校在哪儿、稻田和果园怎么分。一个方块五栋板楼、每栋两个单元、一个单元住一队一百人，正好一区一千人。
import { noise2, rng, smooth } from '../../../../shared/noise.ts';
import { Path, areaOf, centroid, curve, inset, obb, sdPoly, split, subdivide, type Cut, type P, type Poly } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';

export const SITE = 'll:107.85,26.35', BOX: [number, number, number, number] = [-5400, -4100, 4200, 4300];
/** 章号：农庄（书里第 558 章才写到，但赵家早就在这里，所以从头就有）、纳果传进来、夜里那一仗、屋顶停运输机、改名、开工、通车、住成方块、（推测的三次扩城）、二十万人、稻子黄了、收完 */
export const T = { farm: 1, fruit: 525, war: 577, jet: 580, mend: 584, name: 614, build: 615, rail: 616, square: 617, second: 660, line: 728, big: 800, city: 880, gold: 902, reap: 906 } as const;

// ───────── 坐标 ─────────
export const ANG = .14; const cs = Math.cos(ANG), sn = Math.sin(ANG);
export const at = (s: number, t: number): P => [cs * s - sn * t, sn * s + cs * t], un = (x: number, z: number): P => [cs * x + sn * z, cs * z - sn * x], line = (p: P[]): P[] => p.map(q => at(q[0], q[1]));
export const rect = (s0: number, t0: number, s1: number, t1: number): P[] => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
/** 离矩形边多远，里面是负数 */ export const boxD = (r: readonly P[], x: number, z: number): number => { const a = Math.max(r[0][0] - x, x - r[2][0]), b = Math.max(r[0][1] - z, z - r[2][1]); return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b); };

// ───────── 旧农庄 ─────────
/** 石墙。南门是正门，北门、西门、东门各一座；墙不是圆的，也不方：北边让开一处土坡，东南凸出去一块 */
export const WALL: P[] = [[-545, -330], [-300, -432], [40, -398], [128, -488], [250, -492], [330, -430], [560, -404], [668, -170], [612, 70], [704, 262], [560, 452], [250, 408], [84, 540], [-84, 540], [-250, 440], [-520, 402], [-640, 180], [-560, -40]];
export const GATE = { south: [0, 540], north: [189, -490], west: [-600, 70], east: [640, -50] } as const;
/** 赵府的院墙、院里的别馆，教堂，兴隆饭店 */
export const MANOR = rect(-168, -150, 168, 140), ANNEX: P = [104, 78], CHURCH: P = [402, -236], XING: P = [-45, 188], INN: P = [-62, 604];
// ───────── 902 的城 ─────────
/** 一个方块连路 184×156 米。大道占六十米宽 */
export const PS = 184, PT = 156, AVE = { hw: 9.4, w: 30, t0: 158, t1: 1716 } as const, T0 = 594;
/** 每一排方块从第几列到第几列（列号 0 在大道东边第一格，−1 在西边第一格）。外轮廓跟着方块走，一阶一阶的，但不对称：往东南长，因为车站在那边；公路南边另有一片，西边稻田中间有一小片给种稻的人住 */
const ROWS: Record<number, [number, number][]> = { [-10]: [[-4, -2]], [-9]: [[-5, 3]], [-8]: [[-6, -1], [1, 4]], [-7]: [[-6, 6]], [-6]: [[-7, 7]], [-5]: [[-6, 7]], [-4]: [[-5, 7]], [-3]: [[-5, 6]], [-2]: [[-7, 6]], [-1]: [[-8, 7], [-15, -14]], 0: [[-7, 7], [-15, -13]], 1: [[-5, 8]], 2: [[-5, 9]], 3: [[-4, 9]], 4: [[-6, 9]], 5: [[-6, 8]], 6: [[-3, 8]], 8: [[1, 6]], 9: [[2, 7]], 10: [[3, 5]] };
/** 厂区：城和铁路中间 */ export const PLANTS: P[] = rect(1560, -1040, 1985, 560);
/** 环路里面不排方块：旧城墙往外让四十米 */
export const RING: P[] = WALL.map((q, i) => { const a = WALL[(i + WALL.length - 1) % WALL.length], b = WALL[(i + 1) % WALL.length], n = (u: P, v: P): P => { const L = Math.hypot(v[0] - u[0], v[1] - u[1]); return [(v[1] - u[1]) / L, -(v[0] - u[0]) / L]; }, p = n(a, q), r = n(q, b), k = 40 / Math.max(.6, 1 + p[0] * r[0] + p[1] * r[1]); return [q[0] + (p[0] + r[0]) * k, q[1] + (p[1] + r[1]) * k]; });
export type Kind = 'dorm' | 'park' | 'school' | 'library' | 'clinic' | 'mart' | 'hall' | 'field';
export interface Cell { i: number; j: number; s: number; t: number; /** 有没有一部分压在环路里 */ cut: boolean; kind: Kind; no: number; ord: number; seed: number }
/** 先沿着大道盖，再往两边铺，最后填北边 */
export const ordAt = (s: number, t: number): number => { const u = Math.max(700, Math.min(1500, t)), d = Math.hypot(s * .8, (t - u) * (t < 700 ? .62 : 1)); return d + 60 * noise2(s / 260, t / 260, 61); };
export const STAGES = [T.square, T.second, T.line, T.big, T.city] as const, SIZE = [215, 440, 640, 860, 9e9];
export const grown = (ch: number): number => { let r = 0; STAGES.forEach((c, i) => { if (ch >= c) r = SIZE[i]; }); return r; };
let CELLS: Cell[] | undefined, GRID: Map<number, Cell> | undefined; const key = (i: number, j: number): number => (i + 40) * 100 + j + 40;
export const cellS = (i: number): number => (i < 0 ? -AVE.w : AVE.w) + (i + .5) * PS, cellT = (j: number): number => T0 + (j + .5) * PT;
export function cells(): Cell[] {
  if (CELLS) return CELLS; const o: Cell[] = []; for (const [jj, spans] of Object.entries(ROWS)) for (const [i0, i1] of spans) for (let i = i0; i <= i1; i++) {
    const j = +jj, s = cellS(i), t = cellT(j), c = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]].map(([a, b]) => sdPoly(RING, s + a * PS * .46, t + b * PT * .46)), n = c.filter(d => d < 0).length; if (n > 6) continue;
    /* 学校、门诊、商场、公园按固定的间隔出现：管城的是仿生人 */ const a = ((i % 5) + 5) % 5, b = ((j % 5) + 5) % 5, kind: Kind = n ? 'dorm' : a === 2 && b === 1 ? (Math.floor(i / 5) + Math.floor(j / 5)) & 1 ? 'library' : 'school' : a === 4 && b === 3 ? 'park' : a === 0 && b === 4 ? i === 0 && j === 4 ? 'hall' /* 大道东边、离入口三分之一的地方 */ : (i + j) % 2 ? 'mart' : 'clinic' : 'dorm'; o.push({ i, j, s, t, cut: n > 0, kind, no: 0, ord: ordAt(s, t), seed: ((i + 20) * 211 + (j + 20) * 37) & 65535 });
  } o.sort((a, b) => a.ord - b.ord); let k = 0; for (const c of o) if (c.kind === 'dorm') c.no = ++k; GRID = new Map(o.map(c => [key(c.i, c.j), c])); return CELLS = o;
}
export const cellOf = (i: number, j: number): Cell | undefined => { if (!GRID) cells(); return GRID!.get(key(i, j)); };
/** 离方块、大道、旧城多远，里面是负数；大过两百米只给个大概 */
export function cityD(s: number, t: number, R = 9e9): number {
  let d = Math.min(sdPoly(RING, s, t), t > 500 ? Math.max(Math.abs(s) - AVE.w - 6, t - AVE.t1) : 1e3); const i0 = Math.floor((s < 0 ? s + AVE.w : s - AVE.w) / PS), j0 = Math.floor((t - T0) / PT);
  for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const c = cellOf(i, j); if (!c || c.ord >= R) continue; const a = Math.abs(s - c.s) - PS / 2, b = Math.abs(t - c.t) - PT / 2; d = Math.min(d, a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b)); } return d;
}

// ───────── 铁路和公路 ─────────
/** 铁路从北边来（616），从城东过，往南去马夫镇（727、728） */
export const RAIL: P[] = curve(line([[2360, -5200], [2250, -3400], [2150, -1700], [2110, -300], [2110, 1000], [2110, 2300], [2170, 3400], [2330, 5200]]), 40);
const pl = new Path([RAIL], 260); export const railD = (x: number, z: number): number => pl.near(x, z)?.d ?? 1e4;
/** 站场：线路在 s=2110 */ export const STA = { s: 2110, t0: 1320, t1: 1880 } as const, STATION = rect(1960, 1290, 2190, 1910);
/** 西边去锦河市，经城的入口到车站，再往南去马夫镇；北边去希望镇和尘埃镇 */
export const HWY: P[] = curve(line([[-6400, 1290], [-4600, 1540], [-2900, 1690], [-1500, 1790], [-500, 1800], [0, 1800], [700, 1800], [1400, 1782], [1700, 1764], [1935, 1744]]), 50), HWY2: P[] = curve(line([[1935, 1744], [1950, 1900], [1990, 2150], [2020, 2700], [2060, 3500], [2210, 5200]]), 50);
export const NORTH: P[] = curve(line([[189, -490], [168, -560], [50, -640], [2, -760], [0, -1000], [-20, -1500], [-10, -2100], [-40, -3000], [-330, -4200], [-560, -5200]]), 50);
/** 农庄时候的土路：走法一样，窄一些，从正门出来就往西 */
export const DUST0: P[][] = [curve(line([[0, 540], [-10, 760], [-160, 1080], [-520, 1360], [-1180, 1560], [-2100, 1650], [-2900, 1690]]), 50), curve(line([[-600, 70], [-900, 110], [-1400, 40], [-2100, 120], [-2900, 60]]), 50), curve(line([[640, -50], [900, -80], [1300, 10], [1750, -40]]), 50)];
export const LINES: Line[] = [
  road('hwy0', HWY, 3.4, RoadCls.Dirt, { from: T.farm, to: T.build, ruin: .1, lamps: false }), road('hwy', HWY, 7.6, RoadCls.New, { from: T.build, ruin: 0, through: true, lamps: true }), road('hwys', HWY2, 6, RoadCls.New, { from: T.rail, ruin: 0, through: true, lamps: false }),
  road('north0', NORTH, 3.2, RoadCls.Dirt, { from: T.farm, to: T.build, ruin: .1, lamps: false }), road('north', NORTH, 5.4, RoadCls.New, { from: T.build, ruin: 0, through: true, lamps: false }),
];
/** 三台跨在田上的联合收割机（reaper.ts）：s 是现在割到哪儿，j 是从第几行田跨起，一台跨四行；out 是往哪一头卸粮，那一头有机耕路。往西割，东边已经割完 */
export const REAPERS = [{ s: -1708, j: 20, out: 1 }, { s: -2196, j: 16, out: -1 }, { s: -2684, j: 12, out: 1 }] as const, SPAN = 280;
/** 这块田归不归收割机：0 不归，1 还没割，2 割完了 */
export const mown = (s: number, t: number): 0 | 1 | 2 => { if (s > -900 || s < -4200) return 0; const r = REAPERS.find(q => t > q.j * 70 && t < q.j * 70 + SPAN); return !r ? 0 : s > r.s ? 2 : 1; };
const ph = new Path([HWY, HWY2, NORTH], 260), pd = new Path(DUST0, 200);
export const hwyD = (x: number, z: number): number => ph.near(x, z)?.d ?? 1e4, dustD = (x: number, z: number): number => pd.near(x, z)?.d ?? 1e4;

// ───────── 旧城里的街坊，各章共用 ─────────
/** s、t 是给落叶城那几个地块画法用的，这里就是中心坐标 */
export interface Lot { p: P[]; c: P; A: number; ord: number; seed: number; ux: number; uz: number; s: number; t: number }
let NET: WeakRef<{ lots: Lot[]; cuts: Cut[] }> | undefined;
/** 用场地坐标。庄园、教堂的院子空出来，中心街两边留给铺面 */
export function oldNet(): { lots: Lot[]; cuts: Cut[] } {
  const had = NET?.deref(); if (had) return had; const cuts: Cut[] = [], far = (p: P[]): P[] => { const a = p[0], b = p[1], y = p[p.length - 1], x = p[p.length - 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]), M = Math.hypot(y[0] - x[0], y[1] - x[1]); return [[a[0] - (b[0] - a[0]) / L * 60, a[1] - (b[1] - a[1]) / L * 60], ...p.slice(1, -1), [y[0] + (y[0] - x[0]) / M * 60, y[1] + (y[1] - x[1]) / M * 60]]; };
  /* 先用穿城的大街切开，再把每片切细。庄园的四边先切，里面不再有街 */ const IN = inset({ p: WALL, e: WALL.map(() => 0) }, 15)!.p; let q: Poly[] = [{ p: IN, e: IN.map(() => 0) }]; for (const [l, h] of [[[[-800, 158], [800, 158]], 3.6], [[[-800, -168], [800, -168]], 3.6], [[[186, -700], [186, 700]], 3.8], [[[-186, -700], [-186, 700]], 3.6]] as [P[], number][]) q = q.flatMap(a => split(a, l, h, cuts)); q = q.filter(a => boxD(MANOR, ...centroid(a.p)) > 0);
  for (const [l, h] of [[[[0, 100], [0, 700]], 5.2], [far(curve([[-640, 74], [-470, 46], [-330, 84], [-186, 60], [-150, 60]], 30)), 3.8], [far(curve([[150, -22], [188, -22], [350, -52], [500, -20], [680, -54]], 30)), 3.8], [far(curve([[-560, 262], [-330, 300], [-150, 352], [0, 330], [170, 306], [330, 330], [600, 250]], 30)), 3.4], [far(curve([[-560, -260], [-420, -300], [-250, -270], [-100, -300], [60, -280], [186, -296], [330, -270], [460, -320], [640, -290]], 30)), 3.2]] as [P[], number][]) q = q.flatMap(a => split(a, l, h, cuts));
  const r = rng(5580), out = (p: P[]) => { const c = centroid(p); return boxD(MANOR, c[0], c[1]) < 4 || Math.abs(c[0] - CHURCH[0]) < 40 && Math.abs(c[1] - CHURCH[1]) < 34; }; q = q.flatMap(a => subdivide(a, c => 3000 * (1 + .5 * wn(c[0], c[1], 180, 63)), A => A > 1.6e4 ? 3 : 2.3, r, cuts));
  const lots = q.map((a, i): Lot | undefined => { const p0 = inset(a, 1.6)?.p; if (!p0 || areaOf(p0) < 260 || out(p0)) return; const p = line(p0), c = centroid(p), k = centroid(p0), o = obb(p), h = Math.abs(o.ux) >= .7071 ? [o.ux, o.uz] : [-o.uz, o.ux], f = h[0] < 0 ? -1 : 1; return { p, c, s: k[0], t: k[1], A: areaOf(p), seed: 1000 + i * 17, ux: h[0] * f, uz: h[1] * f, ord: i }; }).filter((a): a is Lot => !!a);
  const o = { lots, cuts: cuts.filter(c => c.p.some(v => boxD(MANOR, v[0], v[1]) > -2)).map(c => ({ ...c, p: line(c.p) })) }; NET = new WeakRef(o); return o;
}

// ───────── 地 ─────────
export const edge = (x: number, z: number): number => Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z);
/** 城外的田铺到多远（米，形状不规则），最多到四千三 */ export const far = (s: number, t: number): number => Math.hypot((s + 500) / (s < -500 ? 1.24 : .86), (t - 250) / .97) + 420 * wn(s, t, 1500, 71) + 170 * wn(s, t, 460, 72);
/** 场地只管到田边，再往外就是盆地自己的田和草地。四面留六百米过渡，边是弯的。四周本来就是差不多高的平原 */
export const weightAt = (x: number, z: number): number => { const s = edge(x, z), n = 260 * wn(x, z, 900, 15) + 90 * wn(x, z, 260, 16); return smooth(40, 620, s + n * smooth(40, 500, s) * .6) * (1 - smooth(4330, 4700, far(...un(x, z)))); };
/** 盆地里的平原：往南每公里降一米半，田里几乎是平的 */
export const plain = (x: number, z: number): number => { const [s, t] = un(x, z), k = smooth(-60, 260, Math.min(cityD(s, t), boxD(PLANTS, s, t), railD(x, z) - 30)); return 464 - .0015 * z - .0002 * x - 4.8e-8 * z * z + (.9 * wn(x, z, 1100, 21) + .3 * wn(x, z, 230, 22) + .1 * wn(x, z, 60, 23)) * k + .5 * wn(x, z, 1500, 24); };
/** 天然的河和小溪（来自底图）。城里那一段填平了，城外的留着，田和路绕开 */ const RIV = new Path([[[-4011,-4293],[-4227,-4023],[-4366,-3864],[-4543,-3681],[-4643,-3537],[-4776,-3392],[-4916,-3273],[-5073,-3139],[-5408,-2887],[-5580,-2769]],[[-1476,-1194],[-1336,-820],[-1179,-532],[-1059,-360],[-778,-273],[-513,-159],[-344,132],[-253,522],[-233,702],[-133,885],[-33,1145],[126,1382],[228,1571],[295,1752],[370,2001],[462,2214],[575,2429],[609,2753],[754,3019],[811,3201],[891,3409],[1063,3536],[1286,3683],[1465,3858],[1680,4113],[1810,4248],[1959,4357],[2146,4466]],[[2605,1475],[2796,1746],[2897,1956],[2982,2130],[3134,2339],[3258,2499],[3336,2671],[3412,2931],[3508,3106],[3641,3241],[3820,3357],[4038,3474],[4205,3651],[4371,3781]]] as P[][], 300); export const rivD = (x: number, z: number): number => RIV.near(x, z)?.d ?? 1e4;
export const wetland = (x: number, z: number): boolean => { const [s, t] = un(x, z); return cityD(s, t) > 60 && boxD(PLANTS, s, t) > 60 && boxD(STATION, s, t) > 60; };
/** 溪边多少米以内不种东西 */ export const bank = (x: number, z: number): boolean => rivD(x, z) < 20 && wetland(x, z);
/** 离赵府主楼多远 */ export const midD = (s: number, t: number): number => Math.hypot(s, t);
export { noise2, sdPoly };
