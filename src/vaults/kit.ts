// 避难所建模工具（在 Worker 里运行）：合并网格、墙体开洞、逐顶点烘焙灯光。坐标单位米，y 向上，x 向东，z 向南。
import { rng } from '../shared/noise.ts';

/** 贴图层，顺序与 view.ts 里载入的贴图一致 */
export const enum M { Panel, Concrete, Worn, Tile, Plaster, Metal, Rust, Rock, Dirt, Asphalt, Wood, Plain, Leaf, Gravel }
export type RGB = [number, number, number];
/** 细节级别：0 结构，1 家具设备，2 管线小件 */
export type Lod = 0 | 1 | 2;
export interface Chunk { key: string; lod: Lod; /** 只在这些章号之间存在 */ when?: [number, number]; pos: Float32Array; nor: Int8Array; uv: Float32Array; col: Uint8Array; lit: Uint8Array; idx: Uint32Array; centre: [number, number, number]; radius: number }
interface Light { x: number; y: number; z: number; c: RGB; i: number; r: number }
interface Buf { p: number[]; n: number[]; u: number[]; c: number[]; f: number[]; i: number[]; when?: [number, number]; lod: Lod; key: string }
const cl = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v;

export class Kit {
  private bufs = new Map<string, Buf>(); private b!: Buf; private lights: Light[] = []; private occ: number[] = [];
  private tx = 0; private tz = 0; private ty = 0; private c = 1; private s = 0; private stack: number[][] = [];
  /** 各类设备的件数，用来和原文核对 */ readonly tally: Record<string, number> = {}; count(n: string) { this.tally[n] = (this.tally[n] ?? 0) + 1; }
  mat: M = M.Panel; tint: RGB = [1, 1, 1]; emi = 0; rnd: () => number; zone = 'c'; when?: [number, number];
  constructor(readonly name: string, seed: number, public ambient: RGB = [.13, .14, .16]) { this.rnd = rng(seed); this.lod(0); }
  lod(l: Lod) { const k = `${this.name}|${this.zone}|${l}|${this.when ?? ''}`; let b = this.bufs.get(k); if (!b) this.bufs.set(k, b = { p: [], n: [], u: [], c: [], f: [], i: [], when: this.when, lod: l, key: k }); this.b = b; return this; }
  /** 切到另一个区块。区块是裁剪和分级加载的单位 */
  at(zone: string, l: Lod = 0, when?: [number, number]) { this.zone = zone; this.when = when; return this.lod(l); }
  m(mat: M, tint: RGB | number = 1, emi = 0) { this.mat = mat; this.tint = typeof tint === 'number' ? [tint, tint, tint] : tint; this.emi = emi; return this; }
  /** 在平移旋转后的坐标系里画 */
  put(x: number, y: number, z: number, rot: number, fn: () => void) { this.stack.push([this.tx, this.ty, this.tz, this.c, this.s]); const [a, , b] = this.w(x, 0, z), c = Math.cos(rot), s = Math.sin(rot); this.tx = a; this.tz = b; this.ty += y; const C = this.c * c - this.s * s, S = this.s * c + this.c * s; this.c = C; this.s = S; fn(); [this.tx, this.ty, this.tz, this.c, this.s] = this.stack.pop()!; }
  private w(x: number, y: number, z: number): [number, number, number] { return [this.tx + x * this.c + z * this.s, this.ty + y, this.tz - x * this.s + z * this.c]; }
  private v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, dark = 1): number {
    const b = this.b, k = b.p.length / 3; b.p.push(this.tx + x * this.c + z * this.s, this.ty + y, this.tz - x * this.s + z * this.c); b.n.push(nx * this.c + nz * this.s, ny, -nx * this.s + nz * this.c, this.mat); b.u.push(u, v); b.c.push(this.tint[0], this.tint[1], this.tint[2], this.emi); b.f.push(dark); return k;
  }
  /** 四边形网格：o 起点，a、b 两条边，按 step 米细分以便承接灯光 */
  quad(o: number[], a: number[], b: number[], step = 99, dark0 = 1) {
    const la = Math.hypot(a[0], a[1], a[2]), lb = Math.hypot(b[0], b[1], b[2]), na = Math.max(1, Math.round(la / step)), nb = Math.max(1, Math.round(lb / step)); let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l]; let base = -1;
    for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { const s = i / na, t = j / nb, k = this.v(o[0] + a[0] * s + b[0] * t, o[1] + a[1] * s + b[1] * t, o[2] + a[2] * s + b[2] * t, n[0], n[1], n[2], s * la, t * lb, j ? 1 : dark0); if (base < 0) base = k; if (i < na && j < nb) { const q = base + j * (na + 1) + i; this.b.i.push(q, q + 1, q + na + 1, q + 1, q + na + 2, q + na + 1); } }
  }
  tri(a: number[], b: number[], c: number[]) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, k = this.v(a[0], a[1], a[2], n[0] / l, n[1] / l, n[2] / l, a[0] + a[2], a[1]); this.v(b[0], b[1], b[2], n[0] / l, n[1] / l, n[2] / l, b[0] + b[2], b[1]); this.v(c[0], c[1], c[2], n[0] / l, n[1] / l, n[2] / l, c[0] + c[2], c[1]); this.b.i.push(k, k + 1, k + 2); }
  /** 长方体，(x, y, z) 是底面中心。faces 可去掉看不见的面：t 顶 b 底 */
  box(x: number, y: number, z: number, w: number, h: number, d: number, o: { rot?: number; step?: number; bottom?: boolean; top?: boolean } = {}) {
    const f = () => { const X = w / 2, Z = d / 2, s = o.step ?? 99, k = y < .06 && h > .1 ? .55 : 1; this.quad([-X, 0, Z], [w, 0, 0], [0, h, 0], s, k); this.quad([X, 0, -Z], [-w, 0, 0], [0, h, 0], s, k); this.quad([X, 0, Z], [0, 0, -d], [0, h, 0], s, k); this.quad([-X, 0, -Z], [0, 0, d], [0, h, 0], s, k); if (o.top !== false) this.quad([-X, h, Z], [w, 0, 0], [0, 0, -d], s); if (o.bottom ?? y > .3) this.quad([-X, 0, -Z], [w, 0, 0], [0, 0, d], s); };
    this.put(x, y, z, o.rot ?? 0, f);
  }
  /** 立柱、罐体、圆台。r1 是顶面半径 */
  cyl(x: number, y: number, z: number, r: number, h: number, o: { r1?: number; n?: number; cap?: boolean; bottom?: boolean; step?: number } = {}) {
    const n = o.n ?? 12, r1 = o.r1 ?? r, sl = (r - r1) / Math.hypot(h, r - r1 || 1e-9), m = Math.max(1, Math.round(h / (o.step ?? 99))); this.put(x, y, z, 0, () => {
      const b = this.b.p.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), R = r + (r1 - r) * j / m; this.v(c * R, h * j / m, s * R, c, sl, s, a * r, h * j / m); if (i < n && j < m) { const q = b + j * (n + 1) + i; this.b.i.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } }
      for (const top of [true, false]) { if (top ? o.cap === false || r1 < .001 : !o.bottom) continue; const R = top ? r1 : r, Y = top ? h : 0, c = this.v(0, Y, 0, 0, top ? 1 : -1, 0, 0, 0); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; this.v(Math.cos(a) * R, Y, Math.sin(a) * R, 0, top ? 1 : -1, 0, Math.cos(a) * R, Math.sin(a) * R); if (i < n) top ? this.b.i.push(c, c + i + 2, c + i + 1) : this.b.i.push(c, c + i + 1, c + i + 2); } } });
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
  wall(x0: number, z0: number, x1: number, z1: number, o: { h?: number; t?: number; y?: number; doors?: { at: number; w: number; h?: number; leaf?: RGB | false }[]; step?: number; glass?: boolean } = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0), h = o.h ?? 3.4, t = o.t ?? .12, y = o.y ?? 0, rot = -Math.atan2(z1 - z0, x1 - x0), ds = [...o.doors ?? []].sort((a, b) => a.at - b.at), P = this.w(x0, 0, z0), Q = this.w(x1, 0, z1); let c = 0;
    const seg = (a: number, b: number, yy: number, hh: number) => { if (b - a < .02 || hh < .02) return; this.box((a + b) / 2, yy, 0, b - a, hh, t, { step: o.step ?? 2.4, bottom: yy > y + .1 }); if (yy < y + 1 && !o.glass) { const s = (v: number) => [P[0] + (Q[0] - P[0]) * v / L, P[2] + (Q[2] - P[2]) * v / L]; this.occ.push(...s(a), ...s(b)); } };
    this.put(x0, 0, z0, rot, () => { for (const d of ds) { const a = d.at - d.w / 2, b = d.at + d.w / 2, dh = d.h ?? 2.2; seg(c, a, y, h); seg(a, b, y + dh, h - dh); c = b; if (d.leaf) { const [m, ti, e] = [this.mat, this.tint, this.emi]; this.m(M.Metal, d.leaf); this.box(a - Math.min(.42, d.w * .4), y, t * .9, d.w * .86, dh - .04, .05); this.mat = m; this.tint = ti; this.emi = e; } } seg(c, L, y, h); });
  }
  /** 弧墙。gaps 是开口的角度区间 */
  arc(r: number, a0: number, a1: number, o: { h?: number; t?: number; y?: number; gaps?: [number, number][]; seg?: number; step?: number; lintel?: number } = {}) {
    const cuts = [a0, ...(o.gaps ?? []).filter(g => g[1] > a0 && g[0] < a1).sort((a, b) => a[0] - b[0]).flatMap(g => [Math.max(a0, g[0]), Math.min(a1, g[1])]), a1], p = (a: number) => [r * Math.sin(a), -r * Math.cos(a)];
    for (let k = 0; k < cuts.length - 1; k++) { const n = Math.max(1, Math.round((cuts[k + 1] - cuts[k]) * r / (o.seg ?? 2.4))); for (let i = 0; i < n; i++) { const a = p(cuts[k] + (cuts[k + 1] - cuts[k]) * i / n), b = p(cuts[k] + (cuts[k + 1] - cuts[k]) * (i + 1) / n); if (k % 2 === 0) this.wall(a[0], a[1], b[0], b[1], o); else if (o.lintel) this.wall(a[0], a[1], b[0], b[1], { ...o, y: (o.y ?? 0) + o.lintel, h: (o.h ?? 3.4) - o.lintel }); } }
  }
  /** 灯：发光灯具 + 烘焙光源 */
  lamp(x: number, y: number, z: number, o: { w?: number; d?: number; rot?: number; c?: RGB; i?: number; r?: number; hide?: boolean } = {}) {
    const c = o.c ?? [1, .97, .9]; if (!o.hide) { const s = [this.mat, this.tint, this.emi] as const; this.m(M.Plain, c, 1); this.box(x, y, z, o.w ?? 1.2, .06, o.d ?? .16, { rot: o.rot, bottom: true }); this.mat = s[0]; this.tint = s[1]; this.emi = s[2]; }
    const p = this.w(x, 0, z); this.lights.push({ x: p[0], y: this.ty + y - .1, z: p[2], c, i: (o.i ?? 7) * 1.7, r: (o.r ?? 11) * 1.25 });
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
        const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2], nx = b.n[k * 4], ny = b.n[k * 4 + 1], nz = b.n[k * 4 + 2]; for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], pos[k * 3 + a]); hi[a] = Math.max(hi[a], pos[k * 3 + a]); nor[k * 4 + a] = Math.round(b.n[k * 4 + a] * 127); } nor[k * 4 + 3] = b.n[k * 4 + 3];
        let r = this.ambient[0], g = this.ambient[1], bl = this.ambient[2]; const L = grid.get(key(Math.floor(x / G), Math.floor(z / G))), sx = x + nx * .16, sz = z + nz * .16;
        if (L) for (const l of L) { const dx = l.x - sx, dy = l.y - y, dz = l.z - sz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l.r * l.r || Math.abs(dy) > 9) continue; const d = Math.sqrt(d2) || .1, nl = (nx * dx + ny * dy + nz * dz) / d, f = (1 - d / l.r) ** 2 * l.i * ((Math.max(0, nl) + .12) / (2.4 + d2) + .011); /* 末项近似室内反弹光 */ if (f < .004 || blocked(sx, sz, l.x, l.z)) continue; r += l.c[0] * f; g += l.c[1] * f; bl += l.c[2] * f; }
        const q = b.f[k] * 63.75; lit[k * 4] = Math.min(255, r * q); lit[k * 4 + 1] = Math.min(255, g * q); lit[k * 4 + 2] = Math.min(255, bl * q); lit[k * 4 + 3] = 255; for (let a = 0; a < 4; a++) col[k * 4 + a] = cl(b.c[k * 4 + a]) * 255;
      }
      const c: [number, number, number] = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]; out.push({ key: b.key, lod: b.lod, when: b.when, pos, nor, uv: new Float32Array(b.u), col, lit, idx: new Uint32Array(b.i), centre: c, radius: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 });
    }
    return out;
  }
}
export const buffers = (c: Chunk[]): Transferable[] => c.flatMap(k => [k.pos.buffer, k.nor.buffer, k.uv.buffer, k.col.buffer, k.lit.buffer, k.idx.buffer] as Transferable[]);
