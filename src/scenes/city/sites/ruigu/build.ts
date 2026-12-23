// 瑞谷市各片的房子。多数楼的主体还在：这座城没挨过重炮和轰炸，是缺粮、缺水、缺电把人逼走的（384）。墙皮、窗户、屋顶按空了两百年做。
// 街坊由引擎切，这里只管每个街坊里盖什么。各片的样子是推测，层数范围见 docs/cloud/瑞谷市-规划.md。
import { clamp, noise2, smooth } from '../../../../shared/noise.ts';
import { M, PAL, Use, fit, jit, lots, pick, shopRow, type Bld, type Ctx, type RGB } from '../../city.ts';
import { inside, obb, rectIn } from '../../poly.ts';
import { C as MC, mx } from '../../pal.ts';
import { wn } from '../../site.ts';
import { STY, type Layer, type StyName } from '../../styles.ts';
import { LOTS, T, linkAt, outAt, ward } from './plan.ts';
import { creekD, riverD } from './terrain.ts';

type F = { x: number; z: number; ux: number; uz: number; a: number; b: number };
/** 打过仗的几片：中心、半径、章号、中招的比例。炮击前后的楼是两份记录，按章号换 */
const HITS: { x: number; z: number; r: number; ch: number; k: number }[] = [
  { x: 3860, z: -60, r: 170, ch: T.siege, k: .5 }, { x: 3330, z: 330, r: 160, ch: T.ambush, k: .6 }, { x: -4120, z: 2560, r: 190, ch: T.sw, k: .45 },
  { x: 2420, z: 860, r: 260, ch: T.mall, k: .8 }, { x: 1500, z: -800, r: 210, ch: T.mall, k: .35 }, { x: -1820, z: -2130, r: 90, ch: T.crash, k: .7 },
];
const hit = (x: number, z: number) => { for (const q of HITS) { const d = Math.hypot(x - q.x, z - q.z); if (d < q.r) return { ch: q.ch, k: q.k * (1.25 - d / q.r) }; } };
/** 不能落楼的地方：手工场地、线路走廊、河岸 */
const barred = (x: number, z: number, R: number) => linkAt(x, z) < R + 16 || riverD(x, z) < R + 9 || creekD(x, z) < R + 4 || LOTS.some(q => { const c = Math.cos(q.r), s = Math.sin(q.r), u = (x - q.x) * c + (z - q.z) * s, v = (z - q.z) * c - (x - q.x) * s; return Math.abs(u) < q.a + R * .8 + 4 && Math.abs(v) < q.b + R * .8 + 4; });

