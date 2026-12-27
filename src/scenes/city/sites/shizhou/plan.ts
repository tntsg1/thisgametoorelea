// 雄狮城：狮州的首府，整个狮州最大的聚居地，一百万人。坐标 ll:74.17,19.92，米，x 向东、z 向南。规划和分期。和落霞行省的雄狮城同名，不是一个地方。
// 写到的：城墙高大（862）；富庶的街道修着很宽很大的宅子，一部分市民把墙换成了石头和水泥，多数房子还是木头做的（862）；城主府很显眼，里德布尔县丢了以后挨了空袭（862）；
//   天王军从这里打到天都，一路是平地（827），留下的人守着这座城（828、859）；二十万人驻防（857），一半填到西南边的里德布尔县（859），六支万人队在城外（861）；城门被踹开（861）；
//   城墙缺了一道大口，南城紧挨着缺口的地方只剩断墙（862）；号角号停在南城上空，南城烧成一片，再往别的城区蔓延（862），几乎烧掉半座城，接着是一场大雨（863）；军团在这里训练仆从军（867）；西帆港来的铁路修好，接到了永流河边（877）；铁轨后来被村民拆走（957）。
// 推测：城墙怎么走、哪几座城门、街道、支沟里的水塘、每一样东西的方位，铁路和车站哪一年有的，烧过的地方哪一年重新盖起来。
// 地形是真实的：西边和北边是六七十米深的河谷，城压在崖沿上；一条支沟从南往北穿过城，到城外汇进河里。
import { clamp, smooth } from '../../../../shared/noise.ts';
import { Field, Path, curve, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { Course, levee } from '../../course.ts';
import { RIVERS, dem } from './dem.ts';

export const SITE = 'll:74.17,19.92';
/** 铁路通车、天王军占城、二十万人驻防、城门被踹开、烧城、雨后、训练仆从军、铁路修好、军团撤走、铁轨拆掉、缺口补上、大半盖回来 */
export const T = { rail: 776, tian: 827, mass: 857, raid: 861, fire: 862, ash: 863, hold: 867, mend: 877, home: 955, torn: 957, wall: 968, back: 1000 } as const;
export const BOX: [number, number, number, number] = [-2700, -4900, 8700, 7700];
/** 狮子广场，城主府门前 */ export const HUB: P = [1330, -230];

// ───────── 城墙 ─────────
/** 顺时针，从西北角起。北边和西边压着崖沿，南边和东边是平地，两次跨过支沟 */
export const WALL: P[] = [[520, -480], [830, -850], [1240, -900], [1690, -790], [2150, -1030], [2620, -1340], [3110, -1640], [3600, -1690], [4040, -1450], [4330, -1060], [4470, -640], [4640, -330], [4900, -40], [5170, 330], [5470, 900], [5900, 1490], [6330, 2180], [6560, 2960], [6510, 4230], [5900, 4780], [4720, 4880], [4600, 5230], [3500, 5280], [2700, 5310], [2100, 5180], [1860, 4830], [1600, 4800], [1120, 4960], [560, 4850], [190, 4470], [-160, 4180], [-430, 3680], [-500, 3100], [-430, 2600], [-250, 2140], [-140, 1600], [80, 900], [290, 300], [430, -110]];
/** 四座门：编号、位置、门洞朝外的方向（弧度，0 朝东，顺时针往南） */
const onWall = (i: number, k: number): P => { const a = WALL[i], b = WALL[(i + 1) % WALL.length]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }, out = (i: number): number => { const a = WALL[i], b = WALL[(i + 1) % WALL.length]; return Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2; };
export const GATES = [{ id: 's', p: onWall(27, .45), g: out(27), big: true }, { id: 'e', p: onWall(17, .33), g: out(17), big: true }, { id: 'w', p: onWall(33, .45), g: out(33), big: false }, { id: 'r', p: onWall(21, .93), g: out(21), big: false }] as const;
export type GateId = (typeof GATES)[number]['id']; export const gateOf = (id: GateId): (typeof GATES)[number] => GATES.find(q => q.id === id)!;
/** 862 章打开的大口，和旁边两处小的 */ export const BREACH: [number, number, number][] = [[2400, 5245, 62], [1985, 5012, 17], [2960, 5300, 14]];
let wall: Field | undefined;
/** 到城墙的距离，城里为负 */ export const wallAt = (x: number, z: number): number => (wall ??= new Field(BOX[0] - 300, BOX[1] - 300, BOX[2] + 300, BOX[3] + 300, 40, (a, b) => sdPoly(WALL, a, b))).at(x, z);
export const hubD = (x: number, z: number): number => Math.hypot(x - HUB[0], z - HUB[1]);

// ───────── 水 ─────────
/** 支沟：x, z, 水位, 半宽。三口水塘是拦出来的，坝下面水位一下子低几米 */
type Q = [number, number, number, number]; /** 一口水塘：从上游端到坝前，两头收窄，中间鼓出来，左右不对称 */
const pool = (a: P, m: P, b: P, lv: number, w: number, w1: number): Q[] => Array.from({ length: 11 }, (_, i): Q => { const t = i / 10, u = 1 - t; return [a[0] * u * u + 2 * m[0] * u * t + b[0] * t * t, a[1] * u * u + 2 * m[1] * u * t + b[1] * t * t, lv, 5 + (w - 5) * Math.sin(Math.min(1, t / .62) * Math.PI / 2) ** 1.3 * (t > .62 ? 1 - (1 - w1 / w) * ((t - .62) / .38) ** 1.6 : 1) * (1 + .1 * Math.sin(i * 2.3 + a[0]))]; });
const COURSE: Q[] = [[180, 7300, 561.5, 1.6], [200, 6833, 559, 1.8], [538, 6182, 556, 2], [1084, 5788, 551, 2.2], [1484, 5288, 543.6, 2.6], [1775, 4700, 540, 3], [2165, 4180, 535, 3.2], ...pool([2440, 3930], [2800, 3710], [3030, 3500], 532.4, 76, 34), [3046, 3484, 526, 5], [3200, 3240, 522.6, 4], [3320, 2960, 521, 4.4],
  ...pool([3300, 2760], [3150, 2450], [3208, 2190], 519.8, 60, 27), [3212, 2174, 515.6, 5], [3270, 1898, 514, 4.2], [3170, 1600, 511.8, 5], ...pool([3080, 1430], [2990, 1100], [3176, 820], 510.6, 66, 25), [3182, 804, 505.4, 5], [3330, 520, 502, 4.6], [3640, 260, 497.6, 4.6], [4014, 70, 491, 5], [4407, 30, 488.6, 5.4], [4760, -200, 485, 5.6], [5015, -419, 480.8, 6], [5150, -851, 478, 6], [5560, -1251, 475.6, 6.4], [5690, -1800, 473, 6.6], [5600, -2300, 470.6, 6.8], [5730, -2863, 467.6, 7], [5660, -3400, 463, 7.4], [5400, -3830, 458.4, 8], [5060, -4034, 455.8, 9]];
export const BECK: number[] = COURSE.flat();
export const PONDS: { id: string; c: P; dam: [P, P]; lv: number }[] = [{ id: 'pondA', c: [2790, 3690], dam: [[2996, 3456], [3080, 3532]], lv: 532.4 }, { id: 'pondB', c: [3190, 2430], dam: [[3164, 2182], [3256, 2180]], lv: 519.8 }, { id: 'pondC', c: [3060, 1090], dam: [[3136, 804], [3222, 824]], lv: 510.6 }];
const gorge = new Course(RIVERS, 1200), beck = new Course([BECK], 700); export const gorgeAt = (x: number, z: number) => gorge.at(x, z), beckAt = (x: number, z: number) => beck.at(x, z);
export const beckD = (x: number, z: number): number => beck.d(x, z), riverD = (x: number, z: number): number => Math.min(gorge.d(x, z), beck.d(x, z));
export const STREAM: P[] = beck.lines[0], RIVER: P[] = gorge.lines[0];

// ───────── 单独画的地方 ─────────
export interface Lot { id: string; x: number; z: number; /** 局部 s 轴的朝向 */ r: number; a: number; b: number; p: P[]; /** 整平时外面的缓坡 */ soft: number }
const lot = (id: string, x: number, z: number, a: number, b: number, r = 0, soft = 50): Lot => ({ id, x, z, r, a, b, soft, p: ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([s, t]) => [x + s * Math.cos(r) - t * Math.sin(r), z + s * Math.sin(r) + t * Math.cos(r)]) });
export const LOTS: Lot[] = [
  lot('palace', 1180, -640, 150, 130, -.375, 46), lot('square', 1322, -236, 118, 92, -.2, 40), /* 从广场上到城主府的石阶大道 */ lot('mall', 1266, -422.5, 27, 104, -.375, 30), lot('bazaar', 1700, 2130, 150, 88, .07), lot('mint', 1860, -480, 56, 44, -.08), lot('court', 2560, -560, 58, 46, -.02),
  lot('camp', 5560, 3790, 190, 130, .1, 60), lot('granary', 4640, 4600, 110, 62, -.12), lot('caravan', 1290, 4420, 74, 54, .28), lot('wells', 4600, 2640, 46, 46, .05), lot('shrine', 2380, 1240, 52, 44, .2),
  lot('station', 3560, 5905, 300, 82, .02, 80), lot('manor', 7560, 3560, 120, 96, -.12), lot('hamlet', -1560, 1180, 130, 84, .5, 40),
];
export const lotOf = (id: string): Lot => LOTS.find(q => q.id === id)!;
/** 落在哪块单独画的地里（外扩 m 米） */
export const lotAt = (x: number, z: number, m = 0): string | undefined => { for (const q of LOTS) if (Math.abs(x - q.x) + Math.abs(z - q.z) < (q.a + q.b) * 1.5 + m && sdPoly(q.p, x, z) < m) return q.id; return undefined; };

