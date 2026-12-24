// 永东市体育场的外形：地面的模型（hive.ts）和剖面（vaults/yun/arena.ts）共用，两边才对得上。坐标在体育中心地块里，见 plan.ts。
import type { P } from '../../poly.ts';
const { cos, sin, PI, abs } = Math, TAU = PI * 2, lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const C: P = [-190, 105], IN: P = [84, 50], OUT: P = [136, 102], RISE = 25, ROOF = 34;
/** 看台面高度：k 是从场边 0 到外圈 1。中间有一圈包厢，上下两层看台 */
export const tier = (k: number) => k < .46 ? 1.6 + k / .46 * 8.4 : k < .52 ? 10 : 13.6 + (k - .52) / .48 * (RISE - 13.6);
export const el = (a: number, k: number): P => [C[0] + cos(a) * lerp(IN[0], OUT[0], k), C[1] + sin(a) * lerp(IN[1], OUT[1], k)];
/** 朝东的一段看台塌进站厅里；0 完好，1 全塌 */
export const lost = (a: number) => { let d = a > PI ? a - TAU : a; d = abs(d + .02); return d < .3 ? 1 : d < .42 ? .5 : 0; };
