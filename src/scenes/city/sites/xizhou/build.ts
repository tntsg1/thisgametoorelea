// 西洲旧城的房子：丘陵上的县城，多数楼三到七层，中心偶有十几层，密度不大，草木茂盛（265、618）；四新区在水里泡了几十年，倒塌多，墙上有水线（321、985）。
// 街区由引擎切，这里只管每个街坊里盖什么。
import { clamp, noise2 } from '../../../../shared/noise.ts';
import { M, PAL, Use, fit, jit, lots, pick, type Bld, type Ctx } from '../../city.ts';
import { inside, obb, rectIn } from '../../poly.ts';
import { C as MC, mx } from '../../pal.ts';
import { STY, type Layer, type StyName } from '../../styles.ts';
import { wetTag } from '../../wet.ts';
import { LV, Z, inSixin, lotAt, onDeck, wooded } from './plan.ts';
import { groundY } from './terrain.ts';

type F = { x: number; z: number; ux: number; uz: number; a: number; b: number };
// ───────── 建筑 ─────────
function put(c: Ctx, f: F, h: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined {
  const { r, bl } = c; if (lotAt(f.x, f.z, Math.max(f.a, f.b) + 5) || wooded(f.x, f.z) > .42 || inSixin(f.x, f.z) && onDeck(f.x, f.z, f.ux, f.uz, f.a, f.b)) return undefined; const q = STY[sty], n = Math.max(1, Math.round(h / q.fh)); h = n * q.fh;
  let keep = 1, lean = 0; const R = c.ruin, t = r(), dir = r() * 6.283; if (t < R * .16) keep = .08 + r() * .16; else if (t < R * .4) keep = .34 + r() * .4; else if (t < R * .8) keep = .8 + r() * .18; if (r() < R * .06 && h > 14) lean = .015 + r() * .05;
  const b: Bld = { ...f, h, m, sty, mat: 'concrete_worn', tint: jit(r, pick(r, PAL.old)), roof: 'concrete_worn', rtint: jit(r, pick(r, PAL.roof), .1), seed: Math.floor(r() * 65535), keep, lean, dir, wear: clamp(.6 + R * .4 + (r() - .5) * .3), green: clamp(bl.wild * .95 - .08 + (r() - .5) * .3, .05, .85), soot: r() < .1 ? .3 + r() * .6 : r() * .12, lit: 0, hive: 0, tag: inSixin(bl.c[0], bl.c[1]) ? wetTag(LV.flood - groundY(f.x, f.z)) : undefined, ...o }; c.out.push(b); return b;
}
const OLDW: { s: StyName; m: Layer; w: number }[] = [{ s: 'flatOld', m: 'plaster', w: 3 }, { s: 'flatOld', m: 'concrete_worn', w: 2 }, { s: 'flatOld', m: 'brick', w: 2 }, { s: 'flat', m: 'plaster', w: 1.4 }], wall = (r: () => number) => { let t = r() * 8.4; for (const q of OLDW) if ((t -= q.w) <= 0) return q; return OLDW[0]; };
/** 层数：县城以四到七层为主，中心偶有十几层 */
const floors = (x: number, z: number, r: () => number) => { const c = Math.max(1 - Math.hypot(x, z) / 1500, .7 - Math.hypot(x - 6100, z - 1000) / 1600, 0), t = r(); return Math.round(2.6 + r() * 3.2 + c * 3.4 + (t > .955 - .05 * c ? 5 + r() * 7 : 0)); };
/** 中心街坊：沿街商住楼围合，里面是院子 */
function urban(c: Ctx) { const { r, bl } = c; for (const q of lots(bl.lot, 1500 + r() * 1500, 5 + r() * 3, r)) { const f = fit(q, 27, 13.5, .95); if (!f || f.b < 4.5) continue; if (r() < .1) continue; const n = floors(f.x, f.z, r), t = r(), w = wall(r); if (f.b > 8.5 && t < .16) { put(c, f, n * 3.9, M.Box, r() < .5 ? 'office' : 'ribbon', { mat: 'concrete_worn', tint: jit(r, pick(r, PAL.off)) }); continue; } put(c, { ...f, b: Math.min(f.b, 7.4) }, n * 3 + .8, t > .86 && f.a > 14 ? M.Ell : M.Box, t < .72 ? 'shop' : w.s, { mat: w.m, tint: jit(r, pick(r, w.m === 'brick' ? PAL.brick : PAL.old), .09) }); } }
/** 老居民区：五六层的条式楼成排，夹着平房 */
function rows(c: Ctx, tall: boolean) {
  const { r, bl } = c, o = obb(bl.lot); let ux = o.ux, uz = o.uz; if (Math.abs(ux) < Math.abs(uz)) [ux, uz] = [-uz, ux]; if (ux < 0) { ux = -ux; uz = -uz; } const fl = tall ? 6 + Math.floor(r() * 6) : 4 + Math.floor(r() * 3), d = 5.4 + r() * .8, gap = 12 + fl * 1.7, w = wall(r), len = 15 + r() * 14, tint = jit(r, pick(r, w.m === 'brick' ? PAL.brick : PAL.old), .08), R = o.a + o.b;
  for (let v = -R + d; v < R; v += d * 2 + gap) for (let u = -R + r() * 12; u < R; u += len * 2 + 7 + r() * 9) { const x = o.cx + ux * u - uz * v, z = o.cz + uz * u + ux * v; if (!inside(bl.lot, x, z)) continue; let a = len; while (a > 8 && !rectIn(bl.lot, x, z, ux, uz, a, d)) a -= 2.5; if (a <= 8 || r() < .13) continue; put(c, { x, z, ux, uz, a, b: d }, (fl - (r() < .2 ? 1 : 0)) * STY[w.s].fh, M.Slab, w.s, { mat: w.m, tint: jit(r, tint, .04) }); }
}
function old(c: Ctx) { const { r, bl } = c; if (r() < .5) return rows(c, false); for (const q of lots(bl.lot, 520 + r() * 480, 3, r)) { if (r() < .16) continue; const f = fit(q, 13, 7, .94); if (!f || f.b < 3) continue; const w = wall(r), low = r() < .45; put(c, f, low ? 3 * (1 + Math.floor(r() * 2)) : 3 * (3 + Math.floor(r() * 3)), low ? M.House : r() < .14 ? M.Ell : M.Box, low ? 'flatOld' : r() < .4 ? 'shop' : w.s, { mat: w.m, tint: jit(r, pick(r, w.m === 'brick' ? PAL.brick : PAL.old), .1), roof: low ? 'roof_tile' : 'concrete_worn', rtint: low ? jit(r, mx(MC.rust, MC.graphite, .6), .15) : jit(r, pick(r, PAL.roof), .1), lean: 0 }); } }
/** TS 市的老街坊：两三层的房子挤在一起，中间是一人宽的小巷（356） */
function alley(c: Ctx) { const { r, bl } = c, t0 = jit(r, pick(r, PAL.old), .1); for (const q of lots(bl.lot, 300 + r() * 300, 1, r)) { if (r() < .12) continue; const f = fit(q, 12, 7, .97); if (!f || f.b < 2.8) continue; const n = r() < .16 ? 4 + Math.floor(r() * 2) : 1 + Math.floor(r() * 3), w = wall(r), low = n < 4; put(c, f, n * 3, low ? r() < .25 ? M.Ell : M.House : M.Box, r() < .3 ? 'shop' : 'flatOld', { mat: w.m, tint: jit(r, w.m === 'brick' ? pick(r, PAL.brick) : r() < .5 ? t0 : pick(r, PAL.old), .1), roof: low ? 'roof_tile' : 'concrete_worn', rtint: low ? jit(r, mx(MC.rust, MC.graphite, .35 + r() * .5), .15) : jit(r, pick(r, PAL.roof), .1), lean: 0 }); } }
function village(c: Ctx) { const { r, bl } = c; for (const q of lots(bl.lot, 900, 6, r)) { if (r() > .42) continue; const f = fit(q, 7.2, 4.8, .7); if (f && f.b > 3) put(c, f, 3 * (1 + Math.floor(r() * 2.4)), M.House, 'flatOld', { mat: r() < .5 ? 'brick' : 'plaster', tint: jit(r, pick(r, r() < .4 ? PAL.brick : PAL.old), .1), roof: 'roof_tile', rtint: jit(r, mx(MC.rust, MC.graphite, .6), .15), lean: 0 }); } }
function plant(c: Ctx) { const { r, bl } = c; for (const q of lots(bl.lot, 4200 + r() * 5200, 10, r)) { const f = fit(q, 52, 22, .9); if (!f || f.b < 6) continue; const t = r(); if (t < .68) { const b = put(c, f, 7 + r() * 6, M.Shed, 'shed', { mat: 'corrugated', tint: jit(r, pick(r, PAL.shed), .1), roof: 'corrugated', rtint: jit(r, pick(r, PAL.shed), .12), lean: 0 }); if (b && r() < .2) c.out.push({ ...b, x: b.x + b.ux * (b.a + 5), z: b.z + b.uz * (b.a + 5), a: 1.7, b: 1.7, h: 30 + r() * 22, m: M.Chimney, sty: 'plain', mat: 'brick', tint: jit(r, PAL.brick[1]), keep: r() < .4 ? .6 : 1, seed: b.seed + 1 }); } else if (t < .82) { for (let k = -1; k < 2; k++) put(c, { ...f, x: f.x + f.ux * k * 11, z: f.z + f.uz * k * 11, a: 4.4, b: 4.4 }, 7 + r() * 4, M.Tank, 'plain', { mat: 'rust', tint: jit(r, mx(MC.alloy, MC.concrete, .5), .1), lean: 0, keep: 1 }); } else put(c, { ...f, b: Math.min(f.b, 9) }, 3.8 * (2 + Math.floor(r() * 3)), M.Box, 'plant', { mat: 'concrete_worn', tint: jit(r, pick(r, PAL.off)) }); } }
/** 损毁程度：四新区最重 */
export const ruinAt = (x: number, z: number, w: number) => clamp((inSixin(x, z) ? .72 : .42) + w * .2 + noise2(x / 700, z / 700, 191) * .25, .15, 1);
/** 盖一个街坊。全部由这里负责，不用通用的楼 */
export function build(c: Ctx): boolean {
  const { r, bl } = c; if (bl.use === Use.Rubble) c.ruin = Math.max(ruinAt(bl.c[0], bl.c[1], bl.wild), .8);
  switch (bl.z) { case Z.Urban: urban(c); break; case Z.Industry: plant(c); break; case Z.Estate: rows(c, true); break; case Z.Village: village(c); break; case Z.OldRes: if (bl.c[0] > 14000 && r() < .72) alley(c); else old(c); break; default: return false; } void r; return true;
}
