// 市中心母巢露在地面上的部分：井口、伸出来的巨口、破土的触须、吐出来的土石、凌云战斗机的残骸、坑里的菌塔。外形和地下剖面共用 shared/maw.ts。
// 原文：第 635 章以前坑里空旷，孢子从一口井里喷出；第 636 章巨口顶破土壤伸出地面，触须跟着钻出来，一架凌云被折断两对前掠翼坠在坑里；
// 第 637 章吐出来的土方堆得像小山，边上有一道坡，战斗机被塞进巨口；第 639 章巨口缩回，留下深坑，淡红色的蔓藤缠成十几米高的塔，塔尖是座椅；第 640 章母巢死去。
// 推测：花瓣的片数和弯法，触须的位置，土堆的形状，碎石、断翼散在哪里，枯死以后藤塔散掉、坑底的花瓣发灰。
import { CANOPY, HULL_JET, SEAT, TENDRILS, WELL, WING, WRECK, along, bend, BASE_AT, heap, hide, mawAt, petal, PETALS, tendrilAt, thorns, throne, tower, type Grid, type MawState, type V3 } from '../../shared/maw.ts';
import { clamp, mix, rng } from '../../shared/noise.ts';
import { place, ell, type Era, type Place } from './kit.ts';
import type { RGB } from './city.ts';
import type { Mesh } from './mesh.ts';
import { C, mx } from './pal.ts';
const { sin, cos, PI, hypot, max } = Math, TAU = PI * 2;
/** 活着的菌体、小羽的淡红色组织、枯死的菌体 */
const LIVE = { in: mx(C.scarlet, C.fleshPale, .04, 1.16), out: mx(C.scarlet, C.flesh, .5, 1.04), tip: mx(C.flesh, C.fleshDark, .15, 1.1), spike: mx(C.fleshPale, C.flesh, .35, .8) }, PINK = mx(C.fleshPale, C.scarlet, .06, 1.14), DEAD = { in: mx(C.soil, C.concrete, .45, .95), out: mx(C.soil, C.graphite, .25, .9), tip: mx(C.soil, C.graphite, .4, .85), spike: mx(C.concrete, C.soil, .4, .8) };
type Coat = typeof LIVE;
const flesh = (m: Mesh, c: RGB, seed: number) => m.mat('hive', 'mud', c, { seed, wear: .5, hive: 1 });

