// 锦河市各片的房子。城没挨过核弹，楼大多还站着，窗户全空（561、574、587）；高楼区一栋栋立着，外面是一片片四五层的水泥盒子（559）。
// 街坊由引擎切，这里只管每个街坊里盖什么。楼的样子、层数是推测。
import { clamp, noise2, smooth } from '../../../../shared/noise.ts';
import { M, PAL, Use, add, filled, fit, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { areaOf, inside, obb, rectIn } from '../../poly.ts';
import { C as MC, mx } from '../../pal.ts';
import { wn } from '../../site.ts';
import { STY, type Layer, type StyName } from '../../styles.ts';
import { expAt, hash, hubAt, outAt, railAt, ward } from './plan.ts';

type F = { x: number; z: number; ux: number; uz: number; a: number; b: number };
const barred = (f: F): boolean => { const R = Math.max(f.a, f.b); if (expAt(f.x, f.z) > R + 20 && railAt(f.x, f.z) > R + 14) return false; for (const [u, v] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) { const x = f.x + f.ux * u * f.a - f.uz * v * f.b, z = f.z + f.uz * u * f.a + f.ux * v * f.b; if (expAt(x, z) < 20 || railAt(x, z) < 15) return true; } return false; };
const put = (c: Ctx, f: F, fl: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined => barred(f) ? undefined : add(c, f, o.h ?? Math.max(1, Math.round(fl)) * STY[sty].fh, m, sty, o);

// ───────── 外墙 ─────────
interface Look { s: StyName; m: Layer; p: RGB[]; w: number }
/** 清水混凝土、水刷石、褪了色的涂料 */
const RAW: RGB[] = [mx(MC.concrete, MC.ceramic, .3), mx(MC.concrete, MC.ceramic, .12), mx(MC.concrete, MC.graphite, .16), mx(MC.concrete, MC.canvas, .3), mx(MC.concrete, MC.olive, .1)], PALE: RGB[] = [mx(MC.ceramic, MC.concrete, .4), mx(MC.ceramic, MC.canvas, .35), mx(MC.ceramic, MC.concrete, .62)], WASH: RGB[] = [mx(MC.canvas, MC.concrete, .4), mx(MC.sand, MC.concrete, .45), mx(MC.rust, MC.concrete, .78), mx(MC.vaultBlue, MC.concrete, .84), mx(MC.olive, MC.ceramic, .74)], RED: RGB[] = [mx(MC.rust, MC.concrete, .46), mx(MC.rust, MC.graphite, .3)], DARK: RGB[] = [mx(MC.graphite, MC.concrete, .5), mx(MC.graphite, MC.concrete, .36)];
const LOOK = {
  high: [{ s: 'gridE', m: 'concrete', p: RAW, w: 2 }, { s: 'officeE', m: 'concrete_worn', p: RAW, w: 2 }, { s: 'ribbonE', m: 'concrete', p: PALE, w: 1.5 }, { s: 'shaftE', m: 'concrete_panel', p: PALE, w: 1.5 }, { s: 'shaftE', m: 'concrete', p: DARK, w: .9 }, { s: 'gridE', m: 'concrete_panel', p: DARK, w: .7 }],
  mid: [{ s: 'officeE', m: 'concrete_worn', p: RAW, w: 2 }, { s: 'flatE', m: 'plaster', p: WASH, w: 1.5 }, { s: 'ribbonE', m: 'concrete', p: PALE, w: 1 }, { s: 'shopE', m: 'concrete_worn', p: RAW, w: 1.2 }],
  box: [{ s: 'flatOldE', m: 'concrete_worn', p: RAW, w: 4 }, { s: 'flatOldE', m: 'plaster', p: PALE, w: 1.5 }, { s: 'flatE', m: 'concrete_worn', p: RAW, w: 1.6 }, { s: 'shopE', m: 'concrete_worn', p: RAW, w: 1.2 }, { s: 'flatOldE', m: 'plaster', p: WASH, w: 1 }, { s: 'flatOldE', m: 'brick', p: RED, w: .35 }],
  row: [{ s: 'flatOldE', m: 'concrete_worn', p: RAW, w: 3 }, { s: 'flatE', m: 'plaster', p: PALE, w: 1.4 }, { s: 'flatOldE', m: 'plaster', p: WASH, w: 1 }],
  tall: [{ s: 'flatE', m: 'concrete_worn', p: RAW, w: 2 }, { s: 'flatE', m: 'concrete_panel', p: PALE, w: 1.6 }, { s: 'flatE', m: 'plaster', p: WASH, w: 1 }],
} satisfies Record<string, Look[]>;
const wall = (r: () => number, k: keyof typeof LOOK): Look => { const a: Look[] = LOOK[k]; let s = 0; for (const q of a) s += q.w; let t = r() * s; for (const q of a) if ((t -= q.w) <= 0) return q; return a[0]; };
/** 一片街区一个底色：有的发黄，有的发黑，有的偏白 */
const tone = (c: Ctx, p: RGB[], k = .08): RGB => { const [x, z] = c.bl.c, a = wn(x, z, 1500, 73), b = wn(x, z, 640, 74), q = jit(c.r, pick(c.r, p), k), v = 1 + .2 * a + .1 * b; return [clamp(q[0] * v * (1 + .05 * b)), clamp(q[1] * v), clamp(q[2] * v * (1 - .07 * b))]; };
/** 窗户全空：磨损给够，草从窗台和屋顶长出来 */ const old = (c: Ctx, o: Partial<Bld> = {}): Partial<Bld> => ({ wear: .66 + c.r() * .3, green: clamp(c.bl.wild * .62 + (c.r() - .5) * .3, 0, .62), ...o });

// ───────── 各种街坊 ─────────
/** 高楼区：越靠中心越高，一栋一栋分得开；裙房连着街面，夹着老的水泥盒子 */
function hub(c: Ctx): void {
  const { r, bl } = c, { h: H, k: k0 } = hubAt(bl.c[0], bl.c[1]); if (r() > .5 + k0 * .9) return mid(c); for (const q of lots(bl.lot, 1900 + r() * 1700 + k0 * 1500, 6 + r() * 8, r)) {
    const f = fit(q, 38, 26, .9); if (!f || f.b < 7) continue; const k = clamp(hubAt(f.x, f.z).k), t = r(), u = r(), h = Math.min(H.h * .52, 14 + 20 * u + k ** .8 * H.h * (.12 + .46 * u ** 5)) /* 大多几十米，零星几栋一百多米，把正中的塔让出来 */, L = wall(r, h > 56 ? 'high' : 'mid'), o = old(c, { mat: L.m, tint: tone(c, L.p) });
    if (h > 58 && f.b > 12) { if (r() < .62) put(c, f, 0, M.Podium, 'podiumE', { ...o, h: 5.6 * (2 + Math.floor(r() * 2)), keep: 1, lean: 0, fallen: false }); const g = { ...f, a: Math.min(f.a * .76, 15 + h * .055), b: Math.min(f.b * .82, 13 + h * .04) }; if (g.a > g.b * 1.7) g.a = g.b * 1.7; put(c, g, 0, h > 84 ? M.Tower : M.Box, L.s === 'shopE' ? 'officeE' : L.s, { ...o, h, fallen: false, lean: 0 }); continue; }
    if (t < .95) put(c, { ...f, b: Math.min(f.b, 15) }, 0, t < .2 && f.a > 16 ? M.Ell : M.Box, L.s, { ...o, h });
  }
}
/** 高楼区外面一圈：六到十六层，离中心越远越矮 */
function mid(c: Ctx): void {
  const { r, bl } = c, k = clamp(1 + hubAt(bl.c[0], bl.c[1]).k, .4, 1), t0 = r(); if (t0 < .3) return rows(c, t0 < .16); for (const q of lots(bl.lot, 900 + r() * 1100, 4 + r() * 5, r)) { const f = fit(q, 26, 13, .92); if (!f || f.b < 5 || r() < .05) continue; const t = r(), L = wall(r, r() < .55 ? 'mid' : 'row'); put(c, f, 4 + 13 * k * k * r() ** 1.7, t < .16 && f.a > 14 ? M.Ell : M.Box, L.s, old(c, { mat: L.m, tint: tone(c, L.p), lean: 0 })); }
}
/** 水泥盒子：一栋挨一栋的平顶小楼，三到六层，中间只留一条夹道（559） */
function boxes(c: Ctx, top = 0): void {
  const { r, bl } = c, T = 560 + r() * 520, fl = 3 + Math.floor(r() * 2.4) + (top ? 1 : 0), dense = .95 - .1 * r(); for (const q of filled(() => lots(bl.lot, T, 2.4 + r() * 2.6, r))) { if (r() > dense) continue; const f = fit(q, 17, 10.5, .94); if (!f || f.b < 3.4) continue; const L = wall(r, 'box'), t = r();
    put(c, f, fl + Math.floor((r() - .4) * 3.2), t < .1 && f.a > 11 ? M.Ell : M.Box, L.s, old(c, { mat: L.m, tint: tone(c, L.p, .09), lean: 0, fallen: false })); }
}
const spread = (w: number, h: number, step: number, r: () => number): number[] => { const n = Math.max(1, Math.floor(Math.max(0, 2 * w - 2 * h) / step) + 1), slack = Math.max(0, w - h - (n - 1) / 2 * step), o = (r() - .5) * slack; return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step * (1 + (n > 1 ? .5 * slack / ((n - 1) * step) : 0)) + o); };
/** 成排的板楼。tall：十几层的小区，楼距宽；否则是六层的老小区 */
function rows(c: Ctx, tall: boolean): void {
  const { r, bl } = c, o = obb(bl.lot); let ux = o.ux, uz = o.uz; if (Math.abs(ux) < Math.abs(uz)) [ux, uz] = [-uz, ux]; if (ux < 0) { ux = -ux; uz = -uz; } const flip = Math.abs(ux * o.ux + uz * o.uz) < .5, W = flip ? o.a : o.b, fl = tall ? 11 + Math.floor(r() * 9) : 5 + Math.floor(r() * 2.4), d = tall ? 7 + r() * 1.6 : 5.6 + r(), gap = tall ? 20 + fl * .9 : 8 + fl * 1.3, len = tall ? 14 + r() * 9 : 16 + r() * 17, L = wall(r, tall ? 'tall' : 'row'), tint = tone(c, L.p, .07), R = o.a + o.b, slip = (r() - .5) * 16;
  for (const [j, v] of spread(W, d, d * 2 + gap, r).entries()) for (let u = -R + (j & 1 ? slip : 0) + r() * 5; u < R; u += len * 2 + (tall ? 13 : 5) + r() * 7) { const x = o.cx + ux * u - uz * v, z = o.cz + uz * u + ux * v; if (!inside(bl.lot, x, z)) continue; let a = len; while (a > 8 && !rectIn(bl.lot, x, z, ux, uz, a, d)) a -= 2.5; if (a <= 8 || r() < .05) continue; put(c, { x, z, ux, uz, a, b: d }, fl + Math.floor((r() - .5) * (tall ? 5 : 1.6)), M.Slab, L.s, old(c, { mat: L.m, tint: jit(r, tint, .05), fallen: false })); }
}
/** 厂区：厂房、库房、罐、矮办公楼 */
function plant(c: Ctx): void {
  const { r, bl } = c; for (const q of lots(bl.lot, 4200 + r() * 9000, 9 + r() * 8, r)) { const f = fit(q, 68, 26, .9); if (!f || f.b < 5) continue; const t = r();
    if (t < .68) { const br = r() < .28, b = put(c, f, 1, M.Shed, 'shed', old(c, { h: 7.5 + r() * 7, mat: br ? 'brick' : 'corrugated', tint: jit(r, pick(r, br ? RED : PAL.shed), .1), roof: 'corrugated', rtint: jit(r, pick(r, PAL.shed), .14), lean: 0, fallen: false })); if (b && r() < .16) { const g = { ...b, x: b.x + b.ux * (b.a + 5), z: b.z + b.uz * (b.a + 5), a: 1.8, b: 1.8 }; if (inside(bl.lot, g.x, g.z) && !barred(g)) c.out.push({ ...g, h: 28 + r() * 34, m: M.Chimney, sty: 'plain', mat: r() < .5 ? 'brick' : 'concrete_worn', tint: jit(r, r() < .5 ? RED[1] : PAL.off[1]), keep: r() < .3 ? .55 + r() * .2 : 1, seed: b.seed + 1 & 65535 }); } }
    else if (t < .78) { const n = 2 + Math.floor(r() * 3), s = Math.min(f.b * .46, 4 + r() * 4); for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * s * 2.4; if (Math.abs(u) + s < f.a) put(c, { ...f, x: f.x + f.ux * u, z: f.z + f.uz * u, a: s, b: s }, 1, M.Tank, 'plain', { h: 8 + r() * 8, mat: r() < .5 ? 'rust' : 'concrete_worn', tint: jit(r, mx(MC.alloy, MC.concrete, .5), .12), lean: 0, keep: 1, fallen: false }); } }
    else put(c, { ...f, a: Math.min(f.a, 24), b: Math.min(f.b, 8) }, 2 + Math.floor(r() * 3), M.Box, 'flatOldE', old(c, { mat: 'concrete_worn', tint: jit(r, pick(r, RAW)), fallen: false })); }
}
/** 城缘的荒村 */
function village(c: Ctx): void { const { r, bl } = c; for (const q of lots(bl.lot, 640 + r() * 300, 5, r)) { if (r() > .5) continue; const f = fit(q, 5 + r() * 3, 3.8 + r() * 1.4, .72); if (!f || f.b < 2.8) continue; if (r() < .35) { put(c, f, 1, M.Rubble, 'plain', { h: 1.2 + r() * 1.6, mat: 'rubble', roof: 'rubble', tint: jit(r, mx(MC.concrete, MC.soil, .35, .85)), keep: 1, lean: 0, green: .6, fallen: false }); continue; } put(c, f, 1 + Math.floor(r() * 2.5), M.Box, 'flatOldE', old(c, { mat: r() < .3 ? 'brick' : 'concrete_worn', tint: jit(r, pick(r, r() < .3 ? RED : RAW), .1), lean: 0, fallen: false })); } }

