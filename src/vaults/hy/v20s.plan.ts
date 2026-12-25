// 20 号避难所聚居地遗址（海北市废城下面）：斜道、长隧道、广场的位置。原点在隧道中段，地图上的标注落在它旁边。
// 斜道的上端接 src/scenes/city/sites/haibei/fort.ts 的 DIG（堡垒坐标 s=122、t=6、深 11 米）；堡垒坐标减去 (40, -160) 就是这里的坐标。
const { min, max } = Math;
/** 原点在海北市场地坐标里的位置，和堡垒的转角 */
export const AT = { x: 267.28, z: -494.02, ground: [250, -330] as [number, number] }, TURN = -.14;
/** 斜道：中线 x，上端和下端的 z、地面高度，半宽，净高。坡度和地面上那一段一样 */
export const RAMP = { x: 82, z0: 166, z1: 10, y0: -11, y1: -36.4, b: 5.8, h: 6.6 };
export const ry = (z: number) => RAMP.y1 + (RAMP.y0 - RAMP.y1) * max(0, min(1, (z - RAMP.z1) / (RAMP.z0 - RAMP.z1)));
/** 露天的一段，和 fort.ts 的 DIG 同一条：从斜道上端接到地面的 z，两面衬墙离中线多远 */
export const CUTTING = { z: 234, w: 6.06 }, cy = (z: number) => RAMP.y0 * max(0, min(1, (CUTTING.z - z) / (CUTTING.z - RAMP.z0)));
/** 转角的门厅 [x0, z0, x1, z1]，地面和斜道底平 */
export const HALL = [70, -16, 96, 10] as const;
/** 长隧道：从门厅往西到广场，中线 z = -2 */
export const WAY = { x0: 70, x1: -196, z: -2, b: 5.6, y0: -36.4, y1: -38 };
export const wy = (x: number) => WAY.y0 + (WAY.y1 - WAY.y0) * max(0, min(1, (WAY.x0 - x) / (WAY.x0 - WAY.x1 - 6)));
/** 广场：圆心，边缘走廊的内外半径，中间平地的半径，两处地面高度，台阶级数 */
export const PLAZA = { x: -230, z: -2, R: 36.4, r0: 34, r1: 22, rim: -38, y: -42, n: 6 };
/** 台阶第 i 级的高度 */
export const tread = (i: number) => PLAZA.rim + (PLAZA.y - PLAZA.rim) * (i + 1) / PLAZA.n;
/** 广场里离圆心 r 处的地面 */
export const py = (r: number) => r >= PLAZA.r0 ? PLAZA.rim : r <= PLAZA.r1 ? PLAZA.y : tread(min(PLAZA.n - 1, Math.floor((PLAZA.r0 - r) / 2)));
/** 第 799 章挖开以前、以后 */
export const SHUT: [number, number] = [-1e9, 798], OPEN: [number, number] = [799, 1e9];
/** 所有土石的底 */
export const BED = -45;
