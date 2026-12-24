// 云上市的规划：江、支流、运河、积水区、分区、道路、手工地点。坐标是米，原点 121.9°E 32.7°N，x 向东、z 向南。
// 依据：大江两条支流的出海口、战前的政治经济中心和老工业区（145、448、993）；旧城有变种黏菌，很难根除（267）；附近的聚居地靠商路和战前遗物过得富裕（363、412）；企业铺过路（415、420）。
// 街道、江的走向、各区位置书里都没写，全是推测，理由见 docs/cloud/云上市-规划.md。
import { clamp, hash3, mix, smooth } from '../../../../shared/noise.ts';
import { Field, Path, curve, inside, offsetLine, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, within, wn, type Line } from '../../site.ts';

export const SITE = 'll:121.9,32.7';
export const BOUNDS: [number, number, number, number] = [-19800, -15800, 20600, 17400];
/** 第 658 章起旧城的黏菌开始做无害化处理，之后才有清理过的街区（658；位置和样子是推测） */
export const T = { clean: 658 };

// ───────── 水 ─────────
/** 江面海拔。感潮河段，和外海一样高；引擎画的入海河段也用这个数 */
export const LV = .05;
/** 江的中心线和半宽 [x, z, 半宽]。从南边 75 公里外的天水大江分出来，顺着真实地形里的旧河槽往北、绕过水网洼地，从西边进城，向东 40 公里入海 */
const COURSE: [number, number, number][] = [
  [-24500, 78500, 520], [-27800, 71500, 470], [-32000, 65500, 450], [-37200, 61000, 440], [-42600, 56500, 440], [-45200, 50500, 440], [-44000, 44000, 430], [-46200, 38000, 430], [-43500, 32000, 430], [-37500, 29000, 430], [-34600, 23600, 430], [-31800, 18200, 430], [-26000, 15600, 425], [-22000, 10800, 420], [-18200, 6300, 420],
  [-14600, 4100, 425], [-11300, 3500, 430], [-8200, 4500, 430], [-5300, 5200, 430], [-2800, 4500, 430], [-700, 2800, 435], [1500, 1800, 440], [3900, 2150, 450], [6200, 3500, 465], [8900, 4500, 490], [12000, 4150, 520], [15400, 3700, 560],
  [19200, 3500, 620], [23500, 2100, 700], [28500, 2600, 800], [33500, 1500, 960], [38500, 1700, 1250], [44000, 700, 1700], [50000, -300, 2300],
];
const pair = curve(COURSE.map(([x, z]) => [x, z] as P), 180);
/** 每个控制点之间各取了多少点，照着把半宽摊开 */
const widths = (() => { const o: number[] = []; for (let i = 0; i < COURSE.length - 1; i++) { const a = COURSE[i], b = COURSE[i + 1], k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 180)); for (let j = 0; j < k; j++) o.push(mix(a[2], b[2], j / k)); } o.push(COURSE[COURSE.length - 1][2]); return o; })();
/** 城里和城郊的一段，城外的两段（地形补丁用） */
const cutX = (a: (p: P) => boolean) => { const i = pair.findIndex(a); return i < 0 ? pair.length - 1 : i; }, IN = cutX(p => p[0] > -21500 && p[1] < 11000), OUT_ = cutX(p => p[0] > 21500);
export const MAIN: P[] = pair.slice(IN, OUT_ + 1);
export const UP: P[] = pair.slice(0, IN + 8), DOWN: P[] = pair.slice(OUT_ - 8);
const main = new Path([MAIN], 1700, widths.slice(IN, OUT_ + 1)), up = new Path([UP], 1000, widths.slice(0, IN + 8)), down = new Path([DOWN], 2900, widths.slice(OUT_ - 8));
/** 离江岸多少米，水里是负数。岸线有几十米的进退，城里的一段砌了驳岸，直得多 */
const bank = (x: number, z: number, k: number) => k * (22 * wn(x, z, 620, 11) + 9 * wn(x, z, 170, 12));
export const mainD = (x: number, z: number): number => { const q = main.near(x, z); if (!q) return 1e4; const d = q.d - q.v + bank(x, z, smooth(-1200, 900, outAt(x, z))); return d < -90 ? Math.max(d, -isleD(x, z)) : d; };
/** 江心洲：城西江面上的一长条沙洲，长满芦苇。返回离洲边多少米，洲上是负数 */
export const ISLE: [number, number, number, number, number] = [-9750, 3830, 1050, 125, .3];
const isleD = (x: number, z: number) => { const [cx, cz, a, b, r] = ISLE, dx = x - cx, dz = z - cz; if (Math.abs(dx) > 1700 || Math.abs(dz) > 1200) return 1e4; const c = Math.cos(r), s = Math.sin(r), u = dx * c + dz * s, v = dz * c - dx * s - 190 * (u / a) ** 2 * .35; return (Math.hypot(u / a, v / b) - 1) * b * .9 + 18 * wn(x, z, 160, 38); };
export const outerD = (x: number, z: number): number => { const a = up.near(x, z), b = down.near(x, z), n = bank(x, z, 2.2); return Math.min(a ? a.d - a.v + n : 1e4, b ? b.d - b.v + n : 1e4); };

