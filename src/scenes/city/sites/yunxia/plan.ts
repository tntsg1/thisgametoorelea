// 云下市的平面。写到的：战前的大都市，三个都市圈之一的核心（145、448）；废墟里有母巢，企业一直除不掉（267、655）；第 658 章列入第一批无害化处理的地区；
// 联盟在这里建过存档点（709）、开放了定居点（730），后来叫特区（855）；周边的聚居地靠商路和战前留下的东西很富裕（363）。
// 街道、水系、分区、楼高、母巢的样子书里都没有写，这里全是推测：一条大江从西南的山口进城，绕过一个湖，在市中心拐弯，往东北出城。坐标 ll:120.9,30.1，米，x 向东、z 向南。
import { clamp, noise2, smooth } from '../../../../shared/noise.ts';
import { Field, Path, curve, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
export const SITE = 'll:120.9,30.1';
/** 章号：母巢处理完、存档点、定居点开放、特区 */
export const T = { cured: 658, save: 709, open: 730, zone: 855 } as const;
const K = (a: P[]): P[] => a.map(([x, z]) => [x * 1000, z * 1000]);

// ───────── 水 ─────────
/** 大江在城里和两头的走线（公里），world/rivers.json 里的 yunxia 用的是同一条，两边对得上 */
export const RIVER_KM: P[] = [[-5.6, 25], [-6, 22], [-5.8, 19], [-7.4, 16.4], [-9.4, 14.2], [-10.6, 11.6], [-9.2, 9.2], [-5.8, 8.7], [-2, 9.2], [1.5, 8], [3.8, 5], [3.8, 1.6], [2.95, -1.6], [4.5, -4.5], [8.2, -5.1], [11.2, -6.6], [12.5, -9.8], [14.6, -13], [20.6, -15.5], [27, -15.6]];
export const RIVER = curve(K(RIVER_KM), 260), LV = 2; const RN = RIVER.length - 1;
/** 半宽和全局河流同一条公式（water.ts 的 halfOf）：从 195 米渐宽到 320 米 */
const halfAt = (i: number) => 195 + 125 * i / RN;
const river = new Path([RIVER], 3200), edgeN = (x: number, z: number, d: number) => d < 320 ? 16 * wn(x, z, 420, 31) + 5 * wn(x, z, 90, 32) : 0;
/** 离江岸多远，江里是负数 */
export const riverD = (x: number, z: number) => { const q = river.near(x, z); if (!q) return 1e4; const h = halfAt(q.i), k = smooth(1500, -300, outAt(x, z)); return q.d - h * (1 + .1 * k * noise2(x / 2600, z / 2600, 33)) + k * edgeN(x, z, Math.abs(q.d - h)); };
/** 江的哪一边：正数是西岸、北岸（主城），负数是江东和南岸 */
const wide = new Path([RIVER], 24000, undefined, 3000);
export function side(x: number, z: number): number { const q = wide.near(x, z); if (!q) return 1; const a = wide.a[q.i], b = wide.b[q.i]; return (b[1] - a[1]) * (x - a[0]) - (b[0] - a[0]) * (z - a[1]) > 0 ? q.d : -q.d; }
/** 城西南的湖，三条湾，两座岛 */
export const LAKE = curve(K([[-7, 3.1], [-6.3, 2.35], [-5.3, 2.7], [-4.7, 2.2], [-3.6, 2.55], [-2.75, 3.2], [-3.1, 4], [-2.5, 4.7], [-3, 5.5], [-3.9, 5.2], [-4.4, 6.1], [-5.6, 6.3], [-6.1, 5.4], [-7.2, 5.7], [-7.9, 4.7], [-7.3, 4]]), 120, true), ISLES = [curve(K([[-5, 3.7], [-4.45, 3.5], [-4.1, 3.85], [-4.5, 4.25], [-5.1, 4.1]]), 60, true), curve(K([[-6.35, 4.35], [-6.05, 4.2], [-5.95, 4.55], [-6.3, 4.7]]), 40, true)];
const LB = [-8900, 1300, -1500, 7300], lakeF = new Field(LB[0], LB[1], LB[2], LB[3], 60, (x, z) => sdPoly(LAKE, x, z));
export const lakeD = (x: number, z: number) => { if (x < LB[0] || x > LB[2] || z < LB[1] || z > LB[3]) return 1e4; const d = lakeF.at(x, z) + 9 * wn(x, z, 150, 34); return d > 200 ? d : Math.max(d, ...ISLES.map(p => -sdPoly(p, x, z))); };
/** 老城的水巷：三条，连着湖和江 */
export const CANALS: P[][] = [curve(K([[-2.62, 4.72], [-1.7, 4.95], [-.6, 4.62], [.6, 4.9], [1.7, 4.66], [3.3, 5.1]]), 60), curve(K([[-.62, 4.62], [-.42, 5.6], [-.95, 6.5], [-.7, 7.6], [-.9, 9]]), 60), curve(K([[.62, 4.9], [1.05, 5.9], [.85, 6.7], [1.75, 7.6]]), 60)];
const canal = new Path(CANALS, 260); export const canalD = (x: number, z: number) => { const q = canal.near(x, z); return q ? q.d - 8.5 : 1e4; };

// ───────── 分区 ─────────
/** 建成区外缘：沿江、沿铁路和通山口的路长出去，不是圆的 */
export const OUT: P[] = curve(K([[-2, -10.6], [1.2, -9.9], [3.6, -8.6], [6.4, -9.8], [9.4, -9.4], [11, -8], [12.8, -5.6], [12.2, -2.6], [10.3, -.5], [11.7, 2.4], [10.2, 4.7], [7.3, 5.5], [6.3, 7.7], [3.9, 9.4], [.8, 10.2], [-1.4, 11.6], [-4.6, 11.9], [-6.9, 10.7], [-8.6, 10.4], [-9.4, 8.2], [-12.4, 7.5], [-13.2, 4.7], [-11.3, 2.7], [-12.9, .3], [-12.1, -2.7], [-9.5, -3.7], [-9.9, -6.5], [-7.3, -7.9], [-5.3, -7.3], [-4.3, -9.7]]), 200, true);
export const BOUNDS: [number, number, number, number] = [-17400, -15000, 17000, 16400];
const outer = new Field(BOUNDS[0] - 400, BOUNDS[1] - 400, BOUNDS[2] + 400, BOUNDS[3] + 400, 100, (x, z) => sdPoly(OUT, x, z));
/** 建成区往外为正（米） */
export const outAt = (x: number, z: number) => outer.at(x, z) + 300 * wn(x, z, 1500, 22) + 90 * wn(x, z, 380, 23);
/** 1 = 按规划。规划的地面就是真实高程，过渡带只用来接岸线 */
export const weightAt = (x: number, z: number) => { const e = Math.min(x - BOUNDS[0], BOUNDS[2] - x, z - BOUNDS[1], BOUNDS[3] - z); return e <= 6 ? 0 : (1 - smooth(2100, 3300, outer.at(x, z) + 420 * wn(x, z, 1700, 21))) * smooth(6, 500, e); };
/** 几处中心：市中心、江东、北区、西站。[x, z, 半径, 最高] */
export const HUBS = { main: [500, -300, 2300, 620], east: [5700, 900, 1500, 400], north: [-1100, -6300, 1500, 260], west: [-7000, -700, 1400, 210] } as const;
export type Ward = 'core' | 'old' | 'east' | 'north' | 'west' | 'lake' | 'south' | 'works' | 'port' | 'none';
export function ward(x: number, z: number): Ward {
  if (outAt(x, z) > 0) return 'none'; const u = x + 150 * wn(x, z, 900, 24), v = z + 150 * wn(x, z, 900, 25);
  if (side(x, z) < 0) return v > 8600 && u < 1800 ? 'south' : 'east'; if (u > 3600 && v < -5400) return 'port'; if (u < -6900 && v < -3100 || u < -10400 && v < 1200) return 'works';
  if (v > 3300 && u > -2500) return 'old'; if (Math.hypot(u - 300, v + 300) < 2700) return 'core'; if (v > 1700 && u < -1900) return 'lake'; return v < -3400 ? 'north' : 'west';
}

// ───────── 路 ─────────
const E = RoadCls.Exp, A = RoadCls.Art, S = RoadCls.St, R = (id: string, p: P[], hw: number, cls: RoadCls, o: Partial<Line> = {}) => road(id, K(p), hw, cls, { ruin: .62, ...o });
/** 跨江的斜拉桥：桥面抬高，两座塔（bridge.ts）。a、b 是引桥两头 */
export const BRIDGE = { a: [2350, 1010] as P, b: [5130, 1190] as P, top: 26 };
export const LINES: Line[] = [
  R('ring', [[-2.5, -2.7], [.2, -3.75], [2.2, -3.5], [5.6, -2.3], [6.75, .5], [6, 3.3], [4.9, 4.1], [2.1, 4.05], [-.4, 3.3], [-2, 2.1], [-2.9, -.2]], 15, E, { closed: true, ruin: .36 }),
  R('outer', [[-8.5, -4.5], [-4.4, -6.7], [.4, -7.7], [4.6, -7.4], [7.6, -4.9], [8.7, -2.4], [9.2, 1.2], [8, 4.1], [5.6, 6.2], [2.6, 6.75], [-.1, 6.35], [-3, 6.95], [-6.4, 7], [-9.2, 5.6], [-10.2, 1.5], [-9.9, -2]], 15, E, { closed: true, ruin: .36 }),
  R('w1', [[2.2, -.45], [-.9, -1.1], [-4.2, -1.05], [-7.2, -.1], [-10, -.9], [-13.2, .1], [-17.4, 1.1]], 14, A),
  R('n1', [[.75, -1.1], [.55, -4], [-.9, -6.8], [-1.5, -10.4], [-.7, -15]], 14, A),
  R('s1', [[-.75, 1.7], [-.62, 4.3], [-1.35, 6.6], [-1.5, 8.2], [-1.3, 10.6], [-2.4, 13], [-3, 16.4]], 12, A, { through: true }),
  { id: 'e1', pts: curve(K([[1.25, .95], [2.35, 1.01], [5.13, 1.19], [7.4, 1], [10.9, 1.5], [17, 2.9]]), 120), hw: 15, cls: A, ruin: .5 },
  R('ne', [[1.4, -2.3], [2.1, -5.6], [4.9, -7.15], [8.4, -8.4], [9.4, -12], [9.9, -15]], 12, A),
  R('nw', [[-1.4, -1.9], [-4.6, -4.1], [-7.4, -5.6], [-11.8, -9], [-15, -11.8]], 12, A),
  R('sw', [[-1.95, 1.15], [-4.6, .9], [-7.9, 1.5], [-9.9, 4.4], [-12, 6.6], [-17.4, 8.6]], 12, A),
  R('lk', [[-1.7, 3.35], [-1.95, 5.6], [-3.6, 6.9]], 9, S), R('e2', [[5.2, -3.4], [5.6, -.6], [5.35, 2.5], [5.75, 5], [4.9, 7.9], [3.4, 11.4]], 11, A),
  R('e3', [[4.6, -2.7], [8.2, -2], [10.4, -2.7], [17, -5.2]], 11, A), R('e4', [[8.7, -4.2], [8.62, -1], [8.9, 3], [10.6, 6.2], [12.4, 10.6]], 10, A),
  R('n2', [[-5.3, -8.8], [-4.7, -4.2], [-4.4, -1], [-4.6, .9]], 10, A), R('n3', [[-8.2, -8.2], [-7.6, -5.4], [-6.5, -2.9], [-6.45, -1.2], [-6.9, -.1], [-7.9, 1.5]], 10, A),
  R('pt', [[2.1, -5.6], [5.4, -6.2], [9.6, -7.5], [10.9, -9.5]], 9, S), R('n4', [[-8.5, -4.5], [-4.9, -5.1], [-1, -5], [2.1, -5.6]], 9, S),
  R('w2', [[-13, 3.6], [-10.2, 2.9], [-7.9, 1.5]], 9, S), R('o1', [[-1.95, 5.6], [-.1, 5.55], [1.9, 5.7], [2.9, 6.6]], 6, S), R('o2', [[-.6, 4.3], [.5, 4.4], [1.6, 4.25]], 6, S),
  R('st', [[-7.4, 8.3], [-5.9, 7.7], [-3, 8.1], [-1.5, 8.2]], 8, S), R('sb', [[-7.2, 10.6], [-4.4, 10.3], [-1.3, 10.6], [1.2, 9.4], [3.6, 7.6]], 8, S),
];
export const RAIL: Line[] = [{ id: 'rail', pts: curve(K([[-17.4, -1.5], [-11, -2.3], [-7.2, -1.85], [-4.6, -2.3], [-2.4, -4.6], [1.2, -8.3], [6.2, -9.1], [9.6, -13.4], [10, -15]]), 120), hw: 11, cls: RoadCls.Rail, ruin: .6 }];
export const REGION = curve(K([[-13, -13.6], [-1.8, -14.2], [10.6, -13.4], [15.8, -8.4], [15.8, 3], [14.2, 8], [8.5, 13], [-1.5, 15.8], [-10.5, 15.2], [-16.4, 10.6], [-16.8, 0], [-15.6, -8]]), 700, true);

// ───────── 手工场地 ─────────
export interface Lot { id: string; name: string; x: number; z: number; a: number; b: number; r: number; p: P[] }
const lot = (id: string, name: string, x: number, z: number, a: number, b: number, r = 0): Lot => { const c = Math.cos(r), s = Math.sin(r); return { id, name, x, z, a, b, r, p: ([[-a, -b], [a, -b], [a, b], [-a, b]] as P[]).map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]) }; };
/** 母巢的场地：地铁枢纽和四周的高楼，菌伞从这里撑开 */
export const HIVE: P = [120, 520];
export const LOTS: Lot[] = [
  { ...lot('hive', '云下市母巢', HIVE[0], HIVE[1], 450, 450), p: Array.from({ length: 28 }, (_, i): P => { const t = i / 28 * Math.PI * 2, k = 440 * (1 + .1 * noise2(Math.cos(t) * 1.4 + 3, Math.sin(t) * 1.4, 71)); return [HIVE[0] + Math.cos(t) * k, HIVE[1] + Math.sin(t) * k]; }) },
  lot('camp', '云下市定居点', 7050, -3500, 1050, 560, .1),
  lot('station', '云下西站', -7150, -1480, 520, 325, 0),
  lot('stadium', '江东体育场', 7750, 2150, 260, 230, .3),
  lot('opera', '江湾歌剧院', 3190, 2400, 200, 170, .05),
  lot('tower', '山顶电视塔', 700, 10350, 150, 130, .2),
  lot('pagoda', '湖心岛', -4590, 3870, 255, 185, 0),
  lot('port', '内河码头', 5850, -5352, 600, 200, -.13),
  lot('fort', '企业的清剿前哨', -3350, -8250, 330, 260, -.2),
  lot('plant', '热电厂', -11100, -1200, 420, 330, .1),
  lot('uni', '云下大学', -3300, -5650, 420, 330, .3),
  lot('market', '老城水街', 640, 4850, 350, 135, 0),
];
export const lotOf = (id: string) => LOTS.find(q => q.id === id)!;
/** 水街的房子：场地坐标、朝向、半宽、半深、几层、编号、正面朝哪边、离河第几排。外观和内部剖面用同一张表 */
export interface Home { s: number; t: number; a: number; w: number; d: number; fl: number; k: number; f: 1 | -1; row: number }
export const waterD = (s: number, t: number): number => { const q = lotOf('market'), c = Math.cos(q.r), n = Math.sin(q.r); return canalD(q.x + s * c - t * n, q.z + s * n + t * c); };
export const waterHomes = (): Home[] => { const D = waterD, o: Home[] = [], used: [number, number, number][] = []; let k = 0; for (const [row, [d0, d]] of ([[12, 4.6], [30, 5], [49, 5.2], [68, 5], [88, 5.2], [108, 5]] as const).entries()) for (let s = -336; s < 336; s += 2.4) for (const e1 of [-1, 1]) { let t = e1 * 134, ok = false; for (let j = 0; j < 262; j++) { if (Math.abs(D(s, t) - d0) < 1.2) { ok = true; break; } t -= e1 * 1; } if (!ok || Math.abs(t) > 124 || Math.abs(s + 172) < 5 || Math.abs(s - 60) < 5 || Math.abs(s - 236) < 5) continue; const a = Math.atan2(D(s, t + 2) - D(s, t - 2), D(s + 2, t) - D(s - 2, t)) - Math.PI / 2, w = 4 + (k * 13 % 7) * .55, R = Math.hypot(w, d); if (!used.some(u => Math.hypot(u[0] - s, u[1] - t) < u[2] + R * .74)) { used.push([s, t, R * .74]); o.push({ s, t, a, w, d, fl: 2 + (k * 7 % 5 === 0 ? 1 : 0) - (k % 6 === 2 ? 1 : 0), k, f: row % 2 ? 1 : -1, row }); } k++; } return o; };
const inLot = LOTS.map(q => ({ q, c: Math.cos(q.r), s: Math.sin(q.r) }));
/** 离场地边多远，负数在里面 */
export const lotD = (id: string, x: number, z: number) => { const { q, c, s } = inLot.find(e => e.q.id === id)!, u = Math.abs((x - q.x) * c + (z - q.z) * s) - q.a, v = Math.abs((z - q.z) * c - (x - q.x) * s) - q.b; return Math.max(u, v); };

