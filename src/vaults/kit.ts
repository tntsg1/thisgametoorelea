// 避难所建模工具（在 Worker 里运行）：合并网格、墙体开洞、逐顶点烘焙灯光。坐标单位米，y 向上，x 向东，z 向南。
import { rng } from '../shared/noise.ts';

/** 贴图层，顺序与 view.ts 里载入的贴图一致 */
export const enum M { Panel, Concrete, Worn, Tile, Plaster, Metal, Rust, Rock, Dirt, Asphalt, Wood, Plain, Leaf, Gravel, Sign, Floor, Fabric }
export type RGB = [number, number, number];
/** 细节级别：0 结构，1 家具设备，2 管线小件 */
export type Lod = 0 | 1 | 2;
export interface Chunk { key: string; lod: Lod; /** 只在这些章号之间存在 */ when?: [number, number]; pos: Float32Array; nor: Int8Array; uv: Float32Array; col: Uint8Array; lit: Uint8Array; idx: Uint32Array; /** 索引的前 base 个是主体，后面是只在近处画的倒角 */ base: number; centre: [number, number, number]; radius: number }
interface Light { x: number; y: number; z: number; c: RGB; i: number; r: number }
interface Buf { p: number[]; n: number[]; u: number[]; c: number[]; f: number[]; i: number[]; j: number[]; when?: [number, number]; lod: Lod; key: string }
const cl = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v;

