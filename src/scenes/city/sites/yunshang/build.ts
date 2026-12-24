// 云上市各片的楼。海边的金融城市：核心区的塔楼多是整面玻璃和浅色外壳，一个街坊两三座，中间留广场，不像清泉市那样挤成一片；
// 往外是一排排的里弄和小区。各片的样子是推测，层数范围见 docs/cloud/云上市-规划.md。
import { clamp } from '../../../../shared/noise.ts';
import { M, PAL, add, estateBlock, fit, industryBlock, jit, lots, pick, shopRow, unfinishedBlock, urbanBlock, type Bld, type Ctx, type RGB } from '../../city.ts';
import { areaOf, inset, inside, obb, rectIn } from '../../poly.ts';
import { C as MC, mx } from '../../pal.ts';
import { wn } from '../../site.ts';
import type { Layer, StyName } from '../../styles.ts';
import { wetTag } from '../../wet.ts';
import { FLOOD, burnAt, heightAt, hiveAt, sinkAt, ward } from './plan.ts';
import { plain } from './terrain.ts';

/** 损毁：两百年没人管，烧过的几片最重 */
export const ruinAt = (x: number, z: number, wild: number) => clamp(.26 + wild * .34 + .2 * wn(x, z, 700, 50) + .7 * burnAt(x, z), .12, 1.15);

interface Look { s: StyName; m: Layer; p: RGB[]; w: number }
const PALE: RGB[] = [mx(MC.ceramic, MC.alloy, .3, .96), mx(MC.ceramic, MC.concrete, .35, .95), mx(MC.ceramic, MC.vaultBlue, .08, .92), mx(MC.alloy, MC.ceramic, .5, .9)], SEA: RGB[] = [mx(MC.vaultBlue, MC.ceramic, .5, .8), mx(MC.vaultBlue, MC.alloy, .45, .85), mx(MC.olive, MC.alloy, .7, .85), ...PAL.glass];
const RED: RGB[] = [mx(MC.rust, MC.concrete, .42), mx(MC.rust, MC.graphite, .24), mx(MC.rust, MC.concrete, .6, .92), mx(MC.rust, MC.canvas, .4)], GREY: RGB[] = [mx(MC.graphite, MC.concrete, .35), mx(MC.graphite, MC.concrete, .55), mx(MC.graphite, MC.olive, .2)], WASH: RGB[] = [mx(MC.canvas, MC.ceramic, .45), mx(MC.sand, MC.ceramic, .5), mx(MC.olive, MC.ceramic, .68), mx(MC.concrete, MC.ceramic, .3), mx(MC.rust, MC.ceramic, .66)];
const TOP: Look[] = [{ s: 'curtain', m: 'concrete', p: SEA, w: 3 }, { s: 'curtainG', m: 'concrete', p: SEA, w: 2.4 }, { s: 'mega', m: 'concrete_panel', p: PALE, w: 2.2 }, { s: 'megaB', m: 'concrete', p: PALE, w: 1.6 }, { s: 'megaB', m: 'concrete_panel', p: PAL.dark, w: .6 }];
const MIDDLE: Look[] = [{ s: 'curtain', m: 'concrete', p: SEA, w: 1.4 }, { s: 'grid', m: 'concrete', p: PALE, w: 2 }, { s: 'office', m: 'concrete_worn', p: PAL.off, w: 1.8 }, { s: 'ribbon', m: 'concrete', p: PALE, w: 1.8 }, { s: 'flatBay', m: 'plaster', p: PAL.res, w: 1.4 }];
const look = (r: () => number, a: Look[]) => { let s = 0; for (const q of a) s += q.w; let t = r() * s, f = a[0]; for (const q of a) if ((t -= q.w) <= 0) { f = q; break; } return { sty: f.s, mat: f.m, tint: jit(r, pick(r, f.p)) }; };

