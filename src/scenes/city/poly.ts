// 平面几何：多边形切分、内缩、最小外接矩形、折线工具。单位米，(x, z)，x 向东、z 向南。纯函数，主线程和 Worker 共用。
export type P = [number, number];
/** 多边形。e[i] 是第 i 条边（p[i] → p[i+1]）外侧道路的半宽，内缩时按边分别退让。 */
export interface Poly { p: P[]; e: number[] }
export interface Box { x0: number; z0: number; x1: number; z1: number }

// 切地块每秒新建几十万个点和小多边形，用完就丢。V8 按“写字面量的位置”统计存活率：建城时同一处的数据活得久，之后这里写的 [x, z]、{ p, e } 就全部直接放进老年代，
// 一个视角攒出一百多兆垃圾，要等完整回收才归还（关掉 --allocation-site-pretenuring 就没有）。下面三个写法不带这种统计，切分和内缩里新建东西都用它们。
const P2 = [.5, .5], NIL: unknown[] = [{}]; NIL.length = 0;
const pt = (x: number, z: number): P => { P2[0] = x; P2[1] = z; return P2.slice() as P; }, list = <T>(): T[] => NIL.slice() as T[], only = <T>(q: T): T[] => { const l = list<T>(); l.push(q); return l; };
class Shape implements Poly { constructor(public p: P[], public e: number[]) {} }
class Chord implements Cut { constructor(public p: P[], public hw: number, public h0: number, public h1: number) {} }

export const area2 = (p: P[]) => { let s = 0; for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
export const areaOf = (p: P[]) => Math.abs(area2(p));
export function centroid(p: P[]): P {
  let s = 0, x = 0, z = 0; const [ox, oz] = p[0];
  for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n], c = (a[0] - ox) * (b[1] - oz) - (b[0] - ox) * (a[1] - oz); s += c; x += (a[0] + b[0] - 2 * ox) * c; z += (a[1] + b[1] - 2 * oz) * c; }
  return Math.abs(s) < 1e-6 ? [ox, oz] : [ox + x / (3 * s), oz + z / (3 * s)];
}
export function bbox(p: P[]): Box { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } return { x0, z0, x1, z1 }; }
export const hitBox = (a: Box, b: Box, m = 0) => a.x0 - m < b.x1 && a.x1 + m > b.x0 && a.z0 - m < b.z1 && a.z1 + m > b.z0;
export function inside(p: P[], x: number, z: number): boolean {
  let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r;
}
const seg2 = (x: number, z: number, a: P, b: P): number => { const dx = b[0] - a[0], dz = b[1] - a[1], px = x - a[0], pz = z - a[1], l = dx * dx + dz * dz; let t = l ? (px * dx + pz * dz) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - dx * t, ez = pz - dz * t; return ex * ex + ez * ez; };
export const distSeg = (x: number, z: number, a: P, b: P) => Math.sqrt(seg2(x, z, a, b));
export function distLine(p: P[], x: number, z: number, closed = false): number { let d = 1e18; const m = p.length, n = m - (closed ? 0 : 1); for (let i = 0; i < n; i++) { const q = seg2(x, z, p[i], p[i + 1 < m ? i + 1 : 0]); if (q < d) d = q; } return Math.sqrt(d); }
/** 有符号距离：内部为负 */
export const sdPoly = (p: P[], x: number, z: number) => { const d = distLine(p, x, z, true); return inside(p, x, z) ? -d : d; };

