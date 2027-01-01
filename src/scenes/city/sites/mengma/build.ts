// 猛犸城的街坊。教区：荒地 → 一片大理石街区（785 起盖，807 已经盖好）。老城：漏风的茅棚和窝棚，778 章洪水冲掉大半，搭回来，930 章起一片一片换成刷红白漆的水泥房（953）。
// 大街两边和老城中间有石头地基的商铺没被冲走（779）。工业区是沿水泥公路排开的作坊（809），东边是当局盖的保障住宅（809），最外面是后来的混凝土格子楼（1035）。每一栋哪年盖、哪年塌是推测。
import { clamp, noise2 } from '../../../../shared/noise.ts';
import { M, PAL, Use, fit, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { areaOf } from '../../poly.ts';
import type { Site } from '../../site.ts';
import type { Layer, StyName } from '../../styles.ts';
import { curb, strips } from '../laji/curb.ts';
import './face.ts';
import { BOARD, BRICK, CEM, CEM2, MC, MUDW, PLASTIC, PRED, PTILE, PWALL, PWHITE, THATCH, TIN, WASH, mx } from './kit.ts';
import { slabAt } from './slabs.ts';
import { CROSS, DEEP, LONG, PORT, T, lotAt, mainD, millAt, outAt, ps, pw, railD, redAt, shoreD, ward, washAt, wn } from './plan.ts';

const CG = Math.cos(PORT.g), SG = Math.sin(PORT.g), FLAT: RGB[] = [mx(MC.concrete, MC.sand, .4, .95), mx(MC.concrete, MC.canvas, .3, .95), mx(MC.concrete, MC.graphite, .15, .95)], HEAP: RGB[] = [mx(MC.soil, MC.sand, .3, .8), mx(MC.soil, MC.graphite, .2, .8), mx(MC.rust, MC.soil, .5, .8)];
type F = { x: number; z: number; ux: number; uz: number; a: number; b: number }; interface Span { from?: number; to?: number }
const barred = (f: F, m = 2): boolean => { const R = Math.max(f.a, f.b); return shoreD(f.x, f.z) < R + 8 || lotAt(f.x, f.z, R * .85 + m) !== undefined || railD(f.x, f.z) < R * .8 + 7; };
function put(c: Ctx, f: F, h: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined {
  const [s, t] = ps(f.x, f.z), up = slabAt(s, t, Math.max(f.a, f.b) * .8); if (up !== undefined) o = { ...o, to: Math.min(o.to ?? 9999, up) };
  if (barred(f) || o.from !== undefined && o.to !== undefined && o.to <= o.from) return undefined; const { r } = c, b: Bld = { ...f, h, m, sty, mat: 'plaster', tint: jit(r, pick(r, WASH), .08), roof: 'concrete_worn', rtint: jit(r, pick(r, FLAT), .1), seed: Math.floor(r() * 65535), keep: 1, lean: 0, dir: 0, wear: .35 + r() * .4, green: 0, soot: r() * .1, lit: .3, hive: 0, ...o }; c.out.push(b); return b;
}
const spin = (r: () => number, f: F, k: number): F => { const a = (r() - .5) * k, C = Math.cos(a), S = Math.sin(a); return { ...f, ux: f.ux * C - f.uz * S, uz: f.uz * C + f.ux * S }; };
/** 一间窝棚：树枝、旧木板、塑料布，草顶或者铁皮顶 */
function hut(c: Ctx, f: F, s: Span, k = 0): void {
  const { r } = c, w = r(), t = r(), mat: Layer = w < .42 ? 'bark' : w < .72 ? 'plaster' : w < .86 ? 'corrugated' : 'brick', tint = w < .42 ? pick(r, BOARD) : w < .56 ? pick(r, PLASTIC) : w < .72 ? pick(r, MUDW) : w < .86 ? pick(r, TIN) : pick(r, BRICK), th = t < .42 - k * .2, pl = !th && t < .66;
  put(c, f, r() < .1 ? 4.8 : 2.45, M.Box, 'shack', { ...s, mat, tint: jit(r, tint, .13), tag: 'slum', roof: th ? 'grass' as Layer : pl ? 'plaster' : 'corrugated', rtint: jit(r, pick(r, th ? THATCH : pl ? PLASTIC : TIN), .15), wear: .65 + r() * .3, lit: .05 });
}
/** 窝棚的一辈子：洪水冲走 → 烂泥和木头 → 重新搭 → 到了 end 拆掉盖水泥房 */
function shanty(c: Ctx, f: F, end?: number, from?: number): void {
  const { r } = c; if (barred(f)) return; if (from === undefined && r() < washAt(f.x, f.z)) { hut(c, f, { to: T.flood }); const back = T.drain + Math.floor(r() * 7); if (r() < .7) put(c, { ...f, a: f.a * .9, b: f.b * .9 }, .4 + r() * .8, M.Rubble, 'plain', { from: T.flood, to: back, mat: 'bark', roof: 'mud', tint: jit(r, pick(r, HEAP), .1), rtint: jit(r, pick(r, HEAP), .1), lit: 0, soot: .1 }); hut(c, f, { from: back, to: end }, 1); } else hut(c, f, { from, to: end });
}
function maze(c: Ctx, q0: Ctx['bl']['lot'], thin: number, end?: number, from?: number): void { const { r } = c; for (const q of lots(q0, 200 + r() * 220, 1.4 + r() * .8, r)) { if (r() < thin) continue; const f = fit(q, 12, 4.6, .96); if (!f || f.b < 1.5 || f.a < 1.8) continue; shanty(c, spin(r, f, .15), end, from); } }
/** 一排红白水泥房 */
function redRow(c: Ctx, f: F, from: number, fl: number, to?: number): void { const { r } = c, sd = Math.floor(r() * 13000) * 5, flip = r() < .22; put(c, f, fl * 2.9, M.Box, 'slumflat', { from, to, mat: 'plaster', tint: jit(r, flip ? PRED : r() < .24 ? mx(PWHITE, PRED, .45) : PWHITE, .04), rtint: jit(r, r() < .3 ? mx(PRED, CEM, .4) : pick(r, FLAT), .08), seed: Math.min(65534, flip ? sd : sd + 1 + Math.floor(r() * 4)), tag: 'mmred', wear: .3, lit: .42 }); }
/** 沿街的铺子：砖墙瓦顶，石头地基，洪水以后还在（779） */
function shopRow(c: Ctx, f: F, end: number): void { const { r } = c, fl = r() < .45 ? 2 : 1, weak = r() < .3, o: Partial<Bld> = { mat: r() < .6 ? 'brick' : 'plaster', tint: jit(r, r() < .55 ? pick(r, BRICK) : pick(r, WASH), .08), roof: 'roof_tile', rtint: jit(r, pick(r, PTILE), .14), tag: 'tdrow', wear: .5 + r() * .3, lit: .16 }; put(c, { ...f, b: Math.max(2.4, f.b - .9) }, fl * 3 + (fl > 1 ? .4 : 0), M.House, r() < .55 ? 'shop' : 'house', { ...o, to: weak ? T.flood : end }); if (weak) shanty(c, f, end, T.drain + 1 + Math.floor(r() * 6)); if (r() < .9) redRow(c, f, end, 2 + Math.floor(r() * 2)); }
function slum(c: Ctx, k: number): void {
  const { r, bl } = c; for (const u of lots(bl.lot, 1900 + r() * 1700, 2.6 + r() * 1.4, r)) { const n = u.length; let x = 0, z = 0; for (const p of u) { x += p[0] / n; z += p[1] / n; } const red = r() < .86 - .45 * k, end = red ? redAt(x, z) + Math.floor(r() * 4) - (mainD(x, z) < 60 ? 6 : 0) : undefined, main = mainD(x, z) < 30;
    if (main) { for (const q of lots(u, 240 + r() * 120, 1.4, r)) { const f = fit(q, 13, 6, .96); if (!f || f.b < 2.2) continue; if (mainD(f.x, f.z) - f.b < 15) shopRow(c, f, end ?? T.red + 14); else shanty(c, f, end ?? T.red + 14); } continue; }
    maze(c, u, .04 + .25 * k, end); if (!end) continue; const two = noise2(x / 300, z / 300, 41); for (const q of lots(u, 330 + r() * 190, 3, r)) { const f = fit(q, 21, 4.6, .93); if (!f || f.b < 2.4 || f.a < 4 || barred(f)) continue; redRow(c, f, end + Math.floor(r() * 3), two > .1 ? 3 : 1 + Math.floor(r() * 2)); } }
}
function edge(c: Ctx, k: number): void { const { r, bl } = c; for (const q of lots(bl.lot, 420 + r() * 420, 3, r)) { if (r() < .3 + .62 * k) continue; const f = fit(q, 7, 4.4, .72); if (f && f.b > 1.7) shanty(c, spin(r, f, .4)); } }
/** 保障住宅：五层的水泥板楼（809） */
function flats(c: Ctx): void { const { r, bl } = c, up = T.flats - 1 + Math.floor(r() * 3); for (const u of lots(bl.lot, 2600, 2.6, r)) maze(c, u, .08, up - 1); for (const q of lots(bl.lot, 1150 + r() * 200, 8, r)) { const f = fit(q, 26, 5.6, .86); if (!f || f.b < 4 || f.a < 9) continue; put(c, { ...f, b: 5.6 }, 14.8, M.Slab, 'flatOld', { from: up, mat: 'concrete_panel', tint: jit(r, r() < .5 ? CEM : CEM2, .06), wear: .35, lit: .34 }); } }
/** 格子楼：同一个样子，一栋挨一栋（1035） */
function grid(c: Ctx): void { const { r, bl } = c, up = T.grid + Math.floor(22 * clamp(.5 + .5 * wn(bl.c[0], bl.c[1], 600, 44)) + r() * 4), h = 9 + Math.floor(clamp(.5 + .6 * wn(bl.c[0], bl.c[1], 500, 45)) * 8), tint = jit(r, r() < .6 ? CEM : CEM2, .07); for (const u of lots(bl.lot, 5200, 5, r)) maze(c, u, .6, up, T.drain + 4 + Math.floor(r() * 40)); for (const q of lots(bl.lot, 620 + r() * 120, 6.4, r)) { const f = fit(q, 15, 9, .95); if (!f || f.b < 5 || f.a < 7) continue; put(c, f, 2.8 * (h + (r() < .25 ? 1 : 0)), M.Box, 'flatBay', { from: up + Math.floor(r() * 3), mat: 'concrete_worn', tint: jit(r, tint, .03), tag: 'mmgrid', wear: .5, lit: .5 }); } }
/** 作坊和小工厂 */
function mill(c: Ctx, k: number): void { const { r, bl } = c; for (const q of lots(bl.lot, 1500 + r() * 2300, 7 + r() * 4, r)) { if (r() < .08 + .5 * k) continue; const f = fit(q, 30, 13, .86), from = T.works + 1 + Math.floor(r() * 26 * (k > .5 ? 1.6 : .5)); if (!f || f.b < 5) continue; if (r() < .68) put(c, f, 5.5 + r() * 3.4, M.Shed, 'shed', { from, mat: r() < .5 ? 'brick' : 'corrugated', tint: jit(r, r() < .5 ? pick(r, BRICK) : pick(r, PAL.shed), .1), roof: 'corrugated', rtint: jit(r, pick(r, PAL.shed), .12), wear: .3, soot: .1, lit: .4 }); else put(c, { ...f, b: Math.min(f.b, 7) }, 3.4 * (2 + Math.floor(r() * 2)), M.Box, 'plant', { from, mat: 'concrete_panel', tint: jit(r, CEM, .08), wear: .3, lit: .45 }); } }

/** 离教区里最近一条街的边缘多远 */
const onStreet = (s: number, t: number): number => { let d = 1e9; for (const c of CROSS) d = Math.min(d, Math.abs(s - c.s) - c.hw); for (const l of LONG) d = Math.min(d, Math.abs(t - l.t) - l.hw); return d; };
/** 教区的一个街坊：房子沿四边排成一圈，中间是院子 */
function parish(c: Ctx): void {
  const { r, bl } = c, Q = bl.lot.map(([x, z]) => ps(x, z)), s0 = Math.min(...Q.map(q => q[0])) + 2.4, s1 = Math.max(...Q.map(q => q[0])) - 2.4, t0 = Math.min(...Q.map(q => q[1])) + 2.4, t1 = Math.max(...Q.map(q => q[1])) - 2.4; for (const u of lots(bl.lot, 4200, 5, r)) maze(c, u, .8, T.parish); if (s1 - s0 < 30 || t1 - t0 < 24) return; const mid = Math.hypot((s0 + s1) / 2, ((t0 + t1) / 2 + 500) * .9), up = T.port + 1 + Math.floor(mid / 95 + r() * 5);
  const one = (s: number, t: number, da: number, a: number, b: number, front: boolean): void => { if (a < 3.6 || onStreet(s, t) < b * .5) return; const [x, z] = pw(s, t), C = Math.cos(da), S = Math.sin(da), f: F = { x, z, ux: CG * C - SG * S, uz: SG * C + CG * S, a, b }, pal = r() < .32, fl = pal ? 3 : 2 + Math.floor(r() * 2.4), h = fl * (pal ? 4.2 : 3.4) + .7, at = up + Math.floor(r() * 3), shop = front && r() < .5; if (r() < .5) put(c, f, h * .7, M.Frame, 'plain', { from: at - 2, to: at, mat: 'concrete', tint: jit(r, CEM, .05), keep: .6, wear: .2, lit: 0 }); put(c, f, h, M.Box, shop ? 'shop' : 'house', { from: at, mat: pal ? 'concrete' : 'plaster', tint: jit(r, pick(r, PWALL), .03), roof: 'roof_tile', rtint: jit(r, pick(r, PTILE), .07), tag: 'mmpar', wear: .1 + r() * .1, soot: 0, lit: .78 }); };
  const run = (L: number, fn: (o: number, a: number) => void): void => { for (let o = 0; o < L - 6;) { const w = Math.min(L - o, 13 + r() * 11), rest = L - o - w; const W = rest < 9 ? L - o : w; fn(o + W / 2, W / 2 - .12); o += W; } };
  const b0 = 6.2 + r() * 1.2; run(s1 - s0, (o, a) => one(s0 + o, t1 - b0, Math.PI, a, b0, true)); run(s1 - s0, (o, a) => one(s0 + o, t0 + b0, 0, a, b0, true)); const L = t1 - t0 - 4 * b0 - 3; if (L < 12) return; run(L, (o, a) => one(s0 + b0, t0 + 2 * b0 + 1.5 + o, -Math.PI / 2, a, b0, r() < .4)); run(L, (o, a) => one(s1 - b0, t0 + 2 * b0 + 1.5 + o, Math.PI / 2, a, b0, r() < .4));
  /* 中间背靠背的两排，隔着巷子和小院子 */ const W = s1 - s0 - 4 * b0, n = Math.floor((L - 9) / 33); if (W > 30) for (let j = 0; j < n; j++) { const t = t0 + 2 * b0 + 1.5 + L * (j + .5) / n, gap = r() < .5 ? .5 : .38 + r() * .24; for (const f of [-1, 1]) run(W - 20, (o, a) => { if (Math.abs((o + 10) / W - gap) * W < a + 3.4) return; one(s0 + 2 * b0 + 10 + o, t + f * 5.7, f > 0 ? Math.PI : 0, a, 5.5, r() < .2); }); }
}

const BUSY = { port: 0, slum: .62, flats: .3, grid: .5, mill: .16, edge: .1, field: 0, far: 0, none: 0 }, seeded = (s: number) => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((s ^ s >>> 12) >>> 0) / 4294967296);
export const fringe: Site['fringe'] = (m, bl, y, lod, here) => { if (bl.use >= Use.Field) return; strips(bl.lot, seeded(bl.seed ^ 0x2c7), BUSY[ward(bl.c[0], bl.c[1])], f => { if (here(f) && !barred({ ...f, b: 1.2 }, 1)) curb(m, f, y(f.x, f.z) + .16, lod); }); };
export function build(c: Ctx): boolean {
  const { bl } = c, [x, z] = bl.c, w = ward(x, z), [s, t] = ps(x, z); c.ruin = 0; if (bl.use === Use.Park || areaOf(bl.lot) < 80 || w === 'none' || w === 'field' || w === 'far') return true;
  if (w === 'port') { if (t > -DEEP) parish(c); } else if (w === 'slum') slum(c, clamp(1 + outAt(x, z) / 420)); else if (w === 'flats') flats(c); else if (w === 'grid') grid(c); else if (w === 'mill') mill(c, clamp((-620 - t) / 700 + Math.max(0, millAt(s, t) + 260) / 300 + Math.max(0, -s - 3000) / 900)); else edge(c, clamp((outAt(x, z) + 40) / 380)); return true;
}
