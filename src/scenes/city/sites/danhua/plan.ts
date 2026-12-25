// 海水淡化厂的规划。坐标系 ll:113.958,7.5955，米，x 向东、z 向南。厂区另有一套自己的方向：s 朝潟湖，t 沿岸往西南。
// 写到的（667，联邦一方的说法）：各岛的淡水靠海水淡化；对方先把设施关了，后来又炸了。
// 推测：在哪座岛、什么样子。放在珊瑚城东北一百多海里外的无名沙岛上：岛只高出海面几米，存不住地下水，礁盘里面又好停船。厂房照常见的办法排：取水口伸进潟湖，沉淀池，四列蒸馏器，两座膜车间，锅炉房和烟囱，产水罐，装船码头。
import { mix, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:113.958,7.5955', BOX: [number, number, number, number] = [-450, -390, 750, 810], T = { hit: 667, cold: 676 } as const, O: P = [60, 160], A = Math.PI / 4, H0 = 3.5;
const c = Math.cos(A), n = Math.sin(A);
export const W = (s: number, t: number): P => [O[0] + c * s - n * t, O[1] + n * s + c * t];
export const L = (x: number, z: number): P => [(x - O[0]) * c + (z - O[1]) * n, (z - O[1]) * c - (x - O[0]) * n];
/** 厂区清出来的地，几块拼起来，边上参差 [s0, t0, s1, t1] */
export const LOTS: readonly [number, number, number, number][] = [[-20, -108, 206, 134], [-142, -52, -20, 96], [206, -112, 336, 8], [-128, -132, -34, -70], [336, -92, 402, 60], [206, 26, 350, 72]];
export function yardD(x: number, z: number): number { const [s, t] = L(x, z); let d = 1e9; for (const [a, b, e, f] of LOTS) { const u = Math.max(a - s, s - e), v = Math.max(b - t, t - f); d = Math.min(d, u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v)); } return d; }
export const weight = (x: number, z: number): number => x < BOX[0] + 40 || z < BOX[1] + 40 || x > BOX[2] - 40 || z > BOX[3] - 40 ? 0 : 1 - smooth(14, 52, yardD(x, z));
export function level(x: number, z: number): number { const h = dem(x, z) + .14 * wn(x, z, 26, 8), d = yardD(x, z); return h < .6 ? h : mix(h, H0 - .9 * smooth(330, 420, L(x, z)[0]), 1 - smooth(-4, 26, d)); }
/** 弹坑 [s, t, 半径] */
export const HOLES: readonly [number, number, number][] = [[58, 34, 9], [96, 92, 12], [30, 118, 7], [150, -64, 10], [112, -20, 7], [-14, -56, 8], [-72, 8, 11], [-104, 52, 6], [262, -58, 8], [300, 44, 6], [186, 70, 6], [366, -30, 7]];
