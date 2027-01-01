// 大街和半空的路（都是推测，依据是 768 章：科技极高、日子极苦）：路面里嵌着导轨，每隔一段一道感应收费拱门；头顶一层磁悬浮货运线、一层公司员工专用的玻璃管道，
// 直通火石大厦；桥墩之间是铁皮摊子和窝棚。另有一条磁悬浮线横穿全城。
import { rng } from '../../shared/noise.ts';
import { jit, pick, type RGB } from '../city/city.ts';
import type { Item } from '../city/kit.ts';
import type { Mesh } from '../city/mesh.ts';
import { C as MC, mx } from '../city/pal.ts';
import { ROWS, corners } from '../city/posters.ts';
import { GLOW, image } from './signs.ts';

type P2 = [number, number];
const glow = (m: Mesh, c: RGB, lit: number, seed = 0) => m.mat('glow', 'concrete', c, { lit, green: 0, seed }), COLD = mx(MC.ceramic, MC.vaultBlue, .16), SKIN = mx(MC.graphite, MC.alloy, .38);
const CRATE: RGB[] = [mx(MC.rust, MC.graphite, .3), mx(MC.canvas, MC.graphite, .45), mx(MC.alloy, MC.graphite, .4), mx(MC.vaultBlue, MC.graphite, .4), mx(MC.olive, MC.graphite, .3)];
/** 桥面按这个平面走，地面高低不影响桥面平顺（和场地的整体坡度一致） */
const plane = (x: number, z: number): number => 1204 - x * .0058 - z * .0022;
/** 把截面 prof（t、高，逆时针看向 +s）沿 s 从 s0 拉到 s1，两头的高度各加 d0、d1 */
function pull(m: Mesh, prof: P2[], s0: number, s1: number, d0: number, d1: number, open = false): void {
  let u = 0; for (let i = 0; i < prof.length - (open ? 1 : 0); i++) { const [a, b] = prof[i], [c, d] = prof[(i + 1) % prof.length], l = Math.hypot(c - a, d - b); if (l < 1e-4) continue; m.quad([[s0, b + d0, a], [s1, b + d1, a], [s1, d + d1, c], [s0, d + d0, c]], [0, (a - c) / l, (d - b) / l], [[s0, u], [s1, u], [s1, u + l], [s0, u + l]]); u += l; }
}
const ring = (t: number, v: number, a: number, b: number, n: number): P2[] => Array.from({ length: n }, (_, i) => { const e = -i / n * Math.PI * 2; return [t + Math.cos(e) * a, v - Math.sin(e) * b]; });
const cap = (m: Mesh, prof: P2[], s: number, d: number, n: number): void => { const q = prof.map(([t, v]) => [s, v + d, t]); m.poly(n > 0 ? q : q.reverse(), [n, 0, 0]); };
/** 悬浮的货舱：八边形截面，底下透出导轨的光 */
function pod(m: Mesh, s: number, L: number, t: number, v: number, a: number, h: number, c: RGB, lod: number): void {
  const q: P2[] = [[t + a, v + h * .3], [t + a, v + h * .75], [t + a * .7, v + h], [t - a * .7, v + h], [t - a, v + h * .75], [t - a, v + h * .3], [t - a * .6, v], [t + a * .6, v]]; m.mat('metal', 'concrete', c, { wear: .35, soot: .2 }); pull(m, q, s - L / 2, s + L / 2, 0, 0); cap(m, q, s + L / 2, 0, 1); cap(m, q, s - L / 2, 0, -1); if (lod > 1) { glow(m, GLOW[1], .8); for (const e of [-1, 1]) m.box(s, v + h * .5, t + e * a, L * .42, v + h * .56, .05, { bottom: true }); }
}
/** 一段大街，长八十米，从 z0 往南 */
const STREET = 260, trunk = (z0: number, k: number): Item => ({ x: STREET, z: z0 + 40, r: 52, min: 0, hi: 40, build(m, y, lod, gy) {
  const zc = z0 + 40, r = rng(7500 + k), D = plane(STREET, zc) - y, d0 = plane(STREET, z0) - y - D, d1 = plane(STREET, z0 + 80) - y - D, F = (dy = 0) => m.frame(STREET, y + dy, zc, 0, 1); // s 朝南，t 朝西
  // 桥墩：下半截托货运线，两支斜臂抱着上面的玻璃管道
  const piers = [-20, 20]; m.mat('plain', 'concrete', mx(MC.graphite, MC.concrete, .3), { wear: .6, soot: .5 }); for (const s of piers) m.box(s, -1.5, 0, 1.7, D + 11.6, 1.1, { top: false });
  F(D); m.mat('metal', 'concrete', SKIN, { wear: .45, soot: .35 }); for (const s of piers) for (const e of [-1, 1]) { m.bar([s, 9.5, e * .8], [s, 13, e * 5.4], 1); m.bar([s, 13, e * 5.4], [s, 31, e * 3.2], .8); }
  pull(m, [[4.6, 12.4], [5.2, 13.6], [4.4, 14.2], [-4.4, 14.2], [-5.2, 13.6], [-4.6, 12.4], [-1.6, 11.4], [1.6, 11.4]], -40, 40, d0, d1); glow(m, GLOW[1], .85, 2); for (const t of [-2.4, 2.4]) pull(m, [[t + .22, 14.26], [t - .22, 14.26]], -40, 40, d0, d1, true); for (const e of [-1, 1]) pull(m, e > 0 ? [[5.24, 13.3], [5.24, 13.62]] : [[-5.24, 13.62], [-5.24, 13.3]], -40, 40, d0, d1, true);
  // 员工专用的玻璃管道
  m.mat('curtainG', 'concrete', mx(MC.alloy, MC.ceramic, .3), { wear: .05, lit: 1, seed: 3 }); pull(m, ring(0, 34, 3.1, 2.8, lod < 1 ? 6 : 12), -40, 40, d0, d1); m.mat('metal', 'concrete', mx(MC.ceramic, MC.alloy, .4), { wear: .2 }); pull(m, [[1.5, 31], [2, 31.7], [-2, 31.7], [-1.5, 31]], -40, 40, d0, d1); glow(m, COLD, .9, 4); pull(m, [[-.5, 30.95], [.5, 30.95]], -40, 40, d0, d1, true); if (lod < 1) { F(); return; }
  if (lod > 1) { m.mat('metal', 'concrete', mx(MC.ceramic, MC.alloy, .5), { wear: .2 }); for (let s = -35; s < 40; s += 10) pull(m, ring(0, 34, 3.25, 2.95, 12), s - .18, s + .18, 0, 0); }
  // 悬浮货舱
  for (let s = -32; s < 36; s += 16) for (const t of [-2.4, 2.4]) if (r() < .5) pod(m, s + r() * 4, 11, t, 14.9, 1.7, 3.3, jit(r, mx(pick(r, [MC.alloy, MC.rust, MC.vaultBlue, MC.ceramic]), MC.graphite, .45), .06), lod);
  // 收费拱门：扫过去就扣钱
  if (!(k % 2)) { const A = 26, B = 25, N = lod < 2 ? 8 : 14, P = (i: number, q: number): [number, number, number] => { const e = i / N * Math.PI; return [0, Math.sin(e) * (B - q) - 1, Math.cos(e) * (A - q)]; }; m.mat('metal', 'concrete', SKIN, { wear: .4 }); for (let i = 0; i < N; i++) m.bar(P(i, 0), P(i + 1, 0), 1.3); glow(m, GLOW[0], .95, 6); for (let i = 0; i < N; i++) m.bar(P(i, .9), P(i + 1, .9), .24); for (const e of [-1, 1]) { m.frame(STREET, y + D, zc, e, 0); for (const u of [-14.5, 14.5]) { m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .1), { wear: .4 }); m.box(u, 16.4, 1.1, 7.6, 20.4, .3, { bottom: true }); image(m, corners(ROWS[0]), u, 18.4, 1.45, 14.8, 3.7, GLOW[0], .95, 8); } } F(D); }
  F();
  // 公司的悬浮车：黑色、贴地飞，底下一圈冷光
  for (let i = 0; i < 4; i++) { const t = (i & 1 ? 1 : -1) * (i < 2 ? 11 : 15.8), s = -36 + r() * 72, h = gy(STREET - t, zc + s) - y + .55; if (r() < .45) continue; m.mat('metal', 'concrete', mx(MC.graphite, pick(r, [MC.alloy, MC.rust, MC.vaultBlue]), .15), { wear: .1 }); m.box(s, h, t, 2.5, h + .62, 1.02, { bottom: true }); m.mat('curtainG', 'concrete', MC.graphite, { lit: .2, wear: 0 }); m.box(s, h + .62, t, 1.35, h + 1.12, .86); glow(m, i & 1 ? COLD : GLOW[0], .9, i); m.box(s, h - .06, t, 2.2, h, .8, { bottom: true, top: false }); if (lod > 1) for (const e of [-1, 1]) { glow(m, e > 0 === !!(i & 1) ? COLD : GLOW[0], 1, i); m.box(s + e * 2.5, h + .3, t, .04, h + .42, .9, { bottom: true }); } }
  // 付费步道：交了钱走顶棚底下发光的自动步道，没交钱的走外边没灯的水泥地
  for (const e of [-1, 1]) { const G0 = gy(STREET - e * 29, zc) - y, T = e * 29; m.mat('metal', 'concrete', SKIN, { wear: .4, soot: .4 }); m.box(0, G0 + 4.4, T, 39, G0 + 4.75, 2.3, { bottom: true }); glow(m, GLOW[1], .7, k); m.box(0, G0 + 4.3, T + e * 2.2, 39, G0 + 4.42, .1, { bottom: true }); glow(m, COLD, .16, k); m.box(0, G0 + .02, T, 38, G0 + .2, 1.5); if (lod < 2) continue;
    m.mat('metal', 'concrete', SKIN, { wear: .4, soot: .4 }); for (let s = -36; s < 40; s += 12) m.box(s, G0, T + e * 2.1, .16, G0 + 4.4, .16); for (const f of [-1, 1]) { m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .15), { wear: .4 }); for (const u of [-1.7, 0, 1.7]) m.box(f * 38.4, G0, T + u, .5, G0 + 1.15, .16); glow(m, GLOW[0], .95, k); for (const u of [-.85, .85]) m.box(f * 38.4, G0 + .85, T + u, .05, G0 + .97, .66, { bottom: true }); m.box(f * 38.9, G0 + 3.5, T, .06, G0 + 4.2, 1.9, { bottom: true }); } }
  // 桥墩之间的铁皮摊子和窝棚
  for (let s = -35; s < 37; s += 7) { if (Math.abs(Math.abs(s) - 20) < 4 || r() < .12) continue; const e = r() < .5 ? 1 : -1; m.mat('shack', pick(r, ['corrugated', 'rust', 'plaster']), jit(r, pick(r, CRATE), .12), { wear: .9, lit: .8, seed: r() * 255 }); m.box(s, 0, 0, 2.9, 3 + r() * 1.4, 2.4); if (r() < .5) m.box(s + r() - .5, 4.2, r() - .5, 2.4, 7 + r() * 2.5, 2.1, { bottom: true }); m.mat('plain', 'corrugated', mx(pick(r, [MC.rust, MC.vaultBlue, MC.canvas]), MC.graphite, .4), { wear: .9 }); for (const f of [-1, 1]) m.box(s, 2.7, f * 3.3, 3.1, 2.85, 1, { bottom: true }); glow(m, pick(r, GLOW), .85, r() * 255); m.box(s + r() - .5, 3.1, e * 3, 1.5 + r(), 4.1, .1); if (lod > 1) { m.mat('metal', 'rust', mx(MC.alloy, MC.graphite, .4), { wear: .7 }); for (const f of [-1, 1]) m.box(s, 0, f * 3.4, 2.3, .95, .45); if (lod > 2) for (let j = 0; j < 4; j++) { m.mat('plain', 'corrugated', jit(r, pick(r, CRATE), .15), { wear: .6 }); m.box(s - 1.6 + j, .95, (j & 1 ? 1 : -1) * 3.4, .3 + r() * .2, 1.2 + r() * .5, .3); } } }
} });
/** 横穿全城的磁悬浮线：架在高架快速路正上方，桥墩立在高架路的中央分隔带上。way 是高架路的中线 */
const FROM = -4300, TO = 4700, UP = 31;
function across(way: readonly (readonly number[])[]): Item[] {
  // 沿中线每八十米取一点，段与段首尾相接
  const q: P2[] = []; let left = 0; for (let i = 0; i + 1 < way.length; i++) { const [a, b] = [way[i], way[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (; left < L; left += 80) { const x = a[0] + (b[0] - a[0]) * left / L, z = a[1] + (b[1] - a[1]) * left / L; if (x > FROM && x < TO) q.push([x, z]); } left -= L; }
  return q.slice(1).map((b, k) => { const a = q[k], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, h = L / 2 + .15; return { x, z, r: 46, min: 0, hi: UP + 10, build(m, y, lod) {
    const D = plane(x, z) - y, e0 = plane(a[0], a[1]) - y - D, e1 = plane(b[0], b[1]) - y - D, V = UP; m.frame(x, y, z, ux, uz); m.mat('plain', 'concrete', mx(MC.graphite, MC.concrete, .3), { wear: .6, soot: .5 }); m.box(0, -1.5, 0, 1.3, D + V - 1, .8, { top: false }); m.frame(x, y + D, z, ux, uz); m.mat('metal', 'concrete', SKIN, { wear: .45, soot: .3 }); for (const e of [-1, 1]) m.bar([0, V - 5, e * .6], [0, V + .4, e * 5], 1);
    pull(m, [[5.6, V], [6.2, V + 1], [5.6, V + 1.6], [-5.6, V + 1.6], [-6.2, V + 1], [-5.6, V], [-1.6, V - 1.2], [1.6, V - 1.2]], -h, h, e0, e1); glow(m, GLOW[1], .9, 2); for (const t of [-3.2, 3.2]) pull(m, [[t + .25, V + 1.66], [t - .25, V + 1.66]], -h, h, e0, e1, true); for (const e of [-1, 1]) pull(m, e > 0 ? [[6.24, V + .6], [6.24, V + 1.05]] : [[-6.24, V + 1.05], [-6.24, V + .6]], -h, h, e0, e1, true);
    for (const t of [-3.2, 3.2]) if ((k * 7 + (t > 0 ? 3 : 0)) % 9 < 3) { const c = ring(t, V + 4.3, 1.75, 1.9, lod < 1 ? 6 : 10); m.mat('metal', 'concrete', mx(MC.ceramic, MC.graphite, .55), { wear: .25, soot: .2 }); pull(m, c, -h + 1, h - 1, e0, e1); cap(m, c, h - 1, e1, 1); cap(m, c, -h + 1, e0, -1); glow(m, GLOW[5], .85, k); for (const e of [-1, 1]) pull(m, e > 0 ? [[t + 1.8, V + 4.1], [t + 1.72, V + 5]] : [[t - 1.72, V + 5], [t - 1.8, V + 4.1]], -h + 3, h - 3, e0, e1, true); }
  } }; });
}
export const maglev = (way: readonly (readonly number[])[]): Item[] => [...Array.from({ length: 21 }, (_, i) => trunk(-2080 + i * 80, i)), ...across(way)];
