// 黑蟒山南边的山村：坐标 ll:85.75,22.764，米，x 向东、z 向南。规划和分期。
// 写到的：马州的山野村落大多没有人管，连有地的贵族都逃荒走了；年轻人进城找活干或者投了军阀，村里剩下老人和小孩；背背篓的老人干完农活回家，路上有个年轻人向他问黑蟒山怎么走；
//   灰狼军的人隔三差五来要粮，谁家有余粮都得藏好；翻过村子前面那座山，再走好几天才到黑蟒山（870）。
// 推测：村子的具体位置、土坯房和草顶、梯田、老榕树、藏粮食的地窖、荒掉的田有多少。书里没有写村名。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { distLine, inside, sdPoly, type P } from '../../poly.ts';
import { RoadCls, Z, road, wn, type Line } from '../../site.ts';
import { dem } from './dem.ts';

const hash = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export const SITE = 'll:85.75,22.764', BOX: [number, number, number, number] = [-2700, -2700, 2700, 2700];
/** 灰狼军躲进北边的山、问路的那天、灰狼军走了、年轻人陆续回来 */ export const T = { raid: 849, ask: 870, calm: 872, back: 905 } as const;
const D = RoadCls.Dirt; export const LU: P[] = [[260, 4200], [190, 2700], [60, 1900], [-60, 1100], [20, 420], [-20, 0], [-90, -520], [40, -1180], [-60, -1900], [-160, -2700], [-120, -4200]], HENG: P[] = [[-4200, -420], [-2700, -300], [-1500, -160], [-700, -60], [-20, 60], [700, -60], [1500, 40], [2700, -120], [4200, -60]];
export const LINES: Line[] = [road('lu', LU, 1.9, D), road('heng', HENG, 1.6, D)], CUTS = LINES;
export const roadD = (x: number, z: number): number => Math.min(...LINES.map(l => distLine(l.pts, x, z)));
/** 村子：沿南北大路排成一条，再顺着东边的岔路伸出去一截 */
export const VILLAGE: P[] = [[-150, -70], [-160, -190], [-190, -330], [-150, -440], [10, -450], [70, -330], [40, -190], [70, -100], [200, -130], [330, -110], [345, 20], [200, 60], [110, 80], [130, 200], [110, 330], [-40, 340], [-110, 210], [-100, 60], [-150, 30]], YARD: P = [64, 26], TREE: P = [46, -22];
/** 草顶房：都挨着路，前后错开。k 越小越先没人住 */
export interface Hut { x: number; z: number; r: number; a: number; b: number; seed: number; k: number }
export const HUTS: Hut[] = (() => {
  const H: Hut[] = [], q = (i: number, s: number): number => hash(i, s), add = (a: P, b: P, n: number, s: number): void => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; for (let i = 0; i < n * 5; i++) { const d = q(i, s) * L, f = q(i, s + 1) < .5 ? -1 : 1, o = f * (12.5 + 46 * q(i, s + 2) ** 1.7), x = a[0] + ux * d - uz * o, z = a[1] + uz * d + ux * o; if (sdPoly(VILLAGE, x, z) > -7 || roadD(x, z) < 9.5 || Math.hypot(x - YARD[0], z - YARD[1]) < 27 || H.some(h => Math.hypot(h.x - x, h.z - z) < 13.6)) continue; H.push({ x, z, r: Math.atan2(uz, ux) + (f > 0 ? 0 : Math.PI) + (q(i, s + 3) - .5) * .5, a: 3.3 + q(i, s + 4) * 1.6, b: 2.1 + q(i, s + 5) * .5, seed: H.length + 300, k: q(i, s + 6) }); } };
  add([-85, -440], [-20, 0], 22, 11); add([-20, 0], [25, 330], 16, 31); add([20, 50], [340, -50], 14, 51); add([-20, 50], [-150, 0], 4, 71); return H;
})();
export const homeD = (x: number, z: number): number => { let d = 1e9; for (const h of HUTS) d = Math.min(d, (h.x - x) ** 2 + (h.z - z) ** 2); return Math.sqrt(d); };
export const lotAt = (x: number, z: number, m = 0): string | undefined => (m ? sdPoly(VILLAGE, x, z) < m : inside(VILLAGE, x, z)) ? 'village' : undefined;
export const slopeAt = (x: number, z: number): number => Math.hypot(dem(x + 80, z) - dem(x - 80, z), dem(x, z + 80) - dem(x, z - 80)) / 160;
export const plain = (x: number, z: number): number => dem(x, z) + .6 * wn(x, z, 160, 35) + .2 * wn(x, z, 50, 36);
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(6, 540, e + Math.min(60, Math.max(0, e) * .5) * wn(x, z, 400, 41)); };
/** 村子周围的田，越远越零碎 */ export const fieldAt = (x: number, z: number): boolean => { const d = sdPoly(VILLAGE, x, z); return d > 9 && d < 330 + 250 * wn(x, z, 380, 31) && slopeAt(x, z) < .12 && wn(x, z, 210, 33) > -.3; };
/** 哪些田一直荒着：地主跑了，种地的人手也不够。打仗那几年荒得最多 */ export const idle = (x: number, z: number, ch: number): boolean => wn(x, z, 150, 71) > (ch < T.raid ? .35 : ch < T.back ? -.12 : .22);
/** 林子的边：北坡密，村子附近稀 */ export const woods = (x: number, z: number): number => clamp(smooth(420, 1000, Math.hypot(x, z) + 260 * wn(x, z, 300, 72)) * (.55 + .5 * smooth(300, -900, z)));
export const zoneAt = (x: number, z: number): Z => lotAt(x, z) ? Z.Place : fieldAt(x, z) ? Z.Field : Z.Wild;
export { clamp, dem, mix, sdPoly, smooth, wn, type P };
