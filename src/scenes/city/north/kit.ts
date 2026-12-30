// 北郊场地共用的构件：原木、木屋、栅栏、帐篷、沙袋、车辆、塔吊、烂尾楼。尺寸按真人算，单位米。细节档 lod：1 远、2 近、3 街道。
import { mix, noise2, rng } from '../../../shared/noise.ts';
import { M, PAL, jit, pick, type Bld, type RGB, type Street } from '../city.ts';
import type { Mesh } from '../mesh.ts';
import { C as MC, mx } from '../pal.ts';
import type { Area, Item } from '../places.ts';
import type { P } from '../poly.ts';
import { shrub, tree } from '../roads.ts';
import type { Layer, StyName } from '../styles.ts';

export type GY = (x: number, z: number) => number;
export interface Era { blds: Bld[]; streets: Street[]; areas: Area[]; items: Item[] }
export const jig = (c: RGB, v: number): RGB => [Math.min(.98, c[0] * v), Math.min(.98, c[1] * v), Math.min(.98, c[2] * v)];
const { soil, canvas, graphite, sand, rust, alloy, concrete, ceramic, olive, straw, asphalt, vaultBlue } = MC;
export const T = {
  log: mx(soil, canvas, .34, .96), old: mx(soil, concrete, .42, .92), cut: mx(sand, canvas, .4, 1.12), char: mx(graphite, soil, .22, .66), plank: mx(soil, canvas, .5, 1), stone: mx(concrete, graphite, .2, .95), dark: [.035, .038, .04] as RGB, glass: [.06, .075, .085] as RGB,
  steel: mx(alloy, graphite, .35), iron: mx(graphite, rust, .3), rust: mx(rust, graphite, .28), tin: mx(alloy, concrete, .3, .95), tarp: mx(olive, graphite, .35), khaki: mx(sand, olive, .35, .92), bag: mx(sand, canvas, .4, .92), dirt: mx(sand, asphalt, .32, .7), mud: mx(soil, asphalt, .35, .86), conc: mx(concrete, alloy, .1), white: mx(ceramic, concrete, .22), olive: mx(olive, graphite, .3, .95), grass: mx(olive, straw, .22, .92), tire: jig(graphite, .5), red: mx(rust, ceramic, .08, 1.2), blue: mx(vaultBlue, ceramic, .15), hay: mx(straw, sand, .3, 1.1), gravel: mx(concrete, sand, .22, .92), warm: [1, .82, .56] as RGB,
};