/** 通江的支流 [线, 半宽]：北河从西北水网下来，在核心区西边入江；东河在核心区东边；南河从南岸汇入；都和江面一样高 */
const TRIBS: [string, P[], number][] = [
  ['bei', [[-19500, -8300], [-16400, -7200], [-13600, -5900], [-11200, -4900], [-9500, -3700], [-7900, -3300], [-6300, -2100], [-5000, -1700], [-3600, -1900], [-2300, -900], [-1900, 700], [-1500, 2100], [-1200, 3300]], 46],
  ['dong', [[10300, -15500], [9300, -12200], [9500, -9800], [8300, -7600], [7600, -5200], [6500, -3700], [6400, -2000], [5500, -600], [5200, 1100], [5600, 3000]], 38],
  ['nan', [[-7900, 17000], [-7300, 13800], [-5600, 11700], [-5300, 9700], [-3700, 8300], [-3300, 6700], [-3700, 5000]], 58],
  ['gang', [[11900, 13800], [10900, 11300], [11500, 9300], [10700, 7600], [11200, 6200], [11100, 4400]], 44],
];
export const tribs = TRIBS.map(([id, p, hw]) => ({ id, p: curve(p, 90), hw })), tr = tribs.map(t => ({ w: t.hw, q: new Path([t.p], 420) }));
export const tribD = (x: number, z: number): number => { let d = 1e4; for (const t of tr) { const q = t.q.near(x, z); if (q) d = Math.min(d, q.d - t.w); } return d; };
export const riverD = (x: number, z: number) => Math.min(mainD(x, z), tribD(x, z));
/** 运河和护城河 [线, 半宽]：水位比江面高半米多，靠闸门隔开。老城外有一圈护城河 */
export const OLD_C: P = [-3650, 2350];
const MOAT: P[] = [[-4580, 1700], [-3950, 1260], [-3100, 1330], [-2620, 1900], [-2570, 2700], [-2960, 3240], [-3700, 3420], [-4450, 3090], [-4760, 2420]];
const CANALS: [P[], number][] = [
  [[[-4680, 2100], [-5900, 1500], [-7300, 1900], [-9100, 1500], [-11700, 1900], [-15500, 1300], [-19000, 1500]], 12], [[[-2600, 2300], [-1550, 1950]], 11],
  [[[-6300, -2150], [-6000, -4300], [-6300, -6600], [-5600, -9200], [-5900, -12500], [-5500, -15200]], 14], [[[-2300, -950], [-900, -3900], [1300, -4500], [3400, -3700], [5100, -4300], [7100, -4500]], 13],
  [[[1300, -4500], [1700, -7000], [1200, -9700], [1600, -12500], [1300, -15300]], 12], [[[6300, -1900], [8300, -2900], [10500, -2400], [12600, -3600], [15600, -3300], [20000, -4200]], 13],
  [[[-3400, 7300], [-1300, 7500], [700, 6900], [2900, 7600], [5000, 7000], [7300, 7700], [9200, 7100], [10800, 7500]], 14], [[[700, 6900], [900, 9200], [200, 11200], [700, 13800], [400, 16800]], 12],
  [[[5000, 7000], [5500, 9300], [5000, 11500], [5700, 14200], [5400, 17000]], 11], [[[-5500, 9700], [-7600, 9400], [-9900, 9900], [-12300, 9300], [-15000, 10100], [-19000, 9800]], 12], [[[-9900, 9900], [-10300, 7900], [-9900, 6300], [-10200, 4500]], 11],
  [[[11200, 9700], [13400, 10300], [15600, 9700], [20000, 10300]], 12], [[[-13600, -5900], [-13900, -8300], [-13300, -10800], [-14000, -15000]], 11], [[[-9500, -3700], [-9700, -1300], [-9100, 1500]], 11], [[[15600, 3000], [15400, -200], [15600, -3300], [15000, -7000], [15500, -11200], [15100, -15300]], 13],
];
export const moat = curve(MOAT, 40, true), canals = [{ p: [...moat, moat[0]], hw: 13 }, ...CANALS.map(([p, hw]) => ({ p: curve(p, 60), hw }))], cn = canals.map(t => ({ w: t.hw, q: new Path([t.p], 260) }));
export const CLV = .7, creekD = (x: number, z: number): number => { let d = 1e4; for (const t of cn) { const q = t.q.near(x, z); if (q) d = Math.min(d, q.d - t.w); } return d; };
/** 战前就有的湖 [x, z, 长半径, 短半径, 方向]：西边城外的大湖、北郊公园湖、东南的水库 */
const LAKES: [number, number, number, number, number][] = [[-15300, -1500, 1500, 820, .35], [3150, -6350, 620, 330, .5], [13900, 7600, 640, 420, -.4], [-1500, 13300, 760, 480, .2], [-9100, -12300, 900, 560, -.3], [8200, 12600, 640, 380, .6]];
const LK = new Float64Array(LAKES.flatMap(([cx, cz, a, b, r]) => [cx, cz, a * 2.6 + 400, Math.cos(r) / a, Math.sin(r) / a, Math.cos(r) / b, Math.sin(r) / b, Math.min(a, b)]));
export const lakeD = (x: number, z: number): number => { let d = 1e4; for (let i = 0; i < LK.length; i += 8) { const dx = x - LK[i], dz = z - LK[i + 1]; if (Math.abs(dx) + Math.abs(dz) > LK[i + 2]) continue; const u = dx * LK[i + 3] + dz * LK[i + 4], v = dz * LK[i + 5] - dx * LK[i + 6], q = Math.sqrt(u * u + v * v); d = Math.min(d, (q - 1) * LK[i + 7] * (q > 1 ? 1.2 : 1) + 90 * wn(x, z, 520, 13) + 30 * wn(x, z, 150, 14)); } return d; };
/** 沉下去的低地 [x, z, 半径 a, 半径 b, 方向, 深]：战前抽地下水沉了几米，泵站停了以后雨水、江水排不出去，积成浅湖，楼还立在水里（推测） */
export const FLOOD = 1.95;
export const SINKS: [number, number, number, number, number, number][] = [[-7500, 1500, 1750, 1050, .25, 4.2], [-6200, 7700, 1250, 850, -.35, 3.6], [3050, 330, 620, 400, .3, 3.1], [3300, 9100, 1050, 680, .7, 3.6], [9600, -3300, 1000, 640, -.2, 3.4], [-600, -6400, 760, 520, .5, 3.1], [12700, 900, 700, 420, .1, 3], [-10700, 6700, 760, 520, .4, 3.2], [1500, 5900, 520, 330, -.2, 2.9]];
/** 沉了多少米 */
const SK = new Float64Array(SINKS.flatMap(([cx, cz, a, b, r, dep]) => [cx, cz, a * 1.7, Math.cos(r) / a, Math.sin(r) / a, Math.cos(r) / b, Math.sin(r) / b, dep]));
export const sinkAt = (x: number, z: number): number => { let k = 0; for (let i = 0; i < SK.length; i += 8) { const dx = x - SK[i], dz = z - SK[i + 1], R = SK[i + 2]; if (dx > R || dx < -R || dz > R || dz < -R) continue; const u = dx * SK[i + 3] + dz * SK[i + 4], v = dz * SK[i + 5] - dx * SK[i + 6], e = u * u + v * v; /* 噪声最多往里推 0.43，再远就不用算 */ if (e > 2.41) continue; k = Math.max(k, SK[i + 7] * (1 - smooth(.28, 1.12, Math.sqrt(e) + .3 * wn(x, z, 640, 15) + .13 * wn(x, z, 210, 16)))); } return k; };