/** 点阵曲面，正面朝 i 方向叉乘 j 方向，法线由相邻点算 */
export function sheet(m: Mesh, P: Grid, close = false, ao: (j: number, i: number) => number = () => 1) {
  const J = P.length, I = P[0].length, f = m.n, w = close ? I + 1 : I, at = (j: number, i: number) => P[clamp(j, 0, J - 1)][close ? (i % I + I) % I : clamp(i, 0, I - 1)]; let v = 0;
  for (let j = 0; j < J; j++) { let u = 0; if (j) v += hypot(...P[j][0].map((q, e) => q - P[j - 1][0][e])); for (let i = 0; i < w; i++) {
    const p = at(j, i), a = at(j, i - 1), b = at(j, i + 1), c = at(j - 1, i), d = at(j + 1, i), e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], g = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], l = hypot(n[0], n[1], n[2]) || 1; if (i) u += hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
    m.v(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, u, v, ao(j, i)); } }
  for (let j = 0; j + 1 < J; j++) for (let i = 0; i + 1 < w; i++) { const a = f + j * w + i, d = a + w; m.tri(a, a + 1, d + 1); m.tri(a, d + 1, d); }
}
/** 一圈花瓣，连边上的硬刺 */
function maw(m: Mesh, s: MawState, lod: number, c: Coat) {
  const [nu, nv] = lod > 2 ? [16, 44] : lod > 1 ? [8, 22] : lod > 0 ? [5, 12] : [3, 6]; for (let k = 0; k < PETALS; k++) {
    const { inn, out } = petal(s, k, nu, nv), back = out.map(r => [...r].reverse()); flesh(m, c.in, k * 17 + 3); sheet(m, inn, false, (j, i) => .5 + .5 * clamp(j / nv * 1.6) * (1 - .3 * Math.abs(2 * i / nu - 1))); flesh(m, c.out, k * 29 + 5); sheet(m, back, false, j => .55 + .45 * clamp(j / nv * 2)); const edge = (i: number): Grid => inn.map((r, j) => i ? [r[nu], out[j][nu]] : [out[j][0], r[0]]); sheet(m, edge(0)); sheet(m, edge(1)); // 里外两面在边上合拢
    if (lod > 1) { m.mat('plain', 'mud', c.spike, { seed: k, wear: .6 }); for (const P of thorns(s, k)) m.limb(P, [.2, .15, .085, .01], lod > 2 ? 6 : 4); }
  }
}
/** 触须：从土里钻出来，根部鼓一圈土 */
function tentacle(m: Mesh, q: (typeof TENDRILS)[number], y: number, lod: number, c: Coat) { const n = lod > 2 ? 26 : lod > 1 ? 14 : 8, { pts, rad } = tendrilAt(q, y, n), h = Math.round(n * .55), sides = lod > 2 ? 12 : lod > 1 ? 8 : 5; flesh(m, c.in, q.seed); m.limb(pts.slice(0, h + 1), rad.slice(0, h + 1), sides, !!q.cut); flesh(m, c.tip, q.seed + 1); m.limb(pts.slice(h), rad.slice(h), sides, true); }
/** 碎石：压扁的多面体，切面是新的 */
function stone(m: Mesh, x: number, y: number, z: number, s: number, seed: number, n = 7) {
  const r = rng(seed), a0 = r() * TAU, w = s * (.7 + r() * .6), d = s * (.5 + r() * .5), h = s * (.3 + r() * .5), tx = (r() - .5) * .9, tz = (r() - .5) * .9, R = Array.from({ length: 3 }, (_, j) => Array.from({ length: n }, (_, i): V3 => { const a = -a0 - i / n * TAU, q = (.72 + r() * .28) * (j === 1 ? 1.08 : .84), u = cos(a) * w * q, v = sin(a) * d * q; return [x + u, y + (j - 1) * h * .6 + u * tx + v * tz, z + v]; }));
  for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const e = (i + 1) % n; m.poly([R[j][i], R[j][e], R[j + 1][e], R[j + 1][i]]); } m.poly(R[2]);
}
/** 沿着机身的一圈圈断面 */
const hull = (C0: number, n: number): Grid => { const q = Array.from({ length: 23 }, (_, i) => along(HULL_JET as number[][], i / 22)); return q.map(([d, r, y]) => Array.from({ length: n }, (_, i): V3 => { const a = i / n * TAU, w = r * (1 + .16 * cos(a) ** 2 - .1 * max(0, -sin(a)) ** 2); return [C0 - d, y + sin(a) * w * .94, cos(a) * w * 1.06]; })); };
/** 凌云战斗机：机翼已经折断，不锈钢外壳擦得坑坑洼洼。外形是推测，原文只写了不锈钢、前掠翼 */
function wreck(m: Mesh, lod: number) {
  const n = lod > 2 ? 20 : lod > 1 ? 12 : 8, C0 = 5.4, S = mx(C.alloy, C.graphite, .16), D = mx(C.graphite, C.soil, .3), H = hull(C0, n); m.mat('metal', 'concrete', S, { seed: 11, wear: .8, soot: .35 }); sheet(m, H, true);
  m.mat('plain', 'rust', D, { wear: .9, soot: .7 }); const e = H[22], cap = e.map(p => [p[0] + .5, p[1] * .62 + .015, p[2] * .62] as V3); sheet(m, [e, cap], true); m.poly([...cap].reverse()); // 尾喷口
  m.mat('curtain', 'concrete', mx(C.graphite, C.vaultBlue, .25), { wear: .8 }); sheet(m, CANOPY.map(([d, w, t]) => Array.from({ length: 9 }, (_, i): V3 => { const a = i / 8 * PI; return [C0 - d, .42 + (t - .42) * sin(a) ** .8, cos(a) * w]; })));
  m.mat('metal', 'concrete', S, { seed: 12, wear: .9, soot: .4 }); const fin = (o: V3, u: number[], P: number[][], t = .045) => { const q = (a: number, b: number, s: number): number[] => [o[0] + a, o[1] + b * u[0] + s * u[1], o[2] + b * u[1] - s * u[0]]; m.poly(P.map(([a, b]) => q(a, b, t))); m.poly([...P].reverse().map(([a, b]) => q(a, b, -t))); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; m.poly([q(a[0], a[1], -t), q(b[0], b[1], -t), q(b[0], b[1], t), q(a[0], a[1], t)]); } };
  fin([0, 0, 0], [1, 0], [[-4.4, .5], [-2.6, .55], [-3.3, 1.55], [-3.9, 1.4], [-4.15, 1.15]]); for (const s of [-1, 1]) { fin([-3.7, .05, s * .5], [0, s], [[-.7, 0], [.8, 0], [.1, s > 0 ? 1.5 : .75], [-.6, s > 0 ? 1.55 : .55]]); fin([.2, .02, s * .72], [0, s], [[-1.5, 0], [1.1, 0], [1.2, .34], [.5, .52], [-.2, .3], [-.9, .46], [-1.45, .2]], .07); } // 尾翼，折断的翼根
}
/** 一片断翼 */
function wing(m: Mesh, flip: number) { const P = WING.map(([a, b]) => [a, b * (flip ? -1 : 1)]), t = (b: number) => .1 - .016 * Math.abs(b), up = P.map(([a, b]) => [a, t(b), b]), dn = P.map(([a, b]) => [a, -t(b), b]); m.mat('metal', 'concrete', mx(C.alloy, C.graphite, .28), { seed: 21 + flip, wear: .95, soot: .55 }); const f = flip ? 1 : -1, face = (p: number[][], k: number) => m.poly(k * f > 0 ? p : [...p].reverse()); face(up, 1); face(dn, -1); for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; face([up[j], up[i], dn[i], dn[j]], -1); } m.mat('plain', 'rust', mx(C.graphite, C.rust, .3), { wear: 1 }); for (let i = 0; i < 4; i++) m.bar([-1.2 + i * .62, 0, 0], [-1.3 + i * .66, .03 * i, (flip ? 1 : -1) * (.25 + .12 * (i % 3))], .05); }