/** 画笔：原点 (x, z)、朝向 a。s 沿朝向，t 在它右手边（俯视顺时针 90 度），y 从地面算起 */
export class Pen {
  readonly y: number;
  constructor(readonly m: Mesh, readonly lf: Mesh | undefined, readonly lod: number, readonly gy: GY, readonly x: number, readonly z: number, readonly a: number, y?: number) { this.y = y ?? gy(x, z); }
  /** 把网格的局部坐标系设到这里 */
  f(dy = 0): Mesh { this.m.frame(this.x, this.y + dy, this.z, Math.cos(this.a), Math.sin(this.a)); this.m.aoLo = .7; return this.m; }
  w(s: number, t: number): P { const c = Math.cos(this.a), d = Math.sin(this.a); return [this.x + c * s - d * t, this.z + d * s + c * t]; }
  /** 子画笔；flat 为真时沿用本处标高 */
  at(s: number, t: number, da = 0, flat = false, dy = 0): Pen { const p = this.w(s, t); return new Pen(this.m, this.lf, this.lod, this.gy, p[0], p[1], this.a + da, flat ? this.y + dy : undefined); }
  /** (s, t) 处地面相对本处的高差 */
  h(s: number, t: number) { const p = this.w(s, t); return this.gy(p[0], p[1]) - this.y; }
}
/** 把多边形的边弄毛：每隔几米取一点，按噪声往里外挪 k 米，再整体往外推 out 米 */
function rough(p: P[], k: number, out: number, seed: number): P[] {
  let A = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; A += a[0] * b[1] - b[0] * a[1]; } const w = Math.sign(A) || 1, q: P[] = [];
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.max(1, Math.min(40, Math.round(L / 3.2))), nx = (b[1] - a[1]) / L * w, nz = -(b[0] - a[0]) / L * w; for (let j = 0; j < n; j++) { const s = a[0] + (b[0] - a[0]) * j / n, t = a[1] + (b[1] - a[1]) * j / n, d = out + k * (noise2(s / 4.3 + seed * 7, t / 4.3, 29) + .6 * noise2(s / 1.7, t / 1.7 + seed, 30)); q.push([s + nx * d, t + nz * d]); } }
  return q;
}
/** Site.put 登记的一件。几万件共用一个类，每件只记位置和画法，省线程内存 */
class Part implements Item {
  lamps?: Item['lamps'];
  constructor(readonly x: number, readonly z: number, readonly r: number, readonly min: number, readonly max: number | undefined, readonly a: number, readonly f: (p: Pen) => void) {}
  build(m: Mesh, y: number, lod: number, gy: GY, lf?: Mesh) { this.f(new Pen(m, lf, lod, gy, this.x, this.z, this.a, y)); }
}
/** 场地作者：把构件登记进这一章的场景 */
export class Site {
  constructor(readonly e: Era, readonly o: P, readonly a = 0) {}
  w(s: number, t: number): P { const c = Math.cos(this.a), d = Math.sin(this.a); return [this.o[0] + c * s - d * t, this.o[1] + d * s + c * t]; }
  put(s: number, t: number, da: number, r: number, min: number, f: (p: Pen) => void, max?: number) { const q = this.w(s, t); this.e.items.push(new Part(q[0], q[1], r, min, max, this.a + da, f)); }
  /** 地面色块。边缘按噪声弄毛；a 小于 .9 的当作土和碎石，外面再加一圈淡的过渡 */
  area(p: P[], c: RGB, a?: number, rows?: { u: P; s: number; c: RGB }) {
    if (!rows) { const soft = (a ?? 1) < .9, k = soft ? 1.3 : .3; if (soft) this.patch(rough(p, 2.6, 1.6, 5), c, a! * .42); return this.patch(rough(p, k, 0, 1), c, a); }
    this.patch(p, c, a, rows);
  }
  private patch(p: P[], c: RGB, a?: number, rows?: { u: P; s: number; c: RGB }) {
    const q = p.map(v => this.w(v[0], v[1])), k = Math.cos(this.a), d = Math.sin(this.a);
    this.e.areas.push({ p: q, c, a, rows: rows && { u: [rows.u[0] * k - rows.u[1] * d, rows.u[0] * d + rows.u[1] * k], s: rows.s, c: rows.c, o: q[0] } });
  }
  /** 不规则的圆块 */
  spot(s: number, t: number, r: number, c: RGB, a = .8, k = .28, seed = 1, sq = 1) {
    const n = Math.max(12, Math.min(34, Math.round(r * 1.8)));
    for (const [g, h] of r > 12 ? [[1.22, .13], [1.12, .16], [1.01, .18], [.9, .2], [.78, .22], [.64, .25]] : r > 2.4 ? [[1.12, .3], [.92, .42], [.68, .5]] : [[1.08, .45], [.8, .7]]) this.patch(Array.from({ length: n }, (_, i) => { const w = i / n * 6.28318, q = r * g * (1 + k * noise2(Math.cos(w) * 1.4 + seed * 3.1, Math.sin(w) * 1.4 + s * .13, 27)); return [s + Math.cos(w) * q, t + Math.sin(w) * q * sq] as P; }), c, a * h);
  }
  street(p: P[], hw: number, cls: number, o: Partial<Street> = {}) { const q = p.map(v => this.w(v[0], v[1])); this.e.streets.push({ p: q, hw, cls, seed: Math.abs(Math.round(q[0][0] * 7 + q[0][1])), ruin: 0, ...o } as Street); }
  bld(s: number, t: number, a: number, b: number, h: number, m: number, sty: StyName, mat: Layer, tint: RGB, o: Partial<Bld> = {}, da = 0) {
    const q = this.w(s, t), k = this.a + da;
    this.e.blds.push({ x: q[0], z: q[1], ux: Math.cos(k), uz: Math.sin(k), a, b, h, m, sty, mat, tint, roof: 'concrete', rtint: mx(concrete, soil, .15), seed: Math.abs(Math.round(q[0] * 13 + q[1] * 7)) & 65535, keep: 1, lean: 0, dir: 0, lit: 0, hive: 0, wear: .7, green: .2, soot: .1, ...o } as Bld);
  }
}
/** 平滑的闭合折线 */
/** 楼上的画笔：把某一层楼板当地面 */
export const up = (p: Pen, dy: number) => new Pen(p.m, p.lf, p.lod, () => p.y + dy, p.x, p.z, p.a, p.y + dy);
export const ring = (n: number, a: number, b: number, k = .1, seed = 1): P[] => Array.from({ length: n }, (_, i) => { const w = i / n * 6.28318, q = 1 + k * noise2(Math.cos(w) * 1.5 + seed * 5, Math.sin(w) * 1.5, 19); return [Math.cos(w) * a * q, Math.sin(w) * b * q]; });
/** 沿折线每隔 step 走一步：位置、方向、序号 */
export function walk(p: P[], step: number, f: (x: number, z: number, a: number, i: number) => void, from = 0) {
  let d = from, i = 0;
  for (let k = 0; k < p.length - 1; k++) { const a = p[k], b = p[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.atan2(b[1] - a[1], b[0] - a[0]); while (d <= l) { f(mix(a[0], b[0], d / l), mix(a[1], b[1], d / l), w, i++); d += step; } d -= l; }
}

/** 凸多边形面片，按给定法线自动定正反 */
export function face(m: Mesh, p: number[][], n: number[]) { const q = [0, 0, 0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; q[0] += (a[1] - b[1]) * (a[2] + b[2]); q[1] += (a[2] - b[2]) * (a[0] + b[0]); q[2] += (a[0] - b[0]) * (a[1] + b[1]); } m.poly(q[0] * n[0] + q[1] * n[1] + q[2] * n[2] < 0 ? p.slice().reverse() : p, n); }
/** 占地登记：摆东西前查重 */
export class Occ {
  /** 按 16 米一格存放，查一处只看附近几格；一座城有几万个占位，逐个比会慢到以秒计 */ private g = new Map<number, number[]>(); /** 登记了多少个 */ size = 0;
  private each(s: number, t: number, r: number, f: (k: number) => boolean): boolean { const i1 = Math.floor((s + r) / 16), j1 = Math.floor((t + r) / 16); for (let i = Math.floor((s - r) / 16); i <= i1; i++) for (let j = Math.floor((t - r) / 16); j <= j1; j++) if (f(i * 1048576 + j)) return true; return false; }
  free(s: number, t: number, r: number) { return !this.each(s, t, r, k => { const q = this.g.get(k); if (q) for (let n = 0; n < q.length; n += 3) if (Math.hypot(q[n] - s, q[n + 1] - t) < q[n + 2] + r) return true; return false; }); }
  take(s: number, t: number, r: number) { if (!this.free(s, t, r)) return false; this.add(s, t, r); return true; }
  add(s: number, t: number, r: number) { this.size++; this.each(s, t, Math.max(0, r), k => { const q = this.g.get(k); if (q) q.push(s, t, r); else this.g.set(k, [s, t, r]); return false; }); }
  /** 长条形占地：沿 a 方向半长 w、半宽 d；放得下就登记 */ bar(s: number, t: number, a: number, w: number, d: number, gap = .4) { const n = Math.max(1, Math.ceil(w / d)), q = Array.from({ length: n * 2 + 1 }, (_, i) => { const k = (i / n - 1) * Math.max(0, w - d * .7); return [s + Math.cos(a) * k, t + Math.sin(a) * k]; }); if (!q.every(c => this.free(c[0], c[1], d + gap))) return false; for (const c of q) this.add(c[0], c[1], d); return true; } line(p: P[], hw: number) { walk(p, hw, (s, t) => this.add(s, t, hw)); } }
/** 灌木和草丛：在 (s, t) 半径 R 里撒 n 棵 */
export function bushes(S: Site, s: number, t: number, R: number, n: number, seed = 1, grass = .5, size = 1) { S.put(s, t, 0, R + 1, 2, p => { if (!p.lf) return; const r = rng(seed * 37 + 11), N = p.lod > 2 ? n : n * .5; for (let i = 0; i < N; i++) { const a = r() * 6.283, d = R * Math.sqrt(r()), q = p.w(Math.cos(a) * d, Math.sin(a) * d), g = r() < grass; shrub(p.lf, q[0], p.gy(q[0], q[1]), q[1], (g ? .5 + r() * .5 : .8 + r() * 1.1) * size, r, g); } }); }
/** 树：h 高；用城区的树模型 */
export function trees(S: Site, pts: [number, number, number][], seed = 1) { pts.forEach(([s, t, h], i) => S.put(s, t, 0, h * .5, 1, p => tree(p.m, p.lf, p.x, p.y, p.z, h, rng(seed * 91 + i), p.lod))); }
/** 树桩 */
export function stump(p: Pen, r = .24, seed = 1) { const m = p.f(); m.mat('plain', 'bark', T.log, { seed, wear: .8, green: .2 }); m.tube(0, -.3, 0, r * 1.35, .1, r * 1.05, 8, false); m.tube(0, .1, 0, r * 1.05, .42, r, 8, false); m.mat('plain', 'bark', T.cut, { seed, wear: .4 }); m.cap(Array.from({ length: 8 }, (_, i) => [Math.cos(i * .7854) * r, Math.sin(i * .7854) * r] as P), .42, 1, (s, t) => s * .12 * Math.sin(seed) + t * .1); }

// ───────── 小件 ─────────
/** 原木：两端露出浅色的断面 */
export function log(m: Mesh, a: number[], b: number[], r: number, n: number, c: RGB = T.log, seed = 1, cut = true) {
  m.mat('plain', 'bark', c, { seed, wear: .7 }); if (m.far) { m.limb([a, b], [r, r * .9], 4, cut); return; } m.limb([a, b], [r, r * .9], n); if (!cut || n < 5) return;
  m.mat('plain', 'bark', T.cut, { seed, wear: .3 }); const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, e = d.map(v => v / l);
  m.limb([a.map((v, i) => v - e[i] * .012), a], [r * .9, r * .9], n, true); m.limb([b, b.map((v, i) => v + e[i] * .012)], [r * .8, r * .8], n, true);
}
/** 横放的半根原木：只做朝外的半面，墙体用。N 是朝外的水平法线 */
function halfLog(m: Mesh, a: number[], b: number[], R: number, nx: number, nz: number, c: RGB, seed: number) {
  const A = [1.571, .785, 0, -.785, -1.571], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, at = (p: number[], w: number, e = 0) => [p[0] + nx * Math.cos(w) * R + dx / l * e, p[1] + Math.sin(w) * R, p[2] + nz * Math.cos(w) * R + dz / l * e]; m.mat('plain', 'bark', c, { seed, wear: .7 });
  for (let i = 0; i < 4; i++) { const w = (A[i] + A[i + 1]) / 2; m.quad([at(a, A[i]), at(b, A[i]), at(b, A[i + 1]), at(a, A[i + 1])], [nx * Math.cos(w), Math.sin(w), nz * Math.cos(w)], [[0, i * .1], [l, i * .1], [l, i * .1 + .1], [0, i * .1 + .1]], w < 0 ? .72 : 1); }
  m.quad([at(a, A[0]), at(b, A[0]), at(b, A[4]), at(a, A[4])], [-nx, 0, -nz], [[0, 0], [l, 0], [l, .2], [0, .2]], .7); m.mat('plain', 'bark', T.cut, { seed, wear: .4 }); for (const [p, e] of [[a, -1], [b, 1]] as [number[], number][]) face(m, A.map(w => at(p, w)), [dx / l * e, 0, dz / l * e]);
}
/** 细杆：三棱柱，比方杆省四分之一；桩子、车架、把手用 */
export const rod = (m: Mesh, a: number[], b: number[], w: number) => m.limb([a, b], [w * .62, w * .62], 3);
/** 竖着的薄板：只有正反两面。篱笆条、横杆用；n 是朝外的水平法线 */
export const slat = (m: Mesh, a: number[], b: number[], w: number, up: boolean, n: number[]) => { const d = up ? [-n[1] * w / 2, 0, n[0] * w / 2] : [0, w / 2, 0], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = up ? [[0, 0], [w, 0], [w, L], [0, L]] : [[0, 0], [0, w], [L, w], [L, 0]]; for (const f of [-1, 1]) { const o = [n[0] * f * .012, 0, n[1] * f * .012], q = (p: number[], k: number) => [p[0] + d[0] * k + o[0], p[1] + d[1] * k, p[2] + d[2] * k + o[2]]; m.quad([q(a, -1), q(a, 1), q(b, 1), q(b, -1)], [n[0] * f, 0, n[1] * f], g); } };
export const wheel = (m: Mesh, s: number, t: number, R: number, w: number, n = 12, y = R) => {
  m.mat('plain', 'asphalt', T.tire, { seed: 3, wear: .7 }); if (m.far) n = 5; m.limb([[s, y, t - w / 2], [s, y, t + w / 2]], [R, R], n, true);
  if (n > 9) { m.mat('metal', 'rust', T.steel, { seed: 5, wear: .8 }); for (const e of [-1, 1]) face(m, Array.from({ length: 7 }, (_, i) => [s + Math.cos(i * .8976) * R * .55, y + Math.sin(i * .8976) * R * .55, t + e * (w / 2 + .015)]), [0, 0, e]); }
};
export const oil = (m: Mesh, s: number, t: number, c: RGB, seed: number, n = 12) => { if (m.far) n = 5; m.mat('plain', 'rust', c, { seed, wear: .8 }); m.tube(s, 0, t, .29, .88, .29, n); if (n > 9) for (const h of [.02, .29, .58, .85]) m.tube(s, h, t, .305, h + .03, .305, n, false); };
export const crate = (m: Mesh, s: number, t: number, a: number, h: number, b: number, c: RGB = T.plank, y = 0, seed = 1) => {
  m.mat('plain', 'bark', c, { seed, wear: .6 }); m.box(s, y, t, a, y + h, b); if (m.far) return; m.mat('plain', 'bark', jig(c, .8), { seed: seed + 1, wear: .6 });
  // 包边的木条只有两毫米厚薄，做成贴在两个长面和顶面上的薄片
  const u = [[0, 0], [.09, 0], [.09, h], [0, h]], v = [[0, 0], [2 * a, 0], [2 * a, .09], [0, .09]]; for (const f of [-1, 1]) { const z = t + f * (b + .015); for (const e of [-1, 1]) { const x = s + e * (a - .04); m.quad([[x - .045, y, z], [x + .045, y, z], [x + .045, y + h + .012, z], [x - .045, y + h + .012, z]], [0, 0, f], u); const y0 = e > 0 ? y + h - .09 : y; m.quad([[s - a, y0, z], [s + a, y0, z], [s + a, y0 + .09, z], [s - a, y0 + .09, z]], [0, 0, f], v); } } for (const e of [-1, 1]) m.flat(s + e * (a - .04) - .045, t - b - .015, s + e * (a - .04) + .045, t + b + .015, y + h + .012);
};
export const glow = (m: Mesh, s: number, y: number, t: number, a: number, h: number, b: number, lit = 1, c: RGB = T.warm) => { m.mat('lamp', 'concrete', c, { lit }); m.box(s, y, t, a, y + h, b, { bottom: true }); };
/** 地上的篝火：石圈、柴、吊锅、坐木 */
export function fire(p: Pen, on: boolean, pot = false, seed = 1) {
  const m = p.f(), n = p.lod > 2 ? 11 : 6, r = rng(seed * 31 + 7); m.mat('plain', 'rubble', T.stone, { seed, wear: .8, soot: .6 });
  for (let i = 0; i < n; i++) { const a = i / n * 6.283; m.tube(Math.cos(a) * .62, -.05, Math.sin(a) * .62, .17, .16 + r() * .08, .1, 5); }
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + seed; log(m, [Math.cos(a) * .52, .06, Math.sin(a) * .52], [Math.cos(a + 2.7) * .1, .34, Math.sin(a + 2.7) * .1], .055, 5, on ? T.char : T.old, i, false); }
  if (on) glow(m, 0, .05, 0, .2, .16, .2, .9, [1, .56, .2]); if (p.lod < 3) return;
  if (pot) { m.mat('metal', 'rust', T.iron, { seed, wear: .8 }); for (let i = 0; i < 3; i++) m.bar([Math.cos(i * 2.09) * .8, 0, Math.sin(i * 2.09) * .8], [0, 1.45, 0], .035); m.bar([0, 1.45, 0], [0, .85, 0], .02); m.tube(0, .52, 0, .15, .6, .22, 10); m.tube(0, .6, 0, .22, .82, .23, 10); }
  for (const e of [0, 1, 2]) { const a = seed + e * 2.1, c = Math.cos(a), s = Math.sin(a); log(m, [c * 1.7 - s * .7, .19, s * 1.7 + c * .7], [c * 1.7 + s * .7, .19, s * 1.7 - c * .7], .19, 8, T.log, e + seed); }
}
/** 柴堆：劈开的木头，两头的断口有三角、四边、圆的。只有最上一排是整根，下面是实心垛贴断口。wall 为真时背靠着墙，背面看不见，不画断口 */
export function woodpile(p: Pen, L: number, H: number, seed = 1, wall = false) {
  const m = p.f(), r = rng(seed), d = .21; if (p.lod < 3) { m.mat('plain', 'bark', T.log, { seed, wear: .8 }); m.box(0, 0, 0, L / 2, H, .42); return; }
  const top = H - d * .87, end = (s: number, y: number) => { const R = d * (.46 + r() * .1), k = r() * .07, t = r(), n = t < .38 ? 3 : t < .82 ? 4 : 6, w0 = r() * 6.28, q = n === 3 ? 1.12 : 1; m.mat('plain', 'bark', jig(T.cut, .75 + r() * .3), { seed: y * 37 + s * 9 & 255, wear: .6 }); for (const e of wall ? [-1] : [-1, 1]) face(m, Array.from({ length: n }, (_, i) => [s + Math.cos(w0 + i * 6.283 / n) * R * q, y + Math.sin(w0 + i * 6.283 / n) * R * q, e * (.44 - k)]), [0, 0, e]); };
  m.mat('plain', 'bark', jig(T.log, .7), { seed, wear: .8 }); m.box(0, 0, 0, L / 2, top, .36); for (let y = d / 2, row = 0; y < H; y += d * .87, row++) for (let s = -L / 2 + (row % 2 ? d / 2 : 0); s < L / 2; s += d) end(s, y);
  for (let y = top + d * .35, s = -L / 2; s < L / 2; s += d) { const R = d * (.46 + r() * .1), c = [[-R, 0], [-R * .55, R * .8], [R * .55, R * .8], [R, 0]]; m.mat('plain', 'bark', jig(T.log, .85 + r() * .3), { seed: s * 9 & 255, wear: .7 }); for (let i = 0; i < 3; i++) { const [u, v] = [c[i], c[i + 1]], nx = v[1] - u[1], ny = u[0] - v[0], l = -Math.hypot(nx, ny); m.quad([[s + u[0], y + u[1], -.43], [s + v[0], y + v[1], -.43], [s + v[0], y + v[1], .43], [s + u[0], y + u[1], .43]], [nx / l, ny / l, 0], [[0, 0], [.1, 0], [.1, .86], [0, .86]]); } }
  m.mat('plain', 'bark', T.log, { seed }); for (const e of [-1, 1]) rod(m, [e * (L / 2 + .06), -.2, 0], [e * (L / 2 + .06), H + .25, 0], .09);
}
/** 一只压扁的麻袋：半长向量 (x, z)、半宽 b、半高 h */
export function bagAt(m: Mesh, s: number, y: number, t: number, x: number, z: number, b: number, h: number) {
  // 截面是底边朝下的五边形；底面总是压在地上或别的袋子上，不画
  const l = Math.hypot(x, z) || 1, u = [x / l, z / l], v = [-u[1], u[0]], sec = [[-l, .55, .5], [-l * .72, 1, 1], [l * .72, 1, 1], [l, .55, .5]], n = 5, ang = (w: number) => -.942 + w / n * 6.28318;
  const q = (k: number, w: number) => { const [a, f, g] = sec[k], c = ang(w); return [s + u[0] * a + v[0] * Math.cos(c) * b * f * 1.06, y + Math.max(-.86, Math.sin(c) * 1.06) * h * g, t + u[1] * a + v[1] * Math.cos(c) * b * f * 1.06]; };
  for (let i = m.far ? 1 : 0; i < (m.far ? 2 : 3); i++) for (let j = 0; j < n - 1; j++) { const c = ang(j + .5), e = i === 1 ? 0 : i ? .6 : -.6; m.quad([q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], [v[0] * Math.cos(c) + u[0] * e, Math.sin(c), v[1] * Math.cos(c) + u[1] * e], [[0, j * .1], [.3, j * .1], [.3, j * .1 + .1], [0, j * .1 + .1]], .92); }
  for (const k of [0, 3]) { const f = k ? 1 : -1; m.quad([q(k, 0), q(k, 1), q(k, 3), q(k, 4)], [u[0] * f, 0, u[1] * f], [[0, 0], [.1, 0], [.1, .1], [0, .1]]); }
}
/** 沙袋墙：沿局部折线码 k 层，上下错缝 */
export function sandbags(p: Pen, pts: P[], k: number, seed = 1, c: RGB = T.bag) {
  const m = p.f(), r = rng(seed * 17 + 3), h = .17;
  for (let y = 0; y < k; y++) {
    if (p.lod < 3) { m.mat('plain', 'plaster', jig(c, .88 + (y % 2) * .14), { seed: seed + y, wear: .8 }); for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], g = p.h((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); m.bar([a[0], g + y * h + h / 2, a[1]], [b[0], g + y * h + h / 2, b[1]], .42 - y * .02, h * 1.03); } continue; }
    walk(pts, .56, (s, t, a) => { const g = p.h(s, t) + y * h + h * .5, w = a + (r() - .5) * .16, o = (r() - .5) * .05; m.mat('plain', 'plaster', jig(c, .82 + r() * .3), { seed: r() * 255 | 0, wear: .85, green: .06 }); bagAt(m, s - Math.sin(w) * o, g, t + Math.cos(w) * o, Math.cos(w) * .29, Math.sin(w) * .29, .2, h * .54); }, y % 2 ? .28 : 0);
  }
}
/** 堆料：带起伏的圆锥堆 */
export function pile(p: Pen, R: number, H: number, layer: Layer, c: RGB, seed = 1, sq = 1) {
  const m = p.f(), n = (p.lod > 2 ? 16 : p.lod > 1 ? 10 : 7) + (R > 4 && p.lod > 0 ? 10 : 0), k = (p.lod > 2 ? 5 : p.lod > 1 ? 3 : 2) + (R > 4 && p.lod > 1 ? 2 : 0);
  const at = (i: number, j: number) => { const w = i / n * 6.28318, q = j / k, e = 1 + .22 * noise2(Math.cos(w) * 1.7 + seed * 3, Math.sin(w) * 1.7, 31), s = Math.cos(w) * R * q * e, t = Math.sin(w) * R * q * e * sq; return [s, j === k ? p.h(s, t) - .15 : H * (1 - q) ** 1.12 * (1 + .16 * noise2(s * .9 + seed, t * .9, 33)), t]; };
  m.mat('plain', layer, c, { seed, wear: .6 }); for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = at(i, j), b = at(i + 1, j), d = at(i + 1, j + 1), e = at(i, j + 1), w = (i + .5) / n * 6.28318, nn = [Math.cos(w) * H, R, Math.sin(w) * H], l = Math.hypot(...nn); m.quad([a, b, d, e], nn.map(v => v / l), [a, b, d, e].map(v => [v[0], v[2]]), j ? .9 : 1); }
}
/** 弹坑：翻起的坑沿和散落的土块，坑里地面发黑。fresh 0–1 表示新旧 */
export function crater(S: Site, s: number, t: number, R: number, seed: number, fresh = .4, /** 翻出来的土石是什么颜色，不写是黄泥 */ c0: RGB = mx(T.mud, soil, .4)) {
  S.spot(s, t, R * 1.75, mx(T.mud, sand, .15), .55, .5, seed); S.spot(s, t, R * .9, jig(T.mud, .72), .9, .18, seed + 3);
  S.put(s, t, seed, R * 2, 2, p => {
    const m = p.f(), n = p.lod > 2 ? 20 : 10, r = rng(seed * 13 + 5); m.mat('plain', 'dirt', jig(c0, 1 + fresh * .1), { seed, wear: .8, soot: fresh, green: .3 * (1 - fresh) });
    const at = (i: number, q: number, h: number) => { const w = i / n * 6.28318, e = R * q * (1 + .14 * noise2(Math.cos(w) * 2 + seed, Math.sin(w) * 2, 35)), a = Math.cos(w) * e, b = Math.sin(w) * e; return [a, p.h(a, b) + h * (1 + .5 * noise2(Math.cos(w) * 3 + seed, Math.sin(w) * 3, 36)), b]; };
    for (let i = 0; i < n; i++) { const w = (i + .5) / n * 6.283, c = Math.cos(w), d = Math.sin(w), uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; m.quad([at(i, .82, -.05), at(i + 1, .82, -.05), at(i + 1, 1.05, R * .12), at(i, 1.05, R * .12)], [-c * .5, .86, -d * .5], uv, [.6, .6, 1, 1]); m.quad([at(i, 1.05, R * .12), at(i + 1, 1.05, R * .12), at(i + 1, 1.5, -.08), at(i, 1.5, -.08)], [c * .25, .96, d * .25], uv); }
    if (p.lod > 2) for (let i = 0; i < 16; i++) { const w = r() * 6.283, q = R * (1 + r() * 1.2), a = Math.cos(w) * q, b = Math.sin(w) * q, z = .08 + r() * .22, g = p.h(a, b); m.tube(a, g - .05, b, z, g + z * .9, z * .5, 5); }
  });
}

