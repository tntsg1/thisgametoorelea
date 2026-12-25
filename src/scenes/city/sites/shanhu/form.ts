// 珊瑚城的形体：灯泡形穹顶的骨架和玻璃、管道、堆叠的模块、海豚号的艇型。只算坐标，不管用什么画：地图场地用 Mesh 画（shell.ts），图鉴剖面用 Kit 画（src/vaults/hy/shanhu*.ts）。
// 坐标以穹顶中心的海床为原点，y 向上。做法是推测：穹顶是一个大半球的球壳，坐在金属底座上，所以像灯泡；骨架是三角形的网，受力最匀。
import { rng } from '../../../../shared/noise.ts';
import { FLOOR, type Dome, type Kind } from './plan.ts';
export type V = [number, number, number];
export interface Bulb { R: number; /** 底座的半径 */ b: number; /** 地板的高度 */ h: number; /** 球心的高度 */ c: number; top: number }
export const bulb = (R: number): Bulb => { const b = .83 * R, h = FLOOR(R), c = h + Math.sqrt(R * R - b * b); return { R, b, h, c, top: c + R }; };
/** 高度 y 处，离玻璃 m 米以内能用的半径 */ export const room = (B: Bulb, y: number, m = 0): number => { const r = B.R - m, d = y - B.c; return Math.abs(d) >= r ? 0 : Math.sqrt(r * r - d * d); };
/** 中央穹顶尖上的瞭望厅：楼面离海床多高 */ export const DECK = 214;
/** 中央广场：台子的半径，看台最里一圈的半径、每圈隔多远、几圈，荧光屏离正中多远、半宽、上下沿离地板多高 */ export const SQUARE = { stage: 17.5, stand: 38, step: 4.3, rows: 6, t: 14.6, a: 22, y0: 16, y1: 66 } as const;
export interface Net { v: V[]; /** 骨架：[端点, 端点, 粗的是 1] */ e: [number, number, 0 | 1][]; /** 玻璃 */ f: number[][] }
const G = (1 + Math.sqrt(5)) / 2, IV: V[] = ([[-1, G, 0], [1, G, 0], [-1, -G, 0], [1, -G, 0], [0, -1, G], [0, 1, G], [0, -1, -G], [0, 1, -G], [G, 0, -1], [G, 0, 1], [-G, 0, -1], [-G, 0, 1]] as V[]).map(v => { const l = Math.hypot(...v), a = -Math.atan2(1, G) /* 转到一个顶点正朝上 */, x = v[0] / l, y = v[1] / l; return [x * Math.cos(-a) - y * Math.sin(-a), x * Math.sin(-a) + y * Math.cos(-a), v[2] / l]; });
const IF = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
/** 三角形的球面网，每条边分 n 段，低于底座的部分裁掉。单位球，y 是相对球心的 */
export function net(n: number, low: number): Net {
  const v: V[] = [], id = new Map<string, number>(), e = new Map<string, [number, number, 0 | 1]>(), f: number[][] = [], q = (p: V) => { const k = p.map(c => Math.round(c * 1e4)).join(); let i = id.get(k); if (i === undefined) { id.set(k, i = v.length); v.push(p); } return i; }, unit = (p: V): V => { const l = Math.hypot(...p); return [p[0] / l, p[1] / l, p[2] / l]; };
  const cut = (a: V, b: V): V => { let lo = a, hi = b; for (let i = 0; i < 18; i++) { const m = unit([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]); if (m[1] < low) lo = m; else hi = m; } const r = Math.sqrt(1 - low * low), l = Math.hypot(hi[0], hi[2]) || 1; return [hi[0] / l * r, low, hi[2] / l * r]; };
  const edge = (a: V, b: V, big: 0 | 1) => { if (a[1] < low && b[1] < low) return; const p = a[1] < low ? cut(a, b) : a, w = b[1] < low ? cut(b, a) : b, i = q(p), j = q(w); if (i === j) return; const k = i < j ? `${i},${j}` : `${j},${i}`; if (!e.has(k)) e.set(k, [i, j, big]); };
  for (const [A, B, C] of IF) { const a = IV[A], b = IV[B], c = IV[C], at = (i: number, j: number): V => { const k = n - i - j; return unit([0, 1, 2].map(t => (a[t] * k + b[t] * i + c[t] * j) / n) as V); };
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { const p = at(i, j), r = at(i + 1, j), s = at(i, j + 1); edge(p, r, j === 0 ? 1 : 0); edge(p, s, i === 0 ? 1 : 0); edge(r, s, i + j === n - 1 ? 1 : 0); const tri = (t: V[]) => { const o: V[] = []; for (let k = 0; k < 3; k++) { const x = t[k], y = t[(k + 1) % 3]; if (x[1] >= low) o.push(x); if (x[1] < low !== y[1] < low) o.push(x[1] < low ? cut(x, y) : cut(y, x)); } if (o.length > 2) f.push(o.map(q)); }; tri([p, r, s]); if (i + j < n - 1) tri([r, at(i + 1, j + 1), s]); } }
  return { v, e: [...e.values()], f };
}
/** 同一张网，一块块三角玻璃分开列，不裁底边；big 是三条边（01、12、20）是不是主肋。场景模块用它在一层三角片上同时画玻璃和杆件 */
export function tiles(n: number, low: number): { p: [V, V, V]; big: [0 | 1, 0 | 1, 0 | 1] }[] {
  const out: { p: [V, V, V]; big: [0 | 1, 0 | 1, 0 | 1] }[] = [], put = (p: [V, V, V], big: [0 | 1, 0 | 1, 0 | 1]) => { if (Math.max(p[0][1], p[1][1], p[2][1]) > low) out.push({ p, big }); };
  for (const [A, B, C] of IF) { const a = IV[A], b = IV[B], c = IV[C], at = (i: number, j: number): V => { const k = n - i - j, v = [0, 1, 2].map(t => (a[t] * k + b[t] * i + c[t] * j) / n), l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { put([at(i, j), at(i + 1, j), at(i, j + 1)], [j === 0 ? 1 : 0, i + j === n - 1 ? 1 : 0, i === 0 ? 1 : 0]); if (i + j < n - 1) put([at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], [0, 0, 0]); } }
  return out;
}
/** 骨架每条边分几段：一格大约 want 米 */ export const cells = (R: number, want = 9): number => Math.max(2, Math.round(R * 1.107 / want));
const nets = new Map<string, Net>();
/** 一座穹顶的网，坐标是米 */
export const shell = (R: number, want = 9): Net => { const n = cells(R, want), k = `${R},${n}`; let q = nets.get(k); if (!q) { const B = bulb(R), u = net(n, (B.h - B.c) / R); q = { ...u, v: u.v.map(p => [p[0] * R, B.c + p[1] * R, p[2] * R]) }; if (nets.size > 60) nets.clear(); nets.set(k, q); } return q; };

/** 堆起来的模块：底面中心、转角、半长、半深、高 */
export interface Box { x: number; y: number; z: number; a: number; hw: number; hd: number; h: number; /** 第几摞、第几层 */ t: number; f: number; seed: number; /** 0 住人 1 公用 2 设备 3 绿化 */ use: 0 | 1 | 2 | 3 }
/** 模块只有两种标准尺寸，像积木一样换着方向搭（723：三维堆叠）：半长、半深 */ export const LONG = [6.2, 4.2] as const, SHORT = [4.9, 5.3] as const;
/** 每种穹顶：层高、中间留多大的天井（占底座半径的比例）、摞多高（占净空的比例）、模块之间的间距 */
const HABIT: Record<Kind, { h: number; hole: number; fill: number; gap: number }> = { core: { h: 4.4, hole: .56, fill: .5, gap: 17 }, home: { h: 3.8, hole: .2, fill: .8, gap: 13.5 }, farm: { h: 5, hole: .28, fill: .6, gap: 15 }, lab: { h: 4.2, hole: .16, fill: .62, gap: 12.5 }, pile: { h: 6, hole: .42, fill: .5, gap: 16 }, power: { h: 5.4, hole: .3, fill: .55, gap: 15 }, care: { h: 4.2, hole: .26, fill: .66, gap: 14 }, market: { h: 4.6, hole: .38, fill: .55, gap: 14 }, school: { h: 4.2, hole: .34, fill: .5, gap: 14.5 } };
export const habit = (k: Kind) => HABIT[k];
/** 一座穹顶里的模块。环绕天井一圈圈立起来，每一层都左右错开，往玻璃那边收 */
export function stack(d: Dome): Box[] {
  const B = bulb(d.R), H = HABIT[d.kind], r = rng(d.seed * 31 + 5), out: Box[] = [], span = B.top - B.h; let t = 0;
  for (let R = B.b * H.hole + 5; R < B.b * .9 - 4; R += Math.max(H.gap * .86, 11.5)) { const n = Math.max(3, Math.min(Math.floor(R * 6.283 / H.gap), Math.floor((R - LONG[1] - .5) * 6.283 / (LONG[0] * 2 + .5)))), free = Math.min(.9, ((R - LONG[1] - .5) * 6.283 / n - LONG[0] * 2) / 2.2), a0 = r() * 6.283; for (let i = 0; i < n; i++, t++) { if (r() < .08) continue; const a = a0 + i / n * 6.283, w = a + Math.PI / 2, tall = H.fill * (.55 + .45 * r()) * (d.kind === 'core' ? .45 + .75 * (R / B.b) : 1.05 - .3 * (R / B.b)); let px = 0, pz = 0;
    for (let f = 0; ; f++) { const y = B.h + .3 + f * H.h; if (y + H.h > B.h + span * tall) break; const long = f % 3 !== 1, [hw, hd] = long ? LONG : SHORT, q = Math.max(room(B, y, 1.6), 0), q2 = room(B, y + H.h, 1.6), lim = Math.min(q, q2, B.b * .97) - Math.hypot(hw, hd) * .86; if (lim < 4) break; px = (r() - .5) * 2 * free; pz = -r() * .5; const Q = Math.min(R + pz, lim); if (Q < R - 1.1) break;
      out.push({ x: Math.cos(a) * Q - Math.sin(a) * px, y, z: Math.sin(a) * Q + Math.cos(a) * px, a: w, hw, hd, h: H.h - .35, t, f, seed: out.length * 7 + d.seed, use: d.kind === 'farm' ? (f % 2 ? 3 : 2) : d.kind === 'pile' || d.kind === 'power' ? 2 : f === 0 ? 1 : r() < .12 ? 3 : r() < .1 ? 1 : 0 }); } } }
  return out;
}

/** 海豚号的艇型（687；见 src/gallery/models/dolphin.ts）：沿艇长的位置和半径，艇艏在正方向 */
export const DOLPHIN = [[-96, 1], [-91, 2.2], [-84, 3.9], [-74, 5.9], [-62, 7.2], [-50, 7.5], [62, 7.5], [70, 7.3], [77, 6.75], [83, 5.9], [87.5, 4.95], [91, 3.9], [93.6, 2.8], [95.2, 1.75], [96, .06]] as const;
/** 围壳：中心、长、宽、高 */ export const SAIL = { s: 24, L: 19, W: 3.8, h: 6.2 } as const;
