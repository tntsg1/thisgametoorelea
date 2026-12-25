// 十号定居点和金色海岸号的规划数据。坐标 ll:112.30,21.52，米，x 向东、z 向南，原点在村子中间。只放数据和几何，不画东西。
// 依据（资料-海涯行省.md，916–935）：不到两千人的渔村；约两人高的围墙围成一圈，自建的一层平房沿几条直路排开，靠海那条街家家门口挂着晒鱼的架子；北门外公路旁是集市；礁石海岸上立着两条混凝土码头，停渔船和打捞船；有公路、电线杆、信号塔。
// 金色海岸号（919）：战前考察船，搁浅在沙滩上，船底有大洞，长满海藻；旁边有带棚子和小栈桥的木屋。
// 推测的：村子多大、每条街在哪儿、码头多长、船多长。二到十号定居点 899 章写到已经连起来，所以从 899 画起，916 以后是书里写到的样子。
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { Field, Path, sdPoly, type P } from '../../poly.ts';
import { RoadCls, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:112.30,21.52', BOX: [number, number, number, number] = [-1900, -1000, 1100, 1000];
export const T = { found: 899, full: 916 } as const;
/** 围墙 */
export const WALL: P[] = [[-214, -262], [-120, -322], [20, -338], [168, -318], [252, -236], [268, -60], [258, 120], [236, 244], [90, 268], [-60, 272], [-196, 262], [-236, 180], [-240, 0], [-232, -150]];
/** 北门、南门在墙上的位置 */
export const GATE = { n: [20, -338] as P, s: [15, 270] as P } as const;
/** 几条直路 */
export const STREETS: { id: string; p: P[]; hw: number }[] = [
  { id: 'main', p: [[20, -338], [20, 226]], hw: 4 }, { id: 'west', p: [[-118, -296], [-118, 226]], hw: 3 }, { id: 'east', p: [[152, -296], [152, 226]], hw: 3 },
  { id: 'sea', p: [[-216, 226], [236, 226]], hw: 3.6 }, { id: 'mid', p: [[-222, 40], [254, 40]], hw: 3 }, { id: 'north', p: [[-206, -150], [244, -150]], hw: 3 },
];
const sp = new Path(STREETS.map(s => s.p), 120); export const streetD = (x: number, z: number): number => sp.near(x, z)?.d ?? 1e4;
/** 北门外的公路：西边往九号定居点，东边绕过山脚往北去岩山和废弃小镇 */
export const ROAD: P[] = [[-1900, -560], [-1400, -520], [-900, -470], [-420, -425], [20, -412], [300, -430], [455, -500], [520, -640], [540, -820], [548, -1000]];
/** 南门到码头、村子到金色海岸号的小路 */
export const QUAYWAY: P[] = [[15, 226], [15, 300], [4, 328]], TRAIL: P[] = [[-216, 226], [-300, 262], [-520, 268], [-820, 282], [-1080, 300], [-1218, 318]];
export const LINES: Line[] = [road('gong', ROAD, 3.8, RoadCls.New, { from: T.found, ruin: 0, through: true, lamps: false }), road('gate', [[20, -412], [20, -338]], 4, RoadCls.New, { from: T.found, ruin: 0, lamps: false }), road('trail', TRAIL, 1.7, RoadCls.Dirt, { from: T.found, ruin: .1, lamps: false })];
const pr = new Path([ROAD], 200), pt = new Path([TRAIL], 160); export const roadD = (x: number, z: number): number => pr.near(x, z)?.d ?? 1e4, trailD = (x: number, z: number): number => pt.near(x, z)?.d ?? 1e4;
/** 集市在公路北边（918）：定期有卡车来收鱼 */
export const MARKET = { x0: -58, z0: -492, x1: 142, z1: -424 } as const;
/** 两条混凝土码头：从礁石上伸出去 */
export const PIERS = [{ x: -44, z: 322, len: 200, w: 5 }, { x: 96, z: 306, len: 160, w: 4.2 }] as const;
export const TOWER: P = [212, -262];
/** 金色海岸号：船身中点、船头朝向（弧度，朝西北，船尾泡在水里）、往海那边歪多少 */
export const SHIP = { x: -1300, z: 392, a: Math.PI + .34, lean: .2, L: 118, B: 18 } as const, HUT = { x: -1206, z: 352 } as const;

export interface House { x: number; z: number; g: number; a: number; b: number; h: number; seed: number; sea: boolean; late: boolean }
/** 沿街两边排的一层平房，门朝街 */
export const HOUSES: House[] = (() => {
  const o: House[] = [], r = rng(1016), hit = (x: number, z: number, a: number) => o.some(q => Math.max(Math.abs(q.x - x), Math.abs(q.z - z)) < a) || sdPoly(WALL, x, z) > -11; let k = 0;
  for (const s of [STREETS[3], STREETS[0], STREETS[1], STREETS[2], STREETS[4], STREETS[5]]) { const [a, b] = s.p, L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], g = Math.atan2(u[1], u[0]); for (const e of [-1, 1]) for (const row of [0, 1]) { if (row && s.id !== 'main' && s.id !== 'west' && s.id !== 'east') continue; let v = 9 + r() * 4; while (v < L - 8) { const w = 5 + r() * 2.2, d = 4 + r() * 1.1, off = s.hw + 3.2 + d + row * 17.5 + r() * .8, x = a[0] + u[0] * (v + w) - u[1] * e * off, z = a[1] + u[1] * (v + w) + u[0] * e * off; v += w * 2 + 2.6 + r() * 3; if (hit(x, z, 11.2) || row === 0 && STREETS.some(q => q !== s && (q.p[0][0] === q.p[1][0] ? Math.abs(x - q.p[0][0]) : Math.abs(z - q.p[0][1])) < q.hw + Math.max(w, d) + 1) || row && streetD(x, z) < d + 5) continue; if (r() < .05) continue;
    o.push({ x, z, g: g + (e > 0 ? Math.PI : 0) + (r() - .5) * .07, a: w, b: d, h: 2.9 + r() * .5, seed: 1016 + k * 7, sea: s.id === 'sea', late: r() < .45 }); k++; } } }
  return o;
})();

