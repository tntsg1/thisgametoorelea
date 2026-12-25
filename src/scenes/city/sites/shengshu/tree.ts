// 生命之树：不是一棵树，是许多种树扎堆长在一起、互相缠住（1028）；树冠参差不齐，还在长（1029）。
// 推测的：高一百七十来米，十五股树干各是什么树，怎么缠，板根和气根。
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import type { Layer } from '../../styles.ts';
import type { Pen, Site } from '../../north/kit.ts';
import { MC, face, jig, mx, type Mesh, type RGB } from '../haiya1/lib.ts';

export const HIGH = 172;
type V = [number, number, number];
/** 一股树干：a 根在哪个方向，b 根离中心多远，r 根部半径，top 顶高，out 树冠往外伸多少，tw 缠多少圈，flat 冠团的扁度，n 分几枝 */
interface Stem { a: number; b: number; r: number; top: number; out: number; tw: number; bark: RGB; leaf: RGB; lay: Layer; flat: number; n: number; R: number }
const G = MC.olive, pale = mx(MC.concrete, MC.sand, .3, .92), red = mx(MC.rust, MC.soil, .55, .72), dark = mx(MC.soil, MC.graphite, .45, .8), grey = mx(MC.concrete, MC.soil, .4, .78), tan = mx(MC.sand, MC.soil, .5, .8);
const STEMS: Stem[] = [
  { a: .1, b: 0, r: 10.5, top: 172, out: 8, tw: .25, bark: grey, leaf: mx(G, MC.alloy, 0, .98), lay: 'leaf_a', flat: .72, n: 11, R: 9 },
  { a: .5, b: 13, r: 6.2, top: 146, out: 44, tw: .55, bark: pale, leaf: mx(G, MC.straw, .16, 1.1), lay: 'leaf_b', flat: .6, n: 9, R: 8.4 },
  { a: 1.25, b: 14, r: 5.4, top: 158, out: 30, tw: .7, bark: red, leaf: mx(G, MC.graphite, .22, .92), lay: 'leaf_a', flat: .8, n: 8, R: 8 },
  { a: 1.9, b: 15, r: 6.6, top: 121, out: 62, tw: .48, bark: dark, leaf: mx(G, MC.vaultBlue, .1, .96), lay: 'leaf_b', flat: .5, n: 9, R: 8.8 },
  { a: 2.5, b: 12, r: 4.6, top: 139, out: 36, tw: .82, bark: tan, leaf: mx(G, MC.straw, .3, 1.16), lay: 'leaf_a', flat: .7, n: 8, R: 7 },
  { a: 3.05, b: 16, r: 6, top: 112, out: 70, tw: .42, bark: grey, leaf: mx(G, MC.alloy, .05, 1.05), lay: 'leaf_b', flat: .48, n: 9, R: 8.6 },
  { a: 3.6, b: 13, r: 5.2, top: 152, out: 40, tw: .62, bark: red, leaf: mx(G, MC.rust, .2, .98), lay: 'leaf_a', flat: .75, n: 8, R: 7.6 },
  { a: 4.15, b: 15, r: 5.8, top: 128, out: 56, tw: .5, bark: pale, leaf: mx(G, MC.graphite, .15, .98), lay: 'leaf_b', flat: .56, n: 9, R: 8.2 },
  { a: 4.75, b: 12, r: 4.4, top: 163, out: 24, tw: .9, bark: tan, leaf: mx(G, MC.straw, .1, 1.05), lay: 'leaf_a', flat: .85, n: 7, R: 7.4 },
  { a: 5.3, b: 16, r: 6.4, top: 105, out: 66, tw: .4, bark: dark, leaf: mx(G, MC.alloy, .02, .9), lay: 'leaf_b', flat: .5, n: 9, R: 9 },
  { a: 5.85, b: 14, r: 5, top: 134, out: 48, tw: .66, bark: grey, leaf: mx(G, MC.straw, .22, 1.02), lay: 'leaf_a', flat: .62, n: 8, R: 7.8 },
  /* 矮一截的几股，还在往上追 */
  { a: .85, b: 20, r: 3.4, top: 84, out: 50, tw: .5, bark: red, leaf: mx(G, MC.straw, .38, 1.2), lay: 'leaf_b', flat: .6, n: 6, R: 6.4 },
  { a: 2.2, b: 21, r: 3, top: 72, out: 44, tw: .62, bark: pale, leaf: mx(G, MC.rust, .32, 1.05), lay: 'leaf_a', flat: .66, n: 6, R: 5.6 },
  { a: 3.9, b: 21, r: 3.2, top: 92, out: 57, tw: .45, bark: tan, leaf: mx(G, MC.alloy, .04, 1.14), lay: 'leaf_b', flat: .6, n: 6, R: 6.2 },
  { a: 5.6, b: 20, r: 2.8, top: 64, out: 40, tw: .7, bark: dark, leaf: mx(G, MC.vaultBlue, .06, 1.1), lay: 'leaf_a', flat: .7, n: 5, R: 5.4 },
];
/** 一股树干在高度比例 u 处的中心：下半截收拢缠在一起，过了一半往外散开 */
function axis(q: Stem, i: number, u: number): V {
  const y = q.top * u, hug = mix(q.b, q.b * .55, smooth(0, .22, u)), open = smooth(.42, 1, u) ** 1.25 * q.out, w = q.a + q.tw * 6.283 * smooth(0, .75, u) * .5, r = hug + open + 1.6 * noise2(u * 5, i * 3.7, 41);
  return [Math.cos(w) * r + 2.4 * noise2(u * 4, i * 5.1, 42), y, Math.sin(w) * r + 2.4 * noise2(u * 4, i * 7.3, 43)];
}
const thick = (q: Stem, u: number) => q.r * (1 - .78 * u ** .85) * (1 + .55 * smooth(.07, 0, u));

