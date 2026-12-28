// 永夜港的街坊。战前的旧城（废土纪元以前）→ 军团的殖民港口：港口后街的旅馆和货栈、市中心的灰花岗岩大楼、西北部威兰特人住的白墙深瓦的楼房和花园住宅、
// 北部城区一栋挨一栋的筒子楼、东边的工人排屋和厂房、黑水巷的土房子、城边的窝棚。每一栋哪年盖、哪年塌是推测。
import { clamp } from '../../../../shared/noise.ts';
import { M, PAL, Use, fit, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { C as MC, mx } from '../../pal.ts';
import { areaOf } from '../../poly.ts';
import type { Site } from '../../site.ts';
import type { Layer, StyName } from '../../styles.ts';
import { curb, strips } from '../laji/curb.ts';
import '../xifan/face.ts';
import { CLAY, DSLATE, GRANITE, INNS as INN, TENE, TIN2, WHITE } from './kit.ts';
import { T, denseAt, ditchD, dry, heiAt, lotAt, outAt, pengAt, ps, rebuiltAt, ward, wn, type Ward } from './plan.ts';

const FLAT: RGB[] = [mx(MC.concrete, MC.graphite, .3, .9), mx(MC.concrete, MC.sand, .35, .88), mx(MC.asphalt, MC.concrete, .5, .95)], BRICK: RGB[] = [mx(MC.rust, MC.concrete, .42, .84), mx(MC.rust, MC.graphite, .3, .86), mx(MC.rust, MC.soil, .35, .9)], PRE: RGB[] = [mx(MC.ceramic, MC.concrete, .2), mx(MC.alloy, MC.ceramic, .4), mx(MC.concrete, MC.ceramic, .35), mx(MC.vaultBlue, MC.ceramic, .7)];
type F = { x: number; z: number; ux: number; uz: number; a: number; b: number }; interface Span { from?: number; to?: number }
const barred = (f: F, m = 2): boolean => { const R = Math.max(f.a, f.b); return dry(f.x, f.z) < R + 14 || lotAt(f.x, f.z, R * .85 + m) !== undefined || f.z < -3200 && f.x < 100 && ditchD(f.x, f.z) < R * .8 + 15; };
function put(c: Ctx, f: F, h: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined {
  if (barred(f) || o.from !== undefined && o.to !== undefined && o.to <= o.from) return undefined; const { r } = c, b: Bld = { ...f, h, m, sty, mat: 'plaster', tint: jit(r, pick(r, WHITE)), roof: 'concrete_worn', rtint: jit(r, pick(r, FLAT), .1), seed: Math.floor(r() * 65535), keep: 1, lean: 0, dir: 0, green: 0, wear: .35 + r() * .3, soot: .04 + r() * .06, lit: .35, hive: 0, ...o }; c.out.push(b); return b;
}
const spin = (r: () => number, f: F, k: number): F => { const a = (r() - .5) * k, C = Math.cos(a), S = Math.sin(a); return { ...f, ux: f.ux * C - f.uz * S, uz: f.uz * C + f.ux * S }; };
/** 登陆那几天被轰炸机和舰炮打坏的楼：先是断墙，几个月以后重新盖好 */
function hurt(c: Ctx, f: F, h: number, tint: RGB): void { const { r } = c, dust = mx(tint, MC.graphite, .3, .72), fix = T.mend + Math.floor(r() * 30); put(c, f, h, M.Frame, 'plain', { from: T.land, to: fix, mat: 'concrete', tint: jit(r, dust, .08), rtint: jit(r, dust, .1), keep: .25 + r() * .45, wear: 1, soot: .75, lit: 0 }); if (r() < .7) put(c, { ...f, a: f.a * .96, b: f.b * .96 }, 1 + r() * 1.6, M.Rubble, 'plain', { from: T.land, to: fix, mat: 'rubble', roof: 'rubble', tint: jit(r, dust, .1), rtint: jit(r, dust, .1), lit: 0, soot: .4 }); }
/** 港口后街和北部城区东头挨炮火的程度（930、932） */
export const hitAt = (x: number, z: number): number => { const [s, t] = ps(x, z); return Math.max(.2 * clamp(1 - Math.abs(t + 420) / 460) * (Math.abs(s) < 2400 ? 1 : 0), .3 * clamp(1 - Math.hypot(x - 420, z + 1700) / 620)); };

/** 战前的旧城：高楼和板楼，三年战争以后只剩少数空壳子 */
function before(c: Ctx, w: Ward): void {
  const { r, bl } = c, core = w === 'zhong' || w === 'gang', far = w === 'hei' || w === 'peng' || w === 'zhai'; for (const q of lots(bl.lot, (core ? 1500 : 2300) * (.8 + r() * .5), 7 + r() * 4, r)) { if (r() < (far ? .45 : .1)) continue; const f = fit(q, core ? 19 : 28, core ? 15 : 8.5, .82); if (!f || f.b < 4) continue; const t = r(), tall = core && t < .4, h = tall ? 46 + r() * 90 : far ? 9 + r() * 12 : 15 + r() * 24, tint = jit(r, pick(r, PRE), .05), sty: StyName = tall ? pick(r, ['curtain', 'ribbon', 'grid'] as StyName[]) : pick(r, ['flat', 'balc', 'office', 'flat'] as StyName[]);
    put(c, f, h, tall ? M.Tower : M.Slab, sty, { to: 0, mat: 'concrete', tint, wear: .06, soot: 0, lit: .7 }); if (r() < .5) put(c, f, h * (.3 + r() * .5), M.Frame, 'plain', { from: 0, to: 1, mat: 'concrete', tint: mx(tint, MC.graphite, .3, .75), keep: .3 + r() * .4, wear: 1, soot: .7, lit: 0 }); }
}
/** 港口后街：两到四层的旅馆、酒馆、货栈，临街是铺面 */
function dock(c: Ctx): void {
  const { r, bl } = c, hit = hitAt(...bl.c); for (const q of lots(bl.lot, 330 + r() * 220, 1.2 + r(), r)) { if (r() < .06) continue; const f = fit(q, 12, 9, .94); if (!f || f.b < 3) continue; const shed = r() < .2, fl = shed ? 2 : 2 + Math.floor(r() * 2.8), h = 3.4 * fl + .4, tint = pick(r, shed ? BRICK : r() < .16 ? BRICK : INN), bad = r() < hit, b: Partial<Bld> = { mat: shed || tint === BRICK[0] ? 'brick' : 'plaster', tint: jit(r, tint, .06), roof: shed ? 'corrugated' : r() < .6 ? 'roof_tile' : 'concrete_worn', rtint: jit(r, shed ? pick(r, TIN2) : pick(r, DSLATE), .1), wear: .3 + r() * .2, lit: .62 };
    put(c, f, h, shed ? M.Shed : r() < .62 ? M.House : M.Box, shed ? 'shed' : r() < .6 ? 'shop' : 'house', { ...b, from: 1, ...(bad ? { to: T.land } : {}) }); if (bad) { hurt(c, f, h, tint); put(c, f, h, M.House, 'house', { ...b, from: T.mend + 30, wear: .12 }); } }
}
/** 市中心：灰花岗岩的机关、银行、公寓，五到九层 */
function civic(c: Ctx): void {
  const { r, bl } = c, /* 越靠中央大道和总督府越高 */ mid = clamp(1.25 - Math.hypot(bl.c[0] - 1150, (bl.c[1] - 350) * .8) / 1150); for (const q of lots(bl.lot, 900 + r() * 1100 + 900 * mid, 3 + r() * 3, r)) { if (r() < .05) continue; const f = fit(q, 24, 14, .9); if (!f || f.b < 4) continue; const t = r(), fl = 3 + Math.floor(r() * (t < .2 ? 6 : 3.4) + 5.4 * mid * (.4 + r())); put(c, f, 3.7 * fl + 1.4, f.b > 9 && t > .55 ? M.Ell : M.Box, t < .55 ? 'hotel' : t < .8 ? 'office' : 'flatOld', { from: 1, mat: 'concrete', tint: jit(r, pick(r, GRANITE), .05), roof: t < .3 && fl < 8 ? 'roof_tile' : 'concrete_worn', rtint: jit(r, t < .3 && fl < 8 ? pick(r, DSLATE) : pick(r, FLAT), .06), wear: .16 + r() * .14, lit: .68 }); }
}
/** 威兰特人的街：一条街一个样，白墙、深瓦、三四层，临街一排，背后是院子 */
function blanc(c: Ctx): void {
  const { r, bl } = c, tint = pick(r, WHITE), tile = pick(r, DSLATE), fl0 = 2 + Math.floor(r() * 2.2); for (const q of lots(bl.lot, 520 + r() * 260, 2.6 + r() * 2, r)) { if (r() < .09) continue; const f = fit(q, 15, 6.6, .84); if (!f || f.b < 3.4) continue; const fl = Math.max(2, fl0 + (r() < .25 ? 1 : 0)); put(c, f, 3.2 * fl + .5, M.House, r() < .1 ? 'shop' : 'house', { from: 1, tint: jit(r, tint, .03), roof: 'roof_tile', rtint: jit(r, tile, .05), wear: .12 + r() * .12, lit: .66 }); }
}
/** 花园住宅和海角的别墅：一户一院 */
function villa(c: Ctx, big: number): void {
  const { r, bl } = c; for (const q of lots(bl.lot, (820 + r() * 460) * big, 5 + r() * 3, r)) { if (r() < (big > 1.4 ? .3 : .1)) continue; const f = fit(q, 8.5 * Math.sqrt(big), 5.6 * Math.sqrt(big), .62); if (!f || f.b < 3) continue; const g = spin(r, f, big > 1.4 ? .3 : .05); put(c, g, 3.3 * (r() < .7 ? 2 : big > 1.4 ? 3 : 1) + .4, r() < .16 ? M.Ell : M.House, 'house', { from: 1, tint: jit(r, pick(r, WHITE), .04), roof: 'roof_tile', rtint: jit(r, pick(r, DSLATE), .07), wear: .14 + r() * .16, lit: .6 }); }
}
/** 北部城区：四到六层的筒子楼，一栋挨一栋，夹着矮房和棚子 */
function block(c: Ctx, rough: number): void {
  const { r, bl } = c, tone = pick(r, TENE), hit = hitAt(...bl.c); for (const q of lots(bl.lot, 300 + r() * 260, 1.4 + r(), r)) { if (r() < .05 + rough * .06) continue; const f = fit(q, 13.5, 6.6, .95); if (!f || f.b < 2.8) continue; const low = r() < .24 + rough * .3, tint = r() < .5 ? tone : pick(r, TENE), bad = r() < hit;
    if (low) { put(c, f, 2.8 * (1 + Math.floor(r() * 2)), M.Box, r() < .5 ? 'shack' : 'shop', { from: 1, mat: r() < .6 ? 'plaster' : 'corrugated', tint: jit(r, pick(r, r() < .6 ? TENE : TIN2), .1), roof: 'corrugated', rtint: jit(r, pick(r, TIN2), .14), wear: .6, lit: .3 }); continue; } const h = 2.95 * (3 + Math.floor(r() * 3.6)) + .5, b: Partial<Bld> = { mat: 'plaster', tint: jit(r, tint, .07), rtint: jit(r, pick(r, FLAT), .1), wear: .45 + r() * .3, soot: .14, lit: .5 };
    put(c, f, h, f.b > 5.4 && r() < .2 ? M.Ell : M.Box, r() < .55 ? 'slumflat' : 'flatOld', { ...b, from: 1, ...(bad ? { to: T.land } : {}) }); if (bad) { hurt(c, f, h, tint); put(c, f, h, M.Box, 'flatOld', { ...b, from: T.mend + 30, wear: .15 }); } }
}
/** 东边：码头工人和工厂的排屋，隔几个街坊是一片厂房、货栈 */
function labour(c: Ctx, mill: boolean): void {
  const { r, bl } = c; if (mill) { for (const q of lots(bl.lot, 3200 + r() * 5200, 8 + r() * 4, r)) { const f = fit(q, 52, 22, .9), t = r(); if (!f || f.b < 6) continue; const brick = t < .4, b = put(c, f, 7 + r() * 5, t < .82 ? M.Shed : M.Box, t < .82 ? 'shed' : 'plant', { from: 1, mat: brick ? 'brick' : 'corrugated', tint: jit(r, pick(r, brick ? BRICK : PAL.shed), .1), roof: 'corrugated', rtint: jit(r, pick(r, TIN2), .1), wear: .4, soot: .2, lit: .5 }); if (b && r() < .24) c.out.push({ ...b, x: b.x + b.ux * (b.a + 4), z: b.z + b.uz * (b.a + 4), a: 1.6, b: 1.6, h: 20 + r() * 16, m: M.Chimney, sty: 'plain', mat: 'brick', tint: jit(r, BRICK[1]), seed: b.seed + 1 & 65535, lit: 0 }); } return; }
  const tint = pick(r, r() < .5 ? BRICK : TENE), tin = pick(r, TIN2); for (const q of lots(bl.lot, 560 + r() * 240, 3.2, r)) { if (r() < .06) continue; const f = fit(q, 25, 4.4, .93); if (!f || f.b < 2.2 || f.a < 5) continue; put(c, f, r() < .4 ? 5.9 : 3, M.House, 'shack', { from: 1, mat: r() < .5 ? 'brick' : 'plaster', tint: jit(r, tint, .08), roof: 'corrugated', rtint: jit(r, tin, .1), wear: .5, lit: .32 }); }
}
/** 黑水巷和窝棚：土房子、铁皮、旧木板，歪歪扭扭地挤着，没有门牌；零星几栋战前留下的空楼 */
function shanty(c: Ctx, o: { tin: number; thin: number; tall?: number }): void {
  const { r, bl } = c, [x, z] = bl.c, plan = rebuiltAt(x, z), done = plan ? T.base + 12 + Math.floor(20 * (.5 + .5 * wn(x, z, 400, 51))) : undefined; for (const u of lots(bl.lot, 2300 + r() * 1900, 2 + r() * 2, r)) for (const q of lots(u, 240 + r() * 230, 1 + r() * 1.1, r)) {
    if (r() < o.thin) continue; const f0 = fit(q, 9.5, 5.6, .96); if (!f0 || f0.b < 1.6 || f0.a < 1.8) continue; const f = spin(r, f0, .3), tin = r() < o.tin, k = r(), t = r();
    if (k < (o.tall ?? 0) && f.b > 3) { put(c, { ...f, b: Math.min(f.b, 5) }, 2.9 * (4 + Math.floor(r() * 3)), M.Box, 'slumflat', { from: 1, tint: jit(r, pick(r, TENE), .1), rtint: jit(r, pick(r, FLAT), .1), wear: .85, soot: .25, lit: .36 }); continue; } if (k > .985 && !plan) { put(c, { ...f, a: f.a * 1.1, b: f.b * 1.1 }, 9 + r() * 14, M.Frame, 'plain', { from: 1, mat: 'concrete', tint: jit(r, GRANITE[2], .1), keep: .3 + r() * .3, wear: 1, soot: .3, lit: 0 }); continue; }
    put(c, f, k > .8 ? 5.2 : 2.6, M.Box, 'shack', { from: 1, ...(done ? { to: done } : {}), mat: tin ? pick(r, ['corrugated', 'rust', 'bark'] as Layer[]) : 'plaster', tint: jit(r, pick(r, tin ? TIN2 : CLAY), .13), tag: 'slum', roof: t < .66 ? 'corrugated' : t < .84 ? 'plaster' : 'concrete_worn', rtint: jit(r, pick(r, t < .66 ? TIN2 : CLAY), .15), wear: .6 + r() * .35, lit: .12 + r() * .16 });
  }
  /* 联盟来了以后按 900 章的计划重盖的一排排新楼（推测） */ if (done) for (const q of lots(bl.lot, 900 + r() * 300, 6, r)) { const f = fit(q, 21, 5.4, .84); if (!f || f.b < 3) continue; const tint = jit(r, pick(r, WHITE), .05); put(c, f, 8 + r() * 6, M.Frame, 'plain', { from: done, to: done + 9, mat: 'concrete', tint: GRANITE[1], keep: .85, wear: .1, soot: 0, lit: 0 }); put(c, f, 3 * (4 + Math.floor(r() * 2)), M.Slab, 'flat', { from: done + 9, tint, rtint: FLAT[0], wear: .06, soot: 0, lit: .6 }); }
}
const BUSY: Record<Ward, number> = { tian: 0, gang: .75, wei: .3, wei2: .1, zhong: .45, bei: .8, bei2: .8, dong: .4, hei: .95, peng: .6, zhai: .04, chang: .1, field: 0, none: 0 }, seeded = (s: number) => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 12) >>> 0) / 4294967296);
export const fringe: Site['fringe'] = (m, bl, y, lod, here) => { if (bl.use >= Use.Field) return; const w = ward(...bl.c); strips(bl.lot, seeded(bl.seed ^ 0x2c7), BUSY[w], f => { if (here(f) && !barred({ ...f, b: 1.2 })) curb(m, f, y(f.x, f.z) + .16, lod); }); };

