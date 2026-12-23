// 图鉴模型的几何内核（纯计算，在 Worker 里跑）。凸体切割与分板、圆角倒棱、轮廓拉伸、旋转体、管线、放样蒙皮。
// 单位米，y 向上，正面朝 +z。每个顶点带四个附加量：露底程度（棱边）、积灰程度（凹处）、明暗、第二色比例。
// @ts-expect-error 这个文件没有类型说明
import earcut from 'three/src/extras/lib/earcut.js';
import type { Glow } from './glow.ts';
import { clamp, noise3, rng } from '../../shared/noise.ts';
import type { Shape } from './sdf.ts';
import { thin } from './thin.ts';

export type V3 = [number, number, number];
/** 轮廓点；第三个数是棱边标记，由 path() 生成 */ export type P2 = [x: number, y: number, e?: number];
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** 与 d 垂直的两个方向，u × v = d */
export const frame = (d: V3, up?: V3): [V3, V3] => { let u = up ? cross(up, d) : [0, 0, 0] as V3; if (len(u) < 1e-3) u = cross(Math.abs(d[1]) > .9 ? [0, 0, 1] : [0, 1, 0], d); u = norm(u); return [u, cross(d, u)]; };
export const TAU = Math.PI * 2, D2R = Math.PI / 180;

// ───────── 轮廓 ─────────
/** 折线加圆角。每点 [x, y, 圆角半径?]；缺省半径 r0。圆角处标记为棱边，两侧各补一个点，让露底只出现在棱边附近 */
export function path(pts: (readonly number[])[], r0 = 0, closed = true, wear = 0): P2[] {
  const n = pts.length, out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], r = p[2] ?? r0; if (!closed && (i === 0 || i === n - 1)) { out.push([p[0], p[1], 0]); continue; }
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; let ux = p[0] - a[0], uy = p[1] - a[1], vx = b[0] - p[0], vy = b[1] - p[1]; const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy); if (lu < 1e-9 || lv < 1e-9) continue; ux /= lu; uy /= lu; vx /= lv; vy /= lv;
    const c = clamp(ux * vx + uy * vy, -1, 1), s = ux * vy - uy * vx, th = Math.atan2(s, c); if (Math.abs(th) < .02 || r <= 0) { out.push([p[0], p[1], 0]); continue; }
    const T = Math.abs(Math.tan(th / 2)), t = Math.min(r * T, lu * .48, lv * .48), rr = t / T, sg = Math.sign(th), cx = p[0] - ux * t - uy * rr * sg, cy = p[1] - uy * t + ux * rr * sg, k = Math.max(2, Math.ceil(Math.abs(th) / (rr > .02 ? .2 : .4))), a0 = Math.atan2(p[1] - uy * t - cy, p[0] - ux * t - cx), sharp = rr < .012 || wear > 0 ? 1 : .35;
    const w = Math.min(wear || rr * 2, lu * .5 - t, lv * .5 - t); if (w > 1e-5) out.push([p[0] - ux * (t + w), p[1] - uy * (t + w), 0]);
    for (let j = 0; j <= k; j++) { const q = a0 + th * j / k; out.push([cx + Math.cos(q) * rr, cy + Math.sin(q) * rr, sharp * (j === 0 || j === k ? .6 : 1)]); } if (w > 1e-5) out.push([p[0] + vx * (t + w), p[1] + vy * (t + w), 0]);
  }
  return out;
}
export const circle = (r: number, n = 48, cx = 0, cy = 0): P2[] => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0] as P2; });
export const rect = (w: number, h: number, r = 0, cx = 0, cy = 0): P2[] => path([[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]], r);
export const ngon = (n: number, r: number, cx = 0, cy = 0, a0 = 0, rr = 0): P2[] => path(Array.from({ length: n }, (_, i) => [cx + Math.cos(a0 + i / n * TAU) * r, cy + Math.sin(a0 + i / n * TAU) * r]), rr);
const area = (p: P2[]) => { let s = 0; for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
/** 闭合轮廓向内收 d。收进去以后方向反过来的小段（圆角半径小于 d）并到一点，避免翻面 */
const inset = (p: P2[], d: number): P2[] => {
  const n = p.length, D = p.map((q, i) => { const b = p[(i + 1) % n], x = b[0] - q[0], y = b[1] - q[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }), o = p.map((q, i) => { const [ux, uy] = D[(i + n - 1) % n], [vx, vy] = D[i], k = d / Math.max(.3, 1 + ux * vx + uy * vy); return [q[0] - (uy + vy) * k, q[1] + (ux + vx) * k, q[2]] as P2; }); if (d <= 0) return o;
  const bad = D.map((e, i) => { const a = o[i], b = o[(i + 1) % n]; return (b[0] - a[0]) * e[0] + (b[1] - a[1]) * e[1] < 0; }), s = bad.indexOf(false); if (s < 0) return o;
  for (let q = 0; q < n; q++) { const i = (s + q) % n; if (!bad[i]) continue; let k = 0; while (k < n && bad[(i + k) % n]) k++; const a = (i + n - 1) % n, c = (i + k) % n, A = [p[a][0] - D[a][1] * d, p[a][1] + D[a][0] * d], C = [p[c][0] - D[c][1] * d, p[c][1] + D[c][0] * d], x = D[a][0] * D[c][1] - D[a][1] * D[c][0]; let m = [(o[i][0] + o[c][0]) / 2, (o[i][1] + o[c][1]) / 2]; if (Math.abs(x) > .05) { const t = ((C[0] - A[0]) * D[c][1] - (C[1] - A[1]) * D[c][0]) / x, z = [A[0] + D[a][0] * t, A[1] + D[a][1] * t]; if (Math.hypot(z[0] - m[0], z[1] - m[1]) < d * 4) m = z; } for (let j = 0; j <= k; j++) { const v = (i + j) % n; o[v] = [m[0], m[1], o[v][2]]; } q += k - 1; }
  return o;
};

/** 外框到洞、洞到洞的最小间距。细框的倒角不能超过它的一半，否则端面会把洞盖住 */
const gap = (out: P2[], holes: P2[][]) => { const L = [out, ...holes]; let m = 1e9; const near = (p: P2[], q: P2[]) => { for (const a of p) for (let i = 0; i < q.length; i++) { const c = q[i], d = q[(i + 1) % q.length], x = d[0] - c[0], y = d[1] - c[1], t = clamp(((a[0] - c[0]) * x + (a[1] - c[1]) * y) / (x * x + y * y || 1), 0, 1); m = Math.min(m, Math.hypot(c[0] + x * t - a[0], c[1] + y * t - a[1])); } }; for (let i = 0; i < L.length; i++) for (let j = 0; j < L.length; j++) if (i !== j) near(L[i], L[j]); return m; };

// ───────── 凸体 ─────────
/** 凸多面体：每个面是从外面看逆时针的多边形 */
export class Convex {
  constructor(readonly f: V3[][]) {}
  static box(c: V3, s: V3) { const [x, y, z] = s.map(v => v / 2), q = (a: number, b: number, d: number): V3 => [c[0] + a * x, c[1] + b * y, c[2] + d * z]; return new Convex([[q(1, -1, 1), q(1, -1, -1), q(1, 1, -1), q(1, 1, 1)], [q(-1, -1, -1), q(-1, -1, 1), q(-1, 1, 1), q(-1, 1, -1)], [q(-1, 1, 1), q(1, 1, 1), q(1, 1, -1), q(-1, 1, -1)], [q(-1, -1, -1), q(1, -1, -1), q(1, -1, 1), q(-1, -1, 1)], [q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1)], [q(1, -1, -1), q(-1, -1, -1), q(-1, 1, -1), q(1, 1, -1)]]); }
  /** 点集的凸包 */
  static hull(p: V3[]) {
    const n = p.length; let R = 0; for (const a of p) R = Math.max(R, dist(a, p[0])); const eps = R * 1e-5, seen: [V3, number][] = [], F: V3[][] = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
      let m = cross(sub(p[j], p[i]), sub(p[k], p[i])); if (len(m) < R * R * 1e-7) continue; m = norm(m); let d = dot(m, p[i]), lo = 0, hi = 0; for (const q of p) { const e = dot(m, q) - d; if (e > eps) hi++; else if (e < -eps) lo++; if (hi && lo) break; } if (hi && lo) continue; if (hi) { m = mul(m, -1); d = -d; }
      if (seen.some(s => dot(s[0], m) > 1 - 1e-7 && Math.abs(s[1] - d) < eps * 3)) continue; seen.push([m, d]); const [u, v] = frame(m), on = p.filter(q => Math.abs(dot(m, q) - d) <= eps * 2).map(q => ({ q, x: dot(u, q), y: dot(v, q) })).sort((a, b) => a.x - b.x || a.y - b.y);
      const half = (a: typeof on) => { const h: typeof on = []; for (const q of a) { while (h.length > 1 && (h[h.length - 1].x - h[h.length - 2].x) * (q.y - h[h.length - 2].y) - (h[h.length - 1].y - h[h.length - 2].y) * (q.x - h[h.length - 2].x) <= R * R * 1e-9) h.pop(); h.push(q); } h.pop(); return h; }; const ring = [...half(on), ...half([...on].reverse())]; if (ring.length > 2) F.push(ring.map(r => r.q));
    }
    return new Convex(F);
  }
  planes(): [V3, number][] { return this.f.map(f => { const n = nrm(f); return [n, f.reduce((s, p) => s + dot(n, p), 0) / f.length]; }); }
  /** 保留 n·x ≤ d 的一侧 */
  clip(n: V3, d: number) {
    const l = len(n); n = mul(n, 1 / l); d /= l; const out: V3[][] = [], cut: V3[] = [];
    for (const f of this.f) { const g: V3[] = []; for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length], da = dot(n, a) - d, db = dot(n, b) - d; if (da <= 1e-9) g.push(a); if ((da > 1e-9) !== (db > 1e-9) && Math.abs(da - db) > 1e-12) { const q = lerp(a, b, da / (da - db)); g.push(q); cut.push(q); } } if (g.length > 2) out.push(g); }
    if (cut.length > 2) { const [u, v] = frame(n), c = mul(cut.reduce((s, p) => add(s, p), [0, 0, 0] as V3), 1 / cut.length), r = cut.map(p => ({ p, a: Math.atan2(dot(v, sub(p, c)), dot(u, sub(p, c))) })).sort((a, b) => a.a - b.a).map(q => q.p).filter((p, i, A) => dist(p, A[(i + 1) % A.length]) > 1e-7); if (r.length > 2) out.push(r); }
    return new Convex(out);
  }
  /** 把夹角小于 deg 的相邻面并成一个平面，去掉凸包里零碎的三角面 */
  tidy(deg = 9) {
    const A = this.f.map(f => { const n = nrm(f); let a = 0; const c: V3 = [0, 0, 0]; for (let i = 1; i + 1 < f.length; i++) { const w = len(cross(sub(f[i], f[0]), sub(f[i + 1], f[0]))) / 2; a += w; for (let j = 0; j < 3; j++) c[j] += w * (f[0][j] + f[i][j] + f[i + 1][j]) / 3; } return { n, a, c }; }).sort((p, q) => q.a - p.a), G: { n: V3; a: number; c: V3 }[] = [], k = Math.cos(deg * D2R);
    for (const f of A) { const g = G.filter(q => dot(norm(q.n), f.n) > k).sort((p, q) => dot(norm(q.n), f.n) - dot(norm(p.n), f.n))[0]; if (g) { g.n = add(g.n, mul(f.n, f.a)); g.a += f.a; g.c = add(g.c, f.c); } else G.push({ n: mul(f.n, f.a), a: f.a, c: [...f.c] }); }
    const lo: V3 = [1e9, 1e9, 1e9], hi: V3 = [-1e9, -1e9, -1e9]; for (const f of this.f) for (const p of f) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], p[j]); hi[j] = Math.max(hi[j], p[j]); }
    let c: Convex = Convex.box([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], [(hi[0] - lo[0]) * 1.2, (hi[1] - lo[1]) * 1.2, (hi[2] - lo[2]) * 1.2]); for (const g of G) { const n = norm(g.n); c = c.clip(n, dot(n, g.c) / g.a); } return c;
  }
  /** 从内部一点沿 d 射出，返回穿出处的点和面法线 */
  hit(o: V3, d: V3): [V3, V3] { let t = 1e9, m: V3 = [0, 1, 0]; for (const [n, e] of this.planes()) { const k = dot(n, d); if (k > 1e-9) { const s = (e - dot(n, o)) / k; if (s < t) { t = s; m = n; } } } return [add(o, mul(d, t)), m]; }
  get empty() { return this.f.length < 4; }
  /** 用若干平面切开，留缝 gap */
  split(pl: [V3, number][], gap: number) { let P: Convex[] = [this]; for (const [n0, d0] of pl) { const l = len(n0), n = mul(n0, 1 / l), d = d0 / l; P = P.flatMap(c => [c.clip(n, d - gap / 2), c.clip(mul(n, -1), -d - gap / 2)]).filter(c => !c.empty); } return P; }
  /** 每个面做成厚 t 的板，相邻板斜接，中间留缝 gap。返回与面同序的数组，t 为 0 的面不出板 */
  plates(t: number | ((n: V3, i: number) => number), gap = 0) {
    const P = this.planes(), T = P.map(([n], i) => typeof t === 'number' ? t : t(n, i)); return P.map(([ni, di], i) => { if (T[i] <= 0) return new Convex([]); let c: Convex = this.clip(mul(ni, -1), -(di - T[i])); P.forEach(([nj, dj], j) => { if (j === i) return; const tj = T[j] || T[i] * .02, m = sub(mul(nj, 1 / tj), mul(ni, 1 / T[i])), l = len(m); if (l < 1e-6) return; c = c.clip(m, dj / tj - di / T[i] - gap / 2 * l); }); return c; });
  }
  /** 各面向内平移 t 后的内腔 */
  inner(t: number | ((n: V3, i: number) => number)) { let c: Convex = this; this.planes().forEach(([n, d], i) => { c = c.clip(n, d - (typeof t === 'number' ? t : t(n, i))); }); return c; }
}
/** 带孔多边形三角化：第一条是外轮廓（逆时针），其余是孔 */
const ears = (c: (readonly (number | undefined)[])[][]): [number, number, number][] => { const f: number[] = [], h: number[] = []; c.forEach((r, i) => { if (i) h.push(f.length / 2); for (const p of r) f.push(p[0]!, p[1]!); }); const t = earcut(f, h, 2) as number[], o: [number, number, number][] = []; for (let i = 0; i < t.length; i += 3) { const [a, b, d] = [t[i], t[i + 1], t[i + 2]], s = (f[b * 2] - f[a * 2]) * (f[d * 2 + 1] - f[a * 2 + 1]) - (f[b * 2 + 1] - f[a * 2 + 1]) * (f[d * 2] - f[a * 2]); o.push(s >= 0 ? [a, b, d] : [a, d, b]); } return o; };
const nrm = (f: V3[]): V3 => { let x = 0, y = 0, z = 0; for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); } return norm([x, y, z]); };

