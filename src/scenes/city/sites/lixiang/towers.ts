// 理想城的大楼：像一根根密排的方尖碑，从外圈到中央越来越高（420）；居民的衣着和楼都是银、白、灰、黑（420）。具体颜色、比例是推测
import { clamp } from '../../../../shared/noise.ts';
import { M, add, fit, jit, lots, pick, type Bld, type Ctx, type RGB, type Street } from '../../city.ts';
import { street } from '../../kit.ts';
import { C as MC, mx } from '../../pal.ts';
import { areaOf, inset, type P } from '../../poly.ts';
import { RoadCls, Z, wn } from '../../site.ts';
import type { Layer, StyName } from '../../styles.ts';
import { CHANGGE, DUANDIAN, KANGMAO, LIXIANG, YINYI, edge, cap, sight } from './plan.ts';

/** 银、白、灰、黑 */
export const WHITE: RGB[] = [mx(MC.ceramic, MC.alloy, .08, 1.08), mx(MC.ceramic, MC.alloy, .3), mx(MC.ceramic, MC.concrete, .12, 1.04)], SILVER: RGB[] = [mx(MC.alloy, MC.ceramic, .35), mx(MC.alloy, MC.ceramic, .12), mx(MC.alloy, MC.vaultBlue, .08)], GREY: RGB[] = [mx(MC.alloy, MC.graphite, .3), mx(MC.alloy, MC.graphite, .48)], BLACK: RGB[] = [mx(MC.graphite, MC.alloy, .1), mx(MC.graphite, MC.alloy, .24)];
type Skin = { sty: StyName; mat: Layer; tint: RGB };
export function skin(r: () => number): Skin { const t = r(), dark = r() < .13; return t < .3 ? { sty: 'veil', mat: 'concrete', tint: jit(r, pick(r, dark ? BLACK : r() < .72 ? WHITE : SILVER), .03) } : t < .5 ? { sty: 'brace', mat: 'concrete', tint: jit(r, pick(r, dark ? BLACK : r() < .5 ? WHITE : SILVER), .03) } : t < .7 ? { sty: 'clear', mat: 'concrete', tint: jit(r, pick(r, dark ? BLACK : SILVER), .03) } : { sty: 'wave', mat: 'concrete', tint: jit(r, pick(r, dark ? GREY : WHITE), .03) }; }
/** 有人维护的楼共有的几项 */
export const CLEAN = { wear: .05, green: 0, soot: 0, keep: 1, lean: 0, fallen: false, roof: 'concrete' as Layer, rtint: WHITE[1] } satisfies Partial<Bld>;
/** 街上全息牌的光色：冷白、青、天蓝、蓝紫、品红、琥珀。不用共用表里的正绿和橙红，那两种照到浅色路面上会把整条街染绿、染锈 */
export const HOLO: RGB[] = [[.3, .82, 1], [1, .34, .72], [1, .7, .3], [.86, .94, 1], [.62, .46, 1], [.36, .58, 1], [.86, .94, 1]];
/** 场地里的路：和城里一样是无缝的浅色路面，嵌光带；不带老式电线杆 */
export const way = (p: P[], hw: number, o: Partial<Street> = {}): Street => street(p, hw, RoadCls.New, { lume: true, ...o });
const HQ = [KANGMAO, LIXIANG, YINYI, DUANDIAN, CHANGGE];
/** 从外圈 0 到中央 1 */
export const rise = (x: number, z: number) => { const e = Math.max(0, -edge(x, z)), d = Math.max(0, Math.hypot(x, z) - 1060); return e / (e + d + 1); };
/** 楼高（米）。五百米以上的楼比现实里全世界的还多几倍（420）；中央的楼顶进到云里 */
export function heightAt(x: number, z: number, r: () => number): number {
  const u = rise(x, z); let h = 175 + 830 * u ** 1.25; h *= 1 + .34 * wn(x, z, 2100, 5) + .16 * wn(x, z, 640, 6); for (const q of HQ) h += 190 * Math.exp(-((x - q[0]) ** 2 + (z - q[1]) ** 2) / 5e5);
  const t = r(); return clamp(h * (t < .16 ? .5 + r() * .2 : .74 + r() * .5), 120, 1330);
}

