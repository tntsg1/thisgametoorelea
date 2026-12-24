// 云下市母巢。写到的只有：这里有母巢，企业一直除不掉（267、655），第 658 章列入第一批无害化处理的地区。样子、位置全是推测：
// 它从市中心塌掉的地铁枢纽里长出来，菌柄拧成一股，顺着四周的高楼往上爬，在四百多米高处摊开一把一公里多宽的菌伞，把市中心盖在下面。
// 第 658 章以后枯死，塌掉两片；联盟建存档点（709）以后一片片锯下来运走；定居点开放（730）以后只留菌柄、伞骨和三片伞面。
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { M, PAL, type RGB } from '../../city.ts';
import { sheet } from '../../hive.ts';
import { bx, place, street, type Era } from '../../kit.ts';
import type { Mesh } from '../../mesh.ts';
import { C as MC, mx } from '../../pal.ts';
import type { P } from '../../poly.ts';
import { RoadCls } from '../../site.ts';
import { Site, jig } from '../../north/kit.ts';
import { ifv } from '../ruigu/wreck.ts';
import { lip, PIT, pitR, ROOTS, strand, TRAINS } from './pit.ts';
import { HIVE, T, lotOf } from './plan.ts';
const { sin, cos, PI, hypot, max, abs, floor } = Math, TAU = PI * 2, NS = 16; type V3 = [number, number, number]; type GY = (x: number, z: number) => number;

/** 伞边离中轴多远 */
const rim = (a: number) => max(410, 650 * (1 + .16 * cos(2 * a - 1.1) + .3 * noise2(cos(a) * 1.5 + 2, sin(a) * 1.5, 91) + .17 * noise2(cos(a) * 3.7, sin(a) * 3.7 + 5, 92) + .05 * noise2(cos(a) * 11, sin(a) * 11 + 5, 90)));
/** 菌伞压在六栋楼上：楼顶着的地方拱起来，楼与楼之间垂下去 */
const tent = (x: number, z: number) => { let s = 0; for (const [deg, d, , , , , k] of TOWERS) if (k) { const e = hypot(x - cos(deg * PI / 180) * d, z - sin(deg * PI / 180) * d); s += Math.exp(-((e / 105) ** 2)); } return s; };
const topY = (t: number, a: number) => { const R = rim(a) * t, x = cos(a) * R, z = sin(a) * R; return 428 + 62 * (1 - t * t) + 40 * tent(x, z) - 44 * smooth(.45, 1, t) - 88 * t ** 9 + 34 * cos(a - .8) * t + 42 * noise2(cos(a) * 2.6, sin(a) * 2.6, 95) * t ** 2 + 24 * noise2(x / 150, z / 150, 93) + 8 * noise2(x / 42, z / 42, 94); };
/** 菌褶一圈 132 道 */
const under = (t: number, a: number, gill: number) => topY(t, a) - 5 - 44 * (1 - t) ** .7 - gill * 11 * smooth(.1, .3, t) * (1 - .55 * t) * (.5 + .5 * cos(a * 132));
/** 活着的：伞面灰白，像一层低云，底下的菌褶和菌柄暗红；枯死以后整个发灰 */
const LIVE = { top: mx(mx(MC.ceramic, MC.fleshPale, .5), MC.graphite, .22, .92), gill: mx(MC.flesh, MC.fleshDark, .3, 1.05), stem: mx(MC.flesh, MC.fleshPale, .28), tip: mx(MC.fleshDark, MC.flesh, .4, .95), spot: mx(MC.scarlet, MC.flesh, .4) };
const DEAD: typeof LIVE = { top: mx(MC.concrete, MC.soil, .3, .92), gill: mx(MC.soil, MC.graphite, .3, .8), stem: mx(MC.soil, MC.concrete, .4, .85), tip: mx(MC.soil, MC.graphite, .45, .8), spot: mx(MC.soil, MC.rust, .3, .7) };
type Coat = typeof LIVE; const flesh = (m: Mesh, c: RGB, seed: number) => m.mat('hive', 'mud', c, { seed, wear: .5, hive: 1 });

