// 新城五种建筑、车流走廊的模型。远近各级用同一组式子，只增减分段；q_ 开头的标记在 plan.ts 里写进建筑记录。
import { rng } from '../../../../../shared/noise.ts';
import type { Bld, RGB } from '../../../city.ts';
import { ALL } from '../../../mass.ts';
import type { Mesh } from '../../../mesh.ts';
import { C as MC, mx } from '../../../pal.ts';
import { tree } from '../../../roads.ts';
import { RAYS, SHAPE } from './plan.ts';

export type V = [number, number, number];
const { sin, cos, abs, max, min, PI, hypot, floor, round } = Math, TAU = PI * 2;
export const SKIN = { white: mx(MC.ceramic, MC.alloy, .06), pearl: mx(MC.ceramic, MC.vaultBlue, .1), silver: mx(MC.alloy, MC.ceramic, .4), dark: mx(MC.graphite, MC.vaultBlue, .15, .7), sand: mx(MC.ceramic, MC.sand, .45), clay: mx(MC.ceramic, MC.rust, .42), sky: mx(MC.ceramic, MC.vaultBlue, .4), green: mx(MC.olive, MC.straw, .12, .9), leaf: mx(MC.olive, MC.straw, .06, .62), water: mx(MC.vaultBlue, MC.graphite, .45, .55), warm: mx(MC.ceramic, MC.hazard, .22), cool: mx(MC.ceramic, MC.vaultBlue, .22), amber: MC.hazard };
const hash = (a: number, b: number, c = 0) => { let n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const pow = (v: number, k: number) => max(0, v) ** k;

/** 十四公里外：格子减半，树、灯带、栏杆都不画 */ let coarse = false;
/** 光滑曲面：U×V 个格子，at 给出每个格点。法线由相邻格点算。flip：外侧在另一面。skip：不画的格子 */
export function sheet(m: Mesh, U: number, W: number, at: (i: number, j: number) => V, o: { flip?: boolean; loopU?: boolean; loopV?: boolean; uv?: (i: number, j: number, p: V) => [number, number]; ao?: (p: V) => number; skip?: (i: number, j: number) => boolean } = {}) {
  if (coarse && (U > 5 || W > 3)) { const U0 = U, W0 = W, a0 = at, uv0 = o.uv, sk = o.skip; U = U > 5 ? Math.ceil(U / 2) : U; W = W > 3 ? Math.ceil(W / 2) : W; const I = (i: number) => round(i / U * U0), J = (j: number) => round(j / W * W0); at = (i, j) => a0(I(i), J(j)); o = { ...o, uv: uv0 && ((i, j, p) => uv0(I(i), J(j), p)), skip: sk && ((i, j) => sk(floor((I(i) + I(i + 1)) / 2), floor((J(j) + J(j + 1)) / 2))) }; }
  const N = U + 1, G: V[] = []; for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) G.push(at(i, j)); const g = (i: number, j: number) => G[(o.loopV ? (j + W) % W : max(0, min(W, j))) * N + (o.loopU ? (i + U) % U : max(0, min(U, i)))], id = new Int32Array(G.length).fill(-1), k = o.flip ? -1 : 1;
  const v = (i: number, j: number) => { const q = j * N + i; if (id[q] < 0) { const p = G[q], cross = (i: number, j: number) => { const a = g(i - 1, j), b = g(i + 1, j), c = g(i, j - 1), d = g(i, j + 1), x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], X = d[0] - c[0], Y = d[1] - c[1], Z = d[2] - c[2]; return [(y * Z - z * Y) * k, (z * X - x * Z) * k, (x * Y - y * X) * k]; }; let n = cross(i, j), l = hypot(n[0], n[1], n[2]); /* 收成一点的边上算不出法线，借里面一格的 */ for (let e = 1; l < 1e-3 && e < 4; e++) { n = cross(i < U / 2 ? min(U, i + e) : max(0, i - e), j < W / 2 ? min(W, j + e) : max(0, j - e)); l = hypot(n[0], n[1], n[2]); } l ||= 1; const [s, t] = o.uv ? o.uv(i, j, p) : [p[0], p[1]]; id[q] = m.v(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, s, t, o.ao ? o.ao(p) : .55 + .45 * min(1, p[1] / 260)); } return id[q]; };
  for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { if (o.skip?.(i, j)) continue; const a = v(i, j), b = v(i + 1, j), c = v(i + 1, j + 1), d = v(i, j + 1); if (o.flip) { m.tri(a, c, b); m.tri(a, d, c); } else { m.tri(a, b, c); m.tri(a, c, d); } }
}
export const china = (m: Mesh, c: RGB = SKIN.white, seed = 3) => m.mat('plain', 'concrete', c, { seed, wear: .03 }), lawn = (m: Mesh, seed = 5) => m.mat('plain', 'grass', SKIN.green, { seed, wear: .25, green: .6 }), lamp = (m: Mesh, c: RGB, lit: number) => m.mat('seam', 'concrete', c, { lit, soot: 1 });
/** 任意形状的平台：盘子一样的白色底，上面是草地和树 */
function dish(m: Mesh, b: Bld, L: number, c: V, rim: (a: number) => [number, number], n: number, deep: number, woods: number, r: () => number) {
  const P = Array.from({ length: n + 1 }, (_, i) => rim(i / n * TAU)), y = c[1]; lawn(m); const f = m.v(c[0], y, c[2], 0, 1, 0, 0, 0); P.forEach(p => m.v(c[0] + p[0], y, c[2] + p[1], 0, 1, 0, p[0], p[1])); for (let i = 0; i < n; i++) m.tri(f, f + i + 2, f + i + 1);
  china(m); sheet(m, n, L > 1 ? 4 : 2, (i, j) => { const q = j / (L > 1 ? 4 : 2), k = 1.03 * pow(1 - q ** 2.2, .5) + .02; return [c[0] + P[i][0] * k, y + 1.4 - deep * q, c[2] + P[i][1] * k]; }, { loopU: true, ao: () => .8 });
  lamp(m, SKIN.warm, .5); for (let i = 0; i < n; i++) { const a = P[i], e = P[i + 1], l = hypot(a[0], a[1]) || 1; m.quad([[c[0] + a[0] * 1.035, y - .6, c[2] + a[1] * 1.035], [c[0] + e[0] * 1.035, y - .6, c[2] + e[1] * 1.035], [c[0] + e[0] * 1.035, y + (L ? .4 : 2), c[2] + e[1] * 1.035], [c[0] + a[0] * 1.035, y + (L ? .4 : 2), c[2] + a[1] * 1.035]], [a[0] / l, 0, a[1] / l], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  grove(m, b, L, woods, r, () => { const a = r() * TAU, k = .9 * r() ** .5, p = rim(a); return [c[0] + p[0] * k, y, c[2] + p[1] * k]; });
}
/** 树：近处是真的树，远处是一团团的树冠 */
export function grove(m: Mesh, b: Bld, L: number, n: number, r: () => number, at: () => V, h0 = 9, h1 = 11) {
  if (coarse) return;  n = round(n * [.25, .4, .6, 1][L]); const T: [V, number][] = Array.from({ length: n }, () => [at(), h0 + h1 * r()]); if (L > 1 && m.leaves) { const o = m; for (const [p, h] of T) { const w = [b.x + b.ux * p[0] - b.uz * p[2], b.z + b.uz * p[0] + b.ux * p[2]]; tree(o, m.leaves, w[0], b.y! + p[1], w[1], h, r, L > 2 && !m.mid ? 3 : 2); } m.frame(b.x, b.y!, b.z, b.ux, b.uz); return; }
  m.mat('plain', 'grass', SKIN.leaf, { seed: 9, wear: .2, green: .8 }); const k = L ? 1 : 1.7; for (const [p, h] of T) { const R = h * .55 * k; m.tube(p[0], p[1], p[2], R * .75, p[1] + h * .55 * k, R, 5, false); m.tube(p[0], p[1] + h * .55 * k, p[2], R, p[1] + h * k, R * .3, 5); }
}

// ───────── 连续曲面 ─────────
/** 长楼的外形：一到三座峰，峰和峰之间落到一半高；每座峰底下开一个大口 */
export function flowShape(b: Bld) {
  const A = b.a, B = b.b, H = b.h, r = rng(b.seed + 5), yb = H * .5, bow = b.dir, wave = r() * 6.28, np = max(1, min(3, round(A / 200))), PK = Array.from({ length: np }, (_, i) => ({ c: ((i + .5) / np * 2 - 1) * .8 + (r() - .5) * .7 / np, h: .5 + .5 * r(), w: (.8 + .6 * r()) / np })); PK[floor(r() * np)].h = 1;
  const prof = (u: number) => pow(1 - u ** 8, .5) * (.3 + .7 * PK.reduce((s, p) => s + (p.h * Math.exp(-(((u - p.c) / p.w) ** 2) * 1.5)) ** 4, 0) ** .25), top = (u: number) => yb + (H - yb) * prof(u), line = (u: number) => bow * (cos(u * 1.4) - 1) + 13 * sin(u * 2.6 * np / 1.6 + wave) * (1 - u ** 4);
  const E = PK.map(p => { const a = min(p.w * A * .42, 58 + 40 * r()), e = min(a * (1.1 + .3 * r()), yb * .42); return { s: p.c * A + (r() - .5) * 60, y: e + 46 + (yb - 2 * e - 62) * r(), a, b: e }; }).filter(o => abs(o.s) + o.a < A * .93 && o.a > 20), thick = (u: number, y: number) => B * pow(1 - u ** 10, .5) * (y < yb ? 1.12 - .12 * y / yb : pow(1 - ((y - yb) / max(1, top(u) - yb)) ** 4, .5));
  return { A, B, H, r, yb, PK, top, line, thick, E };
}
function flow(m: Mesh, b: Bld, L: number) {
  const { A, B, r, yb, PK, top, line, thick, E } = flowShape(b), S = b.seed & 255;
  // 分格线穿过开口的边，开口才圆
  const NX = max(9, round(A / [30, 21, 12, 8][L])) | 1, cut = L > 1 ? [-1, -.92, -.7, -.38, 0, .38, .7, .92, 1] : L ? [-1, -.8, -.4, 0, .4, .8, 1] : [-1, -.7, 0, .7, 1], X = [...new Set([...Array.from({ length: NX }, (_, i) => ((i / (NX - 1)) * 2 - 1) * (1 + .1 * (1 - abs(i / (NX - 1) * 2 - 1)))), ...E.flatMap(o => cut.map(c => (o.s + c * o.a) / A))].map(v => round(v * 1e4) / 1e4))].filter(v => abs(v) <= 1).sort((p, q) => p - q), Y0 = [...Array.from({ length: [3, 4, 9, 13][L] }, (_, i) => yb * i / ([3, 4, 9, 13][L] - 1)), ...E.flatMap(o => cut.map(c => o.y + c * o.b))].sort((p, q) => p - q), nt = [5, 7, 12, 18][L], Y = Y0, U = X.length - 1, W = Y.length - 1 + nt;
  const yy = (i: number, j: number) => j < Y.length ? Y[j] : yb + (top(X[i]) - yb) * sin((j - Y.length + 1) / nt * PI / 2);
  const hit = (s: number, y: number) => E.find(o => ((s - o.s) / o.a) ** 2 + ((y - o.y) / o.b) ** 2 < .985), out = (i: number, j: number) => { if (j >= Y.length - 1) return false; return !!hit((X[i] + X[i + 1]) / 2 * A, (Y[j] + Y[j + 1]) / 2); };
  const pt = (i: number, j: number, e: number): V => { let s = X[i] * A, y = yy(i, j); const o = j < Y.length && hit(s, y); if (o) { const d = hypot((s - o.s) / o.a, (y - o.y) / o.b) || 1; if (d > .55) { s = o.s + (s - o.s) / d; y = o.y + (y - o.y) / d; } } const u = max(-1, min(1, s / A)); return [s, y, line(u) + e * thick(u, y)]; };
  m.mat('flow', 'concrete', SKIN.white, { seed: S, wear: .03, lit: b.lit }); for (const e of [-1, 1]) sheet(m, U, W, (i, j) => pt(i, j, e), { flip: e < 0, skip: out });
  if (L) for (const p of PK) coil(m, L, p.c * A, top(p.c), line(p.c), 46, 13);
  if (L > 1) for (let i = 0, n = round(A / (L > 2 ? 11 : 26)); i < n; i++) { const u = (r() * 2 - 1) * .88, e = r() < .5 ? -1 : 1, y = 24 + (top(u) - 70) * r(), T = thick(u, y); if (y < 24 || hit(u * A, y) || E.some(o => hypot((u * A - o.s) / (o.a + 12), (y - o.y) / (o.b + 12)) < 1)) continue; const d = (line(u + .01) + e * thick(u + .01, y) - line(u) - e * T) / (.01 * A), l = hypot(1, d); perch(m, b, L, [u * A, y, line(u) + e * T], -d * e / l, e / l, 4 + 3 * r(), r); }
  for (const o of E) { // 开口：白色内壁、圈口的灯、一片林子
    const n = L > 1 ? 32 : L ? 18 : 12, q = (a: number, z: number): V => { const s = o.s + cos(a) * o.a, y = o.y + sin(a) * o.b, u = s / A; return [s, y, line(u) + z * (thick(u, y) + .2)]; }; /* 内壁也住人：一层层的窗和阳台 */ m.mat('flow', 'concrete', SKIN.white, { seed: S + 31 & 255, wear: .03, lit: b.lit }); const NZ = L > 1 ? 4 : 2; sheet(m, n, NZ, (i, j) => q(i / n * TAU, j * 2 / NZ - 1), { loopU: true, flip: true, uv: (_i, j, p) => [j / NZ * B * 2 + 400, p[1]], ao: () => .85 }); if (L > 1) for (const z of [-1, 1]) m.limb(Array.from({ length: n + 1 }, (_, i) => q(i / n * TAU, z)), Array(n + 1).fill(1.7), 6);
    lamp(m, SKIN.warm, .6); for (const z of [-1, 1]) for (let i = 0; i < n; i++) { const a = i / n * TAU, c = (i + 1) / n * TAU, k = L > 1 ? 1.045 : 1.07, f = (a: number, k: number): V => { const v = q(a, z); return [o.s + (v[0] - o.s) * k, o.y + (v[1] - o.y) * k, v[2] + z * (L > 1 ? .5 : 1.2)]; }; m.quad([f(a, L > 1 ? 1.03 : 1), f(c, L > 1 ? 1.03 : 1), f(c, k), f(a, k)], [0, 0, z], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    const y = o.y - o.b * .52, w = o.a * pow(1 - .52 * .52, .5), T = (s: number) => thick((o.s + s) / A, y); lawn(m); const M = 6; for (let i = 0; i < M; i++) { const a = -w + 2 * w * i / M, c = a + 2 * w / M, l = (s: number) => line((o.s + s) / A); m.quad([[o.s + a, y, l(a) - T(a) - 5], [o.s + c, y, l(c) - T(c) - 5], [o.s + c, y, l(c) + T(c) + 5], [o.s + a, y, l(a) + T(a) + 5]], [0, 1, 0], [[a, -B], [c, -B], [c, B], [a, B]]); china(m); for (const z of [-1, 1]) m.quad([[o.s + a, y - 2.5, l(a) + z * (T(a) + 5)], [o.s + c, y - 2.5, l(c) + z * (T(c) + 5)], [o.s + c, y + .8, l(c) + z * (T(c) + 5)], [o.s + a, y + .8, l(a) + z * (T(a) + 5)]], [0, 0, z], [[0, 0], [5, 0], [5, 3], [0, 3]]); lawn(m); }
    grove(m, b, L, L > 2 ? 46 : 30, r, () => { const s = (r() * 2 - 1) * w * .92; return [o.s + s, y, line((o.s + s) / A) + (r() * 2 - 1) * (T(s) + 1)]; });
  }
}

/** 无线输电的受电环（16 章写到无线供电，样子是推测）：细桅杆挑着一圈发光的环 */
export function coil(m: Mesh, L: number, x: number, y: number, z: number, h: number, R: number) {
  const n = L > 1 ? 28 : 12; china(m, SKIN.white, 8); m.limb([[x, y - 12, z], [x, y + h, z]], [2.2, .5], L > 1 ? 8 : 4); m.mat('metal', 'concrete', SKIN.silver, { seed: 5, wear: .02 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; m.bar([x, y + h * .98, z], [x + cos(a) * R, y + h * .55, z + sin(a) * R], L > 1 ? .35 : .9); }
  lamp(m, SKIN.cool, .85); m.limb(Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU; return [x + cos(a) * R, y + h * .55, z + sin(a) * R]; }), Array(n + 1).fill(L > 1 ? .7 : 1.6), L > 1 ? 6 : 4);
}
/** 外墙上挑出来的小平台：半圆的白色托盘、玻璃栏板、一丛绿。p 在墙面上，(nx, nz) 朝外 */
export function perch(m: Mesh, b: Bld, L: number, p: V, nx: number, nz: number, R: number, r: () => number) {
  const n = L > 2 ? 10 : 6, at = (i: number, k: number, y: number): V => { const a = i / n * PI - PI / 2, u = cos(a) * R * k, v = sin(a) * R * 1.5 * k; return [p[0] + nx * (u - .8) - nz * v, p[1] + y, p[2] + nz * (u - .8) + nx * v]; }; china(m, SKIN.white, 4); sheet(m, n, 2, (i, j) => at(i, [.35, .92, 1][j], [-1.9, -.7, 0][j]), { ao: () => .85 });
  m.mat('pave', 'concrete', SKIN.pearl, { seed: 3, wear: .03 }); const f = m.v(p[0], p[1], p[2], 0, 1, 0, 0, 0); for (let i = 0; i <= n; i++) { const q = at(i, 1, 0); m.v(q[0], q[1], q[2], 0, 1, 0, q[0], q[2]); } for (let i = 0; i < n; i++) m.tri(f, f + i + 2, f + i + 1);
  m.mat('clear', 'concrete', SKIN.silver, { seed: 7, wear: .02 }); sheet(m, n, 1, (i, j) => at(i, 1, j * 1.15), { uv: (i, j) => [.4 + i, .8 + j * 1.1], ao: () => 1 }); if (r() < .7) grove(m, b, 3, 2, r, () => { const q = at(1 + floor(r() * (n - 1)), .6, 0); return q; }, 2.6, 2);
}

// ───────── 外露骨架 ─────────
export const POD = [SKIN.white, SKIN.white, SKIN.white, SKIN.pearl, SKIN.sand, SKIN.silver, SKIN.silver, mx(MC.ceramic, MC.hazard, .7)];
/** 圆筒住宅舱：从 (x,y,z) 沿 d 伸出 len，端头是一整面圆玻璃 */
function pod(m: Mesh, L: number, x: number, y: number, z: number, d: [number, number], len: number, r: number, c: RGB, seed: number, lit: number) {
  const n = [6, 8, 12, 20][L], P = (a: number, q: number, s: number): V => [x + d[0] * s - d[1] * cos(a) * q, y + sin(a) * q, z + d[1] * s + d[0] * cos(a) * q], ring: [number, number][] = L > 2 ? [[r, 0], [r, len - 4], [r * .97, len - 1.2], [r * .9, len], [r * .84, len - .4], [r * .82, len - 2.2]] : [[r, 0], [r, len - 3], [r * .84, len]];
  china(m, c, 9); sheet(m, n, ring.length - 1, (i, k) => P(i / n * TAU, ring[k][0], ring[k][1]), { loopU: true, flip: true, ao: () => .95 }); const [q, s] = ring[ring.length - 1]; m.mat('clear', 'concrete', c, { seed: seed & 255, wear: .02, lit }); const f = m.v(...P(0, 0, s), d[0], 0, d[1], 0, 0); for (let i = 0; i <= n; i++) { const a = i / n * TAU; m.v(...P(a, q, s), d[0], 0, d[1], cos(a) * q, sin(a) * q); } for (let i = 0; i < n; i++) m.tri(f, f + i + 2, f + i + 1);
}
/** 骨架楼的外形：每个柱格有几层 */
export function frameShape(b: Bld) {
  const g = 64, nx = max(1, round(b.a * 2 / g)), nz = max(1, round(b.b * 2 / g)), ny = max(4, round(b.h / g)), gx = b.a * 2 / nx, gz = b.b * 2 / nz, S = b.seed, hh = Array.from({ length: nx * nz }, (_, i) => max(4, round(ny * (.6 + .4 * hash(S, i, 1))))), tall = floor(hash(S, 7) * nx * nz); hh[tall] = ny; const h = (i: number, k: number) => i < 0 || k < 0 || i >= nx || k >= nz ? 0 : hh[k * nx + i]; return { g, nx, nz, ny, gx, gz, S, h };
}
function frame(m: Mesh, b: Bld, L: number) {
  const { g, nx, nz, gx, gz, S, h } = frameShape(b), X = (i: number) => -b.a + i * gx, Z = (k: number) => -b.b + k * gz, r = rng(S + 3), belt = (j: number) => (j + S) % 5 === 0;
  if (coarse) { for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const t = h(i, k), cx = X(i + .5), cz = Z(k + .5); for (let j = 0; j < t; j += 5) { m.mat('pod', 'concrete', POD[floor(hash(S + i, j, k) * POD.length)], { seed: S + j & 255, wear: .03, lit: b.lit * .16 }); m.box(cx, j * g, cz, gx / 2 + 8, min(t, j + 4.4) * g, gz / 2 + 8, { bottom: false }); } lawn(m); m.flat(cx - gx / 2 - 7, cz - gz / 2 - 7, cx + gx / 2 + 7, cz + gz / 2 + 7, t * g + 1); } return; }
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) for (let j = 0; j < h(i, k); j++) {
    const D = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).filter(d => h(i + d[0], k + d[1]) <= j), y = j * g, cx = X(i + .5), cz = Z(k + .5); if (!D.length) continue;
    if (belt(j) || !j) { // 每隔五层一条空中花园，底层架空
      china(m); m.box(cx, y - 2, cz, gx / 2 + 6, y + 2.4, gz / 2 + 6, { bottom: true }); lawn(m); m.flat(cx - gx / 2 - 5, cz - gz / 2 - 5, cx + gx / 2 + 5, cz + gz / 2 + 5, y + 2.5); if (j) grove(m, b, L, L > 2 ? 26 : 14, r, () => [cx + (r() - .5) * (gx + 6), y + 2.5, cz + (r() - .5) * (gz + 6)]); m.mat('clear', 'concrete', SKIN.silver, { seed: S & 255, wear: .03, lit: .8 }); m.box(cx, y + 2, cz, gx * .3, y + g, gz * .3); continue; }
    for (const d of D) { const w = d[0] ? gz : gx, half = (d[0] ? gx : gz) / 2, two = L > 1 ? 2 : 1, R = w / two / 2 - 1.6, c = POD[floor(hash(S + i + d[0] * 3, j, k + 9 + d[1]) * POD.length)]; for (let u = 0; u < two; u++) for (let v = 0; v < two; v++) { const q = hash(S + i * 7 + u, j * 5 + v, k * 3 + d[0] + d[1] * 2); if (q < .07) continue; const o = (u + .5) * w / two - w / 2; pod(m, L, cx + (d[0] ? 0 : o), y + 2.5 + (v + .5) * (g - 3) / two, cz + (d[0] ? o : 0), d, half + (q < .3 ? 24 : 5 + 9 * q), min(R, (g - 3) / two / 2 - .6), c, S + j * 7 + i + u * 60, b.lit * 1.9 * (q > .5 ? 1 : .15)); } }
  }
  // 骨架：圆柱立在每个格点上，横梁两层一道，花园层加斜撑
  const n = [5, 6, 10, 14][L], face = (a: V, e: V, t0: number, t1: number) => { for (let j = t0; j < t1; j++) { const y0 = j * g, y1 = y0 + g; if (L > 1 || (j + S) % 5 < 2) m.bar([a[0], y0, a[2]], [e[0], y0, e[2]], L > 1 ? 3.6 : 5); if (belt(j) && j) { m.bar([a[0], y0, a[2]], [(a[0] + e[0]) / 2, y1, (a[2] + e[2]) / 2], 3.4); m.bar([e[0], y0, e[2]], [(a[0] + e[0]) / 2, y1, (a[2] + e[2]) / 2], 3.4); } } };
  china(m, SKIN.white, 11); for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) { const q = [h(i, k), h(i - 1, k), h(i, k - 1), h(i - 1, k - 1)], t = max(...q), low = min(...q); if (low < t) m.tube(X(i), low ? low * g : -3, Z(k), 5, t * g + 22, 4.2, n); }
  for (let k = 0; k <= nz; k++) for (let i = 0; i < nx; i++) { const p = h(i, k), q = h(i, k - 1); if (p !== q) face([X(i), 0, Z(k)], [X(i + 1), 0, Z(k)], min(p, q), max(p, q)); } for (let i = 0; i <= nx; i++) for (let k = 0; k < nz; k++) { const p = h(i, k), q = h(i - 1, k); if (p !== q) face([X(i), 0, Z(k)], [X(i), 0, Z(k + 1)], min(p, q), max(p, q)); }
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const y = h(i, k) * g, cx = X(i + .5), cz = Z(k + .5); china(m); m.box(cx, y - 1, cz, gx / 2 + 7, y + 2, gz / 2 + 7, { bottom: true }); lawn(m); m.flat(cx - gx / 2 - 5, cz - gz / 2 - 5, cx + gx / 2 + 5, cz + gz / 2 + 5, y + 2.2); if (L) grove(m, b, L, 12, r, () => [cx + (r() - .5) * gx, y + 2.2, cz + (r() - .5) * gz]); }
}

