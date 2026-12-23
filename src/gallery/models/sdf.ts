// 距离场内核（纯计算，在 Worker 里跑）：圆锥胶囊、椭球、链条做平滑并集，提成网格。异种和仿生人的身体用它，爪牙角用 geo.ts 的变径管。
// 单位米。每块肌肉是一个图元，k 是和已有部分融合的宽度：k 小，肌肉之间留沟；k 大，过渡平顺。
import { B, cross, curve, frame, len, mul, norm, sub, add, type V3 } from './geo.ts';
import { clamp, noise3 } from '../../shared/noise.ts';

type Fn = (x: number, y: number, z: number) => number;
interface Prim { tag: string; f: Fn; lo: V3; hi: V3; k: number; cut: boolean; col: V3; alt: number; /** 长条图元在小范围内只留有关的几段 */ pick?: (x: number, y: number, z: number, r: number) => Fn }
export interface Shape { pos: number[]; nor: number[]; col: number[]; dirt: number[]; alt: number[]; idx: number[] }
/** 表面点的信息，给上色函数用。open 为 1 表示开阔，0 表示在缝里 */
export interface Spot { p: V3; n: V3; open: number; col: V3; alt: number }

/** 先出外形时用的粗细：k 是格距放大几倍，1 为成品。粗版不做皮肉这类只在剖面里看得见的体素块 */
export const pace = { k: 1, /** 粗版从什么时候开始算的；算得越久，剩下的部分越粗，免得几个身子的模型迟迟出不来 */ t: 0 };
/** Math.hypot 慢一个数量级，热路径用这个 */
const hy = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** 圆锥胶囊：两端球半径不同，侧面相切 */
const cone = (a: V3, b: V3, r1: number, r2: number): Fn => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / (l2 || 1e-12);
  if (a2 <= 0) { const [c, r] = r1 > r2 ? [a, r1] : [b, r2]; return (x, y, z) => hy(x - c[0], y - c[1], z - c[2]) - r; }
  return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], Y = px * bx + py * by + pz * bz, Z = Y - l2, qx = px * l2 - bx * Y, qy = py * l2 - by * Y, qz = pz * l2 - bz * Y, x2 = qx * qx + qy * qy + qz * qz, y2 = Y * Y * l2, z2 = Z * Z * l2, k = Math.sign(rr) * rr * rr * x2; if (Math.sign(Z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2; if (Math.sign(Y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1; return (Math.sqrt(x2 * a2 * il2) + Y * rr) * il2 - r1; };
};

export class Field {
  p: Prim[] = []; /** 新图元的颜色（乘数）和第二色比例 */ col: V3 = [1, 1, 1]; alt = 0;
  /** 新图元属于身体哪一部分，衣物按它取舍 */ tag = '';
  /** 表面起伏，正数向外凸；amp 是最大幅度 */ skin?: Fn; amp = 0; private mir = false;
  private put(f: Fn, lo: V3, hi: V3, k: number, cut = false, pick?: Prim['pick']) { if (this.mir) { const g = f, h = pick; f = (x, y, z) => g(-x, y, z); if (h) pick = (x, y, z, r) => { const q = h(-x, y, z, r); return (a, b, c) => q(-a, b, c); }; [lo, hi] = [[-hi[0], lo[1], lo[2]], [-lo[0], hi[1], hi[2]]]; } this.p.push({ tag: this.tag, f, lo, hi, k: Math.max(k, 1e-5), cut, col: this.col, alt: this.alt, pick }); return this; }
  /** 左右对称 */
  both(fn: (s: 1 | -1) => void) { fn(1); this.mir = !this.mir; fn(-1); this.mir = !this.mir; return this; }
  /** 只镜像一侧：s 为 -1 时画在 -x */
  side(s: number, fn: () => void) { const m = this.mir; if (s < 0) this.mir = !m; fn(); this.mir = m; return this; }
  tint(c: V3 | number, alt = 0) { this.col = typeof c === 'number' ? [c, c, c] : c; this.alt = alt; return this; }
  /** 圆锥胶囊 */
  c(a: V3, b: V3, ra: number, rb = ra, k = .02, cut = false) { const R = Math.max(ra, rb); return this.put(cone(a, b, ra, rb), [0, 1, 2].map(i => Math.min(a[i], b[i]) - R) as V3, [0, 1, 2].map(i => Math.max(a[i], b[i]) + R) as V3, k, cut); }
  /** 椭球。d 是局部 z 的朝向，up 是局部 y */
  e(c: V3, r: V3 | number, k = .02, d: V3 = [0, 0, 1], up: V3 = [0, 1, 0], cut = false) {
    const q: V3 = typeof r === 'number' ? [r, r, r] : r, w = norm(d), [u, v] = frame(w, up), R = Math.max(...q), a = 1 / q[0], b = 1 / q[1], e = 1 / q[2], ext = [0, 1, 2].map(i => Math.hypot(u[i] * q[0], v[i] * q[1], w[i] * q[2]));
    return this.put(R - Math.min(...q) < 1e-6 ? (x, y, z) => hy(x - c[0], y - c[1], z - c[2]) - R : (x, y, z) => { const X = x - c[0], Y = y - c[1], Z = z - c[2], i = (X * u[0] + Y * u[1] + Z * u[2]) * a, j = (X * v[0] + Y * v[1] + Z * v[2]) * b, l = (X * w[0] + Y * w[1] + Z * w[2]) * e, k0 = Math.sqrt(i * i + j * j + l * l), k1 = hy(i * a, j * b, l * e); return k1 < 1e-9 ? -Math.min(...q) : k0 * (k0 - 1) / k1; }, c.map((v2, i) => v2 - ext[i]) as V3, c.map((v2, i) => v2 + ext[i]) as V3, k, cut);
  }
  /** 沿曲线的变径条：肌肉、尾巴、手指。r 是各控制点的半径；flat 小于 1 时沿 up 方向压扁 */
  t(pts: V3[], r: number[], k = .02, o: { n?: number; flat?: number; up?: V3; cut?: boolean } = {}) {
    const n = o.n ?? Math.max(4, (pts.length - 1) * 4), P = curve(pts, n), at = (i: number) => { const t = i / (P.length - 1) * (r.length - 1), j = Math.min(r.length - 2, Math.floor(t)), f = t - j, s = f * f * (3 - 2 * f); return r[j] + (r[j + 1] - r[j]) * s; }, R = Math.max(...r), q = o.flat ?? 1, U = norm(o.up ?? [0, 1, 0]), flat = (p: V3): V3 => q === 1 ? p : add(p, U, (p[0] * U[0] + p[1] * U[1] + p[2] * U[2]) * (1 / q - 1)), S: number[][] = [];
    for (let i = 0; i < P.length - 1; i++) { const a = flat(P[i]), c = flat(P[i + 1]), d = sub(c, a); S.push([...a, ...d, 1 / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-12), at(i), at(i + 1) - at(i)]); }
    // 各段放进一个数组，先比平方距离，绝大多数段不用开方
    const run = (T: number[][]): Fn => { const A = new Float64Array(T.flat()), m = T.length * 9, rM = Math.max(...T.map(s => Math.max(s[7], s[7] + s[8]))); return (x, y, z) => { let d = 1e6; for (let i = 0; i < m; i += 9) { const px = x - A[i], py = y - A[i + 1], pz = z - A[i + 2], bx = A[i + 3], by = A[i + 4], bz = A[i + 5]; let h = (px * bx + py * by + pz * bz) * A[i + 6]; h = h < 0 ? 0 : h > 1 ? 1 : h; const ex = px - bx * h, ey = py - by * h, ez = pz - bz * h, w = ex * ex + ey * ey + ez * ez, l = d + rM; if (l > 0 ? w >= l * l : true) continue; const v = Math.sqrt(w) - A[i + 7] - A[i + 8] * h; if (v < d) d = v; } return d; }; };
    const make = (T: number[][]): Fn => { const g = run(T); return q === 1 ? g : (x, y, z) => { const e = (x * U[0] + y * U[1] + z * U[2]) * (1 / q - 1), d = g(x + U[0] * e, y + U[1] * e, z + U[2] * e); return d * (d > 0 ? Math.min(1, q * 1.4) : q); }; }, f = make(S), one = S.map(s => run([s])), pick = (x: number, y: number, z: number, r: number) => { const e = q === 1 ? 0 : (x * U[0] + y * U[1] + z * U[2]) * (1 / q - 1), v = one.map(g => g(x + U[0] * e, y + U[1] * e, z + U[2] * e)), m = Math.min(...v) + r * 2.2 / q, T = S.filter((_, i) => v[i] <= m); return T.length === S.length ? f : make(T); };
    return this.put(f, [0, 1, 2].map(i => Math.min(...P.map(p => p[i])) - R) as V3, [0, 1, 2].map(i => Math.max(...P.map(p => p[i])) + R) as V3, k, o.cut, pick);
  }
  /** 圆角盒 */
  b(c: V3, s: V3, r: number, k = .02, d: V3 = [0, 0, 1], up: V3 = [0, 1, 0], cut = false) { const w = norm(d), [u, v] = frame(w, up), h = s.map(q => q / 2 - r), R = Math.hypot(...s) / 2; return this.put((x, y, z) => { const X = x - c[0], Y = y - c[1], Z = z - c[2], i = Math.abs(X * u[0] + Y * u[1] + Z * u[2]) - h[0], j = Math.abs(X * v[0] + Y * v[1] + Z * v[2]) - h[1], l = Math.abs(X * w[0] + Y * w[1] + Z * w[2]) - h[2]; return hy(Math.max(i, 0), Math.max(j, 0), Math.max(l, 0)) + Math.min(0, Math.max(i, j, l)) - r; }, c.map(q => q - R) as V3, c.map(q => q + R) as V3, k, cut); }
  /** 任意距离函数 */
  fn(f: Fn, lo: V3, hi: V3, k = .02, cut = false) { return this.put(f, lo, hi, k, cut); }

  /** 只含某些部位的副本 */
  only(tags: string[]) { const g = new Field(); g.p = this.p.filter(q => tags.includes(q.tag)); return g; }
  /** 把另一个距离场放进来：原点移到 at，z 轴转到 d，放大 s 倍 */
  join(g: Field, at: V3, d: V3, s = 1, up: V3 = [0, 1, 0]) { const w = norm(d), [u, v] = frame(w, up), inv = (x: number, y: number, z: number): V3 => { x = (x - at[0]) / s; y = (y - at[1]) / s; z = (z - at[2]) / s; return [x * u[0] + y * u[1] + z * u[2], x * v[0] + y * v[1] + z * v[2], x * w[0] + y * w[1] + z * w[2]]; }; for (const q of g.p) { const lo: V3 = [1e9, 1e9, 1e9], hi: V3 = [-1e9, -1e9, -1e9]; for (let i = 0; i < 8; i++) { const c = [i & 1 ? q.hi[0] : q.lo[0], i & 2 ? q.hi[1] : q.lo[1], i & 4 ? q.hi[2] : q.lo[2]]; for (let j = 0; j < 3; j++) { const e = at[j] + (u[j] * c[0] + v[j] * c[1] + w[j] * c[2]) * s; lo[j] = Math.min(lo[j], e); hi[j] = Math.max(hi[j], e); } } const wrap = (f: Fn): Fn => (x, y, z) => { const p = inv(x, y, z); return f(p[0], p[1], p[2]) * s; }; this.p.push({ ...q, tag: this.tag || q.tag, lo, hi, k: q.k * s, f: wrap(q.f), pick: q.pick && ((x, y, z, r) => wrap(q.pick!(...inv(x, y, z), r / s))) }); } return this; }
  private ev(L: Prim[], x: number, y: number, z: number) { let d = 1e3; for (let i = 0; i < L.length; i++) { const q = L[i], v = q.f(x, y, z), k = q.k; if (q.cut) { const h = .5 - .5 * (d + v) / k; if (h >= 1) d = -v; else if (h > 0) d = d + (-v - d) * h + k * h * (1 - h); } else { const h = .5 + .5 * (d - v) / k; if (h >= 1) d = v; else if (h > 0) d = d + (v - d) * h - k * h * (1 - h); } } return d; }
  /** 某点到表面的距离（不含起伏） */
  d(x: number, y: number, z: number) { return this.ev(this.p, x, y, z); }
  /** 从 o 沿 d 射向表面，返回交点和法线 */
  hit(o: V3, d: V3, max = 5): [V3, V3] { d = norm(d); let t = 0, s = Math.sign(this.d(...o)) || 1; const p = (q: number) => add(o, d, q); for (let i = 0; i < 200 && t < max; i++) { const v = this.d(...p(t)) * s; if (v < 2e-4) break; t += Math.max(v * .7, 2e-4); } const q = p(t), e = 1e-3; return [q, norm([this.d(q[0] + e, q[1], q[2]) - this.d(q[0] - e, q[1], q[2]), this.d(q[0], q[1] + e, q[2]) - this.d(q[0], q[1] - e, q[2]), this.d(q[0], q[1], q[2] + e) - this.d(q[0], q[1], q[2] - e)])]; }

  /** 提网格。h 是格距；fine 列出要加密的范围；ao 是遮蔽探测距离；paint 返回颜色乘数，也可以改 s.alt */
  mesh(h: number, o: { lo?: V3; hi?: V3; skip?: [V3, V3][]; ao?: number; paint?: (s: Spot) => V3 | void } = {}): Shape {
    const h0 = h; if (pace.k > 1) h *= pace.k * (1 + Math.min(1.2, Math.max(0, performance.now() - pace.t - 300) / 700)); if (h !== h0 && o.skip) { const w = (h - h0) * 1.2; o = { ...o, skip: o.skip.map(([a, c]) => [a.map(v => v + w) as V3, c.map(v => v - w) as V3]) }; }
    const pad = this.amp + h * 2, lo = o.lo ? [...o.lo] : [1e9, 1e9, 1e9], hi = o.hi ? [...o.hi] : [-1e9, -1e9, -1e9]; if (!o.lo) for (const q of this.p) if (!q.cut) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q.lo[i] - pad); hi[i] = Math.max(hi[i], q.hi[i] + pad); }
    const S = pace.k > 1 ? 4 : 8, n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h / S) * S + 1), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz).fill(1), at = (i: number, j: number, k: number) => i + nx * (j + ny * k), bx = (nx - 1) / S, by = (ny - 1) / S, bz = (nz - 1) / S, Ls: (Prim[] | undefined)[] = new Array(bx * by * bz), R = h * S * .8661, big = 4, wide: Prim[][] = [];
    // 先用包围盒排掉离得远的图元，再算距离；留下的才可能影响这一块
    const near = (L: Prim[], x: number, y: number, z: number, r: number) => { const G = L.map(q => Math.max(q.lo[0] - x, x - q.hi[0], q.lo[1] - y, y - q.hi[1], q.lo[2] - z, z - q.hi[2])), U: Prim[] = [], W: number[] = []; let d = 1e3; L.forEach((q, i) => { if (q.cut) return; if (G[i] > d + r * 2.6 + q.k) { W.push(1e9); return; } const v = q.f(x, y, z); W.push(v); d = Math.min(d, v - q.k * .25); }); let j = 0; L.forEach((q, i) => { if (q.cut) { if (G[i] < r + q.k) U.push(q); return; } if (W[j++] < d + r * 2.6 + q.k) U.push(q.pick ? { ...q, f: q.pick(x, y, z, r) } : q); }); return [this.ev(U, x, y, z), U] as const; };
    for (let K = 0; K < bz; K += big) for (let J = 0; J < by; J += big) for (let I = 0; I < bx; I += big) {
      const [D, L] = near(this.p, lo[0] + (I + big / 2) * S * h, lo[1] + (J + big / 2) * S * h, lo[2] + (K + big / 2) * S * h, R * big + (o.ao ?? 0)); if (D > R * big * 1.3 + this.amp) continue; const w = wide.push(L) - 1; void w;
      for (let k = K; k < Math.min(bz, K + big); k++) for (let j = J; j < Math.min(by, J + big); j++) for (let i = I; i < Math.min(bx, I + big); i++) {
        const [d, M] = near(L, lo[0] + (i + .5) * S * h, lo[1] + (j + .5) * S * h, lo[2] + (k + .5) * S * h, R), far = Math.abs(d) > R * 1.35 + this.amp + h; if (!far) Ls[i + bx * (j + by * k)] = M;
        // 再分成 4 格的小块，离表面远的只记符号；相邻块共用的点只算一次
        for (let c0 = 0; c0 < S; c0 += 4) for (let b0 = 0; b0 < S; b0 += 4) for (let a0 = 0; a0 < S; a0 += 4) { const A0 = i * S + a0, B0 = j * S + b0, C0 = k * S + c0, D0 = far ? d : this.ev(M, lo[0] + (A0 + 2) * h, lo[1] + (B0 + 2) * h, lo[2] + (C0 + 2) * h), out = far || Math.abs(D0) > h * 4.6 + this.amp; for (let c = C0; c <= C0 + 4; c++) for (let b2 = B0; b2 <= B0 + 4; b2++) for (let a = A0; a <= A0 + 4; a++) { const q = at(a, b2, c), old = V[q]; if (out) { if (D0 < 0 && old === 1) V[q] = -1; continue; } if (old !== 1 && old !== -1) continue; const x = lo[0] + a * h, y = lo[1] + b2 * h, z = lo[2] + c * h; let v = this.ev(M, x, y, z); if (this.skin && Math.abs(v) < this.amp + h * 2) v -= this.skin(x, y, z); V[q] = v; } }
      }
    }
    // 每个跨面的格子放一个点，再沿梯度投到表面上
    const id = new Int32Array(nx * ny * nz).fill(-1), g: Shape = { pos: [], nor: [], col: [], dirt: [], alt: [], idx: [] }, A = o.ao ?? h * 6; let nv = 0;
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], off = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1], v8 = new Float64Array(8);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const q = at(i, j, k); let m = 0; for (let c = 0; c < 8; c++) { v8[c] = V[q + off[c]]; if (v8[c] < 0) m++; } if (m === 0 || m === 8) continue; const L = Ls[(i / S | 0) + bx * ((j / S | 0) + by * (k / S | 0))]; if (!L) continue;
      let x = 0, y = 0, z = 0, c = 0; for (const [a, b2] of E) { const p = v8[a], r = v8[b2]; if ((p < 0) === (r < 0)) continue; const t = p / (p - r); x += mix(a & 1, b2 & 1, t); y += mix(a >> 1 & 1, b2 >> 1 & 1, t); z += mix(a >> 2, b2 >> 2, t); c++; } x = lo[0] + (i + x / c) * h; y = lo[1] + (j + y / c) * h; z = lo[2] + (k + z / c) * h;
      if (o.skip?.some(([a, b2]) => x > a[0] && x < b2[0] && y > a[1] && y < b2[1] && z > a[2] && z < b2[2])) { id[q] = -2; continue; }
      const F = (X: number, Y: number, Z: number) => { const v = this.ev(L, X, Y, Z); return this.skin ? v - this.skin(X, Y, Z) : v; }, e = h * .4; let gx = v8[1] + v8[3] + v8[5] + v8[7] - v8[0] - v8[2] - v8[4] - v8[6], gy = v8[2] + v8[3] + v8[6] + v8[7] - v8[0] - v8[1] - v8[4] - v8[5], gz = v8[4] + v8[5] + v8[6] + v8[7] - v8[0] - v8[1] - v8[2] - v8[3], l = hy(gx, gy, gz) || 1; { const d = clamp(F(x, y, z), -h, h) * .9 * Math.min(1, 4 * h / l) / l; x -= gx * d; y -= gy * d; z -= gz * d; } gx = F(x + e, y, z) - F(x - e, y, z); gy = F(x, y + e, z) - F(x, y - e, z); gz = F(x, y, z + e) - F(x, y, z - e); l = hy(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      const W = L, o1 = clamp(this.ev(W, x + gx * A * .3, y + gy * A * .3, z + gz * A * .3) / (A * .3)), o2 = clamp(this.ev(W, x + gx * A, y + gy * A, z + gz * A) / A), open = o1 * .5 + o2 * .5;
      let C: V3 = [1, 1, 1], al = 0, d = 1e3; for (const r of L) { if (r.cut) { const v = -r.f(x, y, z), t = clamp(.5 + .5 * (v - d) / r.k); d = Math.max(d, v); C = [mix(C[0], r.col[0], t), mix(C[1], r.col[1], t), mix(C[2], r.col[2], t)]; al = mix(al, r.alt, t); continue; } const v = r.f(x, y, z), t = clamp(.5 + .5 * (d - v) / r.k); d = mix(d, v, t) - r.k * t * (1 - t); C = [mix(C[0], r.col[0], t), mix(C[1], r.col[1], t), mix(C[2], r.col[2], t)]; al = mix(al, r.alt, t); }
      const s: Spot = { p: [x, y, z], n: [gx, gy, gz], open, col: C, alt: al }, P = o.paint?.(s) ?? [1, 1, 1]; id[q] = nv++; g.pos.push(x, y, z); g.nor.push(gx, gy, gz); g.col.push(s.col[0] * P[0], s.col[1] * P[1], s.col[2] * P[2]); g.dirt.push(clamp(1 - open) * .9); g.alt.push(clamp(s.alt));
    }
    const quad = (a: number, b2: number, c: number, d: number, f: boolean) => { if (a < 0 || b2 < 0 || c < 0 || d < 0) return; if (f) g.idx.push(a, b2, c, a, c, d); else g.idx.push(a, c, b2, a, d, c); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = at(i, j, k), v = V[q] < 0; if (v !== V[q + 1] < 0) quad(id[q - nx - nx * ny], id[q - nx * ny], id[q], id[q - nx], v); if (v !== V[q + nx] < 0) quad(id[q - 1 - nx * ny], id[q - 1], id[q], id[q - nx * ny], v); if (v !== V[q + nx * ny] < 0) quad(id[q - 1 - nx], id[q - nx], id[q], id[q - 1], v); }
    return g;
  }
  /** 分辨率不同的几块一起提：fine 里每项是 [下角, 上角, 格距]，其余部分用 h */
  parts(b: B, h: number, fine: [V3, V3, number][], o: { ao?: number; paint?: (s: Spot) => V3 | void; /** 粗细两块重叠几格 */ over?: number } = {}) { const w = h * (o.over ?? .8); b.raw(this.mesh(h, { ...o, ao: o.ao ?? h * 6, skip: fine.map(([a, c]) => [a.map(v => v + w) as V3, c.map(v => v - w) as V3]) })); for (const [a, c, k] of fine) b.raw(this.mesh(k, { ...o, ao: o.ao ?? h * 6, lo: a, hi: c })); }
}