// ───────── 一栋楼 ─────────
/** 落灰的墙：偏土、偏黑、偏绿 */
const GRIME: RGB[] = [mx(MC.concrete, MC.soil, .42, .8), mx(MC.concrete, MC.graphite, .4, .8), mx(MC.concrete, MC.olive, .3, .8)];
/** 屋面积了土、长了苔，没有一块还是新的 */
const MOSSY: RGB[] = [mx(MC.concrete, MC.soil, .6, .62), mx(MC.olive, MC.soil, .4, .7), mx(MC.asphalt, MC.concrete, .3, .9), mx(MC.concrete, MC.graphite, .55, .7)];
function put(c: Ctx, f: F, fl: number, m: M, sty: StyName, o: Partial<Bld> = {}): Bld | undefined {
  const { r, bl } = c; if (barred(f.x, f.z, Math.max(f.a, f.b))) return undefined; const q = STY[sty], h = Math.max(1, Math.round(fl)) * q.fh + (sty === 'shop' ? .6 : 0), R = c.ruin;
  let keep = 1, lean = 0; const t = r(), dir = r() * 6.283; if (t < R * .13) keep = .06 + r() * .18; else if (t < R * .3) keep = .32 + r() * .42; else if (t < R * .8) keep = .8 + r() * .18; if (r() < R * .05 && h > 14) lean = .012 + r() * .045;
  const g = clamp(.1 + R * .5 + (r() - .5) * .35), b: Bld = { ...f, h, m, sty, mat: 'concrete_worn', tint: jit(r, pick(r, PAL.old)), roof: 'concrete_worn', rtint: jit(r, pick(r, PAL.roof), .1), seed: Math.floor(r() * 65535), keep, lean, dir, wear: clamp(.56 + R * .4 + (r() - .5) * .34, .3, 1), green: clamp(bl.wild * .85 - .1 + (r() - .5) * .4, .03, .8), soot: r() < .05 ? .35 + r() * .6 : r() * .14, lit: 0, hive: 0, ...o };
  b.tint = mx(b.tint, GRIME[b.seed % 3], .12 + g * .6, .97 - g * .24); if (b.roof !== 'roof_tile') b.rtint = mx(b.rtint, MOSSY[(b.seed >> 3) % 4], .35 + g * .5, 1); const w = hit(f.x, f.z);
  if (w && r() < w.k) { c.out.push({ ...b, to: w.ch }); c.out.push({ ...b, from: w.ch, keep: Math.min(keep, r() < .4 ? .3 + r() * .35 : .72 + r() * .2), soot: clamp(b.soot + .25 + r() * .55), wear: Math.max(b.wear, .85) }); return b; }
  c.out.push(b); return b;
}
interface Look { s: StyName; m: Layer; p: RGB[]; w: number }
/** 各片常见的外墙。颜色由材质色混出来 */
const TILE: RGB[] = [mx(MC.ceramic, MC.canvas, .25), mx(MC.ceramic, MC.concrete, .4), mx(MC.ceramic, MC.rust, .16), mx(MC.ceramic, MC.vaultBlue, .1, .95)], WASH: RGB[] = [mx(MC.canvas, MC.ceramic, .45), mx(MC.sand, MC.ceramic, .5), mx(MC.rust, MC.ceramic, .62), mx(MC.olive, MC.ceramic, .68), mx(MC.concrete, MC.ceramic, .3)], RED: RGB[] = [mx(MC.rust, MC.concrete, .42), mx(MC.rust, MC.graphite, .24), mx(MC.rust, MC.canvas, .4), mx(MC.rust, MC.concrete, .6, .92)];
const LOOK: Record<string, Look[]> = {
  core: [{ s: 'office', m: 'concrete_worn', p: PAL.off, w: 2.2 }, { s: 'ribbon', m: 'concrete', p: TILE, w: 1.8 }, { s: 'grid', m: 'concrete', p: PAL.off, w: 1.2 }, { s: 'flat', m: 'plaster', p: WASH, w: 1.8 }, { s: 'shop', m: 'plaster', p: TILE, w: 1.6 }, { s: 'flatBay', m: 'plaster', p: PAL.res, w: 1 }, { s: 'curtain', m: 'concrete', p: PAL.glass, w: .35 }],
  east: [{ s: 'flatOld', m: 'brick', p: RED, w: 2.6 }, { s: 'flatOld', m: 'plaster', p: WASH, w: 2 }, { s: 'shop', m: 'brick', p: RED, w: 1.2 }, { s: 'flat', m: 'concrete_worn', p: PAL.old, w: 1.2 }],
  west: [{ s: 'flat', m: 'plaster', p: WASH, w: 2.4 }, { s: 'flatBay', m: 'plaster', p: TILE, w: 1.6 }, { s: 'balc', m: 'concrete_worn', p: PAL.res, w: 1.6 }, { s: 'flat', m: 'concrete_panel', p: PAL.res, w: 1.6 }],
  south: [{ s: 'flatOld', m: 'plaster', p: WASH, w: 2.2 }, { s: 'flatOld', m: 'concrete_worn', p: PAL.old, w: 2.4 }, { s: 'flat', m: 'plaster', p: PAL.old, w: 1.4 }, { s: 'shop', m: 'plaster', p: WASH, w: 1.2 }, { s: 'flatOld', m: 'brick', p: RED, w: .8 }],
  north: [{ s: 'flatOld', m: 'brick', p: RED, w: 1.6 }, { s: 'flatOld', m: 'concrete_worn', p: PAL.old, w: 2 }, { s: 'flatOld', m: 'plaster', p: PAL.old, w: 1.6 }],
};
const wall = (r: () => number, k: string): Look => { const a = LOOK[k]; let s = 0; for (const q of a) s += q.w; let t = r() * s; for (const q of a) if ((t -= q.w) <= 0) return q; return a[0]; };
const TROOF: RGB[] = [mx(MC.rust, MC.graphite, .55), mx(MC.rust, MC.graphite, .3), mx(MC.graphite, MC.concrete, .35), mx(MC.rust, MC.canvas, .35, .8), mx(MC.graphite, MC.olive, .25)];

