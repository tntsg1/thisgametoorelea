// 永东市的总体布局：水系、外缘、分片、道路、铁路、手工场地。坐标 ll:117.55,31.95，米，x 向东、z 向南。
// 书里写到的只有几件事：像死城、聚居地空了、履带印从旁边经过（260），有母巢、黏菌装成幸存者设埋伏（363、632）。
// 城市的大小、街道、分片和每处场地的位置都是推测，按真实地形和常理排。完整说明见 docs/cloud/永东市-规划.md。
import { clamp, noise2, smooth } from '../../../../shared/noise.ts';
import { Field, Path, curve, offsetLine, sdPoly, thin, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { RUTS } from '../../../../shared/pioneer.ts';
import { dem } from './dem.ts';
import { POOL, SITE, WEIR, river as course } from './river.ts';
export { SITE };
export const BOX: [number, number, number, number] = [-8400, -8000, 8400, 8000];

// ───────── 时间 ─────────
/** 埋伏：企业远行队突围（363）。别的东西全程都在 */
export const T = { ambush: 363 } as const;

// ───────── 水 ─────────
export interface Shore { /** 离水边（米），水里是负数 */ d: number; lv: number; hw: number }
export const RIVER = course();
const riv = new Path([RIVER.p], 900, RIVER.lv), rivW = new Path([RIVER.p], 900, RIVER.hw);
export function riverAt(x: number, z: number): Shore | undefined { const a = riv.near(x, z); if (!a) return; const hw = rivW.near(x, z)!.v; return { d: a.d - hw - (a.d < 260 && hw < 44 ? hw * .1 * wn(x, z, 90, 31) + 1.4 * wn(x, z, 26, 32) : 0), lv: a.v, hw }; }
/** 小溪的水位：顺流一路取最低的地面再往下挖一点，到汇入处和干流接平 */
function stream(c: P[], cut: number, end: number, h0: number, h1: number, step = 60) { const p = curve(c, step), lv: number[] = [], hw: number[] = []; let m = 1e9; p.forEach((q, i) => { m = Math.min(m, dem(q[0], q[1]) - cut); lv.push(Math.max(m, end)); hw.push(h0 + (h1 - h0) * i / (p.length - 1)); }); return { p, lv, hw }; }
/** 港池：从河里往北岸挖进去的一条（推测）。四角按顺时针 */
export const DOCK: P[] = [[4752, -2140], [4672, -2190], [4400, -2515], [4490, -2590]];
/** 城中湖：小溪头上筑坝蓄起来的公园湖（推测） */
export const LAKE: P[] = curve([[420, 1010], [560, 900], [800, 880], [980, 960], [1180, 930], [1330, 1030], [1370, 1190], [1230, 1330], [1010, 1310], [860, 1400], [640, 1390], [470, 1260], [520, 1130]], 40, true), LAKE_Y = 34.6;
/** 四条小溪：北溪进港池，南溪从湖里流进老城再入河，西溪沿城西的低地向南，东溪从东南坡下来 */
export const CREEKS = [
  { id: 'bei', ...stream([[-1750, -7600], [-1500, -6700], [-1000, -6150], [-250, -5980], [500, -5720], [920, -5350], [1150, -4800], [1700, -4480], [2150, -4330], [2720, -3780], [3280, -3280], [3760, -2960], [4180, -2790], [4440, -2550]], 1.7, POOL, 3, 8) },
  { id: 'nan', ...stream([[1350, 1200], [1560, 1330], [1830, 1330], [2110, 1180], [2370, 860], [2560, 560], [2690, 380]], 2.2, 30.4, 6, 7) },
  { id: 'xi', ...stream([[-5450, -1500], [-5560, -700], [-5180, 200], [-4960, 1000], [-5080, 1850], [-5330, 2700], [-5360, 3900], [-5540, 4900], [-5260, 5700], [-5430, 6700], [-5600, 7900]], 1.5, 18, 3, 9) },
  { id: 'dong', ...stream([[7500, 2100], [7250, 1300], [7050, 700], [6560, 60], [6240, -650], [6280, -1500], [6330, -2350], [6120, -2830], [5960, -3040]], 1.6, POOL, 2.4, 5) },
];
const crk = CREEKS.map(c => ({ v: new Path([c.p], 420, c.lv), w: new Path([c.p], 420, c.hw) }));
export function creekAt(x: number, z: number): Shore | undefined { let o: Shore | undefined; for (const c of crk) { const a = c.v.near(x, z); if (!a) continue; const hw = c.w.near(x, z)!.v, d = a.d - hw - (a.d < 60 ? .8 * wn(x, z, 24, 33) : 0); if (!o || d < o.d) o = { d, lv: a.v, hw }; } return o; }
const lakeF = new Field(-200, 300, 2000, 2000, 20, (x, z) => sdPoly(LAKE, x, z)), dockF = new Field(3900, -3100, 5200, -1700, 15, (x, z) => sdPoly(DOCK, x, z));
/** 离湖岸多远；城外的水塘也算湖：路和楼都绕开 */
export const lakeAt = (x: number, z: number) => x > -200 && x < 2000 && z > 300 && z < 2000 ? lakeF.at(x, z) + 3 * wn(x, z, 60, 34) : 1e4;
export const dockAt = (x: number, z: number) => x > 3900 && x < 5200 && z > -3100 && z < -1700 ? dockF.at(x, z) : 1e4;
/** 江淮丘陵的水塘：城外每六百来米见方约有一口，长圆不一，两百年没清淤，一半变成芦苇荡 */
interface Pond { x: number; z: number; R: number; c: number; s: number; k: number }
const PS = 640, ponds = new Map<number, Pond | null>();
const pond = (u: number, v: number): Pond | null => { const key = u * 4096 + v; let o = ponds.get(key); if (o !== undefined) return o; o = null; const k = hash(u, v); if (k <= .58) { const x = (u + .2 + .6 * hash(u + 7, v)) * PS, z = (v + .2 + .6 * hash(u, v + 7)) * PS, R = 18 + 46 * hash(u + 3, v + 5) ** 1.6; if (outAt(x, z) > 260 && linkAt(x, z) > R * 1.6 + 34 && trackAt(x, z) > R * 1.6 + 40 && (riverAt(x, z)?.d ?? 999) > R * 1.6 + 60 && (creekAt(x, z)?.d ?? 999) > R * 1.6 + 24) { const t = hash(v, u) * 3.14; o = { x, z, R, c: Math.cos(t), s: Math.sin(t), k: k / .58 }; } } ponds.set(key, o); return o; };
/** 离塘边多远（只在二百来米以内有值）、水位、长芦苇的程度 */
export function pondAt(x: number, z: number): { d: number; k: number; y: number } | undefined {
  const i = Math.floor(x / PS), j = Math.floor(z / PS); let b = 200, q: Pond | null = null; for (let u = i - 1; u < i + 2; u++) for (let v = j - 1; v < j + 2; v++) { const p = pond(u, v); if (!p) continue; const dx = x - p.x, dz = z - p.z, d = Math.hypot((dx * p.c + dz * p.s) / 1.5, dz * p.c - dx * p.s) - p.R * (1 + .3 * wn(x, z, 70, 35)); if (d < b) { b = d; q = p; } } return q ? { d: b, k: q.k, y: dem(q.x, q.z) - 1.1 } : undefined;
}
export const hash = (i: number, j: number) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };

