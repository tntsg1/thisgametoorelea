// 旧太空电梯的基座：地形、网格、街区共用的外形。东 x、南 z，单位米，原点是主缆的中线。
// 缆绳是往上拉的，所以正中间不是地基，是一口锚井：股缆在井里散开，一股股锚进岩层。井上架着六条腿的塔，挡风、挡雷、给爬升车装货。
// 依据：赤道、大荒漠正中（389），选在没有台风、不在板块边上的地方（502）；从一座塔变成一座山、更大的山（502）；西原料、北物流、东总装、南能源（502）。尺寸和四个斜角上的分区是推测。
import { BASE } from './cable.ts';
import { D2R, R } from './geo.ts';
import { clamp, G, gnoise3, smooth } from './noise.ts';
/** 地面的海拔 */ export const LEVEL = 426;
/** 锚井：半径、深 */ export const PIT = 262, DEEP = 300;
/** 围墙：四边离中心多远；斜角上 |x|+|z| 到多少 */ export const EDGE = 9800, CHAMFER = 14200;
/** 塔：六条腿，每条朝哪边（弧度，从正东往南转）；塌了以后还剩多高 */
export const LEGS = [30, 90, 150, 210, 270, 330].map(a => a * Math.PI / 180), TOP = 3200, LEFT = [620, 1540, 2480, 1960, 1190, 430] as const;
/** 高 h 处腿离中线多远 */ export const reach = (h: number): number => 190 + 760 * Math.exp(-h / 780);
/** 到围墙的距离，里面是负的 */ export const outside = (x: number, z: number): number => { const a = Math.abs(x), b = Math.abs(z); return Math.max(a - EDGE, b - EDGE, (a + b - CHAMFER) * .7071); };
/** 基座自己布置的范围：塔脚、四条臂、四个斜角上的区。别处照旧是一格格的街区 */ export const own = (x: number, z: number, r = 0): boolean => { const a = Math.abs(x) - r, b = Math.abs(z) - r, p = (Math.abs(x) + Math.abs(z)) * .7071, q = Math.abs(Math.abs(x) - Math.abs(z)) * .7071; return Math.max(a, b) < 2900 || Math.min(a, b) < 1420 && Math.max(a, b) < 9900 || z - r > 0 && a < 2320 && z + r > 5200 && b < 9100 || p - r < 6800 && q - r < 1850 || outside(x, z) > -260 - r && outside(x, z) < 330 + r || z > 0 && x > 1800 && z - r < 8800 && z + r > 8200 && x < 6700 + r; };
const n3 = (x: number, y: number, k: number) => { gnoise3(x, y, k); return G.v; };
/** 地面压平几分 */ export const level = (x: number, z: number): number => smooth(2600, 500, outside(x, z));
/** 比地面高多少：锚井挖下去；荒废以后沙子一片片漫进来 */
export function rise(x: number, z: number, ruin: boolean): number { const r = Math.hypot(x, z); if (r < PIT + 60) return -(DEEP + 6) * smooth(PIT + 34, PIT + 8, r); if (!ruin) return 0; const a = n3(x / 1500, z / 900, 61.3) + .55 * n3(x / 420, z / 260, 62.7) + .22 * n3(x / 120, z / 80, 63.1); return 9.5 * smooth(.12, 1.05, a + .35 * smooth(-2600, 0, outside(x, z))) * smooth(320, 700, r); }
/** 经纬度 → 离主缆中线东、南多少米。太远时返回 undefined */
export function fromBase(lon: number, lat: number): [number, number] | undefined { if (Math.abs(lon - BASE.lon) > .13 || Math.abs(lat - BASE.lat) > .13) return; return [(lon - BASE.lon) * D2R * R * Math.cos(BASE.lat * D2R), (BASE.lat - lat) * D2R * R]; }
export { clamp };
