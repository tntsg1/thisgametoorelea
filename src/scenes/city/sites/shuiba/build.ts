// 水坝城的街坊：峡谷里是挤在两岸的老城，三到六层的混凝土楼；城墙外面沿大路是两三层的铺面，后面是自己盖的一两层砖房；南头是拾荒者拿废料搭的一片；城边是窝棚。
// 写到的只有人数：528 章几十万，950 章六七十万。所以外圈的房子是一年一年多起来的；950 章以后南头的棚子陆续换成砖房。楼的样子都是推测。
import { clamp, noise2 } from '../../../../shared/noise.ts';
import { M, Use, fit, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { areaOf } from '../../poly.ts';
import type { Site } from '../../site.ts';
import type { Layer, StyName } from '../../styles.ts';
import { curb, strips } from '../laji/curb.ts';
import './face.ts';
import { BRK, CON2, CON3, MC, PAINT, TIN, mx } from './kit.ts';
import { T, lakeSide, lotAt, mainD, outAt, riverD, slopeAt, streetD, wallAt, ward } from './plan.ts';

const { canvas, concrete, graphite, olive, rust, sand, soil, vaultBlue, ceramic } = MC;
const FLAT: RGB[] = [mx(concrete, sand, .3, .92), mx(concrete, graphite, .22, .88), mx(concrete, canvas, .35, .95), mx(concrete, soil, .3, .8), mx(concrete, graphite, .42, .66), mx(concrete, graphite, .3, .76), mx(soil, concrete, .45, .72), mx(rust, concrete, .5, .74)], TARP: RGB[] = [mx(vaultBlue, ceramic, .2, .95), mx(vaultBlue, canvas, .35), mx(olive, canvas, .35, .9), mx(canvas, concrete, .3)], WOODS: RGB[] = [mx(soil, canvas, .35, .9), mx(soil, concrete, .5, .8), mx(rust, soil, .5, .85)];
type F = { x: number; z: number; ux: number; uz: number; a: number; b: number }; interface Span { from?: number; to?: number }
const nearWall = (x: number, z: number): number => z < -380 && z > -1120 && x > -1420 && x < 540 ? Math.abs(wallAt(x, z)) : 1e4;
const barred = (f: F, m = 2): boolean => { const R = Math.max(f.a, f.b); return riverD(f.x, f.z) < R + 13 || nearWall(f.x, f.z) < R + 9 || lakeSide(f.x, f.z) > .02 || lotAt(f.x, f.z, R * .85 + m) !== undefined || slopeAt(f.x, f.z) > .36 || f.x < -1985 && f.z < -1830 /* 城主府门外和坝头不盖民房 */; };
function put(c: Ctx, f: F, h: number, m: M, sty: StyName, o: Partial<Bld> = {}): void { if (o.from !== undefined && o.to !== undefined && o.to <= o.from) return; const { r } = c; c.out.push({ ...f, h, m, sty, mat: 'plaster', tint: jit(r, pick(r, PAINT), .08), roof: 'concrete_worn', rtint: jit(r, pick(r, FLAT), .1), seed: Math.floor(r() * 65535), keep: 1, lean: 0, dir: 0, wear: .4 + r() * .4, green: 0, soot: r() * .12, lit: .55, hive: 0, ...o }); }
const spin = (r: () => number, f: F, k: number): F => { const a = (r() - .5) * k, C = Math.cos(a), S = Math.sin(a); return { ...f, ux: f.ux * C - f.uz * S, uz: f.uz * C + f.ux * S }; };
/** 窝棚：铁皮、木板、油布 */
const hut = (c: Ctx, f: F, s: Span = {}, two = .12): void => { const { r } = c, t = r(), k = r(); put(c, spin(r, f, .2), r() < two ? 5 : 2.6, M.Box, 'shack', { ...s, mat: t < .5 ? 'corrugated' : t < .68 ? 'rust' : t < .84 ? 'bark' : 'brick', tint: jit(r, pick(r, t < .68 ? TIN : t < .84 ? WOODS : BRK), .13), tag: 'slum', roof: k < .8 ? 'corrugated' : 'plaster', rtint: jit(r, pick(r, k < .8 ? TIN : TARP), .14), wear: .65 + r() * .25, lit: .2 }); };
/** 什么时候盖起来的：城里一直都有；越靠外越晚。老了的窝棚先在那里，后来换成砖房 */
const grown = (c: Ctx, f: F): { from?: number; before: boolean } => { const { r } = c, o = outAt(f.x, f.z), k = clamp((o + 420) / 420); if (r() > k * .72) return { before: false }; return { from: 540 + Math.floor(r() * 400), before: r() < .5 }; };
/** 一栋平顶楼 */
function flat(c: Ctx, f: F, fl: number, shop: boolean, hue: RGB): void {
  if (barred(f)) return; const { r } = c, q = r(), mat: Layer = q < .4 ? 'plaster' : q < .72 ? 'brick' : 'concrete_worn', h = shop ? 4 + (fl - 1) * 3.4 : fl * 3, g = grown(c, f), tint = jit(r, mat === 'brick' ? pick(r, BRK) : mat === 'plaster' ? r() < .5 ? hue : pick(r, PAINT) : r() < .7 ? CON2 : CON3, .08); put(c, f, h, M.Box, shop ? 'shop' : 'house', { from: g.from, mat, tint, tag: 'sbflat', lit: shop ? .7 : .55 }); if (g.before) hut(c, { ...f, a: f.a * .8, b: f.b * .7 }, { to: g.from });
}
const hood = (c: Ctx, k: number): number => clamp(noise2(c.bl.c[0] / 190, c.bl.c[1] / 190, k) * .8 + .5, 0, .999);
/** 峡谷里的老城：一栋挨一栋，靠河和靠大街的最高 */
function inner(c: Ctx): void { const { r, bl } = c, hue = PAINT[Math.floor(hood(c, 71) * 7)]; for (const u of lots(bl.lot, 1300 + r() * 900, 1.8 + r() * 1.2, r)) for (const q of lots(u, 250 + r() * 210, .8 + r() * .7, r)) { if (r() < .03) continue; const f = fit(q, 13, 7.2, .98); if (!f || f.b < 2.5 || f.a < 2.7) continue; const md = mainD(f.x, f.z) - f.b, rd = riverD(f.x, f.z), shop = md < 16 || r() < .06, st = slopeAt(f.x, f.z), top = md < 26 ? 3 + Math.floor(r() * 3.6) : rd < 90 ? 3 + Math.floor(r() * 3) : 2 + Math.floor(r() * 3.2); flat(c, f, Math.max(1, top - (st > .2 ? 1 : 0)), shop, hue); } }
function town(c: Ctx): void {
  const { r, bl } = c, hue = PAINT[Math.floor(hood(c, 72) * 7)], k = clamp((outAt(...bl.c) + 900) / 900); for (const u of lots(bl.lot, 1700 + r() * 1300, 2.4 + r() * 1.8, r)) for (const q of lots(u, 260 + r() * 240, 1.2 + r() * .9, r)) {
    if (r() < .05 + .09 * k) continue; const f0 = fit(q, 13, 6.6, .95); if (!f0 || f0.b < 2.4 || f0.a < 2.6) continue; const f = f0.a > 7 ? { ...f0, a: f0.a * (.72 + r() * .28) } : f0, md = mainD(f.x, f.z) - f.b, sd = streetD(f.x, f.z) - f.b, shop = md < 22 || sd < 8 && r() < .5; if (!shop && r() < .1 + .16 * k) { if (!barred(f)) hut(c, { ...f, b: Math.min(f.b, 5) }); continue; } flat(c, f, md < 22 ? 2 + Math.floor(r() * 2.7) : r() < .45 - .3 * k ? 2 + Math.floor(r() * 1.5) : 1, shop, hue);
  }
}
/** 拾荒者的一片：废铁皮、旧车厢、木板；950 章以后一家一家换成砖房 */
function scav(c: Ctx): void { const { r, bl } = c; for (const u of lots(bl.lot, 1900 + r() * 1500, 2.2 + r() * 1.2, r)) for (const q of lots(u, 170 + r() * 190, 1.1 + r() * .8, r)) { if (r() < .07) continue; const f = fit(q, 11, 5, .95); if (!f || f.b < 1.6 || f.a < 1.8 || barred(f)) continue; const md = streetD(f.x, f.z) - f.b, back = r() < .42 ? T.pact + 6 + Math.floor(r() * 80) : undefined; if (md < 9 && r() < .5) { put(c, f, r() < .4 ? 7.4 : 4, M.Box, 'shop', { mat: 'brick', tint: jit(r, pick(r, BRK), .1), tag: 'sbflat', lit: .6 }); continue; } hut(c, f, { to: back }, .2); if (back) put(c, f, r() < .35 ? 6 : 3, M.Box, 'house', { from: back, mat: 'brick', tint: jit(r, pick(r, BRK), .1), tag: 'sbflat' }); } }
function slum(c: Ctx): void { const { r, bl } = c, k = clamp(1 + outAt(...bl.c) / 220); for (const u of lots(bl.lot, 2200 + r() * 2000, 2.4 + r() * 1.6, r)) for (const q of lots(u, 210 + r() * 230, 1.6 + r() * 1, r)) { if (r() < .1 + .46 * k) continue; const f = fit(q, 11, 5, .92); if (!f || f.b < 1.7 || f.a < 2 || barred(f)) continue; const g = grown(c, f); if (r() < .24) put(c, f, 3, M.Box, 'house', { from: g.from, mat: 'brick', tint: jit(r, pick(r, BRK), .1), tag: 'sbflat', lit: .4 }); else hut(c, f, { from: g.from }); } }
const BUSY = { inner: .8, town: .75, scav: .9, slum: .6, field: 0, far: 0, none: 0 }, seeded = (s: number) => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 12) >>> 0) / 4294967296);
export const fringe: Site['fringe'] = (m, bl, y, lod, here) => { if (bl.use >= Use.Field) return; strips(bl.lot, seeded(bl.seed ^ 0x2c7), BUSY[ward(bl.c[0], bl.c[1])], f => { if (here(f) && !barred({ ...f, b: 1.2 }, 1)) curb(m, f, y(f.x, f.z) + .16, lod); }); };
export function build(c: Ctx): boolean {
  const { bl } = c, w = ward(...bl.c); c.ruin = 0; if (bl.use === Use.Park || areaOf(bl.lot) < 70 || w === 'none' || w === 'field' || w === 'far') return true;
  if (w === 'inner') inner(c); else if (w === 'scav') scav(c); else if (w === 'slum') slum(c); else town(c); return true;
}