// ───────── 外缘和分片 ─────────
/** 建成区外缘：东西约十三公里、南北约十一公里。西边顺铁路和大街伸出去一条，东北顺河和铁路是工厂和港口，南边两条顺出城的路 */
export const OUT: P[] = curve([[-2800, -6300], [-1800, -6750], [-1000, -6050], [-250, -5150], [700, -4850], [1700, -5050], [2700, -5550], [3900, -6000], [5300, -6300], [6200, -5700], [6600, -4900], [6750, -4200], [6300, -3500], [6350, -2700], [6850, -1900], [6500, -1000], [6250, -100], [6150, 900], [5500, 1650], [4950, 2450], [4350, 2250], [3850, 2050], [3250, 1920], [2800, 2080], [2500, 2700], [2250, 3250], [1650, 3500], [950, 3850], [350, 4500], [-450, 4800], [-1150, 4550], [-1850, 3850], [-2600, 3900], [-3300, 4550], [-4050, 4250], [-4350, 3300], [-4650, 2650], [-4750, 1700], [-5500, 1150], [-6350, 750], [-6750, -200], [-6350, -1050], [-6650, -1950], [-6050, -2700], [-5050, -3150], [-4100, -3600], [-3750, -4400], [-3500, -5450]], 160, true);
/** 完全归规划管的范围 */
export const LAND: P[] = [[-7600, -3300], [-6300, -4300], [-5000, -5100], [-4700, -6600], [-2800, -7400], [-900, -7300], [700, -6500], [2500, -7000], [5200, -7300], [7000, -6900], [7600, -5400], [7500, -3000], [7600, -1200], [7400, 600], [7500, 2300], [7500, 4200], [6900, 6100], [5400, 7100], [3000, 7100], [0, 7100], [-3000, 7000], [-5500, 6500], [-7200, 5100], [-7600, 3000], [-7500, 0]];
const land = new Field(BOX[0] - 200, BOX[1] - 200, BOX[2] + 200, BOX[3] + 200, 100, (x, z) => sdPoly(LAND, x, z)), outer = new Field(BOX[0] - 600, BOX[1], BOX[2] + 200, BOX[3], 80, (x, z) => sdPoly(OUT, x, z));
/** 1 = 按规划。规划地面就是真实高程，过渡带不用很宽 */
export const weightAt = (x: number, z: number) => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return e <= 6 ? 0 : (1 - smooth(-60, 520, land.at(x, z) + 120 * wn(x, z, 620, 21))) * smooth(6, 90, e); };
/** 建成区往外为正（米），边界进进退退 */
export const outAt = (x: number, z: number) => outer.at(x, z) + 210 * wn(x, z, 950, 22) + 70 * wn(x, z, 320, 23);
export type Ward = 'core' | 'old' | 'sub' | 'north' | 'works' | 'port' | 'east' | 'power' | 'south' | 'mill' | 'none';
export const NAMES: Record<Ward, string> = { core: '主城', old: '老城', sub: '副中心', north: '城北住宅', works: '东北工业区', port: '港口', east: '河东新区', power: '电厂和料场', south: '南城', mill: '西南旧厂区', none: '' };
const bank = new Path([RIVER.p], 9000, undefined, 2048);
/** 河的哪一边：正数是东岸 */
export function side(x: number, z: number): number { const q = bank.near(x, z); if (!q) return -1; const a = bank.a[q.i], b = bank.b[q.i]; return (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) > 0 ? q.d : -q.d; }
const line = (p: P[], x: number) => { for (let i = 0; i + 1 < p.length; i++) if (x <= p[i + 1][0] || i === p.length - 2) { const [a, b] = [p[i], p[i + 1]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return 0; };
/** 铁路主线：从西边低地沿分水岭北坡过城，再顺河谷去东北 */
export const RAILWAY: P[] = [[-8300, -1900], [-6800, -2280], [-5200, -2800], [-3800, -3050], [-2400, -2960], [-900, -2780], [500, -2820], [1900, -2990], [3100, -3360], [4300, -4010], [5600, -4720], [7000, -5360], [8300, -5800]];
/** 片区的分界是河、铁路、高架和大路，外加一点弯曲 */
export function ward(x: number, z: number): Ward {
  if (outAt(x, z) > 0) return 'none'; const u = x + 70 * wn(x, z, 600, 24), v = z + 70 * wn(x, z, 600, 25);
  if (side(x, z) > 0) return v < -950 ? 'power' : 'east'; const r = line(RAILWAY, u); if (v < r) return u > 1850 ? 'works' : 'north';
  if (u > 2700 && v < -1100 || u > 2000 && v < -1900) return v < r + 330 ? 'works' : 'port'; if (u < -2450) return v > 950 ? 'mill' : 'sub'; if (u > 1290 && v > -1280 && v < 1660) return 'old'; return v > 1560 + u * .1 ? 'south' : 'core';
}

// ───────── 道路 ─────────
const A = RoadCls.Art, S = RoadCls.St, seg = (a: number, b: number, d: number): P[] => { const p = RIVER.p.map((q, i): [P, number] => [q, i]).filter(([q]) => q[1] < a && q[1] > b && q[0] < 4400).map(([q]) => q); return thin(offsetLine(p, d), 2); };
/** 各片自己的朝向：u 沿片区的东西街，v 沿南北街。主城顺着火车站到湖边的轴线，副中心顺着铁路，河东顺着河岸，城北两半各随铁路两头，南城从湖边往外张开（推测） */
const fr = (ox: number, oz: number, t: number) => { const c = Math.cos(t), q = Math.sin(t); return (...p: P[]): P[] => p.map(([u, v]) => [Math.round(ox + u * c - v * q), Math.round(oz + u * q + v * c)]); };
export const CORE = fr(-780, -700, -.16), SUB = fr(-4300, -1250, -.27), EAST = fr(4480, -200, .3), NW = fr(-1900, -4600, .2), NE = fr(400, -4100, -.17), SOUTH = fr(-300, 2400, .16), MILL = fr(-3900, 2700, -.34);
/** 名字是推测，走向按河、铁路和地势定 */
export const LINES: Line[] = [
  road('dajie', [[-8300, -1150], [-7000, -940], [-5700, -610], [-4400, -330], [-3300, -90], [-2420, 80], [-1540, 170], [-652, 90], [394, -80], [1390, -205], [2060, -190], [2790, -80], [3500, 90], [4400, 400], [5300, 540], [6600, 800], [8200, 1150]], 14, A, { ruin: .5, through: true }),
  road('zhan', [...CORE([0, -1790], [0, -1250], [0, -640], [0, 0], [0, 800], [40, 1560]), [-330, 1780], [-420, 2900], [-680, 4100], [-800, 5000], [-820, 5960]], 14, A, { ruin: .5, through: true }),
  road('zhongshan', [...SUB([-2150, -430], [-1350, -480], [-650, -480], [120, -480], [900, -450]), ...CORE([-1640, -930], [-820, -640], [0, -640], [1060, -640], [2060, -640]), [1950, -1560], [2650, -1330], [3250, -1050], [3900, -940], [4500, -890], [5300, -880], [6500, -1250], [8200, -1500]], 12, A, { ruin: .5, through: true }),
  road('gang', [[1950, -1560], [2650, -1880], [3300, -2380], [3900, -2990], [4500, -3330], [5350, -3860], [6300, -4450], [7400, -4950], [8200, -5250]], 12, A, { ruin: .55 }),
  road('beicheng', [[-5300, -3380], [-4200, -3520], [-3300, -3640], [-2250, -3780], [-1080, -3700], [100, -3800], [1300, -4050], [2050, -4300], [3000, -4650], [4600, -5350], [6200, -6050], [7400, -6650]], 11, A, { ruin: .55 }),
  road('beijie', [[-1140, -3020], [-1080, -3700], [-760, -4700], [-820, -5700], [-1150, -6800], [-1200, -7850]], 10, A, { ruin: .55 }),
  road('jie', [[1760, 1690], [1610, 1000], ...CORE([2060, 1150], [2060, 510], [2060, -330], [2060, -640], [2060, -1250]), [1380, -2250], [1800, -2950], [2050, -4300], [2480, -5300], [2600, -6500], [2500, -7800]], 11, A, { ruin: .5 }),
  road('xihuan', [[-3950, -4650], [-3990, -3500], ...SUB([120, -1420], [120, -480], [120, 60]), [-4120, -330], [-3900, 600], [-3760, 1500], [-3560, 2250], [-3300, 3300], [-3350, 4300], [-3500, 5650]], 10, A, { ruin: .55 }),
  road('nan', [[-6000, 1700], [-4700, 1960], [-3560, 2250], [-2600, 2260], [-1500, 2040], [-330, 1780], [700, 2110], [1700, 2330], [2450, 2330], [3040, 2400]], 10, A, { ruin: .55 }),
  road('hedong', [[5080, -1500], [4760, -890], ...EAST([0, 0], [-20, 700], [60, 1400], [420, 2200]), [4640, 3100], [4900, 4600], [5250, 6350]], 11, A, { ruin: .55 }),
  // 高架：南北一条沿分水岭，东西一条从湖南边过河
  road('ring_ns', [[-1700, -7900], [-2050, -6200], [-2250, -4900], [-2350, -3700], [-2450, -2500], [-2480, -1500], [-2430, 80], [-2400, 900], [-2480, 1800], [-2750, 2900], [-2900, 3900], [-2950, 4650]], 13, RoadCls.Exp, { ruin: .55 }),
  road('ring_ew', [[-2420, 1130], [-1500, 1320], [-420, 1500], [600, 1640], [1450, 1710], [2500, 1650], [3700, 1520], [4700, 1430], [5700, 1580], [7000, 1750], [8300, 1800]], 13, RoadCls.Exp, { ruin: .55 }),
  road('lianjie', [[-2950, 4650], [-2960, 5250], [-2900, 5900]], 12, RoadCls.Hwy, { ruin: .6 }),
  road('gaosu', [[-8300, 3000], [-7000, 3800], [-5700, 4850], [-4300, 5600], [-2900, 5900], [-700, 5970], [1500, 5930], [3400, 6000], [5250, 6350], [6900, 6900], [7900, 7300]], 14, RoadCls.Hwy, { ruin: .6 }),
  // 沿河两岸
  road('heyan', seg(1950, -1000, -76), 6.5, S, { ruin: .5 }), road('heyan2', seg(1900, -1500, 82), 6.5, S, { ruin: .5 }),
  // 主城
  ...([['c1', ...CORE([-820, -1760], [-820, -640], [-820, 100], [-830, 880]), [-1450, 700], [-1380, 1330], [-1420, 2040], [-1200, 3000], [-1080, 4250]], ['c2', ...CORE([1060, -1640], [1060, -640], [1060, 330], [1060, 800]), [500, 420], [470, 860]], ['c3', ...CORE([-1680, 40], [-820, 100], [0, 0])], ['c5', ...CORE([20, 330], [530, 345], [1060, 330], [2050, 330])], ['c6', ...CORE([-800, -1250], [0, -1250], [1060, -1250], [2050, -1250])], ['c8', [-2410, 620], [-1450, 700], [-500, 600], [480, 420], [1500, 480]],
    // 老城：窄街顺着南溪、河弯和旧城墙根，没有一条是直的
    ['o1', [1290, -760], [1660, -690], [1980, -520], [2320, -470], [2700, -330]], ['o3', [1610, 1000], [1830, 1060], [2060, 960], [2290, 690], [2380, 420], [2560, 180]], ['o4', [2010, -1540], [1900, -1180], [1980, -830], [1980, -520], [2080, -190], [2010, 180], [2130, 520], [2060, 960]], ['o5', [2560, -1330], [2450, -1010], [2390, -720], [2320, -470], [2400, -140], [2310, 160], [2380, 420]], ['o6', [1480, 300], [1720, 350], [2010, 180], [2310, 160], [2560, 60]], ['o7', [1540, 760], [1790, 660], [2130, 520]], ['o10', [1830, 1060], [1900, 1310], [2160, 1480], [2420, 1610]], ['o11', [2060, 960], [2420, 1130], [2700, 1330], [3080, 1460]], ['o12', [2290, 690], [2560, 830], [2800, 1010]], ['o13', [1640, 1210], [1900, 1310], [2420, 1130]], ['o8', [1380, -1190], [1640, -1080], [1900, -1180]], ['o9', [1660, -690], [1720, -430], [1650, -200], [1720, 60], [1720, 350]],
    // 河东
    ['e2', ...EAST([700, -900], [660, 0], [640, 700], [700, 1450])], ['e5', ...EAST([1330, -700], [1290, 0], [1240, 720])], ['e3', ...EAST([-1330, 170], [-700, 90], [0, 0], [660, 0], [1290, 0], [2150, -120])], ['e4', ...EAST([-900, 860], [-20, 700], [640, 700], [1240, 720], [1900, 700])], ['e6', ...EAST([60, 1400], [700, 1450], [1500, 1380])], ['p1', [4500, -890], [5080, -1500], [5700, -1640], [6500, -2150], [7300, -2900]],
    // 南城
    ['s1', [-2030, 2160], ...SOUTH([-1560, 900], [-1420, 1700])], ['s2', [640, 2090], ...SOUTH([1040, 660], [1000, 1330], [1200, 1900])], ['s3', [1700, 2330], ...SOUTH([2080, 520], [2250, 900])], ['s4', [-2820, 3300], [-1930, 3080], [-420, 2900], ...SOUTH([1040, 420], [2060, 330]), [2420, 2500]], ['s5', ...SOUTH([-1500, 1760], [-380, 1690], [480, 1480], [1100, 1220], [2000, 900])],
    // 副中心和西边
    ['w1', ...SUB([-1350, -1300], [-1350, -480], [-1350, 60], [-1350, 900])], ['w7', ...SUB([-650, -1330], [-650, -480], [-650, 60], [-620, 700])], ['w8', ...SUB([900, -1500], [900, -450], [900, 60], [900, 700])], ['w2', ...SUB([-2200, 60], [-1350, 60], [-650, 60], [120, 60], [900, 60], [1700, 90])], ['w9', ...SUB([-2000, -940], [-1350, -930], [-650, -950], [120, -950], [900, -960], [1560, -900])], ['w4', [-6150, 700], [-4900, 420], [-3900, 600], [-3100, 640], [-2410, 620]], ['w5', [-6200, -760], [-5980, 0], [-6150, 700]], ['w3', [-3180, -70], [-3100, 640], [-3240, 1500], [-3560, 2250]],
    ['m1', ...MILL([-700, 260], [0, 200], [600, 420], [1040, 700])], ['m2', ...MILL([-620, 900], [100, 960], [700, 1130])], ['m3', ...MILL([-260, -780], [-200, 230], [-260, 940], [-200, 1500])], ['m4', [-4950, 800], [-4800, 1500], [-4700, 1960]],
    // 城北
    ['n1', ...NW([-1700, 50], [-860, 0], [-330, 30], [600, 30], [1140, 120])], ['n2', ...NW([210, 800], [190, 30], [60, -900], [120, -1750])], ['n4', ...NW([-1500, -830], [-420, -860], [60, -900], [700, -1000], [1080, -1300])], ['n5', ...NW([-1080, 1100], [-1060, 0], [-1000, -1100], [-820, -1900])], ['n3', ...NE([-1240, -550], [-560, -520], [300, -540], [1040, -600], [1700, -560])], ['n6', ...NE([-560, 360], [-560, -520], [-520, -1200]), ], ['n7', ...NE([420, 330], [300, -540], [420, -1100])],
    // 工业区
    ['g1', [3000, -4650], [3250, -3700], [3420, -2470]], ['g2', [4600, -5350], [4480, -4300], [4500, -3330]], ['g3', [5900, -5920], [5620, -4900], [5350, -3860]], ['g4', [2050, -4300], [3130, -4130], [4460, -4420], [5560, -4850], [6500, -5200]]] as [string, ...P[]][]).map(([id, ...p]) => road(id, p, id[0] === 'o' ? 4.6 : id[0] === 'w' || id[0] === 'g' ? 8 : 7, S, { ruin: .52 })),
  // 城外的土路，通到村子（推测）
  road('d1', [[-4300, 3480], [-5000, 3700], [-6200, 3500], [-7300, 3900]], 3, RoadCls.Dirt), road('d2', [[2450, 2330], [2560, 3100], [2300, 4100], [2200, 5000], [1700, 5930]], 3.4, RoadCls.Dirt), road('d3', [[4640, 3100], [5900, 3560], [7000, 3600]], 3, RoadCls.Dirt), road('d4', [[300, -5560], [900, -6200], [1200, -6900]], 3, RoadCls.Dirt), road('d5', [[-3950, -4650], [-4300, -5400], [-4200, -6300]], 3, RoadCls.Dirt), road('d6', [[-6150, 700], [-6700, 1500], [-6900, 2700]], 3, RoadCls.Dirt), road('d7', [[6300, -4450], [7000, -4000], [7400, -3700]], 3, RoadCls.Dirt),
];
export const RAILS: Line[] = [road('rail', RAILWAY, 7, RoadCls.Rail, { ruin: .5 }), road('spur', [[2600, -3190], [3200, -3180], [3750, -3230], [4050, -2960], [4240, -2560]], 4, RoadCls.Rail, { ruin: .5 })];
const lanes = [...LINES.filter(l => l.cls !== RoadCls.Dirt), ...RAILS].map(l => ({ hw: l.hw, path: new Path([l.pts], 130) }));
/** 离大路和铁路边多远 */
export const linkAt = (x: number, z: number) => { let d = 1e4; for (const q of lanes) { const n = q.path.near(x, z); if (n) d = Math.min(d, n.d - q.hw); } return d; };
const exps = new Path(LINES.filter(l => l.cls === RoadCls.Exp).map(l => l.pts), 200); /** 离高架桥中线多远 */ export const expAt = (x: number, z: number) => exps.near(x, z)?.d ?? 1e4;
const rails = new Path(RAILS.map(l => l.pts), 200); export const railAt = (x: number, z: number) => rails.near(x, z)?.d ?? 1e4;

// ───────── 开拓者号的履带印 ─────────
/** 从东边来，在聚居地南边蹚过滁河，擦着南城，压断高速连接线，往西去（260） */
export const TRACK: P[] = curve([[19000, -1700], [15500, -900], [12500, 300], [10400, 1500], [8400, 2450], [6800, 2760], [5200, 3010], [3740, 3340], [2900, 3560], [1700, 4080], [500, 4960], [-900, 5290], [-2950, 5120], [-4600, 4560], [-6300, 4260], [-8400, 4010], [-11500, 3300], [-15000, 2900], [-19000, 1500], [-23000, 900]], 60);
/** 车辙：每道沟的中线离中轴多远（一侧六道，另一侧对称），沟宽。取自图鉴和地图共用的外形数据 */
export const GAUGES: readonly number[] = RUTS.filter(d => d > 0), SHOE = 4, REACH = GAUGES[GAUGES.length - 1];
/** 离最近一道沟的中线多远；d 是离整车中轴的距离 */
export const rutAt = (d: number) => { let q = 1e4; for (const g of GAUGES) q = Math.min(q, Math.abs(d - g)); return q; };
const trk = new Path([TRACK], 160); export const trackAt = (x: number, z: number) => trk.near(x, z)?.d ?? 1e4;

// ───────── 手工场地 ─────────
export interface Lot { id: string; name: string; x: number; z: number; /** 半长、半宽、转角（弧度） */ a: number; b: number; r: number; p: P[] }
const lot = (id: string, name: string, x: number, z: number, a: number, b: number, r = 0): Lot => { const c = Math.cos(r), s = Math.sin(r); return { id, name, x, z, a, b, r, p: ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]) }; };
const inC = (u: number, v: number) => CORE([u, v])[0], inS = (u: number, v: number) => SUB([u, v])[0];
/** 地铁口：两条线，站在大路边上（推测）。母巢沿隧道往外长，所以越靠近枢纽的口菌丝越多 */
export const METRO: { id: string; name: string; x: number; z: number; r: number }[] = ([['m1', '站前', ...inC(26, -1560), 1.41], ['m2', '中山路', ...inC(24, -560), 1.41], ['m3', '大街', ...inC(60, 826), -.16], ['m4', '湖滨', -388, 1180, 1.45], ['m5', '南城', -300, 1840, .3], ['m6', '金桥', -3240, -40, .2], ['m7', '副中心', -4330, -280, .2], ['m8', '北街', -1076, -3829, 1.3], ['m9', '老城', 1420, -170, -.1], ['m10', '河东', 4350, 420, .4]] as [string, string, number, number, number][]).map(([id, name, x, z, r]) => ({ id, name, x, z, r }));
export const LOTS: Lot[] = [
  lot('hive', '体育中心和地铁枢纽（母巢）', ...inC(530, -160), 390, 330, -.16),
  lot('camp', '空掉的聚居地', 3180, 2440, 128, 92, .12),
  lot('station', '永东火车站', -1090, -2760, 260, 190, -.02),
  lot('cbd', '金融街', ...inC(1560, -160), 370, 320, -.16),
  lot('walk', '步行街', ...inC(530, 565), 330, 130, -.16),
  lot('ambush', '远行队突围的路口', -1960, 135, 150, 52, .1),
  lot('bus', '公交总站', ...inC(-1240, -240), 130, 80, -.16),
  lot('hospital', '市人民医院', -1920, 930, 160, 120, .12),
  lot('park', '湖滨公园', 60, 1120, 230, 180, .12),
  lot('drum', '鼓楼和老城集市', 1820, -330, 90, 100, .05),
  lot('port', '永东港', 4260, -2270, 400, 330, -.637),
  lot('weir', '节制闸和船闸', WEIR[0], WEIR[1], 150, 160, -.68),
  lot('power', '热电厂', 5480, -1960, 250, 170, -.62),
  lot('estate', '永宁小区', ...NE([-120, -130])[0], 170, 210, -.17),
  lot('school', '第三中学', -1640, 2560, 130, 170, .1),
  lot('tower', '广播电视塔', -2230, 3560, 90, 80, .1),
  lot('expo', '会展中心和副中心双塔', ...inS(-265, -210), 330, 220, -.27),
  lot('ruts', '压断的高速连接线', -2955, 5130, 130, 90, 0),
  ...METRO.map(m => lot(m.id, m.name + '地铁口', m.x, m.z, 9, 13, m.r)),
];
/** 场地里整平的地块（terrain.ts 用） */
export const PADS: { x: number; z: number; r: number; b: [number, number, number, number]; run: number; y: number }[] = [];
export const lotOf = (id: string) => LOTS.find(q => q.id === id)!;
/** 往地下去的口子：汽车坡道和地铁楼梯。坐标在各自的场地里，沿 da 方向往下走；hw 半宽、len 坡长、dep 深、in 是坡底往里还有多长（上面盖着板） */
const PI = Math.PI;
export interface Dive { lot: string; s: number; t: number; da: number; hw: number; len: number; dep: number; in: number }
const car = (lot: string, s: number, t: number, da: number): Dive => ({ lot, s, t, da, hw: 3.5, len: 17, dep: 3.7, in: 9 });
export const DIVES: Dive[] = [car('hive', 92, -150, PI / 2), car('cbd', -40, 96, 0), car('cbd', 150, -120, PI), car('walk', 262, 60, 0), car('hospital', 96, 74, 0), car('expo', 60, 150, 0), car('station', -150, -96, 0), car('estate', 30, 150, -PI / 2),
  ...METRO.map((m): Dive => ({ lot: m.id, s: 0, t: -6, da: PI / 2, hw: 2.6, len: 9.5, dep: 4.4, in: 6 })), ...([[24, 150, PI / 2], [24, 40, -PI / 2], [-60, -124, -PI / 2]] as [number, number, number][]).map(([s, t, da]): Dive => ({ lot: 'hive', s, t, da, hw: 2.6, len: 9.5, dep: 4.4, in: 6 }))];
