// 海豚号的航线和班次（688：货运潜艇在珊瑚城和各岛之间来回）。两个露天泊位各一艘，轮流开往安乐岛、环形岛和新太空电梯的基座，走到城外六七公里就不再画。
// 位置只由时刻决定，谁来看都一样。航线怎么走、多快、停多久都是推测；三个方向按 world/layout.json 里几个岛的经纬度算。
// 离港：贴着泊位往前开，慢慢抬高，沿航道出去再转向。回港：艇艏朝里开到掉头的地方，原地转半圈，倒着退回泊位，所以下次可以直接开走。
import { DOCK, T } from '../city/sites/shanhu/plan.ts';

export type V3 = [number, number, number];
export interface Berth { x: number; z: number; /** 从泊位到掉头处的几个点，高度从海床算起 */ way: V3[]; /** 这个泊位的船在哪些章还开得动 */ from: number; /** 对接管伸过来的一侧 */ arm: number }
/** 艇的中轴离海床多高 */ export const AXIS = 11.5;
export const BERTHS: Berth[] = [
  { x: DOCK.x + 24, z: -86, arm: 59, from: T.half, way: [[486, AXIS, -86], [600, 17, -86], [730, 30, -72], [880, 42, -26]] },
  { x: DOCK.x + 34, z: 84, arm: -57, from: T.full, way: [[496, AXIS, 84], [610, 17, 84], [740, 30, 70], [890, 42, 26]] },
];
/** 三个去处：安乐岛在东南东，环形岛在西南，新太空电梯在西北 */
export const AWAY: { id: string; way: V3[] }[] = [
  { id: 'anle', way: [[1350, 62, 40], [1800, 84, 220], [2600, 104, 640], [4200, 118, 1240], [6200, 120, 1980]] },
  { id: 'huanxing', way: [[1380, 64, 110], [1760, 90, 640], [1680, 112, 1400], [900, 122, 2050], [-400, 124, 2700], [-2200, 124, 3800], [-4200, 124, 5370]] },
  { id: 'xin_dianti', way: [[1380, 64, -110], [1740, 92, -640], [1580, 112, -1400], [900, 122, -2050], [-100, 124, -3200], [-1100, 124, -5100], [-1990, 124, -6900]] },
];
export const runs = (b: Berth, ch: number): boolean => ch < T.off || ch >= b.from;