/** 损毁程度：整城都轻，城缘重一些，零星几片塌得多 */
export const ruinAt = (x: number, z: number, w: number): number => clamp(.14 + w * .12 + noise2(x / 520, z / 520, 52) * .1 + .3 * smooth(.5, .68, noise2(x / 270, z / 270, 53)) + .18 * smooth(-500, 300, outAt(x, z)), .06, .75);
export function build(c: Ctx): boolean {
  const { bl, r } = c, [x, z] = bl.c, n = hash(Math.round(x), Math.round(z)), v = wn(x, z, 600, 71), A = areaOf(bl.lot); if (bl.use === Use.Rubble) c.ruin = Math.max(c.ruin, .7); const n0 = c.out.length;
  switch (ward(x, z)) { case 'hub': hub(c); break; case 'mid': mid(c); break; case 'boxes': n < .1 && A > 6000 ? rows(c, true) : v > .34 ? rows(c, false) : boxes(c); break; case 'rows': n < .22 ? boxes(c) : rows(c, false); break; case 'flats': n < .3 ? boxes(c) : rows(c, n > .5); break; case 'works': n < .12 && z < 9000 ? rows(c, false) : plant(c); break; default: village(c); return true; }
  if (c.out.length === n0 && ward(x, z) !== 'works') boxes(c); return true;
}
