// 卫府荒原的地面：河北岸的平地，干草和裸土；踩实的营地和街坊；开出来的田；那一炮在河中间留下的坑（729）；旧城废墟里的挖掘场（910）。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { BASE, BOX, CITY, KUN, PIT, SITE, T, boxD, farmD, grown, hwyD, level, mainD, ordAt, plain, railD, riverD, sdPoly, tilled } from './plan.ts';

/** 埋在土里的旧城：西边一片高低不平的土丘，是塌下来的楼 */
export const buried = (x: number, z: number): number => smooth(-1500, -2150, x + 260 * wn(x, z, 700, 81)) * smooth(1500, 700, z + 260 * wn(x, z, 640, 82));
/** 挖掘场挖到多深：一圈圈往下的台阶，每级七米 */
export const dug = (x: number, z: number, k: number): number => { const d = -(sdPoly(PIT, x, z) + 46 * wn(x, z, 300, 83)); return d < 0 ? 0 : k * 7 * Math.min(4, Math.floor(d / 46) + smooth(0, .16, d / 46 % 1)); };
/** 挖掘场里的地面：楼和机器都立在坑底，不按没挖以前的平地算 */
export const pitAt = (k: number) => (x: number, z: number): number => { const h = dug(x, z, k); return h > 0 ? plain(x, z) - h : plain(x, z); };
export const ground = (x: number, z: number, g: Ground): void => {
  const b = buried(x, z); g.water = -Infinity; g.h = plain(x, z) + b * Math.max(0, 5 * wn(x, z, 120, 84) + 3.4 * wn(x, z, 46, 85) + 1); const n = wn(x, z, 150, 25) + .4 * wn(x, z, 48, 27), wet = 1 - smooth(60, 420, riverD(x, z)), bare = clamp(.64 + .42 * wn(x, z, 620, 26) + .16 * n + .3 * b - .2 * wet, .34, 1);
  /* 荒原是裸土，草稀稀拉拉：裸土压过自然地表的程度连着变，不出硬边。河边才有成片的草 */ g.veg = clamp(.5 - .5 * bare + .3 * wet, .03, .6) * smooth(8, 36, railD(x, z)) * smooth(4, 16, hwyD(x, z)); if (wet > .62 + .3 * n) { g.surf = Surf.Grass; g.surfW = .75; } else { g.surf = Surf.Dirt; g.surfW = bare; }
};
const crater = (x: number, z: number, g: Ground): void => {
  /* 弹坑在河中间：坑底很深，翻出来的泥把两岸往里推，河道收窄到一半（729） */ const X = 700, Z = 4438, r = Math.hypot(x - X, z - Z) * (1 + .16 * wn(x, z, 60, 86)), lv = level(x); if (r > 170) return; const d = riverD(x, z) + 5 * wn(x, z, 34, 87), k = 1 - smooth(95, 165, r);
  if (d < 8) { const lip = lv + .4 + 3.4 * Math.exp(-(((r - 62) / 34) ** 2)) + .7 * wn(x, z, 24, 88), side = smooth(-25, -13, d) * k * smooth(20, 40, r); g.h = mix(g.h - 7 * (1 - smooth(10, 42, r)), Math.max(g.h, lip), side); } else g.h += 2.8 * Math.exp(-(((r - 66) / 34) ** 2)); g.veg *= smooth(70, 165, r); if (r < 130 && g.h > lv - .2) { g.surf = Surf.Mud; g.surfW = .9 * (1 - smooth(90, 130, r)); }
};
export const patches: TerrainPatch[] = [
  { id: 'scenes:weifu-shell', siteKey: SITE, bounds: [500, 4240, 900, 4640], order: 1, changesAt: [T.shell], apply(x, z, ch, g) { if (ch >= T.shell) crater(x, z, g); } },
  /* 人踩过、车轧过、开过荒的地方不长草；挖掘场往下挖 */
  { id: 'scenes:weifu-tread', siteKey: SITE, bounds: [...BOX], order: 1, changesAt: [T.gone, T.start, T.base, T.kun, T.plow, T.fog, T.found, T.grow, T.late, T.big, T.city], apply(x, z, ch, g) {
    let k = 0; if (ch >= T.start) k = Math.max(k, 1 - smooth(-20, 90, boxD(BASE, x, z) + 30 * wn(x, z, 90, 89))); if (ch < T.gone || ch >= T.kun) k = Math.max(k, .9 * (1 - smooth(-10, 70, boxD(KUN, x, z) + 24 * wn(x, z, 80, 90)))); const R = grown(ch); if (R && sdPoly(CITY, x, z) < 30) k = Math.max(k, 1 - smooth(R - 20, R + 90, ordAt(x, z))); if (ch >= T.join && ch < T.late) k = Math.max(k, 1 - smooth(-40, 60, boxD([[-700, 3240], [-250, 3240], [-250, 3580], [-700, 3580]], x, z))); if (ch >= T.found && mainD(x, z) < 26 && x > 300) k = 1;
    const t = tilled(x, z, ch); if (t || ch >= T.plow && farmD(x, z) < 9) k = 1; if (k > 0) { g.veg *= 1 - k; if (k > .35) { g.surf = Surf.Dirt; g.surfW = mix(g.surfW, t ? .9 : .78, k); } } if (ch >= T.big) { const h = dug(x, z, ch >= T.city ? 1 : .5); if (h > 0) { g.h = Math.min(g.h, plain(x, z)) - h; g.veg = 0; g.surf = Surf.Dirt; g.surfW = clamp(.8 + .3 * wn(x, z, 70, 91), .5, 1); } }
  } },
];