// ───────── 街 ─────────
const A = RoadCls.Art, S = RoadCls.St, D = RoadCls.Dirt, sm = (p: P[], step = 45): P[] => curve(p, step);
/** 狮脊街：从广场沿着台地的脊背一直通到南门 */ export const SPINE: P[] = sm([[1346, -150], [1420, 260], [1385, 900], [1480, 1600], [1405, 2300], [1260, 3000], [1185, 3700], [1010, 4320], gateOf('s').p]);
/** 大公街：富户的宅子都在这条街上，最宽 */ export const GRAND: P[] = sm([[1436, -222], [1900, -200], [2700, -262], [3380, -420], [3960, -640]]);
/** 岬角上靠北的一条宽街，也是富户住的 */ export const TERR: P[] = sm([[1640, -205], [1720, -480], [2060, -640], [2620, -850], [3160, -1160], [3640, -1240], [3900, -1010], [3960, -640]]);
const XW: P[] = [gateOf('w').p, [140, 2390], [760, 2360], [1405, 2300]], X1: P[] = [[1422, 420], [2150, 520], [2760, 660], [3178, 726], [3640, 1010], [4260, 1240], [5010, 1400], [5790, 1490]], X2: P[] = [[1480, 1690], [2300, 1850], [2880, 1950], [3260, 1990], [3680, 2060], [4130, 2110], [5030, 2200], [5810, 2330], [6250, 2390]],
  X3: P[] = [[1262, 2985], [2100, 3000], [2800, 3050], [3330, 3010], [3720, 3040], [4150, 3090], [5050, 3190], [5820, 3290], gateOf('e').p], X4: P[] = [[1160, 3790], [1880, 3930], [2300, 4080], [2700, 4180], [3250, 4110], [4120, 4160], [5080, 4270], [5760, 4330], [6000, 4350]];
