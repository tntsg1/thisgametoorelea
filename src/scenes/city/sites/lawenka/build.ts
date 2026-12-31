// 拉文卡的街坊。厂区里是工棚：一排排一样的长屋、砖楼、食堂、小作坊；河边街是军团的办公楼和铺面；对岸是殖民者的白墙房子和旧城区；码头后面是货栈。
// 944 挨过轰炸的先是断墙，以后重盖；961 起工棚一片片拆成工地；沿河和沿沙漠公路的高楼 1000 章前后陆续封顶。每一栋哪年盖、哪年塌是推测。
import { clamp } from '../../../../shared/noise.ts';
import { M, Use, fit, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { C as MC, mx } from '../../pal.ts';
import { areaOf } from '../../poly.ts';
import type { Site } from '../../site.ts';
import type { StyName } from '../../styles.ts';
import { curb, strips } from '../laji/curb.ts';
import '../xifan/face.ts';
import { DSLATE, GRANITE, INNS, TENE, TIN2, WHITE } from '../yongye/kit.ts';
import { T, dry, fro, FW, lotAt, outN, railD, riv, ward, wn, type Ward } from './plan.ts';

/** 高楼、新工房按这几批完工 */ const RISE = [968, 984, 1000, 1016, 1030, 1043], FIX = [948, 955, T.site]; export const STEPS = [...RISE, ...FIX];
const FLAT: RGB[] = [mx(MC.concrete, MC.graphite, .3, .9), mx(MC.concrete, MC.sand, .35, .88), mx(MC.asphalt, MC.concrete, .5, .95)], BRICK: RGB[] = [mx(MC.rust, MC.concrete, .42, .84), mx(MC.rust, MC.graphite, .3, .86), mx(MC.rust, MC.soil, .35, .9)], PRE: RGB[] = [mx(MC.ceramic, MC.concrete, .2), mx(MC.alloy, MC.ceramic, .4), mx(MC.concrete, MC.ceramic, .35), mx(MC.vaultBlue, MC.ceramic, .7)], SOOTY: RGB[] = [mx(MC.concrete, MC.graphite, .45, .8), mx(MC.rust, MC.graphite, .5, .75), mx(MC.concrete, MC.soil, .4, .8), mx(MC.sand, MC.graphite, .4, .85)];
type F = { x: number; z: number; ux: number; uz: number; a: number; b: number }; interface Span { from?: number; to?: number }
const barred = (f: F, m = 2): boolean => { const R = Math.max(f.a, f.b); return dry(f.x, f.z) < R + 14 || lotAt(f.x, f.z, R * .85 + m) !== undefined || railD(f.x, f.z) < R * .8 + 9; };
function put(c: Ctx, f: F, h: number, m: M, sty: StyName, o: Partial<Bld> & Span = {}): Bld | undefined {
  if (barred(f) || o.from !== undefined && o.to !== undefined && o.to <= o.from) return undefined; const { r } = c, b: Bld = { ...f, h, m, sty, mat: 'plaster', tint: jit(r, pick(r, WHITE)), roof: 'concrete_worn', rtint: jit(r, pick(r, FLAT), .1), seed: Math.floor(r() * 65535), keep: 1, lean: 0, dir: 0, green: 0, wear: .35 + r() * .3, soot: .04 + r() * .06, lit: .35, hive: 0, ...o }; c.out.push(b); return b;
}
const spin = (r: () => number, f: F, k: number): F => { const a = (r() - .5) * k, C = Math.cos(a), S = Math.sin(a); return { ...f, ux: f.ux * C - f.uz * S, uz: f.uz * C + f.ux * S }; };
/** 944 挨炸的程度：厂区东头和南边最重，北岸几乎没挨 */
export const hitAt = (x: number, z: number): number => { const [s, t] = fro(FW, x, z); return t < -2700 ? .03 : .1 + .24 * clamp((s + 1000) / 6000) + .16 * clamp((t - 600) / 1300); };
/** 盖起来、944 炸掉一部分、修好。修好以后样子不变，只是新一点 */
function war(c: Ctx, f: F, h: number, m: M, sty: StyName, o: Partial<Bld> & Span): void {
  const { r } = c, end = o.to ?? 1e9; if (r() >= hitAt(f.x, f.z)) { put(c, f, h, m, sty, { from: 1, ...o }); return; } const dust = mx((o.tint ?? FLAT[0]) as RGB, MC.graphite, .35, .7), fix = pick(r, FIX); put(c, f, h, m, sty, { from: 1, ...o, to: T.siege }); put(c, f, h, M.Frame, 'plain', { from: T.siege, to: Math.min(fix, end), mat: 'concrete', tint: jit(r, dust, .08), rtint: jit(r, dust, .1), keep: .2 + r() * .45, wear: 1, soot: .8, lit: 0 });
  if (r() < .7) put(c, { ...f, a: f.a * .96, b: f.b * .96 }, 1 + r() * 1.6, M.Rubble, 'plain', { from: T.siege, to: Math.min(fix, end), mat: 'rubble', roof: 'rubble', tint: jit(r, dust, .1), rtint: jit(r, dust, .1), lit: 0, soot: .4 }); if (fix < end) put(c, f, h, m, sty, { ...o, from: fix, wear: .12, soot: .03 });
}
/** 战前：冶炼区工人和工程师住的白楼；三年战争以后只剩空壳子 */
function before(c: Ctx, k: Ward): void {
  const { r, bl } = c, yard = k === 'gong' || k === 'gang'; for (const q of lots(bl.lot, (yard ? 5200 : 2100) * (.8 + r() * .5), 9 + r() * 5, r)) { if (r() < (k === 'zhi' ? .4 : .14)) continue; const f = fit(q, yard ? 46 : 26, yard ? 20 : 11, .84); if (!f || f.b < 4) continue; const tint = jit(r, pick(r, PRE), .05), h = yard ? 14 + r() * 16 : k === 'jie' ? 40 + r() * 100 : 18 + r() * 44, sty: StyName = yard ? 'plant' : h > 50 ? pick(r, ['curtain', 'ribbon', 'grid'] as StyName[]) : pick(r, ['flat', 'balc', 'office'] as StyName[]);
    put(c, f, h, yard ? M.Shed : h > 50 ? M.Tower : M.Slab, sty, { to: 0, mat: yard ? 'concrete_panel' : 'concrete', tint: yard ? jit(r, PRE[0], .04) : tint, ...(yard ? { roof: 'concrete_panel' as const, rtint: jit(r, r() < .22 ? mx(MC.hazard, MC.ceramic, .35) : r() < .4 ? mx(MC.glass, MC.graphite, .4) : PRE[0], .05) } : {}), wear: .05, soot: 0, lit: .7 }); if (r() < (k === 'jiu' ? .6 : .35)) put(c, f, h * (.2 + r() * .5), M.Frame, 'plain', { from: 0, to: 1, mat: 'concrete', tint: mx(tint, MC.graphite, .3, .75), keep: .25 + r() * .4, wear: 1, soot: .7, lit: 0 }); }
}
/** 新盖的高楼：先是工地上的框架，下一批完工 */
function tower(c: Ctx, f: F, h: number, k: number, o: { flat?: boolean } = {}): void {
  const { r } = c, done = RISE[k], start = k ? RISE[k - 1] : T.site, tint = jit(r, pick(r, PRE), .04); put(c, f, h * .62, M.Frame, 'plain', { from: start, to: done, mat: 'concrete', tint: GRANITE[1], keep: .9, wear: .06, soot: 0, lit: 0 }); put(c, f, h, o.flat ? M.Slab : M.Tower, o.flat ? pick(r, ['flat', 'balc'] as StyName[]) : pick(r, ['curtain', 'ribbon', 'grid', 'balc'] as StyName[]), { from: done, mat: 'concrete', tint, rtint: FLAT[0], wear: .04, soot: 0, lit: .68 });
}
/** 工棚：一个街坊只有一种房子，横平竖直排满；几个街坊夹一片砖楼或者小作坊 */
function barrack(c: Ctx): void {
  const { r, bl } = c, [x, z] = bl.c, v = wn(x, z, 700, 51) + .4 * wn(x, z, 170, 52), kind = v > .42 ? 2 : v < -.36 ? 1 : 0, tint = pick(r, kind === 1 ? BRICK : SOOTY), tin = pick(r, TIN2), go = r() < .72 ? Math.floor(r() * RISE.length * .99) : -1, start = go < 0 ? 1e9 : go ? RISE[go - 1] : T.site;
  for (const q of lots(bl.lot, kind === 0 ? 620 : kind === 1 ? 900 : 2600, kind === 0 ? 3.4 : 5, r)) { if (r() < .05) continue; const f = fit(q, kind === 0 ? 27 : kind === 1 ? 22 : 34, kind === 0 ? 4.6 : kind === 1 ? 7 : 16, .92); if (!f || f.b < 2.2 || f.a < 5) continue; const o: Partial<Bld> & Span = { to: start, tint: jit(r, tint, .06), wear: .6, soot: .2 };
    if (kind === 0) war(c, f, r() < .3 ? 5.8 : 3.1, M.House, 'shack', { ...o, mat: 'plaster', roof: 'corrugated', rtint: jit(r, tin, .1), lit: .34 }); else if (kind === 1) war(c, f, 3 * (3 + Math.floor(r() * 2)), M.Box, 'slumflat', { ...o, mat: 'brick', lit: .5 }); else war(c, f, 6 + r() * 4, M.Shed, 'shed', { ...o, mat: r() < .5 ? 'brick' : 'corrugated', roof: 'corrugated', rtint: jit(r, tin, .1), lit: .5 }); }
  if (go >= 0) for (const q of lots(bl.lot, 1300 + r() * 500, 9, r)) { const f = fit(q, 25, 6.6, .84); if (!f || f.b < 3.4) continue; tower(c, f, 3 * (6 + Math.floor(r() * 7)), go, { flat: true }); }
}
/** 河边街：军团的事务所、军官公寓、铺面；接管以后一栋栋换成高楼 */
function river(c: Ctx): void {
  const { r, bl } = c, near = clamp(1 - (riv(...bl.c) - 80) / 420); for (const q of lots(bl.lot, 900 + r() * 700, 3.4 + r() * 3, r)) { if (r() < .07) continue; const f = fit(q, 20, 11, .88); if (!f || f.b < 4) continue; const fl = 3 + Math.floor(r() * 3.4), go = r() < .34 + .4 * near ? Math.floor(r() * RISE.length * .99) : -1, t = r(); war(c, f, 3.6 * fl + 1, M.Box, t < .4 ? 'office' : t < .7 ? 'hotel' : 'shop', { to: go < 0 ? 1e9 : go ? RISE[go - 1] : T.site, mat: 'concrete', tint: jit(r, pick(r, t < .7 ? GRANITE : INNS), .05), rtint: jit(r, pick(r, FLAT), .06), wear: .3, soot: .1, lit: .6 }); if (go >= 0) tower(c, f, 46 + r() ** 1.6 * 150 * (.5 + near * .6), go); }
}
/** 码头后面的货栈 */
function depot(c: Ctx): void { const { r, bl } = c; for (const q of lots(bl.lot, 3600 + r() * 3600, 9, r)) { const f = fit(q, 56, 20, .9); if (!f || f.b < 6) continue; const brick = r() < .4; war(c, f, 8 + r() * 4, M.Shed, 'shed', { mat: brick ? 'brick' : 'corrugated', tint: jit(r, pick(r, brick ? BRICK : TIN2), .08), roof: 'corrugated', rtint: jit(r, pick(r, TIN2), .1), wear: .45, soot: .14, lit: .5 }); } }
/** 殖民者的街：白墙深瓦，桥头密、往外是带院子的房子 */
function colony(c: Ctx): void {
  const { r, bl } = c, [a, b] = fro({ x: -900, z: -4700, g: -.31 }, ...bl.c), mid = clamp(1.3 - Math.hypot(a + 470, b - 1200) / 1500), edge = riv(...bl.c) < 520, tile = pick(r, DSLATE), tint = pick(r, WHITE); for (const q of lots(bl.lot, mid > .5 ? 460 + r() * 240 : 900 + r() * 500, mid > .5 ? 2.2 : 5 + r() * 3, r)) { if (r() < .1) continue; const f = fit(q, mid > .5 ? 14 : 8.6, mid > .5 ? 6.6 : 5.6, mid > .5 ? .9 : .62); if (!f || f.b < 3) continue; const go = edge && r() < .26 ? Math.floor(r() * RISE.length * .99) : -1, o: Partial<Bld> & Span = { to: go < 0 ? 1e9 : go ? RISE[go - 1] : T.site, tint: jit(r, mid > .5 && r() < .3 ? pick(r, INNS) : tint, .03), roof: 'roof_tile', rtint: jit(r, tile, .06), wear: .14, lit: .64 };
    war(c, mid > .5 ? f : spin(r, f, .1), mid > .5 ? 3.3 * (2 + Math.floor(r() * 2.4)) + .5 : 3.3 * (r() < .7 ? 2 : 1) + .4, r() < .16 && f.b > 5 ? M.Ell : M.House, mid > .4 && r() < .4 ? 'shop' : 'house', o); if (go >= 0) tower(c, { ...f, a: Math.min(f.a * 1.2, 15), b: Math.min(f.b * 1.4, 11) }, 40 + r() * 90, go); }
}
/** 旧城区：战前留下的楼缺着顶住人，中间挤着自己盖的房子；948 以后一栋栋翻新 */
function old(c: Ctx): void {
  const { r, bl } = c; for (const q of lots(bl.lot, 420 + r() * 520, 1.6 + r() * 1.4, r)) { if (r() < .08) continue; const f = fit(q, 15, 7, .93); if (!f || f.b < 2.8) continue; const t = r(), fix = pick(r, [...FIX, ...RISE]); if (t < .22 && f.b > 5) { const h = 14 + r() * 26, tint = jit(r, pick(r, PRE), .08); put(c, f, h, M.Slab, 'flatOld', { from: 1, to: fix, mat: 'concrete', tint: mx(tint, MC.graphite, .28, .85), keep: .72 + r() * .2, wear: .95, green: .08, soot: .3, lit: .3 }); put(c, f, h, M.Slab, 'flat', { from: fix, mat: 'concrete', tint, wear: .08, soot: 0, lit: .6 }); continue; }
    const h = t < .55 ? 2.9 * (1 + Math.floor(r() * 2)) + .3 : 2.9 * (2 + Math.floor(r() * 2.6)) + .4, b: Partial<Bld> = { mat: 'plaster', tint: jit(r, pick(r, TENE), .07), roof: t < .55 ? 'corrugated' : 'concrete_worn', rtint: jit(r, pick(r, t < .55 ? TIN2 : FLAT), .1) }; put(c, f, h, M.Box, t < .55 ? 'shack' : 'flatOld', { ...b, from: 1, to: fix, wear: .75, lit: .4 }); put(c, f, h, M.Box, t < .55 ? 'shop' : 'flatOld', { ...b, from: fix, wear: .15, soot: 0, lit: .55 }); }
}
const BUSY: Partial<Record<Ward, number>> = { gong: .7, jie: .6, gang: .5, zhi: .22, jiu: .8 }, seeded = (s: number) => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 12) >>> 0) / 4294967296);
export const fringe: Site['fringe'] = (m, bl, y, lod, here) => { if (bl.use >= Use.Field) return; const k = BUSY[ward(...bl.c)]; if (k) strips(bl.lot, seeded(bl.seed ^ 0x2c7), k, f => { if (here(f) && !barred({ ...f, b: 1.2 })) curb(m, f, y(f.x, f.z) + .16, lod); }); };
export function build(c: Ctx): boolean {
  const { bl } = c, k = ward(...bl.c); c.ruin = 0; if (bl.use === Use.Park || areaOf(bl.lot) < 90 || k === 'none' || k === 'field' || k === 'tian') return true; before(c, k); if (k === 'gong') barrack(c); else if (k === 'jie') river(c); else if (k === 'gang') depot(c); else if (k === 'zhi') colony(c); else old(c); void outN; return true;
}
