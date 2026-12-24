// 把城市外观的网格原样搬进剖面模型：外形只在 scenes/city 里写一遍，城里那座和剖开的这座从源头就一致。
// 用法：new Skin(外观, 章节, 中心, 朝向) 取出一处地标的全部构件，carry() 按需要裁一段搬进来。玻璃不搬（城里的玻璃后面是画出来的假房间），改由 band() 按同一条轮廓做真玻璃。
import { build as mass } from '../../scenes/city/mass.ts';
import { Mesh, unpack } from '../../scenes/city/mesh.ts';
import type { Item, Place } from '../../scenes/city/kit.ts';
import { LAYERS, STY } from '../../scenes/city/styles.ts';
import { M, type Kit, type RGB } from '../kit.ts';
import { C, L, type P } from './style.ts';

const NAMES = Object.keys(STY), /** 城里画成玻璃幕墙的几种 */ GLASS = new Set(['clear', 'wave', 'veil', 'brace', 'pane', 'curtain', 'curtainG']), /** 行人的衣服、树叶、树皮：换成剖面自己的人和树 */ DROP = new Set(['plaster', 'grass', 'bark', 'foliage', 'leaf_a', 'leaf_b']);
/** 半空间：保留 x·a + y·b + z·c ≤ d 的部分 */ export type Cut = [number, number, number, number];
export const below = (y: number): Cut => [0, 1, 0, y], above = (y: number): Cut => [0, -1, 0, -y], back = (z: number): Cut => [0, 0, 1, z], front = (z: number): Cut => [0, 0, -1, -z];
interface Tri { p: number[][]; /** 样式、层、底色、灯光 */ s: string; layer: string; c: RGB; lit: number; night: boolean }
export interface Look { /** 只要这些面 */ only?: (t: Tri) => boolean; cut?: Cut[]; /** 朝外、受天光的面，默认全是；返回 false 的按室内照明 */ sky?: (x: number, y: number, z: number, n: number[]) => boolean; /** 灯带亮多少 */ glow?: number; /** 换材质 */ mat?: (t: Tri) => [M, RGB] | undefined }

