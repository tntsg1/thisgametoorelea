// 里德布尔县城的街坊：大街两边是两层的铺面，后面是带院子的土墙瓦房，城边是草顶的土屋。861 章县城丢了，炮打坏的一成多房子空了二十多年，885 章以后慢慢盖回来。哪一栋的命是推测。
import { clamp } from '../../../../shared/noise.ts';
import { M, Use, fit, jit, lots, pick, type Bld, type Ctx } from '../../city.ts';
import { areaOf } from '../../poly.ts';
import type { Site } from '../../site.ts';
import { curb, strips } from '../laji/curb.ts';
import './face.ts';
import { ADOBE, CLAY, MC, PLANK, THATCHY, mx } from './kit.ts';
import { T, creekD, daD, lakeD, lotAt, outAt, riverD, roadD, ward } from './plan.ts';

type F = { x: number; z: number; ux: number; uz: number; a: number; b: number };
const barred = (f: F, m = 2): boolean => { const R = Math.max(f.a, f.b); return Math.min(lakeD(f.x, f.z), riverD(f.x, f.z), creekD(f.x, f.z)) < R + 14 || lotAt(f.x, f.z, R * .85 + m) !== undefined; };
function put(c: Ctx, f: F, h: number, o: Partial<Bld> = {}): void { if (o.from !== undefined && o.to !== undefined && o.to <= o.from) return; const { r } = c; c.out.push({ ...f, h, m: M.House, sty: 'house', mat: 'plaster', tint: jit(r, pick(r, ADOBE), .07), roof: 'roof_tile', rtint: jit(r, pick(r, CLAY), .1), seed: Math.floor(r() * 65535), keep: 1, lean: 0, dir: 0, wear: .3 + r() * .4, green: 0, soot: r() * .08, lit: .36, hive: 0, tag: 'lbhouse', ...o }); }
/** 一栋房子：挨过炮的先塌着，再盖回来 */
function life(c: Ctx, f: F, h: number, o: Partial<Bld>, hit: number): void { if (barred(f)) return; const { r } = c; if (r() > hit) { put(c, f, h, o); return; } const at = r() < .3 ? T.west : T.fall, back = T.crop + Math.floor(r() * 60); put(c, f, h, { ...o, to: at }); put(c, f, h * .8, { ...o, from: at, to: back, tag: 'lbruin', m: M.Box, lit: 0 }); put(c, f, h, { ...o, from: back, wear: .15 }); }
const spin = (r: () => number, f: F, k: number): F => { const a = (r() - .5) * k, C = Math.cos(a), S = Math.sin(a); return { ...f, ux: f.ux * C - f.uz * S, uz: f.uz * C + f.ux * S }; }, back = (f: F, d: number, a: number, b: number): F => ({ ...f, x: f.x - f.uz * d, z: f.z + f.ux * d, a, b, ux: -f.ux, uz: -f.uz });
const TINR = [mx(MC.alloy, MC.concrete, .4), mx(MC.rust, MC.concrete, .4, .86)];
const hut = (c: Ctx, f: F, hit: number): void => life(c, spin(c.r, { ...f, a: Math.min(f.a, 5.2), b: Math.min(f.b, 3.1) }, .35), 2.5, { tint: jit(c.r, mx(MC.sand, MC.soil, .3 + c.r() * .3), .08), roof: 'grass', rtint: jit(c.r, THATCHY, .12), wear: .65, lit: .16 }, hit);
function town(c: Ctx, k: number): void {
  const { r, bl } = c; for (const u of lots(bl.lot, 210 + r() * r() * 420, 1 + r() * .7, r)) { const f = fit(u, 9.4, 16, .97); if (!f || f.a < 2.8 || f.b < 2.6) continue; if (r() < .03 + .26 * k) continue; const rd = roadD(f.x, f.z) - f.b, front = rd < 13, main = front && daD(f.x, f.z) - f.b < 14, d = Math.min(f.b * .5, front ? 4.8 : 3.3 + r() * .8), fl = main ? 2 : front ? r() < .5 ? 2 : 1 : r() < .16 - .1 * k ? 2 : 1, hit = .15 + (f.z < -700 ? .16 : 0); if (!front && r() < .16 + .4 * k) { hut(c, f, hit); continue; }
    const H = { ...f, a: Math.min(f.a * (main ? .98 : .78 + r() * .16), 9), b: d, x: f.x + f.uz * (f.b - d - 2), z: f.z - f.ux * (f.b - d - 2) }; if (f.b < 5) { life(c, { ...f, a: f.a * .92, b: Math.max(2.3, f.b - 1.4) }, 2.9 * fl, { tag: main ? 'lbshop' : 'lbhouse' }, hit); continue; } life(c, H, (main ? 3.4 : 2.9) + (fl - 1) * 2.8, { tag: main ? 'lbshop' : 'lbhouse', lit: main ? .5 : .34, ...(main || r() > .22 ? {} : r() < .6 ? { roof: 'grass' as const, rtint: jit(r, THATCHY, .14) } : { roof: 'corrugated' as const, rtint: jit(r, pick(r, TINR), .12) }) }, hit);
    const room = f.b * 2 - d * 2 - 6; if (room > 5.5 && r() < .62) { const q = Math.min(2.8, room / 2 - .7); put(c, back(f, f.b - q - .5, Math.min(f.a * (.35 + r() * .4), 6), q), 2.5, r() < .5 ? { roof: 'grass', rtint: jit(r, THATCHY, .12), lit: 0 } : { mat: 'bark', tint: jit(r, pick(r, PLANK), .1), lit: 0 }); }
  }
}
const seeded = (s: number) => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 12) >>> 0) / 4294967296);
export const fringe: Site['fringe'] = (m, bl, y, lod, here) => { if (bl.use >= Use.Field) return; const w = ward(bl.c[0], bl.c[1]); strips(bl.lot, seeded(bl.seed ^ 0x2c7), w === 'town' ? .4 : w === 'edge' ? .1 : 0, f => { if (here(f) && !barred({ ...f, b: 1.2 }, 1)) curb(m, f, y(f.x, f.z) + .16, lod); }); };
export function build(c: Ctx): boolean {
  const { bl, r } = c, [x, z] = bl.c, w = ward(x, z); c.ruin = 0; if (bl.use === Use.Park || areaOf(bl.lot) < 80) return true; const k = clamp(1 + outAt(x, z) / 170); if (w === 'town') town(c, k);
  else if (w === 'edge') for (const q of lots(bl.lot, 700 + r() * 600, 3, r)) { if (r() < .55) continue; const f = fit(q, 6, 3.4, .72); if (f && f.b > 1.9 && f.a > 2.4) hut(c, f, .2); } return true;
}
