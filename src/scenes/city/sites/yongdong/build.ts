// 永东市各片的房子。这座城没有打过仗：楼大体都在，只是两百年没人住，掉墙皮、碎玻璃、屋顶长草，个别塌了一角。
// 街坊由引擎切，这里只管每个街坊里盖什么。各片的样子是推测：主城高楼群最高一百八十米，副中心是整齐的新楼，老城是瓦顶窄街，外围是成排的小区和厂房。
import { clamp, noise2, smooth } from '../../../../shared/noise.ts';
import { M, PAL, Use, add, fit, jit, lots, pick, shopRow, type Bld, type Ctx, type RGB } from '../../city.ts';
import { areaOf, inside, inset, obb, rectIn } from '../../poly.ts';
import { C as MC, mx } from '../../pal.ts';
import { Z, wn } from '../../site.ts';
import { STY, type Layer, type StyName } from '../../styles.ts';
import { expAt, hash, lotOf, outAt, railAt, REACH, trackAt, ward } from './plan.ts';

type F = { x: number; z: number; ux: number; uz: number; a: number; b: number };
/** 高架桥、铁路、履带印边上不落楼 */
const barred = (f: F) => { const R = Math.max(f.a, f.b); if (expAt(f.x, f.z) > R + 20 && railAt(f.x, f.z) > R + 14 && trackAt(f.x, f.z) > R + REACH + 8) return false; for (const [u, v] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) { const x = f.x + f.ux * u * f.a - f.uz * v * f.b, z = f.z + f.uz * u * f.a + f.ux * v * f.b; if (expAt(x, z) < 21 || railAt(x, z) < 15 || trackAt(x, z) < 20) return true; } return false; };
const put = (c: Ctx, f: F, fl: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined => barred(f) ? undefined : add(c, f, o.h ?? Math.max(1, Math.round(fl)) * STY[sty].fh, m, sty, o);

// ───────── 外墙 ─────────
interface Look { s: StyName; m: Layer; p: RGB[]; w: number }
/** 面砖、涂料、红砖：颜色由材质色混出来 */
const TILE: RGB[] = [mx(MC.ceramic, MC.canvas, .25), mx(MC.ceramic, MC.concrete, .4), mx(MC.ceramic, MC.rust, .16), mx(MC.ceramic, MC.vaultBlue, .1, .95)], WASH: RGB[] = [mx(MC.canvas, MC.ceramic, .5), mx(MC.sand, MC.ceramic, .5), mx(MC.rust, MC.ceramic, .66), mx(MC.concrete, MC.ceramic, .3), mx(MC.olive, MC.ceramic, .72)], RED: RGB[] = [mx(MC.rust, MC.concrete, .42), mx(MC.rust, MC.graphite, .24), mx(MC.rust, MC.canvas, .4)], GREY: RGB[] = [mx(MC.graphite, MC.concrete, .55), mx(MC.graphite, MC.concrete, .42), mx(MC.graphite, MC.ceramic, .5)];
const TROOF: RGB[] = [mx(MC.graphite, MC.concrete, .3), mx(MC.graphite, MC.concrete, .18), mx(MC.graphite, MC.olive, .2), mx(MC.rust, MC.graphite, .5)];
const LOOK = {
  core: [{ s: 'office', m: 'concrete_worn', p: PAL.off, w: 1.8 }, { s: 'ribbon', m: 'concrete', p: TILE, w: 1.6 }, { s: 'grid', m: 'concrete', p: PAL.off, w: 1.5 }, { s: 'curtain', m: 'concrete', p: PAL.glass, w: 1.4 }, { s: 'curtainG', m: 'concrete', p: PAL.glass, w: .9 }, { s: 'grid', m: 'concrete_panel', p: PAL.dark, w: .6 }],
  mid: [{ s: 'flat', m: 'plaster', p: WASH, w: 2 }, { s: 'office', m: 'concrete_worn', p: PAL.off, w: 1.6 }, { s: 'shop', m: 'plaster', p: TILE, w: 1.4 }, { s: 'flatBay', m: 'plaster', p: PAL.res, w: 1.2 }, { s: 'ribbon', m: 'concrete', p: TILE, w: 1 }],
  sub: [{ s: 'curtain', m: 'concrete', p: PAL.glass, w: 2.4 }, { s: 'curtainG', m: 'concrete', p: PAL.glass, w: 1.8 }, { s: 'grid', m: 'concrete_panel', p: PAL.dark, w: 1.2 }, { s: 'ribbon', m: 'concrete', p: PAL.off, w: 1.2 }],
  res: [{ s: 'flat', m: 'plaster', p: WASH, w: 2.4 }, { s: 'flatBay', m: 'plaster', p: TILE, w: 1.8 }, { s: 'balc', m: 'concrete_worn', p: PAL.res, w: 1.8 }, { s: 'flat', m: 'concrete_panel', p: PAL.res, w: 1.6 }],
  walk: [{ s: 'flatOld', m: 'plaster', p: WASH, w: 2.2 }, { s: 'flatOld', m: 'concrete_worn', p: PAL.old, w: 2 }, { s: 'flatOld', m: 'brick', p: RED, w: 1.4 }, { s: 'flat', m: 'plaster', p: PAL.old, w: 1.2 }],
  old: [{ s: 'shop', m: 'plaster', p: WASH, w: 1.6 }, { s: 'shop', m: 'brick', p: GREY, w: 1.6 }, { s: 'flatOld', m: 'brick', p: GREY, w: 1.8 }, { s: 'flatOld', m: 'plaster', p: TILE, w: 1.2 }],
} satisfies Record<string, Look[]>;
const wall = (r: () => number, k: keyof typeof LOOK): Look => { const a: Look[] = LOOK[k]; let s = 0; for (const q of a) s += q.w; let t = r() * s; for (const q of a) if ((t -= q.w) <= 0) return q; return a[0]; };

// ───────── 各片 ─────────
const CBD = lotOf('cbd'), EXPO = lotOf('expo');
/** 离金融街越近楼越高；单栋最高 176 米 */
const rise = (x: number, z: number) => 1 - smooth(200, 1650, Math.hypot((x - CBD.x) * .82, z - CBD.z) + 260 * wn(x, z, 520, 70));
/** 主城：沿街裙房连成片，上面立着办公楼和公寓楼；背街夹着六七层的老楼 */
function core(c: Ctx) {
  const { r, bl } = c, k = rise(bl.c[0], bl.c[1]); if (r() > .55 + k * .7) return walkups(c, 'mid', 5 + Math.floor(r() * 3)); for (const q of lots(bl.lot, 2600 + r() * 2600 + k * 2200, 6 + r() * 8, r)) {
    const f = fit(q, 40, 27, .92); if (!f || f.b < 7) continue; const t = r(), u = r(), h = Math.min(176, 16 + 26 * u + k * (34 + 118 * u * u)), L = wall(r, h > 60 ? 'core' : 'mid'), look = { mat: L.m, tint: jit(r, pick(r, L.p)) };
    if (h > 62 && f.b > 13) { put(c, f, 0, M.Podium, 'shop', { ...look, h: 3.8 * (2 + Math.floor(r() * 4)) + 2, keep: 1, lean: 0, fallen: false }); put(c, { ...f, a: Math.min(f.a * .72, 26), b: Math.min(f.b * .8, 20) }, 0, h > 88 ? M.Tower : M.Box, L.s === 'shop' ? 'office' : L.s, { ...look, h, fallen: false, lean: 0 }); continue; }
    if (t < .93) put(c, { ...f, b: Math.min(f.b, 17) }, h * .3 + 2, t < .22 && f.a > 16 ? M.Ell : M.Box, L.s, look);
  }
  if (r() < .5) for (let i = 0; i < bl.lot.length; i++) if (r() < .5) shopRow(c, bl.lot[i], bl.lot[(i + 1) % bl.lot.length], 6, 2 + Math.floor(r() * 2), .7);
}
/** 副中心：整街坊一两栋楼，玻璃幕墙多，中间留着宽阔的广场 */
function sub(c: Ctx) {
  const { r, bl } = c, d = Math.hypot(bl.c[0] - EXPO.x, bl.c[1] - EXPO.z), k = 1 - smooth(500, 1500, d); if (r() > .4 + k * .6) return towers(c, 16 + Math.floor(r() * 12)); for (const q of lots(bl.lot, 7000 + r() * 5000, 18 + r() * 14, r)) {
    const f = fit(q, 34, 25, .74); if (!f || f.b < 10 || r() < .1) continue; const L = wall(r, 'sub'), h = 34 + k * (24 + 78 * r()), look = { mat: L.m, tint: jit(r, pick(r, L.p)) }; if (r() < .5) put(c, { ...f, a: f.a * 1.22, b: f.b * 1.2 }, 0, M.Podium, 'podium', { ...look, h: 11 + r() * 8, keep: 1, lean: 0, fallen: false }); put(c, { ...f, a: Math.min(f.a, f.b * 1.6) }, 0, h > 70 ? M.Tower : M.Box, L.s, { ...look, h, fallen: false, lean: 0 });
  }
}
/** 老城：窄街两边一间挨一间的铺面和住家，瓦顶，两三层；院子里夹着六层的单位楼 */
function old(c: Ctx) {
  const { r, bl } = c; if (r() < .2 && areaOf(bl.lot) > 5000) return walkups(c, 'walk', 5 + Math.floor(r() * 2)); for (const q of lots(bl.lot, 190 + r() * 210, 1 + r() * 1.4, r)) { if (r() < .07) continue; const f = fit(q, 13, 6.2, .97); if (!f || f.b < 2.6) continue; const L = wall(r, 'old'), t = r(), low = t < .78;
    put(c, f, low ? 1 + (r() < .62 ? 1 : 0) + (r() < .12 ? 1 : 0) : 3 + r() * 2.4, low ? M.House : M.Box, L.s, { mat: L.m, tint: jit(r, pick(r, L.p), .09), ...(low ? { roof: 'roof_tile' as Layer, rtint: jit(r, pick(r, TROOF), .12) } : {}), lean: 0, fallen: false }); }
}
/** 在宽 2w 的地方按步距 step 排几行（每行半宽 h）：能放几行放几行，居中，小街坊至少一行 */
const rows = (w: number, h: number, step: number, r: () => number): number[] => { const n = Math.max(1, Math.floor(Math.max(0, 2 * w - 2 * h) / step) + 1), slack = Math.max(0, w - h - (n - 1) / 2 * step), o = (r() - .5) * slack; return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step * (1 + (n > 1 ? .5 * slack / ((n - 1) * step) : 0)) + o); };
/** 条式楼成排：六七层没有电梯的老小区 */
function walkups(c: Ctx, k: keyof typeof LOOK, fl: number) {
  const { r, bl } = c, o = obb(bl.lot); let ux = o.ux, uz = o.uz; if (Math.abs(ux) < Math.abs(uz)) [ux, uz] = [-uz, ux]; if (ux < 0) { ux = -ux; uz = -uz; }
  const flip = Math.abs(ux * o.ux + uz * o.uz) < .5, W = flip ? o.a : o.b, d = 5.4 + r() * 1.1, gap = 9 + fl * (1.3 + r() * .5), w = wall(r, k), len = 16 + r() * 16, tint = jit(r, pick(r, w.p), .08), alt = jit(r, pick(r, w.p), .08), R = o.a + o.b, slip = (r() - .5) * 18;
  for (const [j, v] of rows(W, d, d * 2 + gap, r).entries()) for (let u = -R + (j & 1 ? slip : 0) + r() * 5; u < R; u += len * 2 + 6 + r() * 9) { const x = o.cx + ux * u - uz * v, z = o.cz + uz * u + ux * v; if (!inside(bl.lot, x, z)) continue; let a = len; while (a > 8 && !rectIn(bl.lot, x, z, ux, uz, a, d)) a -= 2.5; if (a <= 8 || r() < .06) continue; put(c, { x, z, ux, uz, a, b: d }, fl - (r() < .24 ? 1 : 0), M.Slab, w.s, { mat: w.m, tint: jit(r, j % 3 === 2 ? alt : tint, .05), fallen: false }); }
  if (r() < .7) for (let i = 0; i < bl.lot.length; i++) if (r() < .55) shopRow(c, bl.lot[i], bl.lot[(i + 1) % bl.lot.length], 4.8 + r(), 1 + Math.floor(r() * 2), .6);
}
/** 高层小区：一梯四户的塔楼和薄板楼围着中庭，临街一圈底商 */
function towers(c: Ctx, fl: number) {
  const { r, bl } = c, L = wall(r, 'res'), tint = jit(r, pick(r, L.p), .05), o = obb(bl.lot); let ux = o.ux, uz = o.uz; if (Math.abs(ux) < Math.abs(uz)) [ux, uz] = [-uz, ux]; if (ux < 0) { ux = -ux; uz = -uz; }
  const flip = Math.abs(ux * o.ux + uz * o.uz) < .5, U = (flip ? o.b : o.a) - 5, V = (flip ? o.a : o.b) - 5, slab = r() < .5, b = Math.min(7.4 + r() * 2.4, V * .6), a = Math.min(13 + r() * 9, U * .82), gap = 21 + fl * .8, yard = inset({ p: bl.lot, e: bl.lot.map(() => 4) })?.p ?? bl.lot;
  for (const [j, v] of rows(V, b, b * 2 + gap, r).entries()) for (const u0 of rows(U, a, a * 2 + (slab ? 11 : 19) + r() * 7, r)) { const u = u0 + (j & 1 && U > 60 ? 9 : 0), x = o.cx + ux * u - uz * v, z = o.cz + uz * u + ux * v; if (r() < .05 || !inside(yard, x, z)) continue; let q = a; while (q > 8 && !rectIn(yard, x, z, ux, uz, q, b)) q -= 2; if (q <= 8) continue; put(c, { x, z, ux, uz, a: q, b }, fl + Math.floor((r() - .5) * 6), !slab && r() < .3 ? M.Ell : M.Slab, L.s, { mat: L.m, tint: jit(r, tint, .03), fallen: false, lean: 0 }); }
  if (r() < .85) for (let i = 0; i < bl.lot.length; i++) if (r() < .7) shopRow(c, bl.lot[i], bl.lot[(i + 1) % bl.lot.length], 5.4, 1 + Math.floor(r() * 2), .6);
}
/** 厂房、仓库、料仓、办公楼。small 是老厂区：跨度小、砖墙多、有烟囱 */
function plant(c: Ctx, small: boolean, store = false) {
  const { r, bl } = c; for (const q of lots(bl.lot, (small ? 2800 : 6500) + r() * (small ? 5200 : 12000), 10 + r() * 8, r)) { const f = fit(q, small ? 38 : 82, small ? 15 : 30, .9); if (!f || f.b < 5) continue; const t = r();
    if (t < (store ? .84 : .62)) { const brick = small && r() < .5, b = put(c, f, 1, M.Shed, 'shed', { h: (small ? 6.5 : 9) + r() * 7, mat: brick ? 'brick' : 'corrugated', tint: jit(r, pick(r, brick ? RED : PAL.shed), .1), roof: 'corrugated', rtint: jit(r, pick(r, PAL.shed), .14), lean: 0, fallen: false }); if (b && !store && r() < .2) { const g = { ...b, x: b.x + b.ux * (b.a + 5), z: b.z + b.uz * (b.a + 5), a: 1.8, b: 1.8 }; if (inside(bl.lot, g.x, g.z) && !barred(g)) c.out.push({ ...g, h: 26 + r() * 34, m: M.Chimney, sty: 'plain', mat: r() < .5 ? 'brick' : 'concrete_worn', tint: jit(r, r() < .5 ? RED[1] : PAL.off[1]), keep: r() < .25 ? .6 + r() * .2 : 1, seed: b.seed + 1 }); } }
    else if (t < .8) { const n = 2 + Math.floor(r() * 4), s = Math.min(f.b * .48, 4 + r() * 5); for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * s * 2.4; if (Math.abs(u) + s < f.a) put(c, { ...f, x: f.x + f.ux * u, z: f.z + f.uz * u, a: s, b: s }, 1, M.Tank, 'plain', { h: 8 + r() * 9, mat: r() < .5 ? 'rust' : 'concrete_worn', tint: jit(r, mx(MC.alloy, MC.concrete, .5), .12), lean: 0, keep: 1, fallen: false }); } }
    else put(c, { ...f, a: Math.min(f.a, 26), b: Math.min(f.b, 9) }, 2 + Math.floor(r() * 4), M.Box, r() < .5 ? 'plant' : 'office', { mat: 'concrete_worn', tint: jit(r, pick(r, PAL.off)), fallen: false }); }
}
/** 村子：两三层的独栋小楼，三成只剩墙基 */
function village(c: Ctx) { const { r, bl } = c; for (const q of lots(bl.lot, 640 + r() * 300, 5, r)) { if (r() > .55) continue; const f = fit(q, 5 + r() * 3, 3.8 + r() * 1.4, .72); if (!f || f.b < 2.8) continue; const a = (r() - .5) * .5, C = Math.cos(a), S = Math.sin(a); [f.ux, f.uz] = [f.ux * C - f.uz * S, f.uz * C + f.ux * S]; if (r() < .3) { put(c, f, 1, M.Rubble, 'plain', { h: 1.2 + r() * 1.6, mat: 'rubble', roof: 'rubble', tint: jit(r, mx(MC.concrete, MC.soil, .35, .85)), keep: 1, lean: 0, green: .6, fallen: false }); continue; } put(c, f, 1 + Math.floor(r() * 2.5), M.House, 'flatOld', { mat: r() < .4 ? 'brick' : 'plaster', tint: jit(r, pick(r, r() < .4 ? RED : WASH), .1), roof: 'roof_tile', rtint: jit(r, pick(r, TROOF), .15), lean: 0, fallen: false }); } }

