// 沙洲岛的总体布局：南岸的城（民宅、码头、总督府、军营），城东郊外的罐头厂，东边矮丘上后来的雷达站和导弹发射架，北岸联盟登陆的滩头。坐标系 ll:112.0,10.6，米，x 向东、z 向南，原点在城区正中。
// 写到的：七万人，地势平，四周是很宽的金黄沙滩，留着热带林子（762）；民宅和码头在南岸，总督府、军营，郊外有罐头厂（762、763）；761–764 打仗，北岸挖了滩头阵地，南边浅滩挨舰炮，城边空地有弹坑，公路炸断几段；764 以后有雷达站和导弹发射架，海底电缆和淡水管道接通。其余是推测。
import { Field, Path, curve, sdPoly, type P } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { line, netOf, plot } from '../nanhai/net.ts';
import { segsOf } from '../nanhai/coast.ts';
import { frontOf, type Quay } from '../nanhai/ground.ts';
import type { Kind, Lot } from '../beidao/plan.ts';
import { COAST, SITE, shore } from './isle.ts';

export { SITE }; export const BOX: [number, number, number, number] = [-6900, -17000, 7300, 3000];
/** 章号：警卫队起义（761）、联盟登陆和围城（762）、投降以后（764）、重建（781）、修好（804）、长大（推测 1043） */
export const T = { rise: 761, war: 762, calm: 764, build: 781, done: 804, late: 1043 } as const;
/** 货运码头：一条直岸，前沿水深十米 */
export const PORT: Quay = { f: frontOf([840, 1078], [1660, 1236]), back: 158, y: 3.4, deep: 9.5 }, WALL_Y = 3;
/** 砌了海堤的一段岸线，西边和东边是沙滩 */
const near = COAST.filter(q => q[1] > 400 && Math.abs(q[0]) < 5200), S0 = near.slice().sort((a, b) => a[0] - b[0]); export const SHORE: P[] = S0;
export const SEG = segsOf(SHORE, 20, (x) => x > -1500 && x < 800); const wallP = new Path([SEG.map((q): P => [q.x, q.z])], 300); export const wallD = (x: number, z: number): number => wallP.near(x, z)?.d ?? 1e3;
/** 海滨大道：海堤里面三十五米 */
export const BIN: P[] = curve([...SEG.filter((_, i) => i % 5 === 0 || i === SEG.length - 1).map((q): P => [q.x + Math.sin(q.a) * 36, q.z - Math.cos(q.a) * 36]), [850, 800], [1120, 838], [1420, 896], [1720, 966]], 50); const binP = new Path([BIN], 700); export const binD = (x: number, z: number): number => binP.near(x, z)?.d ?? 1e3;
export const CITY: P[] = [[BIN[0][0] - 8, BIN[0][1] + 8], [-1760, 560], [-1980, 120], [-2060, -420], [-1880, -900], [-1420, -1290], [-700, -1500], [200, -1540], [980, -1380], [1560, -980], [1960, -420], [2060, 180], [1960, 700], ...BIN.slice().reverse()];
const cityF = new Field(-3200, -2800, 3400, 1700, 50, (x, z) => sdPoly(CITY, x, z)); export const cityD = (x: number, z: number): number => x < -3200 || x > 3400 || z < -2800 || z > 1700 ? 1e4 : cityF.at(x, z);
/** 单独做的几块地：总督府和它前面的广场、军营、油库和电厂、体育场（帐篷营地） */
export const LOT = { gov: plot(-190, -752, 100, 78, .03), square: plot(-187, -604, 76, 54, .03), camp: plot(-1520, -640, 250, 190, .1), power: plot(1690, 560, 150, 110, .19) } as const, OUT = { cannery: plot(2830, 1010, 126, 84, .42), radar: plot(3640, -260, 110, 84, -.3), missile: plot(3060, -900, 120, 74, .25), strip: plot(-3700, -520, 560, 70, -.2) } as const;
/** 主街从码头直上总督府 */ export const MAIN: P[] = line([-130, 960], [-186, -470]), CROSS: P[] = line([-2300, 90], [2400, 170]), EASTST: P[] = line([700, 960], [640, -1700]);
export const STAGES = [1, T.done, T.late], SIZE = [1420, 1600, 1880], FARMS = 420; export const grown = (ch: number): number => { let r = SIZE[0]; STAGES.forEach((c, i) => { if (ch >= c) r = SIZE[i]; }); return r; };
export const ordAt = (x: number, z: number): number => Math.max(5, Math.hypot(Math.max(0, 700 - z) * .82, Math.max(0, Math.abs(x + 40) - 180) * .92) + 150 * wn(x, z, 620, 71) + 46 * wn(x, z, 170, 72));
const ordF = new Field(-3200, -2800, 3400, 1700, 50, ordAt); export const townD = (x: number, z: number, ch: number): number => { const c = cityD(x, z); return c > 2e3 ? c : Math.max(c, (ordF.at(x, z) - grown(ch) - 40) * 1.1); };
/** 和海滨大道平行的街，离岸越远弯得越少；各处稍微有点弯 */
const arc = (d: number, k: number): P[] => curve(Array.from({ length: 13 }, (_, i): P => { const x = -2700 + i * 440, q = binZ(x); return [x, q * k + (850 - d) * 1 - 850 * k + 26 * wn(x, d, 620, 79)]; }), 90), binZ = (x: number): number => { const b = BIN; if (x <= b[0][0]) return b[0][1] + (b[0][0] - x) * .12; for (let i = 0; i + 1 < b.length; i++) if (x <= b[i + 1][0]) return b[i][1] + (b[i + 1][1] - b[i][1]) * (x - b[i][0]) / (b[i + 1][0] - b[i][0]); return b[b.length - 1][1] + (x - b[b.length - 1][0]) * .2; };
const lane = (x0: number, x1: number, bend: number): P[] => curve([[x0, 1150], [x0, 860], [(x0 + x1) / 2 + bend, 0], [x1, -1100], [x1, -1750]], 90);
const GRID: [P[], number][] = [[MAIN, 9], [arc(330, .8), 7], [CROSS, 8], [lane(700, 860, -30), 7], [arc(1240, .3), 6], [lane(-900, -1080, 24), 6], [lane(1290, 1480, -30), 5], [arc(1760, .1), 5], [lane(-520, -600, 20), 4], [lane(290, 330, 22), 4], [lane(-1300, -1560, 30), 4], [arc(560, .6), 3.4], [arc(990, .4), 3.4], [line([-300, -330], [-304, -1000]), 4], [line([-78, -330], [-74, -1000]), 4], [line([-420, -664], [60, -664]), 4], [line([-420, -844], [60, -844]), 4], [line([-190, -900], [-190, -1700]), 4]];
export const net = netOf({ CITY, GRID, SHUT: Object.values(LOT), seed: 762, max: SIZE[2] + 500, min: 320, ordAt, size: (x, z) => ordAt(x, z) > SIZE[2] + 40 ? 24000 : (binD(x, z) < 330 ? 7200 : 13500) * (1 + .35 * wn(x, z, 260, 77)), wide: a => a > 2e4 ? 3.4 : a > 9000 ? 2.6 : 1.9 });
const mainP = new Path([MAIN, CROSS], 700); export const mainD = (x: number, z: number): number => mainP.near(x, z)?.d ?? 1e3;
/** 海边和主街是骑楼，港口后面是仓库和工人的排屋，中间几片板楼，往外是带院子的平房 */
export function kindOf(l: Lot): Kind { const [x, z] = l.c, r = (l.seed * 5923 % 997) / 997, q = (l.seed * 7919 % 991) / 991, m = mainD(x, z), b = binD(x, z); if (r < .032) return 'park'; if (q < .035 && l.A > 4600) return 'civic'; if (x > 780 && z > 420) return r < .46 ? 'ware' : 'row'; if (b < 120) return r < .72 ? 'arcade' : 'row'; if (m < 60) return r < .2 ? 'office' : 'arcade'; if (l.ord < 760) return r < .3 ? 'slab' : r < .74 ? 'row' : 'garden'; if (l.ord < 1240) return r < .22 ? 'slab' : r < .5 ? 'row' : 'garden'; return r < .16 ? 'row' : 'garden'; }
/** 舰炮砸过的一片：城的东南角和城东海边的空地，多半是空地（762、763） */
const HIT: P[] = [[1330, 830], [1500, 500], [1880, 260], [2080, 20], [2420, 160], [2720, 620], [2520, 1180], [2120, 1330], [1780, 1290], [1500, 1180]]; const hitF = new Field(900, -400, 3200, 1700, 40, (x, z) => sdPoly(HIT, x, z) + 40 * wn(x, z, 190, 78)); export const hitD = (x: number, z: number): number => x < 900 || x > 3200 || z < -400 || z > 1700 ? 1e4 : hitF.at(x, z);
/** 岛上的路：环岛的沿海路、上北岸的公路、去罐头厂和雷达站的路 */
export const EAST: P[] = curve([[1720, 966], [2020, 1120], [2420, 1130], [2700, 1180], [3180, 1500], [3900, 1950], [4650, 2080], [5700, 1880], [6700, 1360]], 60), WEST: P[] = curve([[BIN[0][0], BIN[0][1]], [-1900, 890], [-2300, 960], [-2790, 1120], [-3300, 1180], [-4000, 1500], [-4760, 1800], [-5600, 1640], [-6500, 1000]], 60), NORTH: P[] = curve([[-190, -1500], [-240, -2100], [180, -3100], [-160, -4300], [260, -5500], [620, -6900], [260, -8300], [-420, -9700], [-760, -11200], [-700, -12800], [-820, -14300], [-900, -15000]], 80), HILL: P[] = curve([[2060, 100], [2560, -60], [2980, -260], [3280, -160], [3560, -340]], 50), PADR: P[] = curve([[2980, -260], [3080, -560], [3040, -820]], 40), AIR: P[] = curve([[-2060, 60], [-2700, -140], [-3200, -420]], 50), CANR: P[] = curve([[2420, 1130], [2640, 1120], [2700, 1080]], 30);
const roads = [EAST, WEST, NORTH, HILL, PADR, AIR, CANR], rp = new Path(roads, 260); export const roadD = (x: number, z: number): number => rp.near(x, z)?.d ?? 1e3;
const R = (id: string, p: P[], hw: number, cls: RoadCls, lamps = false): Line => road(id, p, hw, cls, { ruin: 0, through: true, lamps });
export const LINES: Line[] = [R('bin', BIN, 7, RoadCls.Art), R('east', EAST, 3.6, RoadCls.St), R('west', WEST, 3.6, RoadCls.St), R('north', NORTH, 3.8, RoadCls.St), R('hill', HILL, 2.6, RoadCls.New), R('padr', PADR, 2.6, RoadCls.New), R('air', AIR, 3, RoadCls.New), R('canr', CANR, 3, RoadCls.New)];
/** 公路被炸断的几段 */ export const CUTS: P[] = [[2300, 1132], [3060, 1430], [-2060, 912], [-120, -4180], [440, -6250], [-690, -12000]];
/** 城外的种植园：椰林、甘蔗、香蕉、菜地 */
export const GROVES: { p: P[]; k: 'coco' | 'banana' | 'veg' | 'cane' | 'mango' }[] = [{ p: [[-2240, 260], [-2160, 760], [-2620, 830], [-2560, 240]], k: 'veg' }, { p: [[-1700, -1700], [-700, -1960], [-520, -2560], [-1500, -2680], [-2000, -2200]], k: 'cane' }, { p: [[380, -1980], [1300, -1800], [1560, -2420], [760, -2820], [300, -2560]], k: 'coco' }, { p: [[2280, -780], [2700, -640], [2660, -1240], [2160, -1500], [1880, -1180]], k: 'banana' }, { p: [[3260, 780], [3900, 1160], [4220, 760], [3760, 300], [3300, 340]], k: 'coco' }, { p: [[-3440, 500], [-3060, 760], [-3860, 1160], [-4260, 900], [-4000, 460]], k: 'coco' }, { p: [[420, -3180], [1240, -3260], [1180, -3900], [380, -3860]], k: 'mango' }];
const near1 = (l: typeof GROVES) => (x: number, z: number): number => { let d = 1e4; for (const g of l) { const c = g.p[0]; if (Math.abs(x - c[0]) + Math.abs(z - c[1]) < 2600) d = Math.min(d, sdPoly(g.p, x, z)); } return d; };
export const woodD = near1(GROVES.filter(g => g.k !== 'veg' && g.k !== 'cane')), groveD = near1(GROVES);
/** 北岸的滩头：阵地的中心、沿岸半宽 */ export const HEAD = { x: -900, half: 900 } as const;
void shore;