/** 一个街坊：裙房铺底，塔楼密排在上面，楼和楼之间只剩窄缝 */
export function block(c: Ctx): void {
  const { r, bl } = c, u = rise(bl.c[0], bl.c[1]), lit = .62 + r() * .3, ph = 5.6 * (3 + Math.floor(r() * 4 + u * 4)), wall = pick(r, r() < .7 ? WHITE : GREY);
  for (const q of lots(bl.lot, 15000, 7, r)) { const f = fit(q, 92, 74, .97); if (f && f.b > 11) add(c, f, ph * (.7 + r() * .5), M.Podium, 'shellH', { ...CLEAN, tag: 'neat', mat: 'concrete', tint: jit(r, wall, .05), lit, seed: Math.floor(r() * 65535) }); }
  const A = areaOf(bl.lot), big = r() < .17, T = (7600 + 5200 * u + r() * 2600) * (big ? 2.7 : 1); for (const q of lots(inset({ p: bl.lot, e: bl.lot.map(() => 7) })?.p ?? bl.lot, Math.min(T, A * .85), 13 + r() * 8, r)) {
    const f = fit(q, big ? 78 : 46, big ? 66 : 38, .84); if (!f || f.b < 13) continue; if (f.a > f.b * 1.6) f.a = f.b * (1.05 + r() * .5); let h = heightAt(f.x, f.z, r) * (big ? 1.22 : .94); h = Math.min(h, f.b * 34); if (sight(f.x, f.z)) h = Math.min(h, 300 + r() * 160); h = Math.min(h, cap(f.x, f.z) * (.85 + r() * .15));
    add(c, f, h, M.Mega, 'pane', { ...CLEAN, ...skin(r), tag: 'spire', pre: false, lit: r() < .06 ? .25 : lit * (.8 + r() * .3) });
  }
  // 三角形、细长的边角地放不下大楼：切成小块，盖矮一些的楼，不留空地
  if (!c.out.length && A > 900) for (const T of [A / 3, A / 7, A / 14]) { for (const q of lots(bl.lot, Math.max(500, T), 6, r)) { const f = fit(q, 46, 34, .95); if (!f || f.b < 7) continue; if (f.a > f.b * 3) f.a = f.b * 3; const t = r(); add(c, f, ph * (.6 + t * .6), M.Podium, 'shellH', { ...CLEAN, tag: 'neat', mat: 'concrete', tint: jit(r, wall, .05), lit, seed: Math.floor(r() * 65535) }); if (f.b > 13 && t < .6) add(c, { ...f, a: Math.min(f.a, f.b * 1.3) * .8, b: f.b * .8 }, Math.min(f.b * 16, heightAt(f.x, f.z, r) * .6, cap(f.x, f.z)), M.Mega, 'pane', { ...CLEAN, ...skin(r), tag: 'spire', pre: false, lit }); } if (c.out.length) break; }
}
/** 工业区（1061）：和城市连成一片，没有分界；厂房也是新的。一半街坊是大厂房，一半是研发楼、仓储楼一类矮一些的整齐楼房 */
export function works(c: Ctx): boolean { const { r, bl } = c, lab = r() < .5; if (lab) { const wall = pick(r, r() < .7 ? WHITE : SILVER), h0 = 14 + r() * 16; for (const q of lots(bl.lot, 7000 + r() * 6000, 12, r)) { const f = fit(q, 62, 30, .9); if (!f || f.b < 8) continue; if (f.a > f.b * 3.2) f.a = f.b * 3.2; add(c, f, h0 * (.7 + r() * .7), M.Podium, 'shellH', { ...CLEAN, tag: 'neat', mat: 'concrete', tint: jit(r, wall, .05), lit: .6 + r() * .3, seed: Math.floor(r() * 65535) }); } if (c.out.length) return true; } for (const q of lots(bl.lot, 21000, 14, r)) { const f = fit(q, 98, 52, .93); if (!f || f.b < 12) continue; const t = r(); add(c, f, t < .55 ? 24 + r() * 20 : 46 + r() * 50, t < .55 ? M.Shed : M.Box, t < .55 ? 'shed' : 'plant', { ...CLEAN, tag: 'crest', mat: 'concrete_panel', tint: jit(r, pick(r, r() < .6 ? WHITE : SILVER), .05), rtint: pick(r, SILVER), lit: .7 }); if (r() < .3) add(c, { ...f, a: 9, b: 9 }, 90 + r() * 90, M.Tower, 'shellV', { ...CLEAN, tint: pick(r, WHITE), mat: 'concrete', tag: 'spire', lit: .6 }); } return true; }
export const builds = (z: Z) => z === Z.Core || z === Z.Mega || z === Z.Mega4;