const BANKW: P[] = sm([[3560, -480], [3240, -60], [2860, 330], [2800, 900], [2830, 1400], [3010, 1950], [2950, 2450], [3090, 3040], [2740, 3380], [2330, 3760], [1990, 4060], [1580, 4460], [1440, 4790]]), BANKE: P[] = sm([[4430, 620], [3820, 900], [3420, 1250], [3560, 2030], [3480, 2520], [3560, 3010], [3300, 3560], [2900, 3950], [2420, 4420], [2190, 4800], [2150, 5060]]);
const A1: P[] = [[4260, 1240], [4130, 2110], [4150, 3090], [4120, 4160], [3830, 4760], gateOf('r').p], A2: P[] = [[5010, 1400], [5030, 2200], [5050, 3190], [5080, 4270], [5075, 4790]], A3: P[] = [[5790, 1490], [5810, 2330], [5820, 3290], [5760, 4330], [5720, 4640]];
const OUT_S: P[] = [gateOf('s').p, [770, 5330], [560, 5900], [180, 6620], [-300, 7300], [-700, 8300]], OUT_E: P[] = [gateOf('e').p, [7100, 3380], [7800, 3420], [9300, 3560]], OUT_R: P[] = [gateOf('r').p, [3440, 5560], [3470, 5790]];
/** 出西门下到河边，过石桥，再爬上对岸 */ export const OUT_W: P[] = [gateOf('w').p, [-520, 2330], [-690, 2470], [-862, 2370], [-838, 2200], [-822, 2090], [-846, 2030], [-890, 2004.6], [-925, 1985], [-976, 1956.4], [-1027.5, 1927.5], [-1079, 1898.6], [-1130, 1870], [-1172, 1846], [-1330, 1690], [-1380, 1450], [-1330, 1300], [-1640, 1330], [-1900, 1180], [-2600, 900], [-3400, 700]];
export const BRIDGE_W: [P, P] = [[-925, 1985], [-1130, 1870]]; /** 桥面底下不铺路 */ export const onBridge = (x: number, z: number): boolean => { const [p, q] = BRIDGE_W, L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, u = (x - p[0]) * ux + (z - p[1]) * uz; return u > 2 && u < L - 2 && Math.abs((z - p[1]) * ux - (x - p[0]) * uz) < 9; };
/** 西帆港来的铁路，877 章以后接着往东到永流河 */ export const RAIL: P[] = sm([[-3200, 7560], [-2000, 7180], [-900, 6780], [300, 6330], [1400, 6000], [2600, 5880], [3560, 5880], [4700, 5900], [6100, 5760], [7500, 5300], [9400, 4600]], 90);
export const railD = (x: number, z: number): number => (rails ??= new Path([RAIL], 400)).near(x, z)?.d ?? 1e4; let rails: Path | undefined;
/** 脊背两侧的小巷：从主街往外，一条一条错开，走到崖边街或者塘边街 */
const spineAt = (z: number): P => { for (let i = 0; i + 1 < SPINE.length; i++) if (z <= SPINE[i + 1][1]) { const a = SPINE[i], b = SPINE[i + 1], k = clamp((z - a[1]) / (b[1] - a[1])); return [a[0] + (b[0] - a[0]) * k, z]; } return SPINE[SPINE.length - 1]; };
const RIM: P[] = sm([[1090, -330], [700, -130], [560, 180], [360, 880], [170, 1590], [60, 2060], [0, 2400], [-130, 2720], [-200, 3120], [-140, 3560], [110, 4060], [440, 4330], [960, 4560]]), onLine = (L: P[], z: number): P => { for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1]; if ((a[1] - z) * (b[1] - z) <= 0 && a[1] !== b[1]) { const k = (z - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * k, z]; } } return L[L.length - 1]; };
const rib = (a: P, b: P, bend: number): P[] => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; return Array.from({ length: 7 }, (_, i) => { const t = i / 6, k = bend * Math.sin(t * Math.PI) + 9 * Math.sin(t * 8 + a[1]); return [a[0] + (b[0] - a[0]) * t + nx * k * (i && i < 6 ? 1 : 0), a[1] + (b[1] - a[1]) * t + nz * k * (i && i < 6 ? 1 : 0)] as P; }); };
const RIBW: P[][] = [[120, 250], [560, 700], [960, 1140], [1330, 1520], [1760, 1930], [2640, 2800], [3000, 3190], [3350, 3560], [3700, 3890], [4060, 4180]].map(([z, w], i) => rib(spineAt(z), onLine(RIM, w), i % 2 ? 34 : -28));
const RIBE: P[][] = [[60, 60], [860, 960], [1200, 1330], [1960, 2180], [2600, 2520], [3330, 3300], [4060, 4240], [4420, 4620]].map(([z, e], i) => rib(spineAt(z), onLine(BANKW, e), i % 2 ? -36 : 30));
/** 东边台地的横街：从塘边街到城墙根 */ const ROWS: P[][] = ([[[3560, 1560], [4190, 1680], [5020, 1790], [5800, 1900], [6060, 1930]], [[3490, 2500], [4140, 2590], [5040, 2690], [5815, 2800], [6380, 2870]], [[3390, 3440], [4140, 3560], [5060, 3680], [5800, 3790], [6360, 3850]], [[2450, 4400], [3150, 4560], [3900, 4600], [5078, 4640], [5690, 4640]]] as P[][]), CAPE: P[][] = [[[2060, -640], [2090, -214]], [[2620, -850], [2690, -262]], [[3160, -1160], [3190, -368]], [[2060, -206], [2150, 520]], [[2640, -258], [2760, 330], [2830, 640]]];
/** 东边台地的竖街，插在三条大街中间 */ const COLS: P[][] = [[[4620, 1330], [4580, 2155], [4600, 3140], [4600, 4215], [4540, 5080]], [[5400, 1450], [5420, 2265], [5440, 3240], [5420, 4300], [5400, 4640]], [[3130, 4140], [3110, 4560], [3060, 5060]], [[2560, 3000], [2560, 3440]], [[1960, 3000], [2020, 3960]], [[2240, 1840], [2180, 2300], [2200, 3000]]];
const dirt = (id: string, p: P[], hw: number, o: object = {}): Line => road(id, p, hw, D, { lamps: false, through: true, ...o }), stone = (id: string, p: P[], hw: number, lamps = false): Line => road(id, p, hw, S, { ruin: .2, lamps, through: true });
export const LINES: Line[] = [
  road('spine', SPINE, 8, A, { ruin: .16, lamps: true, through: true }), road('grand', GRAND, 13, A, { ruin: .06, lamps: true, through: true }), road('terr', TERR, 8.5, A, { ruin: .1, lamps: true, through: true }),
  stone('xw', XW, 4.4), stone('x1', X1, 6.5, true), stone('x2', X2, 5), road('x3', X3, 7, A, { ruin: .18, lamps: true, through: true }), stone('x4', X4, 4.6), stone('a1', A1, 5.6, true), stone('a2', A2, 5), stone('a3', A3, 4), stone('bankW', BANKW, 3.6), stone('bankE', BANKE, 3.6), stone('rim', RIM, 3.2),
  ...RIBW.map((p, i) => dirt('rw' + i, p, i % 3 ? 2.4 : 3)), ...RIBE.map((p, i) => dirt('re' + i, p, i % 3 ? 2.4 : 3)), ...ROWS.map((p, i) => stone('row' + i, p, 3.4)), ...COLS.map((p, i) => stone('col' + i, p, i < 2 ? 3.2 : 2.6)), ...CAPE.map((p, i) => stone('cape' + i, p, i < 3 ? 5 : 3.6, i < 3)),
  stone('outS', OUT_S, 5), stone('outE', OUT_E, 5.5), stone('outR', OUT_R, 5), stone('outW', OUT_W, 3.8), dirt('yard', [[770, 5330], [1500, 5700], [2500, 5720], [3300, 5760]], 3.6), dirt('manor', [[7560, 3440], [7590, 3405]], 3),
];
/** 沿城墙走的一段，从第 i 段墙的 k 处到第 j 段墙的 l 处（顺着墙的编号走），往外挪 off 米；两头各多伸 40 米，压到已有的切线上 */
const along = (i: number, k: number, j: number, l: number, off: number): P[] => { const N = WALL.length, q: P[] = [onWall(i, k)]; for (let n = (i + 1) % N; ; n = (n + 1) % N) { q.push(WALL[n]); if (n === j) break; } q.push(onWall(j, l)); const m = q.length, p = q.map((v, t): P => { const a = q[Math.max(0, t - 1)], b = q[Math.min(m - 1, t + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [v[0] + (b[1] - a[1]) / L * off, v[1] - (b[0] - a[0]) / L * off]; }), more = (a: P, b: P): P => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [b[0] + (b[0] - a[0]) / L * 40, b[1] + (b[1] - a[1]) / L * 40]; }; return [more(p[1], p[0]), ...p, more(p[m - 2], p[m - 1])]; };
const ext = (p: P[], a: P[], b: P[]): P[] => [...a, ...p, ...b], cut = (id: string, pts: P[], hw: number): Line => ({ id, pts, hw, cls: S, raw: true });
/** 切街坊的次序：先南北、东西各一条贯穿的，再切大街，最后切小巷。每条线都从已有的边通到已有的边 */
export const CUTS: Line[] = [
  cut('cNS', ext([...SPINE, ...OUT_S.slice(1)], [[1500, -6000], [1420, -1200], [1336, -330]], []), 8), cut('cE', ext([...X3, ...OUT_E.slice(1)], [], [[10200, 3600]]), 7), cut('cW', ext(XW, [...OUT_W].reverse().slice(0, -1), []), 4.4), /* 街坊到城墙为止：S 门→W 门→北墙→E 门→S 门 */ cut('wSW', along(27, .45, 33, .45, 0), 15), cut('wWN', along(33, .45, 2, .3, 0), 15), cut('wNE', along(2, .3, 17, .33, 0), 15), cut('wES', along(17, .33, 27, .45, 0), 15), cut('oES', along(17, .33, 27, .45, 118), 3), cut('cG', ext(GRAND, [[1352, -224]], [[4480, -760], [5400, -1050], [10200, -1700]]), 13),
  cut('cR', [[690, 5520], [1500, 5700], [2500, 5720], [3500, 5760], [5000, 5760], [6900, 5300], [10200, 4500]], 3.6), cut('cBW', ext(BANKW, [[3540, -520]], [[1400, 5060], [1330, 5690]]), 3.6),
  cut('c1', ext(X1, [], [[6400, 1500], [10200, 1100]]), 6.5), cut('c2', ext(X2, [], [[6800, 2430], [10200, 2300]]), 5), cut('c4', ext(X4, [], [[6700, 4500], [7400, 5180]]), 4.6), cut('cBE', ext(BANKE, [[4500, 640], [5100, 320], [5500, -1080]], [[2120, 5330], [2060, 5740]]), 3.6),
  cut('cA1', ext(A1, [], [[3470, 5790]]), 5.6), cut('cA2', ext(A2, [], [[5060, 5780]]), 5), cut('cA3', ext(A3, [], [[5700, 5000], [5690, 5660]]), 4), cut('cRim', ext(RIM, [[1160, -350], [1345, -190]], [[1000, 4570]]), 3.2), cut('cT', TERR, 8.5),
  ...ROWS.map((p, i) => cut('cw' + i, i < 3 ? ext(p, [], [[6900, p[4][1] + 30], [7600, 3480 + (i < 2 ? -80 : 60)]].slice(0, 1) as P[]) : p, 3.4)), ...LINES.filter(l => /^(rw|re|col|cape)/.test(l.id ?? '')).map(l => ({ ...l, raw: true })),
];
let main: Path | undefined, net: Path | undefined;
/** 离几条大街的中线多远 */ export const mainD = (x: number, z: number): number => (main ??= new Path([SPINE, GRAND, TERR, X1, X3, A1], 200)).near(x, z)?.d ?? 1e4;
/** 离两条富户街的中线多远 */ export const richD = (x: number, z: number): number => (rich ??= new Path([GRAND, TERR, SPINE.filter(q => q[1] < 620)], 260)).near(x, z)?.d ?? 1e4; let rich: Path | undefined;
/** 离最近一条手工画的街多远 */ export const streetD = (x: number, z: number): number => (net ??= new Path(LINES.map(l => l.pts as P[]), 90)).near(x, z)?.d ?? 1e4;

// ───────── 地面 ─────────
const LOC = LOTS.filter(q => q.id !== 'mall').map(q => ({ ...q, c: Math.cos(q.r), s: Math.sin(q.r), h: dem(q.x, q.z) }));
const LM = lotOf('mall'), MALL = { ...LM, c: Math.cos(LM.r), s: Math.sin(LM.r) }, PAL = dem(1180, -640), SQU = dem(1322, -236);
/** 铁路路基的高度：真实地面沿线抹平 */ export const railY = (x: number): number => { let s = 0, n = 0; for (let k = -6; k <= 6; k++) { const u = x + k * 90, i = RAIL.findIndex(q => q[0] > u), b = RAIL[Math.max(1, i < 0 ? RAIL.length - 1 : i)], a = RAIL[Math.max(1, i < 0 ? RAIL.length - 1 : i) - 1], t = clamp((u - a[0]) / (b[0] - a[0])); s += dem(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); n++; } return s / n + .8; };
/** 不含河床的地面：真实地形；单独画的地方整平一点；支沟切下去；铁路垫平 */
export function plain(x: number, z: number): number {
  let h = dem(x, z) + .3 * wn(x, z, 160, 71) + .1 * wn(x, z, 44, 72);
  for (const q of LOC) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) + Math.abs(dz) > q.a + q.b + q.soft * 2) continue; const u = dx * q.c + dz * q.s, v = dz * q.c - dx * q.s, d = Math.max(0, Math.abs(u) - q.a, Math.abs(v) - q.b) / q.soft; if (d < 1) h = q.h + (h - q.h) * smooth(0, 1, d); }
  { const q = MALL, dx = x - q.x, dz = z - q.z, v = dz * q.c - dx * q.s, u = Math.abs(dx * q.c + dz * q.s); if (u < 60 && Math.abs(v) < q.b + 6) { const g = PAL + (SQU - PAL) * smooth(-q.b, q.b, v); h = g + (h - g) * smooth(q.a, 60, u); } }
  const b = beck.at(x, z); if (b && b.d < 260) { const e = Math.max(0, b.d); h = Math.min(h, b.lv + 1.6 + e * (.2 + e * .0012)); h = levee(h, b, 1.9, 60); }
  const r = railD(x, z); if (r < 60) h = railY(x) + (h - railY(x)) * smooth(7, 46, r); return h;
}