/** 过控制点的 Catmull-Rom 曲线，按 step 米重新取点 */
export function curve(c: P[], step: number, closed = false): P[] {
  const n = c.length, out: P[] = [], at = (i: number): P => closed ? c[(i % n + n) % n] : c[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), d = at(i + 1), e = at(i + 2), L = Math.hypot(d[0] - b[0], d[1] - b[1]), k = Math.max(1, Math.round(L / step));
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t, f = (m: 0 | 1) => .5 * (2 * b[m] + (d[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * d[m] - e[m]) * t2 + (3 * b[m] - a[m] - 3 * d[m] + e[m]) * t3); out.push([f(0), f(1)]); }
  }
  if (!closed) out.push([...c[n - 1]]); return out;
}
export function offsetLine(p: P[], d: number, closed = false): P[] {
  const n = p.length, o = list<P>(); for (let i = 0; i < n; i++) { const q = p[i], a = p[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = p[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; o.push(pt(q[0] - z / l * d, q[1] + x / l * d)); } return o;
}
export const lengthOf = (p: P[]) => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };

/** 最小面积外接矩形：中心、长轴方向 (ux, uz)、长短半边 */
export function obb(p: P[]): { cx: number; cz: number; ux: number; uz: number; a: number; b: number } {
  let best = 1e30, r = { cx: 0, cz: 0, ux: 1, uz: 0, a: 1, b: 1 }; const n = p.length;
  for (let i = 0; i < n; i++) {
    const q = p[i], w = p[(i + 1) % n]; let ux = w[0] - q[0], uz = w[1] - q[1]; const l = Math.hypot(ux, uz); if (l < .5) continue; ux /= l; uz /= l;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, z] of p) { const s = x * ux + z * uz, t = -x * uz + z * ux; if (s < a0) a0 = s; if (s > a1) a1 = s; if (t < b0) b0 = t; if (t > b1) b1 = t; }
    const A = (a1 - a0) * (b1 - b0) * (1 - Math.min(.12, l / (a1 - a0 + b1 - b0) * .12)); // 面积接近时优先贴着长边
    if (A < best) { best = A; const s = (a0 + a1) / 2, t = (b0 + b1) / 2, cx = s * ux - t * uz, cz = s * uz + t * ux; r = a1 - a0 >= b1 - b0 ? { cx, cz, ux, uz, a: (a1 - a0) / 2, b: (b1 - b0) / 2 } : { cx, cz, ux: -uz, uz: ux, a: (b1 - b0) / 2, b: (a1 - a0) / 2 }; }
  }
  return r;
}