// ───────── 木构 ─────────
export interface Cabin { w: number; d: number; h?: number; seed?: number; roof?: 'plank' | 'tin' | 'tile' | 'turf'; porch?: boolean; chim?: boolean; lit?: number; burn?: number; wall?: 'log' | 'plank' | 'brick' }
/** 木屋：横向圆木十字搭角，门窗洞处断开；w、d 是半长、半深，门朝 −t。burn 0–1 表示烧毁程度 */
export function cabin(p: Pen, o: Cabin) {
  const m = p.f(), { w, d, seed = 1, burn = 0 } = o, h = (o.h ?? 2.5) * (burn > .6 ? .62 : 1), r = rng(seed * 53 + 11), wood = burn ? mx(T.char, T.log, (1 - burn) * .5) : jig(mx(T.log, T.old, r() * .8), .9 + r() * .2), lit = burn ? 0 : o.lit ?? 0, st = { seed, wear: .7, soot: burn * .9, green: burn ? 0 : .08 };
  const rise = d * (o.roof === 'tin' ? .5 : .72), eave = .5, full = burn < .35, kind = o.wall ?? 'log', brick = jig(mx(rust, concrete, .3), 1.05);
  m.mat('plain', 'rubble', T.stone, { seed, wear: .8, green: .2, soot: burn }); m.box(0, -.8, 0, w + .12, .22, d + .12);
  const doorS = -w * .3 + (seed % 3) * w * .3, wins: [number, number][] = [[doorS + (doorS > 0 ? -1 : 1) * Math.min(w * .75, 2.1), -1], [w * .1, 1]];
  const open = (s: number, side: number, y: number): boolean => side < 0 && Math.abs(s - doorS) < .52 && y < 2.12 || wins.some(q => q[1] === side && Math.abs(s - q[0]) < .46 && y > .98 && y < 1.86);
  if (p.lod < 3 || kind !== 'log') {
    m.mat('plain', kind === 'brick' ? 'brick' : 'bark', kind === 'brick' ? brick : wood, st); m.box(0, .2, 0, w, h, d);
    if (kind === 'brick') { m.mat('plain', 'bark', wood, st); m.box(0, h - .16, 0, w + .03, h + .04, d + .03); } else if (p.lod > 1) for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * w, .1, b * d, .14, h, .14);
    if (kind === 'plank' && p.lod > 2) { m.mat('plain', 'bark', jig(wood, .8), st); for (let s = -w + .3; s < w; s += .3) for (const e of [-1, 1]) if (!open(s, e, 1.4) && !open(s, e, .5)) m.box(s, .2, e * (d + .012), .018, h, .014); }
  } else {
    const R = .13, n = Math.round((h - .2) / (R * 1.9)); m.mat('plain', 'bark', T.dark); m.box(0, .2, 0, w - .06, h - .05, d - .06, { top: false });
    for (let i = 0; i < n; i++) {
      const y = .2 + R + i * R * 1.9, c = jig(wood, .84 + r() * .3), jag = burn > .5 ? r() * w * .5 : 0;
      for (const e of [-1, 1]) {
        const S0 = -w - .32 + (e < 0 ? jag : 0), S1 = w + .32 - (e > 0 ? jag : 0), cutAt: number[] = []; for (let s = S0 + .06; s <= S1; s += .06) if (open(s, e, y) !== open(s - .06, e, y)) cutAt.push(s);
        let a = S0, on = true; for (const q of [...cutAt, S1]) { if (on && q - a > .1) halfLog(m, [a, y, e * d], [q, y, e * d], R, 0, e, c, seed + i); on = !on; a = q; }
        halfLog(m, [e * w, y + R * .95, -d - .32], [e * w, y + R * .95, d + .32], R, e, 0, c, seed + i + 40);
      }
    }
  }
  if (p.lod > 1) { // 门、窗
    const wy = p.lod > 2 && kind === 'log' ? .02 : .09;
    if (burn < .5) { m.mat('plain', 'bark', jig(wood, .72), st); m.box(doorS, .2, -d - wy, .46, 2.06, .05); m.mat('metal', 'rust', T.iron, { seed }); for (const y of [.5, 1.7]) m.box(doorS, y, -d - wy - .05, .42, y + .07, .012); m.tube(doorS + .34, 1.08, -d - wy - .08, .03, 1.16, .03, 6); m.mat('plain', 'bark', jig(T.plank, .9), st); m.box(doorS, -.05, -d - .55, .62, .14, .32); }
    else { m.mat('plain', 'bark', T.dark); m.box(doorS, .2, -d - .02, .46, 2, .03); }
    for (const [s, e] of wins) {
      const z = e * (d + wy); if (lit > 0) m.mat('lamp', 'concrete', T.warm, { lit: lit * .5 }); else m.mat('plain', 'concrete', T.glass, { wear: .1 }); m.box(s, 1, z, .42, 1.84, .03);
      m.mat('plain', 'bark', jig(T.plank, .8), st); for (const k of [-1, 0, 1]) m.box(s + k * .42, .96, z + e * .035, k ? .045 : .02, 1.88, .03); for (const y of [.94, 1.4, 1.84]) m.box(s, y, z + e * .035, .47, y + (y === 1.4 ? .035 : .07), .035);
      if (p.lod > 2 && seed % 2) for (const k of [-1, 1]) m.box(s + k * .72, .98, z + e * .03, .25, 1.84, .025);
    }
  }
  const ry = h + rise, drop = eave * rise / d, len = Math.hypot(d, rise);
  const slope = (e: number, k0: number, k1: number, y = 0) => { const z = (k: number) => e * (d + eave) * k, q = (k: number) => ry - (rise + drop) * k + y, a = -w - .45, b = w + .45; m.quad([[a, q(k0), z(k0)], [b, q(k0), z(k0)], [b, q(k1), z(k1)], [a, q(k1), z(k1)]], [0, d / len, e * rise / len], [[a, k0 * d * 1.2], [b, k0 * d * 1.2], [b, k1 * d * 1.2], [a, k1 * d * 1.2]]); };
  for (const e of [-1, 1]) {
    if (burn < .6) { m.mat('plain', kind === 'brick' ? 'brick' : 'bark', kind === 'brick' ? brick : jig(wood, .92), st); face(m, e > 0 ? [[w, h - .02, -d], [w, ry, 0], [w, h - .02, d]] : [[-w, h - .02, d], [-w, ry, 0], [-w, h - .02, -d]], [e, 0, 0]); }
    if (!full) continue;
    const lay: Layer = o.roof === 'tin' ? 'corrugated' : o.roof === 'tile' ? 'roof_tile' : o.roof === 'turf' ? 'grass' : 'bark', c = o.roof === 'tin' ? mx(T.tin, rust, r() * .5) : o.roof === 'tile' ? mx(rust, graphite, .25) : o.roof === 'turf' ? T.grass : mx(T.old, graphite, .15 + r() * .2), N = p.lod < 3 || lay === 'grass' ? 1 : lay === 'bark' ? 7 : 3;
    for (let i = 0; i < N; i++) { m.mat('plain', lay, N > 1 ? jig(c, .86 + r() * .28) : c, { seed: seed + i * 5, wear: .6 + r() * .4, green: N > 1 ? r() * .25 : .18 }); slope(e, i / N - (i ? .02 : 0), (i + 1) / N, N > 1 ? .04 + (N - i) * .004 : 0); }
    m.mat('plain', 'bark', T.dark); const y = h - drop - .03; m.quad([[-w - .45, ry - .03, 0], [w + .45, ry - .03, 0], [w + .45, y, e * (d + eave)], [-w - .45, y, e * (d + eave)]], [0, -d / len, -e * rise / len], [[0, 0], [1, 0], [1, 1], [0, 1]], .5);
  }
  if (p.lod > 1) {
    const rc = burn ? T.char : jig(wood, .8); log(m, [-w - .5, ry - .05, 0], [w + .5, ry - .05, 0], .09, 6, burn ? T.char : wood, seed);
    if (p.lod > 2 || !full) for (let s = -w; s <= w + .01; s += w / 2.5) for (const e of [-1, 1]) { if (burn > .5 && r() < .45) continue; m.mat('plain', 'bark', rc, st); m.bar([s, ry - .12, 0], [s + (burn ? (r() - .5) * .6 : 0), h - drop - .06, e * (d + eave * .96)], .1); }
  }
  if (o.chim) { const cx = w * .6; m.mat('plain', 'rubble', T.stone, { seed: seed + 9, wear: .7, soot: .5 }); m.box(cx, 0, d + .34, .48, 1.5, .36); m.box(cx, 1.5, d + .3, .32, ry + .7, .27); m.mat('plain', 'concrete_worn', T.stone); m.box(cx, ry + .7, d + .3, .4, ry + .8, .34); }
  if (o.porch && full) {
    m.mat('plain', 'bark', jig(T.plank, .85), st); m.box(0, .06, -d - 1.05, w, .2, .95); m.quad([[-w - .3, h - .02, -d], [w + .3, h - .02, -d], [w + .3, h - .55, -d - 2.2], [-w - .3, h - .55, -d - 2.2]], [0, .97, -.24], [[0, 0], [w * 2, 0], [w * 2, 2], [0, 2]]);
    m.quad([[-w - .3, h - .06, -d], [w + .3, h - .06, -d], [w + .3, h - .59, -d - 2.2], [-w - .3, h - .59, -d - 2.2]], [0, -.97, .24], [[0, 0], [w * 2, 0], [w * 2, 2], [0, 2]], .5);
    for (let i = 0; i < 4; i++) { const s = mix(-w + .1, w - .1, i / 3); m.bar([s, .2, -d - 1.95], [s, h - .5, -d - 1.95], .11); } for (const y of [.62, 1.02]) { m.bar([doorS + .6, y, -d - 1.95], [w - .1, y, -d - 1.95], .06); m.bar([-w + .1, y, -d - 1.95], [doorS - .6, y, -d - 1.95], .06); }
  }
  if (burn > .3 && p.lod > 1) for (let i = 0; i < 7; i++) { const a = r() * 6.28, s = (r() - .5) * w * 1.8, t = (r() - .5) * d * 1.8; log(m, [s, .3, t], [s + Math.cos(a) * (1 + r() * 1.6), .3 + r() * 1.5, t + Math.sin(a) * (1 + r())], .08, 5, T.char, i, false); }
}
/** 削尖的圆木围墙，每 7 米一段；mud 为真时是夯土墙。burnt(s, t) 返回烧毁程度 */
export function palisade(S: Site, pts: P[], h = 3.1, o: { seed?: number; mud?: boolean; burnt?: (s: number, t: number) => number } = {}) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 7)), w = Math.atan2(b[1] - a[1], b[0] - a[0]), l = L / n;
    for (let k = 0; k < n; k++) {
      const c: P = [mix(a[0], b[0], (k + .5) / n), mix(a[1], b[1], (k + .5) / n)], sd = i * 37 + k * 11 + (o.seed ?? 1), bu = o.burnt?.(c[0], c[1]) ?? 0;
      S.put(c[0], c[1], w, l / 2 + 1, 1, p => {
        const m = p.f(), r = rng(sd);
        if (o.mud) { m.mat('plain', 'mud', mx(sand, soil, .45, .96), { seed: sd, wear: .8, green: .1 }); const N = p.lod > 2 ? 5 : 1; for (let j = 0; j < N; j++) { const s0 = -l / 2 + l * j / N, s1 = s0 + l / N, y = h - .1 + r() * .25, q: P[] = [[s0, -.42], [s1, -.42], [s1, .42], [s0, .42]]; m.loft([[s0, -.75], [s1, -.75], [s1, .75], [s0, .75]], q, -.8, y); m.cap(q, y); } return; }
        if (p.lod < 2) { m.mat('plain', 'bark', bu > .3 ? T.char : T.log, { seed: sd, wear: .8, soot: bu }); m.box(0, -.6, 0, l / 2, h * (1 - bu * .5), .15); return; }
        const N = Math.round(l / .29), q = p.lod > 2 ? 6 : 4;
        for (let j = 0; j < N; j++) {
          const s = -l / 2 + (j + .5) * l / N, R = .125 + r() * .035, H = h * (.93 + r() * .12) * (bu > r() ? .25 + r() * .5 : 1), c1 = bu > .3 ? jig(T.char, .8 + r() * .5) : jig(mx(T.log, T.old, r()), .82 + r() * .3), g = p.h(s, 0), t = (r() - .5) * .05;
          m.mat('plain', 'bark', c1, { seed: sd + j * 3, wear: .7, soot: bu, green: .1 }); m.tube(s, g - .5, t, R, g + H - .34, R * .94, q, false); m.mat('plain', 'bark', bu > .3 ? T.char : jig(T.cut, .82), { seed: sd + j }); m.tube(s, g + H - .34, t, R * .94, g + H, .015, q, false);
        }
        if (p.lod > 2 && bu < .5) for (const y of [.8, h - .8]) log(m, [-l / 2 - .1, p.h(-l / 2, 0) + y, .2], [l / 2 + .1, p.h(l / 2, 0) + y, .2], .07, 6, T.old, sd, false);
      });
    }
  }
}
/** 木寨门：两座门垛、门楣、敞开的双扇门 */
export function logGate(p: Pen, o: { w?: number; h?: number; lit?: boolean; burn?: number; open?: number } = {}) {
  const m = p.f(), { w = 2.4, h = 4.2, burn = 0, open = 1.25 } = o, c = burn ? T.char : T.log, n = p.lod > 2 ? 9 : 5;
  for (const e of [-1, 1]) for (const t of [-.45, .45]) log(m, [e * (w + .25), -.6, t], [e * (w + .25), h * (burn && e > 0 ? .55 : 1), t], .17, n, c, e + 3);
  if (!burn) { for (const y of [h - .35, h - .02]) log(m, [-w - .8, y, 0], [w + .8, y, 0], .15, n, c, 7); m.mat('plain', 'bark', T.plank, { wear: .8 }); m.box(0, h - .95, -.2, 1.5, h - .5, .04, { bottom: true }); }
  for (const e of [-1, 1]) {
    if (burn && e > 0) continue; const co = Math.cos(open), si = Math.sin(open), q = (d: number, y: number, z = 0) => [e * (w - d * co) - z * si * e, y, -d * si * (burn ? .5 : 1) + z]; m.mat('plain', 'bark', burn ? T.char : T.plank, { seed: 5, wear: .8 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * w, b = (i + .94) / 6 * w, y = 2.7 - (i % 2) * .08; for (const f of [-1, 1]) m.quad([q(a, .1, f * .04), q(b, .1, f * .04), q(b, y, f * .04), q(a, y, f * .04)], [f * si * -e, 0, f * co], [[a, 0], [b, 0], [b, 2.6], [a, 2.6]]); }
    m.mat('plain', 'bark', T.old, { wear: .8 }); m.bar(q(0, .45, -.09), q(w * .98, .45, -.09), .11); m.bar(q(0, 2.2, -.09), q(w * .98, 2.2, -.09), .11); m.bar(q(0, .5, -.1), q(w * .96, 2.15, -.1), .09);
  }
  if (o.lit) for (const e of [-1, 1]) { m.mat('metal', 'rust', T.iron); m.bar([e * (w + .3), h - 1, -.6], [e * (w + .3), h - 1, -.95], .04); glow(m, e * (w + .3), h - 1.3, -.95, .09, .22, .09, .8); }
}
/** 瞭望台：四根斜柱、交叉撑、栏板、棚顶、梯子、探照灯 */
export function tower(p: Pen, o: { h?: number; steel?: boolean; lit?: boolean; roof?: boolean; seed?: number } = {}) {
  const m = p.f(), { h = 6.5, steel, seed = 1 } = o, n = p.lod > 2 ? 7 : 4, a = 1.9, b = 1.25, leg = (e: number, f: number, y: number) => { const k = mix(a, b, y / h); return [e * k, y, f * k]; };
  const bar = (q: number[], v: number[], r: number) => { if (steel) { m.mat('metal', 'rust', T.steel, { seed, wear: .8 }); m.bar(q, v, r * 1.4); } else log(m, q, v, r, n, T.log, seed, false); };
  for (const e of [-1, 1]) for (const f of [-1, 1]) bar(leg(e, f, -.6), leg(e, f, h + 2.3), .11);
  const K = Math.round(h / 2.4); if (p.lod > 1) for (let k = 0; k < K; k++) { const y0 = h * k / K, y1 = h * (k + 1) / K; for (const e of [-1, 1]) { bar(leg(-1, e, y0), leg(1, e, y1), .06); bar(leg(e, -1, y1), leg(e, 1, y0), .06); bar(leg(-1, e, y1), leg(1, e, y1), .07); bar(leg(e, -1, y1), leg(e, 1, y1), .07); } }
  m.mat('plain', 'bark', T.plank, { seed, wear: .8 }); m.box(0, h, 0, b + .35, h + .1, b + .35, { bottom: true }); for (const e of [-1, 1]) { m.box(0, h + .1, e * (b + .3), b + .35, h + 1.05, .04); m.box(e * (b + .3), h + .1, 0, .04, h + 1.05, b + .35); }
  if (o.roof !== false) { m.mat('plain', 'corrugated', mx(T.tin, rust, .3), { seed, wear: .8 }); for (const e of [-1, 1]) for (const f of [1, -1]) { const y = f < 0 ? -.03 : 0; m.quad([[-b - .7, h + 2.95 + y, 0], [b + .7, h + 2.95 + y, 0], [b + .7, h + 2.2 + y, e * (b + .8)], [-b - .7, h + 2.2 + y, e * (b + .8)]], [0, .88 * f, e * .47 * f], [[0, 0], [4, 0], [4, 2], [0, 2]], f < 0 ? .5 : 1); } }
  if (p.lod > 2) { for (const e of [-.22, .22]) bar([-a - .5, 0, e], [-b - .38, h + 1, e], .04); for (let y = .35; y < h + .6; y += .34) { const s = mix(-a - .5, -b - .38, y / (h + 1)); bar([s, y, -.22], [s, y, .22], .025); } }
  if (o.lit) { m.mat('metal', 'rust', T.iron, { seed }); m.limb([[b + .3, h + 1.25, 0], [b + .62, h + 1.18, 0]], [.16, .24], 10, true); m.mat('lamp', 'concrete', [1, .96, .86], { lit: 1 }); m.limb([[b + .63, h + 1.18, 0], [b + .66, h + 1.17, 0]], [.21, .21], 10, true); }
}
/** 井：石圈、辘轳、小棚顶、木桶 */
export function well(p: Pen) {
  const m = p.f(), n = p.lod > 2 ? 16 : 8; m.mat('plain', 'rubble', T.stone, { wear: .7, green: .15 }); m.tube(0, -.2, 0, 1.02, .85, .98, n, false); m.mat('plain', 'concrete_worn', T.stone); m.tube(0, .85, 0, 1.08, .95, 1.08, n); m.mat('plain', 'concrete', [.01, .012, .014]); m.tube(0, .95, 0, .72, .962, .72, n);
  for (const e of [-1, 1]) log(m, [e * 1.15, -.1, 0], [e * 1.15, 2.5, 0], .08, 6); log(m, [-1.3, 1.75, 0], [1.45, 1.75, 0], .09, 7, T.old); m.mat('metal', 'rust', T.iron); m.bar([1.45, 1.75, 0], [1.45, 1.4, .1], .035); m.bar([1.45, 1.4, .1], [1.7, 1.4, .1], .035);
  m.mat('plain', 'bark', T.old, { wear: .8, green: .2 }); for (const e of [-1, 1]) for (const f of [1, -1]) { const y = f < 0 ? -.04 : 0; m.quad([[-1.5, 2.85 + y, 0], [1.5, 2.85 + y, 0], [1.5, 2.25 + y, e * .95], [-1.5, 2.25 + y, e * .95]], [0, .85 * f, e * .53 * f], [[0, 0], [3, 0], [3, 1], [0, 1]]); } m.mat('plain', 'bark', T.plank); m.tube(.35, .96, -.86, .16, 1.28, .2, 9);
}
/** 栅栏：木桩横杆，或水泥桩铁丝 */
export function fence(S: Site, pts: P[], o: { h?: number; rails?: number; seed?: number; wire?: boolean; step?: number } = {}) {
  const { h = 1.25, rails = 2, seed = 1, wire, step = 2.2 } = o;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 18)), w = Math.atan2(b[1] - a[1], b[0] - a[0]), l = L / n;
    for (let k = 0; k < n; k++) S.put(mix(a[0], b[0], (k + .5) / n), mix(a[1], b[1], (k + .5) / n), w, l / 2 + 1, 2, p => {
      const m = p.f(), r = rng(seed + i * 31 + k), N = Math.max(1, Math.round(l / step)), g = Array.from({ length: N + 1 }, (_, j) => p.h(-l / 2 + l * j / N, 0));
      for (let j = 0; j <= N; j++) { const s = -l / 2 + l * j / N; if (wire) { m.mat('plain', 'concrete_worn', T.conc, { seed: j, wear: .8 }); m.box(s, g[j] - .4, 0, .06, g[j] + h + .15, .06); } else if (p.lod > 2) log(m, [s, g[j] - .4, 0], [s + (r() - .5) * .06, g[j] + h + .12, (r() - .5) * .06], .065, 6, jig(T.old, .8 + r() * .3), j); else { m.mat('plain', 'bark', T.old, { wear: .8 }); m.bar([s, g[j] - .3, 0], [s, g[j] + h + .1, 0], .11); } }
      for (let q = 0; q < rails; q++) for (let j = 0; j < N; j++) { const y = h * (q + .8) / rails, s = -l / 2 + l * j / N; if (wire) { m.mat('metal', 'rust', T.iron, { wear: .9 }); m.bar([s, g[j] + y, .07], [s + l / N, g[j + 1] + y, .07], .018); } else { m.mat('plain', 'bark', jig(T.old, .85 + r() * .3), { seed: j + q, wear: .8 }); m.bar([s, g[j] + y + (r() - .5) * .06, .07], [s + l / N, g[j + 1] + y + (r() - .5) * .06, .07], .05, .1); } }
    });
  }
}

