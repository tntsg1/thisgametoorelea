// 失落谷大坑的几何：坑口、漏斗坡、盘旋土路、竖井和爆坑的高度。只有坐标的纯函数，地下剖面（s2.ts、p1–p4.ts）和地面场地（scenes/city/sites/shiluo/）用同一份，两边才对得上。
// 原点是坑的正中，y = 0 是坑口的地面，x 向东、z 向南。依据和推测见 s2.ts。
import { noise2, smooth } from '../../shared/noise.ts';
type Era = [number, number];
const { PI, hypot, sin, cos, min, max, atan2, abs } = Math, TAU = PI * 2;
/** 荒着的两百年；军团在挖；核爆以后 */ export const WILD: Era = [-1e9, 431], ARMY: Era = [432, 446], AFTER: Era = [447, 1e9], BEFORE: Era = [-1e9, 446];
/** 坑口半径、漏斗底的平台外沿、井口半径；漏斗深、井底标高；爆坑半径和深 */
export const RIM = 180, TOE = 59, MOUTH = 42, DROP = 78, BASE = 188, CRATER = 310, PITCH = 150, HALF = 205, WIDE = 350;
/** 单看坑底时的层高，也就是竖井那一层从多高开始 */ export const LOWH = 7;
/** 路：从北边下去，顺时针绕，一共转多少，路宽一半 */ export const TURN = TAU * 2.15, A0 = -PI / 2, ROAD = 4.7;
/** 漏斗坡面的深度（没有路的时候） */
export const funnel = (r: number): number => r >= RIM ? 0 : r <= TOE ? DROP : DROP * ((RIM - r) / (RIM - TOE)) ** 1.12;
const inverse = (d: number): number => RIM - (RIM - TOE) * (max(0, d) / DROP) ** (1 / 1.12);
/** 路在转过 t 弧度时的半径和深度 */
export const way = (t: number): { a: number; r: number; d: number } => { const d = DROP * min(1, max(0, t / TURN)); return { a: A0 + t, r: inverse(d) + (t < 0 ? 0 : 1.5) * smooth(0, .3, t), d }; };
/** 坑口一带的地面高度；road 为真时带着挖出来的路。返回 [高度, 离路中线多远] */
export function slope(x: number, z: number, road: boolean): [number, number] {
  const r = hypot(x, z), base = funnel(r), rough = smooth(TOE - 1, TOE + 9, r) * smooth(RIM + 30, RIM - 6, r); let y = -base - rough * (1.6 * noise2(x / 17, z / 17, 41) + .7 * noise2(x / 5.5, z / 5.5, 42)), near = 99;
  if (road && r > TOE - 6 && r < RIM + 14) { let t = (atan2(z, x) - A0) % TAU; if (t < 0) t += TAU; for (; t <= TURN + .01; t += TAU) { const w = way(t), u = r - w.r, e = abs(u); if (e < near) near = e; if (e < ROAD) y = -w.d; else if (u > 0 && u < 26) y = min(y, -w.d + (u - ROAD) * 1.35); else if (u < 0 && u > -20) y = max(y, -w.d - (e - ROAD) * 1.05); } }
  return [y, near];
}
/** 井壁的半径：a 是方位角，y 是世界高度。竖向的熔流纹 */
export const bore = (a: number, y: number): number => MOUTH - 1 + 1.3 * noise2(cos(a) * 5.2, sin(a) * 5.2 + y / 60, 51) + .8 * noise2(cos(a) * 17, sin(a) * 17 + y / 34, 52) + .5 * noise2(a * 11, y / 5, 53) + 2.2 * smooth(-DROP - 9, -DROP, y) - 1.4 * smooth(-BASE + 14, -BASE, y);
/** 爆坑的坑沿半径随方位变 */ export const lip = (a: number): number => CRATER * (1 + .055 * noise2(cos(a) * 1.7, sin(a) * 1.7, 61) + .03 * noise2(cos(a) * 5, sin(a) * 5, 62));
/** 爆坑的地面高度 */
export function crater(x: number, z: number): number {
  const r = hypot(x, z), a = atan2(z, x), R = lip(a), q = r / R; if (q >= 1) return 15 * q ** -3.2 * (1 + .4 * noise2(x / 24, z / 24, 63)) + .8 * noise2(x / 7, z / 7, 64);
  const s = max(0, (q - .15) / .85), y = -PITCH + (PITCH + 15) * s ** 1.16, ter = 5 * smooth(.45, .75, q) * smooth(1, .9, q) * noise2(a * 6 + q * 5, q * 9, 65), rough = smooth(.1, .25, q);
  return y + ter + rough * (3.4 * noise2(x / 21, z / 21, 66) + 1.3 * noise2(x / 6, z / 6, 67)) + .5 * noise2(x / 9, z / 9, 68);
}
/** 坑沿外面的平地，比坑口高多少 */ export const rimFlat = (x: number, z: number): number => { const r = hypot(x, z); return -(1.6 * noise2(x / 17, z / 17, 41) + .7 * noise2(x / 5.5, z / 5.5, 42)) * smooth(RIM + 30, RIM - 6, r) + 2.4 * noise2(x / 60, z / 60, 43) * smooth(RIM + 20, RIM + 90, r); };