export class Kit {
  private bufs = new Map<string, Buf>(); private b!: Buf; private lights: Light[] = []; private occ: number[] = [];
  /** 当前变换：前 9 个是旋转缩放（按行），后 3 个是平移，最后 3 个是各轴缩放平方的倒数（法线用） */ private T = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 1]; private stack: number[][] = [];
  /** 落地物体的轮廓，用来生成俯视遮蔽图：[中心 x, 中心 z, 半宽, 半深, 宽度方向 x, 宽度方向 z, 权重] */ readonly foot: number[] = [];
  /** 灯罩的位置，画进遮蔽图的第二个通道，给光滑地面算倒影 */ readonly glow: number[] = [];
  /** 方块的倒角宽度，家具层默认打开 */ bev = 0;
  /** 各类设备的件数，用来和原文核对 */ readonly tally: Record<string, number> = {}; count(n: string) { this.tally[n] = (this.tally[n] ?? 0) + 1; }
  mat: M = M.Panel; tint: RGB = [1, 1, 1]; emi = 0; rnd: () => number; zone = 'c'; when?: [number, number];
  constructor(readonly name: string, seed: number, public ambient: RGB = [.13, .14, .16]) { this.rnd = rng(seed); this.lod(0); }
  lod(l: Lod) { const k = `${this.name}|${this.zone}|${l}|${this.when ?? ''}`; let b = this.bufs.get(k); if (!b) this.bufs.set(k, b = { p: [], n: [], u: [], c: [], f: [], i: [], j: [], when: this.when, lod: l, key: k }); this.b = b; this.bev = l === 1 ? .012 : 0; return this; }
  /** 只在近处画的小件：临时切到第 2 级 */
  near(fn: () => void) { const b = this.b, e = this.bev, s = [this.mat, this.tint, this.emi] as const; this.lod(2); fn(); this.b = b; this.bev = e; [this.mat, this.tint, this.emi] = s; }
  /** 切到另一个区块。区块是裁剪和分级加载的单位 */
  at(zone: string, l: Lod = 0, when?: [number, number]) { this.zone = zone; this.when = when; return this.lod(l); }
  m(mat: M, tint: RGB | number = 1, emi = 0) { this.mat = mat; this.tint = typeof tint === 'number' ? [tint, tint, tint] : tint; this.emi = emi; return this; }
  /** 在平移、绕竖轴旋转后的坐标系里画 */
  put(x: number, y: number, z: number, rot: number, fn: () => void) { const c = Math.cos(rot), s = Math.sin(rot); this.mul([c, 0, s, 0, 1, 0, -s, 0, c, x, y, z], fn); }
  /** 任意姿态：先缩放，再依次绕 x、y、z 轴转，最后平移 */
  pose(p: number[], r: number[], fn: () => void, k: number | number[] = 1) {
    const [cx, sx, cy, sy, cz, sz] = [Math.cos(r[0] ?? 0), Math.sin(r[0] ?? 0), Math.cos(r[1] ?? 0), Math.sin(r[1] ?? 0), Math.cos(r[2] ?? 0), Math.sin(r[2] ?? 0)], [a, b, c] = typeof k === 'number' ? [k, k, k] : k;
    this.mul([cy * cz * a, (sx * sy * cz - cx * sz) * b, (cx * sy * cz + sx * sz) * c, cy * sz * a, (sx * sy * sz + cx * cz) * b, (cx * sy * sz - sx * cz) * c, -sy * a, sx * cy * b, cx * cy * c, p[0], p[1], p[2]], fn);
  }
  private mul(b: number[], fn: () => void) { const a = this.T; this.stack.push(a); const t: number[] = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) t.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); for (let i = 0; i < 3; i++) t.push(a[i * 3] * b[9] + a[i * 3 + 1] * b[10] + a[i * 3 + 2] * b[11] + a[9 + i]); for (let i = 0; i < 3; i++) t.push(1 / (t[i] ** 2 + t[3 + i] ** 2 + t[6 + i] ** 2 || 1)); this.T = t; fn(); this.T = this.stack.pop()!; }
  private w(x: number, y: number, z: number): [number, number, number] { const t = this.T; return [t[0] * x + t[1] * y + t[2] * z + t[9], t[3] * x + t[4] * y + t[5] * z + t[10], t[6] * x + t[7] * y + t[8] * z + t[11]]; }
  private v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, dark = 1): number {
    const b = this.b, k = b.p.length / 3, t = this.T; b.p.push(t[0] * x + t[1] * y + t[2] * z + t[9], t[3] * x + t[4] * y + t[5] * z + t[10], t[6] * x + t[7] * y + t[8] * z + t[11]); nx *= t[12]; ny *= t[13]; nz *= t[14];
    b.n.push(t[0] * nx + t[1] * ny + t[2] * nz, t[3] * nx + t[4] * ny + t[5] * nz, t[6] * nx + t[7] * ny + t[8] * nz, this.mat); b.u.push(u, v); b.c.push(this.tint[0], this.tint[1], this.tint[2], this.emi); b.f.push(dark); return k;
  }
  /** 登记落地轮廓 */
  mark(x: number, y: number, z: number, hw: number, hd: number, h: number, rot = 0) { if (h < .09 || this.b.lod > 1) return; const [X, Y, Z] = this.w(x, y, z); if (Y > 1.1 || Y < -.4) return; const t = this.T, l = Math.hypot(t[0], t[6]) || 1, c0 = t[0] / l, s0 = -t[6] / l, c = Math.cos(rot), s = Math.sin(rot); this.foot.push(X, Z, hw * l, hd * l, c0 * c - s0 * s, -s0 * c - c0 * s, Y < .3 ? 1 : .55 * (1.1 - Y)); }
  /** 四边形网格：o 起点，a、b 两条边，按 step 米细分以便承接灯光 */
  quad(o: number[], a: number[], b: number[], step = 99, dark0 = 1) {
    const la = Math.hypot(a[0], a[1], a[2]), lb = Math.hypot(b[0], b[1], b[2]), na = Math.max(1, Math.round(la / step)), nb = Math.max(1, Math.round(lb / step)); let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l]; let base = -1;
    for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { const s = i / na, t = j / nb, k = this.v(o[0] + a[0] * s + b[0] * t, o[1] + a[1] * s + b[1] * t, o[2] + a[2] * s + b[2] * t, n[0], n[1], n[2], s * la, t * lb, j ? 1 : dark0); if (base < 0) base = k; if (i < na && j < nb) { const q = base + j * (na + 1) + i; this.b.i.push(q, q + 1, q + na + 1, q + 1, q + na + 2, q + na + 1); } }
  }
  /** 一片叶子：根、左、右、尖四个点，法线朝上偏外 */
  leaf(a: number[], b: number[], c: number[], d: number[]) { const n = [d[0] - a[0], (d[1] - a[1]) * 1.4 + .1, d[2] - a[2]], l = Math.hypot(n[0], n[1], n[2]), q = [a, b, c, d].map((p, i) => this.v(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, p[0] + p[2], p[1] + i * .03, i ? 1 : .55)); this.b.i.push(q[0], q[1], q[2], q[1], q[3], q[2]); }
  tri(a: number[], b: number[], c: number[]) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, k = this.v(a[0], a[1], a[2], n[0] / l, n[1] / l, n[2] / l, a[0] + a[2], a[1]); this.v(b[0], b[1], b[2], n[0] / l, n[1] / l, n[2] / l, b[0] + b[2], b[1]); this.v(c[0], c[1], c[2], n[0] / l, n[1] / l, n[2] / l, c[0] + c[2], c[1]); this.b.i.push(k, k + 1, k + 2); }
  /** 长方体，(x, y, z) 是底面中心。top、bottom 控制要不要顶面和底面；b 是倒角宽度，倒角面共用六个面的顶点，靠法线插值显得圆润，只在近处画 */
  box(x: number, y: number, z: number, w: number, h: number, d: number, o: { rot?: number; step?: number; bottom?: boolean; top?: boolean; b?: number } = {}) {
    this.mark(x, y, z, w / 2, d / 2, h, o.rot);
    this.put(x, y, z, o.rot ?? 0, () => {
      const X = w / 2, Z = d / 2, s = o.step ?? 99, k = y < .06 && h > .1 ? .7 : 1, bot = o.bottom ?? y > .3, top = o.top !== false, e = o.step ? 0 : Math.min(o.b ?? this.bev, Math.min(w, h, d) * .3);
      if (e < .002) { this.quad([-X, 0, Z], [w, 0, 0], [0, h, 0], s, k); this.quad([X, 0, -Z], [-w, 0, 0], [0, h, 0], s, k); this.quad([X, 0, Z], [0, 0, -d], [0, h, 0], s, k); this.quad([-X, 0, -Z], [0, 0, d], [0, h, 0], s, k); if (top) this.quad([-X, h, Z], [w, 0, 0], [0, 0, -d], s); if (bot) this.quad([-X, 0, -Z], [w, 0, 0], [0, 0, d], s); return; }
      const y0 = bot ? e : 0, y1 = top ? h - e : h, a = X - e, c = Z - e, q = (P: number[][], n: number[], uv: (p: number[]) => [number, number]) => { const f = this.b.p.length / 3; for (const p of P) this.v(p[0], p[1], p[2], n[0], n[1], n[2], ...uv(p), p[1] < .02 ? k : 1); this.b.i.push(f, f + 1, f + 2, f, f + 2, f + 3); return f; };
      // 四个侧面，顶点顺序：左下、右下、右上、左上（从外面看）
      const S = [q([[-a, y0, Z], [a, y0, Z], [a, y1, Z], [-a, y1, Z]], [0, 0, 1], p => [p[0] + X, p[1]]), q([[X, y0, c], [X, y0, -c], [X, y1, -c], [X, y1, c]], [1, 0, 0], p => [Z - p[2], p[1]]), q([[a, y0, -Z], [-a, y0, -Z], [-a, y1, -Z], [a, y1, -Z]], [0, 0, -1], p => [X - p[0], p[1]]), q([[-X, y0, -c], [-X, y0, c], [-X, y1, c], [-X, y1, -c]], [-1, 0, 0], p => [p[2] + Z, p[1]])], J = this.b.j, U = top ? q([[-a, h, c], [a, h, c], [a, h, -c], [-a, h, -c]], [0, 1, 0], p => [p[0] + X, p[2] + Z]) : -1, B = bot ? q([[-a, 0, -c], [a, 0, -c], [a, 0, c], [-a, 0, c]], [0, -1, 0], p => [p[0] + X, p[2] + Z]) : -1;
      for (let i = 0; i < 4; i++) { const p = S[i], n = S[(i + 1) % 4]; J.push(p + 1, n, n + 3, p + 1, n + 3, p + 2); if (U >= 0) { const u0 = U + i, u1 = U + (i + 1) % 4; J.push(p + 3, p + 2, u1, p + 3, u1, u0, p + 2, n + 3, u1); } if (B >= 0) { const v0 = B + [3, 2, 1, 0][i], v1 = B + [2, 1, 0, 3][i]; J.push(p, v0, v1, p, v1, p + 1, p + 1, v1, n); } }
    });
  }
  /** 立柱、罐体、圆台。r1 是顶面半径 */
  cyl(x: number, y: number, z: number, r: number, h: number, o: { r1?: number; n?: number; cap?: boolean; bottom?: boolean; step?: number } = {}) {
    const n = o.n ?? 12, r1 = o.r1 ?? r, e = o.cap === false || r1 < .02 ? 0 : Math.min(this.bev, r1 * .3, h * .3), sl = (r - r1) / Math.hypot(h, r - r1 || 1e-9), m = Math.max(1, Math.round(h / (o.step ?? 99))); this.mark(x, y, z, r * .89, r * .89, h); this.put(x, y, z, 0, () => {
      const b = this.b.p.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), R = r + (r1 - r) * j / m; this.v(c * R, h * j / m - (j === m ? e : 0), s * R, c, sl, s, a * r, h * j / m); if (i < n && j < m) { const q = b + j * (n + 1) + i; this.b.i.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } }
      for (const top of [true, false]) { if (top ? o.cap === false || r1 < .001 : !o.bottom) continue; const R = top ? r1 - e : r, Y = top ? h : 0, rim = this.b.p.length / 3 - n - 1, c = this.v(0, Y, 0, 0, top ? 1 : -1, 0, 0, 0); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; this.v(Math.cos(a) * R, Y, Math.sin(a) * R, 0, top ? 1 : -1, 0, Math.cos(a) * R, Math.sin(a) * R); if (top && e && i < n) this.b.j.push(rim + i, c + i + 1, rim + i + 1, rim + i + 1, c + i + 1, c + i + 2); if (i < n) top ? this.b.i.push(c, c + i + 2, c + i + 1) : this.b.i.push(c, c + i + 1, c + i + 2); } } });
  }
  /** 不规则圆丘：底面贴地的半球，表面起伏，法线平滑 */
  dome(x: number, y: number, z: number, rx: number, ry: number, rz: number, n = 14, m = 6) {
    const f = [0, 1, 2, 3].map(() => this.rnd() * 6.28), base = this.b.p.length / 3; this.put(x, y, z, 0, () => {
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const b = j / m * Math.PI / 2, a = i / n * Math.PI * 2, cb = Math.cos(b), q = 1 + cb * (.16 * Math.sin(a * 2 + f[0]) + .12 * Math.sin(a * 3 + f[1] + b * 2) + .07 * Math.sin(a * 5 + f[2])) + .1 * Math.sin(b * 5 + f[3]) * cb, X = Math.cos(a) * cb, Z = Math.sin(a) * cb, Y = Math.sin(b), nx = X / rx, ny = (Y + .12) / ry, nz = Z / rz, l = Math.hypot(nx, ny, nz); this.v(X * rx * q, Y * ry * q, Z * rz * q, nx / l, ny / l, nz / l, a * (rx + rz) / 2, b * ry, j ? 1 : .5); if (i < n && j < m) { const k = base + j * (n + 1) + i; this.b.i.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } } });
  }
  /** 沿折线的圆管 */
  pipe(pts: number[][], r: number, n = 6) {
    for (let k = 0; k + 1 < pts.length; k++) { const a = pts[k], b = pts[k + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]); if (L < 1e-4) continue; const t = d.map(v => v / L), up = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let e = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const l = Math.hypot(e[0], e[1], e[2]); e = e.map(v => v / l); const f = [t[1] * e[2] - t[2] * e[1], t[2] * e[0] - t[0] * e[2], t[0] * e[1] - t[1] * e[0]], m = Math.max(1, Math.round(L / 6)), base = this.b.p.length / 3;
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const A = i / n * Math.PI * 2, c = Math.cos(A), s = Math.sin(A), N = [0, 1, 2].map(q => e[q] * c + f[q] * s), q = j / m; this.v(a[0] + d[0] * q + N[0] * r, a[1] + d[1] * q + N[1] * r, a[2] + d[2] * q + N[2] * r, N[0], N[1], N[2], A * r, L * q); if (i < n && j < m) { const z = base + j * (n + 1) + i; this.b.i.push(z, z + 1, z + n + 1, z + 1, z + n + 2, z + n + 1); } } }
  }
  /** 环形或扇形平板。角度从正北起顺时针，弧度。up 朝上为地面，朝下为天花板 */
  ring(r0: number, r1: number, a0: number, a1: number, y: number, up: boolean, step = 2.2) {
    const nr = Math.max(1, Math.round((r1 - r0) / step)), na = Math.max(3, Math.round((a1 - a0) * r1 / step)), b = this.b.p.length / 3;
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const r = r0 + (r1 - r0) * j / nr, a = a0 + (a1 - a0) * i / na, x = r * Math.sin(a), z = -r * Math.cos(a); this.v(x, y, z, 0, up ? 1 : -1, 0, x, z); if (i < na && j < nr) { const q = b + j * (na + 1) + i; up ? this.b.i.push(q, q + 1, q + na + 1, q + 1, q + na + 2, q + na + 1) : this.b.i.push(q, q + na + 1, q + 1, q + 1, q + na + 1, q + na + 2); } }
  }
  floor(x: number, z: number, w: number, d: number, y = 0, up = true, step = 2.2) { up ? this.quad([x - w / 2, y, z + d / 2], [w, 0, 0], [0, 0, -d], step) : this.quad([x - w / 2, y, z - d / 2], [w, 0, 0], [0, 0, d], step); }
  /** 直墙，可开门洞。doors 的 at 是洞口中心离起点的米数。墙会挡住烘焙灯光 */
  wall(x0: number, z0: number, x1: number, z1: number, o: { h?: number; t?: number; y?: number; doors?: { at: number; w: number; h?: number; /** 门扇颜色；不给就只有门洞 */ leaf?: RGB | false; /** 门套颜色，false 不要门套 */ frame?: RGB | false }[]; step?: number; glass?: boolean } = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0), h = o.h ?? 3.4, t = o.t ?? .12, y = o.y ?? 0, rot = -Math.atan2(z1 - z0, x1 - x0), ds = [...o.doors ?? []].sort((a, b) => a.at - b.at), P = this.w(x0, 0, z0), Q = this.w(x1, 0, z1); let c = 0;
    const seg = (a: number, b: number, yy: number, hh: number) => { if (b - a < .02 || hh < .02) return; this.box((a + b) / 2, yy, 0, b - a, hh, t, { step: o.step ?? 2.4, bottom: yy > y + .1 }); if (yy < y + 1 && !o.glass) { const s = (v: number) => [P[0] + (Q[0] - P[0]) * v / L, P[2] + (Q[2] - P[2]) * v / L]; this.occ.push(...s(a), ...s(b)); } };
    this.put(x0, 0, z0, rot, () => { for (const d of ds) { const a = d.at - d.w / 2, b = d.at + d.w / 2, dh = d.h ?? 2.2; seg(c, a, y, h); seg(a, b, y + dh, h - dh); c = b; this.portal(a, d.w, y, dh, t, d.leaf, d.frame); } seg(c, L, y, h); });
  }
  /** 门套和门扇：窄门是平开门，多数关着；宽门是推拉门，收在洞口两侧 */
  private portal(a: number, w: number, y: number, h: number, t: number, leaf?: RGB | false, frame?: RGB | false) {
    const s = [this.mat, this.tint, this.emi] as const, b0 = this.b, F = frame ?? [.4, .41, .42], T = t + .07; if (F) { this.m(M.Metal, F); for (const x of [a + .035, a + w - .035]) this.box(x, y, 0, .07, h, T, { b: 0 }); this.box(a + w / 2, y + h - .07, 0, w - .14, .07, T, { bottom: true, top: false, b: 0 }); }
    if (leaf) {
      const near = (fn: () => void) => this.near(fn), plate = (W: number, side: number) => near(() => { this.m(M.Metal, [.62, .63, .63]); for (const z of [-1, 1]) { this.box(side * (W / 2 - .09), .98, z * .035, .035, .16, .02, { bottom: true, b: .004 }); this.box(side * (W / 2 - .13), 1.05, z * .055, .12, .02, .02, { bottom: true, b: .005 }); this.box(0, .02, z * .024, W - .08, .2, .006, { bottom: true, b: 0 }); } });
      if (w <= 1.35) { const W = w - .15, open = this.rnd() < .3 ? 1.1 + this.rnd() * .6 : 0; this.put(a + .075, y, open ? T / 2 : 0, -open, () => { this.put(W / 2, 0, 0, 0, () => { this.m(M.Metal, leaf); this.box(0, .01, 0, W, h - .09, .044, { bottom: true, b: 0 }); plate(W, 1); }); near(() => { this.m(M.Metal, [.5, .51, .52]); for (const q of [.25, h / 2, h - .35]) this.cyl(0, q, .02, .014, .12, { n: 6 }); }); }); }
      else { const W = w / 2 - .02; for (const e of [-1, 1]) this.put(a + w / 2 + e * (W * 1.36), y, T / 2 + .035, 0, () => { this.m(M.Metal, leaf); this.box(0, .015, 0, W, h - .02, .05, { bottom: true, b: 0 }); this.m(M.Metal, [.3, .31, .32]); for (const q of [.32, .7]) this.box(0, h * q, .027, W - .16, .014, .006, { bottom: true, b: 0 }); plate(W, -e); }); this.m(M.Metal, [.4, .41, .42]); this.box(a + w / 2, y + h, T / 2 + .05, w * 1.9, .1, .1, { bottom: true, b: 0 }); }
    } [this.mat, this.tint, this.emi] = s; this.b = b0;
  }
  /** 弧墙。gaps 是开口的角度区间 */
  arc(r: number, a0: number, a1: number, o: { h?: number; t?: number; y?: number; gaps?: [number, number][]; seg?: number; step?: number; lintel?: number } = {}) {
    const cuts = [a0, ...(o.gaps ?? []).filter(g => g[1] > a0 && g[0] < a1).sort((a, b) => a[0] - b[0]).flatMap(g => [Math.max(a0, g[0]), Math.min(a1, g[1])]), a1], p = (a: number) => [r * Math.sin(a), -r * Math.cos(a)];
    for (let k = 0; k < cuts.length - 1; k++) { const n = Math.max(1, Math.round((cuts[k + 1] - cuts[k]) * r / (o.seg ?? 2.4))); for (let i = 0; i < n; i++) { const a = p(cuts[k] + (cuts[k + 1] - cuts[k]) * i / n), b = p(cuts[k] + (cuts[k + 1] - cuts[k]) * (i + 1) / n); if (k % 2 === 0) this.wall(a[0], a[1], b[0], b[1], o); else if (o.lintel) this.wall(a[0], a[1], b[0], b[1], { ...o, y: (o.y ?? 0) + o.lintel, h: (o.h ?? 3.4) - o.lintel }); } }
  }
  /** 灯具：金属灯箱，只有底面的灯罩发光；同时登记烘焙光源。y 是灯罩的高度 */
  lamp(x: number, y: number, z: number, o: { w?: number; d?: number; rot?: number; c?: RGB; i?: number; r?: number; hide?: boolean } = {}) {
    const c = o.c ?? [1, .96, .9]; if (!o.hide) { const s = [this.mat, this.tint, this.emi] as const, w = o.w ?? 1.2, d = o.d ?? .16; this.put(x, y, z, o.rot ?? 0, () => { this.m(M.Metal, [.56, .57, .58]); this.box(0, 0, 0, w + .07, .11, d + .07, { bottom: false, b: 0 }); this.m(M.Plain, c, .86); this.quad([-w / 2, -.004, -d / 2], [w, 0, 0], [0, 0, d]); this.m(M.Metal, [.5, .51, .52]); for (const e of [-1, 1]) { this.quad([-w / 2 - .035, 0, e * (d / 2 + .0175) - .0175], [w + .07, 0, 0], [0, 0, .035]); this.quad([e * (w / 2 + .0175) - .0175, 0, -d / 2], [.035, 0, 0], [0, 0, d]); } }); [this.mat, this.tint, this.emi] = s; }
    if (!o.hide && y > 2) { const m = this.foot.length, l = this.b.lod; this.mark(x, .01, z, (o.w ?? 1.2) / 2, (o.d ?? .16) / 2, 1, o.rot); void l; this.glow.push(...this.foot.splice(m)); } const p = this.w(x, y - .1, z); this.lights.push({ x: p[0], y: p[1], z: p[2], c, i: (o.i ?? 7) * 1.7, r: (o.r ?? 11) * 1.25 });
  }
  /** 墙上的印刷字，正面朝 +z。size 是字高（米） */
  text(t: string, x: number, y: number, z: number, size: number, tint: RGB, rot = 0) {
    const adv = (c: string) => (c.charCodeAt(0) > 255 ? 1.02 : .6) * size, W = [...t].reduce((a, c) => a + adv(c), 0), s = [this.mat, this.tint, this.emi] as const; this.m(M.Sign, tint); this.put(x, y, z, rot, () => { let q = -W / 2; for (const c of t) { const k = GLYPHS.indexOf(c), w = adv(c); if (k >= 0) { const h = size / .74, cx = q + w / 2, u = k % 8 / 8, v = Math.floor(k / 8) / 8, f = this.b.p.length / 3; for (const [a, b] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) this.v(cx + a * h, b * h, 0, 0, 0, 1, u + (a + .5) / 8, v + (.5 - b) / 8); this.b.i.push(f, f + 1, f + 2, f, f + 2, f + 3); } q += w; } }); [this.mat, this.tint, this.emi] = s;
  }
  /** 点阵曲面：P[j][i]，i 方向可闭合。法线由相邻点算出，夹角超过 crease 度的地方断开成硬边 */
  grid(P: number[][][], o: { close?: boolean; crease?: number; flip?: boolean; near?: boolean } = {}) {
    const m = P.length - 1, n = P[0].length - (o.close ? 0 : 1), N = P[0].length, cc = Math.cos((o.crease ?? 38) * Math.PI / 180), F: number[][][] = [], g = o.flip ? -1 : 1; let ul = 0;
    for (let j = 0; j < m; j++) { F.push([]); for (let i = 0; i < n; i++) { const a = P[j][i], b = P[j][(i + 1) % N], c = P[j + 1][(i + 1) % N], d = P[j + 1][i], u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]], x = (u[1] * v[2] - u[2] * v[1]) * g, y = (u[2] * v[0] - u[0] * v[2]) * g, z = (u[0] * v[1] - u[1] * v[0]) * g, l = Math.hypot(x, y, z); F[j].push(l > 1e-12 ? [x / l, y / l, z / l] : [0, 0, 0]); } }
    const U = P[0].map((p, i) => i ? ul += Math.hypot(p[0] - P[0][i - 1][0], p[1] - P[0][i - 1][1], p[2] - P[0][i - 1][2]) || .02 : 0); U.push(ul + .05); const V = [0]; for (let j = 1; j <= m; j++) V.push(V[j - 1] + Math.hypot(P[j][0][0] - P[j - 1][0][0], P[j][0][1] - P[j - 1][0][1], P[j][0][2] - P[j - 1][0][2]));
    const memo = new Map<number, number>(), J = o.near ? this.b.j : this.b.i, vert = (j: number, i: number, fj: number, fi: number) => { const f = F[fj][fi]; let mask = 0, x = 0, y = 0, z = 0, bit = 1; for (const dj of [-1, 0]) for (const di of [-1, 0]) { let q = i + di; if (o.close) q = (q + n) % n; const h = F[j + dj]?.[q]; if (h && h[0] * f[0] + h[1] * f[1] + h[2] * f[2] > cc) { mask |= bit; x += h[0]; y += h[1]; z += h[2]; } bit *= 2; } const key = (j * (n + 1) + i) * 16 + mask; let k = memo.get(key); if (k === undefined) { const p = P[j][i % N], l = Math.hypot(x, y, z) || 1; memo.set(key, k = this.v(p[0], p[1], p[2], x / l, y / l, z / l, U[i], V[j])); } return k; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { if (!F[j][i][0] && !F[j][i][1] && !F[j][i][2]) continue; const a = vert(j, i, j, i), b = vert(j, i + 1, j, i), c = vert(j + 1, i + 1, j, i), d = vert(j + 1, i, j, i); g > 0 ? J.push(a, b, c, a, c, d) : J.push(a, c, b, a, d, c); }
  }
  /** 旋转体：轮廓 [半径, 高度] 从下往上，绕 y 轴 */
  lathe(pts: number[][], n = 20, o: { a0?: number; a1?: number; crease?: number; foot?: boolean } = {}) {
    const a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2, close = o.a0 === undefined; if (o.foot !== false) { const R = Math.max(...pts.map(p => p[0])), y = Math.min(...pts.map(p => p[1])); this.mark(0, y, 0, R * .89, R * .89, 1); }
    this.grid(pts.map(([r, y]) => Array.from({ length: close ? n : n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.cos(a) * r, y, -Math.sin(a) * r]; })), { close, crease: o.crease });
  }
  /** 轮廓拉伸：poly 是 x-y 平面上逆时针的轮廓，沿 z 从 z0 到 z1，两端带倒角 */
  extrude(poly: number[][], z0: number, z1: number, o: { b?: number; crease?: number; caps?: boolean } = {}) {
    const n = poly.length, b = Math.min(o.b ?? this.bev, (z1 - z0) * .3), cc = Math.cos((o.crease ?? 38) * Math.PI / 180), E = poly.map((p, i) => { const q = poly[(i + 1) % n], x = q[1] - p[1], y = p[0] - q[0], l = Math.hypot(x, y) || 1; return [x / l, y / l, l]; }), inn = poly.map((p, i) => { const a = E[(i + n - 1) % n], c = E[i], x = a[0] + c[0], y = a[1] + c[1], k = Math.min(2.2, 2 / Math.max(.2, x * x + y * y)) * b; return [p[0] - x * k, p[1] - y * k]; }), top: number[] = [], bot: number[] = []; let u = 0;
    if (o.caps !== false) { for (const p of inn) top.push(this.v(p[0], p[1], z1, 0, 0, 1, p[0], p[1])); for (const p of inn) bot.push(this.v(p[0], p[1], z0, 0, 0, -1, p[0], p[1])); for (const [i, j, k] of ears(inn)) this.b.i.push(top[i], top[j], top[k], bot[i], bot[k], bot[j]); }
    for (let i = 0; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n], e = E[i], A = E[(i + n - 1) % n], B = E[(i + 1) % n], sm = (o2: number[]) => { if (e[0] * o2[0] + e[1] * o2[1] < cc) return e; const x = e[0] + o2[0], y = e[1] + o2[1], l = Math.hypot(x, y); return [x / l, y / l]; }, na = sm(A), nb = sm(B), a = this.v(p[0], p[1], z0 + b, na[0], na[1], 0, u, z0), c = this.v(q[0], q[1], z0 + b, nb[0], nb[1], 0, u + e[2], z0), d = this.v(q[0], q[1], z1 - b, nb[0], nb[1], 0, u + e[2], z1), f = this.v(p[0], p[1], z1 - b, na[0], na[1], 0, u, z1); u += e[2]; this.b.i.push(a, c, d, a, d, f); if (b > .001 && top.length) { const j = (i + 1) % n; this.b.j.push(f, d, top[j], f, top[j], top[i], a, bot[i], bot[j], a, bot[j], c); } }
  }
  /** 沿曲线扫掠的圆管。r 可以随进度变化；smooth 是每段再细分的数目 */
  sweep(pts: number[][], r: number | ((t: number) => number), n = 8, o: { smooth?: number; cap?: boolean; flat?: number } = {}) {
    const q = o.smooth ?? 0, L: number[][] = []; for (let k = 0; k + 1 < pts.length; k++) { const a = pts[Math.max(0, k - 1)], b = pts[k], c = pts[k + 1], d = pts[Math.min(pts.length - 1, k + 2)]; for (let i = 0; i <= q; i++) { const t = i / (q + 1), t2 = t * t, t3 = t2 * t; L.push([0, 1, 2].map(e => .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t3))); } } L.push(pts.at(-1)!);
    const nz = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, X = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], R = typeof r === 'number' ? () => r : r; let e: number[] | undefined; const P: number[][][] = [];
    for (let k = 0; k < L.length; k++) { const a = L[Math.max(0, k - 1)], b = L[Math.min(L.length - 1, k + 1)], t = nz([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); if (!e) e = nz(X(Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0], t)); else { const d = e[0] * t[0] + e[1] * t[1] + e[2] * t[2]; e = nz([e[0] - d * t[0], e[1] - d * t[1], e[2] - d * t[2]]); } const f = X(t, e), w = R(k / (L.length - 1)), ring = (s: number) => Array.from({ length: n }, (_, i) => { const A = i / n * Math.PI * 2, c = Math.cos(A) * s, d = Math.sin(A) * s * (o.flat ?? 1); return [0, 1, 2].map(j => L[k][j] + e![j] * c + f[j] * d); }); if (o.cap && !k) P.push(ring(1e-5)); P.push(ring(w)); if (o.cap && k === L.length - 1) P.push(ring(1e-5)); }
    this.grid(P, { close: true, crease: 50 });
  }
  /** 收尾：给每个顶点算灯光，墙段挡光，返回各区块 */
  finish(): Chunk[] {
    const G = 6, grid = new Map<number, Light[]>(), og = new Map<number, number[]>(), key = (i: number, j: number) => (i + 512) * 1024 + j + 512;
    for (const l of this.lights) for (let i = Math.floor((l.x - l.r) / G); i <= (l.x + l.r) / G; i++) for (let j = Math.floor((l.z - l.r) / G); j <= (l.z + l.r) / G; j++) { const k = key(i, j); (grid.get(k) ?? grid.set(k, []).get(k)!).push(l); }
    const O = this.occ; for (let e = 0; e < O.length; e += 4) for (let i = Math.floor(Math.min(O[e], O[e + 2]) / G); i <= Math.max(O[e], O[e + 2]) / G; i++) for (let j = Math.floor(Math.min(O[e + 1], O[e + 3]) / G); j <= Math.max(O[e + 1], O[e + 3]) / G; j++) { const k = key(i, j); (og.get(k) ?? og.set(k, []).get(k)!).push(e); }
    const blocked = (ax: number, az: number, bx: number, bz: number) => { const i0 = Math.floor(Math.min(ax, bx) / G), i1 = Math.floor(Math.max(ax, bx) / G), j0 = Math.floor(Math.min(az, bz) / G), j1 = Math.floor(Math.max(az, bz) / G); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = og.get(key(i, j)); if (l) for (const e of l) { const cx = O[e], cz = O[e + 1], dx = O[e + 2], dz = O[e + 3], d1 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax), d2 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax); if (d1 > 0 === d2 > 0) continue; const d3 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx), d4 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx); if (d3 > 0 !== d4 > 0) return true; } } return false; };
    const out: Chunk[] = [];
    for (const b of this.bufs.values()) {
      const n = b.p.length / 3; if (!n) continue; const pos = new Float32Array(b.p), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), lit = new Uint8Array(n * 4), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let k = 0; k < n; k++) {
        const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2], nl0 = Math.hypot(b.n[k * 4], b.n[k * 4 + 1], b.n[k * 4 + 2]) || 1, nx = b.n[k * 4] / nl0, ny = b.n[k * 4 + 1] / nl0, nz = b.n[k * 4 + 2] / nl0, nn = [nx, ny, nz]; for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], pos[k * 3 + a]); hi[a] = Math.max(hi[a], pos[k * 3 + a]); nor[k * 4 + a] = Math.round(nn[a] * 127); } nor[k * 4 + 3] = b.n[k * 4 + 3];
        let r = this.ambient[0], g = this.ambient[1], bl = this.ambient[2]; const L = grid.get(key(Math.floor(x / G), Math.floor(z / G))), sx = x + nx * .16, sz = z + nz * .16;
        if (L) for (const l of L) { const dx = l.x - sx, dy = l.y - y, dz = l.z - sz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l.r * l.r || Math.abs(dy) > 9) continue; const d = Math.sqrt(d2) || .1, nl = (nx * dx + ny * dy + nz * dz) / d, f = (1 - d / l.r) ** 2 * l.i * ((Math.max(0, nl) + .12) / (4.6 + d2) + .017); /* 末项近似室内反弹光 */ if (f < .004 || blocked(sx, sz, l.x, l.z)) continue; r += l.c[0] * f; g += l.c[1] * f; bl += l.c[2] * f; }
        const q = b.f[k] * 63.75; lit[k * 4] = Math.min(255, r * q); lit[k * 4 + 1] = Math.min(255, g * q); lit[k * 4 + 2] = Math.min(255, bl * q); lit[k * 4 + 3] = 255; for (let a = 0; a < 4; a++) col[k * 4 + a] = cl(b.c[k * 4 + a]) * 255;
      }
      const idx = new Uint32Array(b.i.length + b.j.length); idx.set(b.i); idx.set(b.j, b.i.length); const c: [number, number, number] = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]; out.push({ key: b.key, lod: b.lod, when: b.when, pos, nor, uv: new Float32Array(b.u), col, lit, idx, base: b.i.length, centre: c, radius: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 });
    }
    return out;
  }
}
/** 简单多边形的耳切三角化，轮廓逆时针 */
function ears(p: number[][]): number[][] {
  const V = p.map((_, i) => i), out: number[][] = [], area = (a: number[], b: number[], c: number[]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let guard = 0;
  while (V.length > 3 && guard++ < 2000) { let cut = false; for (let i = 0; i < V.length; i++) { const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length]; if (area(p[a], p[b], p[c]) <= 1e-12) continue; if (V.some(k => k !== a && k !== b && k !== c && area(p[a], p[b], p[k]) > 0 && area(p[b], p[c], p[k]) > 0 && area(p[c], p[a], p[k]) > 0)) continue; out.push([a, b, c]); V.splice(i, 1); cut = true; break; } if (!cut) V.splice(0, 1); }
  if (V.length === 3) out.push([V[0], V[1], V[2]]); return out;
}
/** 俯视图，两个通道：一是地面遮蔽，由落地物体的轮廓用大小两种半径模糊得到，255 表示没有遮挡；二是天花板上灯罩的位置 */
export function plan2(foot: number[], glow: number[], [x0, z0, size]: number[], N = 1024): Uint8Array {
  const k = N / size, draw = (foot: number[]) => { const A = new Float32Array(N * N); for (let q = 0; q < foot.length; q += 7) { const [x, z, hw, hd, c, s, w] = foot.slice(q, q + 7), ex = Math.abs(c) * hw + Math.abs(s) * hd, ez = Math.abs(s) * hw + Math.abs(c) * hd; for (let j = Math.max(0, Math.floor((z - ez - z0) * k)); j <= Math.min(N - 1, (z + ez - z0) * k); j++) for (let i = Math.max(0, Math.floor((x - ex - x0) * k)); i <= Math.min(N - 1, (x + ex - x0) * k); i++) { const dx = (i + .5) / k + x0 - x, dz = (j + .5) / k + z0 - z, u = dx * c + dz * s, v = -dx * s + dz * c, f = Math.min(1, Math.max(0, (hw - Math.abs(u)) * k + .5)) * Math.min(1, Math.max(0, (hd - Math.abs(v)) * k + .5)) * w, o = j * N + i; if (f > A[o]) A[o] = f; } } return A; };
  const blur = (A: Float32Array, r: number) => { let a = A.slice(), b = new Float32Array(N * N); const R = Math.max(1, Math.round(r * k)), w = 1 / (2 * R + 1); for (let pass = 0; pass < 4; pass++) { for (let j = 0; j < N; j++) { let t = 0; for (let i = -R; i <= R; i++) t += a[j * N + Math.min(N - 1, Math.max(0, i))]; for (let i = 0; i < N; i++) { b[i * N + j] = t * w; t += a[j * N + Math.min(N - 1, i + R + 1)] - a[j * N + Math.max(0, i - R)]; } } [a, b] = [b, a]; } return a; };
  const A = draw(foot), a = blur(A, .16), b = blur(A, .7), g = draw(glow), out = new Uint8Array(N * N * 2); for (let i = 0; i < N * N; i++) { out[i * 2] = 255 * Math.max(.12, (1 - .62 * Math.min(1, a[i])) * (1 - .55 * Math.min(1, b[i]))); out[i * 2 + 1] = 255 * Math.min(1, g[i]); } return out;
}
/** 印刷字的字表，8×8 排在一张贴图里 */
export const GLYPHS = '0123456789BACD-·居民大厅食堂淋浴诊所仓库种植动力实验隔离机房医疗械出口整备浏览健身终端办公室接待熔炼←→↑↓禁入';
export const buffers = (c: Chunk[]): Transferable[] => c.flatMap(k => [k.pos.buffer, k.nor.buffer, k.uv.buffer, k.col.buffer, k.lit.buffer, k.idx.buffer] as Transferable[]);
