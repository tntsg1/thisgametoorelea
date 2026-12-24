// 工业区码头外挖深的泊位和航道（推测）：货船吃水七八米，这片海离岸一公里还只有两米深。
import { mix, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { LOT } from './plan.ts';

const q = LOT.industry, O: P = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2], K = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), U = (q[1][0] - q[0][0]) / K, W = (q[1][1] - q[0][1]) / K;
const box = (s: number, t: number, a: number, b: number, R: number) => { const u = Math.abs(s) - a + R, v = Math.abs(t) - b + R; return Math.hypot(Math.max(0, u), Math.max(0, v)) + Math.min(0, Math.max(u, v)) - R; };
/** 挖过以后的海床高度；没挖到的地方原样返回 */
export function berth(x: number, z: number, h: number): number { const X = x - O[0], Z = z - O[1]; if (Math.abs(X) > 3600 || Math.abs(Z) > 3600) return h; const s = X * U + Z * W, t = Z * U - X * W, d = Math.min(box(s, t + 1090, 210, 95, 40), box(s, t + 2000, 90, 1000, 40)); return d > 30 ? h : Math.min(h, mix(-11, h, smooth(-20, 30, d))); }