interface Clump { p: V; R: number; q: Stem; s: number }
interface Limb { p: V[]; r: number[]; q: Stem; big: number }
/** 枝和冠团：和远近无关，同一套数据按远近画粗细不同的样子 */
const PLAN: { limbs: Limb[]; clumps: Clump[] } = (() => {
  const limbs: Limb[] = [], clumps: Clump[] = []; STEMS.forEach((q, i) => {
    const r = rng(1028 + i * 17), N = 15; limbs.push({ p: Array.from({ length: N + 1 }, (_, k) => axis(q, i, k / N)), r: Array.from({ length: N + 1 }, (_, k) => thick(q, k / N)), q, big: 3 });
    const tip = axis(q, i, 1); clumps.push({ p: [tip[0], tip[1] - q.R * .25, tip[2]], R: q.R * 1.05, q, s: i }); const [cx, , cz] = axis(q, i, .8), lean = Math.atan2(cz, cx);
    for (let k = 0; k < q.n; k++) {
      const u = mix(.55, .97, (k + r() * .7) / q.n), o = axis(q, i, u), way = (k * 2.4 + r() * .8) % 6.283, w = i ? lean + (way - 3.14) * .72 : way, L = (q.top * .19 + 11) * (1.25 - u * .62) * (.8 + r() * .5), up = .18 + .5 * r() + (u > .85 ? .35 : 0), e = (t: number): V => [o[0] + Math.cos(w + .5 * t * (r0 - .5)) * L * t, o[1] + L * (up * t + .22 * t * t) - L * .1 * Math.sin(t * 3.14), o[2] + Math.sin(w + .5 * t * (r0 - .5)) * L * t], r0 = r();
      const t0 = thick(q, u) * .62; limbs.push({ p: [0, .25, .5, .75, 1].map(e), r: [1, .74, .52, .34, .16].map(v => v * t0), q, big: 2 });
      const m = 4 + (L > 20 ? 1 : 0) + (L > 30 ? 1 : 0); for (let j = 0; j < m; j++) {
        const t = .34 + .66 * (j + 1) / m, c = e(t), side = (j % 2 ? 1 : -1) * (j === m - 1 ? 0 : L * (.16 + .16 * r())), z: V = [c[0] - Math.sin(w) * side, c[1] + 1.5 + 2.5 * r(), c[2] + Math.cos(w) * side], R = q.R * (.5 + .42 * r()) * (j === m - 1 ? 1.05 : .92); clumps.push({ p: z, R, q, s: i * 97 + k * 7 + j });
        if (side) limbs.push({ p: [e(t - .16), [(c[0] + z[0]) / 2, c[1], (c[2] + z[2]) / 2], z], r: [t0 * .3, t0 * .2, .1], q, big: 1 });
      }
    }
  }); return { limbs, clumps };
})();
/** 树冠伸得最远的地方，用来定影子和空地 */
export const SPREAD = Math.max(...PLAN.clumps.map(c => Math.hypot(c.p[0], c.p[2]) + c.R));

