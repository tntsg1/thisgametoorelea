// 大裂谷西边连绵上百公里的核弹坑（438 章，转述），坑里到处是战争残骸（504 章，转述）。
// 坑的数目、大小和分布是推测：按爆坑的常见比例，深约为半径的四分之一，坑沿隆起，新坑压着旧坑。
import type { GroundOverlay, TerrainPatch } from '../../../contracts/world.ts';
import { Surf } from '../../../contracts/world.ts';
import coords from '../../../data/coords.json';
import { anchorAt, site } from '../../shared/geo.ts';
import { MAT } from '../../shared/style.ts';
import { noise2, rng, smooth } from '../../shared/noise.ts';
import type { GroundX } from '../../shared/terrain.ts';
import { COL, Pen, blend, seeded, type Out } from './kit.ts';
import { WET } from './wet.data.ts';

/** 中心按坐标表推算，和标注的算法相同（src/atlas/places.ts） */
const C = (coords as unknown as Record<string, { from: string; e: number; n: number }>).dlg_crater, B = anchorAt(C.from, 630)!, O = B.site.toLL(B.x, B.z), M = site(`ll:${O.lon},${O.lat}`).toLL(C.e * 1e3, -C.n * 1e3);
export const FIELD = `ll:${M.lon.toFixed(4)},${M.lat.toFixed(4)}`;
/** 半长、半宽（米）：东西向一条带子 */
const HX = 54000, HZ = 25000, GRID = 4000;
export interface Pit { x: number; z: number; r: number; d: number; s: number }
let pits: Pit[] | undefined, hash: Map<number, number[]> | undefined; const key = (i: number, j: number) => (i + 500) * 1000 + j + 500;
/** 排好的全部弹坑，含压在河道上的 */
export function every(): Pit[] {
  const r = rng('弹坑'), pits: Pit[] = []; for (let n = 0; n < 430 && pits.length < 300; n++) { const u = (n % 2 ? r() * 2 - 1 : r() + r() - 1) * HX * .98, w = HZ * Math.sqrt(Math.max(0, 1 - (u / HX) ** 2)), z = (r() + r() - 1) * w + 4200 * Math.sin(u / 14000), q = r(), R = q < .03 ? 2100 + r() * 900 : q < .14 ? 1100 + r() * 900 : q < .5 ? 520 + r() * 520 : 220 + r() * 300; pits.push({ x: u, z, r: R, d: (R > 1500 ? .15 : .22) * R * (.8 + .35 * r()), s: r() * 100 }); }
  // 标注所在的地方是最密的一片：几个大坑互相叠压
  for (const [x, z, R, k] of [[760, -520, 1080, .2], [-690, 330, 560, .24], [180, 720, 330, .25], [-240, -900, 240, .26], [-1500, -700, 760, .21], [1500, 900, 420, .24]]) pits.push({ x, z, r: R, d: R * k, s: r() * 100 }); return pits;
}
function setup() {
  // 压到河的坑不要：河水早把它冲平了（推测）
  pits = every().filter(p => { for (let i = 0; i < WET.length; i += 2) if (Math.abs(WET[i] - p.x) < 1 && Math.abs(WET[i + 1] - p.z) < 1) return false; return true; });
  // 先大后小：小坑打在大坑上面
  pits.sort((a, b) => b.r - a.r); hash = new Map(); pits.forEach((p, n) => { const e = p.r * 2.7; for (let i = Math.floor((p.x - e) / GRID); i <= Math.floor((p.x + e) / GRID); i++) for (let j = Math.floor((p.z - e) / GRID); j <= Math.floor((p.z + e) / GRID); j++) { const k = key(i, j); (hash!.get(k) ?? hash!.set(k, []).get(k)!).push(n); } });
}
export const list = (): Pit[] => { if (!pits) setup(); return pits!; };
export const S = { h: 0, burnt: 0, wall: 0 };
/** 弹坑对地面的改动：高差、焦土程度、坑壁程度，写进 S */
export function shape(x: number, z: number): typeof S {
  if (!pits) setup(); S.h = S.burnt = S.wall = 0; const c = hash!.get(key(Math.floor(x / GRID), Math.floor(z / GRID))); if (!c) return S; for (const n of c) { const p = pits![n], dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > p.r * 2.7) continue; const a = Math.atan2(dz, dx), wob = 1 + .09 * noise2(Math.cos(a) * 1.7 + p.s, Math.sin(a) * 1.7, 5) + .035 * noise2(Math.cos(a) * 6 + p.s, Math.sin(a) * 6, 6), t = d / (p.r * wob);
    let own: number; const rim = p.r * .055; if (t < 1) { const flat = .28, k = smooth(flat, 1, t); own = -p.d + (p.d + rim) * (k * .35 + .65 * Math.pow(k, 1.7)); /* 坑壁上的滑塌台阶 */ own += p.d * .045 * Math.sin(k * 9.4 + 2.5 * noise2(Math.cos(a) * 3 + p.s, Math.sin(a) * 3, 8)) * smooth(.05, .3, k) * (1 - smooth(.85, 1, k)); } else own = rim * Math.exp(-(t - 1) * 3.4) * (1 + .55 * smooth(1, 1.2, t) * noise2(Math.cos(a) * 11 + p.s, Math.sin(a) * 11 + t * .8, 9)) + p.r * .006 * (noise2(x / p.r * 7, z / p.r * 7, 10) + .5 * noise2(x / 38, z / 38, 11)) * smooth(1, 1.15, t) * (1 - smooth(1.2, 2.1, t));
    const keep = smooth(.82, 1.25, t); S.h = S.h * keep + own * (t < 1 ? 1 : 1 - smooth(1.6, 2.3, t)); S.burnt = Math.max(S.burnt * (.4 + .6 * keep), 1 - smooth(.7, 1.9, t)); S.wall = Math.max(S.wall * keep, smooth(.25, .5, t) * (1 - smooth(.9, 1.05, t))); } return S;
}
/** 焦土：坑底熔成黑褐色的硬壳，坑壁发灰，往外是一道道抛射出去的浅色碎土 */
export const scorch: GroundOverlay = { id: 'rift:scorch', siteKey: FIELD, bounds: [-HX - 6000, -HZ - 9000, HX + 6000, HZ + 9000], order: 29, draw(c, v) {
  if (v.pxPerM < .0015) return; c.save(); for (const [n, p] of list().entries()) { const R = p.r * 3; if (p.x + R < v.minX || p.x - R > v.maxX || p.z + R < v.minZ || p.z - R > v.maxZ || p.r * v.pxPerM < 1.5) continue; const r = rng('抛射' + n), N = p.r * v.pxPerM > 60 ? 240 : 40, blob = (k: number, col: string, al: number, w: number) => { c.globalAlpha = al; c.fillStyle = col; c.beginPath(); for (let i = 0; i <= N; i++) { const a = i / N * 6.28318, C = Math.cos(a), D = Math.sin(a), q = p.r * k * (1 + w * noise2(C * 2.6 + p.s, D * 2.6 + k, 12) + w * .5 * noise2(C * 8 + p.s, D * 8 + k * 3, 13) + (N > 40 ? w * .3 * noise2(C * 23 + p.s, D * 23 + k * 7, 14) + w * .2 * noise2(C * 61, D * 61 + p.s + k * 9, 15) : 0)); if (i) c.lineTo(p.x + Math.cos(a) * q, p.z + Math.sin(a) * q); else c.moveTo(p.x + Math.cos(a) * q, p.z + Math.sin(a) * q); } c.closePath(); c.fill(); };
    if (p.r * v.pxPerM > 5) for (let i = 0; i < 26; i++) { const a = r() * 6.283, w = .025 + r() * .07, L = p.r * (1.5 + r() * r() * 1.6), b = p.r * .95; c.globalAlpha = .07 + r() * .1; c.fillStyle = r() < .6 ? MAT.concrete : MAT.graphite; c.beginPath(); c.moveTo(p.x + Math.cos(a - w) * b, p.z + Math.sin(a - w) * b); c.lineTo(p.x + Math.cos(a - w * .3) * L, p.z + Math.sin(a - w * .3) * L); c.lineTo(p.x + Math.cos(a + w * .3) * L, p.z + Math.sin(a + w * .3) * L); c.lineTo(p.x + Math.cos(a + w) * b, p.z + Math.sin(a + w) * b); c.closePath(); c.fill(); }
    blob(1.75, MAT.graphite, .10, .3); blob(1.35, MAT.graphite, .13, .22); blob(1.06, MAT.soil, .34, .1); blob(.92, MAT.graphite, .22, .1); blob(.66, MAT.graphite, .16, .16); for (let i = 0; i < 14; i++) blob(.60 - i * .031, i & 1 ? MAT.asphalt : MAT.graphite, .08, .16 + i * .025);
  } c.restore(); } };