// ───────── 建成区 ─────────
/** 城缘。沿铁路、高速和江岸伸出去几条，中间是田和湿地 */
export const OUT: P[] = [
  [-12900, -300], [-12300, -1500], [-10300, -2500], [-9900, -4700], [-10900, -6600], [-10300, -7700], [-8500, -6900], [-7300, -7300], [-6900, -8900], [-5200, -9100], [-4100, -7400], [-2700, -7700], [-2300, -9700], [-1900, -11500], [-500, -11700], [300, -9900], [1100, -8700], [2700, -8600], [4300, -9500], [6100, -10200], [7500, -9700], [7700, -7900], [8900, -6600], [10300, -6500], [10900, -4900], [12900, -3900], [14300, -2300], [14700, -300], [16100, 800], [16300, 2600], [15900, 4100],
  [15800, 5600], [14000, 6200], [12800, 7500], [12900, 8900], [11400, 9900], [9700, 10300], [8600, 11500], [7100, 11200], [6700, 9900], [5300, 10700], [4500, 12500], [2900, 12700], [2200, 11300], [700, 10500], [-1000, 10900], [-2700, 10300], [-4100, 11500], [-6000, 11600], [-7400, 10100], [-9300, 9300], [-11300, 9100], [-12500, 7700], [-12300, 6100], [-14100, 5300], [-14500, 3300], [-13400, 2100], [-13700, 700],
];
const BOX = { x0: -20400, z0: -16400, x1: 21200, z1: 18000 }, field = (s: number, f: (x: number, z: number) => number) => new Field(BOX.x0, BOX.z0, BOX.x1, BOX.z1, s, f);
const rim = field(150, (x, z) => sdPoly(OUT, x, z));
/** 到城缘的距离，城里是负数 */
export const outAt = (x: number, z: number) => rim.at(x, z);
/** 完全归规划管的一大片：比建成区大两三公里，把周边聚居地和它们的田也包进来 */
export const LAND: P[] = [[-16700, -10400], [-13200, -12700], [-7600, -12300], [-2600, -13500], [2600, -13300], [8200, -12700], [13800, -11700], [16700, -7000], [17700, -1600], [18000, 3000], [17700, 8300], [17400, 13000], [12800, 14300], [6600, 13900], [2800, 15000], [-2600, 14000], [-8200, 13500], [-13600, 11600], [-16400, 8300], [-17300, 3600], [-17400, -3400]];
const edge = field(200, (x, z) => sdPoly(LAND, x, z));
export const weightAt = (x: number, z: number) => { const d = edge.at(x, z); return d > 2200 ? 0 : d < -200 ? 1 : 1 - smooth(0, 1500, d + 180 + 180 * wn(x, z, 1500, 17)); };
/** 切分的范围比 LAND 再大一圈 */
export const REGION: P[] = LAND.map(([x, z]) => { const l = Math.hypot(x, z); return [x + x / l * 700, z + z / l * 700]; });
/** 建成密度：往城缘两公里里慢慢变稀，进退几百米 */
export const denseAt = (x: number, z: number) => { const d = outAt(x, z) + 420 * wn(x, z, 1300, 18) + 170 * wn(x, z, 420, 19); return clamp(smooth(120, -1900, d) * 1.12 + (hub(x, z) < 1 ? .3 : 0)); };

