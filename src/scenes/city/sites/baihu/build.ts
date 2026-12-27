// 白虎城的街坊。老城：沿街是两三层的平顶铺面，后面一条条窄巷里是连着的平顶小楼，院子里搭着铁皮顶的作坊；纺织业传进来以后（740 起）一圈一圈往外盖。
// 厂区：公路两边的厂棚；工人排房：制衣厂扩建的时候盖的（783）；城边是窝棚。785 章布价涨上去，786 章倒掉一批作坊，800 章前后慢慢有人接手。每一栋哪年盖、哪年关门是推测。
import { clamp, noise2 } from '../../../../shared/noise.ts';
import { M, PAL, Use, fit, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { areaOf } from '../../poly.ts';
import type { Site } from '../../site.ts';
import type { Layer, StyName } from '../../styles.ts';
import { curb, strips } from '../laji/curb.ts';
import '../tiandu/face.ts';
import './face.ts';
import { BRICK, CEM, MC, MUD, TILE, TIN, WASH, mx } from './kit.ts';
import { T, lotAt, mainD, millAt, outAt, riverD, slumAt, ward } from './plan.ts';

const { canvas, ceramic, concrete, graphite, olive, sand, soil, straw, vaultBlue } = MC;
const THATCH: RGB[] = [mx(straw, soil, .35, .9), mx(straw, graphite, .25, .85), mx(straw, canvas, .3, .95)], FLAT: RGB[] = [mx(sand, concrete, .5, .98), mx(soil, concrete, .5, .98), mx(concrete, canvas, .4, .98), mx(sand, ceramic, .3, .98), mx(MC.rust, sand, .6, .92)], TARP: RGB[] = [mx(vaultBlue, ceramic, .16, 1.1), mx(vaultBlue, canvas, .3), mx(olive, canvas, .3, .95)];
type F = { x: number; z: number; ux: number; uz: number; a: number; b: number }; interface Span { from?: number; to?: number }
const barred = (f: F, m = 2): boolean => { const R = Math.max(f.a, f.b); return riverD(f.x, f.z) < R + 9 || lotAt(f.x, f.z, R * .85 + m) !== undefined; };
function put(c: Ctx, f: F, h: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined {
  if (barred(f) || o.from !== undefined && o.to !== undefined && o.to <= o.from) return undefined; const { r } = c, b: Bld = { ...f, h, m, sty, mat: 'plaster', tint: jit(r, pick(r, WASH), .08), roof: 'concrete_worn', rtint: jit(r, pick(r, FLAT), .1), seed: Math.floor(r() * 65535), keep: 1, lean: 0, dir: 0, wear: .3 + r() * .4, green: 0, soot: r() * .1, lit: .4, hive: 0, ...o }; c.out.push(b); return b;
}
const spin = (r: () => number, f: F, k: number): F => { const a = (r() - .5) * k, C = Math.cos(a), S = Math.sin(a); return { ...f, ux: f.ux * C - f.uz * S, uz: f.uz * C + f.ux * S }; };
const hut = (c: Ctx, f: F, s: Span = {}): void => { const { r } = c, tin = r() < .4, t = r(); put(c, spin(r, f, .22), 2.5, M.Box, 'shack', { ...s, mat: tin ? 'corrugated' : 'plaster', tint: jit(r, pick(r, tin ? TIN : MUD), .13), tag: 'slum', roof: t < .45 ? 'corrugated' : t < .8 ? 'grass' as Layer : 'plaster', rtint: jit(r, pick(r, t < .45 ? TIN : t < .8 ? THATCH : TARP), .14), wear: .7, lit: .1 }); };
/** 这一片哪一章盖起来：里圈一直都在，外圈是纺织业传进来以后盖的 */
const since = (x: number, z: number, r: () => number): number | undefined => { const o = outAt(x, z); return o < -330 ? undefined : T.trade + Math.floor(42 * clamp((o + 330) / 330) + r() * 9); };
/** 一排平顶铺面或者住家；少数是瓦顶 */
function row(c: Ctx, f: F, fl: number, wash: RGB, shop: boolean, from?: number): void {
  const { r } = c, tile = r() < .17, h = tile ? shop ? 4 + (fl - 1) * 3.4 : fl * 3 : shop ? 3.7 + (fl - 1) * 3.1 : fl * 3.1, brick = r() < .22, g = shop ? { ...f, b: Math.max(2.4, f.b - .9) } : f, o: Partial<Bld> = { mat: brick ? 'brick' : 'plaster', tint: jit(r, brick ? pick(r, BRICK) : r() < .5 ? wash : pick(r, WASH), .08), wear: .3 + r() * .35, lit: shop ? .6 : .4 }; if (from !== undefined && r() < .5) hut(c, { ...f, a: f.a * .7, b: f.b * .8 }, { to: from });
  put(c, g, h, tile ? M.House : M.Box, shop ? 'shop' : 'house', tile ? { ...o, from, tag: 'tdrow', roof: 'roof_tile', rtint: jit(r, pick(r, TILE), .1) } : { ...o, from, tag: 'bhrow' });
}
/** 院子里的作坊：铁皮顶、敞开的门，几台缝纫机或者织机。倒掉的那一批关了十几章的门 */
function shop(c: Ctx, f: F, from: number): void { const { r } = c, h = 3.6 + r() * 1.3, o: Partial<Bld> = { mat: r() < .5 ? 'brick' : 'corrugated', tint: jit(r, r() < .5 ? pick(r, BRICK) : pick(r, TIN), .1), roof: 'corrugated', rtint: jit(r, pick(r, TIN), .14), soot: .08, seed: Math.floor(r() * 65535) }, shut = r() < .38, back = T.calm + Math.floor(r() * 9); if (!shut) { put(c, f, h, M.Shed, 'shed', { ...o, from, wear: .5, lit: .5 }); return; } put(c, f, h, M.Shed, 'shed', { ...o, from, to: T.crash, wear: .5, lit: .5 }); put(c, f, h, M.Shed, 'shed', { ...o, from: T.crash, to: back, wear: .85, lit: 0 }); put(c, f, h, M.Shed, 'shed', { ...o, from: back, wear: .5, lit: .5 }); }
function town(c: Ctx, k: number): void {
  const { r, bl } = c, hood = clamp(noise2(bl.c[0] / 210, bl.c[1] / 210, 71) * .8 + .5, 0, .999), wash = WASH[Math.floor(hood * 5.99)]; for (const u of lots(bl.lot, 1700 + r() * 1300, 2.2 + r() * 1.4, r)) {
    let mx0 = 0, mz0 = 0; for (const p of u) { mx0 += p[0] / u.length; mz0 += p[1] / u.length; } const from = since(mx0, mz0, r); if (r() < .34 && mainD(mx0, mz0) > 34) { const f = fit(u, 15, 8, .8); if (f && f.b > 4 && f.a > 6) { shop(c, { ...f, a: f.a * .52, b: f.b * .56 }, Math.max(T.trade + Math.floor(r() * 40), from ?? 0)); const R = f.b * .56 + 1.2; for (const e of [-1, 1]) { const w = f.b - R; if (w < 4) continue; const q = { ...f, x: f.x - f.uz * e * (R + w / 2 + .3), z: f.z + f.ux * e * (R + w / 2 + .3), b: w / 2 - .3, ...(e > 0 ? { ux: -f.ux, uz: -f.uz } : {}) }; row(c, q, 1, wash, false, from); } continue; } }
    for (const q of lots(u, 230 + r() * 210, 1 + r() * .7, r)) { if (r() < .03 + .1 * k) continue; const f = fit(q, 17, 6.2, .98); if (!f || f.b < 2.2 || f.a < 2.6) continue; const md = mainD(f.x, f.z) - f.b, front = md < 22; row(c, f, front ? 2 + Math.floor(r() * 1.8) : r() < .5 - .25 * k ? 2 : 1, wash, front || r() < .2, from); }
  }
}
/** 工人的排房：两层砖楼，一排一排挨着 */
function rows(c: Ctx): void { const { r, bl } = c, up = T.buy - 2 + Math.floor(r() * 15), tint = jit(r, r() < .55 ? pick(r, BRICK) : mx(CEM, WASH[1], .4), .06); for (const q of lots(bl.lot, 460 + r() * 140, 5, r)) { const f = fit(q, 27, 5, .92); if (!f || f.b < 3 || f.a < 6) continue; if (r() < .3) hut(c, { ...f, a: f.a * .4, b: f.b * .6 }, { to: up }); put(c, { ...f, b: Math.min(f.b, 4.6) }, 6, r() < .8 ? M.House : M.Box, 'slumflat', { from: up + Math.floor(r() * 2), mat: 'brick', tint: jit(r, tint, .05), roof: 'corrugated', rtint: jit(r, pick(r, TIN), .1), wear: .35, lit: .4 }); } }
function slum(c: Ctx, k: number): void { const { r, bl } = c; for (const u of lots(bl.lot, 1500 + r() * 900, 2 + r(), r)) for (const q of lots(u, 130 + r() * 120, 1.2 + r() * .8, r)) { if (r() < .06 + .4 * k) continue; const f = fit(q, 6.4, 4, .92); if (f && f.b > 1.6 && f.a > 2) hut(c, f, r() < .55 ? { from: T.trade + Math.floor(r() * 60) } : {}); } }
/** 厂棚 */
function mill(c: Ctx, k: number): void { const { r, bl } = c; for (const q of lots(bl.lot, 1100 + r() * 1700, 6 + r() * 4, r)) { if (r() < .04 + .3 * k) continue; const f = fit(q, 32, 14, .84), from = r() < .5 ? T.trade + Math.floor(r() * 30) : r() < .6 ? T.buy + Math.floor(r() * 30) : T.road + Math.floor(r() * 130); if (!f || f.b < 5) continue; if (r() < .72) put(c, f, 5.5 + r() * 3.4, M.Shed, 'shed', { from, mat: r() < .5 ? 'brick' : 'corrugated', tint: jit(r, r() < .5 ? pick(r, BRICK) : pick(r, PAL.shed), .1), roof: 'corrugated', rtint: jit(r, pick(r, PAL.shed), .12), wear: .35, soot: .08, lit: .45 }); else put(c, { ...f, b: Math.min(f.b, 8) }, 10, M.Box, 'plant', { from, tag: 'bhmill', mat: 'brick', tint: jit(r, pick(r, BRICK), .08), wear: .35, lit: .5 }); } }
function edge(c: Ctx, k: number): void { const { r, bl } = c; for (const q of lots(bl.lot, 460 + r() * 460, 3, r)) { if (r() < .34 + .6 * k) continue; const f = fit(q, 8, 4.6, .72); if (!f || f.b < 1.8) continue; if (r() < .5) hut(c, f, r() < .5 ? { from: T.trade + Math.floor(r() * 60) } : {}); else row(c, f, 1, WASH[5], false, T.trade + Math.floor(r() * 60)); } }

const BUSY = { old: .62, mill: .16, rows: .34, slum: .4, edge: .1, field: 0, far: 0, none: 0 }, seeded = (s: number) => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 12) >>> 0) / 4294967296);
export const fringe: Site['fringe'] = (m, bl, y, lod, here) => { if (bl.use >= Use.Field) return; strips(bl.lot, seeded(bl.seed ^ 0x2c7), BUSY[ward(bl.c[0], bl.c[1])], f => { if (here(f) && !barred({ ...f, b: 1.2 }, 1)) curb(m, f, y(f.x, f.z) + .16, lod); }); };
export function build(c: Ctx): boolean {
  const { bl } = c, [x, z] = bl.c, w = ward(x, z); c.ruin = 0; if (bl.use === Use.Park || areaOf(bl.lot) < 80 || w === 'none' || w === 'field' || w === 'far') return true;
  if (w === 'old') town(c, clamp(1 + outAt(x, z) / 300)); else if (w === 'rows') rows(c); else if (w === 'slum') slum(c, clamp(1 + slumAt(x, z) / 160)); else if (w === 'mill') mill(c, clamp(1 + millAt(x, z) / 200)); else edge(c, clamp((outAt(x, z) + 40) / 200)); return true;
}