/** 损毁程度：整城都轻，城缘和河边低处重一些，零星几片塌得多 */
export const ruinAt = (x: number, z: number, w: number) => clamp(.13 + w * .12 + noise2(x / 520, z / 520, 52) * .1 + .32 * smooth(.5, .68, noise2(x / 270, z / 270, 53)) + .2 * smooth(-500, 300, outAt(x, z)), .06, .8);
/** 盖一个街坊。烂尾楼交给通用生成器 */
export function build(c: Ctx): boolean {
  const { bl, r } = c, [x, z] = bl.c, tall = wn(x, z, 820, 71), n = hash(Math.round(x), Math.round(z)); if (bl.use === Use.Rubble) c.ruin = Math.max(c.ruin, .7);
  const n0 = c.out.length; switch (ward(x, z)) {
    case 'core': core(c); break; case 'old': old(c); break; case 'sub': sub(c); break;
    case 'north': tall > .1 ? towers(c, 11 + Math.floor(n * 12)) : walkups(c, 'walk', 6 + Math.floor(r() * 2)); break;
    case 'east': if (n < .16) return false; towers(c, 17 + Math.floor(n * 15)); break;
    case 'south': tall > .22 ? towers(c, 14 + Math.floor(n * 12)) : n < .22 ? old(c) : walkups(c, 'walk', 5 + Math.floor(r() * 3)); break;
    case 'mill': z < 2000 && tall > -.1 ? walkups(c, 'walk', 4 + Math.floor(r() * 3)) : plant(c, true); break;
    case 'works': plant(c, false); break; case 'port': plant(c, false, true); break; case 'power': n < .7 ? plant(c, false) : walkups(c, 'walk', 5); break;
    default: village(c); return true;
  } // 形状不规整、排不下成排楼的街坊：至少盖一两栋贴着街坊形状的
  if (c.out.length === n0 && bl.z !== Z.Industry) for (const q of lots(bl.lot, 1500 + r() * 1500, 6, r)) { const f = fit(q, 24, 9, .92); if (f && f.b > 4) { const L = wall(r, 'mid'); put(c, f, 4 + Math.floor(r() * 4), M.Box, L.s, { mat: L.m, tint: jit(r, pick(r, L.p)), fallen: false }); } } return true;
}