// ───────── 地面 ─────────
const beachF = new Field(BOX[0] - 100, BOX[1] - 100, BOX[2] + 100, BOX[3] + 100, 40, (x, z) => dem(x, z));
/** 村子整成一面缓坡：北边十三米，南边挨着礁石滩七米 */
const slope = (x: number, z: number): number => mix(13.4, 7.2, smooth(-330, 250, z)) + .25 * wn(x, z, 80, 101);
export function shape(x: number, z: number): number {
  const real = beachF.at(x, z), d = sdPoly(WALL, x, z); let h = d < 90 ? mix(slope(x, z), real, smooth(6, 90, d)) : real; const m = Math.max(MARKET.x0 - x, x - MARKET.x1, MARKET.z0 - z, z - MARKET.z1); if (m < 60) h = mix(13.2, h, smooth(0, 60, m));
  /* 南门外往下到礁石滩：别让墙脚悬着 */ if (d > 0 && z > 250 && Math.abs(x - 15) < 330) h = Math.min(Math.max(h, mix(7, 1.2, smooth(262, 330, z))), mix(7.4, 2.6, smooth(262, 330, z))) * smooth(420, 340, z) + h * (1 - smooth(420, 340, z));
  return h - .22 * noise2(x / 23, z / 23, 102);
}
export const edge = (x: number, z: number): number => Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z);
/** 村子、公路、海滩和水边归规划管，别处照海涯的精细地形 */
export function weightAt(x: number, z: number): number {
  const n = 26 * wn(x, z, 150, 103), town = 1 - smooth(110, 250, sdPoly(WALL, x, z) + n), way = 1 - smooth(14, 80, Math.min(roadD(x, z), trailD(x, z)) + n * .3), mk = 1 - smooth(50, 150, Math.max(MARKET.x0 - x, x - MARKET.x1, MARKET.z0 - z, z - MARKET.z1) + n), sea = (1 - smooth(120, 260, Math.hypot(Math.max(Math.abs(x - 15) - 330, 0), Math.max(Math.abs(z - 420) - 170, 0)) + n)), ship = 1 - smooth(130, 280, Math.hypot(x - SHIP.x, (z - SHIP.z) * 1.1) + n);
  return clamp(Math.max(town, way, mk, sea, ship)) * smooth(12, 150, edge(x, z));
}
export { dem, noise2, sdPoly, wn };