// ───────── 网格缓冲 ─────────
class Buf {
  p = new Float32Array(3072); n = new Float32Array(3072); c = new Float32Array(3072); a = new Float32Array(4096); i = new Uint32Array(4096); nv = 0; ni = 0;
  v(x: number, y: number, z: number) { if (this.nv * 3 + 3 > this.p.length) for (const k of ['p', 'n', 'c', 'a'] as const) { const q = new Float32Array(this[k].length * 2); q.set(this[k]); this[k] = q; } const j = this.nv * 3; this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; return this.nv++; }
  t(a: number, b: number, c: number) { if (this.ni + 3 > this.i.length) { const q = new Uint32Array(this.i.length * 2); q.set(this.i); this.i = q; } this.i[this.ni++] = a; this.i[this.ni++] = b; this.i[this.ni++] = c; }
  /** 去掉没有三角用到的顶点 */ pack() { const m = new Int32Array(this.nv).fill(-1); let k = 0; for (let i = 0; i < this.ni; i++) m[this.i[i]] = 0; for (let i = 0; i < this.nv; i++) if (!m[i]) { m[i] = k; if (k !== i) { for (const q of ['p', 'n', 'c'] as const) this[q].copyWithin(k * 3, i * 3, i * 3 + 3); this.a.copyWithin(k * 4, i * 4, i * 4 + 4); } k++; } this.nv = k; for (let i = 0; i < this.ni; i++) this.i[i] = m[this.i[i]]; }
}
/** 送回主线程的一块：node 是可动部件名，mat 是材质名 */
export interface Chunk { node: string; /** 与这块完全相同的其他可动部件，和它一次画完 */ also?: string[]; mat: string; pos: Float32Array; nor: Int16Array; col: Uint16Array; aux: Uint8Array; idx: Uint32Array; /** 内部构造，合上时不画 */ inner?: boolean; /** 沿剖面长轴分段：第 i 段从 at[i] 开始，at 最后一项以后是会被切掉的一侧 */ bins?: { ax: 0 | 1 | 2; lo: number; h: number; at: Uint32Array } }
export interface Built { id?: string; /** 舱内受光表；glowB 是其中一块的细表，见 GlowOpt.near */ glow?: Glow; glowB?: Glow; chunks: Chunk[]; pivots: Record<string, V3>; tris: number; /** 喷字贴到表面后的位置和朝向 */ marks?: { at: V3; n: V3 }[] }
type Plane = 'x' | 'y' | 'z';
export type Surf = (u: number, v: number) => V3;

