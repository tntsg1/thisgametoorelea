// 西洲旧城的街区生成：干道切出大街区，再切出街坊、地块和建筑。和清泉市用同一种记录（Cell、Block、Bld），但体型完全不同：
// 丘陵上的县城，多数楼三到七层，最高十几层，密度不大，草木茂盛（265、618）；四新区在水里泡了几十年，倒塌多，墙上有水线（321、985）。
import { clamp, mix, noise2, rng, smooth } from '../../../../shared/noise.ts';
import { M, PAL, Use, clip, fit, jit, lots, pick, type Bld, type Block, type Cell, type Street } from '../../city.ts';
import { areaOf, bbox, centroid, hitBox, inset, inside, obb, rectIn, split, subdivide, type Box, type Cut, type P, type Poly } from '../../poly.ts';
import { C as MC, mx } from '../../pal.ts';
import { STY, type Layer, type StyName } from '../../styles.ts';
import { CITY_LINES, LINES, OLD, RAILS, RoadCls, Z, cityD, dense, inSixin, lotAt, wildness, wooded, zoneAt, type Line } from './plan.ts';
import { CHANGES, regionW } from './terrain.ts';

type F = { x: number; z: number; ux: number; uz: number; a: number; b: number };
interface Ctx { r: () => number; bl: Block; out: Bld[]; ruin: number; wet: boolean }
const hash = (x: number, z: number) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
const near = (a: P, b: P) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < .5;
let CELLS: Cell[] | undefined; const ARTS: Street[] = [], grid = new Map<number, number[]>(), G = 2048, gk = (i: number, j: number) => (i + 64) * 256 + j + 64;
export function cells(): Cell[] {
  if (CELLS) return CELLS; const rnd = rng('xizhou-net'); let ps: Poly[] = [{ p: OLD, e: OLD.map(() => 0) }];
  const ext = (p: P[], d = 260): P[] => { const e = (a: P, b: P): P => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / l * d, a[1] + (a[1] - b[1]) / l * d]; }; return [e(p[0], p[1]), ...p, e(p[p.length - 1], p[p.length - 2])]; };
  for (const l of CITY_LINES) { const e = ext(l.pts); ps = ps.flatMap(q => split(q, e, l.hw)); }
  const cuts: Cut[] = []; ps = ps.flatMap(q => subdivide(q, () => 4.6e5, A => A > 1.2e6 ? 8 : 6.5, rnd, cuts));
  for (const c of cuts) for (const p of clip(c.p, (x, z) => !!lotAt(x, z, 3) || wooded(x, z) > .55)) ARTS.push({ p, h0: near(p[0], c.p[0]) ? c.h0 : 0, h1: near(p[p.length - 1], c.p[c.p.length - 1]) ? c.h1 : 0, hw: c.hw, cls: RoadCls.St, seed: ARTS.length * 7 + 3, ruin: .5 });
  CELLS = ps.map((poly, i) => { const c = centroid(poly.p); return { i, poly, c, b: bbox(poly.p), z: zoneAt(c[0], c[1]) }; });
  for (const c of CELLS) for (let i = Math.floor(c.b.x0 / G); i <= Math.floor(c.b.x1 / G); i++) for (let j = Math.floor(c.b.z0 / G); j <= Math.floor(c.b.z1 / G); j++) { const k = gk(i, j); let q = grid.get(k); if (!q) grid.set(k, q = []); q.push(c.i); }
  return CELLS;
}
export function cellsIn(b: Box): Cell[] { const C = cells(), s = new Set<number>(); for (let i = Math.floor(b.x0 / G); i <= Math.floor(b.x1 / G); i++) for (let j = Math.floor(b.z0 / G); j <= Math.floor(b.z1 / G); j++) for (const k of grid.get(gk(i, j)) ?? []) s.add(k); return [...s].map(i => C[i]).filter(c => hitBox(c.b, b)); }
let mains: (Street & { b: Box })[] | undefined;
/** 与范围相交的干道：旧城干道、二级街道、城外公路、高架、铁路（铁路由调用者另行处理） */
export function mainRoads(b: Box): Street[] {
  if (!mains) { cells(); const m = (l: Line) => (x: number, z: number) => l.cls !== RoadCls.New && l.cls !== RoadCls.Exp && !!lotAt(x, z); mains = [...LINES.flatMap((l, i) => clip(l.pts, m(l), 40).map(q => ({ p: q, hw: l.hw, cls: l.cls, seed: 900 + i, id: l.id, ruin: l.ruin, from: l.from, to: l.to }))), ...ARTS].map(s => ({ ...s, b: bbox(s.p) })); }
  return mains.filter(s => hitBox(s.b, b, s.hw));
}
export const rails = (): Line[] => RAILS;

