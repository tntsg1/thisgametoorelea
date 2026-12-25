// 奇点城一带的地面：锦川盆地的平原，海拔四百六十来米，往南每公里低一米半。
// 农庄时候墙外是踩实的土、菜地、果园和卡姆树林；614 铲掉树林、烧地，留下大片灰黑的灰；以后是田和城。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { BOX, PLANTS, SITE, STATION, T, WALL, boxD, cityD, dustD, grown, hwyD, plain, railD, sdPoly, un } from './plan.ts';

/** 墙外的卡姆树林：西、北、东三片，中间留着路（558–613）。0–1 */
export const grove = (s: number, t: number): number => { const d = sdPoly(WALL, s, t) + 70 * wn(s, t, 260, 41); if (d < 120) return 0; const n = 200 * wn(s, t, 620, 42), a = Math.max(-Math.hypot((s + 1330) / 1.15, (t + 260) / 1.5) + 560 + n, -Math.hypot((s + 200) / 1.7, t + 1180) + 480 + n, -Math.hypot((s - 1360) / .9, (t - 500) / 1.5) + 430 + n); return smooth(0, 60, a) * smooth(110, 170, d); };
export const ground = (x: number, z: number, g: Ground): void => {
  /* 潮湿的平原：草密，裸土只在成片的淡斑里露出来，深浅连着变，不出硬边 */ g.water = -Infinity; g.h = plain(x, z); const n = wn(x, z, 150, 25) + .4 * wn(x, z, 48, 27), bare = clamp(.4 + .34 * wn(x, z, 760, 26) + .14 * n, .1, .8); g.veg = clamp(.62 - .5 * bare, .05, .7) * smooth(5, 16, hwyD(x, z)); g.surf = Surf.Dirt; g.surfW = clamp(.18 + bare * .7, .15, .8);
  /* 离城远的地方是荒草地，和四周的平原连成一片 */ { const k = smooth(420, 1050, sdPoly(WALL, ...un(x, z)) + 160 * n) * smooth(5, 20, hwyD(x, z)); g.veg = mix(g.veg, .66 + .16 * n, k); g.surfW *= 1 - .8 * k; }
};
/** 墙外的窝棚区踩出来的地，见 slum.ts */
export const slumD = (s: number, t: number): number => { const d = sdPoly(WALL, s, t); return Math.max(-d + 6, Math.min(d - 210 - 90 * wn(s, t, 240, 43), Math.max(d - 460, dustD(...toW(s, t)) - 80 - 34 * wn(s, t, 130, 44)))); };
const cs = Math.cos(.14), sn = Math.sin(.14), toW = (s: number, t: number): [number, number] => [cs * s - sn * t, sn * s + cs * t];
const cover = (g: Ground, k: number, w: number): void => { if (k <= 0) return; g.veg *= 1 - k; g.surf = Surf.Dirt; g.surfW = mix(g.surfW, w, k); };
const tread: TerrainPatch = { id: 'scenes:qidian-tread', siteKey: SITE, bounds: [...BOX], order: 1, changesAt: [T.farm, T.name, T.build, T.rail, T.square, T.second, T.line, T.big, T.city], apply(x, z, ch, g) {
  if (ch < T.farm) return; const [s, t] = un(x, z), n = 26 * wn(x, z, 90, 45), wall = sdPoly(WALL, s, t);
  cover(g, 1 - smooth(-10, 46, wall + n), .78); /* 墙里 */ cover(g, .9 * (1 - smooth(0, 30, dustD(x, z) - 3 + n * .3)) * (ch < T.square ? 1 : .2), .82);
  if (ch < T.name) { cover(g, .92 * (1 - smooth(-10, 50, slumD(s, t))), .8); const k = grove(s, t); if (k > 0) { /* 树是场地自己一棵棵种的（slum.ts 的 kams），这里只管林子底下的草 */ g.veg = mix(g.veg, .8, k); g.surfW *= 1 - .8 * k; } }
  else {
    /* 铲掉树林、烧过的地：草全没了，土是翻过的（614–617） */ if (ch < T.second) cover(g, .95 * smooth(.05, .5, grove(s, t)), .7); if (ch < T.square) cover(g, .8 * (1 - smooth(0, 60, slumD(s, t))), .8);
    const R = grown(ch < T.square ? T.square : ch); cover(g, ch < T.square && ch < T.build ? 0 : 1 - smooth(0, 60, cityD(s, t, R) + Math.abs(n) * .5), .74); if (ch >= T.rail) cover(g, 1 - smooth(-10, 50, boxD(STATION, s, t) + n * .5), .74); if (ch >= T.square) cover(g, 1 - smooth(-20, 50, Math.max(boxD(PLANTS, s, t), ch < T.big ? Math.abs(t + 100) - 420 : -1e3) + n * .4), .74);
  }
  if (ch >= T.rail) cover(g, 1 - smooth(6, 26, railD(x, z)), .7);
} };
export const patches: TerrainPatch[] = [tread];
