// 金加仑港的街坊。解放以前是挤成一片的土坯房和窝棚，北部城区是四四方方的平顶民房（696、697、707）；七百多章起一个街坊一个街坊地换成廉租楼（770）；一千零三十章以后主街两边立起高楼（1032）。
// 每个街坊什么时候拆、换成什么样是推测。楼的起止章号写在记录上，同一套街道一直用到底。
import { clamp, noise2 } from '../../../../shared/noise.ts';
import { M, PAL, Use, fit, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { TIN } from '../../kit.ts';
import { areaOf } from '../../poly.ts';
import { C as MC, mx } from '../../pal.ts';
import { wn, type Site } from '../../site.ts';
import type { Layer, StyName } from '../../styles.ts';
import { curb, strips } from '../laji/curb.ts';
import { LOTS, T, dry, gapAt, grownAt, inside, outAt, renewAt, ward, warAt } from './plan.ts';
import { sdPoly } from '../../poly.ts';

const { canvas, ceramic, concrete, graphite, hazard, olive, rust, sand, scarlet, soil, straw, vaultBlue } = MC;
/** 刷过石灰水的墙：赭黄、土红、淡青、粉、白 */ export const LIME: RGB[] = [mx(sand, ceramic, .42, 1), mx(mx(rust, sand, .45), ceramic, .3, .98), mx(mx(vaultBlue, olive, .3), ceramic, .62, .98), mx(mx(scarlet, sand, .5), ceramic, .55, .98), mx(ceramic, sand, .25, .98), mx(hazard, ceramic, .55, .92), mx(mx(olive, vaultBlue, .35), ceramic, .5, .95)];
/** 土坯 */ const MUD: RGB[] = [mx(soil, sand, .55, 1), mx(rust, sand, .6, .92), mx(soil, canvas, .5, .95), mx(rust, soil, .5, .95), mx(sand, canvas, .4, .92)];
const THATCH: RGB[] = [mx(straw, soil, .35, .9), mx(straw, graphite, .25, .85), mx(straw, canvas, .3, .95)], FLAT: RGB[] = [mx(sand, concrete, .5, .95), mx(rust, concrete, .6, .9), mx(concrete, canvas, .4, .95), mx(soil, concrete, .55, .95)];
const BRICK: RGB[] = [mx(rust, concrete, .3, .92), mx(rust, graphite, .22, .95), mx(rust, sand, .35, .92)];
/** 廉租楼：一个街坊一种颜色 */ const PANEL: RGB[] = [mx(ceramic, sand, .3, .98), mx(ceramic, concrete, .4, .98), mx(mx(vaultBlue, ceramic, .8), concrete, .15), mx(mx(olive, ceramic, .78), sand, .15), mx(mx(rust, ceramic, .72), sand, .2), mx(mx(hazard, ceramic, .74), concrete, .2)];
type F = { x: number; z: number; ux: number; uz: number; a: number; b: number };
const barred = (f: F): boolean => { const R = Math.max(f.a, f.b); if (dry(f.x, f.z) < R + 12) return true; return LOTS.some(q => { const b = q[1]; if (Math.abs(f.x - b[0][0]) > 4600) return false; return sdPoly(b, f.x, f.z) < R + 2; }); };
function put(c: Ctx, f: F, h: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined {
  if (barred(f)) return undefined; const { r } = c, b: Bld = { ...f, h, m, sty, mat: 'plaster', tint: jit(r, pick(r, LIME)), roof: 'concrete_worn', rtint: jit(r, pick(r, FLAT), .1), seed: Math.floor(r() * 65535), keep: 1, lean: 0, dir: 0, wear: .5 + r() * .4, green: r() * .04, soot: r() * .15, lit: .4, hive: 0, ...o }; if (b.from !== undefined && b.to !== undefined && b.to <= b.from) return undefined; c.out.push(b); return b;
}
interface Span { from?: number; to?: number }
const spin = (r: () => number, f: F, k: number): F => { const a = (r() - .5) * k, C = Math.cos(a), S = Math.sin(a); return { ...f, ux: f.ux * C - f.uz * S, uz: f.uz * C + f.ux * S }; };

/** 窝棚和土坯房：一条一条挤着，中间是一两米宽的巷子。打过仗的地方塌掉一部分，剩下的带着烟熏 */
function maze(c: Ctx, s: Span, war: number) {
  const { r, bl } = c, hood = clamp(noise2(bl.c[0] / 210, bl.c[1] / 210, 152) * .8 + .5, 0, .999); for (const u of lots(bl.lot, 2300 + r() * 2300, 3 + r() * 1.6, r)) for (const q of lots(u, 250 + r() * 260, 1.5 + r() * .9, r)) {
    const t = r(); if (t < .04) continue; const f0 = fit(q, 14, 5.4, .97); if (!f0 || f0.b < 1.5 || f0.a < 1.8) continue; const f = spin(r, f0, .13), k = r(), hit = r() < war * .62, two = k > .72, tin = k < .34, to = hit ? Math.min(s.to ?? 9999, T.battle) : s.to, soot = r() < war * .5 ? .35 + r() * .4 : r() * .14;
    if (k > .94) put(c, { ...f, a: Math.min(f.a, 7) }, 2.6 * (3 + Math.floor(r() * 2)), M.Box, 'slumflat', { ...s, to, mat: r() < .5 ? 'brick' : 'plaster', tint: jit(r, pick(r, r() < .4 ? BRICK : LIME), .1), soot });
    else put(c, f, two ? 5.2 : 2.6, M.Box, 'shack', { ...s, to, mat: tin ? pick(r, ['corrugated', 'rust', 'bark'] as Layer[]) : r() < .72 ? 'plaster' : 'brick', tint: jit(r, tin ? pick(r, TIN) : pick(r, r() < .62 ? MUD : r() < .7 ? LIME : BRICK), .14), tag: 'slum', roof: r() < .12 + hood * .76 ? 'corrugated' : r() < .5 ? 'grass' as Layer : 'concrete_worn', rtint: jit(r, r() < .1 + hood * .7 ? pick(r, TIN) : r() < .55 ? pick(r, THATCH) : pick(r, MUD), .16), wear: .6 + r() * .35, soot, lit: .12 + r() * .16 });
    if (hit) heap(c, f, { from: T.battle, to: s.to ?? T.renew });
  }
}
const heap = (c: Ctx, f: F, s: Span) => put(c, { ...f, a: f.a * .92, b: f.b * .92 }, .8 + c.r() * 1.1, M.Rubble, 'plain', { ...s, mat: 'rubble', roof: 'rubble', tint: jit(c.r, pick(c.r, MUD), .1), rtint: jit(c.r, pick(c.r, MUD), .1), lit: 0, soot: .2 + c.r() * .4 });
/** 克拉芭市场四周：四四方方的平顶民房，两三层，一家挨一家 */
function square(c: Ctx, s: Span, war: number) {
  const { r, bl } = c; for (const q of lots(bl.lot, 190 + r() * 130, 1.5 + r() * .9, r)) { if (r() < .04) continue; const f = fit(q, 8.4, 7, .96); if (!f || f.b < 2.4) continue; const hit = r() < war * .5, fl = 1 + Math.floor(r() * 2.6), to = hit ? Math.min(s.to ?? 9999, T.battle) : s.to; put(c, f, fl * 2.95, M.Box, 'slumflat', { ...s, to, mat: r() < .2 ? 'brick' : 'plaster', tint: jit(r, pick(r, r() < .5 ? LIME : MUD), .1), rtint: jit(r, pick(r, FLAT), .1), soot: r() < war * .5 ? .3 + r() * .4 : r() * .12, lit: .2 }); if (hit) heap(c, f, { from: T.battle, to: s.to ?? T.renew }); }
}
/** 骑士一路外侧、港口两边：三四层的骑楼铺面 */
function old(c: Ctx, s: Span) {
  const { r, bl } = c; for (const q of lots(bl.lot, 330 + r() * 360, 1.8, r)) { const f = fit(q, 13, 8.4, .97), t = r(); if (!f || f.b < 2.8 || t < .03) continue; put(c, f, 3.35 * (2 + Math.floor(r() * 2.6)), t > .92 && f.b > 6 ? M.Ell : M.Box, t < .62 ? 'shop' : 'flatOld', { ...s, mat: t < .25 ? 'brick' : 'plaster', tint: jit(r, pick(r, t < .25 ? BRICK : LIME), .08), roof: r() < .24 ? 'corrugated' : 'concrete_worn', rtint: jit(r, pick(r, r() < .24 ? TIN : FLAT), .1), wear: .3 + r() * .4, lit: .45 }); }
}
/** 翻建以后的街坊，三种：联盟式的廉租板楼，五六层，一排一排；自己盖的三到五层小楼，一家一个颜色；带院子的新村，中间一栋菜场、学校或者诊所 */
function rent(c: Ctx, s: Span, seed: number) {
  const { r, bl } = c, t = r(), tint = PANEL[seed % PANEL.length], fl = 5 + seed % 2;
  if (t < .34) { for (const q of lots(bl.lot, 230 + r() * 160, 1.7 + r(), r)) { if (r() < .07) continue; const f = fit(q, 10, 7, .95); if (!f || f.b < 2.6) continue; const brick = r() < .22; put(c, f, 3 * (2 + Math.floor(r() * 3.4)), M.Box, r() < .4 ? 'shop' : 'flatBay', { ...s, mat: brick ? 'brick' : 'plaster', tint: jit(r, pick(r, brick ? BRICK : LIME), .09), roof: r() < .2 ? 'corrugated' : 'concrete_worn', rtint: jit(r, r() < .2 ? pick(r, TIN) : pick(r, FLAT), .14), wear: .12 + r() * .3, green: 0, soot: r() * .06, lit: .6 }); } return; }
  const yard = t > .72; let hall = yard; for (const q of lots(bl.lot, yard ? 900 + r() * 300 : 1350 + r() * 900, yard ? 12 : 10, r)) { const f = fit(q, yard ? 23 : 36, 5.8, .94); if (!f || f.b < 4.2 || f.a < 7) continue;
    if (hall && f.a > 12) { hall = false; const g = fit(q, 24, 13, .9)!, v = r(); put(c, g, v < .5 ? 7 : 10.5, v < .5 ? M.Shed : M.Ell, v < .5 ? 'shed' : 'office', { ...s, mat: v < .5 ? 'corrugated' : 'plaster', tint: jit(r, v < .5 ? pick(r, PAL.shed) : LIME[4], .06), roof: v < .5 ? 'corrugated' : 'concrete_worn', rtint: jit(r, pick(r, v < .5 ? PAL.shed : FLAT), .1), wear: .15, lit: .6 }); continue; }
    if (r() < .06) continue; const tile = seed % 3 === 1; put(c, f, 2.8 * (fl - (r() < .25 ? 1 : 0)), M.Box, r() < .3 ? 'balc' : 'panel', { ...s, mat: r() < .6 ? 'concrete_panel' : 'plaster', tint: jit(r, tint, .07), roof: tile ? 'roof_tile' : 'concrete_worn', rtint: jit(r, tile ? mx(rust, concrete, .35, .9) : FLAT[(seed >> 1) % 4], .1), wear: .15 + r() * .25, green: 0, soot: r() * .06, lit: .6 }); }
}
/** 新城的高楼：十几到二十几层 */
function high(c: Ctx, s: Span, core: number) {
  const { r, bl } = c; for (const q of lots(bl.lot, 1700 + r() * 1300, 11, r)) { const f = fit(q, 17, 11.5, .8); if (!f || f.b < 6) continue; const t = r(), glass = t < .22 + .2 * core; put(c, f, (glass ? 3.9 : 3) * (11 + Math.floor(r() * 9 + 6 * core)), !glass && t > .7 ? M.Ell : M.Box, glass ? (t < .15 ? 'curtain' : 'ribbon') : t < .75 ? 'flatBay' : 'balc', { ...s, mat: glass ? 'concrete' : 'plaster', tint: jit(r, glass ? pick(r, PAL.glass) : pick(r, PANEL), .05), wear: .05 + r() * .1, green: 0, soot: 0, lit: .7 }); }
}
/** 工厂：锯齿顶的纺织厂、染坊的砖楼、水塔和烟囱 */
function mill(c: Ctx, s: Span) {
  const { r, bl } = c; for (const q of lots(bl.lot, 3600 + r() * 5200, 9 + r() * 4, r)) { const f = fit(q, 56, 24, .9), t = r(); if (!f || f.b < 6) continue;
    if (t < .7) { const brick = r() < .45, b = put(c, f, 7 + r() * 4, M.Shed, 'shed', { ...s, mat: brick ? 'brick' : 'corrugated', tint: jit(r, brick ? pick(r, BRICK) : pick(r, PAL.shed), .1), roof: 'corrugated', rtint: jit(r, pick(r, PAL.shed), .12), wear: .15 + r() * .25, soot: .08 + r() * .2, lit: .6 }); if (b && r() < .22) c.out.push({ ...b, x: b.x + b.ux * (b.a + 4), z: b.z + b.uz * (b.a + 4), a: 1.7, b: 1.7, h: 26 + r() * 14, m: M.Chimney, sty: 'plain', mat: 'brick', tint: jit(r, BRICK[1]), seed: b.seed + 1 & 65535, lit: 0 }); }
    else put(c, { ...f, a: Math.min(f.a, 26), b: Math.min(f.b, 9) }, 3.6 * (3 + Math.floor(r() * 2)), M.Box, t < .85 ? 'plant' : 'office', { ...s, mat: 'brick', tint: jit(r, pick(r, BRICK), .08), wear: .2, lit: .65 }); }
}
/** 城缘：带菜地的草顶土屋，越往外越稀 */
function edge(c: Ctx, s: Span) { const { r, bl } = c; for (const q of lots(bl.lot, 620 + r() * 700, 4, r)) { const e = clamp((outAt(...bl.c) + 160) / 460); if (r() < .22 + .6 * e) continue; const f = fit(q, 6.5, 4.6, .6); if (!f || f.b < 2) continue; const th = r() < .6; put(c, spin(r, f, .5), r() < .15 ? 5.2 : 2.6, M.Box, 'shack', { ...s, mat: r() < .7 ? 'plaster' : 'bark', tint: jit(r, pick(r, MUD), .12), tag: 'slum', roof: th ? 'grass' as Layer : 'corrugated', rtint: jit(r, pick(r, th ? THATCH : TIN), .14), lit: .1 }); } }

const BUSY = { old: .9, maze: .62, square: .95, mill: .2, edge: .12, field: 0, none: 0 };
export const fringe: Site['fringe'] = (m, bl, y, lod, here) => { if (bl.use >= Use.Field) return; const [x, z] = bl.c, w = ward(x, z); strips(bl.lot, seeded(bl.seed ^ 0x2c7), BUSY[w], f => { if (here(f) && !barred({ ...f, b: 1.2 }) && gapAt(f.x, f.z) > 0) curb(m, f, y(f.x, f.z) + .16, lod); }); };
const seeded = (s: number) => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 12) >>> 0) / 4294967296);

