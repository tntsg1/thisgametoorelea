// 建筑记录 → 几何体。lod：0 远（8 公里块）、1 中（2 公里块）、2 近（512 米块）、3 街道（256 米块）。
// 各级都从同一份体块（tiers）出发，只增减细节，轮廓不变。
import { hanzi } from './hanzi.ts';
import { clamp, mix, noise2, rng } from '../../shared/noise.ts';
import { M, type Bld, type RGB } from './city.ts';
import { mega, roots, shards } from './mega.ts';
import type { Mesh } from './mesh.ts';
import { C as MC, mx as blend } from './pal.ts';
import type { P } from './poly.ts';
import { STY, type StyName } from './styles.ts';
import { wet } from './wet.ts';

interface Tier { s: number; t: number; a: number; b: number; y0: number; y1: number; cut?: number; sty?: StyName; roof?: boolean }
const dk = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

export function tiers(b: Bld): Tier[] {
  const r = rng(b.seed * 31 + 7), H = b.h, fh = STY[b.sty].fh, F = (k: number) => Math.max(1, Math.round(H * k / fh)) * fh, A = b.a, B = b.b, t = r();
  switch (b.m) {
    case M.Tower: if (t < .3) return [{ s: 0, t: 0, a: A, b: B, y0: 0, y1: H }];
      if (t < .52) { const y = F(.62 + r() * .22), k = .66 + r() * .16; return [{ s: 0, t: 0, a: A, b: B, y0: 0, y1: y }, { s: A * (r() - .5) * .2, t: 0, a: A * k, b: B * k, y0: y, y1: H }]; }
      if (t < .76) return [{ s: 0, t: 0, a: A, b: B * .66, y0: 0, y1: H }, { s: 0, t: 0, a: A * .64, b: B, y0: 0, y1: F(.94) }]; // 十字平面，四面采光
      return [{ s: 0, t: 0, a: A, b: B, y0: 0, y1: H, cut: Math.min(A, B) * (.2 + r() * .22) }];
    case M.Ell: { const w = B * .42; return [{ s: 0, t: -B + w, a: A, b: w, y0: 0, y1: H }, { s: -A + w, t: w, a: w, b: B - w, y0: 0, y1: F(.8 + r() * .3) }]; }
    default: return [{ s: 0, t: 0, a: A, b: B, y0: 0, y1: H }];
  }
}
const rect = (q: Tier): P[] => { const { s, t, a, b } = q, c = q.cut ?? 0; return c > .5 ? [[s - a + c, t - b], [s + a - c, t - b], [s + a, t - b + c], [s + a, t + b - c], [s + a - c, t + b], [s - a + c, t + b], [s - a, t + b - c], [s - a, t - b + c]] : [[s - a, t - b], [s + a, t - b], [s + a, t + b], [s - a, t + b]]; };

/** 立面材质 */
function skin(m: Mesh, b: Bld, sty: StyName = b.sty) { m.mat(sty, b.mat, b.tint, { seed: b.seed, wear: b.wear, green: b.green, soot: b.soot, lit: b.lit, hive: b.hive }); }
function roofMat(m: Mesh, b: Bld) { m.mat(b.lit > .2 || b.green < .3 ? 'roof' : b.green > .62 ? 'roofGarden' : 'roof', b.roof, b.rtint, { seed: b.seed, wear: b.wear, green: b.green, soot: b.soot, hive: b.hive * .8 }); }

/** far：九公里以外的最远一级，只画分段和一件楼顶 */
/** 场地自带的构件画法，按 Bld.tag 登记：布格拉的霓虹招牌在近处要画出字来 */
export const CUSTOM: Record<string, (m: Mesh, b: Bld, y0: number, lod: number, /** 没取整的细节级别：2.5 是 150 米外的 256 米块 */ fine?: number) => void> = {};
/** 远近几级都由自己画的构件（fab.ts 的工业建筑） */
export const ALL: Record<string, (m: Mesh, b: Bld, y0: number, lod: number, far: boolean) => void> = {};
export function build(m: Mesh, b: Bld, y0: number, lod: number, far = false) {
  const every = b.tag && ALL[b.tag]; if (every) return every(m, b, y0, Math.ceil(lod), far);
  const own = b.tag && lod > 1 && !far ? CUSTOM[b.tag] : undefined; if (own) return own(m, b, y0, Math.ceil(lod), lod);
  const r = rng(b.seed * 131 + 5); m.frame(b.x, y0, b.z, b.ux, b.uz, b.lean, b.dir); const AO = clamp(.84 - b.h / 1500, .46, .84); m.aoLo = AO; // 楼越高街谷越暗
  if (b.fallen) return fallen(m, b, y0, lod, r);
  switch (b.m) {
    case M.Rubble: return mound(m, b, lod, b.h, 1, r); case M.House: house(m, b, lod, r); if (lod && b.tag?.startsWith('wet')) wet(m, b, { s: 0, t: 0, a: b.a, b: b.b }, b.h, lod, rng(b.seed * 17 + 3)); return; case M.Shed: return shed(m, b, lod, r); case M.Chimney: return chimney(m, b, lod); case M.Tank: return tank(m, b, lod);
    case M.Custom: return;
  }
  const top = b.h * b.keep; if (b.hive > .12 && lod > 0) roots(m, b, lod);
  if (b.m === M.Mega || b.m === M.Tower && b.h > 150) mega(m, b, lod, r, AO, broken, far); else {
  const T = tiers(b); if (b.tag?.startsWith('wet') && lod && !far) for (const q of T) if (q.y0 <= 0) wet(m, b, q, top, lod, rng(b.seed * 17 + 3));
  T.forEach((q, i) => {
    const base = q.y0 > 0 ? q.y0 : -2.5; if (q.y0 >= top) return; // 向下埋 2.5 米，坡地上不悬空
    if (b.keep < 1 && q.y1 > top - (q.a + q.b) * .5) return broken(m, b, q, top, lod, r, base);
    const p = rect(lod ? q : { ...q, cut: 0 }), bare = lod < 2, par = bare || b.m === M.Frame ? 0 : b.h > 200 ? 1.6 : 1.05, y1 = q.y1; skin(m, b);
    for (let k = 0; k < p.length; k++) { const a = p[k], c = p[(k + 1) % p.length]; m.wall(a[0], a[1], c[0], c[1], base, y1 + par, { v0: base, ao0: mix(AO, 1, Math.max(0, base) / b.h), ao1: mix(AO, 1, y1 / b.h) }); }
    if (par) { m.mat('plain', b.mat, dk(b.tint, .96), { seed: b.seed, wear: b.wear, green: b.green * .6, hive: b.hive }); for (let k = 0; k < p.length; k++) { const a = p[k], c = p[(k + 1) % p.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]), T = m.far ? 0 : .32 /* 女儿墙的厚度，250 米外不到一个像素 */, nx = (c[1] - a[1]) / L * T, nz = -(c[0] - a[0]) / L * T; m.wall(c[0] - nx, c[1] - nz, a[0] - nx, a[1] - nz, y1 - .02, y1 + par, { u1: L, ao0: .7 }); if (T) m.quad([[a[0], y1 + par, a[1]], [a[0] - nx, y1 + par, a[1] - nz], [c[0] - nx, y1 + par, c[1] - nz], [c[0], y1 + par, c[1]]], [0, 1, 0], [[0, 0], [0, .3], [L, .3], [L, 0]]); } }
    roofMat(m, b); m.cap(p, y1); if (lod >= 2) roofKit(m, b, q, y1, lod, r); if (lod >= 2 && i === 0) { facadeKit(m, b, q, lod, r, base); if (lod > 2 && b.lit > .05 && !q.cut) entrance(m, b, q, y0, lod < 3); }
  }); }
  if (lod >= 1 && b.keep < .7 && b.h > 14) { const k = Math.min(14, (b.h - top) * .05 + 2.5); m.frame(b.x, y0, b.z, b.ux, b.uz); mound(m, b, lod, k, 1.18 + .1 * (1 - b.keep), r); }
}