// ───────── 扭转塔 ─────────
/** 一根扭转的塔：截面是圆角三角形，三条棱是盘旋上去的白色陶瓷，棱上有灯 */
export function twine(m: Mesh, L: number, o: { x: (v: number) => number; z: (v: number) => number; R: number; H: number; turn: number; a0: number; seed: number; lobes?: number; thin?: number; lit?: number; cool?: boolean }) {
  const n = [9, 15, 24, 36][L], K = [8, 14, 26, 42][L], lb = o.lobes ?? 3, k0 = o.thin ?? .5, ph = (v: number) => o.a0 + o.turn * v, rad = (a: number, v: number) => o.R * (1 - k0 * v ** 1.15) * pow(1 - v ** 14 * .9, .5) * (1 + .3 * pow(1 - v * 6, 2)) * (1 + .17 * cos(lb * a)), v = (j: number) => 1 - (1 - j / K) ** 1.5, at = (a: number, y: number, k = 0): V => { const q = rad(a, y) + k, w = a + ph(y); return [o.x(y) + cos(w) * q, y * o.H, o.z(y) + sin(w) * q]; };
  m.mat('flowT', 'concrete', SKIN.pearl, { seed: o.seed, wear: .02, lit: o.lit ?? .5 }); sheet(m, n, K, (i, j) => at(i / n * TAU, v(j)), { flip: true, loopU: true, uv: (i, _j, p) => [i / n * TAU * o.R, p[1]] });
  for (let e = 0; e < lb; e++) { const c = e / lb * TAU, w = L > 1 ? .13 : .17; china(m, SKIN.white, 7); const f = (j: number, d: number, k: number) => at(c + d * w * (1 - .3 * v(j)), v(j), k); sheet(m, 2, K, (i, j) => f(j, i - 1, i === 1 ? 2.4 : .3), { flip: true, uv: (i, _j, p) => [i * 5, p[1]] }); if (!e) { /* 塔尖：白色陶瓷收成一根针 */ const q = rad(0, 1) * 1.12, s = 18; sheet(m, L > 1 ? 14 : 7, 4, (i, j) => { const t = i / (L > 1 ? 14 : 7) * TAU, y = j / 4, k = q * (1 - y) ** 1.5 + .25; return [o.x(1) + cos(t) * k, o.H - 6 + y * q * s * .32, o.z(1) + sin(t) * k]; }, { flip: true, loopU: true, ao: () => 1 }); } lamp(m, o.cool ? SKIN.cool : SKIN.warm, .8); sheet(m, 1, K, (i, j) => f(j, (i - .5) * (L > 1 ? .1 : L ? .24 : .36), 2.9), { flip: true }); }
}
/** 扭转塔群里每一根的中线和半径 */
export function twistShape(b: Bld): { x: (v: number) => number; z: (v: number) => number; R: number; H: number }[] {
  const S = b.seed, r = rng(S + 9); if (b.dir === 1) return [{ x: () => 0, z: () => 0, R: b.a * .8, H: b.h }]; const D = b.a * .62, hs = [1, .84 + .06 * r(), .66 + .08 * r()], tw = r() < .5 ? -1 : 1;
  return hs.map((k, i) => { const put = (v: number) => { const q = D * (1 - .34 * sin(min(1, v * 1.35) * PI)), w = i / 3 * TAU + tw * .55 * v; return [cos(w) * q, sin(w) * q]; }; return { x: (v: number) => put(v)[0], z: (v: number) => put(v)[1], R: b.a * (.37 - .035 * i), H: b.h * k }; });
}
function twist(m: Mesh, b: Bld, L: number) {
  const S = b.seed, r = rng(S + 9), solo = b.dir === 1; if (solo) { twine(m, L, { x: () => 0, z: () => 0, R: b.a * .8, H: b.h, turn: (r() < .5 ? -1 : 1) * (1.6 + r() * 1.4), a0: 0, seed: S & 255, thin: .72, cool: r() < .5 }); china(m); m.limb([[0, b.h * .97, 0], [0, b.h * 1.12, 0]], [2.6, .3], L > 1 ? 8 : 4); return; }
  const n = 3, D = b.a * .62, hs = [1, .84 + .06 * r(), .66 + .08 * r()], tw = r() < .5 ? -1 : 1, c = (i: number) => i / n * TAU, put = (i: number, y: number) => { const v = y / (b.h * hs[i]), q = D * (1 - .34 * sin(min(1, v * 1.35) * PI)), w = c(i) + tw * .55 * v; return [cos(w) * q, sin(w) * q]; };
  for (let i = 0; i < n; i++) twine(m, L, { x: v => put(i, v * b.h * hs[i])[0], z: v => put(i, v * b.h * hs[i])[1], R: b.a * (.37 - .035 * i), H: b.h * hs[i], turn: tw * (2.1 + .5 * i), a0: c(i), seed: S + i * 31 & 255, cool: i === 1 });
  // 空中花园：三座塔之间的大盘子，一层一层错开
  const low = b.h * hs[2]; for (let k = 0; k < 4; k++) { const y = low * (.2 + .185 * k), a = c(k % 3) + tw * .55 * y / b.h + PI / 3, R = b.a * (.6 - .06 * k), o: V = [cos(a) * b.a * .3, y, sin(a) * b.a * .3]; dish(m, b, L, o, t => { const q = R * (1 + .16 * cos(3 * (t - a))); return [cos(t) * q, sin(t) * q]; }, [10, 16, 26, 36][L], R * .3, L > 2 ? 40 : 26, r); }
}