export function build(c: Ctx): boolean {
  const { bl, r } = c, [x, z] = bl.c, w0 = ward(x, z), /* 两片城区交界的地方，街坊的样子互相掺着 */ ring = 'wei wei2 zhong bei bei2 dong'.split(' '), w1 = ward(x + 210 * wn(x, z, 240, 71), z + 210 * wn(x, z, 240, 72)), w = ring.includes(w0) && ring.includes(w1) ? w1 : w0; c.ruin = 0; if (bl.use === Use.Park || areaOf(bl.lot) < 90 || w === 'none' || w === 'field' || w === 'tian') return true; if ((w === 'hei' || w === 'peng') && r() < .05) return true;
  if (w !== 'peng' && w !== 'zhai' && w !== 'chang') before(c, w); if (w === 'gang') dock(c); else if (w === 'zhong') civic(c); else if (w === 'wei') blanc(c); else if (w === 'wei2') villa(c, 1); else if (w === 'zhai') villa(c, 1.9); else if (w === 'bei' || w === 'bei2') block(c, clamp(1 + outAt(x, z) / 700) * (w === 'bei2' ? 1 : .8)); else if (w === 'dong') labour(c, wn(x, z, 620, 52) > .12); else if (w === 'chang') labour(c, true);
  else if (w === 'hei') shanty(c, { tin: .34, thin: .06 + .4 * (1 - denseAt(x, z)), tall: .05 * clamp(heiAt(x, z) * 4) }); else shanty(c, { tin: .66, thin: .1 + .45 * (1 - denseAt(x, z)) }); void r; void pengAt; return true;
}