/** 用折线切多边形。只有完整穿过的弦才起作用，断头路不影响街区。新边的退让半宽为 hw，cuts 收集切出来的路段。 */
/** 切出来的路段；h0/h1 为两端所接道路的半宽 */
export interface Cut { p: P[]; hw: number; h0: number; h1: number }
export function split(poly: Poly, line: P[], hw: number, cuts?: Cut[]): Poly[] {
  span(poly.p); const x0 = BB[0], z0 = BB[1], x1 = BB[2], z1 = BB[3]; span(line); if (!(x0 < BB[2] && x1 > BB[0] && z0 < BB[3] && z1 > BB[1])) return only(poly);
  const out = list<Poly>(); splitFrom(poly, line, hw, 0, cuts, 0, out); return out;
}
/** splitFrom 的交点缓冲：沿线位置、所在边、坐标 */
let HS = new Float64Array(64), HI = new Int32Array(64), HX = new Float64Array(64), HZ = new Float64Array(64);
/** 包围盒写进 BB，不产生对象 */
const BB = new Float64Array(4), span = (p: P[]) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < p.length; i++) { const x = p[i][0], z = p[i][1]; if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z; } BB[0] = a; BB[1] = b; BB[2] = c; BB[3] = d; };
const wider = () => { const n = HS.length * 2, s = new Float64Array(n), i = new Int32Array(n), x = new Float64Array(n), z = new Float64Array(n); s.set(HS); i.set(HI); x.set(HX); z.set(HZ); HS = s; HI = i; HX = x; HZ = z; };
function splitFrom(poly: Poly, L: P[], hw: number, from: number, cuts: Cut[] | undefined, depth: number, out: Poly[]): void {
  if (depth > 60) { out.push(poly); return; }
  const { p, e } = poly, n = p.length, n1 = n - 1; span(p); const x0 = BB[0], z0 = BB[1], x1 = BB[2], z1 = BB[3]; let m = 0;
  for (let k = Math.floor(from); k < L.length - 1; k++) {
    const a = L[k], b = L[k + 1]; if (Math.max(a[0], b[0]) < x0 || Math.min(a[0], b[0]) > x1 || Math.max(a[1], b[1]) < z0 || Math.min(a[1], b[1]) > z1) continue;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    for (let i = 0; i < n; i++) {
      const c = p[i], d = p[i === n1 ? 0 : i + 1], ex = d[0] - c[0], ez = d[1] - c[1], det = dx * ez - dz * ex; if (Math.abs(det) < 1e-9) continue;
      const t = ((c[0] - a[0]) * ez - (c[1] - a[1]) * ex) / det, u = ((c[0] - a[0]) * dz - (c[1] - a[1]) * dx) / det;
      if (!(t >= 0 && t < 1 && u >= 0 && u < 1 && k + t > from + 1e-6)) continue; if (m === HS.length) wider();
      const v = k + t; let j = m++; while (j > 0 && HS[j - 1] > v) { HS[j] = HS[j - 1]; HI[j] = HI[j - 1]; HX[j] = HX[j - 1]; HZ[j] = HZ[j - 1]; j--; } HS[j] = v; HI[j] = i; HX[j] = a[0] + dx * t; HZ[j] = a[1] + dz * t; // 边插边排，位置相同的保持先后
    }
  }
  for (let h = 0; h + 1 < m; h++) {
    const sa = HS[h], sb = HS[h + 1]; if (sb - sa < 1e-6) continue; const mid = (sa + sb) / 2, km = Math.min(L.length - 2, Math.floor(mid)), t = mid - km;
    if (!inside(p, L[km][0] + (L[km + 1][0] - L[km][0]) * t, L[km][1] + (L[km + 1][1] - L[km][1]) * t)) continue;
    const ia = HI[h], ib = HI[h + 1]; let k0 = Math.floor(sa) + 1, k1 = Math.floor(sb); while (k0 <= k1 && !(k0 > sa + 1e-6 && k0 < sb - 1e-6)) k0++; while (k1 >= k0 && !(k1 > sa + 1e-6 && k1 < sb - 1e-6)) k1--; // 弦中间经过 L 的第 k0–k1 个点
    if (ia === ib && k1 < k0) continue; const qa = pt(HX[h], HZ[h]), qb = pt(HX[h + 1], HZ[h + 1]);
    const X = walk(poly, ia, qa, ib, qb, L, k1, -1, k1 - k0 + 1, hw), Y = walk(poly, ib, qb, ia, qa, L, k0, 1, k1 - k0 + 1, hw);
    if (X.p.length < 3 || Y.p.length < 3 || areaOf(X.p) < 1 || areaOf(Y.p) < 1) continue;
    if (cuts) { const c = only(qa); for (let k = k0; k <= k1; k++) c.push(L[k]); c.push(qb); cuts.push(new Chord(c, hw, e[ia], e[ib])); } splitFrom(X, L, hw, sb, cuts, depth + 1, out); splitFrom(Y, L, hw, sb, cuts, depth + 1, out); return;
  }
  out.push(poly);
}
const SP: P[] = [], SE: number[] = [];
/** 从第 i 条边上的 a 沿多边形走到第 to 条边上的 b，再沿弦返回：弦中间经过 L 的 count 个点，从第 k 个起，每次走 step。先在 SP、SE 里拼好，并掉挨得太近的点，再按准确长度截出来 */
function walk(poly: Poly, i: number, a: P, to: number, b: P, L: P[], k: number, step: number, count: number, hw: number): Poly {
  const { p, e } = poly, n = p.length, c = p[i]; let m = 1; SP[0] = a; SE[0] = e[i];
  const same = i === to && Math.hypot(b[0] - c[0], b[1] - c[1]) > Math.hypot(a[0] - c[0], a[1] - c[1]);
  if (!same) { let g = 0; i = (i + 1) % n; while (g++ <= n) { SP[m] = p[i]; SE[m++] = e[i]; if (i === to) break; i = (i + 1) % n; } }
  SP[m] = b; SE[m++] = hw; for (; count > 0; count--, k += step) { SP[m] = L[k]; SE[m++] = hw; }
  const first = SP[0]; let w = 0; for (let q = 0; q < m; q++) { const s = SP[q], t = q + 1 < m ? SP[q + 1] : first; if (Math.hypot(s[0] - t[0], s[1] - t[1]) < .05) continue; SP[w] = s; SE[w++] = SE[q]; }
  return new Shape(SP.slice(0, w), SE.slice(0, w));
}
/** 用闭合曲线切：从与多边形的交点处断开，再当作开口折线处理 */
export function splitLoop(poly: Poly, loop: P[], hw: number, cuts?: Cut[]): Poly[] {
  const { p } = poly, n = p.length, m = loop.length; if (!hitBox(bbox(p), bbox(loop))) return [poly];
  for (let k = 0; k < m; k++) {
    const a = loop[k], b = loop[(k + 1) % m]; for (let i = 0; i < n; i++) {
      const c = p[i], d = p[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], ex = d[0] - c[0], ez = d[1] - c[1], det = dx * ez - dz * ex; if (Math.abs(det) < 1e-9) continue;
      const t = ((c[0] - a[0]) * ez - (c[1] - a[1]) * ex) / det, u = ((c[0] - a[0]) * dz - (c[1] - a[1]) * dx) / det; if (t < 0 || t >= 1 || u < 0 || u >= 1) continue;
      const mid: P = [a[0] + dx * Math.max(0, t - .02), a[1] + dz * Math.max(0, t - .02)], L: P[] = [mid]; for (let j = 1; j <= m; j++) L.push(loop[(k + j) % m]); L.push([a[0] + dx * Math.min(1, t + .0), a[1] + dz * Math.min(1, t + .0)]);
      if (inside(p, mid[0], mid[1])) { L.push([a[0] + dx * Math.min(1, t + .02), a[1] + dz * Math.min(1, t + .02)]); } return split(poly, L, hw, cuts);
    }
  }
  return [poly];
}