/** 街区底盘在 a 方向上伸多远，见 plan.ts 的 SHAPE */
const reach = (b: Bld) => { const T = SHAPE.get(b.seed); return (a: number) => { if (!T) return b.a; const q = ((a / TAU) % 1 + 1) % 1 * RAYS, i = floor(q), k = q - i, e = k * k * (3 - 2 * k); return T[i % RAYS] * (1 - e) + T[(i + 1) % RAYS] * e; }; };
const mean = (f: (a: number) => number) => { let s = 0; for (let i = 0; i < 24; i++) s += f(i / 24 * TAU) / 24; return s; };

// ───────── 悬空环楼 ─────────
/** 三个悬空的环：高度、偏心、倾斜、截面 */
export function ringShape(b: Bld) {
  const S = b.seed % 40000 /* 战后那份在街区号上加了四万，见 plan.ts */, r = rng(S + 21), T = reach(b), M = mean(T), N = 3; const R = Array.from({ length: N }, (_, i) => { const k = [1, .8, .58][i], q = r() * TAU, d = M * (1 - k) * .42, w = [38, 33, 28][i]; return { y: b.h * [.32, .6, .86][i], x: cos(q) * d, z: sin(q) * d, k, tilt: (.05 + .06 * r()) * (i % 2 ? -1 : 1), way: r() * TAU, h: [66, 56, 46][i], w, A: M * k - w, B: M * k - w }; }), pos = (o: typeof R[number], a: number): V => { const q = (T(a) * (1 - .25 * (1 - o.k)) + M * .25 * (1 - o.k)) * o.k - o.w - 4, x = cos(a) * q, z = sin(a) * q; return [o.x + x, o.y + (x * cos(o.way) + z * sin(o.way)) * o.tilt * 1.5 + 14 * sin(a * 3 + o.way), o.z + z]; }; return { r, T, M, R, pos, /** 第一根塔脚的方位：远近各级、战前战后都一样 */ lead: hash(S, 99) * TAU };
}
function ring(m: Mesh, b: Bld, L: number) {
  const S = b.seed, n = [30, 44, 76, 110][L], K = [8, 10, 14, 18][L], { r, T, M, R, pos: mid, lead } = ringShape(b), out = (o: typeof R[number], a: number): [number, number] => { const p = mid(o, a - .06), q = mid(o, a + .06), l = hypot(q[0] - p[0], q[2] - p[2]) || 1; return [(q[2] - p[2]) / l, -(q[0] - p[0]) / l]; };
  R.forEach((o, q) => {
    m.mat('flowR', 'concrete', SKIN.white, { seed: S + q * 40 & 255, wear: .02, lit: b.lit }); const sec = (a: number, f: number, g = 1): V => { const c = mid(o, a), [nx, nz] = out(o, a), u = cos(f), v = sin(f), e = pow(abs(u), .62) * Math.sign(u) * o.w * g, y = pow(abs(v), .74) * Math.sign(v) * o.h * (.86 + .14 * u); return [c[0] + nx * e, c[1] + y, c[2] + nz * e]; };
    const per = (o.A + o.B) / 2; sheet(m, n, K, (i, j) => sec(i / n * TAU, j / K * TAU), { loopU: true, loopV: true, flip: true, uv: (i, _j, p) => [i / n * TAU * per, p[1]], ao: () => .92 });
    // 环顶是一圈连续的公园，内外沿各一道灯
    const top = (a: number, d: number): V => { const c = mid(o, a), [nx, nz] = out(o, a); return [c[0] + nx * d, c[1] + o.h * .99, c[2] + nz * d]; }; lawn(m); sheet(m, n, 1, (i, j) => top(i / n * TAU, (j * 2 - 1) * o.w * .72), { loopU: true, uv: (_i, _j, p) => [p[0], p[2]], ao: () => 1 }); china(m); for (const e of [-1, 1]) sheet(m, n, 1, (i, j) => { const p = top(i / n * TAU, e * o.w * (.72 + (j ? .16 : 0))); return [p[0], p[1] + 1.2 - j * 1.6, p[2]]; }, { loopU: true, flip: e < 0, ao: () => 1 }); lamp(m, q % 2 ? SKIN.cool : SKIN.warm, .75); const lw = L > 1 ? .8 : 2.6; for (const [f, s] of [[0, 1], [PI, -1]]) sheet(m, n, 1, (i, j) => { const p = sec(i / n * TAU, f, 1.02); return [p[0], p[1] + (j * 2 - 1) * lw, p[2]]; }, { loopU: true, flip: s > 0 });
    grove(m, b, L, L > 2 ? 190 : 120, r, () => { const p = top(r() * TAU, (r() * 2 - 1) * o.w * .6); return p; });
  });
  // 四根弯曲的塔脚托住三个环，顶上收在一起
  china(m, SKIN.white, 5); const legs = 4, a0 = lead, J = L > 1 ? 16 : 8; for (let i = 0; i < legs; i++) { const a = a0 + i / legs * TAU, pt = (v: number): V => { const w = a + v * .75, k = (T(w) * (1 - v) + M * v) * (.88 - .5 * v ** 1.6 - .1 * sin(v * PI)); return [cos(w) * k, v * b.h * 1.02, sin(w) * k]; }; m.limb(Array.from({ length: J + 1 }, (_, j) => pt(j / J)), Array.from({ length: J + 1 }, (_, j) => 21 - 14 * j / J), L > 1 ? 10 : 6); }
  // 正中：悬在半空的湖和一根通天的电梯井
  const y = b.h * .3, q = M * .34; dish(m, b, L, [0, y, 0], t => [cos(t) * q * (1 + .12 * cos(2 * t + 1)), sin(t) * q * (1 + .1 * sin(3 * t))], [12, 18, 28, 40][L], q * .4, 34, r); m.mat('mirror', 'concrete', SKIN.water, { seed: 2, wear: .02 }); m.cap(Array.from({ length: 16 }, (_, i) => { const t = i / 16 * TAU; return [q * .12 + cos(t) * q * .46, sin(t) * q * .38]; }), y + .5); m.mat('clear', 'concrete', SKIN.silver, { seed: 6, wear: .02, lit: .9 }); m.tube(0, -3, 0, 7, b.h * .98, 6, L > 1 ? 16 : 8); china(m); m.limb([[0, b.h * .96, 0], [0, b.h * 1.3, 0]], [7, .4], L > 1 ? 10 : 5);
  for (const o of R) for (let i = 0; i < (L > 1 ? 14 : L ? 8 : 0); i++) { const a = i / (L > 1 ? 14 : 8) * TAU, p = mid(o, a); m.bar([0, min(b.h * 1.12, o.y + b.h * .3), 0], [p[0] * .95, p[1] + o.h * .9, p[2] * .95], L > 1 ? .7 : 1.4); }
}

