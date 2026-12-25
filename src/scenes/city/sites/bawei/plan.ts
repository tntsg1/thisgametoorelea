// 巴威岛的总体布局：月牙湾湾头的老渔镇，668 章珊瑚城撤来的人在镇子北边安置下来，搭帐篷、盖板房，后来盖成一排排楼。坐标系 ll:112.6,16.6，米，x 向东、z 向南，原点在湾头北边的街口。
// 写到的只有 668 章那一句（珊瑚城的居民被安置在北岛、巴威岛、安乐岛这些岛上）；781 章五万外来的工人分在北方各岛，北岛旁边写过。街道、房子、多少人、各处的位置全是推测。
import { smooth } from '../../../../shared/noise.ts';
import { Field, Path, curve, distLine, sdPoly, type P } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { line, netOf, plot } from '../nanhai/net.ts';
import { segsOf } from '../nanhai/coast.ts';
import type { Kind, Lot } from '../beidao/plan.ts';
import { COVE, SITE, shore } from './isle.ts';

export { SITE }; export const BOX: [number, number, number, number] = [-2700, -2500, 3700, 1700];
/** 章号：故事开始时就有的渔镇、珊瑚城的人来了、住定了、北方各岛重建、修好、长大（推测） */
export const T = { come: 668, home: 690, build: 781, done: 804, late: 1043 } as const;
/** 湾头这一段是石砌的海堤，再往两边是沙滩 */
export const SHORE: P[] = curve(COVE, 24), QUAY_Y = 2.7; const walled = (x: number, z: number): boolean => z < 395 && x > -470 && x < 520;
export const SEG = segsOf(SHORE, 20, walled); const wallP = new Path([SEG.map((q): P => [q.x, q.z])], 260);
export const wallD = (x: number, z: number): number => wallP.near(x, z)?.d ?? 1e3;
/** 海滨路：海堤里面二十六米 */
export const BIN: P[] = curve([...SEG.filter((_, i) => i % 3 === 0 || i === SEG.length - 1).map((q): P => [q.x + Math.sin(q.a) * 27, q.z - Math.cos(q.a) * 27])], 40); const binP = new Path([BIN], 500); export const binD = (x: number, z: number): number => binP.near(x, z)?.d ?? 1e3;
const FIRST = BIN[0], LAST = BIN[BIN.length - 1];
/** 镇子能铺到的范围：西边是溪，东边到山脚，北边到坡上 */
export const CITY: P[] = [[-452, 330], [-566, 40], [-668, -250], [-700, -560], [-560, -880], [-250, -1010], [230, -960], [560, -800], [760, -520], [800, -160], [742, 160], LAST, ...BIN.slice().reverse().filter((_, i) => i > 0), [FIRST[0] - 6, FIRST[1] + 8]];
const cityF = new Field(BOX[0], BOX[1], BOX[2], BOX[3], 40, (x, z) => sdPoly(CITY, x, z)); export const cityD = (x: number, z: number): number => cityF.at(x, z);
/** 单独做的几块地：安置点的帐篷营地，后来的学校和球场；镇中心的小广场；油库和柴油发电站 */
export const LOT = { camp: plot(262, -392, 112, 70, .1), square: plot(-34, 24, 34, 26, .02), power: plot(930, -330, 56, 42, .1) } as const;
/** 主街从码头往北，穿过老镇到安置区 */
export const MAIN: P[] = curve([[4, 130], [-6, -30], [22, -200], [8, -420], [-46, -640], [-60, -860], [-20, -1100]], 40);
export const STAGES = [1, T.come, T.build, T.late], SIZE = [285, 520, 590, 730], FARMS = 260; export const grown = (ch: number): number => { let r = SIZE[0]; STAGES.forEach((c, i) => { if (ch >= c) r = SIZE[i]; }); return r; };
/** 离主街多远；镇子先沿着海堤和主街长 */ const mainP = new Path([MAIN], 700); export const mainD = (x: number, z: number): number => mainP.near(x, z)?.d ?? 1e3;
export const ordAt = (x: number, z: number): number => Math.max(5, Math.min(Math.hypot(binD(x, z) * 1.25, Math.abs(x) * .55), Math.hypot(mainD(x, z) * .9, (z - 60) * .62)) + 74 * wn(x, z, 300, 71) + 30 * wn(x, z, 110, 72));
const ordF = new Field(BOX[0], BOX[1], BOX[2], BOX[3], 40, ordAt); export const townD = (x: number, z: number, ch: number): number => Math.max(cityD(x, z), (ordF.at(x, z) - grown(ch) - 30) * 1.2);
/** 老镇的街跟着海湾弯：几条和海堤平行的弧，一条条巷子从岸边往坡上散开；安置区在坡上，街直一些 */
const arc = (d: number): P[] => curve(BIN.map((q, i): P => { const a = BIN[Math.max(0, i - 1)], b = BIN[Math.min(BIN.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = 9 * wn(q[0], q[1], 170, 76); return [q[0] + (b[1] - a[1]) / l * (d + w), q[1] - (b[0] - a[0]) / l * (d + w)]; }).filter((_, i) => i % 3 === 0), 40);
const lane = (u: number, len: number, bend: number): P[] => { const i = Math.round(u * (BIN.length - 1)), a = BIN[Math.max(0, i - 1)], b = BIN[Math.min(BIN.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, q = BIN[i]; return curve([[q[0] - nx * 40, q[1] - nz * 40], q, [q[0] + nx * len * .5 - nz * bend, q[1] + nz * len * .5 + nx * bend], [q[0] + nx * len, q[1] + nz * len]], 30); };
const GRID: [P[], number][] = [[MAIN, 5], [arc(262), 4], [arc(66), 2.6], [arc(140), 2.4], ...([[.05, 250, 10], [.14, 260, -12], [.25, 262, 8], [.36, 262, -8], [.66, 262, 10], [.76, 262, -12], [.87, 260, 12], [.96, 250, -8]] as const).map(([u, n, b]): [P[], number] => [lane(u, n, b), 1.8]), [curve([[-900, -300], [-420, -262], [14, -296], [420, -290], [1000, -240]], 60), 4], [curve([[-900, -520], [-400, -470], [0, -486], [470, -500], [1000, -420]], 60), 3.4], [curve([[-900, -700], [-380, -664], [-46, -668], [420, -690], [900, -610]], 60), 3.4], [line([-196, -262], [-250, -1100]), 3], [line([-410, -240], [-470, -1100]), 3], [line([134, -290], [150, -1100]), 3], [line([392, -280], [400, -1100]), 3], [line([590, -200], [640, -1100]), 2.6]];
export const net = netOf({ CITY, GRID, SHUT: Object.values(LOT), seed: 668, max: SIZE[3] + 300, min: 190, ordAt, size: (x, z) => ordAt(x, z) > SIZE[2] + 40 ? 13000 : binD(x, z) < 262 ? 1900 * (1 + .5 * wn(x, z, 120, 73)) : 6200 * (1 + .3 * wn(x, z, 260, 77)), wide: a => a > 1.4e4 ? 3 : a > 6000 ? 2.2 : 1.6 });
/** 老镇是两层的店屋和平房，安置区是一排排四层楼和排屋，边上是带院子的平房 */
export function kindOf(l: Lot): Kind { const [x, z] = l.c, r = (l.seed * 5923 % 997) / 997, q = (l.seed * 7919 % 991) / 991, b = binD(x, z), m = mainD(x, z); if (r < .03) return 'park'; if (q < .03 && l.A > 3200) return 'civic'; if (b < 60 || m < 48 && z > -480) return l.A > 1500 && r < .42 ? 'arcade' : 'row'; if (b < 262) return r < .4 ? 'row' : 'garden'; if (l.ord < SIZE[1] + 10) return x > -420 && x < 420 && r < .62 ? 'slab' : r < .8 ? 'row' : 'garden'; return r < .84 ? 'garden' : 'row'; }
/** 岛上的路：往西到西湾村，往东到东湾村和灯塔，往北到北湾，上山到风车 */
export const WEST: P[] = curve([[-452, 330], [-545, 260], [-700, 330], [-900, 700], [-1150, 1050], [-1600, 1180], [-2150, 1010], [-2550, 640]], 40), EAST: P[] = curve([LAST, [660, 420], [860, 520], [1010, 830], [1240, 860], [1620, 730], [2140, 900], [2700, 640], [3120, 160], [3560, 40]], 40), NORTH: P[] = curve([[-20, -1100], [120, -1500], [620, -1840], [1180, -1760], [1750, -1720], [2150, -1880]], 40), RIDGE: P[] = curve([[720, -420], [1120, -520], [1560, -760], [1960, -640], [2250, -780], [2540, -700], [2820, -860], [3080, -780]], 40), CAPE: P[] = curve([[1010, 830], [1090, 1010], [1240, 1120]], 30);
const roads = [WEST, EAST, NORTH, RIDGE, CAPE], rp = new Path(roads, 300); export const roadD = (x: number, z: number): number => rp.near(x, z)?.d ?? 1e3;
export const LINES: Line[] = [road('bin', BIN, 5, RoadCls.St, { ruin: 0, through: true, lamps: false }), road('west', WEST, 3.2, RoadCls.New, { ruin: 0, through: true, lamps: false }), road('east', EAST, 3.2, RoadCls.New, { ruin: 0, through: true, lamps: false }), road('north', NORTH, 2.8, RoadCls.New, { ruin: 0, through: true, lamps: false }), road('ridge', RIDGE, 2.4, RoadCls.Dirt, { ruin: 0, through: true, lamps: false }), road('cape', CAPE, 2.4, RoadCls.Dirt, { ruin: 0, through: true, lamps: false })];
/** 几处单独的地方：船排、太阳能板、风车、灯塔、东湾村、北湾村、椰林 */
export const YARD = { x: 596, z: 520, a: -1.12 } as const, SUN: P[] = plot(1330, -210, 120, 78, .12), MILLS: P[] = [[1700, -790], [2030, -690], [2320, -800], [2600, -740], [2880, -860], [3110, -800]], LIGHT: P = [1330, 1190];
export const GROVES: { p: P[]; k: 'coco' | 'banana' | 'veg' }[] = [{ p: [[-1130, 640], [-1010, 880], [-1420, 1120], [-1900, 1060], [-1960, 760], [-1500, 620]], k: 'coco' }, { p: [[1700, 460], [2160, 700], [2680, 440], [2560, 160], [1980, 110], [1690, 220]], k: 'coco' }, { p: [[-1300, 80], [-1050, 420], [-1450, 520], [-1760, 300], [-1640, 20]], k: 'banana' }];
export const woodD = (x: number, z: number): number => Math.min(...GROVES.filter(g => g.k !== 'veg').map(g => sdPoly(g.p, x, z)));
export const groveD = (x: number, z: number): number => Math.min(...GROVES.map(g => sdPoly(g.p, x, z)));
export const siteD = (x: number, z: number): number => Math.min(sdPoly(SUN, x, z), ...MILLS.map(q => Math.hypot(x - q[0], z - q[1]) - 18), Math.hypot(x - LIGHT[0], z - LIGHT[1]) - 34);
void distLine; void smooth; void shore;