/** 细胞噪声：返回 [最近距离, 次近减最近]，鳞片用 */
export const cell = (x: number, y: number, z: number): [number, number] => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), fx = x - i, fy = y - j, fz = z - k; let a = 99, b = 99; for (let c = -1; c < 2; c++) for (let d = -1; d < 2; d++) for (let e = -1; e < 2; e++) { const h = Math.imul(i + c, 374761393) ^ Math.imul(j + d, 668265263) ^ Math.imul(k + e, 1274126177), u = Math.imul(h ^ h >>> 13, 1274126177), v = Math.imul(u ^ u >>> 16, 0x85ebca77 | 0), w = Math.imul(v ^ v >>> 13, 0xc2b2ae3d | 0), X = c + (u >>> 8 & 1023) / 1023 - fx, Y = d + (v >>> 8 & 1023) / 1023 - fy, Z = e + (w >>> 8 & 1023) / 1023 - fz, q = X * X + Y * Y + Z * Z; if (q < a) { b = a; a = q; } else if (q < b) b = q; } a = Math.sqrt(a); return [a, Math.sqrt(b) - a]; };
export const fbm = (x: number, y: number, z: number, n = 3) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += noise3(x, y, z) * a; x *= 2.03; y *= 2.03; z *= 2.03; a *= .5; } return s; };

