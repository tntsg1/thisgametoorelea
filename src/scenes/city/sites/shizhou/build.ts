// 雄狮城的街坊：岬角和主街北段是很宽的大宅；脊背上是木房子，夹着一些底层换过墙的；东边台地是仿威兰特人的水泥房；南城最挤，全是木头；沟坡和城墙根是窝棚。
// 862 章烧掉的，几十年里先清、再搭棚、再慢慢盖回来，盖回来的多半换成了水泥。每一栋的命是推测。
import { clamp, noise2 } from '../../../../shared/noise.ts';
import { M, Use, fit, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { areaOf } from '../../poly.ts';
import type { Site } from '../../site.ts';
import type { Layer, StyName } from '../../styles.ts';
import { curb, strips } from '../laji/curb.ts';
import './face.ts';
import { ASH, CEMR, CEMW, CHAR, LIONY, MC, PLANK, RICHT, SHAKE, TIN, mx } from './kit.ts';
import { T, burntAt, lotAt, mainD, outAt, richD, riverD, shellAt, streetD, wallAt, ward } from './plan.ts';

const TARP: RGB[] = [mx(MC.vaultBlue, MC.ceramic, .16, 1.1), mx(MC.vaultBlue, MC.canvas, .3), mx(MC.olive, MC.canvas, .3, .95)], THATCH: RGB[] = [mx(MC.straw, MC.soil, .35, .9), mx(MC.straw, MC.graphite, .25, .85), mx(MC.straw, MC.canvas, .3, .95)], MUDW: RGB[] = [mx(MC.sand, MC.soil, .34, .98), mx(MC.soil, MC.sand, .5, .98), mx(MC.rust, MC.sand, .7, .94)];
type F = { x: number; z: number; ux: number; uz: number; a: number; b: number }; interface Span { from?: number; to?: number }
const barred = (f: F, m = 2): boolean => { const R = Math.max(f.a, f.b); return riverD(f.x, f.z) < R * .8 + 9 || Math.abs(wallAt(f.x, f.z)) < R + 11 || lotAt(f.x, f.z, R * .85 + m) !== undefined; };
function put(c: Ctx, f: F, h: number, m: M, sty: StyName, o: Partial<Bld> = {}): void {
  if (o.from !== undefined && o.to !== undefined && o.to <= o.from) return; const { r } = c; c.out.push({ ...f, h, m, sty, mat: 'bark', tint: jit(r, pick(r, PLANK), .08), roof: 'bark', rtint: jit(r, pick(r, SHAKE), .1), seed: Math.floor(r() * 65535), keep: 1, lean: 0, dir: 0, wear: .35 + r() * .4, green: 0, soot: r() * .1, lit: .4, hive: 0, ...o });
}
const spin = (r: () => number, f: F, k: number): F => { const a = (r() - .5) * k, C = Math.cos(a), S = Math.sin(a); return { ...f, ux: f.ux * C - f.uz * S, uz: f.uz * C + f.ux * S }; };
const hut = (c: Ctx, f: F, s: Span): void => { const { r } = c, tin = r() < .4, t = r(); put(c, spin(r, { ...f, a: Math.min(5, f.a * (.6 + r() * .3)), b: Math.min(3.4, f.b * (.6 + r() * .3)) }, .3), 2.5, M.Box, 'shack', { ...s, mat: tin ? 'corrugated' : 'bark', tint: jit(r, pick(r, tin ? TIN : PLANK), .13), tag: 'slum', roof: t < .5 ? 'corrugated' : t < .8 ? 'grass' as Layer : 'plaster', rtint: jit(r, pick(r, t < .5 ? TIN : t < .8 ? THATCH : TARP), .14), wear: .7, lit: .12 }); };
/** 水泥平顶房 */ const cem = (c: Ctx, f: F, fl: number, shop: boolean, s: Span = {}): void => { const { r } = c; put(c, { ...f, b: Math.max(2.4, f.b - .7) }, fl * 3.2, M.Box, shop ? 'shop' : 'slumflat', { ...s, mat: 'plaster', tint: jit(r, pick(r, CEMW), .06), roof: 'concrete_worn', rtint: jit(r, pick(r, CEMR), .08), tag: 'szcem', wear: .25 + r() * .35, lit: shop ? .6 : .42 }); };
/** 一栋房子的一辈子：好的 → 烧剩的架子 → 清空 → 窝棚 → 重新盖。draw 画好的样子 */
function life(c: Ctx, f: F, draw: (s: Span) => void, back: (s: Span) => void = draw): void {
  if (barred(f)) return; const { r } = c, burn = r() < burntAt(f.x, f.z), shell = r() < shellAt(f.x, f.z); if (!burn && !shell) { draw({}); return; } const at = shell ? T.raid : T.fire, clear = shell ? T.wall - Math.floor(r() * 40) : T.hold + Math.floor(r() * 60), again = clear + 14 + Math.floor(r() * r() * 170);
  draw({ to: at }); put(c, { ...f, a: f.a * .97, b: f.b * .97 }, .7 + r() * .8, M.Rubble, 'plain', { from: at, to: clear, mat: 'rubble', roof: 'rubble', tag: shell ? undefined : 'szchar', tint: jit(r, pick(r, shell ? ASH : CHAR), .12), rtint: jit(r, pick(r, ASH), .12), lit: 0, soot: r(), wear: 1 }); if (r() < .55) hut(c, f, { from: clear, to: again }); back({ from: again });
}
/** 木房子：wood 全木头，mix 底层换过墙 */
function timber(c: Ctx, f: F, fl: number, hue: RGB, shake: RGB, shop: boolean, mix: boolean): void {
  const { r } = c, wing = f.a > 5.2 && f.b > 3.6 && r() < .42, sd = r() < .5 ? -1 : 1, W = wing ? 1.9 + r() * .8 : 0, g = { ...f, x: f.x - f.ux * sd * W, z: f.z - f.uz * sd * W, a: f.a - W, b: Math.max(2.2, f.b - .75 - r() * r() * 1.5) }, tint = jit(r, r() < .6 ? hue : pick(r, PLANK), .1), rt = jit(r, r() < .7 ? shake : pick(r, SHAKE), .1), tin = r() < .1, h = (shop ? 3.5 : 2.9) + (fl - 1) * 2.8, wear = .35 + r() * .4;
  life(c, g, s => put(c, g, h, M.House, shop ? 'shop' : 'house', { ...s, tint, rtint: tin ? jit(r, pick(r, TIN), .1) : rt, roof: tin ? 'corrugated' : 'bark', tag: mix ? 'szmix' : 'szwood', wear, lit: shop ? .6 : .38 }), s => { if (r() < .62) cem(c, f, Math.min(3, fl + (r() < .3 ? 1 : 0)), shop, s); else put(c, g, h, M.House, shop ? 'shop' : 'house', { ...s, tint: jit(r, PLANK[0], .08), rtint: rt, tag: 'szmix', wear: .15, lit: .4 }); }); if (!wing) return; /* 靠着山墙接出来的偏房，矮一截，单坡顶 */ const d = 1.6 + r() * (f.b - 2.2), k = r() < .5 ? -1 : 1, A: F = { ...f, x: f.x + f.ux * sd * (f.a - W) - f.uz * k * (f.b - d - .8), z: f.z + f.uz * sd * (f.a - W) + f.ux * k * (f.b - d - .8), a: W - .05, b: d }; life(c, A, s => put(c, A, 2.3 + r() * .4, M.Box, 'shack', { ...s, tint: jit(r, tint, .12), roof: r() < .5 ? 'corrugated' : 'bark', rtint: jit(r, pick(r, r() < .5 ? TIN : SHAKE), .12), tag: 'slum', wear: .6, lit: 0 }), () => {});
}
/** 一片街坊同一批木料、同一批瓦，颜色接近 */ const hood = (c: Ctx, k: number, n: number): number => Math.floor(clamp(noise2(c.bl.c[0] / 230, c.bl.c[1] / 230, k) * .8 + .5, 0, .999) * n);
function town(c: Ctx, south: boolean): void {
  const { r, bl } = c, hue = PLANK[hood(c, 91, 5)], shake = SHAKE[hood(c, 92, 5)]; for (const u of lots(bl.lot, (south ? 1100 : 1500) + r() * 1100, (south ? 1.7 : 2.3) + r() * 1.4, r)) for (const q of lots(u, (south ? 125 : 160) + r() * r() * 210, 1 + r() * .7, r)) {
    if (r() < (south ? .03 : .06)) continue; const f = fit(q, south ? 6.6 : 7.4, 6, .985); if (!f || f.b < 2.3 || f.a < 2.5) continue; const md = mainD(f.x, f.z) - f.b, shop = md < 24 || streetD(f.x, f.z) - f.b < 9 && r() < .45, fl = md < 24 ? 2 + Math.floor(r() * 1.8) : r() < (south ? .5 : .42) ? 2 : 1; if (!south && r() < .12 || md < 24 && r() < .2) { life(c, f, s => cem(c, f, fl, shop, s)); continue; } timber(c, f, fl, hue, shake, shop, r() < (south ? .12 : .34));
  }
}
/** 东边台地：街坊方正，房子也方正，大半是水泥平顶 */
function newtown(c: Ctx): void {
  const { r, bl } = c, hue = PLANK[hood(c, 91, 5)], shake = SHAKE[hood(c, 92, 5)], k = clamp((mainD(bl.c[0], bl.c[1]) - 60) / 400); for (const u of lots(bl.lot, 1900 + r() * 1300, 2.6 + r() * 1.4, r)) for (const q of lots(u, 250 + r() * 230, 1.1 + r() * .7, r)) {
    if (r() < .07) continue; const f = fit(q, 9.5, 7.4, .95); if (!f || f.b < 2.6 || f.a < 2.8) continue; const md = mainD(f.x, f.z) - f.b, shop = md < 24 || streetD(f.x, f.z) - f.b < 9 && r() < .4, fl = md < 24 ? 2 + Math.floor(r() * 2.2) : 1 + Math.floor(r() * 1.7); if (r() < .74 - .34 * k) life(c, f, s => cem(c, f, fl, shop, s)); else timber(c, f, Math.min(2, fl), hue, shake, shop, r() < .5);
  }
}
/** 大宅：一户占一大块，正房很宽，后面两排矮的下房 */
function grand(c: Ctx): void {
  const { r, bl } = c; for (const q of lots(bl.lot, 3000 + r() * 2200, 4 + r() * 2, r)) { const f = fit(q, 36, 26, .95); if (!f || f.b < 3) continue; if (f.b < 11 || f.a < 11) { for (const u of lots(q, 420, 1.8, r)) { const g = fit(u, 15, 7, .94); if (g && g.b > 2.6 && g.a > 3) life(c, g, s => cem(c, g, 2, mainD(g.x, g.z) - g.b < 24, s)); } continue; }
    const wall = jit(r, pick(r, LIONY), .05), tile = jit(r, pick(r, RICHT), .06), near = richD(f.x, f.z) < 90, h = near || r() < .5 ? 8.4 : 5.2, d = Math.min(8.5, f.b * .34), a = Math.min(f.a - 1.5, near ? 30 : 21), off = f.b - d - (near ? 7.5 : 5), G: F = { ...f, x: f.x + f.uz * off, z: f.z - f.ux * off, a, b: d }; life(c, G, s => put(c, G, h, M.House, 'castle', { ...s, mat: 'plaster', tint: wall, roof: 'roof_tile', rtint: tile, tag: 'szvilla', wear: .12 + r() * .2, lit: .55 }));
    const t = -f.b + 3.4; for (const g of [-1, 1]) { if (r() < .2 || f.a < 13) continue; const s = g * (f.a - 3.2), l = Math.min(9, f.b * .4), S: F = { x: f.x + f.ux * s + f.uz * (t + l), z: f.z + f.uz * s - f.ux * (t + l), ux: -f.uz * g, uz: f.ux * g, a: l, b: 2.7 }; life(c, S, sp => put(c, S, 3.2, M.House, 'house', { ...sp, mat: 'plaster', tint: jit(r, wall, .08), roof: 'roof_tile', rtint: tile, lit: .3 })); }
  }
}
function maze(c: Ctx, thin: number): void {
  const { r, bl } = c; for (const u of lots(bl.lot, 2200 + r() * 2000, 2.4 + r() * 1.4, r)) for (const q of lots(u, 190 + r() * 200, 1.3 + r() * .8, r)) { if (r() < thin) continue; const f0 = fit(q, 11, 4.8, .95); if (!f0 || f0.b < 1.6 || f0.a < 1.8) continue; const f = spin(r, f0, .14); if (barred(f)) continue; const tin = r() < .3, t = r(), burn = r() < burntAt(f.x, f.z) * .95, o: Partial<Bld> = { mat: tin ? pick(r, ['corrugated', 'rust'] as Layer[]) : r() < .7 ? 'bark' : 'plaster', tint: jit(r, pick(r, tin ? TIN : r() < .7 ? PLANK : MUDW), .12), tag: 'slum', roof: t < .36 ? 'corrugated' : t < .66 ? 'grass' as Layer : t < .76 ? 'plaster' : 'bark', rtint: jit(r, pick(r, t < .36 ? TIN : t < .66 ? THATCH : t < .76 ? TARP : SHAKE), .13), wear: .6 + r() * .3, lit: .14 }; put(c, f, r() < .14 ? 5 : 2.6, M.Box, 'shack', { ...o, to: burn ? T.fire : undefined }); if (burn) { const at = T.hold + Math.floor(r() * 22); put(c, f, .6, M.Rubble, 'plain', { from: T.fire, to: at, mat: 'rubble', roof: 'rubble', tag: 'szchar', tint: jit(r, pick(r, CHAR), .1), rtint: jit(r, pick(r, ASH), .1), lit: 0, soot: r(), wear: 1 }); hut(c, f, { from: at }); } }
}
function edge(c: Ctx, k: number): void { const { r, bl } = c; for (const q of lots(bl.lot, 230 + r() * 260, 1.8, r)) { if (r() < .08 + .62 * k) continue; const f0 = fit(q, 9, 5.4, .86); if (!f0 || f0.b < 1.8) continue; if (streetD(f0.x, f0.z) - f0.b < 16 && r() < .8) { timber(c, f0, r() < .3 ? 2 : 1, pick(r, PLANK), pick(r, SHAKE), r() < .7, r() < .2); continue; } const f = spin(r, f0, .3); if (barred(f)) continue; const gone = f.z > 4600 && r() < .85; if (!gone) hut(c, f, {}); else { hut(c, f, { to: T.mass }); if (r() < .7) hut(c, f, { from: T.mend + Math.floor(r() * 70) }); } } }
const BUSY = { grand: .22, new: .7, town: .85, south: .9, slum: .6, edge: .3, field: 0, none: 0 }, seeded = (s: number) => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 12) >>> 0) / 4294967296);
export const fringe: Site['fringe'] = (m, bl, y, lod, here) => { if (bl.use >= Use.Field || burntAt(bl.c[0], bl.c[1]) > .4) return; strips(bl.lot, seeded(bl.seed ^ 0x2c7), BUSY[ward(bl.c[0], bl.c[1])], f => { if (here(f) && !barred({ ...f, b: 1.2 }, 1)) curb(m, f, y(f.x, f.z) + .16, lod); }); };
export function build(c: Ctx): boolean {
  const { bl } = c, [x, z] = bl.c, w = ward(x, z); c.ruin = 0; if (bl.use === Use.Park || areaOf(bl.lot) < 80 || w === 'none' || w === 'field') return true;
  if (w === 'grand') grand(c); else if (w === 'new') newtown(c); else if (w === 'slum') maze(c, .07); else if (w === 'edge') edge(c, clamp(1 + outAt(x, z) / 260)); else town(c, w === 'south'); return true;
}