/** 沿最长方向递归切分，直到面积小于 target(中心点)。相邻街坊自然大小不一、方向随边界走。 */
export function subdivide(poly: Poly, target: (c: P, poly: P[]) => number, hw: (area: number, c: P) => number, rnd: () => number, cuts: Cut[], depth = 0, wry = 1): Poly[] {
  const A = areaOf(poly.p), c = centroid(poly.p), T = target(c, poly.p); if (A < T * (.75 + rnd() * .55) || depth > 12) return only(poly);
  const o = obb(poly.p); if (o.b < 9) return only(poly);
  const t = (rnd() - .5) * .34 * o.a, skew = o.a > o.b * 1.25 ? (rnd() - .5) * .05 * wry : (rnd() - .5) * .02 * wry, vx = -o.uz + o.ux * skew, vz = o.ux + o.uz * skew, r = o.b * 2.2, q: P = [o.cx + o.ux * t, o.cz + o.uz * t], w = hw(A, c);
  const line = only(pt(q[0] - vx * r, q[1] - vz * r)); line.push(pt(q[0] + vx * r, q[1] + vz * r)); const parts = split(poly, line, w, cuts); if (parts.length < 2) return only(poly);
  return parts.flatMap(k => subdivide(k, target, hw, rnd, cuts, depth + 1, wry));
}

/** 按边内缩。缩没了返回 undefined。 */
export function inset(poly: Poly, extra = 0, scale = 1): Poly | undefined {
  let { p, e } = poly; const sgn = Math.sign(area2(p)) || 1; const A0 = areaOf(p);
  for (let pass = 0; pass < 4; pass++) {
    const n = p.length; if (n < 3) return undefined;
    const dir = p.map((a, i) => { const b = p[(i + 1) % n], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return pt(x / l, z / l); });
    const q: P[] = p.map((v, i) => {
      const j = (i + n - 1) % n, a = dir[j], b = dir[i], da = e[j] * scale + extra, db = e[i] * scale + extra, na: P = [-a[1] * sgn, a[0] * sgn], nb: P = [-b[1] * sgn, b[0] * sgn], det = a[0] * b[1] - a[1] * b[0];
      if (Math.abs(det) < .12) { const d = Math.max(da, db), x = na[0] + nb[0], z = na[1] + nb[1], l = Math.hypot(x, z) || 1; return pt(v[0] + x / l * d, v[1] + z / l * d); }
      const ax = v[0] + na[0] * da, az = v[1] + na[1] * da, bx = v[0] + nb[0] * db, bz = v[1] + nb[1] * db, t = ((bx - ax) * b[1] - (bz - az) * b[0]) / det; return pt(ax + a[0] * t, az + a[1] * t);
    });
    const keep = list<number>(); for (let i = 0; i < n; i++) { const b = q[(i + 1) % n]; if ((b[0] - q[i][0]) * dir[i][0] + (b[1] - q[i][1]) * dir[i][1] > .3) keep.push(i); }
    if (keep.length === n) { const A = area2(q) * sgn; return A > 4 && A < A0 ? new Shape(q, e.map(() => 0)) : undefined; }
    if (keep.length < 3) return undefined;
    // 去掉缩反了的边，让相邻两边直接相交
    const np = list<P>(), ne = list<number>(); for (let k = 0; k < keep.length; k++) { const i = keep[(k + keep.length - 1) % keep.length], j = keep[k]; if ((i + 1) % n === j) np.push(p[j]); else { const a = p[i], b = p[j], da = dir[i], db = dir[j], det = da[0] * db[1] - da[1] * db[0]; if (Math.abs(det) < .05) np.push(p[j]); else { const t = ((b[0] - a[0]) * db[1] - (b[1] - a[1]) * db[0]) / det; np.push(pt(a[0] + da[0] * t, a[1] + da[1] * t)); } } ne.push(e[j]); }
    p = np; e = ne;
  }
  return undefined;
}
/** 从点沿方向射到多边形边界的距离 */
export function rayTo(p: P[], x: number, z: number, dx: number, dz: number): number {
  let r = 1e9; for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n], ex = b[0] - a[0], ez = b[1] - a[1], det = dx * ez - dz * ex; if (Math.abs(det) < 1e-9) continue; const t = ((a[0] - x) * ez - (a[1] - z) * ex) / det, u = ((a[0] - x) * dz - (a[1] - z) * dx) / det; if (t > 0 && u >= 0 && u <= 1 && t < r) r = t; } return r;
}
/** 矩形（中心、朝向、半边长）是否完全在多边形内 */
export function rectIn(p: P[], cx: number, cz: number, ux: number, uz: number, a: number, b: number): boolean { for (const [s, t] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (!inside(p, cx + ux * a * s - uz * b * t, cz + uz * a * s + ux * b * t)) return false; return true; }
/** 耳切三角化，返回索引 */
export function earcut(p: P[]): number[] {
  const n = p.length, V = Array.from({ length: n }, (_, i) => i), out: number[] = []; if (area2(p) < 0) V.reverse(); let g = 0;
  while (V.length > 3 && g++ < 2000) { let cut = false; for (let i = 0; i < V.length; i++) {
    const a = p[V[(i + V.length - 1) % V.length]], b = p[V[i]], c = p[V[(i + 1) % V.length]], cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (cr <= 1e-9) continue; let ok = true;
    for (const k of V) { const q = p[k]; if (q === a || q === b || q === c) continue; const s = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]), t = (c[0] - b[0]) * (q[1] - b[1]) - (c[1] - b[1]) * (q[0] - b[0]), u = (a[0] - c[0]) * (q[1] - c[1]) - (a[1] - c[1]) * (q[0] - c[0]); if (s >= 0 && t >= 0 && u >= 0) { ok = false; break; } }
    if (ok) { out.push(V[(i + V.length - 1) % V.length], V[i], V[(i + 1) % V.length]); V.splice(i, 1); cut = true; break; } }
    if (!cut) break; }
  if (V.length === 3) out.push(V[0], V[1], V[2]); return out;
}