/** 上部坍塌：平面分格，每格按断裂面取层数，内侧断口露出楼板和梁柱 */
function broken(m: Mesh, b: Bld, q: Tier, top: number, lod: number, r: () => number, base: number) {
  const near = lod > 2.6; // 150 米以内。再远的块，手指粗的钢筋和半米的碎块不到一个像素，不画
  const S = STY[b.sty], fh = S.fh, cs = lod === 0 ? 1e9 : lod === 1 ? 17 : b.h > 250 ? (lod > 2 ? 12 : 15) : 7.5, nx = clamp(Math.round(q.a * 2 / cs), lod ? 2 : 1, lod > 1 ? 7 : 4), nz = clamp(Math.round(q.b * 2 / cs), lod ? 2 : 1, lod > 1 ? 7 : 4), dx = q.a * 2 / nx, dz = q.b * 2 / nz, cd = Math.cos(b.dir), sd = Math.sin(b.dir), slope = Math.min(b.h * .22, (q.a + q.b) * (1.1 + (b.seed % 7) * .22));
  const H = (i: number, j: number) => { if (i < 0 || j < 0 || i >= nx || j >= nz) return base; const s = -1 + (i + .5) * 2 / nx, t = -1 + (j + .5) * 2 / nz, e = (s * cd + t * sd) * .5, n = noise2(s * 1.7 + b.seed, t * 1.7, 3) * .5 + (lod ? noise2(s * 4 + b.seed, t * 4, 4) * .3 : 0), y = top + slope * (e + n - .12); return clamp(Math.round(clamp(y, base + fh, q.y1) / fh) * fh, base + .5, q.y1); };
  const sec: StyName = b.h > 380 ? 'sectionBig' : 'section', U = Math.max(1, Math.round(q.a * 2 / S.bay)) * S.bay, V = Math.max(1, Math.round(q.b * 2 / S.bay)) * S.bay, ao = (y: number) => mix(m.aoLo, 1, clamp(y / b.h));
  const secMat = () => m.mat(sec, 'concrete_worn', dk(b.tint, .8), { seed: b.seed, wear: 1, green: b.green, soot: b.soot, hive: b.hive });
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const h = H(i, j), s0 = q.s - q.a + i * dx, t0 = q.t - q.b + j * dz, s1 = s0 + dx, t1 = t0 + dz;
    for (const [di, dj, a0, b0, a1, b1, u0, u1] of [[0, -1, s0, t0, s1, t0, (nx - i - 1) / nx * U, (nx - i) / nx * U], [1, 0, s1, t0, s1, t1, (nz - j - 1) / nz * V, (nz - j) / nz * V], [0, 1, s1, t1, s0, t1, i / nx * U, (i + 1) / nx * U], [-1, 0, s0, t1, s0, t0, j / nz * V, (j + 1) / nz * V]] as number[][]) {
      const out = i + di < 0 || j + dj < 0 || i + di >= nx || j + dj >= nz, o = H(i + di, j + dj); if (o >= h) continue; if (out) skin(m, b); else secMat();
      m.wall(a0, b0, a1, b1, out ? base : o, h, { u0: out ? u0 : 0, u1: out ? u1 : Math.max(1, Math.round(Math.hypot(a1 - a0, b1 - b0) / STY[sec].bay)) * STY[sec].bay, v0: out ? base : o, ao0: ao(out ? base : o) * (out ? 1 : .7), ao1: ao(h) });
    }
    const full = h >= q.y1 - .1; if (full) roofMat(m, b); else m.mat('plain', b.seed & 1 ? 'rubble' : 'concrete_worn', dk(b.tint, .78), { seed: b.seed + i * 3 + j, wear: 1, green: b.green * .9, soot: b.soot, hive: b.hive }); m.flat(s0, t0, s1, t1, h, full ? 1 : .9);
    if (lod >= 2 && !full && i * j % 2 === b.seed % 2 && (lod > 2 || (i + j) % 3 === 0)) debris(m, b, s0, t0, s1, t1, h, lod, r);
    if (lod > 0 && !full && b.h > 90 && (i === 0 || i === nx - 1) && (j === 0 || j === nz - 1)) shards(m, b, (s0 + s1) / 2, (t0 + t1) / 2, dx / 2, dz / 2, h, i * 7 + j, lod);
    if (lod >= 2) for (const [di, dj, x, z, ux, uz, l] of [[0, -1, (s0 + s1) / 2, t0, 1, 0, dx], [1, 0, s1, (t0 + t1) / 2, 0, 1, dz], [0, 1, (s0 + s1) / 2, t1, 1, 0, dx], [-1, 0, s0, (t0 + t1) / 2, 0, 1, dz]]) { // 断开的楼板悬在缺口外，层层长短不一，边上挂着钢筋和管线
      const o = H(i + di, j + dj); if (i + di < 0 || j + dj < 0 || i + di >= nx || j + dj >= nz || o >= h - fh) continue; const n = Math.min(near ? 10 : lod > 2 ? 7 : b.h > 250 ? 3 : 5, Math.floor((h - o) / fh)); for (let k = 0; k < n; k++) { const y = h - k * fh, e = r(), w = l * (.2 + .3 * r()), d = .6 + e * e * (b.h > 250 ? 6.5 : 3.6), off = (r() - .5) * (l - w * 2), px = x + ux * off + di * d / 2, pz = z + uz * off + dj * d / 2; m.mat('plain', 'concrete_worn', blend(b.tint, MC.concrete, .6, .9), { seed: b.seed + k, wear: 1, soot: b.soot, green: b.green * .5 }); m.frameBox(px, y - .55, pz, ux || 0, uz || 0, w, .5, d / 2, true);
        if (near && k < 6) { m.mat('plain', 'rust', MC.rust, { wear: 1 }); for (let c = 0; c < 3; c++) { const q = (r() - .5) * 2 * w, a = x + ux * (off + q) + di * d, g = z + uz * (off + q) + dj * d, v = .5 + r() * 1.6; m.bar([a, y - .3, g], [a + di * v + (r() - .5), y - .3 - v * r() * 1.3, g + dj * v + (r() - .5)], .05); } }
        if (k % 4 === 1 && e > .4) { m.mat('metal', 'rust', blend(MC.graphite, MC.rust, .5), { wear: 1 }); const q = (r() - .5) * l * .8, a = x + ux * q, g = z + uz * q; m.limb([[a - di, y - 1.2, g - dj], [a + di * (d * .7), y - 1.4, g + dj * (d * .7)], [a + di * (d + 1.4), y - 3 - 4 * r(), g + dj * (d + 1.4)]], [.16, .15, .14], 5); } } }
  }
}
/** 斜放的薄板：中心 c，两个半边向量 U、V，厚 h */
function plate(m: Mesh, c: number[], U: number[], V: number[], h: number) {
  let n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]]; const l = Math.hypot(n[0], n[1], n[2]) || 1, g = n[1] < 0 ? -1 : 1; n = n.map(v => v / l * g); const P = (i: number, j: number, k: number) => [0, 1, 2].map(q => c[q] + U[q] * i + V[q] * j + n[q] * h * k), a = Math.hypot(U[0], U[1], U[2]) * 2, d = Math.hypot(V[0], V[1], V[2]) * 2;
  m.quad([P(-1, -1, .5), P(1, -1, .5), P(1, 1, .5), P(-1, 1, .5)], n, [[0, 0], [a, 0], [a, d], [0, d]]); m.quad([P(-1, -1, -.5), P(1, -1, -.5), P(1, 1, -.5), P(-1, 1, -.5)], n.map(v => -v), [[0, 0], [a, 0], [a, d], [0, d]], .6);
  for (const [i0, j0, i1, j1, N, w] of [[-1, -1, 1, -1, V.map(v => -v / d * 2), a], [1, -1, 1, 1, U.map(v => v / a * 2), d], [1, 1, -1, 1, V.map(v => v / d * 2), a], [-1, 1, -1, -1, U.map(v => -v / a * 2), d]] as [number, number, number, number, number[], number][]) m.quad([P(i0, j0, -.5), P(i1, j1, -.5), P(i1, j1, .5), P(i0, j0, .5)], N, [[0, 0], [w, 0], [w, h], [0, h]], .8);
}
/** 残墙：一段墙从高到低断成几级，断口上挑着钢筋 */
function stub(m: Mesh, b: Bld, s: number, y: number, t: number, dx: number, dz: number, L: number, h: number, lod: number, r: () => number, inner: boolean) {
  const near = lod > 2.6, n = near ? 3 : 2, w = L / n; if (inner) m.mat('plain', 'plaster', blend(blend(MC.ceramic, MC.canvas, .4 * r() + .2), MC.concrete, .35, .86), { seed: b.seed + 1, wear: 1, green: b.green * .4, soot: b.soot }); else m.mat('plain', b.mat, dk(b.tint, .92), { seed: b.seed, wear: 1, green: b.green * .6, soot: b.soot });
  for (let i = 0; i < n; i++) { const q = h * Math.max(.12, 1 - i / n * (.75 + .3 * r()) - .15 * r()), u = (i + .5) * w; m.frameBox(s + dx * u, y - .1, t + dz * u, dx, dz, w / 2, q + .1, inner ? .09 : .16); }
  if (near) { m.mat('plain', 'rust', MC.rust, { wear: 1 }); for (let i = 0; i < 2; i++) { const u = r() * L * .6, q = h * (1 - u / L); m.bar([s + dx * u, y + q - .3, t + dz * u], [s + dx * u + (r() - .5) * .7, y + q + .5 + r() * .8, t + dz * u + (r() - .5) * .7], .025); } }
}
/** 断口上的残墙、塌下来的楼板、碎块、露出的钢筋 */
function debris(m: Mesh, b: Bld, s0: number, t0: number, s1: number, t1: number, y: number, lod: number, r: () => number) {
  const w = s1 - s0, d = t1 - t0, fh = Math.min(3.4, STY[b.sty].fh) - .3; for (let k = 0; k < (lod > 2 ? 2 : 1); k++) { const along = r() < .5, edge = k === 0, L = (along ? w : d) * (.4 + .45 * r()), f = r() < .5 ? 1 : -1, e = edge ? (r() < .5 ? .02 : .98) : .25 + .5 * r(), s = along ? (f > 0 ? s0 : s1) : mix(s0, s1, e), t = along ? mix(t0, t1, e) : (f > 0 ? t0 : t1); stub(m, b, s, y, t, along ? f : 0, along ? 0 : f, L, fh * (.5 + .5 * r()), lod, r, !edge); }
  m.mat('plain', 'concrete_worn', blend(b.tint, MC.concrete, .6, .86), { seed: b.seed + 5, wear: 1, green: b.green * .4, soot: b.soot, hive: b.hive });
  for (let k = 0; k < (lod > 2 ? 3 : 1); k++) { const a = r() * 6.283, A = Math.min(w * .3, 1 + r() * 1.7), c = Math.min(d * .3, .7 + r() * 1.2), tl = .12 + r() * .5, C = Math.cos(a), S = Math.sin(a); plate(m, [mix(s0 + A, s1 - A, r()), y + A * Math.sin(tl) + .1, mix(t0 + A, t1 - A, r())], [C * A * Math.cos(tl), A * Math.sin(tl), S * A * Math.cos(tl)], [-S * c, 0, C * c], .18); }
  if (lod > 2.6) { m.mat('plain', 'rubble', dk(b.tint, .85), { seed: b.seed, wear: 1, soot: b.soot }); for (let k = 0; k < 7; k++) { const s = mix(s0 + .5, s1 - .5, r()), t = mix(t0 + .5, t1 - .5, r()), L = .15 + r() * r() * .7; m.bar([s, y + L * .3, t], [s + (r() - .5) * L * 2, y + L * (.3 + r() * .5), t + (r() - .5) * L * 2], L * .5, L * .32); }
    m.mat('plain', 'rust', MC.rust, { wear: 1 }); for (let k = 0; k < 4; k++) { const s = mix(s0, s1, r()), t = r() < .5 ? t0 : t1, a = (r() - .5) * 1.1; m.bar([s, y - .1, t], [s + a, y + .6 + r() * 1.3, t + (r() - .5) * 1.2], .025); } }
}
/** 瓦砾堆 */
function mound(m: Mesh, b: Bld, lod: number, h: number, k: number, r: () => number) {
  const n = lod > 1 ? 12 : 7, rings = lod > 1 ? 4 : 2, f = m.n; m.mat('plain', 'rubble', b.m === M.Rubble ? b.tint : dk(b.tint, .82), { seed: b.seed, wear: 1, green: b.green * .85, soot: b.soot * .5, hive: b.hive });
  for (let i = 0; i <= rings; i++) for (let j = 0; j < n; j++) { const a = j / n * 6.28318, q = 1 - i / rings, c = Math.cos(a), d = Math.sin(a), sq = 1 / Math.max(Math.abs(c), Math.abs(d)) * .5 + .5, e = i === 0 ? 1 : .8 + .4 * noise2(c * 2 + b.seed, d * 2 + i * 3, 5), s = c * b.a * k * q * sq * e, t = d * b.b * k * q * sq * e, y = i === 0 ? -1 : h * (1 - q * q) * (.75 + .5 * noise2(c * 3 + i * 5, d * 3 + b.seed, 6)); m.v(s, y, t, c * .45, .8, d * .45, s, -t, i ? .95 : .7); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < n; j++) { const a = f + i * n + j, c = f + i * n + (j + 1) % n; m.tri(a, a + n, c + n); m.tri(a, c + n, c); }
  if (lod > 1) { m.mat('plain', 'concrete_worn', dk(b.tint, .95), { seed: b.seed, wear: 1, green: b.green * .4 }); const c = lod > 2 ? 22 : 7; for (let i = 0; i < c; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * k * 1.05, s = Math.cos(a) * b.a * q, t = Math.sin(a) * b.b * q, y = h * Math.max(0, 1 - q * q) * .7, L = .8 + r() * 4; m.bar([s, y - .3, t], [s + (r() - .5) * L * 2, y + r() * 2.4 - .2, t + (r() - .5) * L * 2], .5 + r() * 1.8, .25 + r() * .3); } }
}
/** 整体倒伏：断成几截横在地上 */
function fallen(m: Mesh, b: Bld, y0: number, lod: number, r: () => number) {
  const dirs = [[b.ux, b.uz, b.a, b.b], [-b.ux, -b.uz, b.a, b.b], [-b.uz, b.ux, b.b, b.a], [b.uz, -b.ux, b.b, b.a]], [dx, dz, half, side] = dirs.reduce((p, q) => q[0] * Math.cos(b.dir) + q[1] * Math.sin(b.dir) > p[0] * Math.cos(b.dir) + p[1] * Math.sin(b.dir) ? q : p), S = STY[b.sty], n = b.h > 100 ? 3 : 2; let y = 0;
  for (let k = 0; k < n; k++) { const L = Math.round(b.h / n * (.8 + r() * .3) / S.fh) * S.fh, yaw = (r() - .5) * .16 * k, pit = (r() - .3) * .07, c = Math.cos(yaw), s = Math.sin(yaw), ex = dx * c - dz * s, ez = dz * c + dx * s, cp = Math.cos(pit), sp = Math.sin(pit), Y = [ex * cp, sp, ez * cp], X = [-ez, 0, ex], Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]], q = half + y + (k ? 2 + r() * 4 : 0), sink = half * (.75 + r() * .15), o = [b.x + dx * q, y0 + sink - Math.max(0, -sp * L), b.z + dz * q];
    m.axes(o, X, Y, Z); m.aoLo = .8; skin(m, b); for (const [a0, b0, a1, b1] of [[-side, -half, side, -half], [side, -half, side, half], [side, half, -side, half], [-side, half, -side, -half]]) m.wall(a0, b0, a1, b1, 0, L, { v0: y, ao0: .85, ao1: .95 });