export class Skin {
  private items: Item[]; private c: number; private d: number;
  /** blds：连整栋的大楼也算进来，塔身上的棱线、楼顶就能照搬 */ constructor(place: Place, ch: number, readonly at: P, readonly turn: number, blds = false) { const e = place.era(ch); this.items = blds ? [...e.items, ...e.blds.map((b): Item => ({ x: b.x, z: b.z, r: Math.hypot(b.a, b.b), min: 0, build: (m, _y, lod) => mass(m, b, b.y ?? 0, lod) }))] : e.items; this.c = Math.cos(turn); this.d = Math.sin(turn); }
  /** 构件的中心在局部坐标的哪里、半径多大 */
  spots(): { i: number; x: number; z: number; r: number }[] { return this.items.map((o, i) => { const X = o.x - this.at[0], Z = o.z - this.at[1]; return { i, x: X * this.c + Z * this.d, z: -X * this.d + Z * this.c, r: o.r }; }); }
  /** 离 (x, z) 最近、半径差不多的那一件 */
  find(x: number, z: number, r = 0): number { let b = -1, e = 1e9; for (const s of this.spots()) { const d = Math.hypot(s.x - x, s.z - z) + (r ? Math.abs(s.r - r) : 0); if (d < e) { e = d; b = s.i; } } if (e > 1) throw new Error(`外观里 (${x}, ${z}) 没有构件`); return b; }
  private memo = new Map<number, Tri[]>();
  /** 一件构件最细一级的三角形，局部坐标。lod 2 省一些，给远处的次要构件 */
  tris(i: number, lod = 3): Tri[] {
    const key = i * 4 + lod, old = this.memo.get(key); if (old) return old; const m = new Mesh(this.at[0], this.at[1]), lf = new Mesh(this.at[0], this.at[1]); this.items[i].build(m, 0, lod, () => 0, lf); lf.free(); const g = m.done(), { pos, uv } = unpack(g), out: Tri[] = []; m.free();
    const v = (k: number) => { const x = pos[k * 3], z = pos[k * 3 + 2], a = g.nor[k * 4] / 127, b = g.nor[k * 4 + 2] / 127; return [x * this.c + z * this.d, pos[k * 3 + 1], -x * this.d + z * this.c, a * this.c + b * this.d, g.nor[k * 4 + 1] / 127, -a * this.d + b * this.c, uv[k * 2], uv[k * 2 + 1]]; };
    for (let t = 0; t < g.idx.length; t += 3) { const k = g.idx[t], layer = LAYERS[g.a0[k * 4]]; if (DROP.has(layer)) continue; out.push({ p: [v(k), v(g.idx[t + 1]), v(g.idx[t + 2])], s: NAMES[g.a0[k * 4 + 1]], layer, c: [g.a1[k * 4] / 255, g.a1[k * 4 + 1] / 255, g.a1[k * 4 + 2] / 255], lit: g.a2[k * 4 + 2] / 255, night: g.a2[k * 4 + 1] > 127 }); }
    this.memo.set(key, out); return out;
  }
  /** 花草不搬网格：草坪给出三角形，树给出位置和高矮，由剖面自己的草和树来画 */
  plants(i: number, lod = 3): { lawn: number[][][]; trees: { x: number; y: number; z: number; h: number }[] } {
    const m = new Mesh(this.at[0], this.at[1]), lf = new Mesh(this.at[0], this.at[1]); this.items[i].build(m, 0, lod, () => 0, lf); lf.free(); const g = m.done(), { pos } = unpack(g), lawn: number[][][] = [], T: { x: number; y: number; z: number; h: number; n: number }[] = []; m.free(); const v = (k: number) => { const x = pos[k * 3], z = pos[k * 3 + 2]; return [x * this.c + z * this.d, pos[k * 3 + 1], -x * this.d + z * this.c]; };
    for (let t = 0; t < g.idx.length; t += 3) { const layer = LAYERS[g.a0[g.idx[t] * 4]], p = [v(g.idx[t]), v(g.idx[t + 1]), v(g.idx[t + 2])]; if (layer === 'grass') lawn.push(p); if (layer !== 'bark') continue; const x = (p[0][0] + p[1][0] + p[2][0]) / 3, z = (p[0][2] + p[1][2] + p[2][2]) / 3, lo = Math.min(...p.map(q => q[1])), hi = Math.max(...p.map(q => q[1])); let c = T.find(q => Math.hypot(q.x - x, q.z - z) < 1.6); if (!c) T.push(c = { x, y: lo, z, h: 0, n: 1 }); c.y = Math.min(c.y, lo); c.h = Math.max(c.h, hi - c.y); }
    /* 树冠和草坪是同一种材质：树干附近、离地高的面是树冠 */ return { lawn: lawn.filter(p => { const x = (p[0][0] + p[1][0] + p[2][0]) / 3, y = Math.min(p[0][1], p[1][1], p[2][1]), z = (p[0][2] + p[1][2] + p[2][2]) / 3; return !T.some(q => Math.hypot(q.x - x, q.z - z) < 7 && y > q.y + .9); }), trees: T.map(({ n: _, ...q }) => q) };
  }
  /** 搬进来。画在当前的分区和坐标系里 */
  carry(k: Kit, i: number, o: Look & { lod?: number } = {}): number {
    let n = 0; const hold = k.outer; for (const t of this.tris(i, o.lod ?? 3)) {
      if (GLASS.has(t.s) || o.only && !o.only(t)) continue; let q = t.p; for (const [a, b, c, d] of o.cut ?? []) { q = clip(q, p => d - (p[0] * a + p[1] * b + p[2] * c)); if (q.length < 3) break; } if (q.length < 3) continue;
      const e = t.s === 'glow' || t.s === 'seam' || t.s === 'lamp', own = o.mat?.(t), [m, c] = own ?? look(t), x = (q[0][0] + q[1][0] + q[2][0]) / 3, y = (q[0][1] + q[1][1] + q[2][1]) / 3, z = (q[0][2] + q[1][2] + q[2][2]) / 3; k.outer = !e && (o.sky?.(x, y, z, q[0].slice(3, 6)) ?? true);
      if (e) { const w = Math.max(...t.c); k.m(M.Plain, t.c.map(v => v / w) as RGB, Math.min(1, (.35 + .6 * t.lit) * (o.glow ?? 1))); } else k.m(m, c); const f = q.map(p => k.v(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7])); for (let j = 1; j + 1 < f.length; j++) { k.tris(f[0], f[j], f[j + 1]); n++; }
    } k.outer = hold; return n;
  }
}
/** 多边形按一个平面裁开，顶点的法线和贴图坐标一起插值 */
function clip(q: number[][], f: (p: number[]) => number): number[][] { const o: number[][] = []; q.forEach((a, i) => { const b = q[(i + 1) % q.length], u = f(a), v = f(b); if (u >= 0) o.push(a); if (u >= 0 !== v >= 0) { const t = u / (u - v); o.push(a.map((w, j) => w + (b[j] - w) * t)); } }); return o; }
/** 城市材质换成剖面的贴图：浅色的壳是白板，深色的是金属和素面，铺地是地坪 */
function look(t: Tri): [M, RGB] { const [r, g, b] = t.c, v = (r + g + b) / 3, c = t.c.map(q => Math.min(.96, q * 1.07)) as RGB; return [t.s === 'pave' ? M.Floor : t.s === 'metal' && v > .7 ? M.Panel : t.s === 'metal' ? M.Metal : M.Plain, c]; }