export function build(c: Ctx): boolean {
  const { bl, r } = c, [x, z] = bl.c, w = ward(x, z); c.ruin = 0; if (bl.use === Use.Park || areaOf(bl.lot) < 90) return true; const k = r(), centre = clamp(1 - Math.hypot(x / 3600, (z + 2400) / 3600)), war = z > -2100 ? 0 : warAt(x, z), dice = Math.floor(clamp(.5 + .6 * wn(x, z, 700, 93), 0, .999) * 6) + 6 * Math.floor(r() * 5), at = renewAt(x, z);
  // 总督府门前拆出来的空地：停火以后先清完碎砖，再盖成一片住宅（710、714）
  if (gapAt(x, z) < 0) { maze(c, { to: T.gap }, 0); for (const q of lots(bl.lot, 420, 2, r)) { if (r() < .35) continue; const f = fit(q, 11, 8, .9); if (f && f.b > 2) heap(c, f, { from: T.gap, to: 716 }); } rent(c, { from: 716 }, dice); return true; }
  if (w === 'none') return true; if (w === 'field') { if (grownAt(x, z)) rent(c, { from: 800 + Math.floor(k * 28) }, dice); return true; }
  const tall = k < .1 + .24 * centre && w !== 'edge' ? T.cars + Math.floor(r() * 4) : undefined;
  if (w === 'old') { old(c, { to: tall }); if (tall) high(c, { from: tall }, centre); return true; }
  if (w === 'edge') { edge(c, { to: at }); if (at < 9999) rent(c, { from: at }, dice); return true; }
  if (w === 'mill') { maze(c, { to: at }, 0); if (k < .74) mill(c, { from: at + Math.floor(r() * 3) }); else rent(c, { from: at + 3 }, dice); return true; }
  if (w === 'square') square(c, { to: at }, war); else maze(c, { to: at }, war); if (at < T.cars) rent(c, { from: at + (r() < .3 ? 1 : 0), to: tall }, dice); else if (!tall) rent(c, { from: at + 1 }, dice); if (tall) high(c, { from: Math.max(tall, at + 1) }, centre); return true;
}
void inside; void concrete; void wn;