// ───────── 各片 ─────────
/** 城中：沿街楼一栋挨一栋，五到十二层，街角偶有十几层的 */
function core(c: Ctx) {
  const { r, bl } = c, near = 1 - smooth(300, 1500, Math.hypot(bl.c[0] - 650, bl.c[1] + 650)), T0 = 1300 + r() * 1700; for (const q of lots(bl.lot, T0, 3 + r() * 5, r)) { const f = fit(q, 34, 17, .96); if (!f || f.b < 5) continue; if (r() < .07) continue; const k = wall(r, 'core'), t = r(); let fl = 3.6 + r() * 4.2 + near * r() * 5; if (t > .95 - near * .05 && f.b > 9) { put(c, { ...f, a: Math.min(f.a, 19), b: Math.min(f.b, 14) }, 13 + r() * 7, M.Tower, k.s === 'shop' ? 'flat' : k.s, { mat: k.m, tint: jit(r, pick(r, k.p)) }); continue; }
    if (f.b < 8 && t < .5) fl = Math.min(fl, 6); put(c, { ...f, b: k.s.startsWith('flat') ? Math.min(f.b, 8) : f.b }, fl, t > .8 && f.a > 14 ? M.Ell : M.Box, k.s, { mat: k.m, tint: jit(r, pick(r, k.p), .08) }); }
}
/** 东区：香菱街一带是早年的老街，地块窄，三到六层，底层是铺面；院子里夹着瓦顶平房 */
function east(c: Ctx, old: boolean) {
  const { r, bl } = c; if (old && r() < .42) return rows(c, 'east', 4 + Math.floor(r() * 3)); for (const q of lots(bl.lot, 420 + r() * 520, 1.2 + r() * 2, r)) { if (r() < .1) continue; const f = fit(q, 17, 8.5, .97); if (!f || f.b < 3) continue; const k = wall(r, 'east'), t = r(), low = t < (old ? .4 : .16), fl = low ? 1 + r() * 1.6 : 2.6 + r() * 3.4;
    put(c, f, fl, low && f.b < 7.5 ? M.House : t > .88 ? M.Ell : M.Box, !low && t < .62 ? 'shop' : k.s === 'shop' && low ? 'flatOld' : k.s, { mat: k.m, tint: jit(r, pick(r, k.p), .1), ...(low ? { roof: 'roof_tile' as Layer, rtint: jit(r, pick(r, TROOF), .12), lean: 0 } : {}) }); }
}
/** 条式楼成排：每个小区自己的朝向、间距和颜色，排里有断有错 */
function rows(c: Ctx, k: string, fl: number) {
  const { r, bl } = c, o = obb(bl.lot); let ux = o.ux, uz = o.uz; if (Math.abs(ux) < Math.abs(uz)) [ux, uz] = [-uz, ux]; if (ux < 0) { ux = -ux; uz = -uz; }
  const d = 5.2 + r() * 1.2, gap = 11 + fl * (1.5 + r() * .5), w = wall(r, k), len = 15 + r() * 16, tint = jit(r, pick(r, w.p), .08), alt = jit(r, pick(r, w.p), .08), R = o.a + o.b, slip = (r() - .5) * 18, n = STY[w.s].fh; void n;
  for (let v = -R + d + r() * 6, j = 0; v < R; v += d * 2 + gap * (.9 + r() * .2), j++) for (let u = -R + (j & 1 ? slip : 0) + r() * 5; u < R; u += len * 2 + 6 + r() * 9) { const x = o.cx + ux * u - uz * v, z = o.cz + uz * u + ux * v; if (!inside(bl.lot, x, z)) continue; let a = len; while (a > 8 && !rectIn(bl.lot, x, z, ux, uz, a, d)) a -= 2.5; if (a <= 8 || r() < .09) continue; put(c, { x, z, ux, uz, a, b: d }, fl - (r() < .24 ? 1 : 0), M.Slab, w.s, { mat: w.m, tint: jit(r, j % 3 === 2 ? alt : tint, .05) }); }
  if (r() < .6) for (let i = 0; i < bl.lot.length; i++) if (r() < .5) { const m = c.out.length; shopRow(c, bl.lot[i], bl.lot[(i + 1) % bl.lot.length], 4.6 + r(), 1 + Math.floor(r() * 2), .6); for (let q = c.out.length - 1; q >= m; q--) if (barred(c.out[q].x, c.out[q].z, c.out[q].a)) c.out.splice(q, 1); }
}
/** 西区：六七层的住宅小区，几片是十来层的 */
function west(c: Ctx) { const { r, bl } = c, hi = wn(bl.c[0], bl.c[1], 620, 51) > .32; if (hi && r() < .75) return towers(c); rows(c, 'west', 5 + Math.floor(r() * 3)); }
/** 点式高层：两三种朝向，围着空地 */
function towers(c: Ctx) { const { r, bl } = c, w = wall(r, 'west'), tint = jit(r, pick(r, w.p), .06), fl = 10 + r() * 6; for (const q of lots(bl.lot, 3000 + r() * 1800, 14, r)) { const f = fit(q, 13 + r() * 4, 10 + r() * 2, .8); if (!f || f.b < 7 || r() < .16) continue; put(c, f, fl + (r() - .5) * 4, r() < .3 ? M.Ell : M.Box, w.s, { mat: w.m, tint: jit(r, tint, .04) }); } for (let i = 0; i < bl.lot.length; i++) if (r() < .55) shopRow(c, bl.lot[i], bl.lot[(i + 1) % bl.lot.length], 5, 1 + Math.floor(r() * 2), .5); }
/** 南部城区：四到六层的居民楼贴着街边，围出小院，楼顶有水箱（399） */
function south(c: Ctx, z: 'dense' | 'rows') { const { r, bl } = c; if (z === 'rows' || r() < .3) return rows(c, 'south', 4 + Math.floor(r() * 3)); for (const q of lots(bl.lot, 700 + r() * 900, 2 + r() * 3, r)) { if (r() < .12) continue; const f = fit(q, 23, 7.6, .96); if (!f || f.b < 3.6) continue; const k = wall(r, 'south'), t = r(); put(c, f, t < .16 ? 1 + r() * 2 : 3.6 + r() * 2.8, t < .16 && f.b < 7 ? M.House : t > .82 && f.a > 12 ? M.Ell : M.Box, t > .16 && t < .5 ? 'shop' : k.s, { mat: k.m, tint: jit(r, pick(r, k.p), .09), ...(t < .16 ? { roof: 'roof_tile' as Layer, rtint: jit(r, pick(r, TROOF), .12), lean: 0 } : {}) }); } }
/** 北区：最老的一片，平房大院夹四五层的旧楼 */
function north(c: Ctx) { const { r, bl } = c; if (r() < .34) return rows(c, 'north', 3 + Math.floor(r() * 3)); for (const q of lots(bl.lot, 330 + r() * 420, 2.4 + r() * 2, r)) { if (r() < .17) continue; const f = fit(q, 12, 5.4, .92); if (!f || f.b < 2.8) continue; const k = wall(r, 'north'), low = r() < .72; put(c, f, low ? 1 + (r() < .3 ? 1 : 0) : 3 + r() * 2, low ? M.House : M.Box, k.s, { mat: k.m, tint: jit(r, pick(r, k.p), .1), ...(low ? { roof: 'roof_tile' as Layer, rtint: jit(r, pick(r, TROOF), .14), lean: 0 } : {}) }); } }
/** 厂房：锯齿顶、单跨大棚、料仓、办公楼、砖烟囱 */
function plant(c: Ctx, small: boolean) {
  const { r, bl } = c; for (const q of lots(bl.lot, (small ? 2600 : 4200) + r() * 5600, 9 + r() * 6, r)) { const f = fit(q, small ? 34 : 56, small ? 14 : 24, .9); if (!f || f.b < 5) continue; const t = r();
    if (t < .64) { const brick = r() < .3, b = put(c, f, 1, M.Shed, 'shed', { h: 6.5 + r() * 6, mat: brick ? 'brick' : 'corrugated', tint: jit(r, pick(r, brick ? RED : PAL.shed), .1), roof: 'corrugated', rtint: jit(r, pick(r, PAL.shed), .14), lean: 0 }); if (b && !small && r() < .22) c.out.push({ ...b, x: b.x + b.ux * (b.a + 5), z: b.z + b.uz * (b.a + 5), a: 1.8, b: 1.8, h: 28 + r() * 24, m: M.Chimney, sty: 'plain', mat: 'brick', tint: jit(r, RED[1]), keep: r() < .4 ? .55 + r() * .2 : 1, seed: b.seed + 1 }); }
    else if (t < .78) { const n = 2 + Math.floor(r() * 3), s = 3.6 + r() * 2; for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * s * 2.4; if (Math.abs(u) + s < f.a) put(c, { ...f, x: f.x + f.ux * u, z: f.z + f.uz * u, a: s, b: s }, 1, M.Tank, 'plain', { h: 7 + r() * 5, mat: r() < .5 ? 'rust' : 'concrete_worn', tint: jit(r, mx(MC.alloy, MC.concrete, .5), .12), lean: 0, keep: 1 }); } }
    else put(c, { ...f, a: Math.min(f.a, 26), b: Math.min(f.b, 8.5) }, 2 + Math.floor(r() * 3), M.Box, r() < .5 ? 'plant' : 'office', { mat: 'concrete_worn', tint: jit(r, pick(r, PAL.off)) }); }
}
/** 南郊的村子：独栋小楼，一半只剩墙基和土堆（373） */
function village(c: Ctx) { const { r, bl } = c; for (const q of lots(bl.lot, 760 + r() * 300, 5, r)) { if (r() > .5) continue; const f = fit(q, 5 + r() * 3, 3.8 + r() * 1.4, .72); if (!f || f.b < 2.8) continue; const a = (r() - .5) * .5, C = Math.cos(a), S = Math.sin(a); [f.ux, f.uz] = [f.ux * C - f.uz * S, f.uz * C + f.ux * S]; if (r() < .3) { put(c, f, 1, M.Rubble, 'plain', { h: 1.2 + r() * 1.6, mat: 'rubble', roof: 'rubble', tint: jit(r, mx(MC.concrete, MC.soil, .35, .85)), keep: 1, lean: 0, green: .6 }); continue; } put(c, f, 1 + Math.floor(r() * 2.3), M.House, 'flatOld', { mat: r() < .5 ? 'brick' : 'plaster', tint: jit(r, pick(r, r() < .5 ? RED : WASH), .1), roof: 'roof_tile', rtint: jit(r, pick(r, TROOF), .15), lean: 0 }); } }

/** 损毁程度：多数街区轻，河边低处、城缘和南郊重 */
export const ruinAt = (x: number, z: number, w: number) => clamp(.3 + w * .16 + noise2(x / 520, z / 520, 52) * .22 + .5 * smooth(.42, .62, noise2(x / 270, z / 270, 53)) + .22 * smooth(-500, 300, outAt(x, z)) + (riverD(x, z) < 160 ? .16 : 0), .1, 1);
/** 盖一个街坊。全部由这里负责，不用通用的楼 */
export function build(c: Ctx): boolean {
  const { bl } = c, [x, z] = bl.c; if (bl.use === Use.Rubble) c.ruin = Math.max(c.ruin, .95);
  switch (ward(x, z)) { case 'core': core(c); break; case 'east': east(c, Math.hypot(x - 3700, z + 100) > 900); break; case 'west': west(c); break; case 'south': south(c, wn(x, z, 800, 28) > .25 ? 'rows' : 'dense'); break; case 'north': north(c); break; case 'works': plant(c, false); break; case 'depot': plant(c, true); break; default: village(c); } return true;
}