// ───────── 分区 ─────────
/** grand 富户的大宅；new 东边台地的水泥房；town 木房子；south 南城，最挤的木房子；slum 城墙根和沟坡上的窝棚；edge 城门外；field 田 */
export type Ward = 'grand' | 'new' | 'town' | 'south' | 'slum' | 'edge' | 'field' | 'none';
const reachOut = (x: number, z: number): number => { let k = 0; for (const g of GATES) k = Math.max(k, 1 - Math.hypot(x - g.p[0], z - g.p[1]) / (g.id === 'w' ? 300 : 1000)); /* 从南墙东门到车站的一条路，两边都住了人 */ if (z > 5150 && z < 5900) k = Math.max(k, 1.18 - Math.abs(x - 3470) / 230); return 30 + 540 * clamp(k) ** 1.2; };
/** 城缘往外为正（算上城外的棚户） */ export const outAt = (x: number, z: number): number => { const w = wallAt(x, z); return w < 0 ? w - 60 : w - reachOut(x, z) + 60 * wn(x, z, 260, 73); };
/** 西边和北边的崖坡：太陡，不盖房子 */ export const cliffAt = (x: number, z: number): boolean => { const e = 14, a = dem(x + e, z) - dem(x - e, z), b = dem(x, z + e) - dem(x, z - e); return Math.hypot(a, b) / (2 * e) > .13; };
/** 在支沟东边 */ export const eastOf = (x: number, z: number): boolean => x > (z < -300 ? 4700 : onLine(STREAM, clamp(z, -200, 5280))[0]);
export function ward(x: number, z: number): Ward {
  const bd = beckD(x, z); if (bd < 14 || gorge.d(x, z) < 20) return 'none'; const w = wallAt(x, z); if (w > 0) return w < 16 ? 'none' : outAt(x, z) < 0 && !cliffAt(x, z) ? 'edge' : 'field'; if (w > -13) return 'none';
  const n = wn(x, z, 420, 74), east = eastOf(x, z); if (bd < 62 + 40 * n || cliffAt(x, z)) return 'slum'; if (richD(x, z) < 150 + 30 * n || !east && z < 60 + 90 * n) return 'grand'; const south = z + 260 * n > 3250 + (east ? 380 : 0); if (w > -120 - 110 * n && streetD(x, z) > 24) return 'slum'; return south && x < 5150 + 160 * n ? 'south' : east ? 'new' : 'town';
}
export const denseAt = (x: number, z: number): number => clamp(1 - smooth(-30, 150, outAt(x, z)));
/** 田开到哪里：城外几里地，边缘不齐，崖坡上没有 */ export const tilled = (x: number, z: number): boolean => !cliffAt(x, z) && gorge.d(x, z) > 60 && weightAt(x, z) > .55 + .4 * wn(x, z, 210, 78) && wn(x, z, 300, 79) < .5;
export const zoneAt = (x: number, z: number, p?: string): Z => { if (p) return Z.Place; const w = ward(x, z); return w === 'none' ? Z.Wild : w === 'field' ? tilled(x, z) ? Z.Field : Z.Wild : Z.OldRes; };
export const alleyAt = (x: number, z: number, area: number): number | undefined => { const w = ward(x, z); return w === 'slum' || w === 'edge' ? area > 9e4 ? 1.8 : 1.1 : w === 'south' ? area > 9e4 ? 2 : 1.2 : w === 'town' ? area > 9e4 ? 2.4 : 1.5 : w === 'new' ? area > 9e4 ? 3 : 2 : w === 'grand' ? 3 : 1.7; };

