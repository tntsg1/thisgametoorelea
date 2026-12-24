// 滁河在永东市这一段的走向、水位和宽窄。坐标 ll:117.55,31.95 的米，x 向东、z 向南。真实的滁河就发源在这一带的江淮分水岭东侧，走向按真实高程的谷底取；书里没写城里有没有河。
// node tools/yongdong/cli.mjs river 用它和真实谷底把整条滁河写进 world/rivers.json，一直汇入大江；改了这里要重跑，再跑 dem。
import { curve, type P } from '../../poly.ts';
export const SITE = 'll:117.55,31.95';
/** 城里和下游的半宽（米） */ export const HW = 42;
/** x, z, 水位, 半宽。东南山脚下是条小溪，进城以后才成河 */
export const COURSE: [number, number, number, number][] = [
  [7300, 6550, 46.4, 2.6], [6500, 6050, 44.6, 3.4], [5750, 5700, 42.9, 5], [5080, 5190, 41.4, 9], [4820, 4800, 40.9, 14], [4420, 4250, 40, 22], [3930, 3620, 38, 32], [3560, 3080, 36, HW], [3660, 2560, 34.4, HW], [3880, 2020, 32.8, HW], [3620, 1420, 31.7, HW], [3060, 880, 30.7, HW], [2700, 330, 30.1, HW], [2860, -260, 29.5, HW], [3420, -760, 28.8, HW],
  [3790, -1290, 28.5, HW + 4], [4280, -1790, 28.5, HW + 8], [5010, -2330, 28.5, HW + 12], [5820, -2960, 28.5, HW + 8], [6760, -3720, 25.9, HW], [7720, -4130, 25.4, HW], [8720, -4560, 24.7, HW], [9700, -5330, 24.2, HW], [10700, -6020, 23.8, HW],
];
/** 城下游的节制闸：闸上壅平成一段能停驳船的水面，闸下水位低两米半（推测） */
export const WEIR: P = [6290, -3338], POOL = 28.5, TAIL = 25.95;
/** 中心线、逐点水位、半宽 */
export function river(): { p: P[]; lv: number[]; hw: number[] } {
  const p = curve(COURSE.map(q => [q[0], q[1]]), 70), lv: number[] = [], hw: number[] = []; let w = 0, m = 1e9; p.forEach((q, i) => { const d = Math.hypot(q[0] - WEIR[0], q[1] - WEIR[1]); if (d < m) { m = d; w = i; } });
  let from = 0; p.forEach((q, i) => { let b = 1e9, k = 0, t = 0; for (let j = Math.max(0, from - 1); j < Math.min(COURSE.length - 1, from + 2); j++) { const [u, v] = [COURSE[j], COURSE[j + 1]], dx = v[0] - u[0], dz = v[1] - u[1], e = Math.max(0, Math.min(1, ((q[0] - u[0]) * dx + (q[1] - u[1]) * dz) / (dx * dx + dz * dz))), d = Math.hypot(q[0] - u[0] - dx * e, q[1] - u[1] - dz * e); if (d < b) { b = d; k = j; t = e; } } from = k; const u = COURSE[k], v = COURSE[k + 1], l = u[2] + (v[2] - u[2]) * t; hw.push(u[3] + (v[3] - u[3]) * t); lv.push(i <= w ? Math.max(l, POOL) : Math.min(l, TAIL)); });
  return { p, lv, hw };
}
