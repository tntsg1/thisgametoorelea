// 天都的街坊：宫墙根下是带院子的大宅，中间是一排排瓦顶房，沿大街是两三层的铺面，城墙根和城门外是窝棚。
// 灾难（推测了每一栋的命）：832 章城破那几天烧掉的，几年里翻盖；880 章天宫砸下来震塌的一圈，先搭棚子再盖房；899 章炸塌的几小片。
import { clamp, noise2 } from '../../../../shared/noise.ts';
import { M, Use, fit, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { areaOf } from '../../poly.ts';
import type { Site } from '../../site.ts';
import type { Layer, StyName } from '../../styles.ts';
import { curb, strips } from '../laji/curb.ts';
import './face.ts';
import { BRICK, MC, MUD, TILE, TIN, WASH, mx } from './kit.ts';
import { HUB, T, bombAt, burntAt, innerD, lotAt, westD, mainD, outAt, quakeAt, riverD, streetD, wallAt, ward } from './plan.ts';

const { canvas, ceramic, concrete, graphite, olive, sand, soil, straw, vaultBlue } = MC;
const THATCH: RGB[] = [mx(straw, soil, .35, .9), mx(straw, graphite, .25, .85), mx(straw, canvas, .3, .95)], FLAT: RGB[] = [mx(sand, concrete, .5, .95), mx(soil, concrete, .5, .95), mx(concrete, canvas, .4, .95), mx(sand, ceramic, .3, .95)], TARP: RGB[] = [mx(vaultBlue, ceramic, .16, 1.1), mx(vaultBlue, canvas, .3), mx(olive, canvas, .3, .95)], CHAR: RGB[] = [mx(sand, graphite, .55, .7), mx(soil, graphite, .5, .7), mx(BRICK[0], graphite, .45, .7)];
type F = { x: number; z: number; ux: number; uz: number; a: number; b: number }; interface Span { from?: number; to?: number }
const barred = (f: F, m = 2): boolean => { const R = Math.max(f.a, f.b); return riverD(f.x, f.z) < R + 9 || Math.abs(wallAt(f.x, f.z)) < R + 10 || innerD(f.x, f.z) < 32 + R * .8 || westD(f.x, f.z) < 30 + Math.min(R, 9) || lotAt(f.x, f.z, R * .85 + m) !== undefined; };
function put(c: Ctx, f: F, h: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined {
  if (o.from !== undefined && o.to !== undefined && o.to <= o.from) return undefined; const { r } = c, b: Bld = { ...f, h, m, sty, mat: 'plaster', tint: jit(r, pick(r, WASH), .08), roof: 'concrete_worn', rtint: jit(r, pick(r, FLAT), .1), seed: Math.floor(r() * 65535), keep: 1, lean: 0, dir: 0, wear: .35 + r() * .4, green: 0, soot: r() * .1, lit: .42, hive: 0, ...o }; c.out.push(b); return b;
}
const spin = (r: () => number, f: F, k: number): F => { const a = (r() - .5) * k, C = Math.cos(a), S = Math.sin(a); return { ...f, ux: f.ux * C - f.uz * S, uz: f.uz * C + f.ux * S }; };
const hut = (c: Ctx, f: F, s: Span): void => { const { r } = c, tin = r() < .45, t = r(); put(c, spin(r, { ...f, a: f.a * (.6 + r() * .3), b: f.b * (.6 + r() * .3) }, .3), 2.5, M.Box, 'shack', { ...s, mat: tin ? 'corrugated' : 'plaster', tint: jit(r, pick(r, tin ? TIN : MUD), .13), tag: 'slum', roof: t < .5 ? 'corrugated' : t < .8 ? 'grass' as Layer : 'plaster', rtint: jit(r, pick(r, t < .5 ? TIN : t < .8 ? THATCH : TARP), .14), wear: .7, lit: .12 }); };
/** 一栋房子的一辈子：好的 → 烧掉或者塌掉 → 碎砖堆 → 窝棚 → 重新盖。draw 画好的样子 */
function life(c: Ctx, f: F, h: number, draw: (s: Span) => void): void {
  if (barred(f)) return; const { r } = c, burn = r() < burntAt(f.x, f.z), qk = quakeAt(f.x, f.z), quake = r() < qk * qk * 1.05, bk = bombAt(f.x, f.z), bomb = !quake && bk > 0 && r() < bk; const hits: [number, number, number][] = []; if (burn) hits.push([T.fall, T.open + Math.floor(r() * 5), T.open + 3 + Math.floor(r() * 16)]); if (quake) hits.push([T.crash, T.clear + Math.floor(r() * 5), T.clear + 9 + Math.floor(r() * 26)]); if (bomb) hits.push([T.bomb, T.bomb + 6 + Math.floor(r() * 5), T.bomb + 12 + Math.floor(r() * 30)]);
  let from: number | undefined; for (const [at, clear, back] of hits) { draw({ from, to: at }); const fire = at === T.fall, bare = r() < .45, dust = fire ? CHAR : [...BRICK, ...MUD]; if (bare) put(c, f, h, M.Frame, 'plain', { from: at, to: clear, mat: 'brick', tint: jit(r, pick(r, fire ? CHAR : BRICK), .1), roof: 'concrete_worn', rtint: jit(r, pick(r, CHAR), .1), keep: .25 + r() * .4, wear: 1, soot: fire ? .95 : .3, lit: 0 }); put(c, { ...f, a: f.a * .96, b: f.b * .96 }, .8 + r() * 1.4, M.Rubble, 'plain', { from: at, to: clear, mat: 'rubble', roof: 'rubble', tint: jit(r, pick(r, dust), .1), rtint: jit(r, pick(r, dust), .1), lit: 0, soot: fire ? .7 : .2 }); if (r() < .7) hut(c, f, { from: clear, to: back }); from = back; } draw({ from });
}
/** 一排瓦顶房，或者一栋平顶小楼 */
function row(c: Ctx, f: F, fl: number, wash: RGB, tile: RGB, shop: boolean): void {
  const { r } = c, t = r(), flat = !shop && t > .84, brick = r() < .16, h = shop ? 4 + (fl - 1) * 3.4 : fl * 3, g = { ...f, b: Math.max(2.4, f.b - .9) }, tint = jit(r, brick ? pick(r, BRICK) : r() < .6 ? wash : pick(r, WASH), .07), rt = jit(r, r() < .75 ? tile : pick(r, TILE), .1), fr = jit(r, pick(r, FLAT), .1), wear = .3 + r() * .4;
  life(c, g, h, s => { put(c, g, h, flat ? M.Box : M.House, shop ? 'shop' : flat ? 'slumflat' : 'house', { ...s, mat: brick ? 'brick' : 'plaster', tint, roof: flat ? 'concrete_worn' : 'roof_tile', rtint: flat ? fr : rt, tag: flat ? 'crest' : 'tdrow', wear, lit: shop ? .6 : .4 }); });
}
function town(c: Ctx, k: number): void {
  const { r, bl } = c, hood = clamp(noise2(bl.c[0] / 210, bl.c[1] / 210, 71) * .8 + .5, 0, .999), wash = WASH[Math.floor(hood * 5.99)], tile = TILE[Math.floor(clamp(noise2(bl.c[0] / 260, bl.c[1] / 260, 72) * .8 + .5, 0, .999) * 5)]; for (const u of lots(bl.lot, 1500 + r() * 1100, 2.2 + r() * 1.6, r)) for (const q of lots(u, 270 + r() * 230, 1.3 + r() * .8, r)) {
    if (r() < .045 + .1 * k) continue; const f = fit(q, 17, 6.4, .97); if (!f || f.b < 2.3 || f.a < 2.6) continue; const md = mainD(f.x, f.z) - f.b, shop = md < 24 || streetD(f.x, f.z) - f.b < 9 && r() < .5, fl = md < 24 ? 2 + Math.floor(r() * 1.9) : r() < .42 - .25 * k ? 2 : 1; row(c, f, fl, wash, tile, shop);
  }
}
/** 大宅院：四面厢房围着院子，外墙对着街，门廊朝里。两百年里贵族和富商住的地方 */
function manor(c: Ctx, f: F): void {
  const { r } = c, t = Math.min(4, f.b * .32), w = Math.min(3.8, f.a * .26), white = jit(r, r() < .65 ? WASH[0] : pick(r, WASH), .05), tile = jit(r, pick(r, TILE), .07), two = r() < .75; const wing = (s: number, z: number, ux: number, a: number, b: number, h: number): void => { const cx = f.x + f.ux * s - f.uz * z, cz = f.z + f.uz * s + f.ux * z, k = ux === 0 ? { ux: f.ux, uz: f.uz } : ux === 2 ? { ux: -f.ux, uz: -f.uz } : ux === 1 ? { ux: -f.uz, uz: f.ux } : { ux: f.uz, uz: -f.ux }, g: F = { x: cx, z: cz, ...k, a, b }; life(c, g, h, sp => { put(c, g, h, M.House, 'castle', { ...sp, mat: 'plaster', tint: white, roof: 'roof_tile', rtint: tile, tag: 'tdwing', wear: .25 + r() * .2, lit: .5 }); }); };
  wing(0, -f.b + t, 0, f.a, t - .4, two ? 6.6 : 3.6); if (f.b < 7) return; wing(0, f.b - t, 2, f.a, t - .4, two && r() < .6 ? 6.6 : 3.6); if (f.a > 9) { wing(-f.a + w, 0, 3, f.b - t * 2 - .3, w - .6, 3.5); if (r() < .75) wing(f.a - w, 0, 1, f.b - t * 2 - .3, w - .6, 3.5); }
}
function court(c: Ctx): void {
  const { r, bl } = c; for (const q of lots(bl.lot, 1150 + r() * 900, 3 + r() * 2, r)) { if (r() < .05) continue; const f = fit(q, 25, 19, .93); if (!f || f.b < 3) continue; if (mainD(f.x, f.z) - f.b < 12 && f.b < 9) { row(c, { ...f, b: Math.min(f.b, 6.4) }, 3, pick(r, WASH), pick(r, TILE), true); continue; } if (f.b > 7.5 && f.a > 8) manor(c, f); else for (const u of lots(q, 280, 1.6, r)) { const g = fit(u, 14, 6.4, .95); if (g && g.b > 2.3 && g.a > 2.6) row(c, g, 2, pick(r, WASH), pick(r, TILE), r() < .3); } }
}
/** 窝棚：黄泥、铁皮、草顶 */
function maze(c: Ctx, thin: number): void {
  const { r, bl } = c; for (const u of lots(bl.lot, 2400 + r() * 2200, 2.4 + r() * 1.4, r)) for (const q of lots(u, 210 + r() * 230, 1.3 + r() * .8, r)) { if (r() < thin) continue; const f0 = fit(q, 13, 5, .96); if (!f0 || f0.b < 1.6 || f0.a < 1.8) continue; const f = spin(r, f0, .14); if (barred(f)) continue; const tin = r() < .34, t = r(), burn = r() < burntAt(f.x, f.z) * .8, o: Partial<Bld> = { mat: tin ? pick(r, ['corrugated', 'rust', 'bark'] as Layer[]) : r() < .85 ? 'plaster' : 'brick', tint: jit(r, pick(r, tin ? TIN : MUD), .12), tag: 'slum', roof: t < .36 ? 'corrugated' : t < .74 ? 'grass' as Layer : t < .8 ? 'plaster' : 'roof_tile', rtint: jit(r, pick(r, t < .36 ? TIN : t < .74 ? THATCH : t < .8 ? TARP : TILE), .13), wear: .6 + r() * .3, lit: .14 }, h = r() < .14 ? 5 : 2.6; put(c, f, h, M.Box, 'shack', { ...o, to: burn ? T.fall : undefined }); if (burn) hut(c, f, { from: T.open + Math.floor(r() * 9) }); }
}
function edge(c: Ctx, k: number): void { const { r, bl } = c; for (const q of lots(bl.lot, 230 + r() * 260, 1.8, r)) { if (r() < .06 + .62 * k) continue; const f0 = fit(q, 9, 5.4, .86); if (!f0 || f0.b < 1.8) continue; if (streetD(f0.x, f0.z) - f0.b < 16 && r() < .8) { row(c, f0, r() < .3 ? 2 : 1, pick(r, WASH), pick(r, TILE), r() < .7); continue; } const f = spin(r, f0, .3), th = r() < .7; if (barred(f)) continue; const o: Partial<Bld> = { mat: 'plaster', tint: jit(r, pick(r, MUD), .12), tag: 'slum', roof: th ? 'grass' as Layer : r() < .5 ? 'corrugated' : 'roof_tile', rtint: jit(r, pick(r, th ? THATCH : TILE), .13), lit: .12 }, gone = f.z < HUB[1] - 2600 && r() < .7; put(c, f, 2.6, M.Box, 'shack', { ...o, to: gone ? T.siege : undefined }); if (gone) hut(c, f, { from: T.open + 2 + Math.floor(r() * 9) }); } }
const BUSY = { court: .35, town: .85, slum: .6, edge: .3, field: 0, none: 0 }, seeded = (s: number) => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 12) >>> 0) / 4294967296);
export const fringe: Site['fringe'] = (m, bl, y, lod, here) => { if (bl.use >= Use.Field) return; strips(bl.lot, seeded(bl.seed ^ 0x2c7), BUSY[ward(bl.c[0], bl.c[1])], f => { if (here(f) && !barred({ ...f, b: 1.2 }, 1)) curb(m, f, y(f.x, f.z) + .16, lod); }); };
export function build(c: Ctx): boolean {
  const { bl } = c, [x, z] = bl.c, w = ward(x, z); c.ruin = 0; if (bl.use === Use.Park || areaOf(bl.lot) < 80 || w === 'none' || w === 'field') return true;
  if (w === 'court') court(c); else if (w === 'slum') maze(c, .06); else if (w === 'edge') edge(c, clamp(1 + outAt(x, z) / 260)); else town(c, clamp((wallAt(x, z) + 1500) / 1500)); return true;
}
