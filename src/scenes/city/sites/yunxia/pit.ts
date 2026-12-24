// 市中心塌陷坑的外形，地形、母巢的外观和地下剖面（src/vaults/yun/hub.ts）共用，两边才对得上（推测）
import { mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
const { sin, cos, PI, max, abs } = Math, TAU = PI * 2;
/** 坑的半径，a 是方位角 */
export const pitR = (a: number) => 92 * (1 + .16 * noise2(Math.cos(a) * 1.5 + 4, Math.sin(a) * 1.5, 72) + .05 * noise2(Math.cos(a) * 6, Math.sin(a) * 6, 73));
/** 坑底比街面低多少 */ export const PIT = 26;
/** 第 f 层楼板的断口离中心多远：0 是街面，往下每层 6.4 米，越往下伸出来越多 */
export const lip = (a: number, f: number) => pitR(a) - 3 - f * 4.5 - 9 * max(0, noise2(cos(a) * 5 + f * 3, sin(a) * 5, 74)) - 3 * abs(noise2(cos(a) * 17, sin(a) * 17 + f, 75));
/** 菌柄的第 i 股（共七股）：t 从坑底到伞下，返回 [x, y, z, 粗细] */
export function strand(i: number, t: number): [number, number, number, number] {
  const y = mix(-PIT - 4, 428, t), d = mix(40, 21, smooth(0, .36, t)) + 70 * smooth(.72, 1, t) ** 2, w = i / 7 * TAU + t * 2.7 + .25 * noise2(t * 3 + i * 5, 1, 99);
  return [cos(w) * d, y, sin(w) * d, mix(19, 13, smooth(0, .4, t)) * (1 + .14 * noise2(t * 7 + i * 3, 2, 99)) * (1 - .35 * smooth(.8, 1, t))];
}
/** 挂在断口上的列车：[方位（度）, 往坑里栽下去多少弧度, 第几层]。二号线南北向（第三层），一号线东西向（第二层） */
export const TRAINS = [[84.5, .5, 3], [185.6, .24, 2], [264.5, .72, 3]] as const;
/** 从坑沿爬向四面街道的粗根 */
type P = [number, number];
export const ROOTS = Array.from({ length: 16 }, (_, i) => { const r = rng(i * 71 + 13), a0 = (i + .5 * r()) / 16 * TAU, L = 170 + r() * 190, R = 4.5 + r() * 4.5, pts: P[] = []; let a = a0, x = cos(a) * (pitR(a) - 5), z = sin(a) * (pitR(a) - 5); const n = Math.round(L / 13); for (let k = 0; k <= n; k++) { pts.push([x, z]); a += (r() - .5) * .34 + .1 * (a0 - a); x += cos(a) * 13; z += sin(a) * 13; } return { pts, R, seed: i * 9 + 200 }; });