/** 沿一条轮廓做玻璃幕墙：和城里 clear 那种样式一样，一格 4.8 米、细白框。cut 只要一半 */
export function band(k: Kit, p: P[], y0: number, y1: number, o: { bay?: number; keep?: (x: number, z: number) => boolean; rows?: number; c?: RGB } = {}) {
  const H = y1 - y0; p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) return; const n = Math.max(1, Math.round(l / (o.bay ?? 4.8))), dx = (b[0] - a[0]) / n, dz = (b[1] - a[1]) / n, r = -Math.atan2(dz, dx);
    for (let j = 0; j < n; j++) { const x = a[0] + dx * (j + .5), z = a[1] + dz * (j + .5); if (o.keep && !o.keep(x, z)) continue; k.clear(() => { k.m(M.Plain, [.75, .88, 1]); k.quad([a[0] + dx * j, y0, a[1] + dz * j], [dx, 0, dz], [0, H, 0]); }); k.shell(() => k.put(x, y0, z, r, () => { k.m(M.Plain, o.c ?? C.white); k.quad([-l / n / 2 - .07, 0, .09], [.14, 0, 0], [0, H, 0]); k.quad([-l / n / 2 + .07, 0, -.09], [-.14, 0, 0], [0, H, 0]); for (let e = 1; e < (o.rows ?? 1); e++) { const y = H * e / (o.rows ?? 1) - .06; k.quad([-l / n / 2, y, .09], [l / n, 0, 0], [0, .12, 0]); k.quad([l / n / 2, y, -.09], [-l / n, 0, 0], [0, .12, 0]); } })); } });
}
/** 朝里的一圈内墙。keep 选哪几段 */
export function lining(k: Kit, p: P[], y0: number, y1: number, o: { keep?: (x: number, z: number) => boolean; c?: RGB; m?: M; line?: boolean } = {}) {
  const s = p.reduce((t, q, i) => { const r = p[(i + 1) % p.length]; return t + q[0] * r[1] - r[0] * q[1]; }, 0) > 0; p.forEach((a0, i) => { const b0 = p[(i + 1) % p.length], [a, b] = s ? [a0, b0] : [b0, a0], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 12)); if (l < .05) return; for (let j = 0; j < n; j++) { const u = [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n], v = [a[0] + (b[0] - a[0]) * (j + 1) / n, a[1] + (b[1] - a[1]) * (j + 1) / n]; if (o.keep && !o.keep((u[0] + v[0]) / 2, (u[1] + v[1]) / 2)) continue; k.m(o.m ?? M.Panel, o.c ?? C.white); k.quad([u[0], y0, u[1]], [v[0] - u[0], 0, v[1] - u[1]], [0, y1 - y0, 0]); if (o.line !== false) { k.m(M.Plain, L.line, .7); const w = [(v[1] - u[1]) / l * n * -.03, (v[0] - u[0]) / l * n * .03]; k.quad([u[0] + w[0], y1 - .5, u[1] + w[1]], [v[0] - u[0], 0, v[1] - u[1]], [0, .07, 0]); } } });
}
