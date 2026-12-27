// 黑蟒山：马州中部像巨蟒一样盘着的山，灰狼军残部藏在主峰背后的山谷里。坐标 ll:85.683,22.943，米，x 向东、z 向南。规划和分期。
// 写到的：山形蜿蜒像一条巨蟒，从山村走过去要好几天，中间隔着另一座山，一路是密林和长满荆条的灌木丛，听得见狼嚎；灰狼军的人在一带巡逻，防着附近城里的民兵，找他们要到山背后的树林里去（870）；
//   残部躲在马州的山沟里，守着阿赖扬的骨灰，隔一阵就和猛犸国的边军打一仗（864）；领头的戈帕尔原来是参谋，扎伊德来谈判的时候，十来把枪指着他（870）；没过多久就被招安，去了蛇州（872、881）。
// 推测：整座山用真实地形；营地放在主峰北面一条藏在山后的谷地里，营房、岗哨、仓库、骨灰石龛的样子和位置。
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { distLine, inside, sdPoly, type P } from '../../poly.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:85.683,22.943', BOX: [number, number, number, number] = [-2900, -2800, 2900, 2800];
/** 躲进山里、站稳脚、被招安离开、长草 */ export const T = { hide: 849, dig: 855, gone: 872, grass: 890 } as const;
/** 谷底：从谷口往里走，[x, z, 高] */
export const FLOOR: [number, number, number][] = [[-2250, -2900, 240], [-2060, -2560, 243], [-1870, -2200, 246], [-1690, -1870, 249], [-1450, -1580, 251], [-1270, -1260, 254], [-1240, -920, 257], [-1040, -640, 261], [-760, -520, 264], [-460, -470, 270], [-250, -330, 284]];
export const AXIS: P[] = FLOOR.map(q => [q[0], q[1]]);
/** 离谷底中线多远，谷底该有多高 */
export const floorAt = (x: number, z: number): { d: number; h: number } => { let d = 1e9, h = 0; for (let i = 0; i + 1 < FLOOR.length; i++) { const [ax, az, ah] = FLOOR[i], [bx, bz, bh] = FLOOR[i + 1], dx = bx - ax, dz = bz - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), q = Math.hypot(x - ax - u * dx, z - az - u * dz); if (q < d) { d = q; h = mix(ah, bh, u); } } return { d, h }; };
/** 上山的小路：从营地绕上主峰的垭口，再下到南坡 */
export const PATH: P[] = [[-420, -430], [-330, -240], [-430, -40], [-560, 120], [-420, 260], [-250, 330], [-330, 480], [-520, 600], [-420, 740], [-300, 860], [-420, 980], [-560, 1100], [-470, 1240], [-330, 1380], [-430, 1520], [-260, 1640], [-300, 1800], [-60, 1880], [120, 2000], [200, 2120]];
const box = (x: number, z: number, a: number, b: number): P[] => [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b]];
export interface Lot { id: string; p: P[] }
export const LOTS: Lot[] = [{ id: 'up', p: box(-590, -480, 490, 330) }, { id: 'low', p: box(-1460, -1240, 370, 900) }, { id: 'crest', p: box(0, 1270, 2050, 130) }, { id: 'south', p: box(200, 2060, 100, 80) }];
export const lotOf = (id: string): Lot => LOTS.find(q => q.id === id)!;
export const lotAt = (x: number, z: number, m = 0): string | undefined => { for (const q of LOTS) if (m ? sdPoly(q.p, x, z) < m : inside(q.p, x, z)) return q.id; return undefined; };
export const slopeAt = (x: number, z: number): number => Math.hypot(dem(x + 60, z) - dem(x - 60, z), dem(x, z + 60) - dem(x, z - 60)) / 120;
export const weightAt = (x: number, z: number): number => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(6, 560, e + Math.min(60, Math.max(0, e) * .5) * wn(x, z, 400, 41)); };
/** 谷底铺平，两边接回真实的山坡；山坡上加一点石头棱 */
export const plain = (x: number, z: number): number => { const f = floorAt(x, z), r = dem(x, z), k = smooth(290, 62, f.d), s = slopeAt(x, z), rock = smooth(.35, .8, s); return mix(r + rock * (9 * Math.abs(wn(x, z, 130, 35)) + 3 * wn(x, z, 38, 36)) + 1.2 * wn(x, z, 90, 37), f.h + 1.1 * wn(x, z, 60, 38) - 1.1 * smooth(13, 3, f.d) * smooth(-490, -540, x), k); };
/** 树林里空出来的地方：谷底中间、小路、南坡的林间空地。0 是密林，1 是空地 */
export const open = (x: number, z: number): number => { const n = 16 * wn(x, z, 60, 39) + 7 * wn(x, z, 21, 40); return Math.max(z > -2100 ? smooth(46, 26, floorAt(x, z).d + n - 26 * smooth(70, 30, Math.hypot(x + 475, z + 455))) : 0, smooth(5, 2, distLine(PATH, x, z)), smooth(34, 20, Math.hypot(x - 200, z - 2070) + n * .6)); };
export { clamp, dem, distLine, mix, smooth, wn, type P };
