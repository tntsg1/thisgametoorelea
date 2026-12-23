// 裂谷和布格拉共用的小零件：输出容器、颜色、灯、桁架、栏杆、楼梯、管线。只在 Worker 和预览工具里用，纯函数。
import { MAT } from '../../shared/style.ts';
import { rng } from '../../shared/noise.ts';
import { Mesh, type Geo } from '../city/mesh.ts';
import type { Layer, StyName } from '../city/styles.ts';

export type C3 = [number, number, number];
/** 十六进制 → 0–1（sRGB，不转线性；顶点颜色按 sRGB 存） */
export const hex = (h: string): C3 => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as C3;
export const blend = (a: C3, b: C3, t: number, k = 1): C3 => a.map((v, i) => Math.min(1, (v + (b[i] - v) * t) * k)) as C3;
export const COL = Object.fromEntries(Object.entries(MAT).map(([k, v]) => [k, hex(v)])) as Record<keyof typeof MAT, C3>;

/** 岩壁一类自己带着色器的网格：坐标相对区块中心，nor 的第四个分量是天光遮蔽 */
export interface Rock { pos: Float32Array; nor: Int8Array; idx: Uint32Array }
/** 一个区块的产物。lamps 每盏四个数：坐标和强度；强度为负表示只在夜里亮。pools 是灯照亮的地面：坐标、半径、强度，只有挖开的能源储备用；lights 是交给引擎照亮周围的灯：坐标、光强、红绿蓝；walls 是会挡光的楼：中心、朝向、半长半宽、脚和顶的高度 */
export interface Out { m: Mesh; rock: Rock[]; lamps: number[]; pools: number[]; lights: number[]; walls: number[]; lod: number; /** 岩面往里缩的米数，生成投影网格时用 */ inset: number }
export const out = (cx: number, cz: number, cy: number, lod: number): Out => ({ m: new Mesh(cx, cz, cy), rock: [], lamps: [], pools: [], lights: [], walls: [], lod, inset: 0 });
export type Rnd = () => number;
export const seeded = (...k: (string | number)[]): Rnd => rng(k.join('|'));
export const pick = <T>(r: Rnd, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];

