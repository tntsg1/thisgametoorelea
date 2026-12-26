// 银月湾造船厂的规划：海湾北岸一条小湾的东岸。北头是泡木头的水塘和锯木厂，中间一排船台斜着下水，南边是舾装码头和浮船坞，后面是车间、制绳廊和工人住的街。单位米。
// 写到的：银月湾只有这一座造船厂，西岚帝国和商人的船都在这里买（658、659）；黑铁木的气味能赶走海里的异种，当地人拿它造木质蒸汽船跑远路，浅海也用铁皮船（433）；
// 五千吨以下的货轮是铆接的钢船身，边上镶黑铁木板，烟囱很高，冒灰烟（658）；黑铁木从 4 号绿洲来（674）。
// 推测：船厂在湾里的位置、船台有几座、每座造什么、车间怎么排。船台上的进度随章节往前走：造好的下水，再放新的龙骨。
import type { P } from '../../poly.ts';

export const { PI, cos, sin, hypot, abs, max, min, round, floor } = Math;
export const T = { sold: 650, embassy: 690, rail: 727 } as const, TURN = [650, 672, 690, 727];
/** 岸线上的一点和方向：+s 沿岸朝南（湾口），+t 朝水 */ export const C: P = [-690, -420], G = PI / 2 + .03;
const c = cos(G), s = sin(G);
export const loc = (x: number, z: number): P => { const u = x - C[0], v = z - C[1]; return [c * u + s * v, -s * u + c * v]; };
export const wld = (a: number, b: number): P => [C[0] + c * a - s * b, C[1] + s * a + c * b];
export const S0 = -900, S1 = 830, YQ = 5;
/** 船台的坡度 */ export const SLOPE = 1 / 22;
/** 船台坡面在 t 处的高度 */ export const way = (t: number): number => max(-5.5, min(YQ, -t * SLOPE));
/** 坡面从哪到哪；码头从哪到哪 */ export const WAYS: P = [-712, -8], QUAY: P = [12, 676];
export const rect = (s0: number, t0: number, s1: number, t1: number): P[] => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
export const poly = (s0: number, t0: number, s1: number, t1: number): P[] => rect(s0, t0, s1, t1).map(q => wld(q[0], q[1]));
export interface Slip { s: number; L: number; B: number; H: number; kind: 'wood' | 'iron' | 'war'; /** 630 章时造到哪一步 */ k: number }
/** 九座船台，从北到南：四座木船台、四座铁船台，最后一座是拖船上岸修的滑道 */
export const SLIPS: Slip[] = [{ s: -676, L: 44, B: 9, H: 5.4, kind: 'wood', k: 1 }, { s: -628, L: 54, B: 10, H: 6, kind: 'wood', k: 0 }, { s: -577, L: 60, B: 10.8, H: 6.5, kind: 'wood', k: 2 }, { s: -523, L: 64, B: 11.4, H: 6.8, kind: 'wood', k: 4 }, { s: -458, L: 88, B: 13.6, H: 8.4, kind: 'iron', k: 1 }, { s: -396, L: 94, B: 14.4, H: 8.8, kind: 'iron', k: 3 }, { s: -318, L: 104, B: 15.6, H: 9.6, kind: 'iron', k: 2 }, { s: -266, L: 92, B: 12.4, H: 8, kind: 'war', k: 0 }], HAUL = { s: -196, L: 58, B: 9.8, H: 6 };
export const stage = (q: Slip, ch: number): number => (q.k + TURN.filter(v => ch >= v).length) % 5;
/** 场内的路（离岸多远）：船台头上一条，车间后面一条，厂门外的大路 */ export const HEAD = -132, MID = -232, GATE = -388;
export const BOX: [number, number, number, number] = [-1290, -1470, 150, 560];
