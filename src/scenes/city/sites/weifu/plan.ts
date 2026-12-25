// 卫府的总体布局：卫河北岸的平地、军事基地、昆镇、后来的卫府城、河边的田、西边的旧城废墟。坐标 ll:107.978,24.047，米，x 向东、z 向南，原点在昆镇西边一百多米。
// 书里写到的（括号里是章号）：府庄建在卫河边，灰雾过后人和庄稼都没了（728、746）；四千人的建设兵团用半年修通铁路，在河北岸建成住得下十万人的基地，前面挖了战壕、机枪碉堡（728）；机场跑道、停机坪、食堂、指挥中心、角落里的三层混凝土楼（731、735、740）；
// 基地往北两公里是府庄底下的空村子，后来开了酒馆旅店，叫昆镇（736）；沿河修路、靠基地的是菜田（741）；定名卫府城（752），五万人（764），十七万人，笔直的街、干净整齐的楼，每条街样子都不一样，昆镇是最热闹的街区（910）；市中心有地标楼，外墙刻着一句话（916）；有电视台（911）；从旧城废墟里挖材料，铁路运走（910）。
// 推测的：每条街的走向、各栋楼的位置和层数、860 章城有多大、施工从哪一章开始。
import { mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { Path, areaOf, centroid, curve, inset, obb, sdPoly, split, subdivide, type Cut, type P, type Poly } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';

export const SITE = 'll:107.978,24.047', BOX: [number, number, number, number] = [-4600, -2800, 3600, 4700];
/** 章号：府庄的人没了、开工（推测）、基地建成、那一炮、各路人马到齐、昆镇、钢铁之心号、修路开荒、灰雾、打完、定名、五万人、（推测的两次扩城）、十七万人、刻字 */
export const T = { gone: 604, start: 702, base: 728, shell: 729, join: 731, kun: 736, steel: 740, plow: 741, fog: 746, won: 751, found: 752, left: 755, grow: 764, late: 800, big: 860, city: 907, slogan: 916 } as const;

// ───────── 卫河 ─────────
/** 河的中线，照着 haiya_rivers.bin 里那一条。场地不动河和河岸，只拿它量距离 */
export const RIVER: P[] = curve([[-5480, 4812], [-4742, 4558], [-4239, 4429], [-3942, 4377], [-3587, 4421], [-3160, 4389], [-2769, 4429], [-2422, 4426], [-2050, 4324], [-1451, 4270], [-1137, 4303], [-778, 4304], [-370, 4335], [29, 4447], [527, 4407], [823, 4473], [1112, 4664], [1412, 4897], [1679, 5211], [1790, 5496], [1998, 5799], [2253, 6077]], 60);
const pr = new Path([RIVER], 2400);
/** 离河岸多少米（河里是负数），太远就按南北距离估 */
export const riverD = (x: number, z: number): number => { const q = pr.near(x, z); return q ? q.d - 40 : 4400 - z; };
/** 河面的海拔：从西往东缓缓降 */ export const level = (x: number): number => mix(177.9, 172.4, smooth(-5200, 2200, x));

// ───────── 铁路和公路 ─────────
/** 铁路从马夫镇来，在城东、基地东边各停一站，往南过卫河。选线脚本 world/routes.ts 照着它走 */
export const RAIL: P[] = curve([[2180, -2790], [2290, -1900], [2380, -1000], [2400, -300], [2400, 1400], [2400, 3000], [2372, 3700], [2255, 4300], [2180, 4690]], 36);
const pl = new Path([RAIL], 300); export const railD = (x: number, z: number): number => pl.near(x, z)?.d ?? 1e4;
/** 站场：基地站（728）、卫府城站（752 定名增设） */
export const STB = { z0: 2330, z1: 2890 } as const, STC = { z0: 430, z1: 1010 } as const;
/** 站前大道、中央大道、昆镇街 */
export const ZHAN: P[] = [[-1720, 700], [2130, 700]], ZHONG: P[] = [[900, 2140], [900, -1560]], KUNST: P[] = [[430, 100], [2130, 100]];
/** 沿铁路的公路：北边去马夫镇，南边到河边、过桥上十峰山 */
export const BEI: P[] = curve([[2210, 700], [2200, 0], [2190, -700], [2110, -1500], [2010, -2300], [1960, -2790]], 60), NAN: P[] = curve([[2210, 700], [2214, 1400], [2296, 2060], [2300, 2700], [2296, 3500], [2190, 4060], [2060, 4400], [2010, 4690]], 60);
/** 741 起沿河修的路：河堤路，和从基地西门、南门接下来的三条 */
export const DI: P[] = curve([[-4290, 4120], [-3560, 4190], [-2780, 4210], [-2100, 4110], [-1450, 4060], [-800, 4090], [-380, 4110], [60, 4210], [540, 4180], [860, 4240], [1180, 4430], [1420, 4640]], 60);
export const FARMW: P[][] = [[[-330, 2990], [-1200, 2960], [-2200, 3010], [-3200, 2960], [-4200, 3040]], [[-1700, 700], [-1720, 1700], [-1690, 2960], [-1650, 4080]], [[-3000, 1500], [-3020, 2970], [-2980, 4210]]];
export const LINES: Line[] = [
  road('bei0', BEI, 3, RoadCls.Dirt, { from: T.start, to: T.plow, ruin: .1, lamps: false }), road('bei', BEI, 5.4, RoadCls.New, { from: T.plow, ruin: 0, through: true, lamps: false }),
  road('nan0', NAN, 3, RoadCls.Dirt, { from: T.start, to: T.plow, ruin: .1, lamps: false }), road('nan', NAN, 5.4, RoadCls.New, { from: T.plow, ruin: 0, through: true, lamps: false }),
  road('di', DI, 3.6, RoadCls.New, { from: T.plow, ruin: .05, lamps: false }), ...FARMW.map((p, i) => road('geng' + i, p, i ? 2.6 : 3.4, i ? RoadCls.Dirt : RoadCls.New, { from: T.plow, ruin: .05, lamps: false })),
];
const pa = new Path([ZHAN, ZHONG, KUNST], 260), pd = new Path([DI, ...FARMW], 200), pb = new Path([BEI, NAN], 200);
export const mainD = (x: number, z: number): number => pa.near(x, z)?.d ?? 1e4, farmD = (x: number, z: number): number => pd.near(x, z)?.d ?? 1e4, hwyD = (x: number, z: number): number => pb.near(x, z)?.d ?? 1e4;

// ───────── 几处手工场地 ─────────
export const rect = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** 离矩形边多远，里面是负数 */ export const boxD = (r: readonly P[], x: number, z: number): number => { const a = Math.max(r[0][0] - x, x - r[2][0]), b = Math.max(r[0][1] - z, z - r[2][1]); return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b); };
/** 昆镇、基地、府庄的宅院、旧城废墟里的挖掘场 */
export const KUN = rect(-150, -120, 430, 300), BASE = rect(-240, 2150, 2250, 3850), MANOR = rect(-1010, 3700, -830, 3860), PIT = rect(-2900, -1500, -1980, -560);
/** 市中心的地标楼、电视台、站前广场、集市 */
export const LOT = { mark: rect(900, 470, 1150, 700), tv: rect(650, 700, 900, 890), sta: rect(2120, 470, 2330, 930), fair: rect(900, 700, 1150, 890) } as const;