// ───────── 街坊 ─────────
const TB: Partial<Record<Z, number>> = { [Z.Urban]: 2.5e4, [Z.Industry]: 5.6e4, [Z.Estate]: 4.4e4, [Z.OldRes]: 2.2e4, [Z.Village]: 2.6e4, [Z.Wild]: 9e4 };
export function blocks(c: Cell): Block[] {
  if (c.blocks) return c.blocks; const rnd = rng(c.i * 7919 + 41), cuts: Cut[] = [], out: Block[] = []; c.streets = [];
  const parts = subdivide(c.poly, q => TB[zoneAt(q[0], q[1])] ?? 3.6e4, A => A > 1.5e5 ? 6.5 : A > 7e4 ? 5 : 3.6, rnd, cuts), skip = (x: number, z: number) => !!lotAt(x, z, 2) || wooded(x, z) > .34;
  for (const k of cuts) { const m = k.p[0], n = k.p[k.p.length - 1], x = (m[0] + n[0]) / 2, z = (m[1] + n[1]) / 2, y = zoneAt(x, z), dn = dense(x, z); if (y === Z.Wild || dn < .04 + .16 * hash(m[0], m[1])) continue; for (const p of clip(k.p, skip)) c.streets.push({ p, h0: near(p[0], m) ? k.h0 : 0, h1: near(p[p.length - 1], n) ? k.h1 : 0, hw: k.hw, cls: y === Z.Village || dn < .2 ? RoadCls.Dirt : k.hw > 6 ? RoadCls.St : RoadCls.Lane, seed: c.i * 131 + c.streets.length, ruin: inSixin(x, z) ? .8 : .5 }); }
  for (const q of parts) {
    const seed = (c.i * 1013 + out.length * 37) | 0, r = rng(seed), ct = centroid(q.p), z = zoneAt(ct[0], ct[1]); if (z === Z.Place) continue; const curb = inset(q); if (!curb) continue;
    const lot = inset({ p: curb.p, e: curb.p.map(() => z === Z.OldRes || z === Z.Village ? 2.2 : 3.6) }), w = wildness(ct[0], ct[1]), t = r(), d = dense(ct[0], ct[1]); let use = Use.Built;
    if (z === Z.Wild) use = Use.Wood; else if (z !== Z.Village && d < .06 + .2 * hash(ct[1], ct[0])) use = Use.Wood; else if (!lot || areaOf(lot.p) < 380) use = Use.Plaza; else if (z !== Z.Village && t < .09 + w * .1) use = Use.Park; else if (z === Z.Urban && t < .24) use = Use.Plaza; else if (t < .24 + w * .06 && z !== Z.Village) use = Use.Rubble;
    out.push({ curb: curb.p, lot: lot?.p ?? curb.p, c: ct, b: bbox(curb.p), z, seed, wild: w, belt: 5, use });
  }
  return c.blocks = out;
}