/** 爪、牙、角：根部粗、尖端细的弯曲锥体。c 是根部到尖端的控制点 */
export const spike = (b: B, c: V3[], r: number, o: { seg?: number; n?: number; pow?: number; flat?: number; up?: V3; root?: number } = {}) => { const g = b.col, n = o.n ?? 14, S = o.seg ?? 12, P = curve(c, n), up = o.up ?? [0, 1, 0], rows: V3[][] = P.map((p, i) => { const d = norm(sub(P[Math.min(n, i + 1)] ?? p, P[Math.max(0, i - 1)])), [u, v] = frame(d, up), t = i / (P.length - 1), k = Math.max(r * (1 - t) ** (o.pow ?? .75), r * .02); return Array.from({ length: S }, (_, j) => { const a = j / S * Math.PI * 2; return add(add(p, u, Math.cos(a) * k * (o.flat ?? 1)), v, Math.sin(a) * k); }); }); const m = P[0], q = P[P.length - 1], L = len(sub(q, m)); b.grid(rows, { closed: true, crease: 60, c: p => { const t = clamp(len(sub(p, m)) / L), k = mix(o.root ?? .62, 1.12, t); return mul(g, k); } }); };
/** 眼球：带虹膜和瞳孔。slit 为真时瞳孔是竖缝。white 是眼白，iris 是虹膜颜色（乘在白色材质上） */
export const eye = (b: B, c: V3, d: V3, r: number, o: { white?: V3; iris: V3; slit?: boolean; size?: number }) => b.aim(c, d, () => { const n = 18, P: V3[][] = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * .62; P.push(Array.from({ length: 30 }, (_, j) => { const q = j / 30 * Math.PI * 2; return [Math.cos(q) * Math.sin(a) * r, Math.sin(q) * Math.sin(a) * r, Math.cos(a) * r]; })); } const R = r * (o.size ?? .62), w = o.white ?? [.5, .46, .38]; b.grid(P, { closed: true, flip: true, c: p => { const q = Math.hypot(p[0], p[1]) / R, t = o.slit ? Math.hypot(p[0] / .16, p[1] / .86) / R : q / .42; if (t < 1) return [.004, .004, .004]; if (q > 1) return mul(w, q < 1.12 ? .3 : 1); const s = .55 + .5 * noise3(Math.atan2(p[1], p[0]) * 9, q * 3, 1) + .5 * (1 - q); return mul(o.iris, q > .88 ? .3 : s); } }); });
/** 在网格表面撒短毛。dir 返回毛的倒伏方向；len 返回长度（0 不长毛）；每根是一片尖头三角带 */
export const fur = (b: B, g: Shape, count: number, o: { dir: (p: V3, n: V3) => V3; len: (p: V3, n: V3) => number; w: number; lift?: number; col?: (p: V3) => V3 | number; curl?: number }) => {
  const A: number[] = []; let s = 0; const at = (a: Float64Array | number[], i: number): V3 => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]; for (let i = 0; i < g.idx.length; i += 3) { const p = at(g.pos, g.idx[i]); s += len(cross(sub(at(g.pos, g.idx[i + 1]), p), sub(at(g.pos, g.idx[i + 2]), p))); A.push(s); }
  const out: Shape = { pos: [], nor: [], col: [], dirt: [], alt: [], idx: [] }; const lean = b.fuzz < 1, thick = lean ? 1.12 * b.fuzz ** -.4 : 1; if (pace.k > 1) count *= .4; for (let q = 0; q < count * b.fuzz; q++) { const r = b.rnd() * s; let l = 0, h = A.length - 1; while (l < h) { const m = l + h >> 1; if (A[m] < r) l = m + 1; else h = m; } let u = b.rnd(), v = b.rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const I = [g.idx[l * 3], g.idx[l * 3 + 1], g.idx[l * 3 + 2]], W = [1 - u - v, u, v], bl = (a: number[]): V3 => [0, 1, 2].map(k => W[0] * a[I[0] * 3 + k] + W[1] * a[I[1] * 3 + k] + W[2] * a[I[2] * 3 + k]) as V3, p = bl(g.pos), n = norm(bl(g.nor)), L = o.len(p, n) * (.65 + b.rnd() * .7); if (L <= 0) continue;
    let d = o.dir(p, n); d = norm(add(d, [b.rnd() - .5, b.rnd() - .5, b.rnd() - .5], .5)); d = norm(sub(d, mul(n, d[0] * n[0] + d[1] * n[1] + d[2] * n[2]))); const up = o.lift ?? .45, sd = norm(cross(n, d)), c = o.col?.(p) ?? 1, tone = (.72 + b.rnd() * .5), C = mul(typeof c === 'number' ? [c, c, c] : c, tone), base = bl(g.col), w = o.w * thick * (.7 + b.rnd() * .6), i0 = out.pos.length / 3; (lean ? [[0, 1, .52], [1, 0, 1.25]] : [[0, 1, .42], [.5, .8, .85], [1, 0, 1.25]]).forEach(([t, k, m]) => { const e = add(add(p, d, L * t), n, L * up * (t - t * t * .45) - .001), N = norm(add(n, d, .35)); for (const f of k ? [-1, 1] : [0]) { out.pos.push(...add(e, sd, f * w * k)); out.nor.push(...norm(add(N, sd, f * .35))); out.col.push(C[0] * m * base[0], C[1] * m * base[1], C[2] * m * base[2]); out.dirt.push(0); out.alt.push(0); } }); if (lean) out.idx.push(i0, i0 + 2, i0 + 1); else out.idx.push(i0, i0 + 3, i0 + 1, i0, i0 + 2, i0 + 3, i0 + 2, i0 + 4, i0 + 3); }
  b.raw(out, true);
};