// ───────── 分区 ─────────
/** 核心区的两片：北岸一条，南岸江湾里一片 */
export const CORE_N: P[] = [[-1500, -700], [-900, -1500], [500, -1900], [2300, -1850], [3900, -1500], [5000, -500], [5150, 700], [5400, 2700], [-1500, 3000], [-1700, 900]], CORE_S: P[] = [[-700, 3100], [500, 2300], [3600, 2500], [4700, 3300], [4500, 4400], [3500, 5100], [1900, 5400], [300, 5100], [-500, 4300]];
const coreN = field(150, (x, z) => sdPoly(CORE_N, x, z)), coreS = field(150, (x, z) => sdPoly(CORE_S, x, z));
export const coreAt = (x: number, z: number) => Math.min(coreN.at(x, z), coreS.at(x, z));
/** 副中心 [x, z, 半径, 楼高]：西北站前、东岸、南岸 */
export const HUBS: [number, number, number, number][] = [[-3500, -4300, 1150, 300], [8300, -100, 1250, 390], [-900, 6600, 900, 240], [7000, 6000, 800, 210]];
const hub = (x: number, z: number) => { let m = 9; for (const [a, b, r] of HUBS) m = Math.min(m, Math.hypot(x - a, z - b) / r + .22 * wn(x, z, 700, 20)); return m; };
const PORT: P[] = [[9000, 2300], [10600, 1900], [12700, 1700], [16700, 1500], [16700, 4200], [8700, 4500]], WORKS: P[] = [[7300, 5000], [16500, 4300], [16500, 6300], [13100, 7600], [13200, 9300], [10800, 9900], [9000, 8700], [8000, 7200]], WEST: P[] = [[-14700, 3400], [-9000, 4900], [-8900, 6500], [-9900, 8200], [-12700, 8500], [-14700, 5600]], SHELL: P[] = [[-6900, 8700], [-3900, 9100], [-3300, 10700], [-4700, 12000], [-7500, 11300]], NW: P[] = [[-11100, -4300], [-9300, -4100], [-7700, -5400], [-7600, -7400], [-10400, -7900], [-11300, -6500]];
/** 清剿时烧掉的几片 [x, z, 半径]（267：很难根除；位置和次数是推测） */
export const BURNS: [number, number, number][] = [[-5400, -6200, 780], [4500, -6900, 620], [5700, 8300, 700], [-1900, 8700, 480]];
export const burnAt = (x: number, z: number) => { let k = 0; for (const [a, b, r] of BURNS) { const u = x - a, v = z - b, e = u * u + v * v; if (e > r * r * 2.17) continue; const d = Math.sqrt(e) / r + .3 * wn(x, z, 420, 21) + .12 * wn(x, z, 140, 22); k = Math.max(k, 1 - smooth(.62, 1.05, d)); } return k; };
export type Ward = 'core' | 'ring' | 'hub' | 'old' | 'port' | 'works' | 'shell' | 'burn' | 'urban' | 'estate' | 'lane';
/** 城里的一点属于哪一片 */
export function ward(x: number, z: number): Ward {
  if (coreAt(x, z) + 120 * wn(x, z, 500, 23) < 0) return 'core'; if (Math.hypot((x - OLD_C[0]) / 1120, (z - OLD_C[1]) / 1080) < 1) return 'old'; if (burnAt(x, z) > .35) return 'burn';
  if (inside(PORT, x, z)) return 'port'; if (inside(WORKS, x, z) || inside(WEST, x, z) || inside(NW, x, z)) return 'works'; if (inside(SHELL, x, z)) return 'shell'; if (hub(x, z) < 1) return 'hub';
  if (coreAt(x, z) + 420 * wn(x, z, 900, 24) < 1250) return 'ring'; const t = wn(x, z, 1500, 25) + .35 * wn(x, z, 500, 26), far = smooth(3000, 9500, Math.hypot(x - 800, z - 800)); return t > .3 ? 'lane' : t + .5 * far > -.02 ? 'estate' : 'urban';
}
/** 聚居地 [编号, x, z, 半径, 田的半径] */
export const TOWNS: [string, number, number, number, number][] = [['t_west', -13600, -7600, 430, 2700], ['t_south', 14700, 11200, 400, 2500], ['t_north', 12000, -9000, 380, 2400]];
/** 离最近的聚居地多远，按它的田有多大折算：小于 1 是有人种的田 */
export const farmAt = (x: number, z: number) => { let k = 9; for (const [, a, b, , R] of TOWNS) k = Math.min(k, Math.hypot(x - a, z - b) / R + .22 * wn(x, z, 1100, 27) + .08 * wn(x, z, 300, 28)); return k; };
/** 湿地：江边、支流边和水网里的芦苇荡 */
export const marshAt = (x: number, z: number) => clamp(smooth(900, 150, riverD(x, z)) * .9 + smooth(420, 0, lakeD(x, z)) + smooth(.05, .5, wn(x, z, 1500, 29) + .4 * wn(x, z, 420, 30))) * smooth(1.15, 1.5, farmAt(x, z));
export function zoneAt(x: number, z: number, at?: string): Z {
  if (at) return Z.Place; if (mainD(x, z) < 0 || lakeD(x, z) < 0) return Z.Water; const o = outAt(x, z) + 260 * wn(x, z, 900, 31);
  if (denseAt(x, z) <= .02) { const f = farmAt(x, z); if (f < 1) return Z.Field; if (o < 1500 && wn(x, z, 800, 32) > .34 && marshAt(x, z) < .4) return Z.Village; return marshAt(x, z) < .35 && o < 1500 + 2400 * wn(x, z, 1200, 33) ? Z.Field : Z.Wild; }
  switch (ward(x, z)) { case 'core': return Z.Core; case 'hub': return Z.Mega4; case 'ring': return Z.Mega; case 'port': case 'works': return Z.Industry; case 'shell': return Z.Unfinished; case 'old': case 'lane': return Z.OldRes; case 'estate': return Z.Estate; default: return Z.Urban; }
}
/** 楼高（米）：核心区临江四百多到六百米，往外一圈圈矮下去，城缘只有两三层 */
export function heightAt(x: number, z: number, r: () => number): number {
  const c = coreAt(x, z), w = mainD(x, z), t = r(), u = r(), n = .5 + .5 * wn(x, z, 520, 34); if (c < 60) { const f = 1 - smooth(250, 1900, w); return (300 + 190 * f + 95 * n + (t > .86 ? 75 * u : 0)) * (.8 + .22 * u) * (t < .2 ? .62 : 1); }
  let h = 0; for (const [a, b, R, H] of HUBS) h = Math.max(h, H * (1 - .55 * smooth(.2, 1.15, Math.hypot(x - a, z - b) / R))); const g = 250 * (1 - smooth(-200, 1700, c)); h = Math.max(h, g); if (h > 90) return h * (.62 + .5 * u) * (t < .28 ? .6 : 1);
  const s = 78 * (1 - smooth(1500, 7500, c)) + 16; return t > .9 ? s * 1.35 + 34 * u : s * (.35 + .75 * u);
}
export const wildAt = (x: number, z: number) => clamp(.36 + .3 * smooth(-3200, 0, outAt(x, z)) + .24 * wn(x, z, 760, 35) + .1 * wn(x, z, 220, 36) - .1 * smooth(700, 0, coreAt(x, z)));

