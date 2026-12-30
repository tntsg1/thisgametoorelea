// 母巢身体的网格：粗根、绞着高楼往上爬的藤束、菌索。出处和哪些是推测写在 roots.ts。
import { noise2, rng, smooth } from '../../../../shared/noise.ts';
import type { RGB } from '../../city.ts';
import { sheet } from '../../hive.ts';
import { ell, place, type Era, type Place } from '../../kit.ts';
import type { Mesh } from '../../mesh.ts';
import { C, mx } from '../../pal.ts';
import { CENTER } from '../../plan.ts';
import { egg, heart, tissue } from './heart.ts';
import { CLIMBS, HEART, ROOTS, STEP, type Climb, type Root } from './roots.ts';

const { sin, cos, PI, hypot, max, min } = Math, TAU = PI * 2;
/** 这一件的原点：先 m.frame(...O)，下面算出来的点都减掉它 */ let O: [number, number, number] = [0, 0, 0]; const at0 = (m: Mesh, x: number, y: number, z: number) => { O = [x, y, z]; m.frame(x, y, z); };
const LIVE = { skin: mx(C.scarlet, C.flesh, .38, 1.06), hot: mx(C.scarlet, C.fleshPale, .1, 1.2), dark: mx(C.scarlet, C.fleshDark, .3, .98), pod: mx(C.fleshPale, C.scarlet, .62, 1.02) }, DEAD = { skin: mx(C.soil, C.graphite, .3, .86), hot: mx(C.soil, C.concrete, .35, .9), dark: mx(C.soil, C.graphite, .5, .8), pod: mx(C.concrete, C.soil, .5, .82) };
const flesh = (m: Mesh, c: RGB, seed: number) => m.mat('hive', 'mud', c, { seed, wear: .5, hive: 1, soot: .8 });
type H = (x: number, z: number) => number;
/** 根的一段：横截面是几股拧在一起的半圆，贴着地面走。同一个位置每次算出来都一样，段与段接得上 */
function trunk(m: Mesh, q: Root, i0: number, i1: number, lod: number, gy: H, c: typeof LIVE, sag: number) {
  const ds = lod > 2 ? 6.25 : lod > 1 ? 12.5 : 50, nt = lod > 2 ? 34 : lod > 1 ? 22 : lod > 0 ? 13 : 9, n = Math.round((i1 - i0) * STEP / ds), L = q.p.length - 1, at = (u: number) => { const i = min(L - 1, Math.floor(u)), t = u - i, a = q.p[max(0, i - 1)], b = q.p[i], d = q.p[i + 1], e = q.p[min(L, i + 2)], f = (k: number) => .5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t); return [f(0), f(1), q.w[i] + (q.w[i + 1] - q.w[i]) * t]; };
  const G = Array.from({ length: n + 1 }, (_, j) => { const u = i0 + j * ds / STEP, [x, z, w] = at(u), [x1, z1] = at(min(L, u + .15)), [x0, z0] = at(max(0, u - .15)), l = hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / l, nz = (x1 - x0) / l, y0 = gy(x, z), s = u * STEP, dip = u < 2 ? smooth(0, 2, u) : 1; return Array.from({ length: nt + 1 }, (_, k): [number, number, number] => { const a = -.12 + (PI + .24) * k / nt, lobe = 1 + .15 * sin(a * 5 + s / 95 + q.seed) + .08 * sin(a * 9 - s / 41 + q.seed * 2) + .13 * noise2(s / 70, a * 2 + q.seed * 9, 144) + (lod > 1 ? .05 * noise2(s / 14, a * 6 + q.seed, 145) : 0), d = -cos(a) * w * lobe, h = sin(a) * w * .66 * lobe * sag * dip, X = x + nx * d, Z = z + nz * d; return [X - O[0], (k === 0 || k === nt ? gy(X, Z) - 6 : y0 + (gy(X, Z) - y0) * .6 + h - 2) - O[1], Z - O[2]]; }); });
  flesh(m, q.seed % 3 ? c.skin : c.dark, q.seed); sheet(m, G, false, (_j, k) => .55 + .45 * sin(PI * k / nt));
}
/** 从根的两侧爬出去的细枝和鼓起来的囊 */
function sprigs(m: Mesh, q: Root, i0: number, i1: number, lod: number, gy: H, c: typeof LIVE) {
  const r = rng(q.seed * 977 + i0), Y = (x: number, z: number, y: number): [number, number, number] => [x - O[0], gy(x, z) + y - O[1], z - O[2]]; for (let i = i0; i < i1; i++) { const a = q.p[i], b = q.p[i + 1], w = q.w[i], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (let k = 0; k < (lod > 2 ? 4 : 2); k++) {
    const s = r() < .5 ? -1 : 1, t = r(), R = 1.2 + w * .035 * (1 + r()), len = 30 + r() * (40 + w); let x = a[0] + (b[0] - a[0]) * t + nx * s * w * .75, z = a[1] + (b[1] - a[1]) * t + nz * s * w * .75, d = Math.atan2(nz * s, nx * s) + (r() - .5); const P: [number, number, number][] = [], W: number[] = [], n = lod > 2 ? 9 : 5; for (let j = 0; j <= n; j++) { P.push(Y(x, z, R * (1 - j / n) * .6 + (j ? 0 : w * .22))); W.push(R * (1 - j / n) + .15); d += (r() - .5) * .9; x += cos(d) * len / n; z += sin(d) * len / n; } flesh(m, k % 2 ? c.dark : c.hot, q.seed + k); m.limb(P, W, lod > 2 ? 7 : 4, true); }
    if (lod > 1 && r() < .55) { const t = r(), o = (r() - .5) * 1.1, R = 3 + r() * w * .09, x = a[0] + (b[0] - a[0]) * t + nx * o * w, z = a[1] + (b[1] - a[1]) * t + nz * o * w, y = w * .62 * Math.sqrt(max(0, 1 - o * o)); flesh(m, c.pod, i); egg(m, Y(x, z, y + R * .15), [0, 1, 0], R, lod); } }
}
/** 一束：几股粗藤拧着往上爬，顶上散开成几根弯出去的梢 */
function climb(m: Mesh, q: Climb, lod: number, gy: H, c: typeof LIVE, sag: number) {
  const y0 = gy(q.x, q.z), N = lod > 0 ? 7 : 5, n = lod > 2 ? 46 : lod > 1 ? 24 : lod > 0 ? 13 : 8, sides = lod > 2 ? 18 : lod > 1 ? 11 : lod > 0 ? 7 : 5, r = rng(q.seed); for (let k = 0; k < N; k++) {
    const a0 = k / N * TAU + r() * .4, H = q.h * (.72 + r() * .28) * sag, tw = (r() < .85 ? 1 : -1) * (1.6 + r() * 1.4) * q.h / 420, fat = q.r * (.5 + r() * .2), out = 40 + r() * 110, P: [number, number, number][] = [], W: number[] = []; for (let j = 0; j <= n; j++) { const t = j / n, a = a0 + tw * t, R = q.r * (1.9 * (1 - t) ** 5 + 1 - .28 * t + .14 * noise2(t * 5, k + q.seed, 146)), e = smooth(.74, 1, t), o = R + out * e * e; P.push([q.x + cos(a) * o - O[0], y0 - 8 + H * (t - .1 * e * e * e) - O[1], q.z + sin(a) * o - O[2]]); W.push(fat * (1.25 * (1 - t) ** 3 + 1 - .5 * t) * (1 - .86 * e) * (1 + .16 * noise2(t * 22, k + q.seed, 149)) + .5); }
    flesh(m, k % 3 === 0 ? c.hot : k % 3 === 1 ? c.skin : c.dark, q.seed + k); m.limb(P, W, sides, true); }
}
/** 两束之间拉着的菌索 */
function rope(m: Mesh, a: Climb, b: Climb, f: number, lod: number, gy: H, c: typeof LIVE, seed: number) { const n = lod > 1 ? 18 : 9, ya = gy(a.x, a.z) + a.h * f, yb = gy(b.x, b.z) + b.h * (f - .08), D = hypot(b.x - a.x, b.z - a.z), P: [number, number, number][] = [], W: number[] = []; for (let j = 0; j <= n; j++) { const t = j / n, e = 4 * t * (1 - t); P.push([a.x + (b.x - a.x) * t - O[0], ya + (yb - ya) * t - e * D * .2 - O[1], a.z + (b.z - a.z) * t - O[2]]); W.push(2.2 + 5 * (1 - e) ** 2); } flesh(m, c.dark, seed); m.limb(P, W, lod > 1 ? 7 : 4, false); }
const ROPES: [Climb, Climb, number][] = CLIMBS.flatMap((a, i) => CLIMBS.slice(i + 1).filter(b => { const d = hypot(a.x - b.x, a.z - b.z); return d < 620; }).slice(0, 2).map((b, k): [Climb, Climb, number] => [a, b, .5 + .22 * k]));