// ───────── 城 ─────────
export const CITY: P[] = [[-1720, -1250], [-900, -1560], [1300, -1560], [2060, -1330], [2130, -700], [2130, 2060], [1700, 2100], [-1000, 2100], [-1500, 1900], [-1720, 1500]];
/** 城长到多大（按 ordAt 的尺度） */
export const STAGES = [T.found, T.grow, T.late, T.big, T.city], SIZE = [210, 520, 860, 1240, 2300];
export const grown = (ch: number): number => { let r = 0; STAGES.forEach((c, i) => { if (ch >= c) r = SIZE[i]; }); return r; };
/** 先在昆镇和车站之间沿路盖起来，再往四周铺 */
export const ordAt = (x: number, z: number): number => { const ax = 300, az = 190, bx = 2100, bz = 700, u = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))), d = Math.hypot(x - ax - (bx - ax) * u, z - az - (bz - az) * u); return Math.max(20, d + 120 * wn(x, z, 520, 71) + 40 * wn(x, z, 160, 72)); };
/** s、t 是给落叶城那几个地块画法用的，这里就是中心坐标 */
export interface Lot { p: P[]; c: P; A: number; ord: number; seed: number; ux: number; uz: number; s: number; t: number }
/** 笔直的街，先后就是切分的先后 */
const GRID: [P[], number][] = [
  [[[-1900, 700], [2300, 700]], 10], [[[900, 2300], [900, -1700]], 10], [[[-150, -1700], [-150, 2300]], 6], [[[430, -1700], [430, 2300]], 6], [[[-1900, 100], [-150, 100]], 5.4], [[[430, 100], [2300, 100]], 7], [[[1500, -1700], [1500, 2300]], 6], [[[-880, -1700], [-880, 2300]], 6],
  [[[-1900, -120], [2300, -120]], 5.4], [[[-1900, 300], [2300, 300]], 5.4], [[[-1900, 1300], [2300, 1300]], 6], [[[-1900, -760], [2300, -760]], 6], [[[650, 299], [650, 1301]], 5], [[[1150, 299], [1150, 1301]], 5], [[[649, 470], [1151, 470]], 5], [[[649, 890], [1151, 890]], 5],
];
let NET: WeakRef<{ lots: Lot[]; cuts: Cut[] }> | undefined;
/** 街坊各章共用一套：同一块地能看着它从工地长成楼 */
export function net() {
  const had = NET?.deref(); if (had) return had; const cuts: Cut[] = []; let q: Poly[] = [{ p: CITY, e: CITY.map(() => 0) }]; for (const [l, h] of GRID) q = q.flatMap(a => split(a, l, h, cuts)); const shut = [KUN, LOT.mark, LOT.tv, LOT.fair], own = (p: P[]) => { const c = centroid(p); return shut.some(s => boxD(s, c[0], c[1]) < 0); };
  const r = rng(9070); q = q.filter(a => !own(a.p)).flatMap(a => subdivide(a, c => (c[0] > 1500 && c[1] < -100 ? 21000 : Math.hypot(c[0] - 900, c[1] - 700) < 640 ? 13500 : 9800) * (1 + .4 * wn(c[0], c[1], 320, 73)), A => A > 6e4 ? 5 : A > 2.4e4 ? 4.4 : 3.6, r, cuts));
  const lots = q.map((a, i): Lot | undefined => { const p = inset(a, 2.8)?.p; if (!p || areaOf(p) < 420) return; const c = centroid(p); if (boxD(LOT.sta, c[0], c[1]) < 6 || p.some(v => boxD(LOT.sta, v[0], v[1]) < 4)) return; const o = obb(p), h = Math.abs(o.ux) >= .7071 ? [o.ux, o.uz] : [-o.uz, o.ux], f = h[0] < 0 ? -1 : 1; return { p, c, s: c[0], t: c[1], A: areaOf(p), seed: 1000 + i * 17, ux: h[0] * f, uz: h[1] * f, ord: ordAt(c[0], c[1]) }; }).filter((a): a is Lot => !!a).sort((a, b) => a.ord - b.ord);
  const o = { lots, cuts }; NET = new WeakRef(o); return o;
}
/** 离市中心、昆镇多远 */ export const midD = (x: number, z: number): number => Math.hypot(x - 900, z - 700), kunD = (x: number, z: number): number => boxD(KUN, x, z);
/** 一片一个样子：昆镇周围是砖瓦排屋；市中心是高一些的楼；东北靠铁路是仓库、货场和厂；西北是预制板公寓；西南是移民自己盖的彩色小楼；东南是成排的联排房 */
export type Kind = 'inn' | 'core' | 'ware' | 'yard' | 'works' | 'panel' | 'home' | 'row' | 'civic' | 'park';
export function kindOf(l: Lot): Kind {
  const [x, z] = l.c, k = (l.seed * 7919 % 1009) / 1009; if (x > 1500 && z < -130) return k < .46 ? 'ware' : k < .7 ? 'yard' : 'works'; if (x > 1700 && z > 1300) return k < .7 ? 'ware' : 'yard'; if (k > .966) return 'civic'; if (k > .92 && l.A > 2600) return 'park';
  if (kunD(x, z) < 190) return 'inn'; if (midD(x, z) < 430 || mainD(x, z) < 80) return 'core'; if (x < 430 && z < -120) return 'panel'; if (x < 650 && z > 300) return 'home'; return z < 300 ? 'panel' : 'row';
}

