// 合并网格构造器。所有几何体都写进同一种顶点格式，一个区块只需一次绘制。
// 顶点 28 字节：坐标 i16×4（第四个空着，凑成显卡原生的四分量；近处有高楼的区块改用 f32×3，见 pack）| 法线 i8×4（第四个是贴图坐标的倍率）| uv i16×2（米）| a0 u8×4 层、样式、种子、遮蔽 | a1 u8×4 底色 rgb、磨损 | a2 u8×4 绿化、熏黑、灯光、菌毯
// 每项都是四分量或两分量，显卡驱动不用再转换一份。
import type { P } from './poly.ts';
import { release } from './mem.ts';
import { LY, SI, STY, type Layer, type StyName } from './styles.ts';
import type { RGB } from './city.ts';

export interface Shell { /** 一般是量化过的 i16×4；f32×3 的是没量化的米，这时 sx、sy 都是 1 */ pos: Int16Array | Float32Array; /** 坐标的水平、竖直半径 */ sx: number; sy: number; idx: Uint32Array | Uint16Array }
export interface Geo extends Shell { nor: Int8Array; uv: Int16Array; a0: Uint8Array; a1: Uint8Array; a2: Uint8Array; /** 按三角形大小排过序时，各档累计的索引数，档见 PART */ part?: number[] }
/** 三角形分档的面积界限（平方米） */
export const PART = [.3, .1, .03, .01] as const;
const b8 = (v: number) => v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255);
/** 工作数组按页使用：一页 8192 个顶点或三角形，用完放回来给下一块。整块连续的大数组翻倍时要同时占着新旧两份，每种用途又各留一份最大的 */
const BIT = 13, PG = 1 << BIT, MASK = PG - 1; interface Att { nor: Int8Array; uv: Int16Array; /** 低 8 位是遮蔽，其余是第几种材质 */ mt: Uint32Array }
const POS: Float32Array[] = [], NOR: Int8Array[] = [], UVS: Int16Array[] = [], MTS: Uint32Array[] = [], IDX: Uint32Array[] = [], newAtt = (): Att => ({ nor: NOR.pop() ?? new Int8Array(PG * 4), uv: UVS.pop() ?? new Int16Array(PG * 2), mt: MTS.pop() ?? new Uint32Array(PG) });
/** 材质表也分页：一种 11 个字节（层、样式、种子、底色、磨损、绿化、熏黑、灯光、菌毯）。顶点只记编号，交出成品时才摊开 */
const TB = 11, TBIT = 10, TABS: Uint8Array[] = [];
/** 手里最多留这么多页，多的当场还回去：最大的一块要一百多页，留着的话每个线程要一直占 40 MB */
const SPARE = 10, back = <T extends ArrayBufferView>(pool: T[], pages: T[]) => { for (const p of pages) if (pool.length < SPARE) pool.push(p); else release(p); pages.length = 0; };
/** 量化坐标和去重时用的临时数组，只增不减，一个线程一份 */
let TMP = new ArrayBuffer(0); const tmp = (bytes: number) => TMP.byteLength >= bytes ? TMP : TMP = new ArrayBuffer(Math.ceil(bytes * 1.2 / 65536) * 65536);
const fu = Math.fround;
export class Mesh {
  /** 同一块里收透明枝叶的网格，850 米以外没有 */ leaves?: Mesh; /** 草木枯死：tree 只画枝干，shrub 不画 */ snag = false; /** 只有一片地方烧过（Site.scorch）：这一点的草木是不是烧死的 */ burnt?: (x: number, z: number) => boolean;
  n = 0; ni = 0; private P: Float32Array[] = []; private A: Att[] = []; private I: Uint32Array[] = []; private p!: Float32Array; private t!: Att; private x!: Uint32Array;
  // 当前局部坐标系：原点 + 三个基向量（s 沿建筑长边，y 向上，t 沿短边）
  private o = [0, 0, 0]; private X = [1, 0, 0]; private Y = [0, 1, 0]; private Z = [0, 0, 1];
  private L = 0; private S = 0; private seed = 0; private c = [128, 128, 128]; private w = 0; private g = 0; private k = 0; private l = 0; private m = 0; sty: StyName = 'plain'; aoLo = .6; /** 没写 hive 的材质按这么厚的菌毯算 */ film = 0; /** 旧的程度：锈和烟熏都乘上它。刚出厂的写小一点 */ age = 1; /** 这一块只在 250 米以外看：木箱、油桶、麻袋、车轮、圆木用最省的形状，见 north/kit.ts */ far = false; /** 这一块在 125–250 米看：街道级里远的一圈，楼可以少做小零件 */ mid = false;
  /** 区块中心：按地球曲率把离中心远的顶点压低。bare：只要外形，不记颜色和贴图坐标 */ constructor(readonly cx: number, readonly cz: number, readonly cy = 0, private bare = false) {}
  private lamp?: { n: number; c: RGB | number[]; J: number; warm: boolean }; /** 画进来的发光构件折算成的灯：x、y、z、光强、红、绿、蓝 */ readonly lamps: number[] = [];
  /** 一段发光构件画完了：每 5 米以内的归成一盏灯，放在正中，光强按表面积算 */
  private shut() {
    const l = this.lamp; if (!l) return; this.lamp = undefined; let a: number[] | undefined; const put = () => { if (!a) return; const [x, y, z, X, Y, Z] = a, p = X - x, q = Y - y, r = Z - z, S = Math.min(1.7, 2 * (p * q + q * r + p * r)), J = l.J * S; if (J > .25) this.lamps.push((x + X) / 2, (y + Y) / 2, (z + Z) / 2, J, ...(l.warm && l.c[0] >= l.c[2] /* 蓝比红多的是冷白灯，照出来也是冷的 */ ? [1, .7, .4].map((v, i) => v * (.55 + .45 * l.c[i])) : [l.c[0], l.c[1], l.c[2]])); };
    for (let i = l.n; i < this.n; i++) { const P = this.P[i >> BIT], j = (i & MASK) * 3, x = P[j], y = P[j + 1], z = P[j + 2]; if (a && Math.max(Math.abs(x - a[0]), Math.abs(y - a[1]), Math.abs(z - a[2]), Math.abs(x - a[3]), Math.abs(y - a[4]), Math.abs(z - a[5])) < 5) { a[0] = Math.min(a[0], x); a[1] = Math.min(a[1], y); a[2] = Math.min(a[2], z); a[3] = Math.max(a[3], x); a[4] = Math.max(a[4], y); a[5] = Math.max(a[5], z); } else { put(); a = [x, y, z, x, y, z]; } } put();
  }
  /** 只要灯、不要网格时：把最后一段发光构件也折算完 */ close() { this.shut(); }
  /** 用完归还工作数组；之后不能再写 */ free() { back(POS, this.P); back(NOR, this.A.map(a => a.nor)); back(UVS, this.A.map(a => a.uv)); back(MTS, this.A.map(a => a.mt)); this.A.length = 0; back(TABS, this.K); this.nk = 0; this.stale = true; back(IDX, this.I); this.n = this.ni = 0; }
  frame(x: number, y: number, z: number, ux = 1, uz = 0, lean = 0, dir = 0): this {
    this.o = [x - this.cx, y - this.cy, z - this.cz]; this.X = [ux, 0, uz]; this.Y = [0, 1, 0]; this.Z = [-uz, 0, ux];
    if (lean) { const ax = -Math.sin(dir), az = Math.cos(dir), c = Math.cos(lean), s = Math.sin(lean), rot = (v: number[]) => { const d = ax * v[0] + az * v[2], q = d * (1 - c); return [v[0] * c + -az * v[1] * s + ax * q, v[1] * c + (az * v[0] - ax * v[2]) * s, v[2] * c + ax * v[1] * s + az * q]; }; this.X = rot(this.X); this.Y = rot(this.Y); this.Z = rot(this.Z); }
    return this;
  }
  /** 在当前坐标系里再立一个：原点 (s,y,t)，s 轴转到 (ux,uz)。画完调用返回的函数回到原来的坐标系 */
  sub(s: number, y: number, t: number, ux: number, uz: number): () => void {
    const { o, X, Y, Z } = this, f = (i: number) => o[i] + X[i] * s + Y[i] * y + Z[i] * t; this.o = [f(0), f(1), f(2)]; this.X = X.map((v, i) => v * ux + Z[i] * uz); this.Z = X.map((v, i) => -v * uz + Z[i] * ux); return () => { this.o = o; this.X = X; this.Y = Y; this.Z = Z; };
  }
  /** 直接指定基向量（倒伏的楼、斜梁） */
  axes(o: number[], X: number[], Y: number[], Z: number[]): this { this.o = [o[0] - this.cx, o[1] - this.cy, o[2] - this.cz]; this.X = X; this.Y = Y; this.Z = Z; return this; }
  mat(sty: StyName, layer: Layer, tint: RGB | number[], o: { seed?: number; wear?: number; green?: number; soot?: number; lit?: number; hive?: number } = {}): this {
    if (!this.bare) { this.shut(); if ((sty === 'lamp' || sty === 'post' || sty === 'glow' && !((o.green ?? 0) > .4)) && (o.lit ?? 0) > .05) this.lamp = { n: this.n, c: tint, J: (sty === 'lamp' ? 34 : 14) * o.lit! ** 1.6, warm: sty === 'lamp' }; }
    this.sty = sty; this.S = SI[sty]; this.L = LY[layer]; this.stale = true; this.c = [b8(tint[0]), b8(tint[1]), b8(tint[2])]; if (o.seed !== undefined) this.seed = o.seed & 255; this.w = b8((o.wear ?? .5) * this.age); this.g = b8(o.green ?? 0); this.k = b8((o.soot ?? 0) * this.age); this.l = b8(o.lit ?? 0); this.m = b8(o.hive ?? this.film); if (this.snag) { /* 草木枯死的地方：没有绿苔和路缝里的草，路面发黑 */ this.g = this.g * .1 | 0; if (sty.startsWith('road')) this.c = this.c.map((v, i) => v * .5 + [6, 7, 5][i]) as [number, number, number]; } return this;
  }
  /** 接着画的是字：颜色照当前材质，本来会发光的接着发光。返回的函数换回原来的材质 */
  type(): () => void { const { sty, S, l, k } = this, glow = sty === 'lamp' || sty === 'glow' || sty === 'seam' || sty === 'post', sign = sty === 'sign'; this.sty = 'text'; this.S = SI.text; if (!glow && !sign) this.l = 0; this.k = sign ? 255 : 0; this.stale = true; return () => { this.sty = sty; this.S = S; this.l = l; this.k = k; this.stale = true; }; }
  /** 材质表，nk 是一共几种；stale：换过材质，还没记进表里 */ private K: Uint8Array[] = []; private nk = 0; private stale = true;
  private entry() { const i = this.nk++, o = (i & (1 << TBIT) - 1) * TB; if (!o) this.K.push(TABS.pop() ?? new Uint8Array(TB << TBIT)); const k = this.K[i >> TBIT], c = this.c; k[o] = this.L; k[o + 1] = this.S; k[o + 2] = this.seed; k[o + 3] = c[0]; k[o + 4] = c[1]; k[o + 5] = c[2]; k[o + 6] = this.w; k[o + 7] = this.g; k[o + 8] = this.k; k[o + 9] = this.l; k[o + 10] = this.m; this.stale = false; }
  v(s: number, y: number, t: number, nx: number, ny: number, nz: number, u: number, v: number, ao = 1): number {
    const i = this.n++, q = i & MASK; if (!q) { this.P.push(this.p = POS.pop() ?? new Float32Array(PG * 3)); if (!this.bare) this.A.push(this.t = newAtt()); } const { o, X, Y, Z, p } = this, x = o[0] + X[0] * s + Y[0] * y + Z[0] * t, z = o[2] + X[2] * s + Y[2] * y + Z[2] * t;
    p[q * 3] = x; p[q * 3 + 1] = o[1] + X[1] * s + Y[1] * y + Z[1] * t - (x * x + z * z) / 12742000; p[q * 3 + 2] = z; if (this.bare) return i; if (this.stale) this.entry(); const { nor, uv, mt } = this.t, j = q * 4;
    nor[j] = Math.round((X[0] * nx + Y[0] * ny + Z[0] * nz) * 127); nor[j + 1] = Math.round((X[1] * nx + Y[1] * ny + Z[1] * nz) * 127); nor[j + 2] = Math.round((X[2] * nx + Y[2] * ny + Z[2] * nz) * 127);
    // 贴图坐标存成 16 位整数，倍率放在法线的第四个分量里
    u = fu(u); v = fu(v); const eu = scale(u), ev = scale(v); uv[q * 2] = Math.max(-32767, Math.min(32767, Math.round(u * 2 ** eu))); uv[q * 2 + 1] = Math.max(-32767, Math.min(32767, Math.round(v * 2 ** ev))); nor[j + 3] = eu - 2 + (ev - 2) * 11;
    mt[q] = (this.nk - 1) * 256 + b8(ao); return i;
  }
  tri(a: number, b: number, c: number) { const q = this.ni / 3 & MASK; if (!q) this.I.push(this.x = IDX.pop() ?? new Uint32Array(PG * 3)); this.ni += 3; const x = this.x; x[q * 3] = a; x[q * 3 + 1] = b; x[q * 3 + 2] = c; }
  /** 竖直墙面，(s0,t0)→(s1,t1) 沿外轮廓前进，外侧在右手边。u 从墙的一端起按整数开间对齐。 */
  wall(s0: number, t0: number, s1: number, t1: number, y0: number, y1: number, o: { u0?: number; u1?: number; v0?: number; ao0?: number; ao1?: number } = {}) {
    if (y1 - y0 < .01) return; const dx = s1 - s0, dz = t1 - t0, L = Math.hypot(dx, dz); if (L < .01) return; const nx = dz / L, nz = -dx / L, bay = STY[this.sty].bay, U = o.u1 !== undefined ? o.u1 : Math.max(1, Math.round(L / bay)) * bay, u0 = o.u0 ?? 0, v0 = o.v0 ?? y0, a0 = o.ao0 ?? this.aoLo, a1 = o.ao1 ?? 1;
    const A = this.v(s0, y0, t0, nx, 0, nz, U, v0, a0), B = this.v(s1, y0, t1, nx, 0, nz, u0, v0, a0), C = this.v(s1, y1, t1, nx, 0, nz, u0, v0 + y1 - y0, a1), D = this.v(s0, y1, t0, nx, 0, nz, U, v0 + y1 - y0, a1); this.tri(A, C, B); this.tri(A, D, C);
  }
  /** 任意四边形；正反面由给定法线决定 */
  quad(p: number[][], n: number[], uv: number[][], ao: number | number[] = 1) {
    const k = p.map((q, i) => this.v(q[0], q[1], q[2], n[0], n[1], n[2], uv[i][0], uv[i][1], typeof ao === 'number' ? ao : ao[i])), a = p[0], b = p[1], c = p[2], d = p[3], e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    if ((e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2] >= 0) { this.tri(k[0], k[1], k[2]); this.tri(k[0], k[2], k[3]); } else { this.tri(k[0], k[2], k[1]); this.tri(k[0], k[3], k[2]); }
  }
  /** 水平矩形（朝上；down 时朝下） */
  flat(s0: number, t0: number, s1: number, t1: number, y: number, ao = 1, down = false) { const n = down ? -1 : 1, A = this.v(s0, y, t0, 0, n, 0, s0, -t0, ao), B = this.v(s1, y, t0, 0, n, 0, s1, -t0, ao), C = this.v(s1, y, t1, 0, n, 0, s1, -t1, ao), D = this.v(s0, y, t1, 0, n, 0, s0, -t1, ao); if (down) { this.tri(A, B, C); this.tri(A, C, D); } else { this.tri(A, C, B); this.tri(A, D, C); } }
  /** 长方体；bottom 画底面 */
  box(s: number, y0: number, t: number, a: number, y1: number, b: number, o: { bottom?: boolean; ao?: number; top?: boolean } = {}) { const q = { ao0: o.ao ?? .85, ao1: 1, v0: 0 }; this.wall(s - a, t - b, s + a, t - b, y0, y1, { ...q, u1: a * 2 }); this.wall(s + a, t - b, s + a, t + b, y0, y1, { ...q, u1: b * 2 }); this.wall(s + a, t + b, s - a, t + b, y0, y1, { ...q, u1: a * 2 }); this.wall(s - a, t + b, s - a, t - b, y0, y1, { ...q, u1: b * 2 }); if (o.top !== false) this.flat(s - a, t - b, s + a, t + b, y1); if (o.bottom) this.flat(s - a, t - b, s + a, t + b, y0, .6, true); }
  /** 沿任意水平方向摆的小盒子（中心 s,t，方向 dx,dz，半长 a、高 h、半深 c） */
  frameBox(s: number, y: number, t: number, dx: number, dz: number, a: number, h: number, c: number, bottom = false) { const p = (i: number, j: number): P => [s + dx * a * i - dz * c * j, t + dz * a * i + dx * c * j], q = [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)]; for (let k = 0; k < 4; k++) { const m = q[k], n = q[(k + 1) % 4]; this.wall(m[0], m[1], n[0], n[1], y, y + h, { u1: Math.hypot(n[0] - m[0], n[1] - m[1]), v0: 0, ao0: .85 }); } this.cap(q, y + h); if (bottom) this.poly(q.map(e => [e[0], y, e[1]]), [0, -1, 0]); }
  /** 凸多边形顶面 */
  cap(p: P[], y: number, ao = 1, dy?: (s: number, t: number) => number) { const f = this.n; for (const [s, t] of p) this.v(s, y + (dy?.(s, t) ?? 0), t, 0, 1, 0, s, -t, ao); for (let i = 1; i < p.length - 1; i++) this.tri(f, f + i + 1, f + i); }
  /** 上下两个同边数多边形之间的放样墙面；窗格按底边的开间数对齐，收分时窗格随之变窄 */
  loft(p: P[], q: P[], y0: number, y1: number, o: { v0?: number; ao0?: number; ao1?: number; flat?: boolean } = {}) {
    if (y1 - y0 < .01) return; const bay = STY[this.sty].bay, H = y1 - y0, v0 = o.v0 ?? y0, a0 = o.ao0 ?? this.aoLo, a1 = o.ao1 ?? 1; for (let k = 0; k < p.length; k++) { const a = p[k], b = p[(k + 1) % p.length], c = q[(k + 1) % p.length], d = q[k], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), L1 = Math.hypot(c[0] - d[0], c[1] - d[1]); if (L < .01 && L1 < .01) continue; const ex = L > .01 ? dx / L : (c[0] - d[0]) / L1, ez = L > .01 ? dz / L : (c[1] - d[1]) / L1, nx = ez, nz = -ex, sl = (((a[0] + b[0]) - (c[0] + d[0])) * nx + ((a[1] + b[1]) - (c[1] + d[1])) * nz) / 2 / H, n = 1 / Math.hypot(1, sl), U = o.flat ? L : Math.max(1, Math.round(Math.max(L, L1) / bay)) * bay;
      const A = this.v(a[0], y0, a[1], nx * n, sl * n, nz * n, U, v0, a0), B = this.v(b[0], y0, b[1], nx * n, sl * n, nz * n, 0, v0, a0), D = this.v(c[0], y1, c[1], nx * n, sl * n, nz * n, 0, v0 + H, a1), E = this.v(d[0], y1, d[1], nx * n, sl * n, nz * n, U, v0 + H, a1); this.tri(A, D, B); this.tri(A, E, D); }
  }
  /** 空间凸多边形，逆时针为正面 */
  poly(p: number[][], nn?: number[]) { let n = nn; if (!n) { n = [0, 0, 0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(v => v / l); } const f = this.n, up = Math.abs(n[1]) > .6; for (const q of p) this.v(q[0], q[1], q[2], n[0], n[1], n[2], up ? q[0] : q[0] * n[2] - q[2] * n[0], up ? -q[2] : q[1]); for (let i = 1; i < p.length - 1; i++) this.tri(f, f + i, f + i + 1); }
  /** 沿折线的圆管，半径逐点变化：管线、触须、肉索 */
  limb(pts: number[][], rad: number[], n: number, cap = false) {
    let R = [0, 0, 0], v = 0; const f = this.n, K = pts.length; for (let i = 0; i < K; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(K - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, e = d.map(q => q / l); if (!i) { R = Math.abs(e[1]) > .9 ? [1, 0, 0] : [-e[2], 0, e[0]]; } const k = R[0] * e[0] + R[1] * e[1] + R[2] * e[2]; R = [R[0] - e[0] * k, R[1] - e[1] * k, R[2] - e[2] * k]; const rl = Math.hypot(R[0], R[1], R[2]) || 1; R = R.map(q => q / rl); const S = [e[1] * R[2] - e[2] * R[1], e[2] * R[0] - e[0] * R[2], e[0] * R[1] - e[1] * R[0]]; if (i) v += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
      for (let j = 0; j <= n; j++) { const t = j / n * 6.28318, c = Math.cos(t), s = Math.sin(t), nx = R[0] * c + S[0] * s, ny = R[1] * c + S[1] * s, nz = R[2] * c + S[2] * s; this.v(pts[i][0] + nx * rad[i], pts[i][1] + ny * rad[i], pts[i][2] + nz * rad[i], nx, ny, nz, j / n * 6.28 * Math.max(...rad), v, .92); } }
    for (let i = 0; i < K - 1; i++) for (let j = 0; j < n; j++) { const a = f + i * (n + 1) + j, b = a + n + 1; this.tri(a, a + 1, b + 1); this.tri(a, b + 1, b); }
    if (cap) for (const i of [0, K - 1]) if (rad[i] > .05) { const a = pts[i], b = pts[i ? K - 2 : 1], d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, e = d.map(v => v / l), X = Math.abs(e[1]) > .9 ? [1, 0, 0] : [-e[2], 0, e[0]], k0 = X[0] * e[0] + X[2] * e[2], Y = X.map((v, j) => v - e[j] * k0), yl = Math.hypot(Y[0], Y[1], Y[2]) || 1, U = Y.map(v => v / yl), W = [e[1] * U[2] - e[2] * U[1], e[2] * U[0] - e[0] * U[2], e[0] * U[1] - e[1] * U[0]]; this.poly(Array.from({ length: n }, (_, j) => { const t = j / n * 6.28318, c = Math.cos(t) * rad[i], s = Math.sin(t) * rad[i]; return [a[0] + U[0] * c + W[0] * s, a[1] + U[1] * c + W[1] * s, a[2] + U[2] * c + W[2] * s]; }), e); }
  }
  /** 正多边形柱、锥台 */
  tube(s: number, y0: number, t: number, r0: number, y1: number, r1: number, n: number, cap = true) {
    const f = this.n, sl = (r0 - r1) / Math.max(.01, y1 - y0), k = 1 / Math.hypot(1, sl), C = Math.PI * 2 * Math.max(r0, r1); for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, c = Math.cos(a), d = Math.sin(a); this.v(s + c * r0, y0, t + d * r0, c * k, sl * k, d * k, (1 - i / n) * C, y0, .8); this.v(s + c * r1, y1, t + d * r1, c * k, sl * k, d * k, (1 - i / n) * C, y1); }
    for (let i = 0; i < n; i++) { const a = f + i * 2; this.tri(a, a + 1, a + 3); this.tri(a, a + 3, a + 2); }
    if (cap && r1 > .02) { const p: P[] = []; for (let i = 0; i < n; i++) { const a = i / n * 6.28318; p.push([s + Math.cos(a) * r1, t + Math.sin(a) * r1]); } this.cap(p, y1); }
  }
  /** 从 p 到 q 的方截面杆件（管线、钢筋、栏杆、横梁） */
  bar(p: number[], q: number[], w: number, h = w) {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(d[0], d[1], d[2]) || 1, e = d.map(v => v / L), up = Math.abs(e[1]) > .95 ? [1, 0, 0] : [0, 1, 0]; let r = [e[1] * up[2] - e[2] * up[1], e[2] * up[0] - e[0] * up[2], e[0] * up[1] - e[1] * up[0]]; const rl = Math.hypot(r[0], r[1], r[2]) || 1; r = r.map(v => v / rl); const u = [r[1] * e[2] - r[2] * e[1], r[2] * e[0] - r[0] * e[2], r[0] * e[1] - r[1] * e[0]];
    const at = (b: number[], i: number, j: number) => [b[0] + r[0] * w * i / 2 + u[0] * h * j / 2, b[1] + r[1] * w * i / 2 + u[1] * h * j / 2, b[2] + r[2] * w * i / 2 + u[2] * h * j / 2];
    for (const [i0, j0, i1, j1, n] of [[-1, 1, 1, 1, u], [1, 1, 1, -1, r], [1, -1, -1, -1, u.map(v => -v)], [-1, -1, -1, 1, r.map(v => -v)]] as [number, number, number, number, number[]][]) this.quad([at(p, i0, j0), at(p, i1, j1), at(q, i1, j1), at(q, i0, j0)], n, [[0, 0], [w, 0], [w, L], [0, L]], .95);
  }
  /** 离区块中心最远处的距离平方，和最高点 */
  reach(): { r: number; top: number } { let r = 0, top = 0; for (let g = 0, k = this.n; k > 0; g++, k -= PG) { const p = this.P[g], e = Math.min(k, PG) * 3; for (let i = 0; i < e; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (y > top) top = y; const d = x * x + y * y + z * z; if (d > r) r = d; } } return { r, top }; }
  /** 三角形按大小分成 PART 那几档，大的排前面，档内次序不变。近处的区块里不到 0.3 平方米的三角形占七八成，面积只占百分之几：深度预绘只画大的，离远了小的整档不画 */
  private sorted<T extends Uint32Array | Uint16Array>(I: T): { idx: T; end: number[] } {
    const N = I.length / 3, at = new Uint8Array(N), n = PART.map(() => 0), P = this.P, v = (i: number, c: number) => P[Math.floor(i / PG)][i % PG * 3 + c]; n.push(0);
    for (let t = 0; t < N; t++) { const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2], x = v(a, 0), y = v(a, 1), z = v(a, 2), ux = v(b, 0) - x, uy = v(b, 1) - y, uz = v(b, 2) - z, vx = v(c, 0) - x, vy = v(c, 1) - y, vz = v(c, 2) - z, A = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; let k = 0; while (k < PART.length && A < PART[k]) k++; at[t] = k; n[k]++; }
    const o = n.map((_, k) => n.slice(0, k).reduce((p, q) => p + q, 0) * 3), idx = new (I.constructor as new (n: number) => T)(I.length); for (let t = 0; t < N; t++) { const k = at[t], e = o[k]; idx[e] = I[t * 3]; idx[e + 1] = I[t * 3 + 1]; idx[e + 2] = I[t * 3 + 2]; o[k] = e + 3; }
    return { idx, end: o };
  }
  private indices(): Uint32Array | Uint16Array { const o = this.n > 65535 ? new Uint32Array(this.ni) : new Uint16Array(this.ni); this.I.forEach((x, g) => o.set(this.ni - g * PG * 3 < PG * 3 ? x.subarray(0, this.ni - g * PG * 3) : x, g * PG * 3)); return o; }
  /** 压成显卡直接能读的格式，每个顶点 28 字节。坐标精度是区块半径的三万分之一：街道级 3 毫米，8 公里级 9 厘米（只在 7 公里以外显示）。不加余量位，深度预绘和投影才能直接用同一份坐标 */
  done(): Geo & { pos: Int16Array }; done(split: boolean, fine: boolean): Geo; done(split = false, fine = false): Geo {
    this.shut();
    // 抄完一项就归还这一项的工作页：成品和工作页不会整份同时占着
    const k = this.n, all0 = this.indices(); back(IDX, this.I); const part = split ? this.sorted(all0) : undefined, idx = part ? part.idx : all0; if (part) release(all0); const q = pack(this.P, k, undefined, fine); back(POS, this.P); const A = this.A; this.A = []; const all = <T extends Int8Array | Int16Array>(o: T, s: number, f: (a: Att) => T, pool: T[]): T => { A.forEach((a, g) => o.set((k - g * PG < PG ? f(a).subarray(0, (k - g * PG) * s) : f(a)) as never, g * PG * s)); back(pool, A.map(f)); return o; };
    return { ...q, nor: all(new Int8Array(k * 4), 4, a => a.nor, NOR), uv: all(new Int16Array(k * 2), 2, a => a.uv, UVS), ...this.spread(A), idx, part: part?.end };
  }
  /** 把材质编号摊成每个顶点自己的三组参数 */
  private spread(A: Att[]) {
    const n = this.n, a0 = new Uint8Array(n * 4), a1 = new Uint8Array(n * 4), a2 = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const t = A[i >> BIT].mt[i & MASK], e = t >>> 8, k = this.K[e >> TBIT], o = (e & (1 << TBIT) - 1) * TB, j = i * 4; a0[j] = k[o]; a0[j + 1] = k[o + 1]; a0[j + 2] = k[o + 2]; a0[j + 3] = t & 255; a1[j] = k[o + 3]; a1[j + 1] = k[o + 4]; a1[j + 2] = k[o + 5]; a1[j + 3] = k[o + 6]; a2[j] = k[o + 7]; a2[j + 1] = k[o + 8]; a2[j + 2] = k[o + 9]; a2[j + 3] = k[o + 10]; }
    back(MTS, A.map(a => a.mt)); return { a0, a1, a2 };
  }
  /** 只要外形：投影用。位置相同的顶点合成一个，去掉压扁的三角形 */
  outline(): Shell {
    const N = this.n; let H = 1024; while (H < N * 2) H *= 2; const B = tmp(H * 4 + N * 12), at = new Int32Array(B, 0, H).fill(-1), to = new Uint32Array(B, H * 4, N), q = pack(this.P, N, new Int16Array(B, H * 4 + N * 4, N * 4)), pos = q.pos as Int16Array, { sx, sy } = q; let m = 0;
    for (let i = 0; i < N; i++) { const a = pos[i * 4], b = pos[i * 4 + 1], c = pos[i * 4 + 2]; let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791); h = (h ^ h >>> 15) & H - 1; let j; while ((j = at[h]) >= 0 && (pos[j * 4] !== a || pos[j * 4 + 1] !== b || pos[j * 4 + 2] !== c)) h = h + 1 & H - 1; if (j < 0) { at[h] = j = m++; pos[j * 4] = a; pos[j * 4 + 1] = b; pos[j * 4 + 2] = c; pos[j * 4 + 3] = 0; } to[i] = j; }
    let n = 0; const each = (f: (a: number, b: number, c: number) => void) => { for (let i = 0; i < this.ni; i += 3) { const x = this.I[i / 3 >> BIT], q = (i / 3 & MASK) * 3, a = to[x[q]], b = to[x[q + 1]], c = to[x[q + 2]]; if (a !== b && b !== c && a !== c) f(a, b, c); } };
    each(() => { n += 3; }); const idx = m > 65535 ? new Uint32Array(n) : new Uint16Array(n); n = 0; each((a, b, c) => { idx[n++] = a; idx[n++] = b; idx[n++] = c; }); return { pos: pos.slice(0, m * 4), sx, sy, idx };
  }
}
/** 竖直半径超过这么多米，量化的一档就超过 6 毫米 */
const COARSE = 200;
/** 贴图坐标的倍率：数值小的多留几位小数 */
const scale = (v: number) => { const a = Math.abs(v); return a < 7.99 ? 12 : Math.max(2, 14 - Math.floor(Math.log2(a * 1.00004))); };
/** 坐标量化。sx 是水平两轴的半径，sy 是竖直半径，画的时候乘回来。
 * fine：近处的区块。里面有高楼时一档太粗（一千三百米的塔是 4 厘米），铺装、镶边、标线这些只差一两厘米的面会落到同一层上闪，这种区块不量化，每个顶点多 4 字节 */