// ───────── 引擎要的几张图 ─────────
export function zoneAt(x: number, z: number, place?: string): Z {
  if (place) return Z.Place; const w = ward(x, z), o = outAt(x, z), n = wn(x, z, 900, 28), m = wn(x, z, 1500, 29);
  switch (w) {
    case 'none': return o < 900 + 700 * m ? (n > -.1 ? Z.Village : Z.Field) : m > -.12 || o > 1250 ? Z.Field : Z.Wild; // 过渡带里不种树：那里是真实地形，植被由地形自己长
    case 'core': return Math.hypot(x - HUBS.main[0], z - HUBS.main[1]) < 1500 + 260 * n ? Z.Core : Z.Urban;
    case 'old': return z < 4000 && n > 0 ? Z.Urban : Z.OldRes; case 'port': case 'works': return n > .42 ? Z.OldRes : Z.Industry;
    case 'east': return Math.hypot(x - HUBS.east[0], z - HUBS.east[1]) < 850 + 200 * n ? Z.Core : o > -500 ? Z.OldRes : m > .2 ? Z.Estate : n > .3 ? Z.Unfinished : n > -.25 ? Z.Urban : Z.Estate;
    case 'south': return n > .1 ? Z.OldRes : Z.Village; case 'lake': return n > .05 ? Z.OldRes : Z.Urban; case 'north': return Math.hypot(x - HUBS.north[0], z - HUBS.north[1]) < 1200 ? Z.Urban : m > .1 ? Z.Estate : n > .35 ? Z.Unfinished : n > -.15 ? Z.OldRes : Z.Urban;
    default: return m > .28 ? Z.Estate : n > .32 ? Z.OldRes : Math.hypot(x - HUBS.west[0], z - HUBS.west[1]) < 1300 || n > -.05 ? Z.Urban : Z.Estate;
  }
}
/** 楼高：每处中心往外一级级矮下去，簇与簇之间留出低谷；湖边和老城一直是矮的 */
export function heightAt(x: number, z: number, _b: number, r: () => number): number {
  const u = r(), t = r(), n = noise2(x / 900, z / 900, 61), m = noise2(x / 340, z / 340, 62); let top = 0; for (const [a, b, R0, H] of Object.values(HUBS)) { const d = Math.hypot(x - a, z - b) / R0; top = Math.max(top, H * (1 - smooth(.12, 1.5, d + .16 * n))); }
  const low = 1 - .75 * (1 - smooth(200, 900, lakeD(x, z))), h = 26 + 42 * u * u + top * (.42 + .42 * u + .22 * n + .1 * m) + (t > .9 ? top * .3 : 0); return clamp(h * low, 14, 640);
}
export const denseAt = (x: number, z: number) => { const o = outAt(x, z); return 1 - smooth(-900, 120, o); };
/** 草木：两百年没人管，湖边和城缘长回树林；市中心被菌伞挡住光，几乎不长东西 */
export const wildAt = (x: number, z: number) => clamp(.4 + .34 * smooth(-1700, 100, outAt(x, z)) + .3 * wn(x, z, 1300, 30) + .16 * noise2(x / 320, z / 320, 35) + .2 * (1 - smooth(60, 700, lakeD(x, z))) - .36 * (1 - smooth(900, 2300, Math.hypot(x - HIVE[0], z - HIVE[1]))), .04, .86);
/** 菌毯：从枢纽往外沿街伸出几条，江把它挡在西岸（推测） */
export function hiveAt(x: number, z: number): number { const dx = x - HIVE[0], dz = z - HIVE[1], d = Math.hypot(dx, dz); if (d > 4200) return 0; const a = Math.atan2(dz, dx), L = 2250 + 780 * Math.cos(2 * a - .9) + 420 * Math.cos(5 * a + 1.1) + 620 * noise2(x / 900, z / 900, 81); return d > L || side(x, z) < 0 ? 0 : smooth(0, .5, 1 - d / L); }
/** 特区扩建以后有人住的一圈 */
export const lived = (x: number, z: number, ch: number) => ch >= T.open && lotD('camp', x, z) < (ch >= T.zone ? 260 : 40);
/** 湖心岛通北岸的堤道：石堤夹五座拱桥 */
export const DYKE = curve([[-4560, 3560], [-4480, 3250], [-4560, 2850], [-4480, 2480], [-4500, 2170]] as P[], 20);