export const craterPatch: TerrainPatch = {
  id: 'rift:craters', siteKey: FIELD, order: 4, bounds: [-HX - 6000, -HZ - 9000, HX + 6000, HZ + 9000],
  apply(x, z, _c, g) { if (g.water > -1e8) return; const s = shape(x, z); if (s.h === 0 && s.burnt === 0) return; g.h += s.h; g.veg *= 1 - .92 * s.burnt; const q = g as GroundX; q.ridge = (q.ridge ?? 0) * (1 - .6 * s.burnt); if (s.burnt > .15) { g.surf = s.wall > .5 ? Surf.Gravel : s.burnt > .97 ? Surf.Mud : Surf.Rubble; g.surfW = Math.max(g.surfW, .55 * smooth(.15, .8, s.burnt)); } },
};

// ───────── 残骸 ─────────
/** 一处残骸堆：中心、边长、朝向种子 */
export interface Heap { id: number; x: number; z: number }
export const SPAN = 260, CELLS = 14;
export function heaps(): Heap[] { const o: Heap[] = []; for (const [n, p] of list().entries()) { if (p.r < 300) continue; const r = seeded('残骸', n), k = Math.min(7, 1 + Math.floor(p.r / 420)); for (let i = 0; i < k; i++) { const a = r() * 6.283, t = i === 0 ? r() * .2 : .15 + r() * 1.15; o.push({ id: o.length, x: p.x + Math.cos(a) * p.r * t, z: p.z + Math.sin(a) * p.r * t }); } } return o; }
/** 残骸：烧毁的坦克、卡车车架、坠毁的机体、断掉的炮管、掩体碎块。ground 给出相对高度 */
export function heap(o: Out, id: number, ground: (x: number, z: number) => number) {
  const p = new Pen(o), m = p.m, lod = o.lod, r = seeded('残骸堆', id), burnt = () => blend(blend(COL.graphite, COL.rust, .35 + r() * .5), COL.soil, r() * .35, .7 + r() * .4), n = 9 + Math.floor(r() * 9), rust = (seed: number) => p.mat('metal', 'rust', burnt(), { seed, wear: 1, soot: .7 });
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * SPAN * .44, x = Math.cos(a) * d, z = Math.sin(a) * d, y = ground(x, z), h = r() * 6.283, k = r(), tip = (r() - .5) * .5; m.frame(x, y, z, Math.cos(h), Math.sin(h), Math.abs(tip) > .1 ? tip * .5 : 0, r() * 6.283);
    if (k < .42) { // 主战坦克：半埋、炮塔歪斜或掀翻
      const s = 1 + r() * .35, sink = -.3 - r() * .7; rust(i); m.box(0, sink, 0, 3.5 * s, sink + 1.25 * s, 1.1 * s); for (const e of [-1, 1]) { m.box(0, sink, e * 1.55 * s, 3.8 * s, sink + 1.0 * s, .34 * s); if (lod > 2) for (let q = -3; q <= 3; q++) m.limb([[q * .98 * s, sink + .45 * s, e * 1.2 * s], [q * .98 * s, sink + .45 * s, e * 1.98 * s]], [.42 * s, .42 * s], 10, true); }
      const off = r() < .3 ? 5 + r() * 5 : 0, th = (r() - .5) * 2.4, ty = off ? .2 : sink + 1.25 * s, c = Math.cos(th), q = Math.sin(th); m.tube(off, ty, off * .4, 1.5 * s, ty + .85 * s, 1.15 * s, 9); m.limb([[off + c * 1.2, ty + .45 * s, off * .4 + q * 1.2], [off + c * 6.2 * s, ty + (.45 - r() * .7) * s, off * .4 + q * 6.2 * s]], [.17, .12], 7, true);
    } else if (k < .62) { rust(i + 40); m.box(0, .1, 0, 3.6, .45, .9); for (const e of [-2.4, 2.2]) for (const f of [-1, 1]) if (r() < .7) m.limb([[e, .35, f * .8], [e, .35, f * 1.15]], [.5, .5], 9, true); m.box(2.4, .45, 0, .9, 1.9, 1.05); if (lod > 1) for (let q = 0; q < 4; q++) { m.bar([-2.8 + q * 1.2, .45, 1], [-2.9 + q * 1.2, 1.9, .9], .1); m.bar([-2.8 + q * 1.2, 1.9, .9], [-2.8 + q * 1.2, 2.1, -.9], .1); }
    } else if (k < .74) { // 坠毁的机体
      const L = 11 + r() * 13, R = 1.1 + r() * 1.1; rust(i + 80); m.limb([[-L * .5, .3, 0], [-L * .2, .9, 0], [L * .2, .8, .3], [L * .42, .1, .6]], [R * .4, R, R * .95, R * .5], lod > 1 ? 12 : 7); m.poly([[-1, .9, 0], [2.5, .8, 0], [.5, .4, L * .55], [-1.8, .5, L * .55]]); m.poly([[2.5, .82, 0], [-1, .92, 0], [-1.8, .52, L * .55], [.5, .42, L * .55]]); m.poly([[-L * .5, .3, .1], [-L * .38, .6, .1], [-L * .46, 3.2, .3], [-L * .54, 3, .3]]); m.poly([[-L * .38, .6, 0], [-L * .5, .3, 0], [-L * .54, 3, .2], [-L * .46, 3.2, .2]]); if (lod > 1) for (let q = 0; q < 5; q++) { const b = -L * .15 + q * L * .08; m.limb([[b, R * 1.9, 0], [b, R * 1.2, R], [b, .1, R * 1.1]], [.08, .08, .08], 5); }
    } else if (k < .88) { p.mat('bigwall', 'concrete_worn', blend(COL.concrete, COL.soil, .4 + r() * .3, .75), { seed: i, wear: 1, soot: .5 }); const w = 3 + r() * 4, H = 1.5 + r() * 2.4; m.box(0, -1, 0, w, H, .5 + r() * .6); m.box(w * .8, -1, 2.2, .5, H * .7, 2.4); if (r() < .6) m.box(-w * .3, -.4, 3 + r() * 2, 1.4, .8, 1.1); if (lod > 1) { p.mat('plain', 'rust', COL.rust, { wear: 1 }); for (let q = 0; q < 7; q++) m.bar([-w + q * w * .3, H - .2, 0], [-w + q * w * .3 + (r() - .5), H + .5 + r(), (r() - .5)], .05); }
    } else { rust(i + 120); m.bar([0, -.5, 0], [1.5, 8 + r() * 9, 1], .4); m.bar([1.5, 7, 1], [6, 5, 3], .25); m.box(0, -.4, 0, 1.6, .7, 1.6); }
  }
  // 散落的铁板、履带、炮弹壳
  for (let i = 0; i < (lod > 1 ? 90 : 24); i++) { const a = r() * 6.283, d = Math.sqrt(r()) * SPAN * .5, x = Math.cos(a) * d, z = Math.sin(a) * d, h = r() * 6.283; m.frame(x, ground(x, z), z, Math.cos(h), Math.sin(h)); rust(i % 90); const w = .3 + r() * 1.5, t = .2 + r() * .9, y = .05 + r() * .3, e = (r() - .5) * .8; m.quad([[-w, y, -t], [w, y + e, -t], [w, y + e, t], [-w, y, t]], [0, 1, 0], [[0, 0], [w * 2, 0], [w * 2, t * 2], [0, t * 2]]); m.quad([[-w, y - .05, t], [w, y + e - .05, t], [w, y + e - .05, -t], [-w, y - .05, -t]], [0, -1, 0], [[0, 0], [w * 2, 0], [w * 2, t * 2], [0, t * 2]]); }
}
/** 残骸堆要的地面格：格数、格距、半边长 */
export const GN = 27, GD = SPAN * 1.1 / (GN - 1), HALF = SPAN * .55;
/** 给 Worker 的任务：哪一类、第几堆、细节级别、周围的地面网格、中心海拔、下一堆脚高差、网格半宽和格距格数 */
export interface Job { kind: 'pit' | 'road' | 'power' | 'fort'; id: number; lod: number; h: Float32Array; base: number; dy: number; half: number; d: number; n: number }
