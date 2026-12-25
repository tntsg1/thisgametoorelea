// 安乐岛的总体布局：湾头是五万多人的城，一半是海军和家属；东岸是军港，西岸是潜艇工厂和老厂房，背后是山；城东北坡上海军指挥部，湾口东边小山上军用广播塔，西边岬角上监狱。坐标系 ll:113.9,5.9，米，x 向东、z 向南。
// 写到的：五万余人，风景好，联邦最大的海军后勤基地，最早有工业的岛（722）；巡洋舰一、驱逐舰二、潜艇三（722）；港口和潜艇工厂在山南面，山北坡被打出两个大坑（726）；“海螺”号潜母（730–764）；监狱（763）；海军指挥部、军用广播塔、停机坪（764）；668 章有珊瑚城撤来的人。其余是推测。
import { Field, Path, curve, sdPoly, type P } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { line, netOf, plot } from '../nanhai/net.ts';
import { segsOf } from '../nanhai/coast.ts';
import { frontOf, type Quay } from '../nanhai/ground.ts';
import type { Kind, Lot } from '../beidao/plan.ts';
import { COAST, OUTER, SITE, shore } from './isle.ts';

export { SITE }; export const BOX: [number, number, number, number] = [-6200, -5900, 6500, 3300];
/** 章号：珊瑚城的人来了、住定了、岛上挨了两发、潜母开工、宵禁、投降、修好、长大（最后一个是推测） */
export const T = { come: 668, home: 690, hit: 726, hull: 730, tight: 761, calm: 764, done: 804, late: 1043 } as const;
export const WALL_Y = 3, NAVY: Quay = { f: frontOf([955, 640], [1372, 1500]), back: 196, y: 3.6, deep: 12 }, YARD: Quay = { f: frontOf([-1545, 1440], [-1225, 650]), back: 214, y: 3.6, deep: 11 };
/** 湾头一段海堤 */
const SHORE: P[] = COAST.filter(q => q[1] > 120 && q[1] < 700 && Math.abs(q[0]) < 1350).sort((a, b) => a[0] - b[0]); export const SEG = segsOf(SHORE, 20, x => x > -1130 && x < 860); const wallP = new Path([SEG.map((q): P => [q.x, q.z])], 300); export const wallD = (x: number, z: number): number => wallP.near(x, z)?.d ?? 1e3;
export const BIN: P[] = curve([...SEG.filter((_, i) => i % 4 === 0 || i === SEG.length - 1).map((q): P => [q.x + Math.sin(q.a) * 32, q.z - Math.cos(q.a) * 32])], 46); const binP = new Path([BIN], 700); export const binD = (x: number, z: number): number => binP.near(x, z)?.d ?? 1e3; const B0 = BIN[0], B1 = BIN[BIN.length - 1];
export const CITY: P[] = [[B0[0] - 6, B0[1] + 6], [-1290, 260], [-1330, -120], [-1250, -520], [-1010, -900], [-560, -1160], [60, -1230], [640, -1120], [1060, -820], [1290, -380], [1330, 60], [1180, 360], [B1[0] + 6, B1[1] + 6], ...BIN.slice().reverse().slice(1)];
const cityF = new Field(-2200, -2000, 2200, 1100, 40, (x, z) => sdPoly(CITY, x, z)); export const cityD = (x: number, z: number): number => x < -2200 || x > 2200 || z < -2000 || z > 1100 ? 1e4 : cityF.at(x, z);
/** 单独做的几块地：海军指挥部、球场（668 是安置营地）、镇中心的广场 */
export const LOT = { hq: plot(722, -652, 92, 82, .13), field: plot(-560, -520, 84, 62, .06), square: plot(-104, -66, 46, 36, .02) } as const, OUT = { camp: plot(1660, 80, 190, 140, .3), fuel: plot(1910, 830, 130, 92, 1.1), jail: plot(-2830, 2010, 88, 66, .7), power: plot(-1810, 1060, 78, 96, .4) } as const;
/** 湾口东边小山上的军用广播塔、山北坡的两个大坑（中心和半径） */ export const MAST: P = [2420, 1080], PITS: [number, number, number][] = [[-430, -4180, 96], [210, -4060, 74]];
export const MAIN: P[] = curve([[-90, 240], [-104, 60], [-60, -180], [-30, -460], [-90, -760], [-60, -1040], [-90, -1350]], 60), UP: P[] = curve([[-1700, -260], [-900, -214], [-200, -262], [420, -300], [1000, -230], [1700, -190]], 60);
export const STAGES = [1, T.done, T.late], SIZE = [1010, 1120, 1290], FARMS = 150; export const grown = (ch: number): number => { let r = SIZE[0]; STAGES.forEach((c, i) => { if (ch >= c) r = SIZE[i]; }); return r; };
export const ordAt = (x: number, z: number): number => Math.max(5, Math.hypot(Math.max(0, 180 - z) * .92, Math.max(0, Math.abs(x + 60) - 160) * .86) + 120 * wn(x, z, 460, 71) + 40 * wn(x, z, 140, 72));
const ordF = new Field(-2200, -2000, 2200, 1100, 40, ordAt); export const townD = (x: number, z: number, ch: number): number => { const c = cityD(x, z); return c > 2e3 ? c : Math.max(c, (ordF.at(x, z) - grown(ch) - 30) * 1.1); };
/** 街顺着湾弯：几条和海堤平行的弧，巷子从岸边往坡上散开 */
const at = (u: number): { q: P; n: P } => { const i = Math.max(0, Math.min(BIN.length - 1, Math.round(u * (BIN.length - 1)))), a = BIN[Math.max(0, i - 1)], b = BIN[Math.min(BIN.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { q: BIN[i], n: [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] }; };
const arc = (d: number): P[] => curve(Array.from({ length: 15 }, (_, i): P => { const { q, n } = at(i / 14), w = 14 * wn(q[0], d, 260, 76); return [q[0] + n[0] * (d + w), q[1] + n[1] * (d + w)]; }), 50), lane = (u: number, len: number, bend: number): P[] => { const { q, n } = at(u); return curve([[q[0] - n[0] * 40, q[1] - n[1] * 40], q, [q[0] + n[0] * len * .5 - n[1] * bend, q[1] + n[1] * len * .5 + n[0] * bend], [q[0] + n[0] * len, q[1] + n[1] * len]], 46); };
const GRID: [P[], number][] = [[MAIN, 7], [UP, 6.5], [arc(200), 5], [lane(.24, 1500, 26), 5], [lane(.78, 1500, -30), 5], [line([-1700, -620], [-560, -676], [60, -640], [1700, -760]), 5], [lane(.1, 1300, 18), 4], [lane(.92, 1200, -20), 4], [line([-1500, -960], [0, -930], [1500, -980]), 4], [line([818, -300], [838, -1100]), 4], [line([360, -548], [1300, -566]), 4], [arc(100), 3], [lane(.38, 420, 12), 3], [lane(.64, 460, -14), 3]];
export const net = netOf({ CITY, GRID, SHUT: Object.values(LOT), seed: 722, max: SIZE[2] + 400, min: 260, ordAt, size: (x, z) => ordAt(x, z) > SIZE[2] + 40 ? 15000 : (binD(x, z) < 230 ? 4200 : 9000) * (1 + .4 * wn(x, z, 230, 77)), wide: a => a > 1.6e4 ? 3.2 : a > 7000 ? 2.4 : 1.8 });
const mainP = new Path([MAIN, UP], 700); export const mainD = (x: number, z: number): number => mainP.near(x, z)?.d ?? 1e3;
/** 海边和主街是店铺，西头靠工厂是工人的排屋和仓库，中间和东边是海军家属的板楼，坡上是带院子的平房 */
export function kindOf(l: Lot): Kind { const [x, z] = l.c, r = (l.seed * 5923 % 997) / 997, q = (l.seed * 7919 % 991) / 991, m = mainD(x, z), b = binD(x, z); if (r < .036) return 'park'; if (q < .036 && l.A > 3800) return 'civic'; if (x < -900 && z > -300) return r < .3 ? 'ware' : 'row'; if (b < 110) return r < .62 ? 'arcade' : 'row'; if (m < 52) return r < .22 ? 'office' : 'arcade'; if (z < -760) return r < .2 ? 'slab' : 'garden'; if (x > 160) return r < .56 ? 'slab' : r < .8 ? 'row' : 'garden'; return r < .3 ? 'slab' : r < .68 ? 'row' : 'garden'; }
/** 岛上的路：西岸到潜艇工厂和监狱，东岸到军港、油库和广播塔，环岛的沿海路 */
export const WEST: P[] = curve([[B0[0], B0[1]], [-1290, 440], [-1520, 620], [-1760, 860], [-1850, 1280], [-2050, 1660], [-2300, 1810], [-2560, 1880], [-2766, 1932]], 50), EAST: P[] = curve([[B1[0], B1[1]], [1040, 470], [1260, 640], [1450, 960], [1640, 1330], [1900, 1540], [2300, 1700], [2900, 1700]], 50), HILL: P[] = curve([[1450, 960], [1680, 800], [2040, 700], [2320, 820], [2400, 1010]], 40), CAMPR: P[] = curve([[1330, 60], [1450, 90]], 30), HQR: P[] = [[1300, -210], [1460, -60]];
const inner = OUTER.map(([x, z]): P => { const l = Math.hypot(x, z + 700) || 1; return [x - x / l * 260, z - (z + 700) / l * 260]; }); export const RING: P[] = curve([[2900, 1700], ...inner.slice(0, 11)], 80), RINGW: P[] = curve([...inner.slice(-9, -1), [-3060, 1600], [-2600, 1690], [-2300, 1810]], 80);
const roads = [WEST, EAST, HILL, CAMPR, HQR, RING, RINGW], rp = new Path(roads, 260); export const roadD = (x: number, z: number): number => rp.near(x, z)?.d ?? 1e3; const R = (id: string, p: P[], hw: number, cls: RoadCls): Line => road(id, p, hw, cls, { ruin: 0, through: true, lamps: false });
export const LINES: Line[] = [R('bin', BIN, 6, RoadCls.St), R('west', WEST, 3.6, RoadCls.St), R('east', EAST, 3.6, RoadCls.St), R('hill', HILL, 2.6, RoadCls.New), R('campr', CAMPR, 3.4, RoadCls.St), R('ring', RING, 3, RoadCls.New), R('ringw', RINGW, 3, RoadCls.New)];
export const GROVES: { p: P[]; k: 'coco' | 'banana' | 'veg' | 'cane' | 'mango' }[] = [{ p: [[-1560, -300], [-1420, 160], [-1700, 330], [-1960, 60], [-1880, -260]], k: 'veg' }, { p: [[2860, 900], [3300, 1300], [3700, 900], [3560, 420], [2980, 420]], k: 'coco' }, { p: [[1500, -560], [1960, -360], [2160, -760], [1760, -1060], [1420, -900]], k: 'banana' }];
const near1 = (l: typeof GROVES) => (x: number, z: number): number => { let d = 1e4; for (const g of l) { const c = g.p[0]; if (Math.abs(x - c[0]) + Math.abs(z - c[1]) < 2600) d = Math.min(d, sdPoly(g.p, x, z)); } return d; };
export const woodD = near1(GROVES.filter(g => g.k !== 'veg' && g.k !== 'cane')), groveD = near1(GROVES);
void shore;