/** 多边形里挖一个洞：用一条来回的缝把洞并进外圈，结果还能交给 earcut。洞不在里面就原样返回 */
export function punch(p: P[], hole: P[]): P[] {
  if (!hole.every(q => inside(p, q[0], q[1]))) return p; const h = area2(p) * area2(hole) > 0 ? [...hole].reverse() : hole, n = p.length, m = h.length, side = (a: P, b: P, c: P) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const free = (a: P, b: P) => [p, h].every(r => r.every((c, i) => { const d = r[(i + 1) % r.length]; return c === a || c === b || d === a || d === b || side(a, b, c) * side(a, b, d) >= 0 || side(c, d, a) * side(c, d, b) >= 0; }));
  let bi = -1, bj = 0, bd = 1e18; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const d = (p[i][0] - h[j][0]) ** 2 + (p[i][1] - h[j][1]) ** 2; if (d < bd && free(p[i], h[j])) { bd = d; bi = i; bj = j; } }
  return bi < 0 ? p : [...p.slice(0, bi + 1), ...h.slice(bj), ...h.slice(0, bj + 1), ...p.slice(bi)];
}

/** 懒计算的标量场，双线性插值：把昂贵的距离函数降成查表 */
export class Field {
  private d: Float32Array; private w: number; private h: number;
  constructor(private x0: number, private z0: number, x1: number, z1: number, private s: number, private f: (x: number, z: number) => number) { this.w = Math.ceil((x1 - x0) / s) + 2; this.h = Math.ceil((z1 - z0) / s) + 2; this.d = new Float32Array(this.w * this.h).fill(NaN); }
  private node(i: number, j: number) { i = i < 0 ? 0 : i >= this.w ? this.w - 1 : i; j = j < 0 ? 0 : j >= this.h ? this.h - 1 : j; const k = j * this.w + i; let v = this.d[k]; if (v !== v) { this.d[k] = this.f(this.x0 + i * this.s, this.z0 + j * this.s); v = this.d[k]; /* 读回单精度值：第一次和以后必须相同，否则结果随生成先后变 */ } return v; }
  at(x: number, z: number) { const u = (x - this.x0) / this.s, v = (z - this.z0) / this.s, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (this.node(i, j) * (1 - a) + this.node(i + 1, j) * a) * (1 - b) + (this.node(i, j + 1) * (1 - a) + this.node(i + 1, j + 1) * a) * b; }
}
export const thin = (p: P[], n: number) => p.filter((_, i) => i % n === 0 || i === p.length - 1);
/** 折线分桶：查最近距离和沿线插值。超出 reach 返回 undefined。 */
export class Path {
  // 第一次查询才建表：每座城都在模块顶层建好几张，后台线程装着全部场地，没去过的城不该占内存
  private bins?: Map<number, number[]>; readonly a: P[] = []; readonly b: P[] = []; private va: number[] = []; private vb: number[] = [];
  constructor(private lines: P[][], readonly reach: number, private v?: number[], private g = 512) {}
  private build(): Map<number, number[]> {
    const { lines, reach, v, g } = this, bins = new Map<number, number[]>(); for (const p of lines) for (let i = 0; i < p.length - 1; i++) { const k0 = this.a.length, a = p[i], b = p[i + 1]; this.a.push(a); this.b.push(b); this.va.push(v ? v[i] : 0); this.vb.push(v ? v[i + 1] : 0);
      for (let gx = Math.floor((Math.min(a[0], b[0]) - reach) / g); gx <= Math.floor((Math.max(a[0], b[0]) + reach) / g); gx++) for (let gz = Math.floor((Math.min(a[1], b[1]) - reach) / g); gz <= Math.floor((Math.max(a[1], b[1]) + reach) / g); gz++) { const k = gx * 4096 + gz; let q = bins.get(k); if (!q) bins.set(k, q = []); q.push(k0); } }
    this.lines = []; this.v = undefined; return this.bins = bins;
  }
  near(x: number, z: number): { d: number; v: number; i: number } | undefined {
    const q = (this.bins ?? this.build()).get(Math.floor(x / this.g) * 4096 + Math.floor(z / this.g)); if (!q) return undefined; let d = 1e18, k = q[0]; for (const i of q) { const e = seg2(x, z, this.a[i], this.b[i]); if (e < d) { d = e; k = i; } }
    const a = this.a[k], b = this.b[k], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return { d: Math.sqrt(d), v: this.va[k] + (this.vb[k] - this.va[k]) * t, i: k };
  }
}

