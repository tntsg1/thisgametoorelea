// 石头村的地面：缺水的高地，草稀，石头多；村里踩秃了；打仗的那一片在 847 以后被翻成泥。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { clamp, lotOf, mix, plain, slopeAt, smooth, stony, weightAt, wn } from './plan.ts';
import { sdPoly } from '../../poly.ts';

export const weight = weightAt; const V = lotOf('village').p, O = lotOf('old').p, C = lotOf('clay').p;
export function ground(x: number, z: number, g: Ground): void {
  g.h = plain(x, z); g.water = -Infinity; const n = wn(x, z, 190, 61), f = wn(x, z, 46, 62) + .5 * wn(x, z, 15, 63), k = stony(x, z), hill = smooth(.06, .16, slopeAt(x, z)); g.veg = clamp(.34 + .36 * n + .2 * f + .3 * hill - .25 * k); g.surf = k > .55 && f > .1 ? Surf.Gravel : Surf.Auto; g.surfW = k > .55 ? .5 : 0;
  const e = Math.min(sdPoly(V, x, z), sdPoly(O, x, z) + 10); if (e < 20) { const q = smooth(10, -60, e + 26 * n + 14 * f); g.surf = Surf.Dirt; g.surfW = q * clamp(.62 + .26 * f); g.veg *= 1 - .7 * q; } const c = sdPoly(C, x, z); if (c < 0) { const q = smooth(0, -70, c + 20 * f); g.h -= 2.4 * q * clamp(.6 + f); g.surf = Surf.Dirt; g.surfW = mix(g.surfW, .9, q); g.veg *= 1 - .9 * q; }
}