function pack(P: Float32Array[], n: number, into?: Int16Array, fine = false): { pos: Int16Array | Float32Array; sx: number; sy: number } {
  let sx = 1, sy = 1; for (let g = 0; g * PG < n; g++) { const p = P[g], e = Math.min(PG, n - g * PG) * 3; for (let i = 0; i < e; i += 3) { sx = Math.max(sx, Math.abs(p[i]), Math.abs(p[i + 2])); sy = Math.max(sy, Math.abs(p[i + 1])); } }
  if (fine && sy > COARSE) { const pos = new Float32Array(n * 3); for (let g = 0; g * PG < n; g++) pos.set(P[g].subarray(0, Math.min(PG, n - g * PG) * 3), g * PG * 3); return { pos, sx: 1, sy: 1 }; }
  const pos = into ?? new Int16Array(n * 4), kx = 32767 / sx, ky = 32767 / sy; for (let g = 0; g * PG < n; g++) { const p = P[g], e = Math.min(PG, n - g * PG); for (let i = 0, o = g * PG * 4; i < e; i++, o += 4) { pos[o] = Math.round(p[i * 3] * kx); pos[o + 1] = Math.round(p[i * 3 + 1] * ky); pos[o + 2] = Math.round(p[i * 3 + 2] * kx); pos[o + 3] = 0; } }
  return { pos, sx, sy };
}
/** 还原坐标和贴图坐标，检查和测试用 */
export const unpack = (g: Shell & { uv?: Int16Array; nor?: Int8Array }) => { const w = g.pos instanceof Float32Array ? 3 : 4, u = w === 3 ? 1 : 32767, n = g.pos.length / w, pos = new Float32Array(n * 3), uv = new Float32Array(g.uv ? n * 2 : 0); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) pos[i * 3 + j] = g.pos[i * w + j] / u * (j === 1 ? g.sy : g.sx); if (g.uv && g.nor) { const c = g.nor[i * 4 + 3]; uv[i * 2] = g.uv[i * 2] / 2 ** (c % 11 + 2); uv[i * 2 + 1] = g.uv[i * 2 + 1] / 2 ** ((c / 11 | 0) + 2); } } return { pos, uv }; };
export const buffers = (g: object): Transferable[] => Object.values(g).filter(a => ArrayBuffer.isView(a)).map(a => (a as Uint8Array).buffer as ArrayBuffer);
