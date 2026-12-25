// 发光海：轰炸母巢时一件放射性武器炸出来的弹坑，两百年后灌满海水；喜欢放射性元素的变异贝类贴满水边的石头，夜里整片海岸发光（584、919）。坐标 ll:111.96,21.42，直径约二点六公里。
// 推测的：坑沿的断崖和水边的石台、贝壳的大小和颜色（青绿）。坑的大形状在 world/haiya.ts 里，这里补坑沿和石台。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { place, type Item, type Place } from '../../kit.ts';
import { Z, wn, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { At, MC, Pen, face, jig, mx, reef, reefAt, type RGB } from '../haiya1/lib.ts';
import { dem } from './dem_glow.ts';

const SITE = 'll:111.96,21.42', BOX: [number, number, number, number] = [-1900, -1900, 1900, 1900], R0 = 1120;
/** 坑沿在这个方向上还在不在：南边被海冲开，只剩礁石 */
const rimK = (w: number): number => { const c = Math.cos(w), s = Math.sin(w); return smooth(-1.5, 5, dem(c * 1480, s * 1480) + 3 * noise2(c * 3, s * 3, 584)); };
/** 离坑心多远，坑沿曲折 */
const rad = (x: number, z: number): number => { const r = Math.hypot(x, z) || 1, c = x / r, s = z / r; return r - 70 * noise2(c * 1.6, s * 1.6, 585) - 26 * noise2(c * 6, s * 6, 586) - 9 * noise2(x / 46, z / 46, 587); };
export function shape(x: number, z: number): number {
  const real = dem(x, z), r = rad(x, z), k = rimK(Math.atan2(z, x)), n = noise2(x / 70, z / 70, 588), f = noise2(x / 19, z / 19, 589); if (r < R0 - 70) return Math.min(-.9 - Math.min(23, (R0 - 70 - r) * .034) + .5 * n, k > .5 ? 0 : real);
  /* 水边一圈石台，坑坑洼洼，积着水 */ const shelf = mix(-.9, .85, smooth(R0 - 70, R0 + 6, r)) + .5 * n + .22 * f, top = 7 + 6 * noise2(Math.cos(Math.atan2(z, x)) * 5, Math.sin(Math.atan2(z, x)) * 5, 590), scarp = mix(shelf, top + 1.6 * n + .5 * f, smooth(R0 + 26 + 9 * n, R0 + 66 + 16 * n, r)), back = mix(Math.max(scarp, real * smooth(R0 + 20, R0 + 200, r)), real, smooth(R0 + 90, R0 + 420, r)) + 2.6 * n * smooth(R0 + 60, R0 + 120, r) * smooth(R0 + 520, R0 + 260, r);
  return mix(Math.min(real, -1.2 - 2 * smooth(R0 + 60, R0 - 40, r)), back, k);
}
const weightAt = (x: number, z: number): number => 1 - smooth(1480, 1760, Math.hypot(x, z) + 40 * wn(x, z, 240, 591));
function ground(x: number, z: number, g: Ground): void {
  const h = g.h = shape(x, z), r = rad(x, z), n = wn(x, z, 60, 592); g.water = -Infinity; if (h < -.7) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; } if (r < R0 + 74 + 30 * n) { g.veg = 0; g.surf = Surf.Rock; g.surfW = .95; return; } if (h < 2.5 + 1.1 * n && r > R0 + 120 + 60 * n && z > -260) { /* 坑外的沙滩一直接到坑沿的石头上 */ g.veg = 0; g.surf = Surf.Sand; g.surfW = .95; return; } const k = smooth(R0 + 70, R0 + 330, r + 60 * n); g.veg = k; g.surf = n > .12 && k < .5 ? Surf.Rock : Surf.Auto; g.surfW = g.surf ? .8 * (1 - k) * smooth(.12, .3, n) : 0;
}