const SIDE: V3[][] = [[[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]];
export class B {
  private bufs = new Map<string, Buf>(); private b!: Buf; private T: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; private N: number[] = this.T; private fl = false; private node = ''; private mt = 'body'; readonly pivots: Record<string, V3> = {};
  /** 线性颜色乘数、第二色比例、积灰、棱边露底的倍数 */ col: V3 = [1, 1, 1]; second = 0; dirt = 0; edge = 1; /** 圆柱、圆角的缺省分段 */ seg = 40; /** 看得见的最小尺寸（米）。大于 0 时，比它小的倒角不做，圆的分段按弦高误差取，小螺栓简化；大型舰船和载具用它控制面数 */ tol = 0; /** 毛发疏密；小于 1 时每根只用一片三角 */ fuzz = 1; /** 只留下看得见的面积在这个范围内的部件（平方米），大件和小件分两次生成时用 */ sift?: [number, number]; /** 剖面朝向 [nx, ny, nz, d]：n·p > d 的一侧会被切掉。设了以后，没碰到剖切面的部件不画背对剖面的三角 */ eye?: [number, number, number, number]; private busy = false;
  private prim<T>(fn: () => T): T { const b = this.b, v0 = b.nv, i0 = b.ni, e = this.eye!; this.busy = true; const r = fn(); this.busy = false; if (this.b !== b) return r; for (let i = v0; i < b.nv; i++) if (b.p[i * 3] * e[0] + b.p[i * 3 + 1] * e[1] + b.p[i * 3 + 2] * e[2] > e[3] - 1e-6) return r; let w = i0; const P = b.p, I = b.i; for (let i = i0; i < b.ni; i += 3) { const a = I[i] * 3, c = I[i + 1] * 3, d = I[i + 2] * 3, ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * e[0] + y * e[1] + z * e[2] < -.28 * Math.sqrt(x * x + y * y + z * z)) continue; I[w] = I[i]; I[w + 1] = I[i + 1]; I[w + 2] = I[i + 2]; w += 3; } b.ni = w; return r; }
  private big(a: number) { const s = this.sift; return !s || a >= s[0] && a < s[1]; } rnd: () => number;
  /** 半径 r 的圆需要几段；want 是上限 */ segs(r: number, want: number) { return this.tol > 0 ? Math.min(want, Math.max(6, Math.ceil(Math.PI / Math.acos(Math.max(.3, 1 - this.tol * .5 / Math.max(r, 1e-9)))))) : want; }
  /** 去掉轮廓上偏离直线不到 tol 的点 */ private slim(p: P2[], closed = true): P2[] { if (this.tol <= 0 || p.length < 5) return p; const e = this.tol * .5, keep = new Uint8Array(p.length), go = (a: number, z: number) => { if (z - a < 2) return; const A = p[a], Z = p[z % p.length], dx = Z[0] - A[0], dy = Z[1] - A[1], l = Math.hypot(dx, dy) || 1e-12; let m = 0, q = -1; for (let i = a + 1; i < z; i++) { const d = l < 1e-9 ? Math.hypot(p[i][0] - A[0], p[i][1] - A[1]) : Math.abs((p[i][0] - A[0]) * dy - (p[i][1] - A[1]) * dx) / l; if (d > m) { m = d; q = i; } } if (m > e) { keep[q] = 1; go(a, q); go(q, z); } }; keep[0] = 1; if (closed) { let q = 0, m = -1; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (d > m) { m = d; q = i; } } keep[q] = 1; go(0, q); go(q, p.length); } else { keep[p.length - 1] = 1; go(0, p.length - 1); } const o = p.filter((_, i) => keep[i]); return o.length >= (closed ? 3 : 2) ? o : p; }
  constructor(seed: string | number = 1) { this.rnd = rng(seed); this.sel(); }
  private sel() { const k = this.node + '|' + this.mt; let b = this.bufs.get(k); if (!b) this.bufs.set(k, b = new Buf()); this.b = b; }
  /** 换材质；shade 是明暗倍数或线性颜色 */
  m(name: string, shade: number | V3 = 1, second = 0) { this.mt = name; this.col = typeof shade === 'number' ? [shade, shade, shade] : shade; this.second = second; this.sel(); return this; }
  /** 可动部件：fn 里的坐标以 pivot 为原点，展示时整体可转 */
  part(name: string, pivot: V3, fn: () => void) { const n = this.node; this.node = name; this.pivots[name] = this.w(...pivot); this.sel(); const T = this.T; const keep = [T, this.N, this.fl] as const; this.T = [...T.slice(0, 9), 0, 0, 0]; fn(); [this.T, this.N, this.fl] = keep; this.node = n; this.sel(); }
  /** 平移 p、依次绕 x y z 轴旋转 r（弧度）、缩放 k 之后画 */
  at(p: V3, r: V3 | number, fn: () => void, k: number | V3 = 1) {
    const [rx, ry, rz] = typeof r === 'number' ? [0, r, 0] : r, [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)], [a, b, c] = typeof k === 'number' ? [k, k, k] : k;
    this.mx([cy * cz * a, (sx * sy * cz - cx * sz) * b, (cx * sy * cz + sx * sz) * c, cy * sz * a, (sx * sy * sz + cx * cz) * b, (cx * sy * sz - sx * cz) * c, -sy * a, sx * cy * b, cx * cy * c, p[0], p[1], p[2]], fn); return this;
  }
  /** 以 o 为原点，局部 z 指向 d，局部 y 尽量朝 up */
  aim(o: V3, d: V3, fn: () => void, up: V3 = [0, 1, 0]) { const w = norm(d), [u, v] = frame(w, up); this.mx([u[0], v[0], w[0], u[1], v[1], w[1], u[2], v[2], w[2], ...o], fn); }
  private mx(b: number[], fn: () => void) {
    const a = this.T, keep = [a, this.N, this.fl] as const, t: number[] = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) t.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); for (let i = 0; i < 3; i++) t.push(a[i * 3] * b[9] + a[i * 3 + 1] * b[10] + a[i * 3 + 2] * b[11] + a[9 + i]);
    this.set(t); fn(); [this.T, this.N, this.fl] = keep;
  }
  private set(t: number[]) { const [a, b, c, d, e, f, g, h, i] = t, D = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g), s = D < 0 ? -1 : 1; this.T = t; this.N = [(e * i - f * h) * s, (f * g - d * i) * s, (d * h - e * g) * s, (c * h - b * i) * s, (a * i - c * g) * s, (b * g - a * h) * s, (b * f - c * e) * s, (c * d - a * f) * s, (a * e - b * d) * s]; this.fl = D < 0; }
  /** 左右对称：fn 先按原样画，再关于 x=0 镜像画一次。参数 s 是 1 或 -1 */
  both(fn: (s: 1 | -1) => void) { fn(1); this.mx([-1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], () => fn(-1)); return this; }
  /** 绕轴均布 n 份 */
  spin(n: number, axis: Plane, fn: (i: number) => void, a0 = 0) { for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; this.at([0, 0, 0], axis === 'x' ? [a, 0, 0] : axis === 'y' ? [0, a, 0] : [0, 0, a], () => fn(i)); } return this; }
  /** 局部坐标变成模型坐标 */
  w(x: number, y: number, z: number): V3 { const t = this.T; return [t[0] * x + t[1] * y + t[2] * z + t[9], t[3] * x + t[4] * y + t[5] * z + t[10], t[6] * x + t[7] * y + t[8] * z + t[11]]; }
  vert(p: V3, n: V3, e = 0, c?: V3, dirt = this.dirt, second = this.second) {
    const T = this.T, N = this.N, b = this.b, i = b.v(T[0] * p[0] + T[1] * p[1] + T[2] * p[2] + T[9], T[3] * p[0] + T[4] * p[1] + T[5] * p[2] + T[10], T[6] * p[0] + T[7] * p[1] + T[8] * p[2] + T[11]), j = i * 3;
    let x = N[0] * n[0] + N[1] * n[1] + N[2] * n[2], y = N[3] * n[0] + N[4] * n[1] + N[5] * n[2], z = N[6] * n[0] + N[7] * n[1] + N[8] * n[2]; const l = Math.hypot(x, y, z) || 1; b.n[j] = x / l; b.n[j + 1] = y / l; b.n[j + 2] = z / l; const q = c ?? this.col; b.c[j] = q[0]; b.c[j + 1] = q[1]; b.c[j + 2] = q[2]; const k = i * 4; b.a[k] = e * this.edge; b.a[k + 1] = dirt; b.a[k + 2] = 0; b.a[k + 3] = second; return i;
  }
  tri(a: number, b: number, c: number) { if (this.fl) this.b.t(a, c, b); else this.b.t(a, b, c); }
  quad(a: number, b: number, c: number, d: number) { this.tri(a, b, c); this.tri(a, c, d); }

  // ───────── 实体 ─────────
  /** 任意多面体加圆角棱。面从外面看逆时针；凹面会自动三角化 */
  solid(faces: V3[][], bevel = 0, wear = bevel * 2.2) {
    if (bevel < this.tol) bevel = 0;
    let R = 0; const V: V3[] = []; for (const f of faces) for (const p of f) R = Math.max(R, dist(p, faces[0][0])); const eps = R * 2e-5 + 1e-8, id = (p: V3) => { for (let i = 0; i < V.length; i++) if (Math.abs(V[i][0] - p[0]) < eps && Math.abs(V[i][1] - p[1]) < eps && Math.abs(V[i][2] - p[2]) < eps) return i; V.push(p); return V.length - 1; };
    const F = faces.map(f => f.map(id).filter((v, i, a) => v !== a[(i + 1) % a.length])).filter(f => f.length > 2), nn = F.map(f => nrm(f.map(i => V[i]))), E = new Map<number, [number, number]>(); F.forEach((f, fi) => f.forEach((v, k) => E.set(v * 65536 + f[(k + 1) % f.length], [fi, k])));
    const cap = (r: number[], n: V3) => { const pts = r.map(i => this.lp(i)); let bad = false; for (let i = 0; i < pts.length && !bad; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], c = pts[(i + 2) % pts.length]; if (dot(cross(sub(b, a), sub(c, b)), n) < -1e-12) bad = true; } if (!bad) { for (let i = 1; i < r.length - 1; i++) this.tri(r[0], r[i], r[i + 1]); return; } const [u, v] = frame(n); for (const t of ears([pts.map(p => [dot(u, p), dot(v, p)])])) this.tri(r[t[0]], r[t[1]], r[t[2]]); };
    if (bevel <= 0) { F.forEach((f, fi) => { this.scratch = f.map(i => V[i]); cap(f.map(i => this.vert(V[i], nn[fi])), nn[fi]); }); return this; }
    const ringA: V3[][] = [];
    const ins = F.map((f, fi) => { const n = nn[fi], m = f.length, D: V3[] = [], T: number[] = []; let lim = 1e9; for (let k = 0; k < m; k++) { const p = V[f[k]], u = norm(sub(p, V[f[(k + m - 1) % m]])), v = norm(sub(V[f[(k + 1) % m]], p)), c = dot(u, v), q = Math.max(.12, 1 + c); D.push(mul(add(cross(n, u), cross(n, v)), 1 / q)); T.push(dot(cross(u, v), n) / q); } for (let k = 0; k < m; k++) { const t = T[k] + T[(k + 1) % m]; if (t > 1e-6) lim = Math.min(lim, dist(V[f[k]], V[f[(k + 1) % m]]) / t); } const d = Math.min(bevel, lim * .4), d2 = Math.min(d + wear, lim * .82); ringA.push(f.map((v, k) => add(V[v], D[k], d))); return { D, d, d2 }; });
    F.forEach((f, fi) => { const n = nn[fi], a = ringA[fi].map(p => this.vert(p, n, .55)), q = f.map((v, k) => add(V[v], ins[fi].D[k], ins[fi].d2)); this.scratch = q; const b = q.map(p => this.vert(p, n, 0)); for (let k = 0; k < f.length; k++) { const l = (k + 1) % f.length; this.quad(a[k], a[l], b[l], b[k]); } cap(b, n); });
    const mid = (a: V3, e: V3, b: V3): V3 => [a[0] * .25 + e[0] * .5 + b[0] * .25, a[1] * .25 + e[1] * .5 + b[1] * .25, a[2] * .25 + e[2] * .5 + b[2] * .25];
    E.forEach(([fi, k], key) => { const i = key >> 16 & 65535, j = key & 65535; const o = E.get(j * 65536 + i); if (!o) return; const [gi, h] = o, n = nn[fi], g = nn[gi], nm = norm(add(n, g)), l = (k + 1) % F[fi].length, h2 = (h + 1) % F[gi].length, e = dot(n, g) > .996 ? 0 : 1, A = ringA[fi][k], A2 = ringA[fi][l], m1 = mid(A, V[i], ringA[gi][h2]), m2 = mid(A2, V[j], ringA[gi][h]); this.quad(this.vert(A, n, .55 * e), this.vert(m1, nm, e), this.vert(m2, nm, e), this.vert(A2, n, .55 * e)); });
    const done = new Uint8Array(V.length); F.forEach((f, fi) => f.forEach((v, k) => { if (done[v]) return; done[v] = 1; const P: V3[] = [], Q: V3[] = []; let g = fi, h = k, sn: V3 = [0, 0, 0], sp: V3 = [0, 0, 0], c = 0; for (let guard = 0; guard < 40; guard++) { const o = E.get(F[g][(h + 1) % F[g].length] * 65536 + v); P.push(ringA[g][h]); Q.push(nn[g]); sn = add(sn, nn[g]); sp = add(sp, ringA[g][h]); c++; if (!o) return; const og = o[0], oh = (o[1] + 1) % F[og].length; P.push(mid(ringA[g][h], V[v], ringA[og][oh])); Q.push(norm(add(nn[g], nn[og]))); g = og; h = oh; if (g === fi && h === k) break; } const n = norm(sn), ce = this.vert(lerp(mul(sp, 1 / c), V[v], .42), n, 1), r = P.map((p, i) => this.vert(p, Q[i], i & 1 ? 1 : .55)); for (let i = 0; i < r.length; i++) this.tri(ce, r[(i + 1) % r.length], r[i]); }));
    return this;
  }
  private scratch: V3[] = []; private lp(i: number): V3 { return this.scratch[i - (this.b.nv - this.scratch.length)]; }
  /** 不倒角的方块，少画看不到的面：hide 依次是 -x +x -y +y -z +z，1 表示不画 */
  slab(c: V3, s: V3, hide = 0): this { if (this.eye && !this.busy) return this.prim(() => this.slab(c, s, hide)); const a = [...s].sort((x, y) => y - x); if (!this.big(a[0] * a[1])) return this; const [x, y, z] = [s[0] / 2, s[1] / 2, s[2] / 2]; for (let i = 0; i < 6; i++) { if (hide >> i & 1) continue; const ax = i >> 1, g = i & 1 ? 1 : -1, n: V3 = [0, 0, 0]; n[ax] = g; const q = SIDE[i].map(([u, v, w]) => this.vert([c[0] + u * x, c[1] + v * y, c[2] + w * z], n)); this.quad(q[0], q[1], q[2], q[3]); } return this; }
  /** 细杆：只有侧面，没有端面 */
  stick(a: V3, c: V3, r: number, n = 6): this { if (this.eye && !this.busy) return this.prim(() => this.stick(a, c, r, n)); const L = dist(a, c); if (L < 1e-6 || !this.big(L * r * 2)) return this; this.aim(a, sub(c, a), () => { let p = -1, q = -1; for (let i = 0; i <= n; i++) { const t = i / n * TAU, x = Math.cos(t), y = Math.sin(t), e = this.vert([x * r, y * r, 0], [x, y, 0]), f = this.vert([x * r, y * r, L], [x, y, 0]); if (i) this.quad(p, e, f, q); p = e; q = f; } }); return this; }
  conv(c: Convex, bevel = 0, wear?: number): this { if (this.eye && !this.busy) return this.prim(() => this.conv(c, bevel, wear)); if (this.sift && !c.empty) { const l = [1e9, 1e9, 1e9], h = [-1e9, -1e9, -1e9]; for (const f of c.f) for (const p of f) for (let j = 0; j < 3; j++) { l[j] = Math.min(l[j], p[j]); h[j] = Math.max(h[j], p[j]); } const d = h.map((v, j) => v - l[j]).sort((x, y) => y - x); if (!this.big(d[0] * d[1])) return this; } if (!c.empty) this.solid(c.f, bevel, wear); return this; }
  hull(p: V3[], bevel = 0, wear?: number) { return this.conv(Convex.hull(p), bevel, wear); }
  box(c: V3, s: V3, bevel = Math.min(...s) * .12, r?: V3) { if (this.sift && bevel < Math.max(this.tol, 1e-9)) { if (r) this.at(c, r, () => { this.slab([0, 0, 0], s); }); else this.slab(c, s); return this; } const g = () => { this.conv(Convex.box(r ? [0, 0, 0] : c, s), bevel); }; if (r) this.at(c, r, g); else g(); return this; }

  /** 轮廓拉伸。plane 是拉伸方向：z 时轮廓为 (x, y)；x 时轮廓为 (z, y)；y 时轮廓为 (x, z)。b 是两端倒角半径 */
  prism(out: P2[], z0: number, z1: number, o: { b?: number; holes?: P2[][]; plane?: Plane; wear?: number } = {}): this {
    if (this.eye && !this.busy) return this.prim(() => this.prism(out, z0, z1, o)); if (this.sift) { const l = [1e9, 1e9], h = [-1e9, -1e9]; for (const q of out) for (let j = 0; j < 2; j++) { l[j] = Math.min(l[j], q[j]!); h[j] = Math.max(h[j], q[j]!); } const d = [h[0] - l[0], h[1] - l[1], Math.abs(z1 - z0)].sort((x, y) => y - x); if (!this.big(d[0] * d[1])) return this; }
    if (o.plane && o.plane !== 'z') { this.mx(o.plane === 'x' ? [0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0] : [1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0], () => this.prism(out, z0, z1, { ...o, plane: 'z' })); return this; } if (z1 < z0) [z0, z1] = [z1, z0];
    if (this.tol > 0) { out = this.slim(out); if (o.holes) o = { ...o, holes: o.holes.map(h => this.slim(h)) }; }
    const lim = o.holes?.length && o.b ? gap(out, o.holes) : 1e9, b = (o.b ?? 0) < this.tol ? 0 : Math.min(o.b ?? 0, (z1 - z0) * .45, lim * .3), w = Math.min(o.wear ?? b * 2, lim * .45 - b), C = [out, ...(o.holes ?? [])].map((c, i) => (area(c) > 0) === (i === 0) ? c : [...c].reverse()), caps: [number[], P2[]][][] = [[], []];
    for (const c of C) {
      const n = c.length, sn = c.map((p, i) => { const q = c[(i + 1) % n], x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l] as P2; }), rows: [d: number, z: number, t: number, e: number][] = b > 0 ? [[b, z0, -1, .55], [b * .293, z0 + b * .293, -.5, 1], [0, z0 + b, 0, .55], ...(z1 - z0 > (b + w) * 2.2 ? [[0, z0 + b + w, 0, 0], [0, z1 - b - w, 0, 0]] as [number, number, number, number][] : []), [0, z1 - b, 0, .55], [b * .293, z1 - b * .293, .5, 1], [b, z1, 1, .55]] : [[0, z0, 0, 0], [0, z1, 0, 0]], R = rows.map(r => r[0] ? inset(c, r[0]) : c);
      // 每个轮廓点：相邻两段夹角小就共用法线，否则各用各的
      const na = c.map((_, i) => { const a = sn[(i + n - 1) % n], q = sn[i], s = a[0] * q[0] + a[1] * q[1] > .8; const x = a[0] + q[0], y = a[1] + q[1], l = Math.hypot(x, y) || 1; return s ? [[x / l, y / l], [x / l, y / l]] : [a, q]; });
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; let p0 = -1, p1 = -1; rows.forEach(([, z, t, e], r) => { const k = t === 0 ? 1 : Math.abs(t) === .5 ? .7071 : 0, nz = t === 0 ? 0 : Math.sign(t) * (Math.abs(t) === .5 ? .7071 : 1), A = R[r][i], Bq = R[r][j], q0 = this.vert([A[0], A[1], z], [na[i][1][0] * k, na[i][1][1] * k, nz], Math.max(e, A[2] ?? 0)), q1 = this.vert([Bq[0], Bq[1], z], [na[j][0][0] * k, na[j][0][1] * k, nz], Math.max(e, Bq[2] ?? 0)); if (r) this.quad(p0, p1, q1, q0); p0 = q0; p1 = q1; }); }
      for (const s of [0, 1]) { const z = s ? z1 : z0, nz: V3 = [0, 0, s ? 1 : -1], q = inset(c, b), q2 = b > 0 ? inset(c, b + w) : q, r2 = q2.map(p => this.vert([p[0], p[1], z], nz, 0)); if (b > 0) { const r1 = q.map(p => this.vert([p[0], p[1], z], nz, .55)); for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (s) this.quad(r1[i], r1[j], r2[j], r2[i]); else this.quad(r1[j], r1[i], r2[i], r2[j]); } } caps[s].push([r2, q2]); }
    }
    for (const s of [0, 1]) { const ids = caps[s].flatMap(c => c[0]); for (const t of ears(caps[s].map(c => c[1]))) if (s) this.tri(ids[t[0]], ids[t[1]], ids[t[2]]); else this.tri(ids[t[0]], ids[t[2]], ids[t[1]]); }
    return this;
  }
  /** 旋转体：轮廓 [半径, 高度, 圆角?]，绕 dir 旋转，底在 at。首尾半径为 0 就封口；loop 为真时轮廓闭合（空心环） */
  lathe(p: (readonly number[])[], o: { at?: V3; dir?: V3; r?: number; seg?: number; loop?: boolean; arc?: [number, number]; wear?: number } = {}): this {
    if (this.eye && !this.busy) return this.prim(() => this.lathe(p, o)); if (this.sift) { let R = 0, r0 = 1e9, a = 1e9, z = -1e9; for (const q of p) { R = Math.max(R, q[0]); r0 = Math.min(r0, q[0]); a = Math.min(a, q[1]); z = Math.max(z, q[1]); } if (!this.big(Math.max(2 * R * (z - a), o.loop ? 6 * R * Math.max(R - r0, z - a) * .4 : Math.PI * R * R))) return this; }
    this.aim(o.at ?? [0, 0, 0], o.dir ?? [0, 1, 0], () => {
      let q = this.slim(path(p, o.r ?? 0, !!o.loop, o.wear), !!o.loop); const cl2 = o.loop ? q : [...q, [0, q[q.length - 1][1]] as P2, [0, q[0][1]] as P2]; if (area(cl2) < 0) q = q.reverse(); const m = q.length, k = o.loop ? m : m - 1, [a0, a1] = o.arc ?? [0, TAU], sg = Math.max(2, Math.ceil(this.segs(Math.max(...q.map(v => v[0])), o.seg ?? this.seg) * Math.min(1, this.tol > 0 ? Math.abs(a1 - a0) / TAU : 1))), sn = Array.from({ length: k }, (_, i) => { const a = q[i], b = q[(i + 1) % m], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; });
      for (let i = 0; i < k; i++) { const a = q[i], b = q[(i + 1) % m], s = sn[i], pv = i ? sn[i - 1] : o.loop ? sn[k - 1] : s, nx = i < k - 1 ? sn[i + 1] : o.loop ? sn[0] : s, mixN = (u: number[], v: number[]) => { if (u[0] * v[0] + u[1] * v[1] < .8) return v; const x = u[0] + v[0], y = u[1] + v[1], l = Math.hypot(x, y); return [x / l, y / l]; }, na = mixN(pv, s), nb = mixN(nx, s); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9) continue; let p0 = -1, p1 = -1; for (let j = 0; j <= sg; j++) { const t = a0 + (a1 - a0) * j / sg, c = Math.cos(t), d = Math.sin(t), q0 = this.vert([a[0] * c, a[0] * d, a[1]], [na[0] * c, na[0] * d, na[1]], a[2]), q1 = this.vert([b[0] * c, b[0] * d, b[1]], [nb[0] * c, nb[0] * d, nb[1]], b[2]); if (j) { if (a[0] > 1e-9) this.tri(p0, q0, q1); if (b[0] > 1e-9) this.tri(p0, q1, p1); } p0 = q0; p1 = q1; } }
    });
    return this;
  }
  /** 圆柱或圆台，从 a 到 b */
  cyl(a: V3, b: V3, r: number, r1 = r, bevel = Math.min(r, r1) * .1, seg?: number) { const L = dist(a, b); return this.lathe([[0, 0], [r, 0, bevel], [r1, L, bevel], [0, L]], { at: a, dir: sub(b, a), seg: seg ?? (r > .03 ? this.seg : 24) }); }
  /** 空心管 */
  pipe(a: V3, b: V3, r: number, ri: number, bevel = (r - ri) * .25, seg?: number) { const L = dist(a, b); return this.lathe([[ri, 0], [r, 0], [r, L], [ri, L]].map(p => [...p, bevel]), { at: a, dir: sub(b, a), loop: true, seg }); }
  /** 环 */
  ring(c: V3, d: V3, R: number, r: number, seg = 48, n = 12) { const S = path(circle(r, n, R, 0).map(p => [p[0], p[1]])); return this.lathe(S.map(p => [p[0], p[1]]), { at: c, dir: d, loop: true, seg }); }
  ball(c: V3, r: number | V3, seg = 28) { const k: V3 = typeof r === 'number' ? [r, r, r] : r; if (!this.big(k[0] * k[1] * 3.14)) return this; const S = this.sift; this.sift = undefined; this.at(c, 0, () => { const p: number[][] = []; for (let i = 0; i <= seg / 2; i++) { const a = -Math.PI / 2 + Math.PI * i / (seg / 2); p.push([i === 0 || i === seg / 2 ? 0 : Math.cos(a), Math.sin(a)]); } this.lathe(p, { seg }); }, k); this.sift = S; return this; }
  /** 沿曲线的管子。r 可随 t 变化；sec 给出自定义截面（单位圆比例）；smooth 时把点当控制点 */
  tube(pts: V3[], r: number | ((t: number) => number), o: { seg?: number; n?: number; smooth?: boolean; closed?: boolean; sec?: P2[]; up?: V3; round?: boolean; dirt?: number } = {}): this {
    if (this.eye && !this.busy) return this.prim(() => this.tube(pts, r, o)); if (this.sift) { let L = 0; for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]); if (!this.big(L * 2 * (typeof r === 'number' ? r : r(.5)))) return this; }
    const P = this.lean(o.smooth === false ? pts : curve(pts, o.n ?? Math.max(8, (pts.length - 1) * 8), o.closed), !!o.closed || typeof r !== 'number'), n = P.length, sec = o.sec ?? circle(1, this.tol > 0 ? Math.min(o.seg ?? 12, Math.max(4, this.segs(typeof r === 'number' ? r : Math.max(r(0), r(.5), r(1)), o.seg ?? 12))) : o.seg ?? 12), m = sec.length, rf = typeof r === 'number' ? () => r : r; let u: V3 | undefined; const rows: number[][] = [];
    const cr = o.sec ? Math.min(...[0, 1].map(a => Math.max(...sec.map(q => Math.abs(q[a] ?? 0))))) : 1; const put = (c: V3, k: number, d: V3, tilt: number, U: V3, W: V3) => { const rr = k; rows.push([...sec, sec[0]].map((s, i) => { const nx = o.sec ? secN(sec, i % m) : s as number[]; return this.vert(add(add(c, U, s[0] * rr), W, s[1] * rr), norm(add(mul(add(mul(U, nx[0]), W, nx[1]), Math.sqrt(1 - tilt * tilt)), d, tilt)), s[2] ?? 0, undefined, o.dirt ?? this.dirt); })); };
    for (let i = 0; i < n; i++) { const d = norm(sub(P[o.closed ? (i + 1) % n : Math.min(n - 1, i + 1)], P[o.closed ? (i + n - 1) % n : Math.max(0, i - 1)])); if (!u) u = frame(d, o.up)[0]; else { u = sub(u, mul(d, dot(u, d))); u = norm(u); } if (o.up) u = frame(d, o.up)[0]; const w = cross(d, u), t = i / (n - 1), k = rf(t); if (i === 0 && !o.closed) { if (o.round !== false && k > 1e-6) { put(add(P[0], d, -k * .7 * cr), k * .02, d, -.99, u, w); put(add(P[0], d, -k * .5 * cr), k * .7, d, -.7, u, w); } else put(P[0], 1e-6, d, -.999, u, w); } put(P[i], k, d, 0, u, w); if (i === n - 1 && !o.closed) { if (o.round !== false && k > 1e-6) { put(add(P[i], d, k * .5 * cr), k * .7, d, .7, u, w); put(add(P[i], d, k * .7 * cr), k * .02, d, .99, u, w); } else put(P[i], 1e-6, d, .999, u, w); } }
    if (o.closed) rows.push(rows[0]); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m; j++) this.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]); return this;
  }
  /** 管子中心线：去掉直线段上多余的点 */
  private lean(P: V3[], keep: boolean): V3[] { if (this.tol <= 0 || keep || P.length < 4) return P; const o = [P[0]]; let a = 0; for (let i = 2; i < P.length; i++) { const d = norm(sub(P[i], P[a])); let bad = false; for (let k = a + 1; k < i && !bad; k++) { const q = sub(P[k], P[a]); if (len(sub(q, mul(d, dot(q, d)))) > this.tol * .6) bad = true; } if (bad) { o.push(P[i - 1]); a = i - 1; } } o.push(P[P.length - 1]); return o; }
  /** 六角螺栓头，立在 p、朝 n */
  bolt(p: V3, n: V3, r: number, h = r * .7) { if (r < this.tol * .7) return this; if (r < this.tol * 6) { this.aim(p, n, () => { this.prism(ngon(6, r * 1.1), -h * .1, h); }); return this; } this.aim(p, n, () => { this.lathe([[0, 0], [r * 1.35, 0], [r * 1.35, h * .22, r * .1], [0, h * .22]], { dir: [0, 0, 1], seg: 14 }); this.prism(ngon(6, r), h * .2, h, { b: r * .16, wear: r * .1 }); }); return this; }
  /** 一排螺栓 */
  bolts(a: V3, b: V3, k: number, n: V3, r: number) { for (let i = 0; i < k; i++) this.bolt(lerp(a, b, k > 1 ? i / (k - 1) : .5), n, r); return this; }

  // ───────── 曲面 ─────────
  /** 网格面片：P 是 [行][列]，closed 表示列首尾相接。夹角大于 crease 度的地方保持硬边 */
  grid(P: V3[][], o: { closed?: boolean; crease?: number; flip?: boolean; e?: (i: number, j: number) => number; c?: (p: V3, n: V3) => V3 } = {}) {
    if (this.tol > 0 && !o.c) { const r = sparse(P, this.tol * .5, false), P1 = r.map(i => P[i]), T = P[0].map((_, j) => P1.map(q => q[j])), c = sparse(o.closed ? [...T, T[0]] : T, this.tol * .5, !!o.closed), cc = o.closed ? c.slice(0, -1) : c; if (cc.length >= (o.closed ? 3 : 2) && (r.length < P.length || cc.length < P[0].length)) { const e = o.e; P = P1.map(q => cc.map(j => q[j])); if (e) o = { ...o, e: (i, j) => e(r[i], cc[j]) }; } }
    const R = P.length, C = P[0].length, k = o.closed ? C : C - 1, cs = Math.cos((o.crease ?? 38) * D2R), fn: V3[][] = []; for (let i = 0; i < R - 1; i++) { fn.push([]); for (let j = 0; j < k; j++) { const a = P[i][j], b = P[i][(j + 1) % C], c = P[i + 1][(j + 1) % C], d = P[i + 1][j]; let n = cross(sub(c, a), sub(d, b)); if (o.flip) n = mul(n, -1); fn[i].push(n); } }
    const N = (i: number, j: number, f: V3): V3 => { const q = norm(f); let s: V3 = [0, 0, 0]; for (const a of [i - 1, i]) for (const b of [j - 1, j]) { if (a < 0 || a >= R - 1) continue; const bb = o.closed ? (b + k) % k : b; if (bb < 0 || bb >= k) continue; const g = fn[a][bb]; if (dot(norm(g), q) >= cs) s = add(s, g); } return norm(s); };
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < k; j++) { const f = fn[i][j]; if (len(f) < 1e-14) continue; const id = ([[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]] as const).map(([a, b]) => { const p = P[a][b % C], n = N(a, b, f); return this.vert(p, n, o.e?.(a, b % C) ?? 0, o.c?.(p, n)); }); if (o.flip) this.quad(id[3], id[2], id[1], id[0]); else this.quad(id[0], id[1], id[2], id[3]); } return this;
  }
  /** 封闭放样：S(u, v)，v 绕一圈，首尾加平盖；t>0 时做成厚 t 的空壳（首尾开口） */
  loft(S: Surf, nu: number, nv: number, o: { t?: number; caps?: boolean; crease?: number; u0?: number; u1?: number } = {}) {
    const u0 = o.u0 ?? 0, u1 = o.u1 ?? 1, P = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv }, (_, j) => S(u0 + (u1 - u0) * i / nu, j / nv))), out = spinSign(P); this.grid(P, { closed: true, crease: o.crease, flip: out < 0 });
    if (o.t) { const Q = P.map((r, i) => r.map((p, j) => { const a = P[Math.max(0, i - 1)][j], b = P[Math.min(nu, i + 1)][j], c = r[(j + nv - 1) % nv], d = r[(j + 1) % nv]; return add(p, norm(cross(sub(d, c), sub(b, a))), -o.t! * out); })); this.grid(Q, { closed: true, crease: o.crease, flip: out > 0 }); for (const [i, s] of [[0, 1], [nu, -1]]) this.grid([P[i], Q[i]], { closed: true, flip: out * s < 0 }); }
    else if (o.caps !== false) for (const [i, s] of [[0, -1], [nu, 1]] as const) { const r = P[i], c = mul(r.reduce((a, p) => add(a, p), [0, 0, 0] as V3), 1 / nv); if (r.every(p => dist(p, c) < 1e-6)) continue; const n = norm(mul(cross(sub(r[0], c), sub(r[nv >> 2], c)), out * s)), m = this.vert(c, n), q = r.map(p => this.vert(p, n, .6)); for (let j = 0; j < nv; j++) { const l = (j + 1) % nv; if (out * s > 0) this.tri(m, q[j], q[l]); else this.tri(m, q[l], q[j]); } }
    return this;
  }
  /** 曲面上的一块板：参数范围 [u0,u1]×[v0,v1]，厚 t，圆角棱 b，四周缩进 gap/2（米），整体抬高 lift。side 为 -1 时曲面法线反向 */
  tile(S: Surf, r: readonly [number, number, number, number], o: { t: number; b?: number; gap?: number; lift?: number; nu?: number; nv?: number; side?: 1 | -1 }) {
    const [ua, ub, va, vb] = r, um = (ua + ub) / 2, vm = (va + vb) / 2, h = 1e-3, mu = dist(S(um + h, vm), S(um - h, vm)) / (2 * h) || 1, mv = dist(S(um, vm + h), S(um, vm - h)) / (2 * h) || 1, b = o.b ?? o.t * .3, g = (o.gap ?? 0) / 2, sd = o.side ?? 1, lu = (ub - ua) * mu, lv = (vb - va) * mv; if (lu < g * 2 + b * 3 || lv < g * 2 + b * 3) return this; const flat = this.tol > 0 && b < this.tol, bow = (f: (t: number) => V3) => { const p = f(0), q = f(1); return Math.max(...[.2, .5, .8].map(t => len(sub(f(t), lerp(p, q, t))) / (4 * t * (1 - t)))); }, need = (k: number, w: number) => Math.min(w, Math.max(1, Math.ceil(Math.sqrt(k / (this.tol * .5))))); let nu = o.nu ?? clamp(Math.ceil(lu / .06), 1, 24), nv = o.nv ?? clamp(Math.ceil((vb - va) * 56), 2, 40);
    if (this.tol > 0) { nu = need(Math.max(...[va, vm, vb].map(v => bow(t => S(ua + (ub - ua) * t, v)))), nu); nv = need(Math.max(...[ua, um, ub].map(u => bow(t => S(u, va + (vb - va) * t)))), nv); }
    const nor = (u: number, v: number): V3 => { const e = 1e-3; return mul(norm(cross(sub(S(u, v + e), S(u, v - e)), sub(S(u + e, v), S(u - e, v)))), sd); }, U: [number, number, number][] = [], Vv: typeof U = [], ax = (a: number, z: number, m: number, k: number, out: typeof U) => { const s = (z - a) * m; for (const [d, y, e] of flat ? [[g, 0, 0]] : [[g, b, .55], [g + b * .3, b * .3, 1], [g + b, 0, .55], [g + b * 3, 0, 0]]) if (d < s / 2) out.push([a + d / m, y, e]); const q0 = out[out.length - 1][0], q1 = z - (q0 - a); for (let i = 1; i < k; i++) out.push([q0 + (q1 - q0) * i / k, 0, 0]); for (let i = out.length - k; i >= 0; i--) out.push([z - (out[i][0] - a), out[i][1], out[i][2]]); }; ax(ua, ub, mu, nu, U); ax(va, vb, mv, nv, Vv);
    const rows = U.map(([u, y, e], i) => Vv.map(([v, x, f], j) => { const n = nor(u, v), p = add(S(u, v), n, (o.lift ?? 0) - Math.max(y, x)), du = norm(sub(S(u + 1e-3, v), S(u - 1e-3, v))), dv = norm(sub(S(u, v + 1e-3), S(u, v - 1e-3))), ku = y / b * (i < U.length / 2 ? -1 : 1), kv = x / b * (j < Vv.length / 2 ? -1 : 1), q = norm(add(add(n, du, ku * 1.4), dv, kv * 1.4)); return this.vert(p, q, Math.max(e, f)); })), M = rows.length - 1, K = rows[0].length - 1, f = (a: number, c: number, d: number, e: number) => sd > 0 ? this.quad(a, c, d, e) : this.quad(e, d, c, a); for (let i = 0; i < M; i++) for (let j = 0; j < K; j++) f(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
    // 侧壁和背面
    const bk = U.map(([u]) => Vv.map(([v]) => add(S(u, v), nor(u, v), (o.lift ?? 0) - o.t))), edge = (pts: [number, number][]) => { for (let q = 0; q < pts.length - 1; q++) { const [a, c] = [pts[q], pts[q + 1]].map(([i, j]) => ({ t: add(S(U[i][0], Vv[j][0]), nor(U[i][0], Vv[j][0]), (o.lift ?? 0) - b), d: bk[i][j] })); const n = mul(norm(cross(sub(c.t, a.t), sub(a.d, a.t))), -sd), v = [this.vert(a.t, n, .4), this.vert(c.t, n, .4), this.vert(c.d, n), this.vert(a.d, n)]; f(v[3], v[2], v[1], v[0]); } }; const I = Array.from({ length: M + 1 }, (_, i) => i), J = Array.from({ length: K + 1 }, (_, i) => i);
    edge(J.map(j => [0, j])); edge(I.map(i => [i, K])); edge(J.map(j => [M, K - j])); edge(I.map(i => [M - i, 0])); const bi = bk.map((r2, i) => r2.map((p, j) => this.vert(p, mul(nor(U[i][0], Vv[j][0]), -1), 0))); for (let i = 0; i < M; i++) for (let j = 0; j < K; j++) f(bi[i + 1][j], bi[i + 1][j + 1], bi[i][j + 1], bi[i][j]); return this;
  }
  /** 用分割线把曲面铺成一块块板 */
  skin(S: Surf, us: number[], vs: number[], o: Parameters<B['tile']>[2] & { skip?: (i: number, j: number) => boolean; tint?: number }) { const c = this.col; for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) { if (o.skip?.(i, j)) continue; if (o.tint) this.col = mul(c, 1 + (this.rnd() - .5) * o.tint); this.tile(S, [us[i], us[i + 1], vs[j], vs[j + 1]], o); } this.col = c; return this; }

  /** 等着减面的大块网格，连同当时的坐标和材质一起记下 */ private soft: { g: Shape; w: number; s: [number[], number[], boolean, string, string, V3, number, number] }[] = [];
  /** 之后写入的网格的重要程度：减面时按它分配面数，脸和手可以给大一些 */ keep = 1;
  /** 直接写入一块算好的网格（生物用）。大块的先记下，收尾时一起减面；whole 为真时原样写入 */
  raw(q: Shape, whole = false) { if (whole || q.idx.length < 6000) return this.put(q); this.soft.push({ g: q, w: this.keep, s: [this.T, this.N, this.fl, this.node, this.mt, this.col, this.second, this.dirt] }); return this; }
  private put(q: Shape) { const n = q.pos.length / 3, o = this.b.nv; for (let i = 0; i < n; i++) this.vert([q.pos[i * 3], q.pos[i * 3 + 1], q.pos[i * 3 + 2]], [q.nor[i * 3], q.nor[i * 3 + 1], q.nor[i * 3 + 2]], 0, [q.col[i * 3], q.col[i * 3 + 1], q.col[i * 3 + 2]], q.dirt[i], q.alt[i]); for (let i = 0; i < q.idx.length; i += 3) this.tri(o + q.idx[i], o + q.idx[i + 1], o + q.idx[i + 2]); return this; }
  /** 当前三角形总数，含还没减面的 */
  get tris() { let n = 0; this.bufs.forEach(b => { n += b.ni / 3; }); return this.soft.reduce((s, q) => s + q.g.idx.length / 3, n); }
  /** 把记下的大块网格减到总数不超过 limit，再写进缓冲 */
  private settle(limit: number) {
    let hard = 0; this.bufs.forEach(b => { hard += b.ni / 3; }); const L = this.soft; this.soft = []; const room = Math.max(limit - hard, L.length * 800); let left = room, W = L.reduce((s, q) => s + q.g.idx.length / 3 * q.w, 0); const cap = new Map<typeof L[number], number>(), open = [...L];
    // 先满足本来就不多的，剩下的按比例分
    for (let again = true; again;) { again = false; for (const q of [...open]) { const n = q.g.idx.length / 3; if (n <= left * n * q.w / W) { cap.set(q, n); left -= n; W -= n * q.w; open.splice(open.indexOf(q), 1); again = true; } } } for (const q of open) cap.set(q, left * (q.g.idx.length / 3 * q.w) / W);
    for (const q of L) { const [T, N, fl, node, mt, col, second, dirt] = q.s; this.T = T; this.N = N; this.fl = fl; this.node = node; this.mt = mt; this.col = col; this.second = second; this.dirt = dirt; this.sel(); this.put(thin(q.g, Math.floor(cap.get(q)!))); }
  }

  out(limit = 244000): Built {
    if (this.soft.length) this.settle(limit); let tris = 0; const chunks: Chunk[] = []; this.bufs.forEach((b, k) => { if (!b.ni) return; if (this.eye) b.pack(); tris += b.ni / 3; const n = b.nv, [node, mat] = k.split('|'), nor = new Int16Array(n * 4), col = new Uint16Array(n * 4), aux = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { nor[i * 4 + j] = Math.round(b.n[i * 3 + j] * 32767); col[i * 4 + j] = Math.round(clamp(b.c[i * 3 + j] / 2) * 65535); } col[i * 4 + 3] = 65535; for (let j = 0; j < 4; j++) aux[i * 4 + j] = Math.round(clamp(b.a[i * 4 + j]) * 255); } chunks.push({ node, mat, pos: b.p.slice(0, n * 3), nor, col, aux, idx: b.i.slice(0, b.ni) }); }); return { chunks, pivots: this.pivots, tris };
  }
}
/** 网格里哪些行要留：去掉后偏差不到 e 的行都省掉。首尾总是保留；round 时至少留四行 */
const sparse = (P: V3[][], e: number, round: boolean): number[] => { const n = P.length, o = [0]; let a = 0; const L = round ? Math.max(1, Math.floor((n - 1) / 4)) : n; for (let i = 2; i < n; i++) { let bad = i - a > L; for (let k = a + 1; k < i && !bad; k++) for (let j = 0; j < P[0].length; j++) { const A = P[a][j], Z = P[i][j], d = sub(Z, A), l = dot(d, d), q = sub(P[k][j], A), t = l > 1e-18 ? clamp(dot(q, d) / l) : 0; if (len(sub(q, mul(d, t))) > e) { bad = true; break; } } if (bad) { o.push(i - 1); a = i - 1; } } o.push(n - 1); return o; };
const secN = (s: P2[], i: number) => { const n = s.length, a = s[(i + n - 1) % n], b = s[(i + 1) % n], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
/** 放样绕向：1 表示 v 增大方向与 u 增大方向的叉积朝外 */
const spinSign = (P: V3[][]) => { const i = P.length >> 1, a = P[Math.max(0, i - 1)], r = P[i], n = r.length, c = mul(r.reduce((s, p) => add(s, p), [0, 0, 0] as V3), 1 / n); let s = 0; for (let j = 0; j < n; j++) s += dot(cross(sub(r[(j + 1) % n], r[j]), sub(r[j], a[j])), sub(r[j], c)); return s >= 0 ? 1 : -1; };
/** 过所有控制点的平滑曲线（向心 Catmull-Rom 的均匀近似） */
export function curve(p: V3[], n: number, closed = false): V3[] { const m = p.length; if (m < 3 && !closed) return Array.from({ length: n + 1 }, (_, i) => lerp(p[0], p[m - 1], i / n)); const at = (i: number) => closed ? p[(i + m) % m] : p[clamp(i, 0, m - 1)], S = closed ? m : m - 1, o: V3[] = []; for (let i = 0; i <= (closed ? n - 1 : n); i++) { const t = i / n * S, k = Math.min(S - 1, Math.floor(t)), f = t - k, a = at(k - 1), b = at(k), c = at(k + 1), d = at(k + 2); o.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f)) as V3); } return o; }
/** 单调三次插值：每行 [位置, 值...]，给曲面放样的各站参数用，不会过冲 */
export function spline(rows: number[][]): (x: number) => number[] {
  const n = rows.length, k = rows[0].length - 1, M = Array.from({ length: k }, (_, c) => { const s = Array.from({ length: n - 1 }, (_, i) => (rows[i + 1][c + 1] - rows[i][c + 1]) / (rows[i + 1][0] - rows[i][0])); return rows.map((_, i) => i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : 2 * s[i - 1] * s[i] / (s[i - 1] + s[i])); });
  return x => { x = clamp(x, Math.min(rows[0][0], rows[n - 1][0]), Math.max(rows[0][0], rows[n - 1][0])); let i = 0; while (i < n - 2 && x > rows[i + 1][0]) i++; const h = rows[i + 1][0] - rows[i][0], t = (x - rows[i][0]) / h, a = (1 + 2 * t) * (1 - t) ** 2, b = t * (1 - t) ** 2, c = t * t * (3 - 2 * t), d = t * t * (t - 1); return M.map((m, j) => a * rows[i][j + 1] + b * h * m[i] + c * rows[i + 1][j + 1] + d * h * m[i + 1]); };
}
/** 沿 z 的机身或船体。每站 [z, 半宽, 上高, 下高, 中心 y, 上指数, 下指数]；指数 2 是椭圆，越大越方。v=0 在 +x，v=.25 在顶 */
export function body(rows: number[][]): Surf & { st: (u: number) => number[] } { const zs = rows.map(r => r[0]), z0 = zs[0], z1 = zs[zs.length - 1], g = spline(rows.map(r => [(r[0] - z0) / (z1 - z0), ...r.slice(1)])); const mem = new Map<number, number[]>(), G = (u: number) => { let r = mem.get(u); if (!r) { if (mem.size > 4000) mem.clear(); mem.set(u, r = g(u)); } return r; }, S = ((u: number, v: number): V3 => { const [w, ht, hb, y, et, eb] = G(u), a = v * TAU, c = Math.cos(a), s = Math.sin(a), e = 2 / (s >= 0 ? et : eb); return [Math.sign(c) * Math.abs(c) ** e * w, y + Math.sign(s) * Math.abs(s) ** e * (s >= 0 ? ht : hb), z0 + (z1 - z0) * u]; }) as Surf & { st: (u: number) => number[] }; S.st = g; return S; }
export const span = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
export { clamp, noise3 };
/** 沿 -n 找到最近的表面，把喷字贴上去 */
export const snap = (r: Built, at: V3, n: V3, h: number): { at: V3; n: V3 } => {
  const w = norm(n), o = add(at, mul(w, h * 1.5)), far = h * 4; let best = far, m = w;
  for (const c of r.chunks) { if (c.node) continue; const p = c.pos, q = (i: number): V3 => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]; for (let i = 0; i < c.idx.length; i += 3) { const ia = c.idx[i] * 3; if (Math.abs(p[ia] - o[0]) > far + 3 || Math.abs(p[ia + 1] - o[1]) > far + 3 || Math.abs(p[ia + 2] - o[2]) > far + 3) continue; const a = q(c.idx[i]), e = sub(q(c.idx[i + 1]), a), f = sub(q(c.idx[i + 2]), a), g = cross(e, f), k = dot(g, w); if (k < 1e-14) continue; const t = dot(g, sub(o, a)) / k; if (t < 0 || t >= best) continue; const x = sub(sub(o, mul(w, t)), a), N = dot(g, g), b1 = dot(cross(x, f), g) / N, b2 = dot(cross(e, x), g) / N; if (b1 < -1e-6 || b2 < -1e-6 || b1 + b2 > 1 + 1e-6) continue; best = t; m = norm(g); } }
  return best < far ? { at: add(sub(o, mul(w, best)), mul(m, Math.max(.0004, h * .004))), n: m } : { at, n: w };
};