// ───────── 闭合路线 ─────────
/** 折线向右平移 w 米（顺着前进方向看） */
export function shift(p: P[], w: number, closed: boolean): P[] {
  const n = p.length, N = (a: P, b: P): P => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  return p.map((q, i) => { const a = closed || i ? N(p[(i + n - 1) % n], q) : undefined, b = closed || i < n - 1 ? N(q, p[(i + 1) % n]) : undefined, u = a ?? b!, v = b ?? a!, k = w / Math.max(.35, 1 + u[0] * v[0] + u[1] * v[1]); return [q[0] + (u[0] + v[0]) * k, q[1] + (u[1] + v[1]) * k]; });
}
/** 闭合折线的拐角换成圆弧，半径不超过 R */
export function round(p: P[], R: number): P[] {
  const n = p.length, out: P[] = []; for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]); if (la < .5) continue; const u: P = [(a[0] - b[0]) / la, (a[1] - b[1]) / la], v: P = [(c[0] - b[0]) / (lc || 1), (c[1] - b[1]) / (lc || 1)], cs = u[0] * v[0] + u[1] * v[1], th = Math.acos(Math.max(-1, Math.min(1, cs))); if (th > 3.1 || th < .02) { out.push(b); continue; }
    const t = Math.min(R / Math.tan(th / 2), la * .49, lc * .49), k = Math.max(3, Math.ceil((Math.PI - th) / .16)), s: P = [b[0] + u[0] * t, b[1] + u[1] * t], e: P = [b[0] + v[0] * t, b[1] + v[1] * t], m: P = [(u[0] + v[0]), (u[1] + v[1])], ml = Math.hypot(...m), r = t * Math.tan(th / 2), h = r / Math.sin(th / 2), o: P = [b[0] + m[0] / ml * h, b[1] + m[1] / ml * h], a0 = Math.atan2(s[1] - o[1], s[0] - o[0]); let da = Math.atan2(e[1] - o[1], e[0] - o[0]) - a0; da -= Math.round(da / (2 * Math.PI)) * 2 * Math.PI; for (let j = 0; j <= k; j++) out.push([o[0] + Math.cos(a0 + da * j / k) * r, o[1] + Math.sin(a0 + da * j / k) * r]);
  } return out;
}
/** 闭合折线每隔 S 米取一点 */
export function every(q: P[], S: number): P[] { const d: P[] = []; let rest = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = rest; for (; s < l; s += S) d.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l]); rest = s - l; } return d; }
