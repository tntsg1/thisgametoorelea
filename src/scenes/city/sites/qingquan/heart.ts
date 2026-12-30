// 市中心露在地面上的肉球，和弹坑、街道上一眼望去的红色组织：脉络、成堆的卵泡、肉柱、触须。出处和哪些是推测写在 roots.ts。
import { clamp, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { WELL } from '../../../../shared/maw.ts';
import { sheet } from '../../hive.ts';
import type { Era } from '../../kit.ts';
import type { Mesh } from '../../mesh.ts';
import type { RGB } from '../../city.ts';
import { CENTER } from '../../plan.ts';
import { craterR } from '../../terrain.ts';
import { HEART as H, ROOTS } from './roots.ts';

const { sin, cos, PI, hypot, max, min, abs, floor } = Math, TAU = PI * 2; type V3 = [number, number, number]; type GY = (x: number, z: number) => number;
export interface Skin { skin: RGB; hot: RGB; dark: RGB; pod: RGB }
const n3 = (x: number, y: number, z: number, s: number) => (noise2(x + z * .71, y * 1.13 - z * .2, s) + noise2(y + 5.3 + x * .15, z * 1.07 - x * .64, s + 1) + noise2(z * 1.09 + 2.1, x + y * .53, s + 2)) / 1.75;
const unit = (x: number, y: number, z: number): V3 => { const l = hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
/** 口：方向、张角（弧度）、唇高、往里陷多深。顶上最大的一张往天上喷孢子 */
export const MOUTHS: { d: V3; a: number; lip: number; deep: number }[] = (() => { const o = [{ d: unit(.1, 1, -.12), a: .235, lip: 46, deep: 250 }], r = rng(5090); for (let k = 0; k < 11; k++) { const az = (k + r() * .5) / 11 * TAU, up = -.12 + r() * .8, d = unit(cos(az), up, sin(az)); o.push({ d, a: .055 + r() * .075, lip: 13 + r() * 13, deep: 60 + r() * 60 }); } return o; })();
/** 肉球表面：给方向，返回离球心多远（按水平半径算的倍数）。细节按级别加，级别之间差几米，缝由裙边挡住 */
function swell(d: V3, lod: number): number {
  const [x, y, z] = d, az = Math.atan2(z, x), side = 1 - y * y; let q = 1 + .055 * y + .075 * side * sin(az * 2 + .7 + y * 1.4) + .045 * side * sin(az * 3 - 1.1 - y * 2) + .09 * n3(x * 1.5, y * 1.5, z * 1.5, 160);
  const wx = x + .12 * n3(x * 3, y * 3, z * 3, 163), wy = y + .12 * n3(x * 3 + 7, y * 3, z * 3, 164), wz = z + .12 * n3(x * 3, y * 3 + 7, z * 3, 165), f = abs(n3(wx * 4.4, wy * 4.4, wz * 4.4, 166)); let m = 0; for (const o of MOUTHS) { const c = x * o.d[0] + y * o.d[1] + z * o.d[2]; if (c < .8) continue; const t = Math.acos(min(1, c)) / o.a; if (t < 1.9) m = max(m, smooth(1.9, 1.2, t)); }
  q -= (.062 * smooth(.17, 0, f) - .02 * smooth(.1, .5, f)) * (1 - m); // 沟回：像脑子一样的深褶
  if (lod > 0) q += .016 * n3(x * 13, y * 13, z * 13, 170) * (1 - m * .6); if (lod > 1) q += .0055 * n3(x * 37, y * 37, z * 37, 173); if (lod > 2) q += .0022 * n3(x * 96, y * 96, z * 96, 176);
  for (const o of MOUTHS) { const c = x * o.d[0] + y * o.d[1] + z * o.d[2]; if (c < .8) continue; const t = Math.acos(min(1, c)) / o.a; if (t > 1.9) continue; q += (o.lip * Math.exp(-(((t - 1.08) / .3) ** 2)) * (1 + .22 * sin(Math.atan2(z - o.d[2], x - o.d[0]) * 11 + o.lip)) - o.deep * smooth(1, .15, t)) / H.r; }
  return q;
}
const spot = (d: V3, lod: number, sag: number, base: number, k = 0): V3 => { const q = swell(d, lod) + k / H.r, y = d[1] * H.h * q; return [H.x + d[0] * H.r * q * (1 + .1 * (1 - sag)), base + (H.y + y) * sag, H.z + d[2] * H.r * q * (1 + .1 * (1 - sag))]; };
const FACES: ((u: number, v: number) => V3)[] = [(u, v) => unit(1, v, -u), (u, v) => unit(-1, v, u), (u, v) => unit(u, v, 1), (u, v) => unit(-u, v, -1), (u, v) => unit(u, 1, -v)];
/** 球面分成一块一块，每块自己选粗细；边上往里折一圈裙边，粗细不同的两块之间看不到缝 */
function patch(m: Mesh, f: number, i: number, j: number, N: number, lod: number, sag: number, base: number, O: V3) {
  const n = lod > 2 ? 42 : lod > 1 ? 20 : lod > 0 ? 11 : 5, st = PI / 2 / N, ang = (a: number) => Math.tan(-PI / 4 + a * st), W = n + 3, P: V3[] = []; for (let b = -1; b <= n + 1; b++) for (let a = -1; a <= n + 1; a++) { const d = FACES[f](ang(i + a / n), ang(j + b / n)); P.push(spot(d, lod, sag, base)); }
  const at = (a: number, b: number) => P[(b + 1) * W + a + 1], id: number[] = [], S = n + 3, L = H.r * st / n; for (let b = -1; b <= n + 1; b++) for (let a = -1; a <= n + 1; a++) {
    const ca = clamp(a, 0, n), cb = clamp(b, 0, n), e = at(ca + 1, cb), g = at(ca - 1, cb), h = at(ca, cb + 1), k = at(ca, cb - 1), E = [e[0] - g[0], e[1] - g[1], e[2] - g[2]], G = [h[0] - k[0], h[1] - k[1], h[2] - k[2]]; let nx = E[1] * G[2] - E[2] * G[1], ny = E[2] * G[0] - E[0] * G[2], nz = E[0] * G[1] - E[1] * G[0]; const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const p = at(ca, cb), c = lod > 0 ? hypot(p[0] - H.x, (p[1] - base - H.y * sag) * H.r / H.h, p[2] - H.z) / H.r : 1, dip = ca !== a || cb !== b ? 26 : 0; id.push(m.v(p[0] - nx * dip - O[0], p[1] - ny * dip - O[1], p[2] - nz * dip - O[2], nx, ny, nz, (i * n + ca) * L, (j * n + cb) * L, clamp(.3 + .75 * smooth(.8, 1.05, c), .12, 1))); }
  for (let b = 0; b < S - 1; b++) for (let a = 0; a < S - 1; a++) { const q = id[b * S + a], w = q + 1, e = q + S, r = e + 1; m.tri(q, w, r); m.tri(q, r, e); }
}
const flesh = (m: Mesh, c: RGB, seed: number, gain = .8) => m.mat('hive', 'mud', c, { seed, wear: .5, hive: 1, soot: gain });
/** 盘在肉球上的粗血管：从顶上那张口边往下爬到脚。t 从 0 到 1 */
interface Cord { az: number; tw: number; w: number; t0: number; t1: number; seed: number }
const CORDS: Cord[] = (() => { const r = rng(5091), o: Cord[] = []; for (let k = 0; k < 8; k++) o.push({ az: PI / 4 * (k + .5) + (r() - .5) * .3, tw: (r() - .5) * 1.1, w: 24 + r() * 14, t0: 0, t1: 1, seed: k }); for (let k = 0; k < 46; k++) { const t0 = r() * .55; o.push({ az: r() * TAU, tw: (r() - .5) * 2.2, w: 8 + r() * 13, t0, t1: min(1, t0 + .25 + r() * .5), seed: 20 + k }); } return o; })();
const along = (q: Cord, t: number): V3 => { const g = .27 + t * 1.72, a = q.az + q.tw * t + .3 * noise2(t * 5, q.seed, 180) + .1 * noise2(t * 17, q.seed, 181); return [sin(g) * cos(a), cos(g), sin(g) * sin(a)]; };

/** 肉球本身 */
export function heart(e: Era, c: Skin, sag: number, base: (gy: GY) => number) {
  const N = 6; for (let f = 0; f < 5; f++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const st = PI / 2 / N, d = FACES[f](Math.tan(-PI / 4 + (i + .5) * st), Math.tan(-PI / 4 + (j + .5) * st)); if (f < 4 && d[1] < -.6) continue; const x = H.x + d[0] * H.r, z = H.z + d[2] * H.r; e.items.push({ x, z, r: 190, min: 0, build(m, _y, lod, gy) { const O: V3 = [x, base(gy), z]; m.frame(...O); flesh(m, c.skin, 41, 1); patch(m, f, i, j, N, lod, sag, base(gy), O); } }); }
  for (const q of CORDS) { const K = max(1, Math.round((q.t1 - q.t0) * 9)); for (let k = 0; k < K; k++) { const a = q.t0 + (q.t1 - q.t0) * k / K, b = q.t0 + (q.t1 - q.t0) * (k + 1) / K, [mx, my, mz] = along(q, (a + b) / 2); if (my < -.55) continue; const x = H.x + mx * H.r, z = H.z + mz * H.r; e.items.push({ x, z, r: 120, min: q.w > 20 ? 0 : 1, build(m, _y, lod, gy) { const y = base(gy); m.frame(x, y, z); const n = lod > 2 ? 14 : lod > 1 ? 8 : lod > 0 ? 4 : 2, P: V3[] = [], W: number[] = []; for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n, u = (t - q.t0) / (q.t1 - q.t0), w = q.w * (q.w > 20 ? 1 : .25 + .75 * sin(PI * min(1, u * .9 + .1))) * (1 + .18 * noise2(t * 40, q.seed, 182)), p = spot(along(q, t), min(lod, 1), sag, y, w * .3 + 3); P.push([p[0] - x, p[1] - y, p[2] - z]); W.push(w); } flesh(m, q.seed % 3 ? c.hot : c.dark, q.seed, .75); m.limb(P, W, lod > 2 ? 14 : lod > 1 ? 9 : lod > 0 ? 6 : 4, true); } }); } }
  // 口边一圈牙一样的肉刺，往外翻着
  for (const [k, o] of MOUTHS.entries()) { const n = k ? 15 : 34, A = unit(o.d[1] > .9 ? 1 : -o.d[2], 0, o.d[1] > .9 ? 0 : o.d[0]), B: V3 = [o.d[1] * A[2] - o.d[2] * A[1], o.d[2] * A[0] - o.d[0] * A[2], o.d[0] * A[1] - o.d[1] * A[0]], x = H.x + o.d[0] * H.r, z = H.z + o.d[2] * H.r, dir = (g: number, t: number): V3 => { const s = sin(t), q = cos(t); return [o.d[0] * q + (A[0] * cos(g) + B[0] * sin(g)) * s, o.d[1] * q + (A[1] * cos(g) + B[1] * sin(g)) * s, o.d[2] * q + (A[2] * cos(g) + B[2] * sin(g)) * s]; };
    e.items.push({ x, z, r: 260, min: 1, build(m, _y, lod, gy) { const y = base(gy), r = rng(700 + k); m.frame(x, y, z); flesh(m, c.pod, k, .9); for (let i = 0; i < n; i++) { const g = (i + r() * .5) / n * TAU, L = (k ? 46 : 150) * (.6 + r() * .7), w = (k ? 5 : 13) * (.8 + r() * .5), s = lod > 2 ? 9 : 5, P: V3[] = [], W: number[] = []; for (let j = 0; j <= s; j++) { const t = j / s, p = spot(dir(g, o.a * (1.02 + .55 * t * t)), 1, sag, y, L * sin(t * 2.2) - 4); P.push([p[0] - x, p[1] - y, p[2] - z]); W.push(w * (1 - t) ** .8 + .4); } m.limb(P, W, lod > 2 ? 9 : 5, true); } } }); }
  // 贴在下半边的卵泡
  const r = rng(5092); for (let k = 0; k < 34; k++) { const az = r() * TAU, up = -.45 + r() * .9, sd = floor(r() * 1e6), d0 = unit(cos(az), up, sin(az)), x = H.x + d0[0] * H.r, z = H.z + d0[2] * H.r; e.items.push({ x, z, r: 130, min: 1, build(m, _y, lod, gy) { const y = base(gy), u = rng(sd); m.frame(x, y, z); flesh(m, c.pod, k, 1); for (let i = 0; i < 9; i++) { const d = unit(d0[0] + (u() - .5) * .2, d0[1] + (u() - .5) * .2, d0[2] + (u() - .5) * .2), R = 9 + u() ** 2 * 27, p = spot(d, 1, sag, y, R * .15); egg(m, [p[0] - x, p[1] - y, p[2] - z], d, R, lod); } } }); }
}
/** 一个卵泡：朝 d 鼓出来的半个蛋 */
export function egg(m: Mesh, p: V3, d: V3, R: number, lod: number) { const n = lod > 2 ? 14 : lod > 1 ? 9 : 6, v = lod > 2 ? 8 : lod > 1 ? 5 : 3, A = unit(abs(d[1]) > .9 ? 1 : -d[2], 0, abs(d[1]) > .9 ? 0 : d[0]), B: V3 = [d[1] * A[2] - d[2] * A[1], d[2] * A[0] - d[0] * A[2], d[0] * A[1] - d[1] * A[0]]; sheet(m, Array.from({ length: v + 1 }, (_, j) => Array.from({ length: n }, (_, i): V3 => { const f = -.5 + (j / v) * (PI / 2 + .5), g = i / n * TAU, c = max(.02, cos(f)) * R /* 顶上收成一点的话算不出朝向，会黑一块 */, s = sin(f) * R * 1.3; return [p[0] + (A[0] * cos(g) + B[0] * sin(g)) * c + d[0] * s, p[1] + (A[1] * cos(g) + B[1] * sin(g)) * c + d[1] * s, p[2] + (A[2] * cos(g) + B[2] * sin(g)) * c + d[2] * s]; })), true, j => clamp(.5 + j / v)); }

/** 弹坑里和粗根两边的红色组织。先定好位置，坑里最密，街上沿着根长 */
interface Bit { x: number; z: number; k: 0 | 1 | 2 | 3; s: number; seed: number }
export const BITS: Bit[] = (() => {
  const r = rng(5093), o: Bit[] = [], ok = (x: number, z: number) => hypot(x - WELL.x, z - WELL.z) > 170 && hypot(x - H.x, z - H.z) > H.foot - 40, put = (x: number, z: number, s: number) => { if (!ok(x, z)) return; const q = r(); o.push({ x, z, k: q < .42 ? 0 : q < .7 ? 1 : q < .88 ? 2 : 3, s, seed: floor(r() * 1e6) }); };
  for (let i = 0; i < 1500; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 1.12 * craterR(a); put(CENTER[0] + cos(a) * d, CENTER[1] + sin(a) * d, .55 + r() ** 3 * 1.7); }
  for (const q of ROOTS) for (let i = q.k0; i < q.p.length - 1; i++) { const n = r() < .75 ? 1 : 2; for (let k = 0; k < n; k++) { const a = r() * TAU, d = q.w[i] * .8 + r() * 90; put(q.p[i][0] + cos(a) * d, q.p[i][1] + sin(a) * d, .5 + r() ** 3 * 1.2); } } return o;
})();
export function tissue(e: Era, c: Skin, sag: number) {
  for (const b of BITS) e.items.push({ x: b.x, z: b.z, r: 40 + 70 * b.s, min: b.s > 1.35 ? 1 : 2, small: b.s < .8, build(m, y0, lod, gy) {
    const u = rng(b.seed), Y = (x: number, z: number) => gy(b.x + x, b.z + z) - y0; m.frame(b.x, y0, b.z);
    if (b.k === 0) { const n = 3 + floor(u() * 3); for (let i = 0; i < n; i++) { let a = i / n * TAU + u() * 1.2, x = 0, z = 0; const L = (50 + u() * 70) * b.s, w = (1.6 + u() * 2.6) * b.s, s = lod > 2 ? 13 : 6, P: V3[] = [], W: number[] = []; for (let j = 0; j <= s; j++) { const t = j / s; P.push([x, Y(x, z) + w * .25 * (1 - t), z]); W.push(w * (1 - t * .9)); a += (u() - .5) * 1.1; x += cos(a) * L / s; z += sin(a) * L / s; } flesh(m, i % 2 ? c.hot : c.skin, i); m.limb(P, W, lod > 2 ? 8 : 5, true); } } // 贴地的脉络
    else if (b.k === 1) { flesh(m, c.pod, b.seed, 1); const n = lod > 1 ? 9 : 5; for (let i = 0; i < n; i++) { const a = u() * TAU, d = u() * 20 * b.s, x = cos(a) * d, z = sin(a) * d, R = (2.2 + u() ** 2 * 7) * b.s; egg(m, [x, Y(x, z) + R * .2, z], unit((u() - .5) * .5, 1, (u() - .5) * .5), R, max(1, lod - (R < 4 ? 1 : 0))); } } // 一堆卵泡
    else if (b.k === 2) { const n = 2 + floor(u() * 4); for (let i = 0; i < n; i++) { const a = u() * TAU, d = u() * 12 * b.s, x = cos(a) * d, z = sin(a) * d, h = (14 + u() ** 2 * 46) * b.s * sag, w = (1.8 + u() * 2) * b.s, s = lod > 2 ? 10 : 5, lx = (u() - .5) * h * .5, lz = (u() - .5) * h * .5, P: V3[] = [], W: number[] = []; for (let j = 0; j <= s; j++) { const t = j / s; P.push([x + lx * t * t, Y(x, z) - 1 + h * t, z + lz * t * t]); W.push(w * (1.9 * (1 - t) ** 4 + .75 + 1.5 * smooth(.66, .84, t)) * (j === s ? .12 : 1) * (t > .85 && j < s ? .8 : 1)); } flesh(m, i % 2 ? c.skin : c.hot, i); m.limb(P, W, lod > 2 ? 10 : 6, true); } } // 肉柱，顶上鼓着
    else { const n = 2 + floor(u() * 3); for (let i = 0; i < n; i++) { let a = u() * TAU, el = 1.35; const L = (40 + u() * 60) * b.s * sag, w = (1.6 + u() * 1.6) * b.s, s = lod > 2 ? 16 : 8, P: V3[] = [], W: number[] = []; let x = (u() - .5) * 8, z = (u() - .5) * 8, y = Y(x, z) - 1; const cu = 1.6 + u() * 2.2, tw = (u() - .5) * 2.4; for (let j = 0; j <= s; j++) { const t = j / s; P.push([x, y, z]); W.push(w * (1 - t) ** .7 + .12); x += cos(a) * cos(el) * L / s; z += sin(a) * cos(el) * L / s; y += sin(el) * L / s; el -= cu * t * 2 / s; a += tw / s; } flesh(m, c.hot, i); m.limb(P, W, lod > 2 ? 9 : 5, true); } } // 往上弯的触须
  } });
}
