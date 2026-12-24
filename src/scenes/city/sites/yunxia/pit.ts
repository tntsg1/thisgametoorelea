// 市中心塌陷坑的外形，地形和母巢的模型共用（推测）
import { noise2 } from '../../../../shared/noise.ts';
/** 坑的半径，a 是方位角 */
export const pitR = (a: number) => 92 * (1 + .16 * noise2(Math.cos(a) * 1.5 + 4, Math.sin(a) * 1.5, 72) + .05 * noise2(Math.cos(a) * 6, Math.sin(a) * 6, 73));
/** 坑底比街面低多少 */ export const PIT = 26;