// ───────── 帐篷、营具 ─────────
/** 帐篷：w、d 半长、半深，wallH 直墙高（0 为人字帐），门在 +s 端 */
export function tent(p: Pen, o: { w?: number; d?: number; wallH?: number; h?: number; c?: RGB; seed?: number; lit?: number } = {}) {
  const m = p.f(), { w = 2.6, d = 1.9, wallH = 1.1, h = 2.5, c = T.khaki, seed = 1 } = o, N = p.lod > 2 ? 6 : 1, e1 = d + .12, len = Math.hypot(e1, h - wallH), sag = (s: number) => N > 1 ? .09 * (1 - (2 * s / w - Math.round(2 * s / w)) ** 2 * 4) : 0;
  for (const e of [-1, 1]) for (let i = 0; i < N; i++) {
    const a = -w + 2 * w * i / N, b = -w + 2 * w * (i + 1) / N, n = [0, e1 / len, e * (h - wallH) / len], q = [[a, h - sag(a), 0], [b, h - sag(b), 0], [b, wallH, e * e1], [a, wallH, e * e1]]; m.mat('plain', 'plaster', jig(c, .95 + (i % 2) * .06), { seed: seed + i, wear: .7, green: .05 });
    m.quad(q, n, [[a, 0], [b, 0], [b, 2], [a, 2]], [1, 1, .85, .85]); m.quad(q.map(v => [v[0], v[1] - .02, v[2]]), n.map(v => -v), [[a, 0], [b, 0], [b, 2], [a, 2]], .4); if (wallH) m.quad([[a, wallH, e * d], [b, wallH, e * d], [b, 0, e * (d + .05)], [a, 0, e * (d + .05)]], [0, .05, e], [[a, 1], [b, 1], [b, 0], [a, 0]], [.8, .8, .6, .6]);
  }
  for (const e of [-1, 1]) { const door = e > 0 ? .55 : 0; m.mat('plain', 'plaster', jig(c, .92), { seed: seed + 2, wear: .7 }); for (const f of [-1, 1]) { const q = [[e * w, 0, f * door], [e * w, 0, f * d], [e * w, wallH, f * d], [e * w, h - .02, 0], [e * w, Math.max(wallH, h * .8), f * door * .8]]; face(m, f * e > 0 ? q.slice().reverse() : q, [e, 0, 0]); } if (door) { if (o.lit) m.mat('lamp', 'concrete', T.warm, { lit: o.lit * .4 }); else m.mat('plain', 'concrete', T.dark); m.quad([[w - .06, 0, -door], [w - .06, 0, door], [w - .06, h * .82, door * .7], [w - .06, h * .82, -door * .7]], [1, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
  if (p.lod > 2) for (const e of [-1, 1]) { m.mat('plain', 'bark', T.old); m.bar([e * (w + .02), 0, 0], [e * (w + .02), h + .25, 0], .06); for (let i = 0; i <= 2; i++) { const s = -w + w * i; m.mat('plain', 'plaster', T.cut); m.bar([s, wallH, e * e1], [s * 1.08, .06, e * (d + 1.35)], .016); m.mat('plain', 'bark', T.old); m.bar([s * 1.08, -.1, e * (d + 1.3)], [s * 1.1, .2, e * (d + 1.42)], .04); } }
}
/** 晾皮架 */
export function hides(p: Pen, n = 3, seed = 1) {
  const m = p.f(), r = rng(seed); for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * 2; for (const e of [-.85, .85]) log(m, [s + e, -.2, 0], [s + e, 2, 0], .05, 5, T.old, i); for (const y of [.35, 1.9]) log(m, [s - 1, y, .02], [s + 1, y, .02], .04, 5, T.old, i); m.mat('plain', 'plaster', jig(mx(soil, canvas, r()), 1), { seed: i, wear: .7 }); const q = [[-.6, .5], [.55, .45], [.68, 1.1], [.5, 1.72], [0, 1.8], [-.55, 1.7], [-.7, 1.05]]; face(m, q.map(v => [s + v[0], v[1], .1]), [0, 0, 1]); face(m, q.map(v => [s + v[0], v[1], .08]).reverse(), [0, 0, -1]); }
}
/** 晾衣绳 */
export function laundry(p: Pen, L = 6, seed = 1) {
  const m = p.f(), r = rng(seed); for (const e of [-1, 1]) log(m, [e * L / 2, -.3, 0], [e * L / 2, 2.1, 0], .05, 4, T.old, 1, false); m.mat('plain', 'plaster', T.cut); m.bar([-L / 2, 1.95, 0], [0, 1.82, 0], .015); m.bar([0, 1.82, 0], [L / 2, 1.95, 0], .015); const C = [T.white, T.blue, T.khaki, mx(rust, canvas, .4), mx(canvas, ceramic, .5), T.olive];
  for (let s = -L / 2 + .6; s < L / 2 - .5; s += .55 + r() * .5) { const w = .2 + r() * .22, h = .5 + r() * .5; m.mat('plain', 'plaster', C[r() * C.length | 0], { seed: r() * 99 | 0, wear: .5 }); for (const f of [-1, 1]) m.quad([[s - w, 1.84, f * .01], [s + w, 1.84, f * .01], [s + w * .95, 1.84 - h, f * .01 + .04], [s - w * .95, 1.84 - h, f * .01 + .04]], [0, 0, f], [[0, 1], [.6, 1], [.6, 0], [0, 0]]); }
}

// ───────── 车辆、路障 ─────────
export interface Truck { kind?: 'cargo' | 'pickup'; c?: RGB; burn?: boolean; load?: 'canvas' | 'logs' | 'crates' | 'armor' | 'none'; seed?: number; lights?: boolean }
/** 六轮卡车、皮卡：车架、驾驶室、挡泥板、货厢。车头朝 +s */
/** 250 米以外的卡车：车头、玻璃、货斗、装的东西的轮廓，不到真车模型的四分之一 */
function truckFar(p: Pen, o: Truck) {
  const m = p.f(), { kind = 'cargo', burn, seed = 1 } = o, pk = kind === 'pickup', c = burn ? mx(rust, graphite, .62, .75) : o.c ?? T.olive, st = { seed, wear: burn ? 1 : .55, soot: burn ? .8 : .1 }, L = pk ? 2.55 : 3.7, W = pk ? .92 : 1.18, y0 = pk ? .47 : .62, cab0 = pk ? -.35 : .75, cab1 = pk ? 1.05 : 2.05, belt = pk ? 1.12 : 1.55, roof = pk ? 1.72 : 2.45, fl = y0 + .2, top = fl + (pk ? .45 : .82), b1 = cab0 - .08, bc = (b1 - L) / 2, bl = (b1 + L) / 2;
  m.mat('plain', 'concrete', T.dark); for (const s of pk ? [-1.55, 1.6] : [-1.9, 2.45]) m.box(s, 0, 0, pk ? .36 : s < 0 ? 1.05 : .46, y0 + .1, W - .02, { top: false });
  m.mat('plain', burn ? 'rust' : 'concrete', c, st); m.box((cab0 + L) / 2, y0, 0, (L - cab0) / 2, belt - .04, W); m.box(bc, y0, 0, bl, top, W); m.box((cab0 + cab1) / 2 - .16, roof - .07, 0, (cab1 - cab0) / 2 - .2, roof, W * .88);
  m.mat('plain', 'concrete', burn ? T.dark : T.glass, { wear: .1 }); m.loft([[cab0 + .06, -W * .95], [cab1 - .02, -W * .95], [cab1 - .02, W * .95], [cab0 + .06, W * .95]], [[cab0 + .1, -W * .86], [cab1 - .42, -W * .86], [cab1 - .42, W * .86], [cab0 + .1, W * .86]], belt - .04, roof - .06);
  const load = burn ? 'none' : o.load ?? (kind === 'cargo' ? 'canvas' : 'none'); if (load === 'canvas') { m.mat('plain', 'plaster', mx(T.khaki, olive, .3), { seed, wear: .6 }); m.loft([[-L, -W], [b1, -W], [b1, W], [-L, W]], [[-L, -W * .6], [b1, -W * .6], [b1, W * .6], [-L, W * .6]], top, top + .95, { flat: true }); }
  else if (load === 'logs') { m.mat('plain', 'bark', T.log, { seed }); m.loft([[-L - 1.2, -W * .9], [b1, -W * .9], [b1, W * .9], [-L - 1.2, W * .9]], [[-L - 1.2, -W * .5], [b1, -W * .5], [b1, W * .5], [-L - 1.2, W * .5]], fl + .3, fl + 1.2, { flat: true }); }
  else if (load === 'crates') for (const [i, s] of [-.6, .35].entries()) { m.mat('plain', 'bark', i ? T.olive : T.plank, { seed }); m.box(bc + s * bl, top, 0, bl * .4, top + .4, W * .8); }
}
export function truck(p: Pen, o: Truck = {}) {
  if ((p.lod < 2 || p.m.far) && o.load !== 'armor') return truckFar(p, o);
  const m = p.f(), { kind = 'cargo', burn, seed = 1 } = o, pk = kind === 'pickup', n = p.lod > 2 ? 11 : 6, c = burn ? mx(rust, graphite, .62, .75) : o.c ?? T.olive, st = { seed, wear: burn ? 1 : .55, soot: burn ? .8 : .1 }, L = pk ? 2.55 : 3.7, W = pk ? .92 : 1.18, R = pk ? .38 : .5, y0 = R * 1.25;
  const paint = (k = 1) => m.mat('plain', burn ? 'rust' : 'concrete', jig(c, k), st), body = (s0: number, s1: number, a: number, b: number, w = W) => m.box((s0 + s1) / 2, a, 0, (s1 - s0) / 2, b, w, { bottom: true }), ax = pk ? [-1.55, 1.6] : [-2.55, -1.3, 2.45];
  if (!burn || seed % 2) for (const s of ax) for (const e of [-1, 1]) wheel(m, s, e * (W - .14), R, pk ? .24 : .34, n); else { m.mat('metal', 'rust', T.rust, { wear: 1 }); for (const s of ax) for (const e of [-1, 1]) m.limb([[s, R * .62, e * (W - .2)], [s, R * .62, e * W]], [R * .6, R * .6], n, true); }
  m.mat('metal', 'rust', burn ? T.rust : T.iron, st); body(-L, L - .2, y0, y0 + .16, W * .5); paint();
  const dy = burn ? -.1 : 0, cab0 = pk ? -.35 : .75, cab1 = pk ? 1.05 : 2.05, roof = (pk ? 1.72 : 2.45) + dy, belt = (pk ? 1.12 : 1.55) + dy, mid = (cab0 + cab1) / 2; body(cab0, cab1, y0 + .1, belt); body(cab1, L, y0 + .1, belt - .08, W * .94);
  m.mat('plain', 'concrete', burn ? T.dark : T.glass, { wear: .1 }); m.loft([[cab0 + .06, -W * .95], [cab1 - .02, -W * .95], [cab1 - .02, W * .95], [cab0 + .06, W * .95]], [[cab0 + .1, -W * .86], [cab1 - .42, -W * .86], [cab1 - .42, W * .86], [cab0 + .1, W * .86]], belt, roof - .06); paint(); m.box(mid - .16, roof - .07, 0, (cab1 - cab0) / 2 - .2, roof, W * .88);
  if (p.lod > 2) for (const e of [-1, 1]) { m.bar([cab0 + .08, belt, e * W * .95], [cab0 + .12, roof - .04, e * W * .86], .09); m.bar([cab1 - .03, belt, e * W * .95], [cab1 - .42, roof - .04, e * W * .86], .07); m.bar([mid - .1, belt, e * W * .95], [mid - .14, roof - .04, e * W * .87], .06); m.box(pk ? 1.6 : 2.45, y0 + .28, e * (W + .02), pk ? .5 : .66, y0 + .36, .1, { bottom: true }); }
  m.mat('metal', 'rust', T.iron, st); m.box(L + .06, y0 - .05, 0, .07, y0 + .2, W * .98, { bottom: true });
  if (p.lod > 2) { for (let i = -4; i <= 4; i++) m.box(L + .02, y0 + .32, i * .1, .02, belt - .2, .025); if (o.lights) for (const e of [-1, 1]) glow(m, L + .03, belt - .42, e * W * .74, .03, .16, .1, .7, [1, .95, .84]); else { m.mat('plain', 'concrete', burn ? T.dark : T.white); for (const e of [-1, 1]) m.box(L + .03, belt - .42, e * W * .74, .03, belt - .26, .1); } }
  const b0 = -L, b1 = cab0 - .08, bc = (b0 + b1) / 2, bl = (b1 - b0) / 2, fl = y0 + (pk ? .2 : .42), side = pk ? .45 : .62; m.mat('plain', burn ? 'rust' : 'bark', burn ? c : mx(c, T.plank, .35), st); body(b0, b1, fl - .08, fl); paint(.94); for (const e of [-1, 1]) m.box(bc, fl, e * W, bl, fl + side, .035); for (const s of [b0, b1]) m.box(s, fl, 0, .035, fl + side, W);
  const load = o.load ?? (kind === 'cargo' ? 'canvas' : 'none');
  if (load === 'canvas') {
    const N = 7, f = (i: number): P => { const a = Math.PI * i / N; return [Math.cos(a) * W, fl + side + Math.sin(a) ** .55 * 1.05]; };
    if (burn) { m.mat('metal', 'rust', T.rust, { wear: 1 }); for (let s = b0; s <= b1 + .01; s += bl / 2) for (let i = 0; i < N; i++) { const [z0, h0] = f(i), [z1, h1] = f(i + 1); m.bar([s, h0, z0], [s, h1, z1], .05); } }
    else { m.mat('plain', 'plaster', mx(T.khaki, olive, .3), { seed, wear: .6 }); for (let i = 0; i < N; i++) { const [z0, h0] = f(i), [z1, h1] = f(i + 1), a = Math.PI * (i + .5) / N; m.quad([[b0, h0, z0], [b1, h0, z0], [b1, h1, z1], [b0, h1, z1]], [0, Math.sin(a), Math.cos(a)], [[0, i * .4], [4, i * .4], [4, i * .4 + .4], [0, i * .4 + .4]]); } const cap = (s: number) => Array.from({ length: N + 1 }, (_, i) => { const q = f(i); return [s, q[1], q[0]]; }); face(m, cap(b1).reverse(), [1, 0, 0]); m.mat('plain', 'concrete', T.dark); face(m, cap(b0 + .1), [-1, 0, 0]); }
  } else if (load === 'logs') for (let k = 0; k < 3; k++) for (let i = -2 + k * .5; i <= 2 - k * .5; i++) log(m, [b0 - 1.2, fl + .22 + k * .36, i * .42], [b1 - .05, fl + .22 + k * .36, i * .42], .2, p.lod > 2 ? 9 : 5, jig(T.log, .85 + (i + 3) % 2 * .2), i + k * 5 + 9);
  else if (load === 'crates') for (let i = 0; i < 6; i++) crate(m, b0 + .5 + (i % 3) * .95, i < 3 ? -.5 : .5, .42, .5, .42, i % 2 ? T.olive : T.plank, fl, i);
  else if (load === 'armor') { // 焊上去的钢板和车斗里的固定机枪（209）
    m.mat('plain', 'rust', mx(T.steel, rust, .4), { seed, wear: 1, soot: burn ? .7 : .2 }); for (const e of [-1, 1]) { m.box(bc, fl + .1, e * (W + .05), bl + .02, fl + 1.05, .02); m.box(mid - .1, y0 + .1, e * (W + .05), .62, belt + .32, .02); } m.box(L + .18, y0 - .05, 0, .02, belt + .1, W * .98); m.box(cab1 + .05, belt + .02, 0, .02, roof, W * .9);
    m.mat('metal', 'rust', T.iron, { wear: .8 }); m.tube(bc, fl, 0, .06, fl + 1.15, .05, 6); m.box(bc, fl + 1.12, 0, .32, fl + 1.32, .08, { bottom: true }); m.bar([bc + .3, fl + 1.24, 0], [bc + 1.4, fl + 1.3, 0], .045); m.mat('plain', 'rust', mx(T.steel, rust, .5), { wear: 1 }); m.box(bc + .35, fl + 1, 0, .02, fl + 1.6, .5, { bottom: true });
  }
}
/** 混凝土隔离墩 n 节 */
export function jersey(p: Pen, n: number, seed = 1) {
  const m = p.f(), r = rng(seed); for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * 2.1, t = (r() - .5) * .16, g = p.h(s, t) - .05; m.mat('plain', 'concrete_worn', jig(T.conc, .88 + r() * .2), { seed: seed + i, wear: .8, green: .1 }); m.loft([[s - 1, t - .3], [s + 1, t - .3], [s + 1, t + .3], [s - 1, t + .3]], [[s - 1, t - .12], [s + 1, t - .12], [s + 1, t + .12], [s - 1, t + .12]], g, g + .42, { flat: true }); m.box(s, g + .42, t, 1, g + .86, .12); if (p.lod > 2) { m.mat('plain', 'concrete', i % 2 ? T.red : T.white, { wear: .7 }); for (const e of [-1, 1]) m.box(s, g + .56, t + e * .122, .9, g + .74, .004); } }
}
/** 岗亭：板房、窗、檐灯。门窗朝 −t */
export function booth(p: Pen, o: { c?: RGB; lit?: boolean; seed?: number } = {}) {
  const m = p.f(), c = o.c ?? T.white, k = 1.25, h = 2.55; m.mat('plain', 'concrete_worn', T.conc); m.box(0, -.4, 0, k + .3, .14, k + .3); m.mat('plain', 'corrugated', c, { seed: o.seed ?? 1, wear: .4 }); m.box(0, .14, 0, k, h, k);
  if (o.lit) m.mat('lamp', 'concrete', T.warm, { lit: .5 }); else m.mat('plain', 'concrete', T.glass); for (const e of [-1, 1]) { m.box(e * (k + .01), 1.1, 0, .02, 1.95, k * .72); m.box(0, 1.1, e * (k + .01), k * .72, 1.95, .02); }
  m.mat('metal', 'rust', T.iron, { wear: .5 }); for (const e of [-1, 1]) for (const f of [-1, 0, 1]) { m.box(e * (k + .035), 1.05, f * k * .72, .02, 2, .03); m.box(f * k * .72, 1.05, e * (k + .035), .03, 2, .02); }
  m.mat('plain', 'corrugated', mx(T.steel, c, .3), { wear: .5 }); m.box(0, h, 0, k + .4, h + .12, k + .4, { bottom: true }); m.mat('plain', 'rust', jig(c, .7)); m.box(.5, .14, -k - .05, .42, 2.05, .02); if (o.lit) glow(m, 0, h - .1, -k - .28, .3, .06, .06, .9);
}
/** 道闸：红白相间的横杆 */
export function boom(p: Pen, L = 6, up = false) {
  const m = p.f(), n = 8, a = up ? 1.15 : 0, q = (d: number) => [d * Math.cos(a), .92 + d * Math.sin(a), 0]; m.mat('plain', 'rust', T.red, { wear: .6 }); m.box(0, 0, 0, .2, 1.05, .17); for (let i = 0; i < n; i++) { m.mat('plain', 'concrete', i % 2 ? T.white : T.red, { wear: .5 }); m.bar(q(-.5 + (L + .5) * i / n), q(-.5 + (L + .5) * (i + 1) / n), .09); }
  m.mat('plain', 'concrete_worn', T.conc); m.box(-.75, .7, 0, .22, 1.1, .16, { bottom: true }); if (!up) { m.mat('metal', 'rust', T.iron); m.bar([L, 0, 0], [L, .88, 0], .07); m.bar([L, .88, -.12], [L, .88, .12], .05); }
}
/** 立牌：两根立柱一块牌，lines 是牌面上的浅色横条（不写真字）。牌面朝 −t */
export function board(p: Pen, o: { w?: number; h?: number; y?: number; c?: RGB; ink?: RGB; seed?: number; lines?: number } = {}) {
  const m = p.f(), { w = 1.4, h = 1, y = 1.3, c = T.plank, ink = T.white, lines = 3, seed = 1 } = o, r = rng(seed); m.mat('metal', 'rust', T.iron, { wear: .8 }); for (const e of [-1, 1]) m.bar([e * w * .8, -.3, 0], [e * w * .8, y + h, 0], .08); m.mat('plain', 'plaster', c, { seed, wear: .8 }); m.box(0, y, -.06, w, y + h, .03, { bottom: true });
  m.mat('plain', 'plaster', ink, { seed: seed + 1, wear: .8 }); for (let i = 0; i < lines; i++) { const g = y + h * (1 - (i + .75) / (lines + .5)), a = w * (i ? .5 + r() * .3 : .78); m.box(i ? a - w * .82 : 0, g, -.1, a, g + h * (i ? .07 : .14), .006); }
}
/** 铁丝网卷 */
export function razor(p: Pen, L: number, seed = 1, y = 0) {
  const m = p.f(), far = m.far, d = far ? 1.5 : .5, w = far ? .04 : .016, n = Math.round(L / d), k = p.lod > 2 ? 8 : far ? 4 : 5; m.mat('metal', 'rust', mx(T.steel, rust, .3), { seed, wear: .8 }); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = j / k * 6.283, b = (j + 1) / k * 6.283, s = -L / 2 + (i + j / k) * d, g = p.h(s, 0) + y + .36; m.bar([s, g + Math.sin(a) * .36, Math.cos(a) * .36], [s + d / k, g + Math.sin(b) * .36, Math.cos(b) * .36], w); }
}
/** 旗杆和旗，c2 是旗面中间的方块 */
export function flag(p: Pen, h: number, c: RGB, c2?: RGB) {
  const m = p.f(), n = 6, z = (s: number) => Math.sin(s * 2.6) * .16; m.mat('metal', 'concrete', T.steel, { wear: .3 }); m.tube(0, 0, 0, .07, h, .04, 7);
  for (let i = 0; i < n; i++) { const a = i / n * 2.1, b = (i + 1) / n * 2.1, k = Math.cos((a + b) * 1.3) * .35, on = !!c2 && (i === 2 || i === 3), strip = (y0: number, y1: number, col: RGB) => { m.mat('plain', 'plaster', col, { wear: .3 }); for (const f of [-1, 1]) m.quad([[a + .05, y1 - a * .1, z(a)], [b + .05, y1 - b * .1, z(b)], [b + .05, y0 - b * .1, z(b)], [a + .05, y0 - a * .1, z(a)]], [-k * f, 0, f], [[a, 1.3], [b, 1.3], [b, 0], [a, 0]]); }; if (on) { strip(h - 1.45, h - 1.1, c); strip(h - 1.1, h - .5, c2!); strip(h - .5, h - .15, c); } else strip(h - 1.45, h - .15, c); }
}
/** 集装箱或板房 */
export function container(p: Pen, o: { c?: RGB; L?: number; office?: boolean; lit?: boolean; seed?: number; y?: number } = {}) {
  const m = p.f(o.y ?? 0), { c = T.blue, L = 3.03, seed = 1 } = o, W = 1.22, H = 2.6; m.mat('plain', 'corrugated', c, { seed, wear: .75 }); m.box(0, .12, 0, L, H, W); m.mat('plain', 'rust', jig(c, .82), { seed, wear: .8 }); for (const e of [-1, 1]) for (const f of [-1, 1]) m.box(e * (L - .06), 0, f * (W - .06), .09, H + .04, .09); if (p.lod < 2) return;
  if (!m.far) for (const y of [0, H - .1]) for (const f of [-1, 1]) m.box(0, y, f * (W - .05), L, y + .14, .08);
  if (o.office) { if (o.lit) m.mat('lamp', 'concrete', T.warm, { lit: .5 }); else m.mat('plain', 'concrete', T.glass); for (const s of [-L * .55, L * .15]) m.box(s, 1.05, -W - .01, .6, 1.95, .02); m.mat('plain', 'concrete', T.white, { wear: .6 }); m.box(L * .68, .12, -W - .02, .42, 2.1, .02); } else if (!m.far) { m.mat('metal', 'rust', T.iron); for (const f of [-.75, -.3, .3, .75]) m.bar([L + .03, .3, f * W * .8], [L + .03, H - .2, f * W * .8], .035); }
}

// ───────── 工地 ─────────
/** 格构梁：四根弦杆加斜腹杆 */
export function lattice(m: Mesh, lod: number, a: number[], d: number[], u: number[], v: number[], L: number, w: number, n: number, th: number, w1 = w) {
  const at = (i: number, x: number, y: number) => { const k = mix(w, w1, i / n); return a.map((q, j) => q + d[j] * L * i / n + u[j] * x * k + v[j] * y * k); }; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.bar(at(0, x, y), at(n, x, y), th);
  const f = m.far ? 2 : 1; /* 250 米以外斜撑两格并一格 */ if (lod > 1) for (let i = 0; i < n; i += f) for (const [x, y, X, Y] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { const o = i / f % 2; m.bar(at(i, o ? x : X, o ? y : Y), at(Math.min(n, i + f), o ? X : x, o ? Y : y), th * .55 * f ** .5); if (lod > 2) m.bar(at(i, x, y), at(i, X, Y), th * .5); }
}
/** 塔吊：格构塔身、吊臂、配重、吊索 */
export function crane(p: Pen, H: number, J: number, slew: number, seed = 1) {
  const m = p.f(), c = mx(rust, sand, .45, 1.1), st = { seed, wear: .85 }; m.mat('plain', 'concrete_worn', T.conc); m.box(0, -.5, 0, 2.6, .7, 2.6); m.mat('metal', 'rust', c, st); lattice(m, p.lod, [0, .7, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], H - .7, .8, Math.round(H / 2.4), .14);
  const g = p.at(0, 0, slew, true).f(), hx = J * .55, hy = H * .45; g.mat('metal', 'rust', c, st); g.tube(0, H, 0, 1.2, H + 1, 1.2, 10); lattice(g, p.lod, [0, H + 2, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], J, .6, Math.round(J / 2.3), .11, .35); lattice(g, p.lod, [0, H + 2, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], J * .3, .55, 6, .11); lattice(g, p.lod, [0, H + 1.4, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], 6.5, .45, 4, .1, .1);
  g.bar([0, H + 7.8, 0], [J * .62, H + 2.6, 0], .06); g.bar([0, H + 7.8, 0], [-J * .28, H + 2.6, 0], .07); g.mat('plain', 'concrete_worn', T.conc, st); for (let i = 0; i < 4; i++) g.box(-J * .28 + i * .5, H - .1, 0, .2, H + 1.6, .85, { bottom: true }); g.mat('plain', 'corrugated', mx(c, T.white, .4), st); g.box(1.4, H + .2, 1.5, .8, H + 2.2, .65, { bottom: true }); g.mat('plain', 'concrete', T.glass); g.box(2.22, H + .8, 1.5, .02, H + 2, .55);
  g.mat('metal', 'rust', T.iron, st); g.box(hx, H + 1.1, 0, .6, H + 1.35, .5, { bottom: true }); for (const e of [-.14, .14]) g.bar([hx + e, H + 1.1, 0], [hx + e, H - hy + 1, 0], .03); g.box(hx, H - hy + .4, 0, .24, H - hy + 1, .16, { bottom: true });
}
const stubs = (m: Mesh, s: number, y: number, t: number, r: () => number) => { m.mat('metal', 'rust', T.rust, { wear: 1 }); for (const [a, b] of [[-.16, -.16], [.16, -.16], [.16, .16], [-.16, .16]]) m.bar([s + a, y, t + b], [s + a + (r() - .5) * .5, y + .7 + r() * .7, t + b + (r() - .5) * .5], .035); };
/** 烂尾楼：楼板、柱、核心筒、裸露钢筋、砌到一半的墙、脚手架和破防护网。drop 0–1 表示顶上塌掉的角 */
export function carcass(p: Pen, o: { nx: number; nz: number; fl: number; seed?: number; bay?: number; scaf?: boolean; drop?: number }) {
  const m = p.f(), { nx, nz, fl, seed = 1, bay = 5.4 } = o, H = 3.2, r = rng(seed * 71 + 3), A = nx * bay / 2, B = nz * bay / 2, c = mx(concrete, sand, .14, .98), st = { seed, wear: .85, green: .22, soot: .1 }, brick = mx(rust, concrete, .3);
  const gone = (i: number, k: number, y: number) => !!o.drop && y >= fl - 2 && (i / nx + k / nz * .6) > 1 - o.drop * (y - fl + 3) * .45; if (p.lod < 1) { m.mat('section', 'concrete_worn', c, st); m.box(0, -1, 0, A, fl * H, B); return; }
  for (let y = 0; y <= fl; y++) {
    const Y = y * H; for (let k = 0; k < nz; k++) { let i0 = 0; for (let i = 0; i <= nx; i++) if (i === nx || gone(i, k, y)) { if (i > i0) { m.mat('plain', 'concrete_worn', jig(c, .95 + (y % 2) * .06), st); m.box((i0 + i) / 2 * bay - A, Y - .2, (k + .5) * bay - B, (i - i0) * bay / 2 + (i0 ? 0 : .35), Y, bay / 2 + (k === 0 || k === nz - 1 ? .3 : 0), { bottom: true }); } i0 = i + 1; } }
    if (y === fl) break;
    for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) { m.mat('plain', 'concrete_worn', jig(c, .92), st); if (gone(Math.min(i, nx - 1), Math.min(k, nz - 1), y + 1)) { if (!gone(Math.min(i, nx - 1), Math.min(k, nz - 1), y)) { m.box(i * bay - A, Y, k * bay - B, .24, Y + 1.1, .24); if (p.lod > 2) stubs(m, i * bay - A, Y + 1.1, k * bay - B, r); } continue; } m.box(i * bay - A, Y, k * bay - B, .24, Y + H - .2, .24); }
    if (p.lod > 1) for (let i = 0; i < nx; i++) for (const e of [-1, 1]) {
      const q = r(), g = r(); if (q > .42 - y * .05 || gone(i, e < 0 ? 0 : nz - 1, y + 1)) continue; const h = q < .16 ? H - .2 : .7 + g * 1.6, s = (i + .5) * bay - A; m.mat('plain', 'brick', jig(brick, .95 + g * .15), { seed: seed + i + y * 9, wear: .9, green: .15 });
      if (h > 2.6) { for (const f of [-1, 1]) m.box(s + f * (bay / 2 - .95), Y, e * B, .72, Y + h, .12); m.box(s, Y, e * B, .98, Y + .95, .12); m.box(s, Y + 2.35, e * B, .98, Y + h, .12, { bottom: true }); } else { m.box(s - .4, Y, e * B, bay / 2 - .65, Y + h, .12); m.box(s - .9, Y + h, e * B, bay / 2 - 1.5, Y + h + .3, .12); }
    }
  }
  m.mat('panelwall', 'concrete_worn', jig(c, .9), st); m.box(-A + bay * (nx > 3 ? 1.5 : .5), 0, 0, bay * .46, fl * H + 1.6, bay * .42); if (p.lod < 2) return;
  for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) if ((p.lod > 2 || k === 0 || k === nz) && !gone(Math.min(i, nx - 1), Math.min(k, nz - 1), fl)) stubs(m, i * bay - A, fl * H, k * bay - B, r); if (!o.scaf) return;
  const top = Math.min(fl, 4) * H + 1, E = A * .5, sm = () => m.mat('metal', 'rust', mx(T.rust, alloy, .25), { seed, wear: .9 }); sm(); for (let s = -A; s <= E; s += 2.6) { for (const t of [B + .75, B + 1.75]) m.bar([s, 0, t], [s, top, t], .05); for (let y = 1.8; y < top; y += 1.8) m.bar([s, y, B + .75], [s, y, B + 1.75], .04); }
  for (let y = 1.8; y < top; y += 1.8) { sm(); for (const t of [B + .75, B + 1.75]) m.bar([-A - .3, y, t], [E, y, t], .045); if (r() < .8) { m.mat('plain', 'bark', T.old, { seed: y * 9 | 0, wear: .9 }); m.box(-A * .3 + r() * 2, y + .03, B + 1.25, A * .55, y + .08, .42, { bottom: true }); } } sm(); m.bar([-A, 0, B + 1.8], [A * .2, top, B + 1.8], .045);
  for (let i = 0; i < 5; i++) { const s = -A + r() * A * 1.2, y = 1 + r() * (top - 4), w = 1 + r() * 1.6, h = 1.5 + r() * 2, d = r(); m.mat('plain', 'plaster', jig(mx(olive, concrete, .4), .95 + d * .2), { seed: seed + i, wear: 1 }); for (const f of [-1, 1]) m.quad([[s, y + h, B + 1.8], [s + w, y + h, B + 1.8], [s + w * .9, y + d, B + 1.95], [s + .1, y, B + 1.9]].map(v => [v[0], v[1], v[2] + f * .008]), [0, .1 * f, f], [[0, 1], [1, 1], [1, 0], [0, 0]]); }
}
/** 码在托盘上的水泥袋，受潮结成硬块（32） */
export function cement(p: Pen, k: number, seed = 1, cover = false) {
  const m = p.f(), r = rng(seed * 7 + 1); m.mat('plain', 'bark', T.old, { wear: .9 }); for (const t of [-.5, 0, .5]) m.box(0, 0, t, .62, .12, .06);
  if (p.lod < 3) { m.mat('plain', 'plaster', mx(concrete, canvas, .35, 1.02), { seed, wear: .8 }); m.box(0, .12, 0, .6, .12 + k * .15, .58); } else for (let y = 0; y < k; y++) for (let i = 0; i < 6; i++) { if (y === k - 1 && r() < .35 || y < k - 2 && !(y % 2) && i % 3 === 1) continue; const cr = y % 2, a = (i % 3 - 1) * .4, b = i < 3 ? -.3 : .3, w = (cr ? 0 : Math.PI / 2) + (r() - .5) * .16; m.mat('plain', r() < .5 ? 'plaster' : 'concrete_worn', jig(mx(concrete, canvas, r() * .6), .92 + r() * .16), { seed: r() * 255 | 0, wear: .9, green: .08 }); bagAt(m, cr ? b : a, .2 + y * .145, cr ? a : b, Math.cos(w) * .3, Math.sin(w) * .3, .2, .085); }
  if (cover) { const q: P[] = [[-.68, -.64], [.68, -.64], [.68, .64], [-.68, .64]]; m.mat('plain', 'plaster', T.tarp, { seed, wear: .8, green: .1 }); m.loft([[-.8, -.76], [.8, -.76], [.8, .76], [-.8, .76]], q, .3, .2 + k * .15); m.cap(q, .2 + k * .15); }
}
/** 钢筋捆 */
export function rebar(p: Pen, L = 9, n = 14, seed = 1) { const m = p.f(), r = rng(seed); m.mat('plain', 'bark', T.old); for (const s of [-L * .3, L * .3]) m.box(s, 0, 0, .08, .12, .7); m.mat('metal', 'rust', T.rust, { seed, wear: 1 }); const N = p.lod > 2 ? n : 4; for (let i = 0; i < N; i++) { const t = (r() - .5) * .9, y = .15 + r() * .22, e = r() * .8; m.bar([-L / 2 + e, y, t], [L / 2 - r() * .8, y + (r() - .5) * .08, t + (r() - .5) * .3], p.lod > 2 ? .035 : .1); } }
/** 手推斗车（32） */
export function barrow(p: Pen, seed = 1) { const m = p.f(), y = .38; wheel(m, .55, 0, .2, .07, 10); m.mat('plain', 'rust', seed % 2 ? mx(olive, rust, .4) : mx(vaultBlue, rust, .55), { seed, wear: 1 }); m.loft([[-.25, -.2], [.38, -.2], [.38, .2], [-.25, .2]], [[-.48, -.33], [.62, -.33], [.62, .33], [-.48, .33]], y, y + .34); m.mat('plain', 'gravel', T.gravel); m.cap([[-.46, -.31], [.6, -.31], [.6, .31], [-.46, .31]], y + .3); m.mat('metal', 'rust', T.iron, { wear: .9 }); for (const e of [-.24, .24]) { m.bar([.55, .2, e * .4], [-.4, .36, e], .035); m.bar([-.4, .36, e], [-1.05, .62, e], .035); m.bar([-.32, .36, e], [-.36, 0, e], .035); } }
/** 数字牌：七段数码的笔画，拼楼号、站号。默认朝 −t，face = 1 朝 +t */
export function digits(m: Mesh, txt: string, s: number, y: number, t: number, h: number, c: RGB, /** 画在 −t 一面填 1，+t 一面填 −1，反了字是镜像 */ face = 1) {
  const SEG: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' }, w = h * .5, k = h * .055, V: Record<string, number[]> = { a: [0, h, w / 2, k], b: [w / 2, h * .75, k, h * .25], c: [w / 2, h * .25, k, h * .25], d: [0, 0, w / 2, k], e: [-w / 2, h * .25, k, h * .25], f: [-w / 2, h * .75, k, h * .25], g: [0, h / 2, w / 2, k] };
  m.mat('plain', 'concrete', c, { wear: .5 }); [...txt].forEach((ch, i) => { const x = (i - (txt.length - 1) / 2) * w * 1.75; for (const q of SEG[ch] ?? '') { const v = V[q]; m.box(s - (x + v[0]) * face * -1 * -1, y + v[1] - v[3], t, v[2], y + v[1] + v[3], .03, { bottom: true }); } });
}
/** 路灯：立杆、挑臂、灯头；on 为假时不亮，solar 顶上加光伏板 */
export function lampPost(p: Pen, h = 6, on = true, solar = false) {
  const m = p.f(), st = () => m.mat('metal', 'rust', T.steel, { wear: .6 }); st(); m.tube(0, -.3, 0, .09, h, .055, p.lod > 2 ? 8 : 4); m.bar([0, h - .1, 0], [1.3, h + .15, 0], .07); if (on) { m.mat('lamp', 'concrete', [1, .86, .62], { lit: 1 }); m.box(1.25, h, 0, .3, h + .1, .11, { bottom: true }); st(); m.box(1.25, h + .1, 0, .34, h + .18, .14); } else m.box(1.25, h, 0, .32, h + .16, .13, { bottom: true });
  if (solar) { const q = [[-.55, h + .35, -.4], [.55, h + .35, -.4], [.55, h + .85, .4], [-.55, h + .85, .4]]; m.mat('curtain', 'concrete', mx(vaultBlue, graphite, .6)); m.quad(q, [0, .85, -.53], [[0, 0], [1.1, 0], [1.1, .9], [0, .9]]); st(); m.quad(q.map(v => [v[0], v[1] - .02, v[2]]), [0, -.85, .53], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
}
/** 木电线杆一排，带横担和垂下来的线 */
export function poles(S: Site, pts: P[], h = 7.5, step = 34) {
  const q: [number, number, number][] = []; walk(pts, step, (s, t, a) => q.push([s, t, a]));
  q.forEach(([s, t, a], i) => { const nx = q[i + 1], d = nx ? Math.hypot(nx[0] - s, nx[1] - t) : 0, w = nx ? Math.atan2(nx[1] - t, nx[0] - s) : a; S.put(s, t, w, Math.max(4, d), 2, p => { const m = p.f(); log(m, [0, -.6, 0], [0, h, 0], .13, p.lod > 2 ? 8 : 5, T.old, i, false); m.mat('plain', 'bark', T.old, { wear: .8 }); m.box(0, h - .7, 0, .06, h - .58, .9, { bottom: true }); m.mat('plain', 'concrete', T.white); for (const e of [-.8, 0, .8]) m.tube(0, h - .58, e, .05, h - .42, .035, 6); if (!d || p.lod < 3) return; m.mat('plain', 'concrete', T.dark); const g = p.h(d, 0), N = 5, y = (u: number) => h - .42 + g * u - 4.4 * u * (1 - u); for (const e of [-.8, 0, .8]) for (let k = 0; k < N; k++) m.bar([d * k / N, y(k / N), e], [d * (k + 1) / N, y((k + 1) / N), e], .022); }); });
}
/** 战前废楼：fl 层，kind 决定立面。keep 默认按 seed 随机残缺 */
export function ruin(S: Site, s: number, t: number, a: number, b: number, fl: number, kind: 'shop' | 'flat' | 'office' | 'house', seed: number, da = 0, o: Partial<Bld> = {}) {
  const r = rng(seed * 131 + 17), k = r(), sty: StyName = kind === 'shop' ? 'shop' : kind === 'flat' ? 'flatOld' : kind === 'office' ? 'office' : 'house', fh = kind === 'shop' ? 3.4 : kind === 'flat' ? 2.9 : kind === 'office' ? 3.9 : 3, br = r() < .25;
  S.bld(s, t, a, b, fl * fh + (kind === 'shop' ? .6 : 0), kind === 'house' ? M.House : kind === 'flat' ? M.Slab : M.Box, sty, br ? 'brick' : pick(r, ['plaster', 'concrete_worn', 'plaster', 'concrete_worn'] as Layer[]), jit(r, pick(r, br ? PAL.brick : PAL.old), .1), { roof: kind === 'house' ? 'roof_tile' : 'concrete_worn', rtint: kind === 'house' ? mx(rust, graphite, .3 + r() * .3) : jit(r, pick(r, PAL.roof), .1), seed: r() * 65535 | 0, keep: kind === 'house' ? 1 : k < .12 ? .3 + r() * .3 : k < .6 ? .78 + r() * .18 : 1, lean: r() < .08 ? .03 + r() * .05 : 0, dir: r() * 6.28, wear: .75 + r() * .25, green: .2 + r() * .4, soot: r() < .15 ? .6 : r() * .15, ...o }, da);
}
/** 瓦砾堆 */
export const rubble = (S: Site, s: number, t: number, a: number, b: number, h: number, seed: number, da = 0) => S.bld(s, t, a, b, h, M.Rubble, 'plain', 'rubble', jig(T.conc, .82), { seed, wear: 1, green: .35 }, da);
/** 挖掘机：履带、转台、驾驶室、大臂、斗杆、铲斗 */
export function digger(p: Pen, o: { c?: RGB; slew?: number; dead?: boolean; seed?: number } = {}) {
  const m = p.f(), { slew = .6, dead, seed = 1 } = o, c = dead ? mx(rust, sand, .4) : o.c ?? mx(sand, rust, .25, 1.15), st = { seed, wear: dead ? 1 : .6, green: dead ? .15 : 0 }; m.mat('plain', 'rust', T.iron, st); for (const e of [-1, 1]) { m.loft([[-1.9, e * 1.25 - .28], [1.9, e * 1.25 - .28], [1.9, e * 1.25 + .28], [-1.9, e * 1.25 + .28]], [[-2.15, e * 1.25 - .28], [2.15, e * 1.25 - .28], [2.15, e * 1.25 + .28], [-2.15, e * 1.25 + .28]], 0, .45); m.loft([[-2.15, e * 1.25 - .28], [2.15, e * 1.25 - .28], [2.15, e * 1.25 + .28], [-2.15, e * 1.25 + .28]], [[-1.85, e * 1.25 - .28], [1.85, e * 1.25 - .28], [1.85, e * 1.25 + .28], [-1.85, e * 1.25 + .28]], .45, .85); m.box(0, .84, e * 1.25, 1.85, .87, .28); if (p.lod > 2) for (let i = -8; i <= 8; i++) { m.box(i * .23, -.01, e * 1.25, .05, .03, .32); m.box(i * .21, .86, e * 1.25, .05, .91, .32); } } m.tube(0, .6, 0, .8, 1.05, .8, 12);
  const g = p.at(0, 0, slew, true).f(); g.mat('plain', 'rust', c, st); g.box(-.75, 1.05, 0, 1.75, 1.95, 1.3, { bottom: true }); g.box(-1.9, 1.05, 0, .62, 2.2, 1.35, { bottom: true }); g.box(.55, 1.95, -.72, .72, 2.95, .5); g.mat('plain', 'concrete', dead ? T.dark : T.glass); g.box(.56, 2.05, -.72, .74, 2.8, .46); g.box(.56, 2.05, -.72, .66, 2.8, .52); g.mat('plain', 'rust', c, st); const B = [[1, 1.7, .25], [3.1, 4.3, .25], [5.2, 4, .25]], A = [6.6, 1.5, .25]; g.bar(B[0], B[1], .42, .55); g.bar(B[1], B[2], .38, .48); g.bar([4.9, 4.4, .25], A, .32, .42); g.mat('metal', 'rust', T.steel, { wear: .5 }); g.bar([1.5, 1.6, 0], [2.7, 3.3, 0], .13); g.bar([2.6, 4.4, .25], [4.8, 4.7, .25], .13); g.mat('plain', 'rust', T.iron, st); g.loft([[6.1, -.3], [7, -.3], [7, .8], [6.1, .8]], [[6.2, -.3], [7.3, -.3], [7.3, .8], [6.2, .8]], .7, 1.6); if (p.lod > 2) for (let i = 0; i < 4; i++) g.bar([6.9, .75, -.2 + i * .3], [6.75, .45, -.2 + i * .3], .07);
}
/** 砖垛、砌块垛：一托托码齐，顶层缺角 */
export function bricks(p: Pen, c: RGB, k = 8, seed = 1) { const m = p.f(), r = rng(seed); m.mat('plain', 'bark', T.old, { wear: .9 }); m.box(0, 0, 0, .55, .1, .52); if (p.lod < 3) { m.mat('plain', 'brick', c, { seed, wear: .7 }); m.box(0, .1, 0, .52, .1 + k * .13, .5); return; } for (let y = 0; y < k; y++) { m.mat('plain', 'concrete_worn', jig(c, .86 + r() * .24), { seed: seed + y, wear: .7, green: .1 }); const top = y >= k - 2; if (!top) { m.box((r() - .5) * .02, .1 + y * .13, (r() - .5) * .02, .52, .1 + y * .13 + .122, .5); continue; } for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (r() < (y === k - 1 ? .45 : .8)) m.box(-.39 + i * .26, .1 + y * .13, -.375 + j * .25, .12, .1 + y * .13 + .12, .115); } }
/** 预制楼梯段 */
export function stairs(p: Pen, n = 9, seed = 1) { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { seed, wear: .8, green: .12 }); for (let i = 0; i < n; i++) m.box(-n * .14 + i * .28, .12 + i * .06, 0, .15, .3 + i * .06, .62, { bottom: true }); m.mat('plain', 'bark', T.old); for (const s of [-.8, .8]) m.box(s, 0, 0, .06, .14, .7); }
/** 电缆盘 */
export function drum(p: Pen, R = .8, seed = 1) { const m = p.f(), n = p.lod > 2 ? 16 : 8; m.mat('plain', 'bark', T.old, { seed, wear: .8 }); for (const e of [-.42, .42]) m.limb([[0, R, e - .04], [0, R, e + .04]], [R, R], n, true); m.mat('plain', 'asphalt', T.tire, { seed }); m.limb([[0, R, -.4], [0, R, .4]], [R * .66, R * .66], n); }
/** 废料堆：铁皮、轮胎、木头、油桶乱堆在一起 */
export function junk(p: Pen, R: number, seed = 1) {
  const m = p.f(), r = rng(seed * 61 + 9), n = p.lod > 2 ? 26 : 9; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R, s = Math.cos(a) * d, t = Math.sin(a) * d, y = (1 - d / R) * R * .42, w = r() * 6.283, k = r(), c = Math.cos(w), z = Math.sin(w), l = .4 + r() * .9; if (k < .34) { m.mat('plain', r() < .5 ? 'corrugated' : 'rust', mx(T.tin, rust, .3 + r() * .7), { seed: i, wear: 1 }); const e = (r() - .5) * .9, q = [[s - c * l - z * .4, y + e * .4 + .1, t - z * l + c * .4], [s + c * l - z * .4, y - e * .4 + .15, t + z * l + c * .4], [s + c * l + z * .4, y - e * .2 + .3, t + z * l - c * .4], [s - c * l + z * .4, y + e * .5 + .2, t - z * l - c * .4]]; m.quad(q, [0, 1, 0], [[0, 0], [2, 0], [2, 1], [0, 1]]); m.quad(q.map(v => [v[0], v[1] - .02, v[2]]), [0, -1, 0], [[0, 0], [2, 0], [2, 1], [0, 1]], .5); }
    else if (k < .55) { m.mat('plain', 'asphalt', T.tire, { seed: i }); m.tube(s, y, t, .36, y + .2, .36, p.lod > 2 ? 12 : 6, false); m.tube(s, y + .2, t, .36, y + .21, .2, p.lod > 2 ? 12 : 6); } else if (k < .85) log(m, [s - c * l, y + .1, t - z * l], [s + c * l, y + .15 + r() * .5, t + z * l], .06 + r() * .05, 5, jig(T.old, .7 + r() * .4), i, false); else { m.mat('plain', 'rust', r() < .5 ? T.rust : T.blue, { seed: i, wear: 1 }); m.limb([[s - c * .42, y + .28, t - z * .42], [s + c * .42, y + .28, t + z * .42]], [.29, .29], p.lod > 2 ? 10 : 6, true); } }
}