// ───────── 梯田山城 ─────────
/** 梯田山城每一层的边线：rim(方位, 高度占比) */
export function mountShape(b: Bld) {
  const S = b.seed % 40000, r = rng(S + 33), T = reach(b), M = mean(T), g2 = r() * TAU, p1 = r() * TAU, p2 = r() * TAU, gap = r() * TAU, sx = (r() - .5) * .34, sz = (r() - .5) * .34, near = (a: number) => { const d = abs(((a - gap) % TAU + TAU + PI) % TAU - PI); return Math.exp(-((d / .3) ** 2)); }, side = (a: number) => { const d = abs(((a - g2) % TAU + TAU + PI) % TAU - PI); return Math.exp(-((d / .22) ** 2)); };
  return { r, M, gap, sx, sz, rim: (a: number, v: number): V => { const k = (1 - .84 * v ** .92) * (1 + .1 * sin(3 * a + p1 + v * 1.6) + .06 * sin(7 * a + p2 - v * 3)) * (1 - .46 * near(a) * (1 - v * .5) - .24 * side(a) * (1 - v)) * .87, R = (T(a) * (1 - v) + M * v) * k; return [cos(a) * R + sx * M * v, v * b.h, sin(a) * R + sz * M * v]; } };
}
function mount(m: Mesh, b: Bld, L: number) {
  const S = b.seed, N = [10, 14, 20, 20][L], n = [34, 52, 88, 124][L], hs = b.h / N, { r, M, gap, sx, sz, rim } = mountShape(b);
  for (let j = 0; j < N; j++) { const v = j / N, w = (j + 1) / N, y0 = j ? v * b.h : -3, y1 = w * b.h, W = L > 1 ? 3 : 1; const wall = (a: number, q: number): V => { const p = rim(a, v), k = 1 - .035 * sin(q * PI); return [sx * M * v + (p[0] - sx * M * v) * k, y0 + (y1 - y0) * q, sz * M * v + (p[2] - sz * M * v) * k]; };
    m.mat('flowM', 'concrete', SKIN.white, { seed: S + j * 11 & 255, wear: .02, lit: b.lit }); sheet(m, n, W, (i, q) => wall(i / n * TAU, q / W), { loopU: true, flip: true, uv: (i, _q, p) => [i / n * TAU * b.a * (1 - .8 * v), p[1]], ao: p => .72 + .28 * ((p[1] - y0) / hs) });
    const edge = (a: number, k: number, y: number): V => { const p = rim(a, v), c = [sx * M * v, sz * M * v], l = hypot(p[0] - c[0], p[2] - c[1]) || 1; return [p[0] + (p[0] - c[0]) / l * k, y, p[2] + (p[2] - c[1]) / l * k]; }; china(m); sheet(m, n, 2, (i, q) => q === 0 ? edge(i / n * TAU, .5, y1 - 3) : edge(i / n * TAU, q === 1 ? 4 : 0, y1 + .9), { loopU: true, flip: true, ao: () => 1 }); lamp(m, SKIN.warm, .55); sheet(m, n, 1, (i, q) => edge(i / n * TAU, 3.2 + q * .6, y1 - 1.6 + q * (L > 1 ? .8 : 2)), { loopU: true, flip: true });
    lawn(m, 5 + j); if (j < N - 1) sheet(m, n, 1, (i, q) => { const a = i / n * TAU, p = q ? rim(a, w) : edge(a, 0, y1); return [p[0], y1 + .5, p[2]]; }, { loopU: true, flip: true, uv: (_i, _q, p) => [p[0], p[2]], ao: () => .95 }); else { const c: V = [sx * M * v, y1 + .5, sz * M * v], f = m.v(c[0], c[1], c[2], 0, 1, 0, 0, 0); for (let i = 0; i <= n; i++) { const p = rim(i / n * TAU, v); m.v(p[0], y1 + .5, p[2], 0, 1, 0, p[0], p[2]); } for (let i = 0; i < n; i++) m.tri(f, f + i + 2, f + i + 1); }
    grove(m, b, L, round((L > 2 ? 90 : 70) * (1 - .75 * v)), r, () => { const a = r() * TAU, k = .2 + .7 * r(), p = rim(a, v), q = rim(a, w); return [p[0] + (q[0] - p[0]) * k, y1 + .5, p[2] + (q[2] - p[2]) * k]; }, 8, 9); }
  // 山谷里一道瀑布，一级一级落到底
  m.mat('plain', 'concrete', mx(MC.ceramic, SKIN.water, .15), { seed: 1, wear: .02 }); for (let j = 1; j < N - 1; j++) { const v = j / N, p = rim(gap, v), q = rim(gap, (j + 1) / N), l = hypot(p[0], p[2]) || 1, d = [p[0] / l, p[2] / l], w = 5; m.quad([[p[0] + d[0] * 5 - d[1] * w, v * b.h + .8, p[2] + d[1] * 5 + d[0] * w], [p[0] + d[0] * 5 + d[1] * w, v * b.h + .8, p[2] + d[1] * 5 - d[0] * w], [p[0] + d[0] * 4.6 + d[1] * w, (j + 1) * hs + 1, p[2] + d[1] * 4.6 - d[0] * w], [p[0] + d[0] * 4.6 - d[1] * w, (j + 1) * hs + 1, p[2] + d[1] * 4.6 + d[0] * w]], [d[0], 0, d[1]], [[0, 0], [10, 0], [10, 40], [0, 40]]); m.quad([[p[0] + d[0] * 5 - d[1] * w, (j + 1) * hs + 1, p[2] + d[1] * 5 + d[0] * w], [p[0] + d[0] * 5 + d[1] * w, (j + 1) * hs + 1, p[2] + d[1] * 5 - d[0] * w], [q[0] + d[1] * w, (j + 1) * hs + 1, q[2] - d[0] * w], [q[0] - d[1] * w, (j + 1) * hs + 1, q[2] + d[0] * w]], [0, 1, 0], [[0, 0], [10, 0], [10, 20], [0, 20]]); }
}