// ───────── 建筑 ─────────
function put(c: Ctx, f: F, h: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined {
  const { r, bl } = c; if (lotAt(f.x, f.z, Math.max(f.a, f.b) + 5) || wooded(f.x, f.z) > .42) return undefined; const q = STY[sty], n = Math.max(1, Math.round(h / q.fh)); h = n * q.fh;
  let keep = 1, lean = 0; const R = c.ruin, t = r(), dir = r() * 6.283; if (t < R * .16) keep = .08 + r() * .16; else if (t < R * .4) keep = .34 + r() * .4; else if (t < R * .8) keep = .8 + r() * .18; if (r() < R * .06 && h > 14) lean = .015 + r() * .05;
  const b: Bld = { ...f, h, m, sty, mat: 'concrete_worn', tint: jit(r, pick(r, PAL.old)), roof: 'concrete_worn', rtint: jit(r, pick(r, PAL.roof), .1), seed: Math.floor(r() * 65535), keep, lean, dir, wear: clamp(.6 + R * .4 + (r() - .5) * .3), green: clamp(bl.wild * .95 - .08 + (r() - .5) * .3, .05, .85), soot: r() < .1 ? .3 + r() * .6 : r() * .12, lit: 0, hive: 0, tag: c.wet ? 'wet' : undefined, ...o }; c.out.push(b); return b;
}
const OLDW: { s: StyName; m: Layer; w: number }[] = [{ s: 'flatOld', m: 'plaster', w: 3 }, { s: 'flatOld', m: 'concrete_worn', w: 2 }, { s: 'flatOld', m: 'brick', w: 2 }, { s: 'flat', m: 'plaster', w: 1.4 }], wall = (r: () => number) => { let t = r() * 8.4; for (const q of OLDW) if ((t -= q.w) <= 0) return q; return OLDW[0]; };
/** 层数：县城以四到七层为主，中心偶有十几层 */
const floors = (x: number, z: number, r: () => number) => { const c = Math.max(1 - Math.hypot(x, z) / 1500, .7 - Math.hypot(x - 6100, z - 1000) / 1600, 0), t = r(); return Math.round(2.6 + r() * 3.2 + c * 3.4 + (t > .955 - .05 * c ? 5 + r() * 7 : 0)); };
/** 中心街坊：沿街商住楼围合，里面是院子 */
function urban(c: Ctx) { const { r, bl } = c; for (const q of lots(bl.lot, 1500 + r() * 1500, 5 + r() * 3, r)) { const f = fit(q, 27, 13.5, .95); if (!f || f.b < 4.5) continue; if (r() < .1) continue; const n = floors(f.x, f.z, r), t = r(), w = wall(r); if (f.b > 8.5 && t < .16) { put(c, f, n * 3.9, M.Box, r() < .5 ? 'office' : 'ribbon', { mat: 'concrete_worn', tint: jit(r, pick(r, PAL.off)) }); continue; } put(c, { ...f, b: Math.min(f.b, 7.4) }, n * 3 + .8, t > .86 && f.a > 14 ? M.Ell : M.Box, t < .72 ? 'shop' : w.s, { mat: w.m, tint: jit(r, pick(r, w.m === 'brick' ? PAL.brick : PAL.old), .09) }); } }
/** 老居民区：五六层的条式楼成排，夹着平房 */
function rows(c: Ctx, tall: boolean) {
  const { r, bl } = c, o = obb(bl.lot); let ux = o.ux, uz = o.uz; if (Math.abs(ux) < Math.abs(uz)) [ux, uz] = [-uz, ux]; if (ux < 0) { ux = -ux; uz = -uz; } const fl = tall ? 6 + Math.floor(r() * 6) : 4 + Math.floor(r() * 3), d = 5.4 + r() * .8, gap = 12 + fl * 1.7, w = wall(r), len = 15 + r() * 14, tint = jit(r, pick(r, w.m === 'brick' ? PAL.brick : PAL.old), .08), R = o.a + o.b;
  for (let v = -R + d; v < R; v += d * 2 + gap) for (let u = -R + r() * 12; u < R; u += len * 2 + 7 + r() * 9) { const x = o.cx + ux * u - uz * v, z = o.cz + uz * u + ux * v; if (!inside(bl.lot, x, z)) continue; let a = len; while (a > 8 && !rectIn(bl.lot, x, z, ux, uz, a, d)) a -= 2.5; if (a <= 8 || r() < .13) continue; put(c, { x, z, ux, uz, a, b: d }, (fl - (r() < .2 ? 1 : 0)) * STY[w.s].fh, M.Slab, w.s, { mat: w.m, tint: jit(r, tint, .04) }); }
}
function old(c: Ctx) { const { r, bl } = c; if (r() < .5) return rows(c, false); for (const q of lots(bl.lot, 520 + r() * 480, 3, r)) { if (r() < .16) continue; const f = fit(q, 13, 7, .94); if (!f || f.b < 3) continue; const w = wall(r), low = r() < .45; put(c, f, low ? 3 * (1 + Math.floor(r() * 2)) : 3 * (3 + Math.floor(r() * 3)), low ? M.House : r() < .14 ? M.Ell : M.Box, low ? 'flatOld' : r() < .4 ? 'shop' : w.s, { mat: w.m, tint: jit(r, pick(r, w.m === 'brick' ? PAL.brick : PAL.old), .1), roof: low ? 'roof_tile' : 'concrete_worn', rtint: low ? jit(r, mx(MC.rust, MC.graphite, .6), .15) : jit(r, pick(r, PAL.roof), .1), lean: 0 }); } }
function village(c: Ctx) { const { r, bl } = c; for (const q of lots(bl.lot, 900, 6, r)) { if (r() > .42) continue; const f = fit(q, 7.2, 4.8, .7); if (f && f.b > 3) put(c, f, 3 * (1 + Math.floor(r() * 2.4)), M.House, 'flatOld', { mat: r() < .5 ? 'brick' : 'plaster', tint: jit(r, pick(r, r() < .4 ? PAL.brick : PAL.old), .1), roof: 'roof_tile', rtint: jit(r, mx(MC.rust, MC.graphite, .6), .15), lean: 0 }); } }
function plant(c: Ctx) { const { r, bl } = c; for (const q of lots(bl.lot, 4200 + r() * 5200, 10, r)) { const f = fit(q, 52, 22, .9); if (!f || f.b < 6) continue; const t = r(); if (t < .68) { const b = put(c, f, 7 + r() * 6, M.Shed, 'shed', { mat: 'corrugated', tint: jit(r, pick(r, PAL.shed), .1), roof: 'corrugated', rtint: jit(r, pick(r, PAL.shed), .12), lean: 0 }); if (b && r() < .2) c.out.push({ ...b, x: b.x + b.ux * (b.a + 5), z: b.z + b.uz * (b.a + 5), a: 1.7, b: 1.7, h: 30 + r() * 22, m: M.Chimney, sty: 'plain', mat: 'brick', tint: jit(r, PAL.brick[1]), keep: r() < .4 ? .6 : 1, seed: b.seed + 1 }); } else if (t < .82) { for (let k = -1; k < 2; k++) put(c, { ...f, x: f.x + f.ux * k * 11, z: f.z + f.uz * k * 11, a: 4.4, b: 4.4 }, 7 + r() * 4, M.Tank, 'plain', { mat: 'rust', tint: jit(r, mx(MC.alloy, MC.concrete, .5), .1), lean: 0, keep: 1 }); } else put(c, { ...f, b: Math.min(f.b, 9) }, 3.8 * (2 + Math.floor(r() * 3)), M.Box, 'plant', { mat: 'concrete_worn', tint: jit(r, pick(r, PAL.off)) }); } }
const HOT = new Map<number, Cell>();
export function buildings(c: Cell): Bld[] {
  if (c.blds) return c.blds; HOT.delete(c.i); HOT.set(c.i, c); if (HOT.size > 160) { const [i, o] = HOT.entries().next().value!; HOT.delete(i); o.blds = undefined; } const out: Bld[] = [];
  for (const bl of blocks(c)) { const built = bl.use === Use.Built, wood = bl.use === Use.Wood; if (!built && bl.use !== Use.Rubble && !wood) continue; const wet = inSixin(bl.c[0], bl.c[1]), r = rng(bl.seed ^ 0x5bd1), x: Ctx = { r, bl, out: [], wet, ruin: clamp((wet ? .72 : .42) + bl.wild * .2 + noise2(bl.c[0] / 700, bl.c[1] / 700, 191) * .25, .15, 1) };
    if (bl.use === Use.Rubble && r() < .6) { for (const q of lots(bl.lot, 2600, 5, r)) { const f = fit(q, 26, 15, .95); if (f && f.b > 4) put(x, f, 3 + r() * 5, M.Rubble, 'plain', { mat: 'rubble', tint: jit(r, mx(MC.concrete, MC.canvas, .3, .85)), roof: 'rubble', lean: 0, keep: 1 }); } out.push(...x.out); continue; }
    if (wood) x.ruin = 1.2; switch (bl.z) { case Z.Urban: urban(x); break; case Z.Industry: plant(x); break; case Z.Estate: rows(x, true); break; case Z.Village: village(x); break; default: old(x); } out.push(...(wood ? x.out.filter(() => r() < .12) : x.out)); }
  return c.blds = out.filter(q => { const k = dense(q.x, q.z); return k > .5 || hash(q.x, q.z) < .25 + k * 1.5; });
}
export { CHANGES, Use, regionW, cityD, mix, smooth };
