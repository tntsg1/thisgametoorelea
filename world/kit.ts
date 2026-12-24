// 省级地形生成脚本共用的工具：经纬网格、模糊、放大、三角网、存图。
import { deflateSync } from 'node:zlib';
import { D2R, R } from '../src/shared/geo.ts';
import type { Box } from '../src/shared/terrain.ts';

/** 一度纬度的米数 */ export const MY = D2R * R;
/** 经纬网格：每度 k 格，行从北到南 */
export class Grid {
  w: number; h: number; n: number; dy: number; dx: Float64Array;
  constructor(public k: number, readonly box: Box) { this.w = Math.round((box.lon1 - box.lon0) * k); this.h = Math.round((box.lat1 - box.lat0) * k); this.n = this.w * this.h; this.dy = MY / k; this.dx = new Float64Array(this.h); for (let y = 0; y < this.h; y++) this.dx[y] = this.dy * Math.cos(this.lat(y) * D2R); }
  lat(y: number) { return this.box.lat1 - (y + .5) / this.k; } lon(x: number) { return this.box.lon0 + (x + .5) / this.k; }
}
const tmpB = { a: new Float64Array(0) };
/** 两次盒式模糊，半径 r 格；边缘夹住 */
export function blur(a: Float32Array, w: number, h: number, r: number, times = 2): Float32Array {
  if (tmpB.a.length < Math.max(w, h) + 2 * r + 2) tmpB.a = new Float64Array(Math.max(w, h) + 2 * r + 2); const P = tmpB.a, o = Float32Array.from(a), k = 1 / (2 * r + 1);
  for (let t = 0; t < times; t++) {
    for (let y = 0; y < h; y++) { const b = y * w; let s = 0; for (let i = 0; i < w + 2 * r + 1; i++) { P[i] = s; s += o[b + Math.max(0, Math.min(w - 1, i - r))]; } P[w + 2 * r + 1] = s; for (let x = 0; x < w; x++) o[b + x] = (P[x + 2 * r + 1] - P[x]) * k; }
    const C = 64; const S = new Float64Array((h + 2 * r + 2) * C); for (let x0 = 0; x0 < w; x0 += C) { const c = Math.min(C, w - x0); for (let i = 0; i < h + 2 * r + 1; i++) { const b = Math.max(0, Math.min(h - 1, i - r)) * w + x0; for (let j = 0; j < c; j++) S[(i + 1) * C + j] = S[i * C + j] + o[b + j]; } for (let y = 0; y < h; y++) for (let j = 0; j < c; j++) o[y * w + x0 + j] = (S[(y + 2 * r + 1) * C + j] - S[y * C + j]) * k; }
  }
  return o;
}
export function upsample(a: Float32Array, g: Grid, G2: Grid): Float32Array { // 双三次
  const o = new Float32Array(G2.n), r = g.k / G2.k, cr = (t: number) => { const t2 = t * t, t3 = t2 * t; return [.5 * (-t3 + 2 * t2 - t), .5 * (3 * t3 - 5 * t2 + 2), .5 * (-3 * t3 + 4 * t2 + t), .5 * (t3 - t2)]; };
  const WX = Array.from({ length: G2.w }, (_, x) => { const f = (x + .5) * r - .5, i = Math.floor(f); return { i, w: cr(f - i) }; }), cx = (i: number) => Math.max(0, Math.min(g.w - 1, i));
  const row = new Map<number, Float32Array>(), get = (j: number) => { j = Math.max(0, Math.min(g.h - 1, j)); let q = row.get(j); if (!q) { q = new Float32Array(G2.w); const b = j * g.w; for (let x = 0; x < G2.w; x++) { const { i, w } = WX[x]; q[x] = a[b + cx(i - 1)] * w[0] + a[b + cx(i)] * w[1] + a[b + cx(i + 1)] * w[2] + a[b + cx(i + 2)] * w[3]; } row.set(j, q); if (row.size > 8) row.delete(row.keys().next().value!); } return q; };
  for (let y = 0; y < G2.h; y++) { const f = (y + .5) * r - .5, j = Math.floor(f), w = cr(f - j), A = get(j - 1), B = get(j), C = get(j + 1), D = get(j + 2); for (let x = 0; x < G2.w; x++) o[y * G2.w + x] = A[x] * w[0] + B[x] * w[1] + C[x] * w[2] + D[x] * w[3]; }
  return o;
}
/** 无损图，自查用。raw 每行前有一个 0 */
export function png(w: number, h: number, raw: Buffer): Buffer { const T = new Int32Array(256).map((_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xedb88320 : c >>> 1; return c; }), ch = (t: string, d: Buffer) => { const b = Buffer.concat([Buffer.from(t), d]); let c = -1; for (const x of b) c = T[(c ^ x) & 255] ^ c >>> 8; const o = Buffer.alloc(8 + b.length); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeInt32BE(~c, b.length + 4); return o; }, q = Buffer.alloc(13); q.writeUInt32BE(w, 0); q.writeUInt32BE(h, 4); q[8] = 8; q[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', q), ch('IDAT', deflateSync(raw)), ch('IEND', Buffer.alloc(0))]); }

/** 等值线：f 在格心取值，返回若干折线（格坐标，格心为整数），f 大于 level 的一侧总在同一边 */
export function contour(f: Float32Array, w: number, h: number, level: number, ok: (c: number) => boolean): [number, number][][] {
  const next = new Map<number, number>(), pt = new Map<number, [number, number]>(), H = (c: number) => { const t = (level - f[c]) / (f[c + 1] - f[c]); pt.set(c * 2, [c % w + t, c / w | 0]); return c * 2; }, V = (c: number) => { const t = (level - f[c]) / (f[c + w] - f[c]); pt.set(c * 2 + 1, [c % w, (c / w | 0) + t]); return c * 2 + 1; };
  for (let y = 0; y + 1 < h; y++) for (let x = 0; x + 1 < w; x++) { const c = y * w + x; if (!ok(c)) continue; const a = f[c] > level, b = f[c + 1] > level, d = f[c + w + 1] > level, e = f[c + w] > level, k = (a ? 1 : 0) | (b ? 2 : 0) | (d ? 4 : 0) | (e ? 8 : 0); if (!k || k === 15) continue;
    const T = () => H(c), B = () => H(c + w), L = () => V(c), Q = () => V(c + 1), add = (p: number, q: number) => next.set(p, q); switch (k) { case 1: add(T(), L()); break; case 2: add(Q(), T()); break; case 3: add(Q(), L()); break; case 4: add(B(), Q()); break; case 5: add(T(), L()); add(B(), Q()); break; case 6: add(B(), T()); break; case 7: add(B(), L()); break; case 8: add(L(), B()); break; case 9: add(T(), B()); break; case 10: add(Q(), T()); add(L(), B()); break; case 11: add(Q(), B()); break; case 12: add(L(), Q()); break; case 13: add(T(), Q()); break; case 14: add(L(), T()); break; } }
  const out: [number, number][][] = [], heads = new Set(next.keys()); for (const v of next.values()) heads.delete(v); const walk = (s: number) => { const o = [pt.get(s)!]; let c: number | undefined = s; while (c !== undefined) { const n: number | undefined = next.get(c); next.delete(c); if (n === undefined) break; o.push(pt.get(n)!); c = n; } if (o.length > 1) out.push(o); }; for (const s of heads) walk(s); while (next.size) walk(next.keys().next().value!); return out;
}
/** 折线化简：去掉离弦不到 tol 的点 */
export function simplify<T extends [number, number]>(p: T[], tol: number): T[] { const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st: [number, number][] = [[0, p.length - 1]]; while (st.length) { const [a, b] = st.pop()!; let m = tol, k = -1; const ex = p[b][0] - p[a][0], ey = p[b][1] - p[a][1], l = ex * ex + ey * ey || 1e-9; for (let i = a + 1; i < b; i++) { const t = Math.max(0, Math.min(1, ((p[i][0] - p[a][0]) * ex + (p[i][1] - p[a][1]) * ey) / l)), d = Math.hypot(p[i][0] - p[a][0] - ex * t, p[i][1] - p[a][1] - ey * t); if (d > m) { m = d; k = i; } } if (k > 0) { keep[k] = 1; st.push([a, k], [k, b]); } } return p.filter((_, i) => keep[i]); }

/** 三角网（逐点插入，翻边到满足空圆条件）。边互不相交，适合拿来当河网的底子。x、y 的单位随意，点不能重合 */
export class Mesh {
  /** 每个三角形三个顶点，逆时针 */ t: Int32Array; /** 对面的三角形：第 i 条边连 i 和 i+1，外面是 -1 */ n: Int32Array; m = 0; readonly N: number; private X: Float64Array; private Y: Float64Array; private last = 0;
  constructor(x: ArrayLike<number>, y: ArrayLike<number>) {
    const N = this.N = x.length; this.t = new Int32Array(N * 6 + 12); this.n = new Int32Array(N * 6 + 12).fill(-1); let a = 1e99, b = -1e99, c = 1e99, d = -1e99; for (let i = 0; i < N; i++) { a = Math.min(a, x[i]); b = Math.max(b, x[i]); c = Math.min(c, y[i]); d = Math.max(d, y[i]); }
    const S = Math.max(b - a, d - c, 1), X = this.X = new Float64Array(N + 3), Y = this.Y = new Float64Array(N + 3); X.set(x); Y.set(y); X[N] = (a + b) / 2 - 40 * S; Y[N] = (c + d) / 2 - 30 * S; X[N + 1] = (a + b) / 2 + 40 * S; Y[N + 1] = (c + d) / 2 - 30 * S; X[N + 2] = (a + b) / 2; Y[N + 2] = (c + d) / 2 + 45 * S; this.t.set([N, N + 1, N + 2]); this.m = 1;
    // 按之字形分块插入，走到所在三角形只要几步
    const G = Math.max(1, Math.ceil(Math.sqrt(N / 6))), key = (i: number) => { const u = Math.min(G - 1, (X[i] - a) / S * G | 0), v = Math.min(G - 1, (Y[i] - c) / S * G | 0); return v * G + (v & 1 ? G - 1 - u : u); }, K = Float64Array.from({ length: N }, (_, i) => key(i)); for (const i of Array.from({ length: N }, (_, i) => i).sort((p, q) => K[p] - K[q])) this.add(i);
  }
  private side(a: number, b: number, p: number) { const { X, Y } = this; return (X[b] - X[a]) * (Y[p] - Y[a]) - (Y[b] - Y[a]) * (X[p] - X[a]); }
  private bad(a: number, b: number, c: number, p: number) { const { X, Y } = this, ax = X[a] - X[p], ay = Y[a] - Y[p], bx = X[b] - X[p], by = Y[b] - Y[p], cx = X[c] - X[p], cy = Y[c] - Y[p], A = ax * ax + ay * ay, B = bx * bx + by * by, C = cx * cx + cy * cy; return ax * (by * C - B * cy) - ay * (bx * C - B * cx) + A * (bx * cy - by * cx) > 1e-3; }
  private link(f: number, from: number, to: number) { if (f < 0) return; const o = f * 3; for (let i = 0; i < 3; i++) if (this.n[o + i] === from) { this.n[o + i] = to; return; } }
  private add(p: number) {
    const { t, n } = this; let f = this.last; for (let k = 0; k < 1e6; k++) { const o = f * 3; let g = -1; for (let i = 0; i < 3; i++) { const j = (i + k) % 3; if (this.side(t[o + j], t[o + (j + 1) % 3], p) < 0) { g = n[o + j]; break; } } if (g < 0) break; f = g; }
    const o = f * 3, a = t[o], b = t[o + 1], c = t[o + 2], A = n[o], B = n[o + 1], C = n[o + 2], g = this.m++, h = this.m++; t.set([a, b, p], o); n.set([A, g, h], o); t.set([b, c, p], g * 3); n.set([B, h, f], g * 3); t.set([c, a, p], h * 3); n.set([C, f, g], h * 3); this.link(B, f, g); this.link(C, f, h); this.last = f;
    const st = [f, g, h]; while (st.length) { const e = st.pop()!, q = e * 3; let i = 0; while (t[q + i] !== p) i++; const j = (i + 1) % 3, k = (i + 2) % 3, u = n[q + j]; if (u < 0) continue; const v = u * 3; let w = 0; while (n[v + w] !== e) w++; const x = t[v + (w + 2) % 3], r = t[q + j], s = t[q + k]; if (!this.bad(p, r, s, x)) continue;
      const er = n[q + i], es = n[q + k], ur = n[v + (w + 1) % 3], us = n[v + (w + 2) % 3]; /* e: p r x；u: p x s */ t.set([p, r, x], q); n.set([er, ur, u], q); t.set([p, x, s], v); n.set([e, us, es], v); this.link(ur, u, e); this.link(es, e, u); st.push(e, u); }
  }
  /** 全部的边（两端都是真点），a < b */
  edges(): [number, number][] { const o: [number, number][] = []; for (let f = 0; f < this.m; f++) for (let i = 0; i < 3; i++) { const a = this.t[f * 3 + i], b = this.t[f * 3 + (i + 1) % 3]; if (a < b && b < this.N) o.push([a, b]); } return o; }
}