/** 换到世界坐标：起点、朝向 */
const WELLS = DIVES.map(d => { const q = lotOf(d.lot), c = Math.cos(q.r), s = Math.sin(q.r); return { x: q.x + d.s * c - d.t * s, z: q.z + d.s * s + d.t * c, c: Math.cos(q.r + d.da), s: Math.sin(q.r + d.da), d }; });
/** 坡道处地面往下挖多少。地面网格约两米一格，所以挖得比坡道本身宽、也更深，坡面和四周的铺装由 lib.ts 画 */
export function diveAt(x: number, z: number): number { for (const w of WELLS) { const dx = x - w.x, dz = z - w.z; if (Math.abs(dx) + Math.abs(dz) > 60) continue; const u = dx * w.c + dz * w.s, v = Math.abs(dz * w.c - dx * w.s), { hw, len, dep, in: n } = w.d; if (u < 0 || u > len + n + 3.6 || v > hw + 3.4) continue; return (dep * Math.min(1, u / len) + 1.1 * smooth(0, 2.4, u)) * (1 - smooth(hw + 1.6, hw + 3.4, v)) * (1 - smooth(len + n + 1.8, len + n + 3.6, u)); } return 0; }
/** 母巢塌下去的两块：球场（碗形）和旁边的地铁站厅（直壁）。坐标在体育中心地块里，原点是地块中心 */
export const BOWL = { s: -172, t: 102, a: 56, b: 37, dep: 19 }, HALL = { s: -44, t: 96, a: 50, b: 19, dep: 9.2 };
export const HIVE = lotOf('hive');
const hvC = Math.cos(HIVE.r), hvS = Math.sin(HIVE.r);
export const hiveLocal = (x: number, z: number): P => { const dx = x - HIVE.x, dz = z - HIVE.z; return [dx * hvC + dz * hvS, dz * hvC - dx * hvS]; };
/** 体育中心地块里 (s,t) 处塌下去多少米 */
export function sinkAt(s: number, t: number): number {
  if (s < -260 || s > 20 || t < 40 || t > 170) return 0; const n = noise2(s / 17, t / 17, 81), n2 = noise2(s / 6, t / 6, 82), e = Math.hypot((s - BOWL.s) / BOWL.a, (t - BOWL.t) / BOWL.b) + .13 * n + .04 * n2; let d = BOWL.dep * (1 - smooth(.42, 1.06, e)) + 1.6 * (1 - smooth(1, 1.35, e));
  const q = Math.max(Math.abs(s - HALL.s) - HALL.a, Math.abs(t - HALL.t) - HALL.b); d = Math.max(d, HALL.dep * (1 - smooth(-.4, 1.6, q)));
  const g = Math.abs(t - 98 - 5 * n) - 13 - 4 * n2; if (s > -140 && s < -80) d = Math.max(d, (HALL.dep + 2.5 * smooth(-92, -130, s)) * (1 - smooth(-3, 5, g))); return d;
}
/** 地铁线，也是菌毯在地面上露头的走向 */
export const TUBE: P[][] = [[[-3990, -3500], [-2250, -3780], [-1080, -3700], [-1090, -2760], ...CORE([0, -1250], [0, -640], [420, -100], [0, 800]), [-420, 1100], [-330, 1780], [-420, 2900]], [[-4950, -470], [-4330, -310], [-3240, -80], [-1540, 170], [-652, 90], [394, -80], [1390, -205], [2060, -190], [2790, -80], [3500, 90], [4400, 400]]];

