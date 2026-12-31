// 清泉市东区和东南产业区，战前的样子：范围和标高。只有数据，地形、分区和模型都用它。
// 写到的：巨蛋是东区核心商圈里的动物园，全名第三生态保护园，全封闭，一楼是透明笼子的观赏区，控制室在三楼（289–292）；地铁站和它的地下一层相通（293）；附近有商业广场（289）和剧院（297）；产业集中在城市东南角，沿二环、三环呈扇形（31）。
// 推测的：环形商场、剧院完好时的样子、产业区里每一座厂房和它们的先后。
import { smooth } from '../../../../../shared/noise.ts';
import { bbox, type Box, type P } from '../../../poly.ts';
export { PLAZA_O } from '../../../ruins/polys.ts';
import { PLAZA_A, PLAZA_O, RUINS, THEATRE_A, THEATRE_O } from '../../../ruins/polys.ts';

export interface East { id: string; p: P[]; b: Box; o: P; a: number }
const TAU = Math.PI * 2, ruin = (id: string): P[] => RUINS.find(q => q.id === id)!.p, zone = (id: string, p: P[], o: P, a = 0): East => ({ id, p, b: bbox(p), o, a });
/** 巨蛋的中心，和后来的废墟同一处 */ export const EGG_O: P = [19800, 8658];
/** 产业区：中心，半长、半宽 */ export const WORKS_O: P = [9200, 24720], WA = 460, WB = 390;
/** 货运地铁站的坑：中心在产业区坐标里的位置，半长、半宽、深 */
export const DOCK = { s: 0, t: 262, a: 350, b: 40, d: 8.4 };
/** 三号生态园车站的下沉口，在巨蛋西边，和后来的废墟同一处：中心相对巨蛋，半长、半宽、深 */
export const GATE = { s: -190, t: 12, a: 17, b: 8, d: 7 };
/** 坑挖下去多深：两边是陡墙，两头收进隧道口 */
export function dockCut(x: number, z: number): number { const u = Math.abs(x - EGG_O[0] - GATE.s), v = Math.abs(z - EGG_O[1] - GATE.t); if (u < GATE.a && v < GATE.b) return (GATE.d + 1.5) * smooth(GATE.a, GATE.a - 3, u) * smooth(GATE.b, GATE.b - 3, v); const s = Math.abs(x - WORKS_O[0] - DOCK.s), t = Math.abs(z - WORKS_O[1] - DOCK.t); if (s > DOCK.a || t > DOCK.b) return 0; return (DOCK.d + 2.4) * smooth(DOCK.b, DOCK.b - 5, t) * smooth(DOCK.a, DOCK.a - 5, s); }
export const EAST: East[] = [
  zone('old_core', Array.from({ length: 44 }, (_, i): P => [EGG_O[0] + 228 * Math.cos(i / 44 * TAU), EGG_O[1] + 206 * Math.sin(i / 44 * TAU)]), EGG_O),
  zone('old_plaza', ruin('dongqu_plaza'), PLAZA_O, PLAZA_A), zone('old_theatre', ruin('dongqu_theatre'), THEATRE_O, THEATRE_A),
  zone('old_works', [[-WA, -WB], [WA, -WB], [WA, WB], [-WA, WB]].map(([s, t]): P => [WORKS_O[0] + s, WORKS_O[1] + t]), WORKS_O),
];
