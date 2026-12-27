// 山村的地面：红黄土的缓坡，村里踩秃，北边连着密林。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { VILLAGE, YARD, clamp, fieldAt, homeD, plain, roadD, sdPoly, smooth, weightAt, wn, woods } from './plan.ts';
export const weight = weightAt;
export function ground(x: number, z: number, g: Ground): void {
  g.h = plain(x, z); g.water = -Infinity; const n = wn(x, z, 170, 61), f = wn(x, z, 40, 62) + .5 * wn(x, z, 13, 63), w = woods(x, z); g.surf = w > .5 ? Surf.Forest : Surf.Auto; g.surfW = w > .5 ? .6 : 0; g.veg = clamp(.5 + .3 * n + .2 * f + .5 * w); if (fieldAt(x, z)) g.veg *= .5;
  const d = sdPoly(VILLAGE, x, z); if (d < 40) { const y = Math.hypot(x - YARD[0], z - YARD[1]) - 20, q = Math.max(smooth(15, 4, homeD(x, z) + 7 * f), smooth(6, 2, roadD(x, z) + 3 * f), smooth(8, -4, y + 6 * f)); if (q > .05) { g.surf = Surf.Dirt; g.surfW = q * .85; } g.veg *= 1 - .8 * q; }
}
