// 千柱之城的街坊：红土砖和红土抹面的平顶院落，一两层，门边刷白；第一、二圈是客栈和铺面，城缘是带菜地的草顶土屋。全部是推测。柱子脚下留出一小块空地。
import { clamp, noise2, rng } from '../../../../shared/noise.ts';
import { M, Use, fit, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { areaOf } from '../../poly.ts';
import { C as MC, mx } from '../../pal.ts';
import type { Site } from '../../site.ts';
import type { Layer, StyName } from '../../styles.ts';
import { curb, strips } from '../laji/curb.ts';
import { LATER, LIMEW, REDST } from './kit.ts';
import { axisD, lotAt, outAt, pillarD, poolD, ward } from './plan.ts';

/** 红土墙：深红、赭红、土黄、偶尔一家刷白 */ const RED: RGB[] = [LATER, mx(LATER, MC.sand, .28), mx(LATER, MC.canvas, .38), mx(REDST, LATER, .5), mx(LATER, MC.sand, .5, .98)], WHITE: RGB[] = [LIMEW, mx(LIMEW, LATER, .18)], BLUE: RGB = mx(mx(MC.vaultBlue, MC.ceramic, .55), MC.canvas, .15, .95);
const FLAT: RGB[] = [mx(LATER, MC.sand, .55, .98), mx(LATER, MC.canvas, .6, .98), mx(MC.sand, MC.concrete, .4, .95), mx(LATER, MC.concrete, .45, .92)], THATCH: RGB[] = [mx(MC.straw, MC.soil, .35, .9), mx(MC.straw, MC.canvas, .3, .95), mx(MC.straw, MC.graphite, .25, .85)];
type F = { x: number; z: number; ux: number; uz: number; a: number; b: number };
/** 离柱子、浴池、单独画的地方太近就不盖 */ const barred = (f: F, g = 3): boolean => { const R = Math.hypot(f.a, f.b) * .86; if (axisD(f.x, f.z) < R * .8 + 8.5 || poolD(f.x, f.z) < R + 13 || lotAt(f.x, f.z, R)) return true; for (const e of [-1, -.33, .33, 1]) for (const h of [-1, 0, 1]) if (pillarD(f.x + f.ux * f.a * e - f.uz * f.b * h, f.z + f.uz * f.a * e + f.ux * f.b * h) < g) return true; return pillarD(f.x, f.z) < Math.min(f.a, f.b) + g; };
function put(c: Ctx, f: F, h: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined {
  if (barred(f)) { const g = { ...f, a: f.a * .55, b: f.b * .7, x: f.x + f.ux * f.a * .42, z: f.z + f.uz * f.a * .42 }; if (f.a < 4 || barred(g)) return undefined; f = g; }
  const { r } = c, b: Bld = { ...f, h, m, sty, mat: 'plaster', tint: jit(r, pick(r, RED), .09), roof: 'concrete_worn', rtint: jit(r, pick(r, FLAT), .1), seed: Math.floor(r() * 65535), keep: 1, lean: 0, dir: 0, wear: .4 + r() * .4, green: r() * .05, soot: r() * .12, lit: .24, hive: 0, ...o }; c.out.push(b); return b;
}
/** 四合的院落：临街一排两层，两边和后面是一层的厢房，中间空出院子 */
function court(c: Ctx, f: F, two: boolean, tint: RGB): void {
  const { r } = c, t = Math.min(3.1, f.b * .36), w = Math.min(3, f.a * .3), side = (s: number, z: number, a: number, b: number, h: number): void => { put(c, { ...f, x: f.x + f.ux * s - f.uz * z, z: f.z + f.uz * s + f.ux * z, a, b }, h, M.Box, 'house', { tint: jit(r, tint, .05), tag: 'crest', rtint: jit(r, pick(r, FLAT), .08), mat: r() < .24 ? 'brick' : 'plaster' }); };
  side(0, -f.b + t, f.a, t, two ? 6.1 : 3.3); if (f.b > 6) { side(0, f.b - t, f.a, t, r() < .3 ? 6 : 3.2); side(-f.a + w, 0, w, f.b - t * 2, 3.1); if (r() < .7) side(f.a - w, 0, w, f.b - t * 2, 3); }
}
function town(c: Ctx, k: number): void {
  const { r, bl } = c, hood = clamp(noise2(bl.c[0] / 190, bl.c[1] / 190, 182) * .8 + .5, 0, .999); for (const u of lots(bl.lot, 1500 + r() * 900, 2.4 + r() * 1.4, r)) for (const q of lots(u, r() < .42 ? 420 + r() * 220 : 150 + r() * 120, 1 + r() * .8, r)) {
    if (r() < .05 + .12 * k) continue; const f = fit(q, 12.5, 11, .97); if (!f || f.b < 2.2 || f.a < 2.4) continue; const t = r(), tint = t < .1 ? pick(r, WHITE) : t < .15 ? BLUE : RED[Math.floor(hood * 3 + r() * 2.4) % RED.length]; if (f.a > 6.5 && f.b > 6.2) court(c, f, r() < .55 - .3 * k, tint); else put(c, f, r() < .34 - .2 * k ? 6 : 3.1, M.Box, r() < .15 ? 'shack' : 'house', { tint: jit(r, tint, .07), tag: 'crest', mat: r() < .22 ? 'brick' : 'plaster' });
  }
}
/** 第一、二圈：三层的骑楼铺面、朝圣者住的大客栈 */
function bazaar(c: Ctx): void {
  const { r, bl } = c; for (const q of lots(bl.lot, r() < .3 ? 1500 : 420 + r() * 260, 2, r)) { if (r() < .04) continue; const f = fit(q, 19, 15, .96); if (!f || f.b < 2.8) continue; const tint = r() < .2 ? pick(r, WHITE) : pick(r, RED); if (f.a > 10 && f.b > 9) { court(c, f, true, tint); continue; } put(c, { ...f, b: Math.min(f.b, 8.5) }, 3.35 * (2 + Math.floor(r() * 1.7)), M.Box, 'house', { tag: 'crest', tint: jit(r, tint, .06), mat: r() < .3 ? 'brick' : 'plaster', lit: .4, wear: .3 + r() * .35 }); }
}
function edge(c: Ctx): void { const { r, bl } = c; for (const q of lots(bl.lot, 520 + r() * 520, 3, r)) { const e = clamp((outAt(...bl.c) + 60) / 220); if (r() < .2 + .6 * e) continue; const f0 = fit(q, 6, 4.4, .62); if (!f0 || f0.b < 2) continue; const a = (r() - .5) * .5, C = Math.cos(a), S = Math.sin(a), th = r() < .66; put(c, { ...f0, ux: f0.ux * C - f0.uz * S, uz: f0.uz * C + f0.ux * S }, 2.7, M.Box, 'shack', { tint: jit(r, pick(r, RED), .12), tag: 'slum', roof: th ? 'grass' as Layer : 'concrete_worn', rtint: jit(r, pick(r, th ? THATCH : FLAT), .12), lit: .1 }); } }
const BUSY = { hill: 0, bazaar: 1, town: .6, edge: .12, camp: 0, field: 0 }, seeded = (s: number) => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 12) >>> 0) / 4294967296);
export const fringe: Site['fringe'] = (m, bl, y, lod, here) => { if (bl.use >= Use.Field) return; strips(bl.lot, seeded(bl.seed ^ 0x2c7), BUSY[ward(bl.c[0], bl.c[1])], f => { if (!here(f) || barred({ ...f, b: 1.2 }, .6)) return; /* 圣城街边只有摊子、小吃和板车，不要废件堆和皮卡 */ let s = f.seed; for (let i = 0; i < 9; i++) { const k = rng(s * 31 + 7)(); if (k < .46 || k > .62 && k < .74 || k > .84) break; s += 101; } curb(m, { ...f, seed: s }, y(f.x, f.z) + .16, lod); }); };
export function build(c: Ctx): boolean {
  const { bl } = c, [x, z] = bl.c, w = ward(x, z); c.ruin = 0; if (bl.use === Use.Park || areaOf(bl.lot) < 70 || w === 'hill' || w === 'camp' || w === 'field') return true;
  if (w === 'bazaar') bazaar(c); else if (w === 'edge') edge(c); else town(c, clamp((outAt(x, z) + 900) / 900)); return true;
}