/** 局部坐标系：原点 (x,y,z)，s 轴方向 (ux,uz)。记下来，灯要换算成世界坐标 */
export class Pen {
  x = 0; y = 0; z = 0; ux = 1; uz = 0; readonly m: Mesh; readonly lod: number;
  constructor(readonly o: Out) { this.m = o.m; this.lod = o.lod; }
  at(x: number, y: number, z: number, ux = 1, uz = 0): this { this.x = x; this.y = y; this.z = z; this.ux = ux; this.uz = uz; this.m.frame(x, y, z, ux, uz); return this; }
  world(s: number, y: number, t: number): C3 { return [this.x + this.ux * s - this.uz * t, this.y + y, this.z + this.uz * s + this.ux * t]; }
  /** 灯：i 是强度；day 为真时白天也亮；pool 是照亮地面的半径，0 表示只是个亮点。灯龄不同，明暗差几倍；差不多每四盏坏一盏，坏了返回 false */
  lamp(s: number, y: number, t: number, i: number, day = false, pool = 0, drop = 0): boolean { const w = this.world(s, y, t), q = Math.sin(w[0] * 12.9898 + w[1] * 7.31 + w[2] * 78.233) * 43758.5453, k = q - Math.floor(q); if (k < .27) return false; const e = i * (.04 + .24 * k * k * k); this.o.lamps.push(w[0], w[1], w[2], day ? e : -e); if (pool > 0) { this.o.pools.push(w[0], w[1] - drop + .12, w[2], pool, day ? 1 : -1); this.o.lights.push(w[0], w[1], w[2], Math.min(60, pool * pool * .17) * (.2 + 1.05 * k * k), 1, .7, .4); } return true; }
  mat(sty: StyName, layer: Layer, tint: C3 | number[], o: Parameters<Mesh['mat']>[3] = {}): this { this.m.mat(sty, layer, tint, o); return this; }
  /** 楼：四面墙按整数开间对齐，back 为真时不画背面（贴着山）；floor 画底面 */
  block(s0: number, s1: number, t0: number, t1: number, y0: number, y1: number, o: { back?: boolean; floor?: boolean; ao?: number; v0?: number } = {}) {
    const q = { v0: o.v0 ?? 0, ao0: o.ao }, m = this.m; if (y1 - y0 > 2.5 && Math.min(s1 - s0, t1 - t0) > 2) { const c = this.world((s0 + s1) / 2, 0, (t0 + t1) / 2); this.o.walls.push(c[0], c[2], this.ux, this.uz, (s1 - s0) / 2, (t1 - t0) / 2, this.y + y0, this.y + y1); } m.wall(s0, t0, s1, t0, y0, y1, q); m.wall(s1, t0, s1, t1, y0, y1, q); if (o.back !== false) m.wall(s1, t1, s0, t1, y0, y1, q); m.wall(s0, t1, s0, t0, y0, y1, q); if (o.floor) m.flat(s0, t0, s1, t1, y0, .5, true);
  }
  /** 屋面 */
  top(s0: number, s1: number, t0: number, t1: number, y: number, ao = 1) { this.m.flat(s0, t0, s1, t1, y, ao); }
  /** 女儿墙：外墙往上多出一截，内侧和压顶另画 */
  parapet(s0: number, s1: number, t0: number, t1: number, y: number, h = .9, w = .25) {
    const m = this.m, a = s0 + w, b = s1 - w, c = t0 + w, d = t1 - w; m.wall(s0, t0, s1, t0, y, y + h, { v0: 0, ao0: 1 }); m.wall(s1, t0, s1, t1, y, y + h, { v0: 0, ao0: 1 }); m.wall(s1, t1, s0, t1, y, y + h, { v0: 0, ao0: 1 }); m.wall(s0, t1, s0, t0, y, y + h, { v0: 0, ao0: 1 });
    m.wall(b, c, a, c, y, y + h, { v0: 0, ao0: .7 }); m.wall(b, d, b, c, y, y + h, { v0: 0, ao0: .7 }); m.wall(a, d, b, d, y, y + h, { v0: 0, ao0: .7 }); m.wall(a, c, a, d, y, y + h, { v0: 0, ao0: .7 });
    m.flat(s0, t0, s1, c, y + h); m.flat(s0, d, s1, t1, y + h); m.flat(s0, c, a, d, y + h); m.flat(b, c, s1, d, y + h);
  }
  /** 沿 s 方向的栏杆 */
  rail(s0: number, s1: number, t: number, y: number, step = 2.4, h = 1.1) { const m = this.m, n = Math.max(1, Math.round((s1 - s0) / step)); m.bar([s0, y + h, t], [s1, y + h, t], .07); m.bar([s0, y + h * .55, t], [s1, y + h * .55, t], .045); for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n; m.bar([s, y, t], [s, y + h, t], .06); } }
  /** 任意两点间的栏杆 */
  railTo(p: number[], q: number[], step = 2.4, h = 1.1) { const m = this.m, L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = Math.max(1, Math.round(L / step)), at = (k: number, e: number) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k + e, p[2] + (q[2] - p[2]) * k]; m.bar(at(0, h), at(1, h), .07); m.bar(at(0, h * .55), at(1, h * .55), .045); for (let i = 0; i <= n; i++) m.bar(at(i / n, 0), at(i / n, h), .06); }
  /** 直跑楼梯：从 p 到 q，宽 w；细节少时画成斜板 */
  stair(p: number[], q: number[], w: number, steps = true) {
    const m = this.m, dx = q[0] - p[0], dz = q[2] - p[2], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, H = q[1] - p[1], nx = -uz * w / 2, nz = ux * w / 2, n = steps ? Math.max(2, Math.round(Math.abs(H) / .19)) : 0;
    const P = (k: number, y: number, e: number) => [p[0] + ux * k + nx * e, y, p[2] + uz * k + nz * e];
    if (!steps) { m.quad([P(0, p[1], -1), P(0, p[1], 1), P(L, q[1], 1), P(L, q[1], -1)], [-ux * H / Math.hypot(L, H), L / Math.hypot(L, H), -uz * H / Math.hypot(L, H)], [[0, 0], [w, 0], [w, L], [0, L]]); }
    for (let i = 0; i < n; i++) { const a = L * i / n, b = L * (i + 1) / n, y0 = p[1] + H * i / n, y1 = p[1] + H * (i + 1) / n; m.quad([P(a, y0, -1), P(a, y0, 1), P(a, y1, 1), P(a, y1, -1)], [-ux, 0, -uz], [[0, 0], [w, 0], [w, .2], [0, .2]], .85); m.quad([P(a, y1, -1), P(a, y1, 1), P(b, y1, 1), P(b, y1, -1)], [0, 1, 0], [[0, 0], [w, 0], [w, .3], [0, .3]]); }
    for (const e of [-1, 1]) { const n3 = [nx * e / (w / 2), 0, nz * e / (w / 2)]; m.quad([P(0, p[1] - .5, e), P(L, q[1] - .5, e), P(L, q[1] + .05, e), P(0, p[1] + .05, e)], n3, [[0, 0], [L, 0], [L, .5], [0, .5]], .8); } m.quad([P(0, p[1] - .5, -1), P(0, p[1] - .5, 1), P(L, q[1] - .5, 1), P(L, q[1] - .5, -1)], [ux * H / Math.hypot(L, H), -L / Math.hypot(L, H), uz * H / Math.hypot(L, H)], [[0, 0], [w, 0], [w, L], [0, L]], .5);
  }
  /** 桁架：两根弦杆、竖杆、斜杆。p、q 是下弦两端，h 是高，w 是杆件粗细 */
  truss(p: number[], q: number[], h: number, step: number, w: number, web = true) {
    const m = this.m, L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = Math.max(2, Math.round(L / step)), at = (k: number, e: number) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k + e, p[2] + (q[2] - p[2]) * k];
    m.bar(at(0, 0), at(1, 0), w, w * 1.2); m.bar(at(0, h), at(1, h), w, w * 1.2); if (!web) return; for (let i = 0; i <= n; i++) { m.bar(at(i / n, 0), at(i / n, h), w * .7); if (i < n) m.bar(at(i / n, i % 2 ? 0 : h), at((i + 1) / n, i % 2 ? h : 0), w * .6); }
  }
  /** 悬垂的缆索 */
  cable(p: number[], q: number[], sag: number, r: number, n = 6) { const pts: number[][] = []; for (let i = 0; i <= n; i++) { const k = i / n; pts.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k - sag * 4 * k * (1 - k), p[2] + (q[2] - p[2]) * k]); } this.m.limb(pts, pts.map(() => r), 4); }
  /** 管子：直线段，圆截面 */
  pipe(p: number[], q: number[], r: number, n = 8, cap = false) { this.m.limb([p, q], [r, r], n, cap); }
}
/** 谷内天光：越往下看到的天越窄。y 海拔，返回 0–1；墙面在深渊里几乎收不到光 */
export function skyAtY(y: number, floor: number, width: number): number { if (y >= floor) return Math.min(1, .74 + .26 * Math.min(1, (y - floor) / 480)); const h = floor - y; return .74 * Math.max(.004, 1 - h / Math.hypot(h, width * .8)); }
/** 按海拔把遮蔽和底色压暗。城市着色器给遮蔽留了三成底，深处要连底色一起压 */
export function darken(g: Geo, cy: number, floor: number, width: number): Geo { const n = g.pos.length / 4; for (let i = 0; i < n; i++) { const k = skyAtY(g.pos[i * 4 + 1] / 32767 * g.sy + cy, floor, width); g.a0[i * 4 + 3] = Math.round(g.a0[i * 4 + 3] * k); if (k < .7 && g.a0[i * 4 + 1] !== GLOW) { const c = Math.pow(k / .7, .45); for (let j = 0; j < 3; j++) g.a1[i * 4 + j] = Math.round(g.a1[i * 4 + j] * c); } } return g; }
import { SI } from '../city/styles.ts';
const GLOW = SI.glow;