m.mat(b.h > 200 ? 'sectionBig' : 'section', 'concrete_worn', blend(b.tint, MC.concrete, .5, .86), { seed: b.seed + k, wear: 1, soot: b.soot * .5, green: b.green }); if (lod) { m.flat(-side, -half, side, half, L, .95); m.flat(-side, -half, side, half, 0, .85, true); if (lod > 1) torn(m, b, side, half, L, lod, r); } y += L + 1; }
  if (lod) { m.frame(b.x + dx * b.h * .3, y0, b.z + dz * b.h * .3, dx, dz); mound(m, { ...b, a: b.h * .42, b: side * 1.25 }, lod, 3.2, 1, r); }
}
/** 倒楼断开的两端：外墙、隔墙和楼板长短不一地伸出来，地上散着碎块。局部坐标 y 沿楼高 */
export function torn(m: Mesh, b: Bld, side: number, half: number, L: number, lod: number, r: () => number) {
  const S = STY[b.sty], bay = Math.max(3.4, S.bay), cap = lod > 2 ? 7 : 4, nx = clamp(Math.round(side * 2 / bay), 2, cap), nz = clamp(Math.round(half * 2 / bay), 2, cap), big = b.h > 200 ? 2 : 1, c = blend(b.tint, MC.concrete, .5, .92);
  for (const [y, g] of [[0, -1], [L, 1]]) { const wall = (s: number, t: number, w: number, d: number, e: number) => { if (g > 0) m.box(s, y - .1, t, w, y + e, d); else m.box(s, y - e, t, w, y + .1, d, { bottom: true }); };
    for (let i = 0; i <= nx; i++) { const out = i === 0 || i === nx, s = -side + i / nx * side * 2; for (let j = 0; j < nz; j++) { if (r() < (out ? .08 : .22)) continue; m.mat('plain', out ? b.mat : 'plaster', out ? dk(b.tint, .94) : blend(MC.ceramic, MC.concrete, .5, .86), { seed: b.seed + i, wear: 1, soot: b.soot, green: b.green * .4 }); wall(s, -half + (j + .5) / nz * half * 2, (out ? .16 : .1) * big, half / nz * (.7 + .3 * r()), (.3 + r() * r() * 2.6) * big); } }
    for (let j = 0; j <= nz; j++) { const out = j === 0 || j === nz, t = -half + j / nz * half * 2; for (let i = 0; i < nx; i++) { if (r() < (out ? .08 : .25)) continue; m.mat('plain', out ? b.mat : 'plaster', out ? dk(b.tint, .94) : blend(MC.ceramic, MC.concrete, .5, .8), { seed: b.seed + j, wear: 1, soot: b.soot, green: b.green * .4 }); wall(-side + (i + .5) / nx * side * 2, t, side / nx * (.7 + .3 * r()), (out ? .16 : .1) * big, (.3 + r() * r() * 2.4) * big); } }
    m.mat('plain', 'concrete_worn', c, { seed: b.seed, wear: 1 }); for (let i = 0; i <= nx; i += 2) for (let j = 0; j <= nz; j += 2) wall(-side + i / nx * side * 2, -half + j / nz * half * 2, .32 * big, .32 * big, (.8 + r() * 2.6) * big);
    if (lod > 2) { m.mat('plain', 'rust', MC.rust, { wear: 1 }); for (let i = 0; i < 26; i++) { const s = (r() * 2 - 1) * side, t = (r() * 2 - 1) * half; m.bar([s, y, t], [s + (r() - .5) * .8, y + g * (.8 + r() * 1.7), t + (r() - .5) * .8], .03); } } }
}
/** 一扇真的门：门框、门扇、台阶、雨篷、门灯。(s, t) 是墙面上的点，(dx, dz) 沿墙走，外侧在右手边。半宽 a、高 h */
function door(m: Mesh, b: Bld, s: number, t: number, dx: number, dz: number, a: number, h: number, o: { c: RGB; metal?: boolean; canopy?: number; lamp?: boolean; sill?: number; posts?: boolean; /** 150 米以外：只画门扇、雨棚和灯 */ far?: boolean }) {
  const nx = dz, nz = -dx, at = (u: number, d: number): [number, number] => [s + dx * u + nx * d, t + dz * u + nz * d], bx = (u: number, d: number, y: number, w: number, hh: number, dd: number, under = false) => { const [p, q] = at(u, d); m.frameBox(p, y, q, dx, dz, w, hh, dd, under); }, y = o.sill ?? .16;
  if (!o.far) { m.mat('plain', 'concrete_worn', dk(MC.concrete, .92), { seed: b.seed, wear: .7, green: b.green * .5 }); if (y > 0) { bx(0, a > 1.5 ? .7 : .5, -.9, a + .25, .9 + y, a > 1.5 ? .75 : .5); if (y > .3) bx(0, a > 1.5 ? 1.7 : 1.2, -.9, a + .25, .9 + y / 2, .28); }
  m.mat('plain', 'plaster', blend(MC.ceramic, b.tint, .45), { seed: b.seed, wear: b.wear }); for (const e of [-1, 1]) bx(e * (a + .08), .02, y, .08, h + .14, .09); bx(0, .02, y + h, a, .14, .09); }
  m.mat('plain', o.metal ? 'corrugated' : 'bark', o.c, { seed: b.seed + 3, wear: .45 }); if (o.far) { const g = [at(-a, .06), at(a, .06)]; m.wall(g[0][0], g[0][1], g[1][0], g[1][1], y, y + h); } else { bx(0, 0, y, a, h, .05); m.mat('plain', 'rust', dk(o.c, .62), { wear: .5 }); const n = Math.max(1, Math.min(2, Math.round(a / .55))); for (let i = 1; i < n * 2; i++) { const u = -a + a * i / n, g = [at(u - .018, .064), at(u + .018, .064)]; m.wall(g[0][0], g[0][1], g[1][0], g[1][1], y, y + h); } if (a < 1.5) { bx(0, .06, y + h * .47, a * .92, .05, .008); m.mat('metal', 'rust', MC.alloy, { wear: .3 }); bx(a * .7, .08, y + 1, .02, .16, .04); } }
  if (o.canopy) { m.mat('plain', 'concrete_worn', dk(blend(b.tint, MC.concrete, .5), .9), { seed: b.seed, wear: .7 }); bx(0, o.canopy / 2, y + h + .3, a + .45, .12, o.canopy / 2, !o.far); if (!o.far) m.mat('metal', 'rust', MC.graphite, { wear: .7 }); if (!o.far) for (const e of [-1, 1]) { const [p, q] = at(e * (a + .35), o.posts ? o.canopy - .12 : .05), [u, v] = at(e * (a + .35), o.canopy - .12); if (o.posts) m.bar([p, -.4, q], [p, y + h + .3, q], .14); else m.bar([p, y + h - .25, q], [u, y + h + .3, v], .045); } }
  if (o.lamp) { m.mat('lamp', 'concrete', [1, .86, .62], { lit: b.lit }); bx(0, .16, y + h + (o.canopy ? .18 : .22), .09, .1, .07, true); }
}
const DOORS: RGB[] = [blend(MC.rust, MC.soil, .5, .8), blend(MC.olive, MC.graphite, .3, .9), blend(MC.vaultBlue, MC.alloy, .5, .85), blend(MC.soil, MC.canvas, .3, .8), blend(MC.graphite, MC.alloy, .4, .9)];
/** 有人住的楼近看要有门：长的两面各一处，大楼用双扇门带门廊柱 */
function entrance(m: Mesh, b: Bld, q: Tier, y0: number, far: boolean) {
  if (b.m === M.Frame) return; const S = STY[b.sty], big = q.a > 13 && b.h > 9, c = DOORS[b.seed % 5], shack = b.sty === 'shack', h = shack ? 1.9 : 2.1; m.frame(b.x, y0, b.z, b.ux, b.uz);
  for (const e of [-1, 1]) { const L = q.a * 2, bay = L / Math.max(1, Math.round(L / S.bay)), n = Math.max(1, Math.round(L / (S.k === 1 && b.h > 7 ? 22 : 40))), back = e > 0 && b.seed % 3 === 0; if (back && !big || e > 0 && b.tag === 'shop') continue; // 'shop'：正面是另外画的店堂，不要门洞
    for (let i = 0; i < n; i++) { const w = big && e < 0 ? .95 : .48, u = clampTo(Math.round(((i + .5) / n * L) / bay) * bay, w + .5, L - w - .5) - q.a; door(m, b, q.s + u * -e, q.t + e * q.b, -e, 0, w, big ? 2.4 : h, { c, metal: b.sty === 'panel' || b.seed % 4 === 0, canopy: shack ? 0 : big && e < 0 ? 2.2 : b.seed % 5 ? .9 : 0, posts: big && e < 0, lamp: b.lit > .3 && (e < 0 || b.seed % 2 > 0), sill: shack ? .05 : big ? .45 : .16, far }); } }
}
const clampTo = (v: number, a: number, b: number) => b < a ? (a + b) / 2 : Math.max(a, Math.min(b, v));
function house(m: Mesh, b: Bld, lod: number, r: () => number) {
  const h = b.h, rh = b.b * (.62 + r() * .2), e = .45; skin(m, b); m.wall(-b.a, -b.b, b.a, -b.b, -1.5, h, { v0: -1.5 }); m.wall(b.a, -b.b, b.a, b.b, -1.5, h, { v0: -1.5 }); m.wall(b.a, b.b, -b.a, b.b, -1.5, h, { v0: -1.5 }); m.wall(-b.a, b.b, -b.a, -b.b, -1.5, h, { v0: -1.5 });
  m.mat('plain', b.mat, b.tint, { seed: b.seed, wear: b.wear }); for (const s of [1, -1]) { const i = m.v(s * b.a, h, -b.b * s, s, 0, 0, 0, 0), j = m.v(s * b.a, h, b.b * s, s, 0, 0, b.b * 2, 0), k = m.v(s * b.a, h + rh, 0, s, 0, 0, b.b, rh); m.tri(i, k, j); }
  m.mat('plain', b.roof, b.rtint, { seed: b.seed, wear: b.wear, green: b.green * .7 }); const L = Math.hypot(b.b + e, rh), ny = (b.b + e) / L, nz = rh / L, A = b.a + e, B = b.b + e, dy = rh * e / b.b; m.quad([[-A, h - dy, -B], [-A, h + rh, 0], [A, h + rh, 0], [A, h - dy, -B]], [0, ny, -nz], [[0, 0], [0, L], [A * 2, L], [A * 2, 0]]); m.quad([[A, h - dy, B], [A, h + rh, 0], [-A, h + rh, 0], [-A, h - dy, B]], [0, ny, nz], [[0, 0], [0, L], [A * 2, L], [A * 2, 0]]);
  if (lod > 1) { m.mat('plain', 'brick', blend(MC.rust, MC.concrete, .35), { seed: b.seed }); if (r() < .6) m.box(b.a * (r() - .5), h + rh * .3, b.b * .3, .4, h + rh + 1, .4); if (r() < .5) { m.mat('plain', 'corrugated', blend(MC.alloy, MC.graphite, .4), { wear: .7 }); m.box(b.a * .4, 0, -b.b - 1, b.a * .3, 2.3, 1); } }
  if (lod > 2) { // 檐沟、落水管、封檐板
    m.mat('metal', 'rust', blend(MC.alloy, MC.graphite, .3), { seed: b.seed, wear: .6 }); const Y = h - dy - .03, Q = b.b + e + .06; for (const k of [-1, 1]) { m.bar([-b.a - e, Y, k * Q], [b.a + e, Y, k * Q], .13, .1); const x = b.a - .12, z = k * (b.b + .09); m.bar([x, Y - .05, k * Q], [x, Y - .45, z], .07); m.bar([x, Y - .45, z], [x, 0, z], .08); }
    m.mat('plain', 'bark', blend(MC.soil, MC.concrete, .35, .95), { seed: b.seed, wear: .7 }); for (const x of [-1, 1]) for (const k of [-1, 1]) m.bar([x * (b.a + e), h - dy, k * (b.b + e)], [x * (b.a + e), h + rh, 0], .05, .18);
    if (b.lit > .05) { const c = DOORS[b.seed % 5], u = b.a > 5 ? b.a * .5 : 0, one = { c, canopy: b.seed % 5 ? .9 : 0, sill: .16 }; door(m, b, -u * (b.seed % 2 ? 1 : -1), -b.b, 1, 0, .48, 2.1, { ...one, lamp: b.lit > .3 }); if (b.seed % 3) door(m, b, u * .6, b.b, -1, 0, .48, 2.1, one); if (h > 5) for (const k of [-1, 1]) if (r() < .5) { m.mat('plain', 'bark', dk(MC.soil, .9), { wear: .7 }); const x = b.a * (.2 + r() * .4) * (r() < .5 ? -1 : 1); m.box(x, 2.85, k * (b.b + .5), 1.1, 2.97, .5, { bottom: true }); for (const o of [-1.08, -.54, 0, .54, 1.08]) m.bar([x + o, 2.97, k * (b.b + .97)], [x + o, 3.85, k * (b.b + .97)], .04); m.bar([x - 1.1, 3.88, k * (b.b + .97)], [x + 1.1, 3.88, k * (b.b + .97)], .06); } }
  }
}
function shed(m: Mesh, b: Bld, lod: number, r: () => number) {
  const h = b.h, saw = b.a > 26 && b.seed % 3 === 0, cut = b.keep < 1 ? b.keep : 1; skin(m, b, 'shed'); for (const [a0, b0, a1, b1] of [[-b.a, -b.b, b.a, -b.b], [b.a, -b.b, b.a, b.b], [b.a, b.b, -b.a, b.b], [-b.a, b.b, -b.a, -b.b]]) m.wall(a0, b0, a1, b1, -1.5, h, { v0: -1.5, u1: Math.hypot(a1 - a0, b1 - b0) });
  const roof = () => m.mat('plain', b.roof, b.rtint, { seed: b.seed, wear: b.wear, green: b.green * .5, soot: b.soot }); roof();
  if (saw) { const n = Math.max(2, Math.round(b.a / 5)), d = b.a * 2 / n; for (let i = 0; i < n; i++) { const s = -b.a + i * d, y = h + d * .42, L = Math.hypot(d, d * .42); if (r() > cut + .25) continue; roof(); m.quad([[s, h, b.b], [s + d, y, b.b], [s + d, y, -b.b], [s, h, -b.b]], [-.39, .92, 0], [[0, 0], [L, 0], [L, b.b * 2], [0, b.b * 2]]); m.mat('plant', 'corrugated', b.tint, { seed: b.seed, wear: b.wear }); m.wall(s + d, -b.b, s + d, b.b, h, y, { v0: 1.2, u1: b.b * 2 }); if (lod > 0) { roof(); for (const q of [1, -1]) { const i0 = m.v(s, h, q * b.b, 0, 0, q, 0, 0), i1 = m.v(s + d, h, q * b.b, 0, 0, q, d, 0), i2 = m.v(s + d, y, q * b.b, 0, 0, q, d, 3); if (q > 0) m.tri(i0, i1, i2); else m.tri(i0, i2, i1); } } } }
  else { const rh = Math.min(7, b.b * .2), n = lod > 1 ? Math.max(1, Math.round(b.a / 9)) : 1, d = b.a * 2 / n, L = Math.hypot(b.b, rh), ny = b.b / L, nz = rh / L; for (let i = 0; i < n; i++) { const s = -b.a + i * d; for (const q of [-1, 1]) { if (lod > 1 && r() > cut + .3) { continue; } roof(); m.quad(q < 0 ? [[s, h, -b.b], [s, h + rh, 0], [s + d, h + rh, 0], [s + d, h, -b.b]] : [[s + d, h, b.b], [s + d, h + rh, 0], [s, h + rh, 0], [s, h, b.b]], [0, ny, q * nz], [[s, 0], [s, L], [s + d, L], [s + d, 0]]); } }
    for (const s of [1, -1]) { const i = m.v(s * b.a, h, -b.b * s, s, 0, 0, 0, h), j = m.v(s * b.a, h, b.b * s, s, 0, 0, b.b * 2, h), k = m.v(s * b.a, h + rh, 0, s, 0, 0, b.b, h + rh); m.tri(i, k, j); }
    if (lod > 1) { m.mat('plain', 'corrugated', dk(b.rtint, .8), { wear: b.wear }); for (let i = 0; i < b.a / 7; i++) m.box(-b.a + (i + .5) * 14 * (b.a / Math.ceil(b.a / 7)) / 7, h + rh - .3, 0, 1.6, h + rh + 1.3, .9); } }
  if (lod > 1) { m.mat('plain', 'rust', blend(MC.rust, MC.alloy, .4, .85), { wear: .9 }); const n = Math.round(b.a / 6); for (let i = 0; i <= n; i++) for (const q of [1, -1]) m.box(-b.a + i * b.a * 2 / n, -1, q * (b.b + .15), .18, h, .16, { top: false }); }
  // 进出货的大门、人员小门、墙上的排风扇、电缆桥架：每 24 米一组
  if (lod > 1 && b.lit > .05 && b.keep > .8) {
    const n = Math.max(1, Math.round(b.a / 13)), H = Math.min(4.4, h * .72), W = Math.min(2.1, b.a * .3); for (const e of [-1, 1]) { if (e > 0 && b.seed % 7 === 0) continue; for (let i = 0; i < n; i++) { const u = (-b.a + (i + .5) * 2 * b.a / n) * -e; door(m, b, u, e * b.b, -e, 0, W, H, { c: blend(MC.alloy, i % 2 ? MC.rust : MC.vaultBlue, .3, .85), metal: true, sill: .06, canopy: lod > 2 ? 1.6 : 0, lamp: b.lit > .3, far: m.far }); if (lod < 3) continue;
      door(m, b, u + (W + 1.6) * -e, e * b.b, -e, 0, .48, 2.1, { c: DOORS[b.seed % 5], metal: true, sill: .12 }); m.mat('plain', 'rust', blend(MC.graphite, MC.alloy, .35), { wear: .7 }); const x = u - (W + 1.7) * -e; if (h > 6) { m.box(x, h * .66, e * (b.b + .12), .62, h * .66 + 1.24, .14, { bottom: true }); m.mat('metal', 'rust', dk(MC.graphite, .5), { wear: .4 }); for (let k = 0; k < 4; k++) m.bar([x - .5, h * .66 + .22 + k * .27, e * (b.b + .28)], [x + .5, h * .66 + .22 + k * .27, e * (b.b + .28)], .03, .14); } }
      if (lod > 2) { m.mat('metal', 'rust', blend(MC.alloy, MC.graphite, .4), { wear: .7 }); m.bar([-b.a + .3, h * .56, e * (b.b + .22)], [b.a - .3, h * .56, e * (b.b + .22)], .24, .1); m.bar([b.a - .5, h * .56, e * (b.b + .2)], [b.a - .5, 0, e * (b.b + .2)], .12); } }
    if (lod > 2) { m.mat('plain', 'rust', dk(b.rtint, .85), { wear: .7 }); for (const x of [-1, 1]) m.bar([x * (b.a + .35), 0, b.b * .55], [x * (b.a + .35), h + 1, b.b * .55], .06); for (let y = .4; y < h + .8; y += .32) m.bar([b.a + .35, y, b.b * .55 - .22], [b.a + .35, y, b.b * .55 + .22], .03); m.bar([b.a + .35, 0, b.b * .55 - .22], [b.a + .35, h + 1.1, b.b * .55 - .22], .045); m.bar([b.a + .35, 0, b.b * .55 + .22], [b.a + .35, h + 1.1, b.b * .55 + .22], .045); }
  }
}
function chimney(m: Mesh, b: Bld, lod: number) { const n = lod > 1 ? 16 : lod ? 9 : 5, H = b.h * b.keep, k = 1 - .42 * b.keep; skin(m, b, 'plain'); m.tube(0, -1.5, 0, b.a, H, b.a * k, n, false); m.mat('plain', 'concrete_worn', blend(MC.graphite, MC.fleshDark, .3, .5)); m.tube(0, H - .1, 0, b.a * k * .82, H, b.a * k * .8, n, true); if (lod > 1) { m.mat('plain', 'rust', blend(MC.rust, MC.alloy, .3), { wear: 1 }); for (let y = 12; y < H - 2; y += 14) { const q = b.a * (1 - .42 * y / b.h) + .12; m.tube(0, y, 0, q, y + .5, q, n, true); } const X = (y: number) => b.a * (1 - (1 - k) * y / H) + .16; if (lod < 3) m.bar([X(0), 0, 0], [X(H), H, 0], .06, .4); else { for (const e of [-.2, .2]) m.bar([X(0), 0, e], [X(H), H, e], .05); for (let y = .6; y < H; y += .45) m.bar([X(y), y, -.2], [X(y), y, .2], .03); } } }
function tank(m: Mesh, b: Bld, lod: number) { const n = lod > 1 ? 22 : 10; skin(m, b, 'plain'); m.tube(0, -1, 0, b.a, b.h, b.a, n, false); m.tube(0, b.h, 0, b.a, b.h + b.a * .22, .2, n, false); if (lod > 1) { m.mat('plain', 'rust', dk(b.tint, .6), { wear: 1 }); for (const y of [b.h * .33, b.h * .66, b.h]) m.tube(0, y - .15, 0, b.a + .12, y + .15, b.a + .12, n, true); m.bar([b.a + .5, 0, 0], [b.a + .5, b.h + 1, 0], .6, .15); } }