// ───────── 路 ─────────
const clip = (p: P[], f: (q: P) => boolean) => p.filter(f);
/** 沿江大道：离驳岸一百来米，跟着江湾走 */
const quay = (side: 1 | -1, d: number, x0: number, x1: number): P[] => { const k = widths.slice(IN, OUT_ + 1); return clip(MAIN.map((p, i) => offsetLine(MAIN.slice(Math.max(0, i - 1), i + 2), side * (k[i] + d))[i ? 1 : 0]), p => p[0] > x0 && p[0] < x1).filter((_, i, a) => i % 2 === 0 || i === a.length - 1); };
/** 断了两跨的跨江大桥：中点和朝向（桥轴和江面垂直） */
export const BRIDGE = (() => { const at = MAIN.reduce((m, p, i) => Math.abs(p[0] - 950) < Math.abs(MAIN[m][0] - 950) ? i : m, 0), a = MAIN[at - 2], b = MAIN[at + 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]), c = MAIN[at]; return { x: c[0], z: c[1], /** 桥轴方向，朝南 */ ux: -(b[1] - a[1]) / L, uz: (b[0] - a[0]) / L, half: 980 }; })();
const on = (u: number): P => [BRIDGE.x + BRIDGE.ux * u, BRIDGE.z + BRIDGE.uz * u];
export const LINES: Line[] = [
  // 高架：沿江东西一条从楼群里穿过去；南北一条过大桥；西北、东边、南边各一条
  road('jiang', [[-18200, 200], [-15300, 350], [-12300, -500], [-9300, -900], [-6700, -500], [-4300, -300], [-2500, -100], [-700, 250], [1300, -150], [2155, -285], [2250, -300]], 40, RoadCls.Exp, { ruin: .3, hang: true, through: true }),
  road('zhong', [[-1500, -14300], [-1300, -11100], [-800, -8000], [-500, -5200], [-200, -2900], [150, -1100], [350, 300], on(-BRIDGE.half + 60), on(-500)], 42, RoadCls.Exp, { ruin: .26, hang: true, through: true }),
  road('zhongs', [on(500), on(BRIDGE.half - 60), [1750, 4300], [1700, 6300], [2400, 8700], [3000, 11300], [3500, 15700]], 42, RoadCls.Exp, { ruin: .3, hang: true, through: true }),
  road('xibei', [[-15400, -11500], [-12000, -10300], [-9000, -8100], [-7100, -5800], [-5100, -3600], [-3100, -2700], [-1300, -2300], [-160, -2600]], 38, RoadCls.Exp, { ruin: .34 }),
  road('dongbei', [[8300, -13700], [7300, -10900], [6900, -8100], [5900, -5800], [5300, -3000], [5900, -900], [6700, 900], [7000, 2350]], 38, RoadCls.Exp, { ruin: .3 }),
  road('ringnan', [[-17000, 9700], [-13900, 8500], [-11100, 7600], [-8600, 7000], [-5900, 6400], [-3000, 5900], [-700, 5900], [1700, 6300], [3900, 6000], [6300, 6700], [9000, 6900], [11700, 8500], [14300, 9100], [18600, 8500]], 38, RoadCls.Exp, { ruin: .32 }),
  // 沿江大道
  { id: 'bn', pts: quay(-1, 95, -13600, 15900), hw: 21, cls: RoadCls.Art, ruin: .45, raw: true }, { id: 'bs', pts: quay(1, 95, -13200, 15300), hw: 21, cls: RoadCls.Art, ruin: .45, raw: true },
  // 北岸，南北向
  road('n1', [[-11100, -8000], [-10900, -5600], [-10900, -2900], [-11300, -600], [-11200, 2900]], 16, RoadCls.Art), road('n2', [[-8300, -7300], [-8100, -4900], [-8300, -2500], [-7900, -200], [-8000, 3800]], 18, RoadCls.Art), road('n3', [[-6100, -9400], [-6900, -6700], [-6500, -4500], [-5900, -2700], [-5700, -300], [-5900, 2000], [-5600, 4600]], 18, RoadCls.Art),
  road('n4', [[-3900, -8500], [-3700, -6200], [-4100, -4100], [-3500, -2200], [-3300, 0], [-3400, 1200]], 18, RoadCls.Art), road('n5', [[-2100, -11700], [-2400, -8300], [-1900, -6100], [-1700, -3700], [-1000, -1700], [-800, 200], [-900, 2300]], 18, RoadCls.Art), road('n6', [[1300, -9200], [1000, -6600], [1300, -4000], [1250, -1500], [1450, 400], [1400, 1250]], 20, RoadCls.Art),
  road('n7', [[3900, -9400], [3700, -7600], [4300, -5300], [3500, -2900], [2700, -900], [2650, 600], [2700, 1400]], 20, RoadCls.Art), road('n8', [[4900, -1500], [4100, -200], [4100, 900], [4000, 1600]], 18, RoadCls.Art), road('n9', [[9100, -7000], [8900, -4900], [8000, -2300], [8400, 300], [8300, 2000], [8800, 3900]], 18, RoadCls.Art), road('n10', [[12300, -4300], [11300, -2000], [11500, 100], [10900, 1700], [10800, 3500]], 17, RoadCls.Art), road('n11', [[14900, -2200], [14100, 200], [14200, 1900], [13900, 3200]], 16, RoadCls.Art),
  // 北岸，东西向
  road('e1', [[-13300, -2100], [-10900, -2500], [-8200, -2100], [-5800, -2500], [-3500, -2300], [-1400, -2700]], 17, RoadCls.Art), road('e2', [[-11300, -5300], [-8100, -4800], [-6500, -4500], [-4000, -4300], [-1800, -4900], [-500, -5100], [1100, -5400], [4200, -5700], [6000, -5500], [8900, -5000], [11200, -4300]], 18, RoadCls.Art), road('e3', [[-7200, -7600], [-3800, -7100], [-2200, -7100], [-700, -7400], [1100, -7600], [3700, -7600], [6900, -7900], [8500, -7300]], 16, RoadCls.Art),
  road('e4', [[-1400, -1300], [200, -1400], [1250, -1300], [3000, -1700], [5000, -1600], [6000, -1100], [8200, -1100], [11300, -900], [14700, -700]], 20, RoadCls.Art), road('e5', [[-1500, 900], [350, 950], [1430, 760], [2660, 500], [4100, 700], [5200, 1300], [6800, 1700], [8350, 1500], [11000, 1300], [14200, 2100], [16500, 2100]], 18, RoadCls.Art), road('e6', [[-13500, 1300], [-11200, 700], [-8000, 700], [-5800, 700], [-4600, 1000], [-3300, 600], [-1700, 1100]], 16, RoadCls.Art), road('e7', [[-500, -3300], [1300, -3100], [3600, -3100], [5300, -3400], [7900, -3100], [9500, -3800]], 17, RoadCls.Art),
  // 南岸
  road('s1', [[-11600, 4900], [-11300, 6500], [-11700, 9300]], 15, RoadCls.Art), road('s2', [[-8300, 5600], [-8500, 7000], [-8100, 9700]], 16, RoadCls.Art), road('s3', [[-5600, 6200], [-5300, 8100], [-4800, 9900], [-5300, 11700]], 16, RoadCls.Art), road('s4', [[-2100, 4600], [-2300, 6000], [-1900, 7800], [-2000, 10600]], 17, RoadCls.Art), road('s5', [[100, 3600], [300, 5000], [100, 6200], [-200, 8600], [-100, 10700]], 18, RoadCls.Art),
  road('s6', [[3100, 2900], [3400, 4500], [3800, 6000], [4300, 7900], [4100, 10100], [4300, 12600]], 18, RoadCls.Art), road('s7', [[5400, 4000], [5700, 5400], [6300, 6700], [6700, 8800], [7400, 11300]], 17, RoadCls.Art), road('s8', [[8600, 5300], [9000, 6900], [9300, 8800], [9000, 11000]], 16, RoadCls.Art), road('s9', [[12900, 5000], [13000, 6700], [12700, 8900]], 15, RoadCls.Art),
  road('f1', [[-300, 3900], [1750, 4000], [3250, 3900], [4800, 4100]], 18, RoadCls.Art), road('f2', [[-2200, 5200], [250, 5000], [1750, 5100], [3500, 5000], [5600, 5200], [8700, 5900], [12900, 5900], [16100, 5700]], 17, RoadCls.Art), road('f3', [[-13200, 7000], [-11300, 6500], [-8400, 6100], [-6900, 6400], [-5500, 7100], [-3800, 7600]], 15, RoadCls.Art), road('f4', [[-11600, 8500], [-8100, 8700], [-5200, 8900], [-3500, 8900], [-1950, 8600], [-150, 8300], [2300, 8300], [4300, 8300], [6600, 8300], [9200, 8300], [12700, 8400]], 16, RoadCls.Art),
  // 通往聚居地的路：有人维护（415、420）
  // 城外的旧公路：弯弯曲曲穿过田地，多半长满了草
  road('o1', [[-2200, -11600], [-2700, -13000], [-2300, -15400]], 6, RoadCls.Hwy, { ruin: .6 }), road('o2', [[-6700, -8600], [-8300, -10300], [-8100, -12700], [-9300, -15200]], 6, RoadCls.Hwy, { ruin: .6 }), road('o3', [[4000, -9300], [4900, -11300], [4500, -13300], [5100, -15300]], 6, RoadCls.Hwy, { ruin: .6 }), road('o4', [[12200, -4400], [13900, -5900], [15900, -6100], [19800, -7700]], 6, RoadCls.Hwy, { ruin: .6 }), road('o5', [[16100, 5700], [17300, 6600], [19900, 6300]], 6, RoadCls.Hwy, { ruin: .6 }),
  road('o6', [[9100, 10900], [9900, 12500], [9500, 14500], [10100, 16900]], 6, RoadCls.Hwy, { ruin: .6 }), road('o7', [[-1100, 10600], [-500, 12300], [-2900, 14000], [-3100, 16900]], 6, RoadCls.Hwy, { ruin: .6 }), road('o8', [[-5000, 11600], [-6500, 12300], [-9200, 12100], [-10900, 13700], [-13900, 14900]], 6, RoadCls.Hwy, { ruin: .6 }), road('o9', [[-11600, 8500], [-13300, 7700], [-15100, 8300], [-18900, 7300]], 6, RoadCls.Hwy, { ruin: .6 }), road('o10', [[-13200, -2100], [-14100, -3200], [-16300, -3100], [-19000, -4100]], 6, RoadCls.Hwy, { ruin: .6 }), road('o11', [[-13900, -7900], [-14600, -9700], [-13900, -12200], [-14700, -15300]], 6, RoadCls.Hwy, { ruin: .5 }),
  road('w_t', [[-18600, -9300], [-15600, -8300], [-14300, -7760], [-14036.4, -7656.6], [-13804.3, -7626.6]], 7.5, RoadCls.Hwy, { ruin: .06, through: true }), road('w_t2', [[-13157.4, -7544.6], [-13044.5, -7529.0], [-11900, -6900], [-10900, -5600]], 7.5, RoadCls.Hwy, { ruin: .08, through: true }), road('s_t', [[18700, 12000], [16400, 11200], [15259.4, 11166.0], [15108.0, 11179.2]], 7.5, RoadCls.Hwy, { ruin: .06, through: true }), road('s_t2', [[14293.8, 11258.8], [14164.1, 11267.8], [13300, 10100], [12700, 8900]], 7.5, RoadCls.Hwy, { ruin: .08, through: true }), road('n_t', [[14800, -13000], [13500, -10700], [13120, -9250], [12740, -8800], [12535.6, -8836.4], [12371.9, -8889.2]], 7.5, RoadCls.Hwy, { ruin: .06, through: true }), road('n_t2', [[11626.7, -9119.7], [11484.1, -9159.6], [11180, -8900], [10900, -7300], [10300, -6300], [8900, -4900]], 7.5, RoadCls.Hwy, { ruin: .08, through: true }),
  // 沿江高架的中段从楼的门洞里过去，断得少；东段接着往外走
  road('jiangm', [[2250, -300], [2345, -315], [3200, -450], [4135, -147.5], [4220, -120]], 40, RoadCls.Exp, { ruin: .16, hang: true, through: true }), road('jiange', [[4220, -120], [4305, -92.5], [4900, 100], [6900, 900], [9300, 900], [11900, 500], [14700, 1000], [18700, 900]], 40, RoadCls.Exp, { ruin: .3, hang: true, through: true }),
];
/** 自动切出来的路有几处顺着水道压在水面上，圈里不画 [x, z, 半径] */
export const NOROAD: [number, number, number][] = [[-2540, 2197, 105], [-2555, 2316, 105], [-2616, 2793, 105], [-2626, 2877, 105], [-7395, 1916, 105], [-7532, 1898, 105], [-9817, 1601, 105], [-9257, 869, 105], [-6117, 1520, 105], [-9965, 5572, 105], [-9936, 5720, 105], [-9908, 5861, 105]];
/** 切街区用的线：沿江高架画成三段，切的时候还按一整条，不然断在街坊里切不开 */
export const CUTS: Line[] = LINES.flatMap(l => l.id === 'jiang' ? [{ ...l, pts: ['jiang', 'jiangm', 'jiange'].flatMap((id, i) => LINES.find(q => q.id === id)!.pts.slice(i ? 1 : 0)) }] : l.id === 'jiangm' || l.id === 'jiange' ? [] : [l]);
/** 铁路：从西边进站前副中心，绕城北到东岸，一条支线下到港口。高架轨道已经没有车在跑 */
export const RAIL: Line[] = [road('tie', [[-19300, -5600], [-15600, -4600], [-12100, -3700], [-9000, -3000], [-6400, -3560], [-4838.9, -3635.5], [-4371.9, -3582.6], [-3516.2, -3496.8], [-3047.9, -3455.8], [-2300, -3560], [300, -4000], [2800, -4500], [5000, -4900], [7300, -4100], [9500, -1900], [11800, -500], [13100, 700], [13200, 2400]], 9, RoadCls.Rail, { through: true })];
const track = new Path(RAIL.map(l => l.pts), 330);
export const railD = (x: number, z: number) => track.near(x, z)?.d ?? 1e4;

