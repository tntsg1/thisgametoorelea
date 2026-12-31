// 普通街坊怎么盖。城里是周边式的石楼，围着内院；老城矮而密；石山西北坡上是带花园的府邸；墙外是普通市民的小房子；东北的厂区、码头后面是石墙库房。全是推测，只有“大理石的古典房子”“郊区的普通市民”是写到的（935、498）。
import { M, add, fit, filled, jit, lots, pick, type Bld, type Ctx, type RGB } from '../../city.ts';
import { area2, areaOf, centroid, inset, rectIn, type P } from '../../poly.ts';
import { Z } from '../../site.ts';
import type { StyName } from '../../styles.ts';
import './house.ts';
import { COPPER, GREYST, MARBLE, MC, SLATE, STONES, TILES, jig, mx } from './kit.ts';
import { GRAND_HW, L, abs, clamp, cos, floor, grandD, hypot, max, min, navyD, near0, portD, round, shoreD, sin, wn, worksD } from './plan.ts';

/** 灯火：住人的楼夜里亮一半多 */ const LIT = .62;
const FLAT: RGB = mx(MC.ceramic, MC.concrete, .5, .9);
interface Look { roof: (r: () => number) => number; stone: RGB; k: number }
const roofTint = (r: () => number, k: number): RGB => k === 0 ? jit(r, pick(r, TILES), .09) : k === 1 ? jit(r, FLAT, .05) : k === 2 ? jit(r, SLATE, .08) : jit(r, COPPER, .07);
/** 沿一圈地块边摆一排楼。d 进深，f(x,z) 给层数 */
export function ringOf(c: Ctx, lot: P[], d: number, fl: (r: () => number) => number, lk: Look, o: { wmin?: number; wmax?: number; sty?: StyName; skip?: number; corner?: number; arcade?: number; flat?: boolean } = {}): void {
  const { r } = c, p = area2(lot) > 0 ? lot : [...lot].reverse(), n = p.length, { wmin = 15, wmax = 33 } = o; const V = p.map((a, i) => { const b = p[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: (b[0] - a[0]) / l, z: (b[1] - a[1]) / l, l }; });
  const base = fl(r); for (let i = 0; i < n; i++) {
    const v = V[i], u = V[(i + n - 1) % n], w = V[(i + 1) % n], c0 = -(u.x * v.x + u.z * v.z), s0 = abs(u.x * v.z - u.z * v.x), c1 = -(v.x * w.x + v.z * w.z), s1 = abs(v.x * w.z - v.z * w.x); if (v.l < 9) continue;
    /* 每条边从自己的起点铺到下一条边的楼背后，转角才不会空着，也不会叠着 */ const a0 = s0 > .3 ? max(0, d * c0 / s0) : 0, a1 = s1 > .3 ? d / s1 + max(0, d * c1 / s1) - .4 : 0, len = v.l - a0 - a1; if (len < 7) continue; const k = max(1, round(len / (wmin + r() * (wmax - wmin)))); let s = a0; const cuts = Array.from({ length: k }, () => .75 + r() * .5), sum = cuts.reduce((x, y) => x + y, 0);
    for (let j = 0; j < k; j++) { const W = len * cuts[j] / sum, m = s + W / 2; s += W; if (r() < (o.skip ?? 0)) continue; const h0 = o.flat ? base : clamp(base + (r() < .3 ? -1 : r() < .42 ? 1 : 0), 2, 7), q = r(), roof = lk.roof(r), first = j === 0 && s0 > .5, f = first && r() < (o.corner ?? .3) ? 4 : q < .3 ? 0 : q < .56 ? 1 : q < .72 && W > 20 ? 2 : q < .72 + (o.arcade ?? .16) ? 3 : 0;
      const x = p[i][0] + v.x * m - v.z * d / 2, z = p[i][1] + v.z * m + v.x * d / 2; add(c, { x, z, ux: v.x, uz: v.z, a: W / 2 - .04, b: d / 2 }, 4.9 + (h0 - 1) * 3.7 + (r() - .5) * .9, M.Box, o.sty ?? (r() < .6 ? 'marbleS' : 'marble'), { mat: 'concrete_panel', tint: jit(r, mx(lk.stone, pick(r, STONES), lk.k), .05), roof: roof ? 'concrete' : 'roof_tile', rtint: roofTint(r, roof), wear: .16 + r() * .22, green: 0, soot: r() * .06, lit: LIT, dir: roof * 10 + f, tag: 'kxhouse', keep: 1, lean: 0, fallen: false }); }
  }
}
const extra = (q: Partial<Bld>, r: () => number): Partial<Bld> => ({ mat: 'concrete_panel', roof: 'concrete', wear: .16 + r() * .16, green: 0, soot: 0, lit: LIT, keep: 1, lean: 0, fallen: false, ...q });
/** 街坊中间的院子里：后罩房、小花园 */
function yardIn(c: Ctx, d: number, lk: Look): void { const { r } = c, i = inset({ p: c.bl.lot, e: c.bl.lot.map(() => d + 5) })?.p; if (!i || areaOf(i) < 700) return; for (const q of filled(() => lots(i, 900, 6, r))) { if (r() < .45) continue; const f = fit(q, 13, 5, .8); if (f && f.b > 3) add(c, f, 3.7 * (1 + floor(r() * 2)) + .6, M.Box, 'marble', extra({ tint: jit(r, mx(lk.stone, GREYST, .3), .05), roof: 'roof_tile', rtint: jit(r, pick(r, TILES), .1), dir: .6, tag: 'kxcot' }, r)); } }
/** 占满一整个街坊的公共建筑：前面留一片广场 */
function civic(c: Ctx, kind: number): boolean {
  const { r, bl } = c, f = fit(bl.lot, 46, 34, .74); if (!f || f.b < 15 || f.a < 18) return false; /* 正面朝着石山 */ const [s, t] = L(f.x, f.z), k = hypot(s, t) || 1, A = -.2, dx = -(cos(A) * s - sin(A) * t) / k, dz = -(sin(A) * s + cos(A) * t) / k; let best = -9, u = [f.ux, f.uz, f.a, f.b]; for (const [x, z, a, b] of [[f.ux, f.uz, f.a, f.b], [-f.uz, f.ux, f.b, f.a], [-f.ux, -f.uz, f.a, f.b], [f.uz, -f.ux, f.b, f.a]]) { /* 前面是 −t，也就是 (z, −x) */ const v = z * dx - x * dz + (a >= b ? .25 : 0); if (v > best) { best = v; u = [x, z, a, b]; } } const [ux, uz, a, b] = u;
  if (kind < .55) add(c, { ...f, ux, uz, a, b: b * .86 }, 15 + r() * 6, M.Box, 'marble', extra({ tint: jit(r, pick(r, STONES), .03), rtint: r() < .5 ? jit(r, COPPER, .06) : jit(r, pick(r, TILES), .08), dir: floor(r() * 4), tag: 'kxtemple' }, r)); else add(c, { ...f, ux, uz, a: min(a, b * 1.5) * .92, b: b * .8 }, 26 + r() * 9, M.Box, 'marble', extra({ tint: jit(r, pick(r, STONES), .03), rtint: jit(r, pick(r, TILES), .08), dir: r() < .62 ? 0 : r() < .4 ? 1 : 2, tag: 'kxdome' }, r)); return true;
}
/** 仓库和工厂 */
function stores(c: Ctx, T: number, hall: number): void { const { r, bl } = c; for (const q of filled(() => lots(bl.lot, T, 9, r))) { const f = fit(q, 46, 17, .9); if (!f || f.b < 5) continue; const k = r(); add(c, f, hall + r() * 5, M.Box, 'plant', extra({ mat: k < .55 ? 'concrete' : 'brick', tint: k < .55 ? jit(r, mx(pick(r, STONES), GREYST, .55), .06) : jit(r, mx(mx(MC.rust, MC.canvas, .4), MC.concrete, .35), .07), roof: r() < .6 ? 'roof_tile' : 'corrugated', rtint: r() < .6 ? jit(r, pick(r, TILES), .1) : jit(r, mx(MC.alloy, MC.graphite, .3), .08), wear: .4, soot: r() * .35, dir: floor(r() * 3), tag: 'kxstore' }, r)); } }
export function build(c: Ctx): boolean {
  const { r, bl } = c, [x, z] = bl.c, [s, t] = L(x, z), R = hypot(s, t - 745), A = areaOf(bl.lot), n = wn(x, z, 900, 71), v = r();
  if (bl.z === Z.Industry) { if (v < .5) stores(c, 5200, 9); else { stores(c, 7600, 11); for (let i = 0; i < 2; i++) { const f = fit(bl.lot, 200, 200, 1); if (!f) break; const u = (r() - .5) * f.a * 1.5, w = (r() - .5) * f.b * 1.5; add(c, { x: f.x + f.ux * u - f.uz * w, z: f.z + f.uz * u + f.ux * w, ux: 1, uz: 0, a: 2.4, b: 2.4 }, 38 + r() * 22, M.Chimney, 'plain', { mat: 'brick', tint: jit(r, mx(MC.rust, MC.canvas, .4), .06), wear: .5, green: 0, keep: 1, lean: 0, fallen: false }); } } return true; }
  if (bl.z === Z.OldRes) { // 墙外：普通市民的小房子，一户一个小院
    for (const q of filled(() => lots(bl.lot, 460 + r() * 260, 3, r))) { if (r() < .16) continue; const f = fit(q, 7.5, 5, .66); if (!f || f.b < 2.6) continue; const two = r() < .4; add(c, f, two ? 6.2 : 3.3, M.Box, 'marble', extra({ mat: r() < .75 ? 'plaster' : 'concrete', tint: jit(r, mx(pick(r, STONES), MC.sand, .1 + r() * .2), .06), roof: 'roof_tile', rtint: jit(r, pick(r, TILES), .12), wear: .35, lit: .55, dir: r() < .4 ? 1 : 0, tag: 'kxcot' }, r)); } return true; }
  if (bl.z === Z.Estate) { // 府邸：石墙、花园，正房朝南
    const q = filled(() => lots(bl.lot, 6500, 4, r)); for (const p of q) { const f = fit(p, 26, 13, .62); if (!f || f.b < 6.5) continue; const rf = pick(r, [0, 1, 2, 3] as const); add(c, f, 4.9 + 3.7 * (1 + floor(r() * 2)), M.Box, 'marble', extra({ tint: jit(r, pick(r, STONES), .04), roof: rf ? 'concrete' : 'roof_tile', rtint: roofTint(r, rf), dir: rf * 10, tag: 'kxvilla' }, r)); } return true; }
  if (bl.z !== Z.Core && bl.z !== Z.Urban) return false;
  const old = bl.z === Z.Core, zone = wn(x, z, 1400, 72), lk: Look = { stone: pick(r, STONES), k: .3 + r() * .35, roof: old ? q => q() < .78 ? 0 : 1 : (() => { const k = zone + (r() - .5) * .5; return k > .28 ? (q: () => number) => { const u = q(); return u < .5 ? 3 : u < .8 ? 2 : 1; } : k > -.12 ? (q: () => number) => { const u = q(); return u < .62 ? 0 : u < .84 ? 1 : 2; } : (q: () => number) => { const u = q(); return u < .55 ? 1 : u < .85 ? 0 : 3; }; })() };
  /* 码头后面半公里全是仓库 */ if (!old && min(portD(x, z), navyD(x, z)) < 620 && v < .8) { stores(c, 2600, 8.5); return true; }
  if (A > 5200 && v < (old ? .05 : .055) && civic(c, r())) return true;
  const near = 1 - clamp((R - 1500) / 4200), D = old ? 11.5 : 13.5, fl = old ? (q: () => number) => 3 + floor(q() * 1.8) : (q: () => number) => clamp(round(3.1 + 2.1 * near + .8 * n + q() * .7), 3, 6);
  if (A < 1500) { const f = fit(bl.lot, 24, 13, .96); if (f && f.b > 4) add(c, f, 4.9 + 3.7 * (fl(r) - 1), M.Box, 'marbleS', extra({ tint: jit(r, lk.stone, .04), rtint: roofTint(r, 1), dir: 10, tag: 'kxhouse' }, r)); return true; }
  /* 百米大道两边：一色三层大理石楼，底层连拱廊，檐口取齐（935 章只说地面是古典大理石建筑，式样是推测） */
  if (bl.lot.some((p, i) => { const q = bl.lot[(i + 1) % bl.lot.length]; return grandD((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) < GRAND_HW + 12; })) { ringOf(c, bl.lot, D, () => 3, { stone: MARBLE, k: .5, roof: () => 0 }, { corner: .16, arcade: .92, sty: 'marble', flat: true, wmin: 24, wmax: 40 }); yardIn(c, D, lk); return true; }
  ringOf(c, bl.lot, D, fl, lk, { corner: old ? .16 : .3, arcade: old ? .28 : R < 1900 ? .22 : .08, skip: R > 5200 ? .06 : .015 }); yardIn(c, D, lk);
  /* 大院子里再横一排，把院子隔成两个 */ const i = inset({ p: bl.lot, e: bl.lot.map(() => D) })?.p; if (i && areaOf(i) > 9000) { const f = fit(i, 60, 6, .98); if (f && f.a > 24 && rectIn(i, f.x, f.z, f.ux, f.uz, f.a, 6)) { const k = max(1, round(f.a / 14)); for (let j = 0; j < k; j++) { const u = -f.a + (j + .5) * 2 * f.a / k, rf = lk.roof(r); add(c, { ...f, x: f.x + f.ux * u, z: f.z + f.uz * u, a: f.a / k - .04, b: 6 }, 4.9 + 3.7 * (fl(r) - 1), M.Box, 'marble', extra({ tint: jit(r, mx(lk.stone, pick(r, STONES), .4), .05), roof: rf ? 'concrete' : 'roof_tile', rtint: roofTint(r, rf), dir: rf * 10, tag: 'kxhouse' }, r)); } } }
  return true;
}
void MARBLE; void centroid; void jig; void near0; void shoreD; void worksD;
