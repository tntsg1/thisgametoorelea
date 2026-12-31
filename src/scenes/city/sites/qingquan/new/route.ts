// 全城级的几条线：五条绿谷上空的车流主干、环形空中城带。桥面（landmark.ts）和跑在上面的车、列车（traffic.ts）用同一份点，车不会离开桥面。都是推测。
import type { P } from '../../../poly.ts';
import { CENTER, sdRing4 } from '../../../plan.ts';
import { ARMS, HUB, LOOP, armAt } from './plan.ts';

const { sin, cos, hypot, round } = Math; export type V3 = [number, number, number];
/** 主干的半宽 */ export const VEIN = 11;
/** 第 i 条绿谷的中线，从市中心往外每六十米一点，到四环边上为止 */
export const spine = (i: number): P[] => { const o: P[] = []; for (let r = HUB + 60; r < 16000; r += 60) { const q = armAt(i, r); if (sdRing4(q[0], q[1]) > 500) break; o.push(q); } return o; };
/** 第 i 条绿谷里的第 q 股：中线上第 k 点处的位置，高度从市中心地面算起 */
export function strand(pts: P[], i: number, q: number, k: number): V3 { const u = pts[k], h = pts[Math.min(pts.length - 1, k + 1)], f = pts[Math.max(0, k - 1)], l = hypot(h[0] - f[0], h[1] - f[1]) || 1, D = k * 60, t = 74 * sin(D / 900 + q * 1.05); return [u[0] - (h[1] - f[1]) / l * t, 331.4 + 34 * q + 120 * sin(D / 1300 + q * 1.05 + i), u[1] + (h[0] - f[0]) / l * t]; }
/** 两股并成一个闭合的圈：一股出城，绕个弯，另一股进城。一共三圈，首尾相接 */
export function vein(i: number, j: number): V3[] {
  const pts = spine(i), n = pts.length, out = Array.from({ length: n }, (_, k) => strand(pts, i, j * 2 + 1, k)), back = Array.from({ length: n }, (_, k) => strand(pts, i, j * 2, k)).reverse(), o: V3[] = [];
  /** 从 a 点沿 u 出去、沿 v 回到 b 点。两头先往外撇开再收拢，弯子像一滴水 */
  const loop = (a: V3, a0: V3, b: V3, b1: V3) => { const L = hypot(a[0] - a0[0], a[2] - a0[2]), dx = (a[0] - a0[0]) / L, dz = (a[2] - a0[2]) / L, M = hypot(b1[0] - b[0], b1[2] - b[2]), ex = (b1[0] - b[0]) / M, ez = (b1[2] - b[2]) / M, side = (b[0] - a[0]) * -dz + (b[2] - a[2]) * dx > 0 ? 1 : -1, R = 620, w = .5 * side; const T0 = [(dx * cos(w) + dz * sin(w)) * R, (dz * cos(w) - dx * sin(w)) * R], T1 = [(ex * cos(w) + ez * sin(w)) * R, (ez * cos(w) - ex * sin(w)) * R]; for (let k = 1; k < 16; k++) { const t = k / 16, g = t * t, h = g * t, h0 = 2 * h - 3 * g + 1, h1 = h - 2 * g + t, h2 = -2 * h + 3 * g, h3 = h - g; o.push([h0 * a[0] + h1 * T0[0] + h2 * b[0] + h3 * T1[0], a[1] + (b[1] - a[1]) * h2, h0 * a[2] + h1 * T0[1] + h2 * b[2] + h3 * T1[1]]); } };
  o.push(...out); loop(out[n - 1], out[n - 2], back[0], back[1]); o.push(...back); loop(back[n - 1], back[n - 2], out[0], out[1]); return o;
}
export const VEINS = ARMS * 3;

/** 空中城带的中线：全长、第 d 米处的位置（拐角磨圆） */
export function belt(): { len: number; at: (d: number) => P } {
  let len = 0; const T: number[] = [0]; for (let i = 0; i < LOOP.length; i++) { const a = LOOP[i], b = LOOP[(i + 1) % LOOP.length]; len += hypot(b[0] - a[0], b[1] - a[1]); T.push(len); }
  const raw = (d: number): P => { d = (d % len + len) % len; let i = T.findIndex(q => q > d) - 1; if (i < 0) i = LOOP.length - 1; const a = LOOP[i], b = LOOP[(i + 1) % LOOP.length], k = (d - T[i]) / (T[i + 1] - T[i]); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }; return { len, at: d => { let x = 0, z = 0; for (let j = -4; j <= 4; j++) { const q = raw(d + j * 90); x += q[0] / 9; z += q[1] / 9; } return [x, z]; } };
}
/** 闭合折线按时间取点：直路上每秒 v 米，弯道减到横向加速度不超过 g；点数凑成 q 的倍数，好让很多条线共用一只钟 */
export function timed(p: V3[], v: number, dt: number, g: number, q = 1): V3[] {
  const n = p.length, S = p.map((a, i) => { const b = p[(i + 1) % n]; return hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1e-3; }), W = p.map((b, i) => { const a = p[(i + n - 1) % n], c = p[(i + 1) % n], u = [b[0] - a[0], b[2] - a[2]], w = [c[0] - b[0], c[2] - b[2]], t = Math.abs(Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1])), l = (hypot(u[0], u[1]) + hypot(w[0], w[1])) / 2; return Math.min(v, Math.max(8, Math.sqrt(g * l / Math.max(t, 1e-5)))); });
  for (let k = 0; k < 2 * n; k++) { const i = k % n, j = (i + 1) % n; W[j] = Math.min(W[j], Math.sqrt(W[i] ** 2 + 2 * 4 * S[i])); } for (let k = 2 * n; k > 0; k--) { const j = k % n, i = (j + n - 1) % n; W[i] = Math.min(W[i], Math.sqrt(W[j] ** 2 + 2 * 4 * S[i])); }
  const t: number[] = [0]; for (let i = 0; i < n; i++) t.push(t[i] + 2 * S[i] / (W[i] + W[(i + 1) % n])); const N = Math.max(2, round(t[n] / dt / q)) * q, o: V3[] = []; let i = 0; for (let k = 0; k < N; k++) { const T = k / N * t[n]; while (t[i + 1] <= T) i++; const a = p[i], b = p[(i + 1) % n], h = T - t[i], H = t[i + 1] - t[i], f = Math.min(1, (W[i] * h + (W[(i + 1) % n] - W[i]) * h * h / (2 * H)) / S[i]); o.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]); } return o;
}