/** 四周的高楼：[方位（度）, 离中轴, 半长, 半宽, 高, 转角, 菌体有没有缠上去撑住伞] */
const TOWERS: [number, number, number, number, number, number, 0 | 1][] = [
  [18, 262, 34, 30, 505, .2, 1], [77, 300, 30, 27, 468, .5, 1], [131, 268, 36, 30, 556, -.2, 1], [188, 312, 33, 28, 452, .1, 1], [242, 272, 31, 31, 532, .4, 1], [301, 330, 36, 29, 484, -.3, 1],
];
const at = (deg: number, d: number): P => [HIVE[0] + cos(deg * PI / 180) * d, HIVE[1] + sin(deg * PI / 180) * d];
/** 贴着楼面绕上去的位置：把方位角投到放大了 e 米的长方形上 */
const hug = (a: number, b: number, w: number, e: number): P => { const c = cos(w), s = sin(w), A = a + e, B = b + e, r = 1 / Math.pow(abs(c / A) ** 6 + abs(s / B) ** 6, 1 / 6); return [c * r, s * r]; };

/** 伞面的一扇 */
function wedge(m: Mesh, k: number, lod: number, c: Coat, dead: boolean) {
  const a0 = k / NS * TAU, a1 = (k + 1) / NS * TAU, nu = lod > 2 ? 44 : lod > 1 ? 22 : lod ? 11 : 5, nv = lod > 2 ? 26 : lod > 1 ? 15 : lod ? 8 : 4, t = (j: number) => .05 + .95 * (j / nv) ** .8, rag = (a: number) => dead ? 1 - .16 * max(0, noise2(cos(a) * 9, sin(a) * 9, 96)) - .05 * abs(noise2(cos(a) * 40, sin(a) * 40, 97)) : 1;
  const P = (f: (t: number, a: number) => number) => Array.from({ length: nv + 1 }, (_, j) => Array.from({ length: nu + 1 }, (_, i): V3 => { const a = mix(a0, a1, i / nu), u = t(j) * rag(a), R = rim(a) * u; return [cos(a) * R, f(u, a), sin(a) * R]; })), up = P(topY), dn = P((u, a) => u > .999 * rag(a) ? topY(u, a) - 4 : under(u, a, lod > 1 ? 1 : 0));
  flesh(m, c.top, k * 7 + 1); sheet(m, up); flesh(m, c.gill, k * 7 + 2); sheet(m, dn.map(r => [...r].reverse()), false, j => .3 + .5 * j / nv);
  flesh(m, c.tip, k * 7 + 3); sheet(m, [up[nv], dn[nv]]); /* 伞缘 */ if (dead) for (const [i, s] of [[0, 1], [nu, -1]] as const) { const q = up.map((r, j) => [r[i], dn[j][i]] as V3[]); sheet(m, s > 0 ? q.map(r => [...r].reverse()) : q); } // 塌掉的邻扇露出断口
  if (lod > 1) { const r = rng(k * 131 + 9), n = lod > 2 ? 26 : 12; flesh(m, c.spot, k); for (let i = 0; i < n; i++) { const a = mix(a0, a1, .06 + r() * .88), u = .12 + r() * .78, R = rim(a) * u, y = topY(u, a), s = 3 + r() ** 2 * 11; dome(m, cos(a) * R, y - s * .25, sin(a) * R, s, s * (.35 + r() * .5), lod > 2 ? 9 : 6); } } // 伞面上的孢子囊
}
/** 半球形的鼓包 */
function dome(m: Mesh, x: number, y: number, z: number, r: number, h: number, n: number) { const J = n > 7 ? 4 : 3; sheet(m, Array.from({ length: J + 1 }, (_, j) => { const w = j / J * PI / 2; return Array.from({ length: n }, (_, i): V3 => { const a = i / n * TAU; return [x + cos(a) * r * sin(w), y + h * cos(w), z + sin(a) * r * sin(w)]; }); }), true); }
/** 贴在楼身或菌柄上的一层层檐状菌体：dir 是朝外的方向 */
function shelf(m: Mesh, x: number, y: number, z: number, dir: number, R: number, seed: number, lod: number, c: Coat) {
  const nu = lod > 2 ? 26 : lod > 1 ? 14 : 7, nv = lod > 1 ? 6 : 3, r = (w: number) => R * (.72 + .28 * cos(w * .9)) * (1 + .16 * noise2(w * 1.7, seed, 98)), P = (dn: boolean) => Array.from({ length: nv + 1 }, (_, j) => Array.from({ length: nu + 1 }, (_, i): V3 => { const w = (i / nu - .5) * PI * 1.12, q = j / nv, d = r(w) * q; return [x + cos(dir + w) * d, y + (dn ? -R * .16 * (1 - q) - .5 : R * .05 * (1 - q * q)) - R * .13 * q ** 3 + R * .03 * sin(w * 7 + seed), z + sin(dir + w) * d]; }));
  const u = P(false), d = P(true); flesh(m, c.top, seed); sheet(m, u); flesh(m, c.gill, seed + 1); sheet(m, d.map(q => [...q].reverse()), false, j => .35 + .4 * j / nv); flesh(m, c.tip, seed + 2); sheet(m, [u[nv], d[nv]]);
}
/** 菌柄：七股拧在一起，从坑底升到伞下 */
function stem(m: Mesh, lod: number, c: Coat) {
  const K = lod > 2 ? 34 : lod > 1 ? 20 : lod ? 11 : 6, n = lod > 2 ? 16 : lod > 1 ? 10 : lod ? 7 : 4; for (let i = 0; i < 7; i++) { const p: number[][] = [], R: number[] = []; for (let k = 0; k <= K; k++) { const [x, y, z, r] = strand(i, k / K); p.push([x, y, z]); R.push(r); } flesh(m, i % 3 ? c.stem : c.gill, i * 5 + 40); m.limb(p, R, n); }
}
/** 伞骨：从菌柄顶端分叉伸到伞下 */
function rib(m: Mesh, i: number, lod: number, c: Coat, N: number) {
  const a = (i + .5) / N * TAU + .12 * noise2(i, 3, 99), K = lod > 2 ? 16 : lod > 1 ? 10 : 5, n = lod > 2 ? 11 : lod > 1 ? 8 : 4, bez = (A: V3, B: V3, C: V3, r0: number, r1: number) => { const p: number[][] = [], R: number[] = []; for (let k = 0; k <= K; k++) { const t = k / K, u = 1 - t; p.push([0, 1, 2].map(e => A[e] * u * u + 2 * B[e] * u * t + C[e] * t * t)); R.push(mix(r0, r1, t) * (1 + .1 * noise2(t * 5 + i, 4, 99))); } m.limb(p, R, n, true); };
  const on = (t: number, w: number, dy = 0): V3 => { const R = rim(w) * t; return [cos(w) * R, under(t, w, 0) + dy, sin(w) * R]; }; flesh(m, c.stem, i + 70); const s: V3 = [cos(a) * 24, 318, sin(a) * 24], mid = on(.44, a, -9); bez(s, [cos(a) * 95, 372, sin(a) * 95], mid, 11.5, 7.5); if (lod) for (const e of [-1, 1]) { const w = a + e * .13; bez(mid, on(.6, a + e * .05, -8), on(.86, w, 1), 6.6, 2.4); if (lod > 1) bez(on(.6, a + e * .06, -5), on(.68, a + e * .13, -5), on(.8, a + e * .25, 1), 3.6, 1.4); }
}
/** 伞下垂着的菌丝 */
function hang(m: Mesh, k: number, lod: number, c: Coat) {
  const r = rng(k * 977 + 5), n = lod > 2 ? 34 : lod > 1 ? 24 : 9; flesh(m, c.tip, k + 90); for (let i = 0; i < n; i++) { const a = (k + r()) / NS * TAU, t = r() < .5 ? .84 + r() * .14 : .2 + r() * .62, R = rim(a) * t, y = under(t, a, 0) + 2, L = (r() < .2 ? 150 + r() * 150 : 30 + r() * 90) * (lod > 1 ? 1 : 1.15), w = .5 + r() * 1.5, s = r() * TAU, K = lod > 2 ? 9 : lod > 1 ? 6 : 3, p: number[][] = [], q: number[] = [], b = r() < .35; for (let j = 0; j <= K; j++) { const u = j / K; p.push([cos(a) * R + cos(s) * sin(u * 5 + i) * 4 * u, y - L * u, sin(a) * R + sin(s) * sin(u * 4 + i) * 4 * u]); q.push(b && j === K - 1 ? w * 2.6 : w * (1 - .75 * u) * (lod > 1 ? 1 : 1.6) + .12); } m.limb(p, q, lod > 2 ? 6 : 4, true); }
}
/** 塌陷坑的边：四层断开的楼板、柱子、挂下来的列车 */
function shaft(m: Mesh, lod: number, c: Coat) {
  const N = lod > 1 ? 64 : 30, slab = mx(MC.concrete, MC.soil, .3, .82); for (let f = 0; f < 4; f++) { const y = -.4 - f * 6.4, cutR = (a: number) => lip(a, f); m.mat('plain', 'concrete_worn', slab, { seed: f, wear: 1, soot: .25, hive: .3 });
    const ring = (h: number, off: number): V3[] => Array.from({ length: N }, (_, i): V3 => { const a = i / N * TAU, R = off ? pitR(a) + 4 : cutR(a); return [cos(a) * R, h, sin(a) * R]; }); sheet(m, [ring(y, 0), ring(y, 1)], true); sheet(m, [ring(y - .9, 0), ring(y, 0)], true); sheet(m, [ring(y - .9, 1), ring(y - .9, 0)], true, () => .45);
    if (lod > 1) { const r = rng(f * 17 + 3); for (let i = 0; i < 40; i++) { const a = (i + .3 * r()) / 40 * TAU, R = pitR(a) - 2.2 - f * 3.4; if (f < 3) { m.frameBox(cos(a) * R, y - 6.4, sin(a) * R, cos(a), sin(a), .45, 5.6, .45); } if (lod > 2 && r() < .8) { const q = cutR(a); m.mat('plain', 'rust', mx(MC.rust, MC.graphite, .4)); for (let e = 0; e < 5; e++) { const w = a + e * .008; m.bar([cos(w) * q, y - .4, sin(w) * q], [cos(w) * (q - 1.2 - r()), y - .8 - r() * 1.4, sin(w) * (q - 1.2 - r())], .045); } m.mat('plain', 'concrete_worn', slab, { seed: f, wear: 1, soot: .25, hive: .3 }); } } } }
  for (const [deg, tilt, f] of TRAINS) { const a = deg * PI / 180, R = pitR(a) - 1, y = -f * 6.4 + 1.9, L = 19.5; m.mat('panelwall', 'concrete_panel', mx(MC.ceramic, MC.graphite, .3), { seed: deg, wear: .9, soot: .3, green: .1 }); const d = [-cos(a) * cos(tilt), -sin(tilt), -sin(a) * cos(tilt)], q = (u: number, h: number, t: number): number[] => [cos(a) * R + d[0] * u - sin(a) * t + cos(a) * sin(tilt) * -h * .6, y + d[1] * u + h * cos(tilt), sin(a) * R + d[2] * u + cos(a) * t + sin(a) * sin(tilt) * -h * .6], u0 = -7, u1 = L; const fc = (p: number[][]) => { m.poly(p); }; for (const s of [1, -1]) { const p = [q(u0, 0, 1.45 * s), q(u1, 0, 1.45 * s), q(u1, 3.2, 1.45 * s), q(u0, 3.2, 1.45 * s)]; fc(s > 0 ? p : p.reverse()); } fc([q(u0, 3.2, 1.45), q(u1, 3.2, 1.45), q(u1, 3.2, -1.45), q(u0, 3.2, -1.45)]); fc([q(u0, 0, -1.45), q(u1, 0, -1.45), q(u1, 0, 1.45), q(u0, 0, 1.45)]); fc([q(u1, 0, 1.45), q(u1, 0, -1.45), q(u1, 3.2, -1.45), q(u1, 3.2, 1.45)]); if (lod > 1) { m.mat('plain', 'concrete', [.05, .055, .06], { wear: .6 }); for (const s of [1, -1]) for (let w = 0; w < 6; w++) { const p = [q(-3 + w * 3.6, 1.3, 1.48 * s), q(-.9 + w * 3.6, 1.3, 1.48 * s), q(-.9 + w * 3.6, 2.4, 1.48 * s), q(-3 + w * 3.6, 2.4, 1.48 * s)]; fc(s > 0 ? p : p.reverse()); } } }
  flesh(m, c.tip, 33); const n = lod > 1 ? 40 : 18; sheet(m, Array.from({ length: 6 }, (_, j) => Array.from({ length: n }, (_, i): V3 => { const a = i / n * TAU, t = j / 5, R = (pitR(a) - 6) * t; return [cos(a) * R, -PIT + 1.5 + 9 * (1 - t) + 2.4 * noise2(cos(a) * R / 14, sin(a) * R / 14, 76), sin(a) * R]; })), true, () => .6);
}
function root(m: Mesh, q: (typeof ROOTS)[number], lod: number, h: GY, c: Coat) { const s = lod > 2 ? 1 : lod > 1 ? 2 : 4, p: number[][] = [], R: number[] = [], n = q.pts.length; for (let k = 0; k < n; k += s) { const [x, z] = q.pts[k], t = k / (n - 1), r = q.R * (1 - .82 * t) * (1 + .16 * noise2(k * .4, q.seed, 77)); p.push([x, k ? h(x, z) + r * .28 : h(x, z) - q.R * 1.6, z]); R.push(r); } flesh(m, c.stem, q.seed); m.limb(p, R, lod > 2 ? 10 : lod > 1 ? 7 : 4, true); if (lod > 1) { const r = rng(q.seed); flesh(m, c.tip, q.seed + 1); for (let k = 3; k < n - 3; k += lod > 2 ? 2 : 5) { const [x, z] = q.pts[k], w = r() * TAU, L = 5 + r() * 14, b = q.R * .3 * (1 - k / n) + .25; m.limb([0, 1, 2, 3].map(e => { const X = x + cos(w + e * .3) * L * e / 3, Z = z + sin(w + e * .3) * L * e / 3; return [X, h(X, Z) + b * .3, Z]; }), [b, b * .8, b * .5, .06], lod > 2 ? 6 : 4); } } }
/** 一丛伞菌，高的有两三层楼 */
function clump(m: Mesh, h: GY, X: number, Z: number, seed: number, lod: number, c: Coat, big: number) {
  const r = rng(seed * 31 + 7), n = 3 + floor(r() * 5); for (let i = 0; i < n; i++) { const a = r() * TAU, d = r() * 7 * big, x = X + cos(a) * d, z = Z + sin(a) * d, H = (2 + r() ** 2 * 9) * big, R = H * (.34 + r() * .3), y = h(x, z), lx = (r() - .5) * H * .3, lz = (r() - .5) * H * .3, k = lod > 2 ? 12 : 7; flesh(m, c.stem, seed + i); m.limb([[x, y - .3, z], [x + lx * .3, y + H * .5, z + lz * .3], [x + lx, y + H * .9, z + lz]], [H * .09 + .12, H * .055 + .08, H * .07 + .08], lod > 2 ? 8 : 5); const J = 4, up = Array.from({ length: J + 1 }, (_, j) => { const w = j / J * PI / 2; return Array.from({ length: k }, (_, e): V3 => { const q = e / k * TAU, s = R * sin(w) * (1 + .08 * noise2(cos(q) * 2 + i, sin(q) * 2, 78)); return [x + lx + cos(q) * s, y + H * .82 + R * .48 * cos(w), z + lz + sin(q) * s]; }); }); flesh(m, c.top, seed + i); sheet(m, up, true); flesh(m, c.gill, seed); sheet(m, [up[J], Array.from({ length: k }, (): V3 => [x + lx, y + H * .8, z + lz])], true, () => .5); }
}
/** [方位（度）, 离中轴, 高, 半径] */
const CAPS: [number, number, number, number][] = [[8, 690, 262, 235], [52, 640, 330, 190], [70, 900, 176, 170], [112, 720, 236, 250], [150, 610, 318, 180], [172, 930, 150, 205], [205, 760, 282, 215], [243, 660, 208, 185], [262, 960, 128, 150], [292, 720, 300, 240], [334, 650, 224, 175], [345, 960, 146, 165]];
/** 一把小菌伞：边缘参差，伞面往一侧斜，柄从街面斜着长上去 */
function cap(m: Mesh, h: GY, X: number, Z: number, Y: number, R: number, seed: number, lod: number, c: Coat, dead: boolean) {
  const nu = lod > 2 ? 110 : lod > 1 ? 60 : lod ? 28 : 14, nv = lod > 2 ? 18 : lod > 1 ? 11 : lod ? 6 : 3, dir = Math.atan2(Z, X), e = (a: number) => R * (1 + .26 * cos(a - dir) + .22 * noise2(cos(a) * 1.7 + seed * 9, sin(a) * 1.7, 88) + .09 * noise2(cos(a) * 6 + seed * 9, sin(a) * 6, 87) - (dead ? .3 * max(0, noise2(cos(a) * 5, sin(a) * 5 + seed * 7, 86)) : 0));
  const f = (dn: boolean) => Array.from({ length: nv + 1 }, (_, j) => Array.from({ length: nu }, (_, i): V3 => { const a = i / nu * TAU, t = .02 + .98 * (j / nv) ** .85, r = e(a) * t, x = X + cos(a) * r, z = Z + sin(a) * r, y = Y + R * .13 * (1 - t * t) - R * .17 * t ** 6 + R * .13 * cos(a - dir - .6) * t + R * .07 * noise2(x / R * 2.4, z / R * 2.4, 85 + seed); return [x, dn ? y - 2.5 - R * .1 * (1 - t) - (lod > 1 ? R * .028 * smooth(.15, .4, t) * (.5 + .5 * cos(a * 55)) * (1 - .6 * t) : 0) : y, z]; })), u = f(false), d = f(true);
  flesh(m, c.top, seed + 500); sheet(m, u, true); flesh(m, c.gill, seed + 501); sheet(m, d.map(r => [...r].reverse()), true, j => .3 + .5 * j / nv); flesh(m, c.tip, seed + 502); sheet(m, [u[nv], d[nv]], true);
  const gx = X - cos(dir) * R * .45, gz = Z - sin(dir) * R * .45, g = h(gx, gz), K = lod > 1 ? 16 : 7; for (let i = 0; i < 4; i++) { const p: number[][] = [], q: number[] = []; for (let k = 0; k <= K; k++) { const t = k / K, w = i / 4 * TAU + t * 3.1 + seed, s = R * mix(.13, .045, smooth(0, .4, t)) + R * .1 * smooth(.75, 1, t); p.push([mix(gx, X, t * t) + cos(w) * s, mix(g - 4, Y - R * .06, t), mix(gz, Z, t * t) + sin(w) * s]); q.push(R * mix(.062, .034, t) * (1 + .14 * noise2(t * 6 + i, seed, 84))); } flesh(m, i & 1 ? c.stem : c.gill, seed * 4 + i + 520); m.limb(p, q, lod > 2 ? 11 : lod > 1 ? 7 : 4); }
  if (lod && !dead) { const r = rng(seed * 313 + 1), n = lod > 1 ? 70 : 24; flesh(m, c.tip, seed + 530); for (let i = 0; i < n; i++) { const a = r() * TAU, t = r() < .6 ? .82 + r() * .15 : .2 + r() * .6, q = e(a) * t, j = Math.min(nv, Math.round(((t - .02) / .98) ** (1 / .85) * nv)), y = d[j][Math.round(a / TAU * nu) % nu][1] + 2, L = 14 + r() ** 2 * 90, x = X + cos(a) * q, z = Z + sin(a) * q, w = .35 + r() * .9; m.limb([0, .35, .7, 1].map(s => [x + sin(s * 5 + i) * 2.5 * s, y - L * s, z + cos(s * 4 + i) * 2.5 * s]), [w, w * .8, w * .5, .1], lod > 2 ? 6 : 4); } }
}
export const hive = place('hive', lotOf('hive').p, [T.cured, T.save, T.open, T.zone], (ch, e: Era) => {
  const live = ch < T.cured, c = live ? LIVE : DEAD, X = HIVE[0], Z = HIVE[1], left = (k: number) => live || (ch < T.save ? ![4, 10, 11].includes(k) : ch < T.open ? [0, 1, 7, 8, 13].includes(k) : [0, 7, 8].includes(k));
  const add = (x: number, z: number, r: number, mn: number, f: (m: Mesh, lod: number, h: GY) => void) => e.items.push({ x: X + x, z: Z + z, r, min: mn, build(m, _y, lod, gy) { const b = gy(X + 190, Z); m.frame(X, b, Z); f(m, lod, (a, q) => gy(X + a, Z + q) - b); } });
  // 地面：广场铺装、环路和五条出去的街
  const pave = mx(MC.concrete, MC.canvas, .25, .95), dirt = mx(MC.fleshDark, MC.graphite, .45, .8), ring = (R: number, k = .06, s = 1): P[] => Array.from({ length: 40 }, (_, i) => { const a = i / 40 * TAU, q = R * (1 + k * noise2(cos(a) * 2 + s, sin(a) * 2, 79)); return [X + cos(a) * q, Z + sin(a) * q]; });
  e.areas.push({ p: lotOf('hive').p, c: pave }, { p: ring(235, .1, 3), c: mx(pave, MC.soil, .3, .92) }); if (ch < T.save) { const G = new Site(e, HIVE), dc = live ? dirt : mx(MC.soil, MC.graphite, .4, .8), q = rng(77); G.spot(0, 0, 196, dc, .8, .34, 5); for (let i = 0; i < 34; i++) { const a = q() * TAU, d = 150 + q() * 200; G.spot(cos(a) * d, sin(a) * d, 12 + q() * 38, dc, .5 + q() * .3, .7, i, .5 + q() * .8); } }
  const loop = ring(352, .04, 9); e.streets.push(street([...loop, loop[0]], 9, RoadCls.St, { ruin: .7 })); for (const deg of [-52, 28, 118, 162, 214, 264]) e.streets.push(street([at(deg, 356), at(deg + 2, 400), at(deg + 2, 505)], 10, RoadCls.St, { ruin: .7 }));
  // 高楼和裙楼
  TOWERS.forEach(([deg, d, a, b, h, r, k], i) => { const p = at(deg, d), g = i % 4, gl = g === 1 || g === 2, o = { m: M.Mega, wear: .75, green: k ? .05 : .35, soot: .2 + (i % 3) * .12, lit: 0, hive: ch < T.save ? k ? .95 : .4 : 0, seed: 700 + i * 331, keep: k ? 1 : [.92, 1, .8, 1, .74][i % 5], pre: true, roof: 'concrete_worn' as const }; e.blds.push(bx(p[0], p[1], a, b, h, (['mega', 'curtain', 'curtainG', 'megaB'] as const)[g], gl ? 'concrete' : 'concrete_panel', (gl ? PAL.glass : PAL.mega)[i % (gl ? 4 : 7)], o, r)); e.blds.push(bx(p[0], p[1], a * 1.6, b * 1.7, 22 + i % 3 * 8, 'podium', 'concrete_panel', PAL.off[i % 6], { ...o, m: M.Podium, keep: 1, green: .3, hive: ch < T.save ? .5 : 0 }, r)); });
  const r = rng(5150); for (let i = 0; i < 44; i++) { const deg = r() * 360, d = i < 20 ? 176 + r() * 40 : 385 + r() * 25, p = at(deg, d); if (TOWERS.some(t => hypot(at(t[0], t[1])[0] - p[0], at(t[0], t[1])[1] - p[1]) < 95) || [-52, 28, 118, 162, 214, 264].some(q => { const w = abs(((deg - q + 540) % 360) - 180); return w < 4.6; }) || e.blds.some(b => hypot(b.x - p[0], b.z - p[1]) < 62)) continue; const h = i < 20 ? 9 + r() * 22 : 24 + r() * 96; e.blds.push(bx(p[0], p[1], 16 + r() * 12, 12 + r() * 9, h, (['office', 'ribbon', 'grid', 'shop'] as const)[floor(r() * 4)], 'concrete_worn', PAL.off[floor(r() * 6)], { wear: .85, green: .2 + r() * .3, soot: r() * .3, lit: 0, keep: r() < .35 ? .4 + r() * .4 : 1, hive: ch < T.save ? .3 + r() * .4 : 0, seed: floor(r() * 65535), roof: 'concrete_worn' }, (deg + 90) * PI / 180)); }
  // 菌体
  add(0, 0, 110, 0, (m, lod) => stem(m, lod, c)); add(0, 0, 112, 1, (m, lod) => shaft(m, lod, c)); const N = 14; for (let i = 0; i < N; i++) if (ch < T.zone || i % 3) { const a = (i + .5) / N * TAU; add(cos(a) * 230, sin(a) * 230, 260, 0, (m, lod) => rib(m, i, lod, c, N)); }
  for (let k = 0; k < NS; k++) if (left(k)) { const a = (k + .5) / NS * TAU, q = rim(a) * .55, qr = q + 90; add(cos(a) * q, sin(a) * q, qr, 0, (m, lod) => wedge(m, k, lod, c, !live)); if (ch < T.save) add(cos(a) * q, sin(a) * q, qr, 1, (m, lod) => hang(m, k, lod, c)); }
  if (ch < T.save) TOWERS.forEach(([deg, d, a, b, h, w, k], i) => { if (!k) return; const [px, pz] = [cos(deg * PI / 180) * d, sin(deg * PI / 180) * d], C = cos(w), S = sin(w), ta = Math.atan2(pz, px), Y = under(clamp(d / rim(ta)), ta, 0) + 4, to = (u: P, y: number): number[] => [px + C * u[0] - S * u[1], y, pz + S * u[0] + C * u[1]]; // 缠在楼上的菌索和一层层檐
    add(px, pz, 80, 0, (m, lod) => { const K = lod > 2 ? 60 : lod > 1 ? 34 : 14; for (let j = 0; j < (lod ? 4 : 2); j++) { const p: number[][] = [], R: number[] = [], t0 = j / 4 * TAU + i, turn = (j & 1 ? -1 : 1) * (.55 + .2 * j); for (let q = 0; q <= K; q++) { const t = q / K, y = Y * t - 1; const rr = mix(7.5, 4, t) * (1 - j * .13) * (1 + .15 * noise2(t * 9 + j, i, 99)); p.push(to(hug(a * (y > h * .7 ? .9 : 1), b * (y > h * .7 ? .9 : 1), t0 + turn * TAU * t + .3 * noise2(t * 5, i + j * 3, 99), rr * .45 + (q ? 0 : 12)), y)); R.push(q ? rr : rr * 1.5); } flesh(m, j % 2 ? c.gill : c.stem, i * 11 + j); m.limb(p, R, lod > 2 ? 9 : lod > 1 ? 6 : 4, true); }
      const r = rng(i * 53 + 3); if (lod) for (let j = 0; j < 9; j++) { const t = r() * TAU, u = hug(a, b, t, -3), y = 50 + r() ** .8 * (Y - 120), o = to(u, y); shelf(m, o[0], y, o[2], w + t, 12 + r() * 27, i * 97 + j * 7, lod, c); } }); });
  if (live || ch < T.save) for (let j = 0; j < 9; j++) { const w = j * 2.4, y = 70 + j * 27, d = 38 - j * .8; add(cos(w) * d, sin(w) * d, 70, 1, (m, lod) => shelf(m, cos(w) * d, y, sin(w) * d, w, 26 + (j * 37 % 30), j * 13 + 400, lod, c)); }
  if (ch < T.open) for (const q of ROOTS) { const p = q.pts[q.pts.length >> 1]; add(p[0], p[1], q.pts.length * 7, 1, (m, lod, h) => root(m, q, lod, h, c)); }
  if (ch < T.save) for (let i = 0; i < 78; i++) { const q = ROOTS[i % 16], p = q.pts[Math.min(q.pts.length - 1, 4 + floor(r() * q.pts.length * .9))], x = p[0] + (r() - .5) * 44, z = p[1] + (r() - .5) * 44; if (hypot(x, z) < 106) continue; add(x, z, 18, 1, (m, lod, h) => clump(m, h, x, z, i, lod, c, i % 7 ? .7 + (i % 5) * .14 : 1.7)); }
  // 外围高低错落的小菌伞：各有一根自己的柄，城区的高楼从中间穿过去
  if (ch < T.open) CAPS.forEach(([deg, d, y, R], i) => { if (!live && ch >= T.save && i % 2) return; const x = cos(deg * PI / 180) * d, z = sin(deg * PI / 180) * d; add(x, z, R + 70, 0, (m, lod, h) => cap(m, h, x, z, y, R, i, lod, c, !live)); });
  // 企业清剿时丢下的步战车（推测）
  const S = new Site(e, HIVE); for (const [i, [deg, d]] of ([[30, 400], [32.5, 376], [215, 392], [212, 366], [120, 396]] as const).entries()) { const p = at(deg, d); S.put(p[0] - X, p[1] - Z, deg * PI / 180 + PI + .2 * (i % 3 - 1), 5, 2, q => ifv(q, { seed: i + 11, wild: .5 })); } void jig;
});