/** 冠团的底子：凹凸不平的扁球，暗处用 */
function lump(m: Mesh, x: number, y: number, z: number, R: number, flat: number, n: number, k: number, sd: number): void {
  const f = m.n; for (let j = 0; j <= k; j++) { const b = j / k * Math.PI, sy = Math.cos(b), q = Math.sin(b); for (let i = 0; i <= n; i++) { const a = (i % n) / n * 6.28318 + j * .5 + sd, e = R * (.9 + .5 * noise2((i % n) * 1.7 + sd, j * 1.9 + sd * .37, 12)), nx = Math.cos(a) * q, nz = Math.sin(a) * q; m.v(x + nx * e, y + sy * e * (sy < 0 ? flat * .55 : flat), z + nz * e, nx, sy, nz, i / n * R * 4, j / k * R * 2.4, clamp(.5 + .42 * sy + .12 * (y / HIGH))); } }
  const w = n + 1; for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = f + j * w + i; if (j) m.tri(a, a + 1, a + w); if (j < k - 1) m.tri(a + 1, a + w + 1, a + w); }
}
function leaves(lf: Mesh, c: Clump, n: number, r: () => number): void {
  const [x, y, z] = c.p, fl = c.q.flat; for (let i = 0; i < n; i++) {
    const t = r() * 1.75 - .75, a = r() * 6.283, q = Math.sqrt(Math.max(0, 1 - t * t)), nx = q * Math.cos(a), nz = q * Math.sin(a), k = .72 + .34 * r(), px = x + nx * c.R * k, py = y + t * c.R * k * (t < 0 ? fl * .55 : fl), pz = z + nz * c.R * k, s = 1.25 + .95 * r(), u0 = r(), v0 = r(), b = r() * 6.283, tl = (r() - .5) * 1.3 + Math.max(0, t) ** 2 * 1.1, C = Math.cos(b), S = Math.sin(b), ct = Math.cos(tl), st = Math.sin(tl), l = Math.hypot(nx, t + .4, nz) || 1, N = [nx / l, (t + .4) / l, nz / l], ao = clamp(.6 + t * .36 + .1 * (py / HIGH));
    /* 六边形的小片，每片从贴图上不同的地方取：方片铺满叶子会看出一格格的边 */ const f = lf.n, C6 = 6; for (let h = 0; h < C6; h++) { const o = h / C6 * 6.28318, e = Math.cos(o) * (.86 + .28 * ((h * 5 + i) % 3) / 2), g = Math.sin(o) * (.86 + .28 * ((h * 3 + i) % 4) / 3); lf.v(px + (C * e - S * st * g) * s, py + ct * g * s, pz + (S * e + C * st * g) * s, N[0], N[1], N[2], u0 + e * s * .52, v0 - g * s * .52, ao); } for (let h = 1; h < C6 - 1; h++) lf.tri(f, f + h, f + h + 1);
  }
}
/** 树干、枝条、树冠 */
export function giant(S: Site): void {
  /* 每一股分开登记：近处的网格按块切，一件太大不好收 */
  STEMS.forEach((q, i) => S.put(0, 0, 0, q.out + q.R * 2 + 24, 0, p => {
    const m = p.f(), L = p.lod; for (const b of PLAN.limbs) if (b.q === q && b.big >= 3 - L) { const n = b.big === 3 ? (L > 2 ? 18 : L > 1 ? 13 : 7) : b.big === 2 ? (L > 2 ? 9 : L > 1 ? 7 : 4) : L > 2 ? 6 : 4; m.mat('plain', 'bark', b.big === 3 ? q.bark : jig(q.bark, .94), { seed: i * 9, wear: .5, green: b.big === 3 ? .34 : .2 }); m.limb(L ? b.p : b.p.filter((_, k) => k % 3 === 0), L ? b.r : b.r.filter((_, k) => k % 3 === 0), n); }
    const lf = L > 1 ? p.lf : undefined; if (lf) lf.frame(p.x, p.y, p.z, Math.cos(p.a), Math.sin(p.a));
    for (const c of PLAN.clumps) { if (c.q !== q) continue; const v = .9 + .2 * ((c.s * 7) % 11) / 11, col = jig(q.leaf, v); m.mat('crown', 'grass', lf ? jig(col, .66) : col, { seed: c.s & 255 }); lump(m, c.p[0], c.p[1], c.p[2], c.R * (lf ? .74 : 1.02), c.q.flat, L > 1 ? 8 : L ? 8 : 6, L > 1 ? 5 : L ? 5 : 4, c.s); if (lf) { lf.mat('leaf', q.lay, jig(col, 1.12), { seed: c.s & 255 }); leaves(lf, c, Math.round(c.R * (L > 2 && !m.far ? 11 : 7)), rng(c.s * 31 + 3)); } }
  }));
  S.put(0, 0, 0, 92, 1, p => roots(p)); S.put(0, 0, 0, 80, 2, p => hang(p));
}
/** 板根和铺开的侧根：贴着地面起伏，越往外越细，半路分叉 */
function roots(p: Pen): void {
  const m = p.f(), n = p.lod > 2 ? 10 : p.lod > 1 ? 7 : 4; for (let i = 0; i < 30; i++) {
    const r = rng(i * 53 + 9), q = STEMS[1 + i % (STEMS.length - 1)], w0 = i / 30 * 6.283 + r() * .16, L = 34 + 44 * r(), k = p.lod > 2 ? 26 : p.lod > 1 ? 16 : 6, at = (t: number, dw = 0): V => { const d = 14 + L * t, w = w0 + .36 * noise2(t * 1.7, i * 3.1, 51) + dw, s = Math.cos(w) * d, z = Math.sin(w) * d; return [s, p.h(s, z) + 11 * (1 - smooth(0, .3, t)) ** 1.6 + (.5 + .5 * noise2(t * 7, i, 52)) * (1 - t), z]; }, R = 1.7 + 1.5 * r();
    m.mat('plain', 'bark', jig(q.bark, .86), { seed: i, wear: .6, green: .42 }); m.limb(Array.from({ length: k + 1 }, (_, j) => at(j / k)), Array.from({ length: k + 1 }, (_, j) => R * (1.25 - 1.12 * j / k)), n);
    /* 板根的翅：根的上缘往树干上收，一片薄板 */ if (p.lod > 1) { const A = at(0), B = at(.16), C = at(.34), u: V = [Math.cos(w0) * 9, A[1] + 15 + 9 * r(), Math.sin(w0) * 9], sx = -Math.sin(w0) * .5, sz = Math.cos(w0) * .5; for (const e of [1, -1]) { face(m, [[A[0] + sx * e, A[1] - 1, A[2] + sz * e], [B[0] + sx * e, B[1], B[2] + sz * e], [u[0], u[1], u[2]]], [sx * e * 2, .1, sz * e * 2]); face(m, [[B[0] + sx * e, B[1], B[2] + sz * e], [C[0], C[1] + .4, C[2]], [u[0], u[1], u[2]]], [sx * e * 2, .2, sz * e * 2]); } }
    if (p.lod > 1) for (const e of [-1, 1]) { const t0 = .36 + .3 * r(); const fan = e * (.26 + .3 * r()), K = p.lod > 2 ? 14 : 8; m.limb(Array.from({ length: K + 1 }, (_, j) => at(t0 + j / K * (1 - t0) * .92, fan * (j / K) ** 1.4)), Array.from({ length: K + 1 }, (_, j) => mix(R * .62, .07, j / K)), Math.max(5, n - 3)); }
  }
}
/** 挂下来的气根和藤，枝杈上的蕨丛 */
function hang(p: Pen): void {
  const m = p.f(), r = rng(1029), lf = p.lf, big = PLAN.limbs.filter(b => b.big === 2); if (lf) lf.frame(p.x, p.y, p.z, Math.cos(p.a), Math.sin(p.a));
  for (let i = 0; i < (p.lod > 2 ? 150 : 90); i++) { const b = big[Math.floor(r() * big.length)], k = 1 + Math.floor(r() * 3), a = b.p[k], len = Math.min(a[1] + 1 - p.h(a[0], a[2]), 14 + r() * r() * 90), sw = (r() - .5) * 5, w = .06 + .2 * r() ** 3; m.mat('plain', 'bark', i % 3 ? dark : mx(G, MC.soil, .5, .8), { seed: i, green: .3 }); m.limb([a, [a[0] + sw * .5, a[1] - len * .5, a[2] + sw * .4], [a[0] + sw, a[1] - len, a[2] + sw * .8]], [w, w * .85, w * .6], 4); }
  if (!lf) return; for (let i = 0; i < 64; i++) { const q = STEMS[i % STEMS.length], u = .16 + .5 * r(), c = axis(q, i % STEMS.length, u), w = r() * 6.283, R = thick(q, u); lf.mat('leaf', i % 2 ? 'foliage' : 'leaf_b', jig(mx(G, MC.straw, .1 + .25 * r()), 1.1), { seed: i }); leaves(lf, { p: [c[0] + Math.cos(w) * R, c[1], c[2] + Math.sin(w) * R], R: 1.6 + 1.6 * r(), q, s: i }, 7, r); }
}
