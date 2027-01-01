// 布格拉的地标：火石集团大厦（653 章，转述：高楼，顶层办公室有落地窗，能俯瞰城区和天边的荒原）、西南城区的巨蛋形生态公园（1062 章，转述）。
// 尺寸和细部是推测。
import { HUOSHI, corners } from '../city/posters.ts';
import { rng } from '../../shared/noise.ts';
import { jit, pick } from '../city/city.ts';
import type { Item } from '../city/kit.ts';
import type { Mesh } from '../city/mesh.ts';
import { C as MC, mx, PAL } from '../city/pal.ts';
import { BEACON, GLOW, lin3, row, image } from './signs.ts';
import { steel } from './tower.ts';

const T = Math.PI * 2;
/** 火石大厦：四片错开的钢板墙夹着一根玻璃芯，越往上越窄，顶上一层挑出来的全落地窗办公室 */
export function huoshi(x: number, z: number): Item {
  const H = 372; return { x, z, r: 90, min: 0, build(m, y, lod) {
    const r = rng(653), far = lod < 1; m.frame(x, y, z); m.aoLo = .85; const dark = mx(MC.graphite, MC.alloy, .22), mid = mx(MC.alloy, MC.graphite, .35);
    // 裙房：三层退台
    for (const [a, b, y0, y1] of [[66, 58, -3, 16], [54, 48, 16, 30], [44, 40, 30, 42]]) { m.mat('grid', 'concrete', dark, { seed: 4, wear: .25, lit: .8 }); m.box(0, y0, 0, a, y1, b, { top: false }); m.mat('roof', 'concrete_worn', PAL.roof[2], { wear: .4 }); m.flat(-a, -b, a, b, y1); }
    // 玻璃芯和四片板墙，板墙高低不一
    m.mat('curtain', 'concrete', mid, { seed: 11, wear: .15, lit: .9 }); m.box(0, 42, 0, 24, H - 14, 22, { top: false }); const slab = [[-29, 0, 5, 27, .93], [29, -2, 5, 25, .8], [3, -26, 21, 4.5, .87], [-4, 26, 19, 4.5, .7]]; for (const [s, t, a, b, k] of slab) { m.mat('armor', 'concrete', dark, { seed: s & 255, wear: .3 }); m.box(s, 30, t, a, H * k, b); }
    // 顶层办公室：四面挑出，整面落地窗；上面是停机坪
    m.mat('metal', 'concrete', mid, { seed: 7, wear: .3 }); m.box(0, H - 17, 0, 35, H - 13, 33, { bottom: true }); m.mat('curtainG', 'concrete', mx(MC.alloy, MC.ceramic, .2, .9), { seed: 9, wear: .05, lit: 1 }); m.box(0, H - 13, 0, 34, H - 3, 32, { top: false }); m.mat('metal', 'concrete', dark, { seed: 7, wear: .3 }); m.box(0, H - 3, 0, 36, H, 34, { bottom: true }); m.tube(0, H, 0, 17, H + 3, 19, far ? 12 : 28); m.mat('roof', 'concrete', mx(MC.graphite, MC.concrete, .3), { wear: .4 });
    steel(m, r, .3); m.box(27, H, 24, .8, H + 46, .8); m.mat('glow', 'concrete', BEACON, { lit: .9, green: 1, seed: 1 }); m.box(27, H + 46, 24, .6, H + 47.2, .6); if (far) return;
    // 斜撑框架包着转角
    steel(m, r, .3); const n = 9; for (let i = 0; i < n; i++) { const a = 42 + (H - 62) * i / n, b = 42 + (H - 62) * (i + 1) / n; for (const [s, t] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const X = s * 25.5, Z = t * 23.5; m.bar([X, a, Z], [X, b, Z], 1.5); m.bar([X, a, Z], [X * (i & 1 ? .2 : .2), b, Z], .7); m.bar([X, a, Z], [X, b, Z * .2], .7); } m.box(0, b - .6, 0, 25.8, b + .6, 23.8, { bottom: true }); }
    // 四面的霓虹大字：隔着整座城也看得见（推测）
    for (const [u, v, d, s, Y, h] of [[1, 0, 30.6, 0, 236, 80], [-1, 0, 30.6, 0, 262, 80], [0, 1, 34.1, 0, 268, 92], [0, -1, 34.1, 0, 236, 92]]) { m.frame(x, y, z, u, v); m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .1), { wear: .4 }); m.box(s, Y - h / 2 - 1.5, d - .2, h / 4 + 1.5, Y + h / 2 + 1.5, .5, { bottom: true }); image(m, corners(HUOSHI), s, Y, d + .5, h / 2, h, GLOW[0], .6, 7); } m.frame(x, y, z);
    // 每隔一段一圈冷白的设备层灯带
    m.mat('glow', 'concrete', GLOW[4], { lit: .8, green: 0, seed: 2 }); for (let i = 1; i < 9; i++) { const Y = 42 + (H - 62) * i / 9; m.box(0, Y + .7, 0, 25.9, Y + 1.7, 23.9, { bottom: true }); }
    row(m, 0, 47, 28, 'HUOSHI', 7.5, GLOW[4], .9, 5, lod); row(m, 0, H * .72 + 4, 27.5, 'HUOSHI', 6, GLOW[0], .9, 6, lod); if (lod < 2) return;
    // 近景：落地窗的竖梃、停机坪栏杆、裙房绿化和旗杆
    m.mat('metal', 'concrete', mx(MC.ceramic, MC.alloy, .5), { wear: .1 }); for (let i = -8; i <= 8; i++) for (const d of [-1, 1]) { m.box(i * 4, H - 13, d * 32.1, .12, H - 3, .2); if (Math.abs(i) < 8) m.box(d * 34.1, H - 13, i * 4, .2, H - 3, .12); } for (let i = 0; i < 28; i++) { const a = i / 28 * T, b = (i + 1) / 28 * T; m.bar([Math.cos(a) * 19, H + 4.1, Math.sin(a) * 19], [Math.cos(b) * 19, H + 4.1, Math.sin(b) * 19], .08); m.bar([Math.cos(a) * 19, H + 3, Math.sin(a) * 19], [Math.cos(a) * 19, H + 4.1, Math.sin(a) * 19], .08); }
  } };
}
/** 树：一根主干加几团叶子。用不透明的低面球，给室内绿化用 */
function tree(m: Mesh, x: number, y: number, z: number, h: number, r: () => number, lod: number) { m.mat('plain', 'concrete_worn', mx(MC.soil, MC.graphite, .3), { wear: .8 }); m.bar([x, y, z], [x, y + h * .55, z], h * .05); m.mat('plain', 'concrete_worn', mx(MC.olive, MC.graphite, r() * .35, .8 + r() * .4), { wear: .6, green: .8, seed: r() * 255 }); const n = lod > 1 ? 4 : 1; for (let i = 0; i < n; i++) { const R = h * (n > 1 ? .22 : .34) * (.8 + r() * .5), X = x + (r() - .5) * h * .35, Z = z + (r() - .5) * h * .35, Y = y + h * (.55 + r() * .35); m.limb([[X, Y - R, Z], [X, Y - R * .5, Z], [X, Y + R * .3, Z], [X, Y + R, Z]], [R * .3, R, R * .9, R * .2], lod > 1 ? 7 : 5, true); } }
/** 巨蛋：半埋的蛋形网壳，钢肋和菱形玻璃；里面是一层层的林地、中央的瀑布和步道。内战后（1061 起）破了几块，重建后补上。broken 0–1 */
export const EGG = { a: 150, h: 226 };
/** 蛋形的半径：越往上收得越快 */
const eggR = (v: number) => EGG.a * Math.pow(Math.max(0, 1 - v * v), .5) * (1 - .10 * v) * (1 + .12 * Math.sin(Math.PI * Math.min(1, v * 1.35)));
/** 巨蛋里的补光灯：挂在每层林地楼板底下，照着下面一层。[环内角度, 离地高, 半径] */
const GROW: [number, number, number][] = []; for (let k = 1; k <= 4; k++) { const R = eggR(Math.min(.95, k * 34 / EGG.h)) * .74, n = 22 - k * 3; for (let i = 0; i < n; i++) GROW.push([(i + (k & 1) * .5) / n * T, 8 + k * 34 - 5, R]); }
export function egg(x: number, z: number, broken: number): Item & { glow: number[] } {
  const w = lin3([1, .80, .56]), glow: number[] = []; GROW.forEach(([a, y, R], i) => { if (broken && i % 3) return; glow.push(x + Math.cos(a) * R, y, z + Math.sin(a) * R, 16, w[0], w[1], w[2]); });
  return { x, z, r: EGG.a * 1.35, min: 0, glow, build(m, y, lod) {
    const r = rng(1062), nu = lod > 1 ? 40 : lod ? 28 : 16, nv = lod > 1 ? 14 : lod ? 10 : 6, p = (i: number, j: number, off = 0): number[] => { const v = Math.min(.985, j / nv * .985), a = (i + (j & 1) * .5) / nu * T, R = eggR(v) + off; return [Math.cos(a) * R, 8 + v * EGG.h, Math.sin(a) * R]; };
    m.frame(x, y, z); m.aoLo = .85; m.mat('bigwall', 'concrete', mx(MC.concrete, MC.ceramic, .3), { seed: 3, wear: .4 }); m.tube(0, -4, 0, EGG.a + 14, 8, EGG.a + 9, nu * 2); m.mat('roof', 'concrete_worn', PAL.roof[1], { wear: .4 });
    // 里面：四层环形林地
    for (let k = 0; k < 4; k++) { const Y = 8 + k * 34, R = eggR((Y - 8) / EGG.h) * .97, q = k ? .55 : 0; if (k) { m.mat('plain', 'concrete_worn', mx(MC.concrete, MC.ceramic, .3), { wear: .4 }); m.tube(0, Y - 3, 0, R * .98, Y, R, nu, false); }
      const nn = lod ? 32 : 16; m.mat('roofGarden', 'concrete_worn', mx(MC.olive, MC.soil, .35), { green: .8, wear: .6, seed: k }); for (let i = 0; i < nn; i++) { const a = i / nn * T, b = (i + 1) / nn * T; m.quad([[Math.cos(a) * R * q, Y, Math.sin(a) * R * q], [Math.cos(b) * R * q, Y, Math.sin(b) * R * q], [Math.cos(b) * R, Y, Math.sin(b) * R], [Math.cos(a) * R, Y, Math.sin(a) * R]], [0, 1, 0], [[0, 0], [9, 0], [9, 30], [0, 30]]); } const N = (lod > 1 ? 70 : lod ? 40 : 16) - k * 8; for (let i = 0; i < N; i++) { const a = r() * T, e = R * (q + .06 + (1 - q - .12) * Math.sqrt(r())); tree(m, Math.cos(a) * e, Y, Math.sin(a) * e, 9 + r() * 14, r, lod); } }
    if (lod) GROW.forEach(([a, Y, R], i) => { const c = Math.cos(a), s = Math.sin(a), L = 5; m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .4), { wear: .4 }); m.bar([c * R, Y + .5, s * R], [c * R, Y + 4, s * R], .18); if (broken && i % 3) return; m.mat('lamp', 'concrete', [1, .84, .62], { lit: 1 }); m.bar([c * R - s * L, Y, s * R + c * L], [c * R + s * L, Y, s * R - c * L], .9, .4); });
    // 中央的水塔柱和环形步道
    m.mat('metal', 'concrete', mx(MC.ceramic, MC.alloy, .3), { seed: 2, wear: .3 }); m.tube(0, 8, 0, 9, EGG.h * .72, 5, lod ? 20 : 8);
    // 网壳：钢肋；玻璃板带一点反光，留空的菱格让人看得见里面
    const lost = (i: number, j: number) => broken > 0 && Math.sin(i * .5 + 1) * .5 + Math.sin(j * .9 + i * .23) * .5 > 1.05 - broken; steel(m, r, .3); const w = lod ? 1.1 : 2.2; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (lost(i, j) && r() < .8) continue; const a = p(i, j), b = p(i + 1, j), c = p(i + (j & 1), j + 1), d = p(i + (j & 1) - 1, j + 1) ; m.bar(a, b, w); m.bar(a, c, w); if (lod) m.bar(a, d, w); }
    const pane = (a: number[], b: number[], c: number[]) => { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], cx = (a[0] + b[0] + c[0]) / 3, cz = (a[2] + b[2] + c[2]) / 3, s = n[0] * cx + n[2] * cz > 0 ? 1 : -1, l = Math.hypot(n[0], n[1], n[2]) * s, N = n.map(v => v / l), q = s > 0 ? [a, b, c] : [a, c, b], i = q.map((v, k) => m.v(v[0], v[1], v[2], N[0], N[1], N[2], k * 4, v[1])); m.tri(i[0], i[1], i[2]); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (lost(i, j)) continue; const k = r(), a = p(i, j, .3), b = p(i + 1, j, .3), c = p(i + (j & 1), j + 1, .3); if (k > .6) continue; m.mat('curtain', 'concrete', jit(r, pick(r, PAL.glass), .08), { seed: i * 7 + j, wear: .2, lit: 0 }); pane(a, b, c); }
    if (lod < 2) return; for (let i = 0; i < 40; i++) { const a = i / 40 * T, b = (i + 1) / 40 * T, R = EGG.a + 12; m.mat('plain', 'rust', mx(MC.alloy, MC.graphite, .3), { wear: .4 }); m.bar([Math.cos(a) * R, 9.1, Math.sin(a) * R], [Math.cos(b) * R, 9.1, Math.sin(b) * R], .08); m.bar([Math.cos(a) * R, 8, Math.sin(a) * R], [Math.cos(a) * R, 9.1, Math.sin(a) * R], .08); }
  } };
}
/** 一丛树、几条长椅、几块石头：公园草地上用。trees 是 [x, z, 高] */
export function grove(trees: [number, number, number][], seed: number): Item {
  let x = 0, z = 0; for (const t of trees) { x += t[0] / trees.length; z += t[1] / trees.length; } return { x, z, r: 90, min: 0, build(m, _y, lod, gy) {
    const r = rng(seed); for (const [i, t] of trees.entries()) { if (!lod && i & 1) continue; const y = gy(t[0], t[1]); m.frame(t[0], y, t[1]); tree(m, 0, -.3, 0, t[2], r, lod); }
    if (lod < 2) return; for (let i = 0; i < 3; i++) { const t = pick(r, trees), a = r() * T, X = t[0] + Math.cos(a) * 6, Z = t[1] + Math.sin(a) * 6; m.frame(X, gy(X, Z), Z, Math.cos(a + 1.57), Math.sin(a + 1.57)); m.mat('plain', 'plaster', mx(MC.soil, MC.sand, .3), { wear: .8, seed: r() * 99 }); m.box(0, .4, 0, .95, .48, .22, { bottom: true }); m.mat('plain', 'concrete_worn', MC.concrete, { wear: .8 }); for (const s of [-.7, .7]) m.box(s, -.1, 0, .09, .4, .2); }
  } };
}
/** 管廊：几根大管架在门形钢架上，沿街走。经过路口时抬高 */
export function pipeRack(x0: number, z0: number, x1: number, z1: number, h: number, seed: number): Item[] {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 90)), ux = (x1 - x0) / L, uz = (z1 - z0) / L, o: Item[] = []; for (let i = 0; i < n; i++) { const c = (i + .5) / n, l = L / n / 2, x = x0 + (x1 - x0) * c, z = z0 + (z1 - z0) * c; o.push({ x, z, r: l + 4, min: 1, build(m, y, lod) { const r = rng(seed); m.frame(x, y, z, ux, uz); const K: [number, number, number][] = [[-2.4, .9, 0], [-.3, .7, 1], [1.3, .45, 2], [2.6, .6, 3]]; for (const [t, R, k] of K) { m.mat('metal', 'rust', mx(pick(r, [MC.rust, MC.alloy, MC.vaultBlue, MC.concrete]), MC.graphite, .2), { seed: k * 40, wear: .75 }); m.limb([[-l, h + R, t], [l, h + R, t]], [R, R], lod > 1 ? 10 : 6); } steel(m, r, .8); for (const s of [-l * .55, l * .45]) { for (const t of [-3.6, 3.6]) m.box(s, -.5, t, .3, h + 2.6, .3); m.box(s, h - .5, 0, .35, h, 4, { bottom: true }); m.box(s, h + 2.3, 0, .3, h + 2.7, 4, { bottom: true }); } } }); } return o;
}
/** 仿生人装配线的厂房：半边敞开，能看见传送带、机械臂和一排排吊着的躯壳 */
export function plant(x: number, z: number, ux: number, uz: number, seed: number): Item {
  return { x, z, r: 82, min: 0, build(m, y, lod) {
    const r = rng(seed), A = 70, B = 30, H = 24; m.frame(x, y, z, ux, uz); const c = mx(MC.alloy, MC.graphite, .3); m.mat('shed', 'corrugated', c, { seed, wear: .5 }); m.wall(-A, -B, A, -B, 0, H); m.wall(A, -B, A, B, 0, H); m.wall(-A, B, -A, -B, 0, H); m.wall(A, B, -A, B, 13, H); m.mat('roof', 'corrugated', mx(MC.alloy, MC.concrete, .3), { wear: .6 }); m.flat(-A - 1, -B - 1, A + 1, B + 1, H); m.mat('plain', 'corrugated', mx(MC.graphite, MC.alloy, .2), { wear: .4 }); m.flat(-A, -B, A, B, H - .3, .6, true); m.mat('plain', 'concrete_worn', MC.concrete, { wear: .5 }); m.flat(-A, -B, A, B, .15, .8); m.mat('bigwall', 'concrete_panel', mx(MC.concrete, MC.graphite, .3), { wear: .5 }); m.wall(A, -B + .4, -A, -B + .4, 0, H, { ao0: .5 });
    steel(m, r); for (let i = 0; i <= 7; i++) { const s = -A + i * 20; m.box(s, 0, B - .6, .6, H, .6); m.box(s, H - 2, 0, .4, H - .4, B, { bottom: true }); } m.mat('lamp', 'concrete', MC.ceramic, { lit: 1 }); for (let i = 0; i < 7; i++) for (const t of [-14, 8]) m.box(-60 + i * 20, H - 2.6, t, 2.2, H - 2.3, .3, { bottom: true }); if (lod < 1) return;
    for (const t of [-16, 2, 18]) { m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .3), { wear: .5, seed: 3 }); m.box(0, .15, t, A - 5, 1.3, 1.7); m.mat('plain', 'corrugated', mx(MC.graphite, MC.asphalt, .5), { wear: .4 }); m.flat(-A + 5, t - 1.4, A - 5, t + 1.4, 1.34); const N = lod > 1 ? 30 : 12; for (let i = 0; i < N; i++) { const s = -A + 8 + (A * 2 - 16) * i / N; m.mat('metal', 'concrete', mx(MC.ceramic, MC.alloy, r() * .4), { seed: i, wear: .1 }); m.box(s, 2.3, t, .26, 3.1, .16, { bottom: true }); m.tube(s, 3.2, t, .13, 3.45, .11, 6); if (lod > 1) { for (const e of [-1, 1]) { m.bar([s + e * .34, 3, t], [s + e * .38, 2.3, t], .1); if (i > N * .35) m.bar([s + e * .13, 2.3, t], [s + e * .13, 1.45, t], .13); } m.mat('plain', 'rust', MC.graphite); m.bar([s, 3.45, t], [s, 5.2, t], .05); } }
      steel(m, r); m.box(0, 5.2, t, A - 5, 5.5, .15, { bottom: true }); for (let i = 0; i < (lod > 1 ? 9 : 4); i++) { const s = -A + 14 + i * 14.5 * (lod > 1 ? 1 : 2.2); m.mat('metal', 'concrete', mx(MC.hazard, MC.concrete, .25), { wear: .4, seed: i }); m.tube(s, .15, t + 3.2, .7, 1.4, .5, 10); m.limb([[s, 1.4, t + 3.2], [s + .5, 3.6, t + 3.4], [s + .2, 4.2, t + 1.6], [s, 3.2, t + .6]], [.32, .26, .2, .12], 8, true); } }
  } };
}