// ───────── 862 章烧掉的 ─────────
/** 南城全烧了，火沿着脊背上的木房子往北窜，东边被支沟挡住一段，北边到宽街为止。0 没烧，1 烧光 */
export const burntAt = (x: number, z: number): number => {
  const w = wallAt(x, z); if (w > 40) return clamp(.7 - w / 200) * (z > 4300 ? 1 : 0); const n = wn(x, z, 330, 75) + .5 * wn(x, z, 120, 76), side = x - onLine(BANKW, clamp(z, -400, 4850))[0];
  const south = smooth(3080, 3420, z + 150 * n) * (1 - smooth(4700, 5250, x + 160 * n)), tip = 900 + 180 * n, wedge = side < 40 ? smooth(tip - 60, tip + 320, z) * (1 - .42 * smooth(1900, tip, z)) * (1 - .55 * smooth(380, 60, x + 120 * n)) : 0; return clamp(Math.max(south * 1.12, wedge * 1.02 + .1 * n));
};
/** 紧挨着缺口的地方挨过炮，连墙都不剩 */ export const shellAt = (x: number, z: number): number => clamp(1.25 - Math.hypot((x - 2330) / 1.5, z - 5030) / 300);

// ───────── 范围 ─────────
/** 画到哪里为止：城、西门外的石桥、支沟下游、车站和城南的阵地 */
const LAND: P[] = [[-2150, 700], [-1100, 780], [-420, -100], [120, -820], [700, -1330], [1700, -1500], [2500, -1900], [3400, -2250], [4400, -2150], [4900, -2900], [4600, -3600], [4650, -4350], [5350, -4400], [6150, -3700], [6250, -2300], [6100, -900], [6300, 500], [7000, 1500], [7900, 2700], [8200, 3700], [7600, 4700], [6400, 5900], [4600, 6500], [2600, 6650], [1000, 7050], [-500, 7150], [-700, 6200], [-200, 5300], [-900, 4500], [-1250, 3500], [-1500, 2300], [-2150, 1500]];
let land: Field | undefined;
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); if (e <= 6) return 0; const d = (land ??= new Field(BOX[0] - 200, BOX[1] - 200, BOX[2] + 200, BOX[3] + 200, 80, (a, b) => sdPoly(LAND, a, b))).at(x, z) + 60 * wn(x, z, 480, 77) * smooth(0, 300, e); return (1 - smooth(-20, 340, d)) * smooth(6, 90, e); };
export const REGION: P[] = [[BOX[0] + 60, BOX[1] + 60], [BOX[2] - 60, BOX[1] + 60], [BOX[2] - 60, BOX[3] - 60], [BOX[0] + 60, BOX[3] - 60]];