export function hive(ch: number, e: Era) {
  const s = mawAt(ch), dead = ch >= 640, coat = dead ? DEAD : LIVE, X = WELL.x, Z = WELL.z; type GY = (x: number, z: number) => number;
  /** 登记一件。f 里的坐标以井口为原点，y 从井口地面算起 */
  const add = (x: number, z: number, r: number, mn: number, f: (m: Mesh, lod: number, h: (x: number, z: number) => number) => void, small = false) => e.items.push({ x: X + x, z: Z + z, r, min: mn, small, build(m, _y, lod, gy: GY) { const b = gy(...BASE_AT); m.frame(X, b, Z); f(m, lod, (a, c) => gy(X + a, Z + c) - b + (s === 'up' ? heap(a, c) : 0)); } });
  add(0, 0, 27, s === 'up' ? 0 : 1, (m, lod) => maw(m, s, lod, coat));
  if (s === 'up') {
    // 拧着伸出来的脖子
    add(0, 0, 12, 1, (m, lod) => { const n = lod > 2 ? 64 : lod > 1 ? 28 : 14, q = lod > 2 ? 26 : lod > 1 ? 12 : 6; flesh(m, coat.out, 41); sheet(m, Array.from({ length: q + 1 }, (_, j) => { const y = mix(-13, 3.4, j / q), [bx, bz] = bend('up', y); return Array.from({ length: n }, (_, i): V3 => { const a = -i / n * TAU, r = hide(a, y) - .9 * clamp((y + 4) / 7); return [cos(a) * r + bx, y, sin(a) * r + bz]; }); }), true, j => clamp(.35 + j / q)); });
    for (const q of TENDRILS) { const x = cos(q.a) * q.d, z = sin(q.a) * q.d; add(x, z, q.L * .6, 1, (m, lod, h) => { const y = h(x, z); tentacle(m, q, y, lod, coat); if (lod < 2) return; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + q.a, d = q.r * (1.5 + .8 * (i % 3) / 2); m.mat('plain', i % 3 ? 'dirt' : 'rubble', mx(C.soil, C.concrete, .25 + .1 * (i % 4)), { seed: i }); stone(m, x + cos(a) * d, y + .15, z + sin(a) * d, q.r * (.55 + .25 * (i % 4) / 3), q.seed * 40 + i); } }); }
    // 吐出来的碎石、断梁和泥块
    const r = rng(6360); for (let i = 0; i < 26; i++) { const a0 = i / 26 * TAU, x0 = cos(a0) * 31, z0 = sin(a0) * 31, seed = Math.floor(r() * 1e6); add(x0, z0, 12, 2, (m, lod, h) => { const u = rng(seed); for (let k = 0; k < (lod > 2 ? 26 : 11); k++) { const a = a0 + (u() - .5) * .3, d = 16.5 + u() ** 1.25 * 44, x = cos(a) * d, z = sin(a) * d, sz = .3 + u() ** 3 * 2.1, y = h(x, z) + sz * .1, w = u(); if (w > .93) { m.mat('plain', 'rust', mx(C.rust, C.soil, .35), { seed: k, wear: 1 }); const b = u() * TAU, L = 2 + u() * 3; m.bar([x, y - .4, z], [x + cos(b) * L, y + u() * 1.6, z + sin(b) * L], .3, .26); continue; } m.mat('plain', w < .55 ? 'concrete_worn' : w < .8 ? 'rubble' : 'brick', mx(w < .8 ? C.concrete : mx(C.rust, C.concrete, .5), C.soil, .3 + .4 * u()), { seed: k, wear: 1 }); stone(m, x, y, z, sz, seed + k); if (sz > 1 && lod > 2) { m.mat('plain', 'rust', mx(C.rust, C.graphite, .3), { wear: 1 }); for (let g = 0; g < 3; g++) { const b = u() * TAU; m.limb([[x, y, z], [x + cos(b) * sz * 1.1, y + .1, z + sin(b) * sz], [x + cos(b + .3) * sz * 1.5, y + .5 * u(), z + sin(b + .3) * sz * 1.4]], [.02, .02, .02], 4); } } } }, true); }
    // 黏液从巨口淌到土堆上
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + .5, d = 19 + i * 7 % 13; e.areas.push({ p: ell(X + cos(a) * d, Z + sin(a) * d, 3.4 + i % 3 * 1.6, 2.2 + i % 4 * .8, 18, .4, i + 3), c: mx(C.fleshDark, C.soil, .35, .7), a: .55 }); }
  }
  if (ch >= 636) {
    WRECK.wings.forEach(([x, z, yaw, f], i) => { if (s === 'sunk' && hypot(x, z) < 52) return; e.items.push({ x: X + x, z: Z + z, r: 4.6, min: 2, build(m, _y, _l, gy) { const y = gy(X + x, Z + z) + (s === 'up' ? heap(x, z) : 0), t = .16 + .07 * i, c = cos(yaw), q = sin(yaw); m.axes([X + x, y + .25, Z + z], [c * cos(t), sin(t), q * cos(t)], [-c * sin(t), cos(t), -q * sin(t)], [-q, 0, c]); wing(m, f); } }); });
    if (ch < 638) { const { x, z, yaw, roll } = WRECK; e.items.push({ x: X + x, z: Z + z, r: 6, min: 1, build(m, _y, lod, gy) { const c = cos(yaw), q = sin(yaw), y = gy(X + x, Z + z) + heap(x, z), t = -.14, F = [c * cos(t), sin(t), q * cos(t)], U0 = [-c * sin(t), cos(t), -q * sin(t)], R0 = [-q, 0, c], a = cos(roll), b = sin(roll), U = U0.map((v, i) => v * a + R0[i] * b), R = R0.map((v, i) => v * a - U0[i] * b); m.axes([X + x, y + .55, Z + z], F, U, R); wreck(m, lod); } }); } // 第 637 章里被触须塞进巨口，638 起在消化室里
  }
  if (ch === 639) add(0, 0, 14, 1, (m, lod) => { const n = lod > 2 ? 9 : lod > 1 ? 6 : 4, T = tower(-97, lod > 2 ? 46 : lod > 1 ? 26 : 14); T.forEach(({ pts, rad }, i) => { flesh(m, mx(PINK, C.scarlet, .1 * (i % 4)), 60 + i); m.limb(pts, rad, n, true); }); if (lod < 2) { flesh(m, PINK, 80); m.tube(0, SEAT - 1, 0, 1, SEAT + .3, 1.2, 8); return; } throne().forEach(({ pts, rad }, i) => { flesh(m, mx(PINK, C.scarlet, .08 * (i % 3)), 80 + i); m.limb(pts, rad, lod > 2 ? 6 : 4, true); }); });
  if (s === 'sunk') { // 坑沿的碎石和耷拉下来的断根
    const r = rng(6390); for (let i = 0; i < 18; i++) { const a0 = i / 18 * TAU, seed = Math.floor(r() * 1e6); e.items.push({ x: X + cos(a0) * 50, z: Z + sin(a0) * 50, r: 12, min: 2, small: true, build(m, _y, lod, gy) { const b = gy(...BASE_AT); m.frame(X, b, Z); const u = rng(seed); for (let k = 0; k < (lod > 2 ? 12 : 6); k++) { const a = a0 + (u() - .5) * .35, d = 50 + u() * 26, x = cos(a) * d, z = sin(a) * d, sz = .3 + u() ** 3 * 1.8; m.mat('plain', u() < .6 ? 'concrete_worn' : 'rubble', mx(C.concrete, C.soil, .3 + .4 * u()), { seed: k, wear: 1 }); stone(m, x, gy(X + x, Z + z) - b + rim(d) + sz * .1, z, sz, seed + k); } } }); }
  }
}
/** 深坑外沿隆起多高，和 terrain.ts 的地形一致 */
const rim = (d: number) => { const t = clamp((105.6 - d) / 61.6); return 4.4 * t * t * (3 - 2 * t); };
export const HIVE: Place = { ...place('hive', ell(WELL.x, WELL.z, 150, 150), [636, 638, 639, 640], hive), poly: [] };