/** 屋顶：楼梯间、机房、水箱、冷却塔、管线、天线 */
function roofKit(m: Mesh, b: Bld, q: Tier, y: number, lod: number, r: () => number) {
  if (b.tag === 'crest') return; // 楼顶另有构件
  if (b.tag === 'jushi') { // 住户在屋顶上自己加盖的铁皮棚、油布棚、煤炉烟囱和储水桶
    const n = q.a * q.b < 40 ? 1 : 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const w = Math.min(q.a * .5, 1.8 + r() * 2.6), d = Math.min(q.b * .5, 1.5 + r() * 2), s = q.s + (r() * 2 - 1) * (q.a - w - .3), t = q.t + (r() * 2 - 1) * (q.b - d - .3), h = 2.2 + r() * 1.5, k = r(); m.mat(k < .6 ? 'shack' : 'plain', k < .45 ? 'corrugated' : k < .7 ? 'rust' : 'plaster', k < .45 ? blend(MC.alloy, MC.graphite, .15 + .4 * r()) : k < .7 ? blend(MC.rust, MC.graphite, .3 * r() + .1) : blend(MC.canvas, MC.concrete, r() * .6), { seed: b.seed + i, wear: .85, lit: b.lit }); m.box(s, y, t, w, y + h, d); m.mat('plain', k > .7 ? 'plaster' : 'corrugated', k > .85 ? blend(MC.vaultBlue, MC.graphite, .3) : k > .7 ? blend(MC.olive, MC.graphite, .3) : blend(MC.alloy, MC.graphite, .1 + .45 * r()), { seed: b.seed + i, wear: .9 }); m.quad([[s - w - .3, y + h + .05, t + d + .3], [s + w + .3, y + h + .05, t + d + .3], [s + w + .3, y + h + .75, t - d - .3], [s - w - .3, y + h + .75, t - d - .3]], [0, .97, .2], [[0, 0], [w * 2, 0], [w * 2, d * 2], [0, d * 2]]); if (lod > 2 || i === 0 && !m.far) { m.mat('plain', 'rust', blend(MC.graphite, MC.rust, .35), { wear: 1 }); m.bar([s + w * .7, y + h, t], [s + w * .7, y + h + 1.6 + r() * 1.6, t], .2); } }
  }
  if (b.m === M.Frame || q.a * q.b < 26) return; const big = q.a * q.b > 420, a = q.a - 2, c = q.b - 1.6; if (a < 2 || c < 1.6) return;
  m.mat('plain', b.mat, dk(b.tint, .93), { seed: b.seed, wear: b.wear, green: b.green * .4, soot: b.soot, hive: b.hive * .7 }); const units = b.m === M.Slab ? Math.max(1, Math.round(q.a / 14)) : 1;
  for (let i = 0; i < units; i++) { const s = q.s + (units === 1 ? (r() - .5) * a * .6 : (i - (units - 1) / 2) * q.a * 2 / units), w = big ? 4 + r() * 4 : 1.9, d = big ? 3.5 + r() * 3 : Math.min(2.4, c), h = big ? 4 + r() * 5 : 2.8; m.box(s, y, q.t + (big ? (r() - .5) * c * .5 : c * .3), w, y + h, d); }
  const n = Math.min(lod > 2 ? 14 : m.far && !big ? 3 : 5, Math.round(q.a * q.b / (big ? 130 : 45))); for (let i = 0; i < n; i++) { const s = q.s + (r() - .5) * 2 * a, t = q.t + (r() - .5) * 2 * c, k = r();
    if (k < .3) { m.mat('plain', 'rust', blend(MC.alloy, MC.concrete, .3), { seed: i, wear: .85 }); m.tube(s, y + .5, t, big ? 1.8 : .85, y + (big ? 4 : 2.2), big ? 1.8 : .85, lod > 2 ? 12 : m.far ? 5 : 7); }
    else if (k < .75) { m.mat('plain', 'corrugated', blend(MC.alloy, MC.ceramic, .3), { seed: i, wear: .7 }); const w = big ? 1.4 + r() * 1.6 : .7 + r() * .5; m.box(s, y, t, w, y + (big ? 2 : 1.1), w * .7); }
    else if (lod > 2) { m.mat('plain', 'rust', blend(MC.rust, MC.alloy, .4, .85), { wear: 1 }); m.bar([s, y + .35, t], [s + (r() - .5) * a, y + .35, t], .22); m.bar([s, y, t], [s, y + 3 + r() * 4, t], .07); } }
}
/** 开着的店铺：有厚度的招牌箱和压边、条纹布雨棚、门框和台阶、卷起来的卷帘、侧挂的灯箱。从 (s,t) 起沿 (dx,dz) 宽 k 米，朝外是 (dz,−dx) */
function front(m: Mesh, b: Bld, s: number, t: number, dx: number, dz: number, k: number, y: number, c: RGB, r: () => number, /** 150 米以外：雨棚不分条，门框、支杆不画 */ far: boolean) {
  const nx = dz, nz = -dx, at = (u: number, h: number, d: number) => [s + dx * u + nx * d, h, t + dz * u + nz * d], bar = blend(MC.graphite, MC.alloy, .35), q = r(), seed = Math.floor(r() * 255);
  if (!far) { m.mat('plain', 'concrete', bar, { wear: .7 }); m.frameBox(s + dx * k / 2 + nx * .1, y - .06, t + dz * k / 2 + nz * .1, dx, dz, k / 2 + .06, 1.12, .13, true); } m.mat('sign', 'rust', c, { seed, wear: b.wear * .7, lit: b.lit }); m.quad([at(k, y, .25), at(0, y, .25), at(0, y + 1, .25), at(k, y + 1, .25)], [nx, 0, nz], [[0, 0], [k, 0], [k, 1], [0, 1]]);
  const door = 1 + r() * Math.max(0, k - 2.2); m.mat('plain', 'bark', blend(c, MC.graphite, .45), { seed, wear: .7 }); if (!far) { for (const u of [door - .55, door + .55]) m.bar(at(u, -.1, .06), at(u, 2.35, .06), .11); m.bar(at(door - .6, 2.35, .06), at(door + .6, 2.35, .06), .13); } m.quad([at(door + .5, 0, .05), at(door - .5, 0, .05), at(door - .5, 2.3, .05), at(door + .5, 2.3, .05)], [nx, 0, nz], [[0, 0], [1, 0], [1, 2.3], [0, 2.3]]); if (!far) { m.mat('plain', 'concrete_worn', blend(MC.concrete, MC.sand, .3, .85), { wear: .9 }); m.frameBox(s + dx * door + nx * .5, -.3, t + dz * door + nz * .5, dx, dz, .8, .44, .45); }
  if (q < .5) { const n = far ? 1 : Math.max(3, Math.round(k / .55)), w = k / n, d = 1.35, y0 = y - .7, y1 = y - .08; for (let i = 0; i < n; i++) { m.mat('plain', 'plaster', far ? blend(c, blend(MC.ceramic, MC.canvas, .25), .5) : i % 2 ? c : blend(MC.ceramic, MC.canvas, .25), { seed, wear: .6 }); const a = i * w, e = a + w, p = [at(e, y0, d), at(a, y0, d), at(a, y1, .1), at(e, y1, .1)]; m.quad(p, [nx * .4, .9, nz * .4], [[0, 0], [w, 0], [w, d], [0, d]]); m.quad([p[3], p[2], p[1], p[0]], [-nx * .4, -.9, -nz * .4], [[0, 0], [w, 0], [w, d], [0, d]]); m.quad([at(e, y0 - .22, d), at(a, y0 - .22, d), at(a, y0, d), at(e, y0, d)], [nx, 0, nz], [[0, 0], [w, 0], [w, .2], [0, .2]]); } if (!far) m.mat('metal', 'rust', bar, { wear: .7 }); if (!far) for (const u of [.08, k - .08]) m.bar(at(u, y0, d), at(u, y0 - .05, .05), .04); }
  else if (q < .7) { m.mat('plain', 'corrugated', blend(MC.alloy, MC.concrete, .4, .9), { seed, wear: .8 }); const a = door < k / 2 ? door + .8 : .3, e = door < k / 2 ? k - .3 : door - .8; if (e - a > .8) m.quad([at(e, .2, .07), at(a, .2, .07), at(a, y - .1, .07), at(e, y - .1, .07)], [nx, 0, nz], [[0, 0], [e - a, 0], [e - a, 3], [0, 3]]); }
  if (r() < .35) { const u = k - .1, h = y + 1.3; m.mat('sign', 'rust', blend(MC.vaultBlue, c, r()), { seed: seed + 3, wear: b.wear * .7, lit: b.lit }); for (const e of [-1, 1]) { const f = (d: number, v: number) => { const p = at(u, h + v, d); return [p[0] + dx * e * .08, p[1], p[2] + dz * e * .08]; }; m.quad(e > 0 ? [f(1, 0), f(.2, 0), f(.2, 2.2), f(1, 2.2)] : [f(.2, 0), f(1, 0), f(1, 2.2), f(.2, 2.2)], [dx * e, 0, dz * e], [[0, 0], [.8, 0], [.8, 2.2], [0, 2.2]]); } if (far) return; m.mat('metal', 'rust', bar, { wear: .7 }); for (const v of [.3, 1.9]) m.bar(at(u, h + v, 0), at(u, h + v, .25), .05); m.bar(at(u, h - .03, .2), at(u, h - .03, 1), .16); m.bar(at(u, h + 2.23, .2), at(u, h + 2.23, 1), .16); m.bar(at(u, h, 1), at(u, h + 2.2, 1), .16); }
}
/** 全息光的颜色：青、品红、琥珀、绿、白、紫（420、421 写五颜六色） */
export const NEON: RGB[] = [[.25, .86, 1], [1, .28, .62], [1, .66, .2], [.36, 1, .58], [.86, .94, 1], [.62, .42, 1], [1, .36, .22], [.3, .55, 1]];
const SHOPS = ['食品', '药品', '服装', '酒馆', '茶馆', '商店', '旅店', '面馆', '啤酒', '书店', '金店', '车行', '影院', '电影', '客房', '海鲜', '证券', '生物科技', '茶', '酒', '超市', '体育', '烟酒', '酒店'];
/** 理想城的店面：整排落地玻璃上面一道薄雨篷，篷边一条细光带；每家一块发光字的招牌、一扇凹进去的门，有的侧挂竖屏。坐标系已经转到这面墙上：s 沿墙，t 朝外。y 是雨篷的高度；near：0 是 250 米外，1 是 150 米外，2 是跟前 */
export function arcade(m: Mesh, b: Bld, L: number, y: number, r: () => number, near: number, canopy = true) {
  const dark = blend(MC.graphite, MC.alloy, .18), glow = (c: RGB, lit: number) => m.mat('glow', 'concrete', c, { lit }), one = () => NEON[Math.floor(r() * NEON.length)];
  if (canopy) { m.mat('metal', 'concrete', dark, { seed: b.seed, wear: .05 }); m.box(L / 2, y, 1.3, L / 2 - .4, y + .2, 1.3, { bottom: true }); } const zs = canopy ? 2.5 : .3; m.mat('lamp', 'concrete', [.78, .88, 1], { lit: .8 }); m.box(L / 2, y - .05, canopy ? 1.9 : .2, L / 2 - 1, y, .1, { bottom: true });
  for (let u = .8; u < L - 4.8;) {
    const k = Math.min(5 + r() * 7, L - .8 - u), c = one(), d = one(), q = u + k / 2, w = SHOPS[Math.floor(r() * SHOPS.length)], h = Math.min(1.3, .8 + r() * .5, k / w.length / 1.3), W = w.length * h * 1.18; glow(c, .8);
    if (!near) m.box(q, y + .55, zs, W * .42, y + .55 + h * .5, .04); else { hanzi(m, w, q - W / 2, y + .5, zs, h, { d: .07, w: h * .11, flat: near < 2 }); if (r() < .5) m.box(q, y + .3, zs, Math.min(k * .44, W * .75), y + .35, .03); }
    if (near > 1) { m.mat('metal', 'concrete', dark, { wear: .05 }); for (const e of [u, u + k]) m.box(e, 0, .16, .13, y, .16); const o = u + 1.3 + r() * (k - 2.6); m.box(o, 0, .1, 1.1, 2.9, .1); glow(d, .5); m.box(o, 2.7, .22, .95, 2.77, .03); m.mat('curtain', 'concrete', [.04, .05, .06], { wear: .05, lit: b.lit }); m.box(o, .04, .2, .9, 2.62, .02); }
    if (canopy && r() < .34) { const t = SHOPS[Math.floor(r() * SHOPS.length)], g = .75 + r() * .5, H = t.length * g * 1.18 + .5, v = y + 1.9 + r() * 2.5; m.mat('metal', 'concrete', dark, { wear: .05 }); m.box(u, v, 1, .09, v + H, g * .62, { bottom: true }); glow(d, .75); if (near) { const back = m.sub(u, v, 1, 0, 1); for (const f of [false, true]) hanzi(m, t, f ? g / 2 : -g / 2, H - .25 - g, f ? -.13 : .13, g, { d: .05, w: g * .1, down: true, back: f, flat: near < 2 }); back(); } else m.box(u, v + .3, 1, .11, v + H - .3, g * .3); }
    u += k + .3;
  }
}
/** 旧墙上的修补：颜色对不上的抹灰，窗下的水迹 */
function mend(m: Mesh, b: Bld, s0: number, t0: number, dx: number, dz: number, L: number, r: () => number) {
  const nx = dz, nz = -dx, n = Math.floor(b.wear * L / 5 + r()), H = Math.min(b.h, 24); for (let i = 0; i < n; i++) { const u = r() * (L - 2.4), low = r() < .5, y = low ? .05 : r() * (H - 3), w = .7 + r() * 1.7, h = low ? .5 + r() * 1.1 : .5 + r() * 1.6, d = .012 + i * .003, p = [[0, .1], [.18, 0], [.85, .06], [1, .3], [.92, .9], [.6, 1], [.12, .86]]; const k = r(); m.mat('plain', k < .6 ? 'concrete_worn' : 'plaster', k < .35 ? blend(b.tint, MC.concrete, .55, .8) : k < .7 ? dk(b.tint, .72 + r() * .16) : blend(b.tint, MC.canvas, .4, .92), { seed: b.seed + i, wear: .9 }); const q = p.map(([e, v]) => [s0 + dx * (u + e * w) + nx * d, y + v * h, t0 + dz * (u + e * w) + nz * d]); for (const j of [1, 3, 5]) { const f = [q[Math.min(6, j + 2)], q[j + 1], q[j], q[0]]; m.quad(f, [nx, 0, nz], [[0, 0], [w, 0], [w, h], [0, h]]); } }
}
/** 立面附加：阳台、空调外机、落水管、雨棚和招牌、楼梯间凸出 */
function facadeKit(m: Mesh, b: Bld, q: Tier, lod: number, r: () => number, base: number) {
  const S = STY[b.sty], sides: [number, number, number, number, number][] = [[q.s - q.a, q.t - q.b, q.s + q.a, q.t - q.b, q.a * 2], [q.s + q.a, q.t + q.b, q.s - q.a, q.t + q.b, q.a * 2], [q.s + q.a, q.t - q.b, q.s + q.a, q.t + q.b, q.b * 2], [q.s - q.a, q.t + q.b, q.s - q.a, q.t - q.b, q.b * 2]];
  const resi = b.sty.startsWith('flat') || b.sty === 'panel' || b.sty === 'slumflat', n = Math.floor(b.h / S.fh);
  if (resi && !q.cut) { // 阳台成列，南北两面
    const e = 1.25, every = 2 + b.seed % 2; for (let k = 0; k < 2; k++) { if (k && b.seed % 5 > 2) break; const [s0, t0, s1, t1, L] = sides[k], nb = Math.max(1, Math.round(L / S.bay)), w = L / nb, dx = (s1 - s0) / L, dz = (t1 - t0) / L, nx = dz, nz = -dx; for (let i = b.seed % every; i < nb; i += every) { const u = i * w + .12, v = (i + 1) * w - .12, a = [s0 + dx * u, t0 + dz * u], c = [s0 + dx * v, t0 + dz * v], y1 = (n - (r() < .1 ? 1 : 0)) * S.fh - .1, y0 = S.fh * (b.sty === 'panel' ? 1 : 1); if (y1 <= y0) continue;
      m.mat('balc', b.mat, dk(b.tint, 1.03), { seed: b.seed + i * 7, wear: b.wear, green: b.green, soot: b.soot, lit: b.lit, hive: b.hive }); const A = [a[0] + nx * e, a[1] + nz * e], C = [c[0] + nx * e, c[1] + nz * e]; m.wall(a[0], a[1], A[0], A[1], y0, y1, { u1: e }); m.wall(A[0], A[1], C[0], C[1], y0, y1, { u1: STY.balc.bay }); m.wall(C[0], C[1], c[0], c[1], y0, y1, { u1: e }); m.mat('plain', 'concrete_worn', dk(b.tint, .9), { wear: 1 }); m.quad([[A[0], y1, A[1]], [a[0], y1, a[1]], [c[0], y1, c[1]], [C[0], y1, C[1]]], [0, 1, 0], [[0, 0], [0, e], [w, e], [w, 0]]); } } }
  if (b.m === M.Slab && lod > 1) { const u = Math.max(1, Math.round(q.a / 14)); m.mat('stair', b.mat, dk(b.tint, .97), { seed: b.seed, wear: b.wear, green: b.green, soot: b.soot, lit: b.lit, hive: b.hive }); for (let i = 0; i < u; i++) { const s = q.s + (i - (u - 1) / 2) * q.a * 2 / u; m.wall(s + 1.5, q.t + q.b + 1.1, s - 1.5, q.t + q.b + 1.1, base, b.h + 2.4, { u1: 3, v0: base }); m.wall(s + 1.5, q.t + q.b - .1, s + 1.5, q.t + q.b + 1.1, base, b.h + 2.4, { u1: 1.2, v0: base }); m.wall(s - 1.5, q.t + q.b + 1.1, s - 1.5, q.t + q.b - .1, base, b.h + 2.4, { u1: 1.2, v0: base }); m.flat(s - 1.5, q.t + q.b - .1, s + 1.5, q.t + q.b + 1.1, b.h + 2.4); } }
  if (b.tag === 'shops') { for (const [s0, t0, s1, t1, L] of sides) if (L > 9) { const back = m.sub(s1, 0, t1, (s0 - s1) / L, (t0 - t1) / L); arcade(m, b, L, 4.6, r, lod > 2.8 ? 2 : lod > 2 ? 1 : 0); back(); } return; }
  if (lod <= 2) return;
  for (const [s0, t0, s1, t1, L] of sides) { const dx = (s1 - s0) / L, dz = (t1 - t0) / L, nx = dz, nz = -dx, nb = Math.max(1, Math.round(L / S.bay)), w = L / nb; 
    if (S.k === 1 && b.h < 140) { const ac = blend(MC.ceramic, MC.concrete, .35), dk0 = blend(MC.graphite, MC.alloy, .3); const top = Math.min(n, 26); for (let f = 1; f < top; f++) for (let i = 0; i < nb; i++) if (r() < (resi ? .13 : .05)) { const u = (i + .82) * w, y = f * S.fh + .2; m.mat('plain', 'concrete', ac, { wear: .9, seed: b.seed + f * 7 + i }); /* 空调外机：贴墙的背面和里面看不见，只画露在外面的三面和顶 */ const c = (a: number, e: number): [number, number] => [s0 + dx * (u + a) + nx * e, t0 + dz * (u + a) + nz * e], q = [c(-.42, .02), c(-.42, .56), c(.42, .56), c(.42, .02)]; for (let k = lod < 3 ? 1 : 0; k < (lod < 3 ? 2 : 3); k++) m.wall(q[k][0], q[k][1], q[k + 1][0], q[k + 1][1], y, y + .62, { u1: .7, v0: 0, ao0: .85 }); m.quad([q[0], q[3], q[2], q[1]].map(v => [v[0], y + .62, v[1]]), [0, 1, 0], [[0, 0], [.84, 0], [.84, .54], [0, .54]]); if (lod < 3) continue; m.mat('plain', 'concrete', dk0, { wear: .5 }); const g = [c(-.35, .575), c(.15, .575)]; m.wall(g[0][0], g[0][1], g[1][0], g[1][1], y + .08, y + .54, { u1: .5, v0: 0 }); } }
    if (r() < .8) { m.mat('plain', 'concrete', blend(MC.concrete, blend(MC.alloy, MC.rust, .35), .5, .8), { wear: 1, seed: b.seed }); for (const u of [w * .02 + .2, L - .3]) m.bar([s0 + dx * u + nx * .12, 0, t0 + dz * u + nz * .12], [s0 + dx * u + nx * .12, Math.min(b.h, 120), t0 + dz * u + nz * .12], .075); }
    if (b.lit > .3 && b.wear > .3 && b.h < 60 && !q.cut && b.mat !== 'corrugated' && b.tag !== 'jushi') mend(m, b, s0, t0, dx, dz, L, r);
    if (S.gf > 0 && L > 9 && b.tag !== 'civic' && b.tag !== 'shop') { let u = 1; while (u < L - 4) { const k = 3 + r() * 5; if (u + k > L - .5) break; if (r() < .62) { const y = S.gf - .75, c: RGB = r() < .5 ? blend(MC.rust, MC.hazard, r() * .3) : r() < .5 ? blend(MC.vaultBlue, MC.graphite, .5) : blend(MC.canvas, MC.rust, .3, 1.1); m.mat('sign', 'rust', c, { seed: Math.floor(r() * 255), wear: b.wear, lit: b.lit }); const tilt = r() < .25 ? .5 : 0; if (b.lit > .3) front(m, b, s0 + dx * u, t0 + dz * u, dx, dz, k, y, c, r, lod < 3); else m.quad([[s0 + dx * (u + k) + nx * .22, y - tilt, t0 + dz * (u + k) + nz * .22], [s0 + dx * u + nx * .22, y, t0 + dz * u + nz * .22], [s0 + dx * u + nx * .22, y + 1, t0 + dz * u + nz * .22], [s0 + dx * (u + k) + nx * .22, y + 1 - tilt, t0 + dz * (u + k) + nz * .22]], [nx, 0, nz], [[0, 0], [k, 0], [k, 1], [0, 1]]); if (b.lit <= .3 && r() < .4) { m.mat('plain', 'corrugated', blend(MC.rust, MC.canvas, r()), { wear: 1 }); const d = 1.3; m.quad([[s0 + dx * (u + k) + nx * d, y - .75, t0 + dz * (u + k) + nz * d], [s0 + dx * u + nx * d, y - .75, t0 + dz * u + nz * d], [s0 + dx * u, y - .1, t0 + dz * u], [s0 + dx * (u + k), y - .1, t0 + dz * (u + k)]], [nx * .45, .89, nz * .45], [[0, 0], [k, 0], [k, d], [0, d]]); } } u += k + .4 + r() * 2; } }
  }
}
