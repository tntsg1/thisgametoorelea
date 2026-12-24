// 岩山市各片的房子：城中商业街、湖边的旅馆、北边服务人员住的老街、中间的民宿和公寓、山脚的别墅。高楼少（917），多数两到七层。
// 街坊由引擎切，这里只管每个街坊里盖什么，以及 921 章的冲击波把它们压成什么样。各片的样子是推测。
import { M, PAL, Use, filled, fit, jit, lots, pick, shopRow, type Bld, type Ctx, type RGB } from '../../city.ts';
import { inside, obb, rectIn } from '../../poly.ts';
import { C as MC, mx } from '../../pal.ts';
import { STY, type Layer, type StyName } from '../../styles.ts';
import { HC, LOTS, T, away, blastK, clamp, lakeD, ward } from './plan.ts';
import { creekD } from './terrain.ts';

type F = { x: number; z: number; ux: number; uz: number; a: number; b: number };
const barred = (x: number, z: number, R: number) => lakeD(x, z) < R + 12 || creekD(x, z) < R + 14 || LOTS.some(q => { const c = Math.cos(q.r), s = Math.sin(q.r), u = (x - q.x) * c + (z - q.z) * s, v = (z - q.z) * c - (x - q.x) * s; return Math.abs(u) < q.a + R * .8 + 4 && Math.abs(v) < q.b + R * .8 + 4; });
const GRIME: RGB[] = [mx(MC.concrete, MC.soil, .42, .8), mx(MC.concrete, MC.graphite, .4, .8), mx(MC.concrete, MC.olive, .3, .8)], MOSSY: RGB[] = [mx(MC.concrete, MC.soil, .6, .62), mx(MC.olive, MC.soil, .4, .7), mx(MC.asphalt, MC.concrete, .3, .9), mx(MC.concrete, MC.graphite, .55, .7)];
function put(c: Ctx, f: F, fl: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined {
  const { r, bl } = c; if (barred(f.x, f.z, Math.max(f.a, f.b))) return undefined; const q = STY[sty], h = Math.max(1, Math.round(fl)) * q.fh + (sty === 'shop' ? .6 : 0), R = c.ruin; let keep = 1, lean = 0; const t = r(), dir = r() * 6.283; if (t < R * .16) keep = .06 + r() * .18; else if (t < R * .42) keep = .32 + r() * .42; else if (t < R * .86) keep = .78 + r() * .19; if (r() < R * .05 && h > 14) lean = .012 + r() * .045;
  const g = clamp(.1 + R * .5 + (r() - .5) * .35), b: Bld = { ...f, h, m, sty, mat: 'concrete_worn', tint: jit(r, pick(r, PAL.old)), roof: 'concrete_worn', rtint: jit(r, pick(r, PAL.roof), .1), seed: Math.floor(r() * 65535), keep, lean, dir, wear: clamp(.56 + R * .4 + (r() - .5) * .34, .3, 1), green: clamp(bl.wild * .9 - .08 + (r() - .5) * .4, .05, .85), soot: r() < .06 ? .35 + r() * .6 : r() * .14, lit: 0, hive: 0, ...o };
  b.tint = mx(b.tint, GRIME[b.seed % 3], .1 + g * .5, .98 - g * .22); if (b.roof !== 'roof_tile') b.rtint = mx(b.rtint, MOSSY[(b.seed >> 3) % 4], .35 + g * .5, 1); c.out.push(b); return b;
}
interface Look { s: StyName; m: Layer; p: RGB[]; w: number }
const TILE: RGB[] = [mx(MC.ceramic, MC.canvas, .25), mx(MC.ceramic, MC.concrete, .4), mx(MC.ceramic, MC.rust, .16), mx(MC.ceramic, MC.vaultBlue, .1, .95)], WASH: RGB[] = [mx(MC.canvas, MC.ceramic, .45), mx(MC.sand, MC.ceramic, .5), mx(MC.rust, MC.ceramic, .62), mx(MC.sand, MC.rust, .2), mx(MC.olive, MC.ceramic, .7)], WOOD: RGB[] = [mx(MC.canvas, MC.rust, .45, .7), mx(MC.soil, MC.rust, .35, .85), mx(MC.sand, MC.rust, .4, .72)];
const LOOK: Record<string, Look[]> = {
  core: [{ s: 'hotel', m: 'plaster', p: WASH, w: 2 }, { s: 'shop', m: 'plaster', p: TILE, w: 2.2 }, { s: 'ribbon', m: 'concrete', p: TILE, w: 1 }, { s: 'balc', m: 'plaster', p: WASH, w: 1.6 }, { s: 'office', m: 'concrete_worn', p: PAL.off, w: .8 }],
  shore: [{ s: 'balc', m: 'plaster', p: TILE, w: 2.4 }, { s: 'hotel', m: 'plaster', p: WASH, w: 1.4 }, { s: 'flatBay', m: 'plaster', p: TILE, w: 1 }],
  old: [{ s: 'flatOld', m: 'brick', p: [mx(MC.rust, MC.concrete, .42), mx(MC.rust, MC.canvas, .4)], w: 1.6 }, { s: 'flatOld', m: 'concrete_worn', p: PAL.old, w: 2 }, { s: 'shop', m: 'plaster', p: WASH, w: 1 }],
  town: [{ s: 'balc', m: 'plaster', p: WASH, w: 1.8 }, { s: 'flat', m: 'plaster', p: WASH, w: 1.6 }, { s: 'shop', m: 'plaster', p: TILE, w: 1.6 }, { s: 'flatOld', m: 'plaster', p: PAL.old, w: 1 }],
};
const wall = (r: () => number, k: string): Look => { const a = LOOK[k]; let s = 0; for (const q of a) s += q.w; let t = r() * s; for (const q of a) if ((t -= q.w) <= 0) return q; return a[0]; };
const TROOF: RGB[] = [mx(MC.rust, MC.graphite, .5), mx(MC.rust, MC.graphite, .25), mx(MC.graphite, MC.concrete, .35), mx(MC.rust, MC.canvas, .35, .8), mx(MC.graphite, MC.vaultBlue, .3)];
/** 地块沿街盖满，低的盖坡屋顶 */
function blocks(c: Ctx, k: string, T0: number, gap: number, fl: [number, number], low: number, A: number, B: number) {
  const { r, bl } = c; for (const q of lots(bl.lot, T0 * (.7 + r() * .8), gap + r() * 3, r)) { if (r() < .1) continue; const f = fit(q, A, B, .95); if (!f || f.b < 3.4) continue; const w = wall(r, k), t = r(), h = t < low, n = h ? 2 + r() * 1.4 : fl[0] + r() * (fl[1] - fl[0]); put(c, { ...f, b: w.s === 'balc' || w.s.startsWith('flat') ? Math.min(f.b, 8.5) : f.b }, n, h && f.b < 9 ? M.House : t > .84 && f.a > 13 ? M.Ell : M.Box, h ? 'flatOld' : w.s, { mat: w.m, tint: jit(r, pick(r, w.p), .1), ...(h && f.b < 9 ? { roof: 'roof_tile' as Layer, rtint: jit(r, pick(r, TROOF), .12), lean: 0 } : {}) }); }
}
/** 成排的公寓式酒店 */
function rows(c: Ctx, k: string, fl: number) {
  const { r, bl } = c, o = obb(bl.lot); let { ux, uz } = o; if (Math.abs(ux) < Math.abs(uz)) [ux, uz] = [-uz, ux]; const d = 5.4 + r() * 1.4, gap = 12 + fl * (1.7 + r() * .5), w = wall(r, k), len = 15 + r() * 14, tint = jit(r, pick(r, w.p), .08), R = o.a + o.b; for (let v = -R + d + r() * 6, j = 0; v < R; v += d * 2 + gap, j++) for (let u = -R + r() * 12; u < R; u += len * 2 + 7 + r() * 9) { const x = o.cx + ux * u - uz * v, z = o.cz + uz * u + ux * v; if (!inside(bl.lot, x, z)) continue; let a = len; while (a > 8 && !rectIn(bl.lot, x, z, ux, uz, a, d)) a -= 2.5; if (a <= 8 || r() < .1) continue; put(c, { x, z, ux, uz, a, b: d }, fl - (r() < .3 ? 1 : 0), M.Slab, w.s === 'shop' ? 'balc' : w.s, { mat: w.m, tint: jit(r, tint, .05) }); }
  if (r() < .5) for (let i = 0; i < bl.lot.length; i++) if (r() < .4) { const m = c.out.length; shopRow(c, bl.lot[i], bl.lot[(i + 1) % bl.lot.length], 4.8, 1 + Math.floor(r() * 2), .6); for (let q = c.out.length - 1; q >= m; q--) if (barred(c.out[q].x, c.out[q].z, c.out[q].a)) c.out.splice(q, 1); }
}
/** 别墅：每户一块地，主楼带一间矮的侧屋，坡屋顶、方向各偏一点；十户里塌了三四户 */
function villas(c: Ctx) {
  const { r, bl } = c, wood = r() < .35; for (const q of lots(bl.lot, 1150 + r() * 650, 7, r)) { if (r() < .16) continue; const f = fit(q, 7 + r() * 3.4, 5 + r() * 1.7, .66); if (!f || f.b < 3.6) continue; const a = (r() - .5) * .7, C = Math.cos(a), S = Math.sin(a); [f.ux, f.uz] = [f.ux * C - f.uz * S, f.uz * C + f.ux * S]; const lay: Layer = wood ? 'bark' : r() < .3 ? 'brick' : 'plaster', tint = jit(r, pick(r, wood ? WOOD : WASH), .1), rt = jit(r, pick(r, TROOF), .14), o = { mat: lay, tint, roof: 'roof_tile' as Layer, rtint: rt, lean: 0 };
    if (r() < .16) { put(c, f, 1, M.Rubble, 'plain', { h: 1.2 + r() * 1.8, mat: 'rubble', roof: 'rubble', tint: jit(r, mx(MC.concrete, MC.soil, .35, .85)), keep: 1, lean: 0, green: .7 }); continue; } const b = put(c, f, 2 + (r() < .2 ? 1 : 0), M.House, 'flatBay', o); if (b && r() < .6) { const e = r() < .5 ? 1 : -1, a2 = 3.2 + r() * 1.6; put(c, { ...f, x: f.x + f.ux * e * (f.a + a2 - .6) - f.uz * 1.2, z: f.z + f.uz * e * (f.a + a2 - .6) + f.ux * 1.2, a: a2, b: f.b * .72 }, 1, M.House, 'flatBay', { ...o, seed: b.seed + 1 }); } }
}
export const build = (c: Ctx): boolean => filled(() => cover(c));
function cover(c: Ctx): boolean {
  const { bl, r } = c, [x, z] = bl.c; if (bl.use === Use.Rubble) c.ruin = Math.max(c.ruin, .95); const w = ward(x, z); switch (w) { case 'core': r() < .16 ? rows(c, 'core', 5 + Math.floor(r() * 3)) : blocks(c, 'core', 1100, 2.5, [3, 7.5], .16, 26, 14); break; case 'shore': r() < .45 ? rows(c, 'shore', 4 + Math.floor(r() * 3)) : villas(c); break; case 'old': blocks(c, 'old', 520, 2, [2.6, 5], .5, 16, 7); break; case 'town': r() < .3 ? rows(c, 'town', 3 + Math.floor(r() * 3)) : blocks(c, 'town', 760, 3, [2.6, 5.4], .34, 20, 9); break; default: villas(c); } return true;
}

/** 核爆压过去以后的样子：近处只剩墙根，往外是朝外歪、朝外塌，再远只是熏黑、缺顶。坡屋顶的小楼最不经压 */
export function hurt(q: Bld): void {
  const v = (q.seed * 104729 & 1023) / 1023, u = (q.seed * 7919 & 1023) / 1023, k = blastK(q.x, q.z) * (.82 + .36 * v); if (k <= .03) return; const slight = q.m === M.House || q.m === M.Shed || q.h < 8, p = k * (slight ? 1.35 : q.h > 24 ? 1.12 : 1); q.dir = away(q.x, q.z) + (u - .5) * .5; q.soot = clamp(Math.max(q.soot, .25 + k * 1.05)); q.wear = clamp(q.wear + .4 * k); q.green *= clamp(1 - k * 3); q.lit = 0; q.tint = mx(q.tint, MC.graphite, clamp(.75 * k + .05, 0, .72), 1 - .3 * k); q.rtint = mx(q.rtint, MC.graphite, clamp(.9 * k + .1, 0, .8), 1 - .3 * k);
  if (p > .86) { if (u < .62 || slight) { q.m = M.Rubble; q.sty = 'plain'; q.mat = q.roof = 'rubble'; q.h = Math.min(5.5, 1.3 + q.h * .13); q.keep = 1; q.lean = 0; q.tint = mx(MC.concrete, MC.graphite, .62 + .2 * v, .62); } else q.keep = Math.min(q.keep, .1 + .26 * v); return; }
  if (p > .56) { q.keep = Math.min(q.keep, slight ? .2 + .35 * v : .24 + .5 * v); if (q.h > 12) q.lean = Math.max(q.lean, .02 + .09 * u); if (!slight && q.h > 17 && u > .86) q.fallen = true; return; }
  if (p > .3) { q.keep = Math.min(q.keep, .5 + .46 * v); if (q.h > 14 && u > .6) q.lean = Math.max(q.lean, .01 + .04 * v); return; } q.keep = Math.min(q.keep, .82 + .18 * v);
}
export const TURN = { b: { x0: HC[0] - 3700, z0: HC[1] - 3700, x1: HC[0] + 3700, z1: HC[1] + 3700 }, from: T.blast, run: hurt };