/** 江岸往里 d 米的线：街坊切到这儿为止，铺装的尖角不伸进江里 */
const shoreLine = (side: 1 | -1, d: number): P[] => { const k = widths.slice(IN, OUT_ + 1); return MAIN.map((p, i) => offsetLine(MAIN.slice(Math.max(0, i - 1), i + 2), side * (k[i] + d))[i ? 1 : 0]); };
/** 切街区的次序：先干道，再沿江岸，然后沿支流、护城河和运河切，两岸各留一条走道，房子顺着水排 */
export const slices = (): Line[] => [...CUTS, ...([1, -1] as const).map((k): Line => ({ id: 'bank' + k, pts: shoreLine(k, 9), hw: 2, cls: RoadCls.St })), { id: 'moat', pts: moat, hw: 22, cls: RoadCls.Lane, closed: true }, ...tribs.map((t): Line => ({ id: t.id, pts: t.p, hw: t.hw + 26, cls: RoadCls.St })), ...canals.slice(1).map((t, i): Line => ({ id: 'c' + i, pts: t.p, hw: t.hw + 8, cls: RoadCls.St }))];

// ───────── 手工地点 ─────────
export interface Spot { id: string; name: string; x: number; z: number; /** 半长、半宽、朝向 */ a: number; b: number; r: number; note: string; p: P[] }
const spot = (id: string, name: string, x: number, z: number, a: number, b: number, r: number, note: string): Spot => { const c = Math.cos(r), s = Math.sin(r); return { id, name, x, z, a, b, r, note, p: ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]) }; };
const face = (x0: number, side: 1 | -1, d: number) => { const k = widths.slice(IN, OUT_ + 1), i = MAIN.reduce((m, p, j) => Math.abs(p[0] - x0) < Math.abs(MAIN[m][0] - x0) ? j : m, 0), a = MAIN[Math.max(0, i - 3)], b = MAIN[i + 3], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; return { x: MAIN[i][0] - uz * side * (k[i] + d), z: MAIN[i][1] + ux * side * (k[i] + d), r: Math.atan2(uz, ux) }; };
const pt = face(12300, -1, 130), dk = face(9300, 1, 190), tw = face(2250, 1, 210), lk = { x: -1330, z: 2700 };
export const SPOTS: Spot[] = [
  spot('bridge', '跨江大桥', BRIDGE.x, BRIDGE.z, BRIDGE.half, 74, Math.atan2(BRIDGE.uz, BRIDGE.ux), '主跨和北边跨断了'),
  spot('port', '集装箱港', pt.x, pt.z, 900, 330, pt.r, '吊机倒在水里'), spot('dock', '船坞', dk.x, dk.z, 380, 300, dk.r, '坞里还架着一条没造完的船'), spot('tower', '观光塔', tw.x, tw.z, 150, 130, tw.r, '江湾尖上，塔头折断'),
  spot('station', '中央站', -3950, -3480, 420, 190, .1, '拱顶塌了一半'), spot('metro', '地铁换乘站口', 830, -760, 120, 95, -.12, '口部长菌毯，旁边是炸点和岗哨'), spot('mall', '下沉广场和地下商场', -230, 1430, 150, 105, .28, '积水、菌毯从商场里往外长'),
  spot('gate', '穿楼高架', 3150, -450, 165, 120, -.02, '高架从一栋楼的门洞里穿过'), spot('tunnel', '越江隧道口', 7070, 2830, 260, 62, 1.62, '引道淹了一半'), spot('lock', '北河口水闸', lk.x, lk.z, 190, 110, 1.35, '闸门卡死，泵站停转'),
  spot('stadium', '体育场', -7450, -900, 215, 190, .3, '看台环在积水边上'), spot('power', '西岸电厂', -11600, 5650, 420, 300, .15, '三座冷却塔塌了一座'), spot('post', '废弃岗哨', -4900, -5650, 130, 100, .35, '企业清剿时留下的，已经没人'),
  spot('moor', '积水街区', -6900, 1500, 170, 130, .25, '楼脚泡在水里，水面上架着走道'), spot('t_west', '城西聚居地', -13600, -7600, 460, 330, .12, '粮仓、集市、停车场'), spot('t_south', '城南聚居地', 14700, 11200, 420, 300, -.1, '菜棚和加工厂'), spot('t_north', '城北聚居地', 12000, -9000, 400, 290, .3, '码头和货栈'),
  spot('clean', '清理过的街区', 8950, -720, 210, 160, .05, '第 658 章以后（推测）'),
];
export const placeAt = within(SPOTS.map(s => [s.id, s.p]));
/** 菌毯冒头的地方 [x, z, 半径]：地铁口、地下商场和几栋楼。没有大母巢（267） */
export const MYCEL: [number, number, number][] = [[830, -760, 105], [-230, 1430, 130], [7050, 2700, 90], [-3700, -4550, 85], [2350, 4350, 80], [-1750, 6900, 75], [8700, 650, 80], [3950, -2350, 70], [-6450, -1150, 65], [-2850, 2600, 60]];
export const hiveAt = (x: number, z: number) => { /* 手工做的两处自己摆菌毯，不再整条街染红 */ const p = placeAt(x, z); if (p === 'metro' || p === 'mall') return 0; let k = 0; for (const [a, b, r] of MYCEL) { const u = x - a, v = z - b, d = u * u + v * v < r * r * 2.25 ? Math.sqrt(u * u + v * v) : 1e9; if (d < r * 1.5) k = Math.max(k, 1 - smooth(.3, 1.15, d / r + .3 * wn(x, z, 60, 37))); } return k; };
/** 弹坑：烧毁的几片里最密，菌毯冒头的地方四周也有 [x, z, 半径, 深] */
export const HOLES: [number, number, number, number][] = (() => { const o: [number, number, number, number][] = [], put = (x: number, z: number, r: number) => { if (riverD(x, z) > r + 30 && creekD(x, z) > r + 12 && !placeAt(x, z, r + 6)) o.push([x, z, r, r * .34]); };
  BURNS.forEach(([a, b, R], i) => { for (let k = 0; k < R / 15; k++) { const t = hash3(i, k, 5) * 6.283, d = R * Math.sqrt(hash3(i, k, 6)); put(a + Math.cos(t) * d, b + Math.sin(t) * d, 6 + 16 * hash3(i, k, 7) ** 2.5); } });
  MYCEL.forEach(([a, b, R], i) => { for (let k = 0; k < 9; k++) { const t = hash3(i, k, 8) * 6.283, d = R * (.7 + 1.5 * hash3(i, k, 9)); put(a + Math.cos(t) * d, b + Math.sin(t) * d, 4 + 7 * hash3(i, k, 10) ** 2); } }); return o; })();
const HG = new Map<number, number[]>(); HOLES.forEach(([x, z, r], i) => { for (let a = Math.floor((x - r * 1.6) / 64); a <= Math.floor((x + r * 1.6) / 64); a++) for (let b = Math.floor((z - r * 1.6) / 64); b <= Math.floor((z + r * 1.6) / 64); b++) { const k = a * 4096 + b, q = HG.get(k); if (q) q.push(i); else HG.set(k, [i]); } });
/** 弹坑挖下去（负）或坑沿堆起来（正）多少米 */
export const holeAt = (x: number, z: number): number => { const q = HG.get(Math.floor(x / 64) * 4096 + Math.floor(z / 64)); if (!q) return 0; let h = 0; for (const i of q) { const [a, b, r, dep] = HOLES[i], d = Math.hypot(x - a, z - b) / r; if (d < 1.6) h += d < 1 ? -dep * (1 - d * d) : dep * .3 * (1 - (d - 1) / .6) * smooth(1, 1.12, d); } return h; };