// ───────── 田 ─────────
/** 田能开到哪儿：河堤路以北一直到城西南；741 只有基地旁边那几块，907 沿河铺到头 */
export const tilled = (x: number, z: number, ch: number): boolean => {
  if (ch < T.gone) return Math.hypot((x + 980) / 1.5, z - 3520) < 520 + 120 * wn(x, z, 300, 91) || Math.hypot(x - 80, z + 420) < 330 + 90 * wn(x, z, 260, 92); /* 府庄的田 */
  if (ch < T.plow || ch >= T.fog && ch < T.found) return false; const n = 220 * wn(x, z, 700, 93), w = ch < T.grow ? -1650 : ch < T.big ? -3050 : -4500, north = ch < T.grow ? 3000 : ch < T.big ? 2300 : 1500; return x > w + n * .6 && z > north + n && !(x > -300 && z < 3900);
};

// ───────── 完全归规划管的范围 ─────────
export const edge = (x: number, z: number): number => Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z);
/** 河岸五十米以内不动；北、东、西三面留八百米过渡，南边接河岸 */
export const weightAt = (x: number, z: number): number => { const s = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1]), n = 90 * wn(x, z, 420, 15); return smooth(30, 820, s + n * smooth(30, 400, s)) * smooth(20, 260, BOX[3] - z) * smooth(46, 130, riverD(x, z) + 14 * wn(x, z, 90, 16)); };
/** 没有河的地面：岸边比水面高四五米，往北每公里抬两米 */
export const plain = (x: number, z: number): number => { const d = Math.max(0, riverD(x, z)), h = level(x) + 4.6 + .0021 * Math.min(d, 7000) + 1.1 * wn(x, z, 900, 21) * smooth(150, 900, d), city = 1 - smooth(-60, 260, Math.min(sdPoly(CITY, x, z), boxD(BASE, x, z), railD(x, z) - 30)); return h + (.7 * wn(x, z, 210, 22) + .25 * wn(x, z, 60, 23)) * (1 - .92 * city); };
export { noise2, sdPoly };