const GLOW: RGB[] = [[.08, .95, .78], [.12, .72, 1], [.2, 1, .55]], SHELL: RGB = mx(MC.ceramic, MC.vaultBlue, .3, .7), ROCK: RGB = mx(MC.graphite, MC.concrete, .22, .62);
/** 一窝贝：扇形的壳半张着，边缘发光。近处一只只画，远处一片光斑 */
function clams(p: Pen, s: number, t: number, R: number, n: number, seed: number): void {
  p.f(); const m = p.m, sea = -p.y, tw = seed * 1.7, tc = Math.cos(tw), ts = Math.sin(tw), at = (k: number): [number, number] => { /* 中间密、边上稀的长条，不是圆斑 */ const w = r() * 6.283, d = r() ** .75 * R * k, u = Math.cos(w) * d * 1.45, v = Math.sin(w) * d * .8; return [s + u * tc - v * ts, t + u * ts + v * tc]; }, r = rng(seed * 41 + 3), near = p.lod > 2 && !m.far, c = GLOW[seed % 7 < 4 ? 0 : seed % 7 < 6 ? 1 : 2];
  /* 每窝中间三只折算成一盏灯，照亮周围的石头 */ if (p.lod > 0) { m.mat('glow', 'concrete', c, { seed, lit: .5 }); for (const [u, v] of [[-1.1, .3], [.9, -.9], [.4, 1.2]]) { const y = Math.max(sea + .05, p.h(s + u, t + v) + .16); face(m, [[s + u - .16, y, t + v], [s + u, y + .1, t + v - .14], [s + u + .16, y, t + v], [s + u, y + .02, t + v + .14]], [0, 1, 0]); } }
  if (!near) { const k = p.lod > 1 ? 34 : 13; for (let i = 0; i < k; i++) { const [x, z] = at(1.15), a = p.lod > 1 ? .28 + r() * .8 : 1.1 + r() * 1.7, b = a * (.35 + r() * .45), y = p.h(x, z) + .22; m.mat('seam', 'concrete', c, { seed: i, lit: (p.lod > 1 ? .22 : .4) + r() * .22 }); const q = r() * 3, C = Math.cos(q), D = Math.sin(q); face(m, [[-a, -b], [a * .2, -b * 1.2], [a, 0], [a * .3, b], [-a * .7, b * .8]].map(([u, v]) => [x + u * C - v * D, Math.max(sea + .14, y), z + u * D + v * C]), [0, 1, 0]); } return; }
  for (let i = 0; i < n; i++) { const [x, z] = at(1.1), y = Math.max(sea - .02, p.h(x, z)), a = .13 + r() * r() * .34, q = r() * 6.283, C = Math.cos(q), D = Math.sin(q), up = .25 + r() * .4, N = 9, rim = (k: number, h: number, o = 1) => Array.from({ length: N + 1 }, (_, j) => { const e = (j / N - .5) * 2.7, u = Math.sin(e) * a * o * (1 + (j % 2) * .05), v = Math.cos(e) * a * 1.15 * o; return [x + u * C - v * D * k, y + h + v * up * k, z + u * D + v * C * k]; });
    const lo = rim(1, .03), hi = rim(.86, .08 + a * .5), hub = [x, y + .04, z], hub2 = [x, y + .1, z]; m.mat('plain', 'plaster', jig(mx(SHELL, MC.olive, r() * .4), .7 + r() * .5), { seed: i, wear: .5 }); for (let j = 0; j < N; j++) { face(m, [hub2, hi[j], hi[j + 1]], [0, 1, 0]); face(m, [hub, lo[j], lo[j + 1]], [0, -1, 0]); } m.mat('seam', 'concrete', c, { lit: .2 + r() * .3, seed: i }); for (let j = 0; j < N; j++) { const l0 = lo[j], l1 = lo[j + 1], h0 = hi[j], h1 = hi[j + 1], n0 = [(l0[0] + l1[0]) / 2 - x, .2, (l0[2] + l1[2]) / 2 - z]; face(m, [l0, l1, h1, h0], n0); } face(m, lo.concat([hub]), [0, 1, 0]); }
  /* 夹在中间的小贝，只看得见一点光 */ for (let i = 0; i < n * 2; i++) { const [x, z] = at(1.35), a = .05 + r() * r() * .13, q = r() * 3, C = Math.cos(q) * a, D = Math.sin(q) * a, y = Math.max(sea + .03, p.h(x, z) + .03); m.mat('seam', 'concrete', c, { lit: .16 + r() * .34, seed: i }); face(m, [[x - C, y, z - D], [x + D * .6, y + a * .5, z - C * .6], [x + C, y, z + D], [x - D * .6, y + a * .5, z + C * .6]], [0, 1, 0]); }
}
const shore: Place = place('h10:glow', Array.from({ length: 28 }, (_, i): P => { const w = i / 28 * 6.283; return [Math.cos(w) * 1290, Math.sin(w) * 1290]; }), [1], (_ch, e) => {
  const G = new At(e, [0, 0], 0, (x, z) => shape(x, z)), r = rng(919); let k = 0; for (let i = 0; i < 760; i++) { const w = i / 760 * 6.2832, c = Math.cos(w), s = Math.sin(w), on = rimK(w); let d = R0; for (let j = 0; j < 6; j++) d += R0 - 24 - rad(c * d, s * d); if (on < .3 && r() < .62) continue;
    /* 贴着水线一窝窝，隔几步就有；石台上的水洼边也有 */ const bright = .55 + .45 * noise2(c * 9, s * 9, 593), o = d + (r() - .62) * 34; G.put(c * o, s * o, 0, 11, 0, p => { clams(p, 0, 0, 5 + bright * 5, Math.round(30 + bright * 44), 1000 + i); }); /* 浅水里的，越往外越稀 */ if (r() < .8) { const q = d - 16 - 75 * r() ** 1.7; G.put(c * q, s * q, 0, 9, 0, p => clams(p, 0, 0, 7, 20, 5000 + i)); } if (i % 2 === 0) { const q = d + 14 + r() * 40; if (on > .5) G.put(c * q, s * q, 0, 6, 1, p => clams(p, 0, 0, 2.6, 16, 2000 + i)); }
    if (i % 3 === 0 || on < .5) { const q = d - 6 - r() * (on < .5 ? 130 : 60), H = 1 + 2.8 * r() ** 2 + (on < .5 ? 1.4 : 0), R = 2.4 + H * 1.3; k++; G.put(c * q, s * q, r() * 6, R + 2, H > 2 ? 0 : 1, p => { const h = H + Math.max(0, -p.y); reef(p, 0, 0, R, h, 3000 + i, ROCK); const m = p.f(), f0 = p.h(0, 0), n = p.lod > 2 && !m.far ? 46 : 11, z = rng(i + 77), v0 = Math.min(.8, (Math.max(.1, 1.25 - p.y - f0) / (h + 1.2)) ** 1.22), big = p.lod > 2 && !m.far; for (let j = 0; j < n; j++) { const a = z() * 6.283, v = v0 + z() ** 1.6 * .34, d = big ? .12 : .34, A = reefAt(R, h, 3000 + i, a - d / R, v), C = reefAt(R, h, 3000 + i, a + d / R, v), D = reefAt(R, h, 3000 + i, a + d * .6 / R, Math.min(1, v + d * .8 / h)), E0 = reefAt(R, h, 3000 + i, a - d * .5 / R, Math.min(1, v + d * .9 / h)), o = [Math.cos(a), .35, Math.sin(a)], q = (x: number[]) => [x[0] * 1.03 + o[0] * .04, f0 + x[1] + .05, x[2] * 1.03 + o[2] * .04]; if (big) { m.mat('plain', 'plaster', jig(SHELL, .6 + z() * .5), { seed: j, wear: .5 }); const c = q([(A[0] + D[0]) / 2, (A[1] + D[1]) / 2, (A[2] + D[2]) / 2]), t = [c[0] + o[0] * .16, c[1] + .1, c[2] + o[2] * .16]; for (const [x, y] of [[A, C], [C, D], [D, E0], [E0, A]]) face(m, [q(x), q(y), t], o); } m.mat('glow', 'concrete', GLOW[i % 5 === 0 ? 1 : 0], { lit: .16 + z() * .16, seed: j }); if (!big) face(m, [q(A), q(C), q(D), q(E0)], o); else { const f = q(A), g = q(C); face(m, [f, g, [g[0] + o[0] * .1, g[1] + .06, g[2] + o[2] * .1], [f[0] + o[0] * .1, f[1] + .06, f[2] + o[2] * .1]], o); } } }); } }
  // 断崖脚下滚落的大石头、烧成玻璃的黑壳
  for (let i = 0; i < 130; i++) { const w = r() * 6.283, c = Math.cos(w), s = Math.sin(w); if (rimK(w) < .6) continue; let d = R0; for (let j = 0; j < 5; j++) d += R0 + 34 - rad(c * d, s * d); d += (r() - .5) * 30; const H = .8 + r() ** 2 * 3; G.put(c * d, s * d, r() * 6, H * 2 + 2, 1, p => reef(p, 0, 0, H * 1.35, H, 4000 + i, jig(ROCK, 1.15))); } void k;
});
const places: Place[] = [shore], region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]];
const open = (): Site => ({
  center: [0, 0], weight: weightAt, ground, plain: (x, z) => Math.max(1.2, shape(x, z)), lake: () => 1e4, region, lines: [], split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] },
  zone: () => Z.Wild, dense: () => 0, wild: () => .8, ruin: () => 0, worn: () => 1, marks: () => 0, farm: () => 'none', places, place: () => undefined, lit: () => false,
});
export const haiya10g: SiteDef = { id: 'haiya10g', siteKey: SITE, bounds: [...BOX], top: 40, changesAt: [], open };
void clamp; export type { Item };