/** 每隔 STEP 米一个点的航线：x、y、z */
const STEP = 10; interface Line { p: Float32Array; n: number; /** 掉头的地方，米 */ turn: number; L: number }
const lines = new Map<string, Line>();
export function line(b: number, a: number): Line {
  const key = `${b},${a}`, was = lines.get(key); if (was) return was; const q = [...BERTHS[b].way, ...AWAY[a].way], out: number[] = [...q[0]]; let left = STEP, turn = 0, L = 0, last = q[0];
  const at = (i: number, t: number): V3 => { const P = (k: number) => q[Math.max(0, Math.min(q.length - 1, k))], A = P(i - 1), B = P(i), C = P(i + 1), D = P(i + 2), g = (u: V3, v: V3) => Math.sqrt(Math.max(1, Math.hypot(v[0] - u[0], v[2] - u[2]))), t0 = 0, t1 = t0 + g(A, B), t2 = t1 + g(B, C), t3 = t2 + g(C, D), T0 = t1 + (t2 - t1) * t; /* 向心的样条：点疏密不匀也不打圈 */
    return [0, 1, 2].map(k => { const a1 = t1 - t0 > 1.001 ? (A[k] * (t1 - T0) + B[k] * (T0 - t0)) / (t1 - t0) : B[k], a2 = (B[k] * (t2 - T0) + C[k] * (T0 - t1)) / (t2 - t1), a3 = t3 - t2 > 1.001 ? (C[k] * (t3 - T0) + D[k] * (T0 - t2)) / (t3 - t2) : C[k], b1 = t2 - t0 > 1.001 ? (a1 * (t2 - T0) + a2 * (T0 - t0)) / (t2 - t0) : a2, b2 = t3 - t1 > 1.001 ? (a2 * (t3 - T0) + a3 * (T0 - t1)) / (t3 - t1) : a2; return (b1 * (t2 - T0) + b2 * (T0 - t1)) / (t2 - t1); }) as V3; };
  for (let i = 0; i + 1 < q.length; i++) { for (let j = 1; j <= 200; j++) { const v = at(i, j / 200), d = Math.hypot(v[0] - last[0], v[1] - last[1], v[2] - last[2]); let u = left; while (u <= d) { const k = u / d; out.push(last[0] + (v[0] - last[0]) * k, last[1] + (v[1] - last[1]) * k, last[2] + (v[2] - last[2]) * k); u += STEP; } left = u - d; L += d; last = v; } if (i === BERTHS[b].way.length - 2) turn = L; }
  const o = { p: Float32Array.from(out), n: out.length / 3, turn, L: (out.length / 3 - 1) * STEP }; lines.set(key, o); return o;
}
/** 一段路的走法：从静止加速到 v，最后减到 w。给时刻，得到走了多远 */
const RAMP = 140; const ramp = (t: number, D: number, v: number, stop: boolean): number => { /* 头 RAMP 秒加速，stop 时末尾同样减速 */ const s = v * RAMP / 2; if (!stop) return t < RAMP ? v * t * t / RAMP / 2 : s + v * (t - RAMP); const T = span(D, v, true); if (t <= RAMP) return v * t * t / RAMP / 2; if (t >= T - RAMP) { const u = Math.max(0, T - t); return D - v * u * u / RAMP / 2; } return s + v * (t - RAMP); };
const span = (D: number, v: number, stop: boolean): number => D / v + (stop ? RAMP : RAMP / 2);
const OUT = 8.5, BACK = 2.4, STAY = 420, GONE = 160, SPIN = 130;
export interface Pose { x: number; y: number; z: number; /** 艇艏的方向（水平单位向量） */ hx: number; hz: number; /** 抬头，弧度 */ pitch: number; /** 螺旋桨：负数倒转 */ power: number; /** 停在泊位里 */ docked: boolean }
/** 一趟多久（秒） */ export function lap(b: number, a: number): number { const l = line(b, a); return STAY + span(l.L, OUT, false) + GONE + span(l.L - l.turn, OUT, true) + SPIN + span(l.turn, BACK, true); }
const LAPS = BERTHS.map((_, b) => AWAY.map((_, a) => lap(b, a))), ROUND = LAPS.map(q => q.reduce((s, v) => s + v, 0));
const ease = (t: number) => t * t * (3 - 2 * t);
/** 第 b 个泊位的船在 t 秒时在哪里、朝哪边。在外海时没有 */
export function pose(b: number, t: number): Pose | undefined {
  let u = ((t + b * ROUND[b] * .23) % ROUND[b] + ROUND[b]) % ROUND[b], a = 0; while (u >= LAPS[b][a]) u -= LAPS[b][a++]; const l = line(b, a), put = (d: number, back: number, power: number): Pose => { const k = Math.max(0, Math.min(l.n - 1.001, d / STEP)), i = Math.floor(k), f = k - i, g = (j: number, c: number) => l.p[Math.max(0, Math.min(l.n - 1, j)) * 3 + c], P = [0, 1, 2].map(c => g(i, c) + (g(i + 1, c) - g(i, c)) * f), D = [0, 1, 2].map(c => (g(i + 2, c) - g(i - 1, c)) * f + (g(i + 1, c) - g(i - 2, c)) * (1 - f)), h = Math.hypot(D[0], D[2]) || 1, A = back * Math.PI, c = Math.cos(A), s = Math.sin(A), hx = D[0] / h, hz = D[2] / h; return { x: P[0], y: P[1], z: P[2], hx: hx * c - hz * s, hz: hx * s + hz * c, pitch: Math.atan(D[1] / h) * (1 - 2 * back), power, docked: d < .05 }; };
  if (u < STAY) return put(0, 0, 0); u -= STAY; const o = span(l.L, OUT, false); if (u < o) return put(ramp(u, l.L, OUT, false), 0, Math.min(1, .35 + u / RAMP * .65)); u -= o; if (u < GONE) return undefined; u -= GONE;
  const D = l.L - l.turn, i = span(D, OUT, true); /* 回来的一段：从外海进来时已经有速度，所以只在末尾减速 */ if (u < i) return put(l.L - ramp(u, D, OUT, true), 1, u > i - RAMP ? -.5 : .8); u -= i; if (u < SPIN) return put(l.turn, 1 - ease(u / SPIN), .15); u -= SPIN; return put(l.turn - ramp(u, l.turn, BACK, true), 0, -.4);
}
/** 这一刻泊位里有没有船 */ export const moored = (b: number, t: number): boolean => !!pose(b, t)?.docked;
