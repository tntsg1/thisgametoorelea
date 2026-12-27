// 烈马城的街坊：沿大街和河边是两三层的木构铺面和客栈，后面是一进一进的院子，院里都有马棚和草料；山坡上是一层两层的瓦房；城边是草房和窝棚。哪一栋哪年盖是推测。
import { clamp } from '../../../../shared/noise.ts';
import { M, Use, fit, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { areaOf } from '../../poly.ts';
import type { Site } from '../../site.ts';
import type { StyName } from '../../styles.ts';
import { curb, strips } from '../laji/curb.ts';
import './face.ts';
import { BEAM, MC, MUD, PANEL, SLATE, THATCH, TIN, WASH, mx } from './kit.ts';
import { T, daD, lotAt, mainD, outAt, riverD, slopeAt, slumAt, ward } from './plan.ts';

type F = { x: number; z: number; ux: number; uz: number; a: number; b: number };
const barred = (f: F, m = 2): boolean => { const R = Math.max(f.a, f.b); return riverD(f.x, f.z) < R + 16 || lotAt(f.x, f.z, R * .85 + m) !== undefined; };
function put(c: Ctx, f: F, h: number, sty: StyName, o: Partial<Bld> = {}): void {
  if (barred(f) || o.from !== undefined && o.to !== undefined && o.to <= o.from) return; const { r } = c; c.out.push({ ...f, h, m: M.House, sty, mat: 'plaster', tint: jit(r, pick(r, PANEL), .07), roof: 'roof_tile', rtint: jit(r, pick(r, SLATE), .12), seed: Math.floor(r() * 65535), keep: 1, lean: 0, dir: 0, wear: .35 + r() * .35, green: 0, soot: r() * .12, lit: .34, hive: 0, ...o });
}
const spin = (r: () => number, f: F, k: number): F => { const a = (r() - .5) * k, C = Math.cos(a), S = Math.sin(a); return { ...f, ux: f.ux * C - f.uz * S, uz: f.uz * C + f.ux * S }; }, back = (f: F, d: number, a: number, b: number): F => ({ ...f, x: f.x - f.uz * d, z: f.z + f.ux * d, a, b, ux: -f.ux, uz: -f.uz });
const hut = (c: Ctx, f: F, s: { from?: number; to?: number } = {}): void => { const { r } = c, tin = r() < .22; put(c, spin(r, f, .3), 2.4 + r() * .3, 'shack', { ...s, tag: 'lmhouse', mat: r() < .5 ? 'plaster' : 'bark', tint: jit(r, r() < .5 ? pick(r, MUD) : mx(BEAM[1], MC.sand, .3), .12), roof: tin ? 'corrugated' : 'grass', rtint: jit(r, pick(r, tin ? TIN : THATCH), .12), wear: .65, lit: .08 }); };
/** 一户：临街一栋，后院一座马棚 */
function town(c: Ctx, k: number): void {
  const { r, bl } = c; for (const u of lots(bl.lot, 330 + r() * 300, 1.3 + r() * .7, r)) { const f = fit(u, 9.6, 15, .97); if (!f || f.a < 2.6 || f.b < 2.4) continue; if (r() < .02 + .16 * k) continue; const md = mainD(f.x, f.z) - f.b, front = md < 26, big = front && daD(f.x, f.z) < 60, steep = slopeAt(f.x, f.z) > .14, d = Math.min(f.b * .5, front ? 5 : 3.4 + r() * .9), fl = big ? 2 + Math.floor(r() * 1.7) : front ? 2 : r() < .34 - .2 * k ? 2 : 1, from = k > .5 && r() < .4 ? T.calm + Math.floor(r() * 70) : undefined, H = { ...f, a: Math.min(f.a * (front ? .985 : .84 + r() * .12), 9.4), b: d, x: f.x + f.uz * (f.b - d - 1.9), z: f.z - f.ux * (f.b - d - 1.9) }; if (f.b < 5) { put(c, { ...f, b: Math.max(2.2, f.b - 1.2) }, 2.9 * fl, 'house', { tag: front ? 'lmshop' : 'lmhouse', from }); continue; }
    if (from !== undefined) hut(c, { ...H, a: H.a * .6, b: H.b * .8 }, { to: from }); put(c, H, front ? 3.5 + (fl - 1) * 2.8 : 3 + (fl - 1) * 2.8, 'house', { tag: front ? 'lmshop' : 'lmhouse', from, lit: front ? .5 : .32, ...(r() < .12 ? { roof: 'grass' as const, rtint: jit(r, pick(r, THATCH), .1) } : {}) });
    const room = f.b * 2 - d * 2 - 5; if (room > 6 && r() < (steep ? .4 : .8)) { const q = Math.min(3.4, room / 2 - .8); put(c, back(f, f.b - q - .4, Math.min(f.a * (.5 + r() * .45), 8), q), r() < .5 ? 4.4 : 3.2, 'shack', { tag: 'lmbarn', mat: 'bark', tint: jit(r, mx(BEAM[1], MC.sand, .22), .12), from, lit: 0 }); }
  }
}
function slum(c: Ctx, k: number): void { const { r, bl } = c; for (const u of lots(bl.lot, 1500 + r() * 900, 2 + r(), r)) for (const q of lots(u, 150 + r() * 130, 1.2 + r() * .8, r)) { if (r() < .1 + .4 * k) continue; const f = fit(q, 5.4, 3.4, .88); if (f && f.b > 1.6 && f.a > 2) hut(c, f, r() < .4 ? { from: T.flee + Math.floor(r() * 40) } : {}); } }
function edge(c: Ctx, k: number): void { const { r, bl } = c; for (const q of lots(bl.lot, 620 + r() * 560, 3, r)) { if (r() < .3 + .6 * k) continue; const f = fit(q, 7.5, 4, .7); if (!f || f.b < 1.8) continue; if (r() < .6) hut(c, f, r() < .4 ? { from: T.flee + Math.floor(r() * 60) } : {}); else put(c, f, 3, 'house', { tag: 'lmhouse', from: r() < .3 ? T.calm : undefined }); } }

const BUSY = { old: .55, slum: .34, edge: .1, field: 0, far: 0, none: 0 }, seeded = (s: number) => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 12) >>> 0) / 4294967296);
export const fringe: Site['fringe'] = (m, bl, y, lod, here) => { if (bl.use >= Use.Field) return; strips(bl.lot, seeded(bl.seed ^ 0x2c7), BUSY[ward(bl.c[0], bl.c[1])], f => { if (here(f) && !barred({ ...f, b: 1.2 }, 1)) curb(m, f, y(f.x, f.z) + .16, lod); }); };
export function build(c: Ctx): boolean {
  const { bl } = c, [x, z] = bl.c, w = ward(x, z); c.ruin = 0; if (bl.use === Use.Park || areaOf(bl.lot) < 80 || w === 'none' || w === 'field' || w === 'far') return true;
  if (w === 'old') town(c, clamp(1 + outAt(x, z) / 160)); else if (w === 'slum') slum(c, clamp(1 + slumAt(x, z) / 120)); else edge(c, clamp((outAt(x, z) + 30) / 160)); return true;
}
void WASH as unknown as RGB;