function body(ch: number, e: Era) {
  const dead = ch >= 640, c = dead ? DEAD : LIVE, sag = dead ? .74 : 1, SEG = 3; heart(e, c, dead ? .42 : 1, gy => gy(HEART.x, HEART.z) - 6); tissue(e, c, sag); // 枯死以后瘪下去
  for (const q of ROOTS) for (let i = 0; i < q.p.length - 1; i += SEG) { const j = min(q.p.length - 1, i + SEG), k = (i + j) >> 1, [x, z] = q.p[k], r = SEG * STEP * .6 + max(...q.w.slice(i, j + 1)) * 1.3; e.items.push({ x, z, r, min: 0, build(m, y, lod, gy) { at0(m, x, y, z); trunk(m, q, i, j, lod, gy, c, sag); if (lod > 0) sprigs(m, q, i, j, lod, gy, c); } }); }
  for (const q of CLIMBS) e.items.push({ x: q.x, z: q.z, r: q.h * .6 + 160, min: 0, build(m, y, lod, gy) { at0(m, q.x, y, q.z); climb(m, q, lod, gy, c, sag); } });
  if (!dead) ROPES.forEach(([a, b, f], i) => e.items.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, r: 420, min: 1, build(m, y, lod, gy) { at0(m, (a.x + b.x) / 2, y, (a.z + b.z) / 2); rope(m, a, b, f, lod, gy, c, i); } }));
}
/** 范围要包住伸得最远的根，不然远处的区块不知道要画它；poly 留空，不占街坊的地 */
export const BODY: Place = { ...place('hive_body', ell(CENTER[0], CENTER[1], 7000, 7000), [640], body), poly: [] };
