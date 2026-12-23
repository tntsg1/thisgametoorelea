// 垃圾山的形状：战前填埋场堆成的平顶山（45、333），外坡是一层层填埋留下的缓台，被雨水冲了两百年；矿坑从一侧切进去，一级一级往上退（台阶是推测）。
// 地形（terrain.ts）和开挖面的网格（faces.ts）都从这里取数，两边不会错开。坐标：以矿的中心为原点，s 沿长轴，t 在右手边，高度从山脚算起。
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';

/** 矿坑：坑底的中心和两个半径、坑底高、台阶级数、每级高和宽。wall 是坑壁铺开的角度范围（弧度），其余方向敞着 */
export interface Pit { s: number; t: number; a: number; b: number; y: number; n: number; hb: number; wb: number; seed: number }
/** 盘山的运料路：每个点是 [s, t, 离山脚的高度]；-1 表示贴着原来的坡面 */
export interface Track { p: [number, number, number][]; hw: number }
export type Look = 'black' | 'pale' | 'copper' | 'rust' | 'old';
export interface Mine { id: string; name: string; x: number; z: number; a: number; b: number; r: number; H: number; seed: number; look: Look; pits: Pit[]; tracks: Track[] }

/** 开挖面上每一级的宽窄沿坑壁变化，不成一圈圈同心圆 */
export const floorR = (p: Pit, w: number): number => { const c = Math.cos(w), s = Math.sin(w); return (1 + .2 * noise2(c * 1.5 + p.seed, s * 1.5, 61) + .07 * noise2(c * 5 + p.seed, s * 5, 62)) / Math.hypot(c / p.a, s / p.b); };
/** 第 k 级坑壁脚到坑心的距离 */
export const stepR = (p: Pit, w: number, k: number): number => { let R = floorR(p, w); const c = Math.cos(w), s = Math.sin(w); for (let i = 1; i <= k; i++) R += p.wb * (1 + .55 * noise2(c * 2.2 + i * 3.7 + p.seed, s * 2.2 + i, 63)); return R; };
export const FACE = 2.6, LIP = 9;
/** 没有开挖时的山 */
export function hill(m: Mine, s: number, t: number): number {
  const n1 = noise2(s / m.a * 2.1 + m.seed, t / m.a * 2.1, 64), q = (Math.abs(s / m.a) ** 2.4 + Math.abs(t / m.b) ** 2.4) ** (1 / 2.4) * (1 + .17 * n1) + .035 * noise2(s / 60, t / 60 + m.seed, 65); if (q >= 1) return 0;
  const w = Math.min(m.a, m.b), run = Math.min(.55, m.H * 2.5 / w), f = clamp((1 - q) / run), v = f * m.H / 12, k = Math.floor(v), e = v - k, step = (k + smooth(.3, .95, e)) * 12, lin = f * m.H;
  // 缓台冲蚀了两百年，只剩一半；坡上有往下走的冲沟
  let h = mix(lin, Math.min(m.H, step), .55); const g = 1 - Math.abs(noise2(s / 34 + m.seed * 3, t / 34, 66)); h -= 3.2 * smooth(.62, 1, g) * smooth(0, .25, f) * (1 - smooth(.8, 1, f));
  h += f * (4.5 * noise2(s / 120, t / 120 + m.seed, 67) + 1.1 * noise2(s / 26, t / 26, 68)); return Math.max(0, h * smooth(0, .06, 1 - q + .02));
}
/** 坑里的地面。返回 undefined 表示这里没有挖到。detail 大的格子把台阶往坑壁里多让一点 */
function pitY(p: Pit, s: number, t: number, thick: number): number | undefined {
  const x = s - p.s, z = t - p.t, d = Math.hypot(x, z), far = Math.max(p.a, p.b) * 1.3 + p.wb * 1.6 * (p.n + 1) + 40; if (d > far) return; const w = Math.atan2(z, x); let R = floorR(p, w); const c = Math.cos(w), q = Math.sin(w);
  if (d < R) return p.y + .5 * noise2(s / 17, t / 17, 69) + 1.4 * smooth(.55, 1, d / R) * Math.max(0, noise2(s / 9, t / 9, 70));
  for (let k = 0; k < p.n; k++) { const next = R + p.wb * (1 + .55 * noise2(c * 2.2 + (k + 1) * 3.7 + p.seed, q * 2.2 + k + 1, 63)); if (d >= next && k === p.n - 1) return p.y + p.hb * p.n + (d - next) * 1.15 + 1.2 * noise2(s / 9, t / 9, 72); if (d < next) return p.y + p.hb * (k + smooth(R + FACE + .4 + thick, R + LIP - .8 + thick, d)) + .3 * noise2(s / 13, t / 13, 71) * smooth(R + LIP, R + LIP + 3, d); R = next; } return;
}
/** 最近一条运料路：离路中心多远、路面高、半宽 */
export function trackAt(m: Mine, s: number, t: number): { d: number; y: number; hw: number } | undefined {
  // 地形每个顶点都要问一遍：循环里不建对象，只记最近的那一段
  let best = 676, bk: Track | undefined, bi = 0, bu = 0; for (const k of m.tracks) for (let i = 0, p = k.p; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], u = clamp(((s - a[0]) * dx + (t - a[1]) * dz) / (dx * dx + dz * dz || 1)), x = s - a[0] - dx * u, z = t - a[1] - dz * u, d = x * x + z * z; if (d < best) { best = d; bk = k; bi = i; bu = u; } }
  return bk && { d: Math.sqrt(best), y: mix(bk.p[bi][2], bk.p[bi + 1][2], bu), hw: bk.hw };
}
/** 离山脚的高度。cut 说明在哪种面上：0 原来的坡面，1 坑底和台阶，2 运料路 */
export interface Spot { h: number; cut: number; /** 坑里属于哪个坑 */ pit?: Pit }
export function mineAt(m: Mine, s: number, t: number, thick = 0): Spot {
  const g = hill(m, s, t), o: Spot = { h: g, cut: 0 }; for (const p of m.pits) { const y = pitY(p, s, t, thick); if (y !== undefined && y < o.h) { o.h = y; o.cut = 1; o.pit = p; } }
  const k = trackAt(m, s, t); if (k && k.d < k.hw + 7) { const u = smooth(k.hw, k.hw + 7, k.d); o.h = mix(k.y, o.h, u); if (k.d < k.hw + 1) o.cut = 2; } return o;
}
export const local = (m: Mine, x: number, z: number): P => { const c = Math.cos(m.r), q = Math.sin(m.r), dx = x - m.x, dz = z - m.z; return [dx * c + dz * q, dz * c - dx * q]; };
export const world = (m: Mine, s: number, t: number): P => { const c = Math.cos(m.r), q = Math.sin(m.r); return [m.x + s * c - t * q, m.z + s * q + t * c]; };
/** 顺着坑壁一侧拐上去的运料路：从坑口开始，每一级转过 da 弧度 */
export function ramp(p: Pit, w0: number, da: number, from: [number, number, number][], hw = 4.2, top?: [number, number, number][]): Track {
  const o: [number, number, number][] = [...from]; for (let k = 0; k <= p.n; k++) { const w = w0 + da * k, R = k ? stepR(p, w, k - 1) + p.wb * .62 : floorR(p, w) * .8; o.push([p.s + Math.cos(w) * R, p.t + Math.sin(w) * R, p.y + p.hb * k]); } return { p: [...o, ...top ?? []], hw };
}