// ───────── 外墙在哪里 ─────────
/** 离地 y 米处，楼的局部坐标 (s, t) 是不是在楼里。停车平台靠它找外墙，路灯靠它躲开楼 */
export function solid(b: Bld): (s: number, y: number, t: number) => boolean {
  if (b.tag === 'q_flow') { const q = flowShape(b); return (s, y, t) => { const u = s / q.A; return abs(u) < .97 && y < q.top(u) && abs(t - q.line(u)) < q.thick(u, y) && !q.E.some(o => ((s - o.s) / (o.a + 14)) ** 2 + ((y - o.y) / (o.b + 14)) ** 2 < 1); }; }
  if (b.tag === 'q_twist') { const q = twistShape(b); return (s, y, t) => q.some(o => { const v = y / o.H; return v < .9 && hypot(s - o.x(v), t - o.z(v)) < o.R * (1 - (b.dir === 1 ? .72 : .5) * v ** 1.15); }); }
  if (b.tag === 'q_frame') { const q = frameShape(b); return (s, y, t) => { const i = floor((s + b.a) / q.gx), k = floor((t + b.b) / q.gz), e = 9; return q.h(i, k) * q.g > y || [[e, 0], [-e, 0], [0, e], [0, -e]].some(d => q.h(floor((s + d[0] + b.a) / q.gx), floor((t + d[1] + b.b) / q.gz)) * q.g > y); }; }
  if (b.tag === 'q_mount') { const q = mountShape(b); return (s, y, t) => { const v = y / b.h; if (v >= 1) return false; const x = s - q.sx * q.M * v, z = t - q.sz * q.M * v, p = q.rim(Math.atan2(z, x), v); return hypot(x, z) < hypot(p[0] - q.sx * q.M * v, p[2] - q.sz * q.M * v); }; }
  if (b.tag === 'q_ring') { const q = ringShape(b); return (s, y, t) => q.R.some(o => { const a = Math.atan2(t - o.z, s - o.x), p = q.pos(o, a); return abs(y - p[1]) < o.h * .6 && abs(hypot(s - o.x, t - o.z) - hypot(p[0] - o.x, p[2] - o.z)) < o.w * .9; }); }
  return () => false;
}

export const isCoarse = () => coarse;
export const reg = (tag: string, f: (m: Mesh, b: Bld, L: number) => void) => { ALL[tag] = (m, b, y0, lod) => { m.frame(b.x, y0, b.z, b.ux, b.uz); m.aoLo = .7; const q = b.y; b.y = y0; coarse = lod < 0; f(m, b, max(0, min(3, lod))); coarse = false; b.y = q; }; };
reg('q_flow', flow); reg('q_frame', frame); reg('q_twist', twist); reg('q_ring', ring); reg('q_mount', mount);
