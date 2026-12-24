// 一号工业区的总平面。原文只有名字：战前全省两个工业中心之一（145、448），理想城自己就有大量的工厂（947），航天用的材料和零部件有一部分是它生产的（1061）。
// 位置、布局和样子全是推测：理想城以西七十公里的平原上，一座圆角六边形的无人工业城，十三公里宽。中央是货运枢纽，六条干道把周围分成六个专业厂区。
import { smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { RoadCls, road, type Line } from '../../site.ts';

const { PI, cos, sin } = Math;
/** 边长方向的半宽（米），和场坪的海拔 */ export const RIM = 6500, PAD = 6;
/** 六个厂区的中心方向，从正东起顺时针。编号同 fab.ts 的 TONE：0 机器人、1 航天、2 堆部件、3 化工、4 冶炼、5 员工区 */
export const DIR: Record<number, number> = { 5: 0, 1: PI / 3, 2: PI * 2 / 3, 3: PI, 4: -PI * 2 / 3, 0: -PI / 3 };
const AX = Object.entries(DIR).map(([k, a]) => ({ k: +k, x: cos(a), z: sin(a) }));
/** 圆角六边形的“半径”：正对厂区中心的方向上等于真实距离 */
export const hex = (x: number, z: number): number => { let s = 0; for (const q of AX) { const d = Math.max(0, (x * q.x + z * q.z) / 1000); s += d ** 14; } return s ** (1 / 14) * 1000; };
/** 在哪个厂区 */ export const sector = (x: number, z: number): number => { let b = -1e18, k = 5; for (const q of AX) { const d = x * q.x + z * q.z; if (d > b) { b = d; k = q.k; } } return k; };
export const edge = (x: number, z: number) => hex(x, z) - RIM;
/** 厂区坐标 → 本地坐标：d 沿中心方向往外，w 往右手边（从枢纽往外看的顺时针方向） */
export const at = (k: number, d: number, w: number): P => { const a = DIR[k]; return [cos(a) * d - sin(a) * w, sin(a) * d + cos(a) * w]; };
const loop = (R: number, n = 72): P[] => Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2, h = hex(cos(a), sin(a)); return [cos(a) * R / h, sin(a) * R / h]; });
export const HUBR = 860;
/** 每个厂区的主厂房地块：[中心离枢纽多远, 横向偏移, 半深, 半宽] */
export const LOTS: Record<string, [number, number, number, number, number]> = { robot: [0, 3820, 0, 560, 760], space: [1, 3820, 0, 600, 780], fusion: [2, 3820, 0, 540, 700], chem: [3, 3820, 0, 540, 720], steel: [4, 3820, 0, 600, 780], camp: [5, 3820, 0, 520, 700] };
export const LOT = Object.fromEntries(Object.entries(LOTS).map(([id, [k, d, w, a, b]]) => [id, [at(k, d - a, w - b), at(k, d + a, w - b), at(k, d + a, w + b), at(k, d - a, w + b)]])) as Record<string, P[]>;
export const HUB: P[] = loop(HUBR, 48);
/** 高架货运磁轨：枢纽外一圈、中环一圈，加六条放射线。沿路走，推测 */
export const RAILS: { id: string; p: P[]; closed: boolean }[] = [{ id: 'ring', p: loop(2690, 120), closed: true }, ...Object.entries(DIR).map(([k, a]) => ({ id: 'ray' + k, p: Array.from({ length: 12 }, (_, i): P => { const d = 560 + i * (2690 - 560) / 11; return [cos(a) * d, sin(a) * d]; }), closed: false }))];
export const LINES: Line[] = [
  // 三条贯穿全区的干道最先切，后面的环线才有边可以接。走在厂区之间；城外那一段不画
  ...[0, 1, 2].map((i): Line => { const a = PI / 6 + i * PI / 3; return { id: 'sp' + i, pts: Array.from({ length: 25 }, (_, j): P => { const d = -12000 + j * 1000; return [cos(a) * d, sin(a) * d]; }), hw: 18, cls: RoadCls.Art, ruin: 0 }; }),
  { id: 'inner', pts: loop(1010), hw: 15, cls: RoadCls.Art, closed: true, ruin: 0 }, { id: 'mid', pts: loop(2690, 120), hw: 20, cls: RoadCls.Art, closed: true, ruin: 0 }, { id: 'outer', pts: loop(4960, 120), hw: 15, cls: RoadCls.Art, closed: true, ruin: 0 }, { id: 'rim', pts: loop(6380, 144), hw: 9, cls: RoadCls.Art, closed: true, ruin: 0 },
  // 高架磁轨下面的路：枢纽到中环
  ...Object.keys(DIR).map((k): Line => ({ id: 'ray' + k, pts: [at(+k, 1010, 0), at(+k, 2690, 0)], hw: 13, cls: RoadCls.Art, ruin: 0 })),
  // 厂区里的次干道：每个厂区两条平行于中心方向
  ...Object.keys(DIR).flatMap(k => [-1010, 1010].map((w, i): Line => ({ id: `in${k}${i}`, pts: [at(+k, 2700, w), at(+k, 6370, w)], hw: 11, cls: RoadCls.Art, ruin: 0 }))),
  ...[[0, 'east'], [PI, 'west']].map(([a, id]): Line => road(id as string, [[cos(a as number) * 6380, 0], [cos(a as number) * 8400, 60], [cos(a as number) * 11600, 0]], 13, RoadCls.Art, { ruin: 0 })),
];
/** 场坪抬高的程度：城内 1，城外 0 */ export const lift = (e: number) => 1 - smooth(20, 420, e);