// ───────── 引擎要的几张图 ─────────
/** 切地用的走线：两头接到规划范围的边上才切得开，画出来的路仍到原来的地方为止。数字是两头各延长多少米 */
const FAR: Record<string, [number, number]> = { zhan: [420, 2400], beijie: [220, 600], xihuan: [3200, 2600], nan: [2200, 700], hedong: [700, 1600], jie: [120, 600], beicheng: [2400, 900], heyan: [500, 900], heyan2: [300, 700], gang: [120, 500], zhongshan: [1500, 400], p1: [100, 500], e3: [120, 700], e4: [120, 900], e6: [120, 600], w2: [400, 120], w9: [300, 120], m1: [500, 120], m2: [500, 120], n1: [200, 120], o1: [120, 60], s4: [120, 60] };
/** 只用来切地、不画出来的线：城外的荒田各随自己的地势，不和城里的街对齐 */
export const SEAMS: P[][] = [[[-7900, -5200], [-6000, -3700], [-5300, -3380]], [[7600, 2300], [5900, 3560], [4640, 3100]], [[-1000, -7900], [900, -6200], [2480, -5300]], [[-4700, 1960], [-5700, 3200], [-7600, 3500]], [[2300, 4100], [600, 4900], [-800, 5000]], [[2200, 5000], [3700, 4500], [4900, 4600]], [[-7200, 3100], [-6700, 1500], [-6150, 700]], [[-7900, -3000], [-7000, -1800], [-6700, -400]], [[-5300, -3380], [-5000, -4900], [-5600, -6900]], [[-4300, -5400], [-3300, -6300], [-3400, -7700]], [[4300, 2700], [3300, 4300], [2200, 5000]], [[-5700, 4850], [-4500, 4300], [-3350, 4300]], [[6500, -7300], [7000, -5900], [6300, -4450]]];
export const slices = (): Line[] => { const out = (a: P, b: P, d: number): P => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / l * d, a[1] + (a[1] - b[1]) / l * d]; }, one = (l: Line): Line => { const p = l.pts, n = p.length, [a, b] = FAR[l.id] ?? [120, 120]; return { ...l, raw: true, pts: [out(p[0], p[1], a), ...p, out(p[n - 1], p[n - 2], b)] }; }; return [...LINES.filter(l => l.cls !== RoadCls.Dirt && l.cls !== RoadCls.Exp).map(one), ...RAILS.slice(0, 1).map(one), ...SEAMS.map((pts, i): Line => ({ id: 'seam' + i, pts, hw: 0, cls: S, raw: true }))]; };
export function zoneAt(x: number, z: number, place?: string): Z {
  if (place) return Z.Place; if (lakeAt(x, z) < 0) return Z.Water; const o = outAt(x, z), w = ward(x, z); if (w === 'none') return wn(x, z, 760, 26) > .3 + smooth(300, 2600, o) * .22 ? Z.Village : wn(x, z, 1300, 27) > -.32 ? Z.Field : Z.Wild;
  switch (w) { case 'core': return Z.Urban; case 'old': return Z.OldRes; case 'sub': return x > -5700 ? Z.Urban : Z.Estate; case 'north': return Z.Estate; case 'works': case 'port': case 'power': return Z.Industry; case 'east': return wn(x, z, 900, 28) > .3 ? Z.Unfinished : Z.Estate; case 'mill': return z > 2300 || wn(x, z, 900, 29) > .1 ? Z.Industry : Z.OldRes; default: return wn(x, z, 800, 30) > .05 ? Z.Estate : Z.OldRes; }
}
export const denseAt = (x: number, z: number) => { const o = outAt(x, z); return Math.max(1 - smooth(-460, 40, o), o > -80 ? .46 * smooth(.26, .36, wn(x, z, 760, 26)) : 0); };
/** 草木：城里院子和空地长满了，边上连成林子；菌毯底下没有草 */
export const wildAt = (x: number, z: number) => clamp(.36 + .4 * smooth(-1100, 100, outAt(x, z)) + .28 * wn(x, z, 1000, 36) + .18 * noise2(x / 300, z / 300, 37) - .3 * hiveAt(x, z), .05, .82);
export const turfAt = (x: number, z: number) => clamp(.66 + .22 * wn(x, z, 700, 38) + .14 * noise2(x / 210, z / 210, 39) - .5 * hiveAt(x, z), .1, .95);
const tube = new Path(TUBE, 260), HUB: P = CORE([430, -120])[0];
/** 菌毯：母巢口上最厚，往外沿两条地铁线断断续续，越远越少 */
export function hiveAt(x: number, z: number): number {
  const r = Math.hypot(x - HUB[0], z - HUB[1]); if (r > 5200) return 0; const n = wn(x, z, 190, 40), a = .52 * (1 - smooth(200, 820, r + 300 * n)), t = tube.near(x, z), b = t ? (1 - smooth(26, 150, t.d + 60 * n)) * (1 - smooth(500, 4600, r)) * smooth(-.25, .3, wn(x, z, 420, 41)) : 0; return clamp(Math.max(a, b * .5));
}