/** 江边的高楼废了两百来年：六成断了顶，一成只剩骨架，墙上一片片熏黑和水渍，颜色发灰发褐 */
function decay(b: Bld, ruin: number, r: () => number) {
  const k = clamp(.34 + ruin * .55, .36, .92), t = r(), u = r(); b.wear = clamp(.82 + r() * .2); b.tint = mx(b.tint, u < .45 ? MC.soil : u < .8 ? MC.concrete : MC.graphite, .16 + r() * .26, .66 + r() * .2); b.soot = Math.max(b.soot, r() ** 1.6 * .8); if (b.h < 70) return;
  if (b.keep > .97) { if (t < k * .34) b.keep = .28 + r() * .34; else if (t < k * .78) b.keep = .58 + r() * .26; else if (t < k) b.keep = .85 + r() * .1; }
  if (r() < k * .2) { b.soot = .75 + r() * .25; b.keep = Math.min(b.keep, .66 + r() * .28); }
  if (r() < k * (b.m === M.Tower ? .2 : .13)) Object.assign(b, { m: M.Frame, sty: 'frame', h: Math.round(b.h * (b.m === M.Mega ? .82 : 1) / 3.2) * 3.2, mat: 'concrete_worn', tint: jit(r, mx(MC.concrete, MC.graphite, .35)) });
}
/** 核心区和副中心：临街一圈两到六层的裙房，上面立两三座塔。高楼收分，一座比一座靠江高 */
function towers(c: Ctx, hub: boolean) {
  const { r, bl } = c, at = c.out.length, A = areaOf(bl.lot), yard = inset({ p: bl.lot, e: bl.lot.map(() => 7) })?.p ?? bl.lot;
  for (const q of lots(bl.lot, 17000 + r() * 9000, 16, r)) { if (r() < .12) continue; const f = fit(q, 88, 62, .9); if (f && f.b > 13) add(c, f, 5.6 * (2 + Math.floor(r() * 4)), M.Podium, 'podium', { ...look(r, MIDDLE), sty: 'podium', keep: r() < c.ruin * .25 ? .5 : 1, lean: 0, fallen: false }); }
  for (const q of lots(yard, Math.min((hub ? 13000 : 17000) + r() * 6000, A * .7), 26 + r() * 14, r)) {
    const f = fit(q, hub ? 38 : 47, hub ? 30 : 38, .72); if (!f || f.b < 14) continue; if (f.a > f.b * 1.6) f.a = f.b * (1.1 + r() * .5); const h = heightAt(f.x, f.z, r), big = h > 235; if (r() < .1) continue;
    if (h < 70) { add(c, f, h, M.Box, look(r, MIDDLE).sty, look(r, MIDDLE)); continue; }
    const lk = look(r, big ? TOP : MIDDLE); add(c, f, h, big ? M.Mega : M.Tower, lk.sty, { ...lk, lit: 0, pre: true, fallen: false });
  }
  for (const b of c.out.slice(at)) decay(b, c.ruin, r);
}
/** 里弄：两三层的联排，一排挨一排，红砖或青砖，瓦顶；沿街是铺面 */
function lanes(c: Ctx, fl: number) {
  const { r, bl } = c, o = obb(bl.lot); let ux = o.ux, uz = o.uz; if (Math.abs(ux) < Math.abs(uz)) [ux, uz] = [-uz, ux]; if (ux < 0) { ux = -ux; uz = -uz; }
  const d = 5 + r() * 1.2, gap = 3.4 + r() * 2.4, col = pick(r, r() < .6 ? RED : r() < .6 ? GREY : WASH), roof = pick(r, [mx(MC.rust, MC.graphite, .5), mx(MC.graphite, MC.concrete, .25), mx(MC.rust, MC.graphite, .3)]), R = o.a + o.b, mat: Layer = r() < .75 ? 'brick' : 'plaster';
  for (let v = -R; v < R; v += d * 2 + gap) for (let u = -R + r() * 6; u < R;) { let a = 9 + r() * 15; const x = o.cx + ux * (u + a) - uz * v, z = o.cz + uz * (u + a) + ux * v; u += a * 2 + (r() < .3 ? 5 : 1.4); if (!inside(bl.lot, x, z)) continue; while (a > 5 && !rectIn(bl.lot, x, z, ux, uz, a, d)) a -= 2; if (a <= 5 || r() < .08 + c.ruin * .1) continue;
    add(c, { x, z, ux, uz, a, b: d }, 3 * (fl + (r() < .25 ? 1 : 0)), M.House, 'flatOld', { mat, tint: jit(r, col, .06), roof: 'roof_tile', rtint: jit(r, roof, .12), lean: 0, fallen: false }); }
}
/** 护城河里的老城：小进深的瓦顶院子，一两层，巷子弯弯曲曲 */
function old(c: Ctx) {
  const { r, bl } = c; for (const q of lots(bl.lot, 240 + r() * 260, 1.6, r)) { if (r() < .1) continue; const f = fit(q, 12, 6, .97); if (!f || f.b < 2.4) continue; const two = r() < .46; add(c, f, 3.1 * (two ? 2 : 1), M.House, r() < .3 ? 'shop' : 'flatOld', { mat: r() < .5 ? 'plaster' : 'brick', tint: jit(r, pick(r, r() < .55 ? WASH : GREY), .08), roof: 'roof_tile', rtint: jit(r, mx(MC.graphite, MC.concrete, .2 + r() * .25), .1), lean: 0, fallen: false }); }
}
/** 小区：一半是成排的板楼，一半是散开的点式高楼 */
function homes(c: Ctx) {
  const { r, bl } = c; if (r() < .5) return estateBlock(c, r() < .72); const lk = look(r, [{ s: 'flat', m: 'plaster', p: WASH, w: 2 }, { s: 'flatBay', m: 'plaster', p: PAL.res, w: 2 }, { s: 'balc', m: 'concrete_worn', p: PAL.res, w: 1.4 }]), fl = 16 + Math.floor(r() * 18);
  for (const q of lots(inset({ p: bl.lot, e: bl.lot.map(() => 9) })?.p ?? bl.lot, 3300 + r() * 1700, 20, r)) { const f = fit(q, 15, 12, .6); if (!f || f.b < 7 || r() < .1) continue; f.a = Math.min(f.a, f.b * 1.35); add(c, f, (fl + Math.floor((r() - .5) * 8)) * 3, M.Tower, lk.sty, { ...lk, tint: jit(r, lk.tint, .03) }); }
  for (let i = 0; i < bl.lot.length; i++) shopRow(c, bl.lot[i], bl.lot[(i + 1) % bl.lot.length], 5.5, 1 + Math.floor(r() * 2), .4);
}
/** 烧过的街区：先炸再烧，多半只剩熏黑的框架和半截楼 */
function burnt(c: Ctx) {
  const at = c.out.length, { r } = c; urbanBlock({ ...c, ruin: 1 }); for (const b of c.out.slice(at)) { const k = burnAt(b.x, b.z); b.soot = clamp(.45 + .6 * k * (.6 + .4 * r())); b.wear = 1; b.green *= .4; b.keep = Math.min(b.keep, 1 - k * (.15 + .75 * r())); if (r() < .38 * k && b.m !== M.Podium) Object.assign(b, { m: M.Frame, sty: 'frame', h: Math.max(6.4, Math.round(b.h / 3.2) * 3.2), mat: 'concrete_worn', tint: jit(r, mx(MC.concrete, MC.graphite, .55)), fallen: false }); }
}
export function build(c: Ctx): boolean {
  const { bl, r } = c, [x, z] = bl.c, w = ward(x, z);
  switch (w) {
    case 'core': towers(c, false); break; case 'hub': towers(c, true); break; case 'old': old(c); break; case 'lane': if (r() < .7) lanes(c, 2 + Math.floor(r() * 1.7)); else estateBlock(c, false); break;
    case 'burn': burnt(c); break; case 'estate': homes(c); break; case 'port': case 'works': industryBlock(c); break; case 'shell': unfinishedBlock(c); break; default: urbanBlock(c);
  }
  for (const b of c.out) finish(b); return true;
}
/** 泡在积水里的楼留下水线和墙脚的泥；菌毯只爬上紧挨着的几栋 */
function finish(b: Bld) {
  b.lit = 0; /* 城里早就没有供电，外墙的光带也灭了 */
  const s = sinkAt(b.x, b.z); if (s > .6) { const d = FLOOD - (plain(b.x, b.z) - s); if (d > .3 && !b.tag) { b.tag = wetTag(d + .35); b.green = clamp(b.green + .12, 0, .75); } }
  const h = hiveAt(b.x, b.z); b.hive = h > .25 ? h * .9 : 0;
}
