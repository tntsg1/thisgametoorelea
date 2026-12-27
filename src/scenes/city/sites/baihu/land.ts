// 白虎城的地面：河谷里的缓坡，城里是踩实的红黄土，厂区和司令部填平过；河两边是土岸，染坊和码头那两段砌了石头。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { bank } from '../../course.ts';
import { clamp, dem, lotAt, mix, millAt, outAt, plain, riverAt, rowAt, slopeAt, slumAt, smooth, weightAt, wn } from './plan.ts';

export const weight = weightAt;
export function ground(x: number, z: number, g: Ground): void {
  g.h = plain(x, z); g.water = -Infinity; const o = Math.min(outAt(x, z), millAt(x, z), rowAt(x, z), slumAt(x, z) + 30), n = wn(x, z, 190, 61), f = wn(x, z, 46, 62) + .5 * wn(x, z, 15, 63), town = smooth(130, -60, o), hill = smooth(.09, .2, slopeAt(x, z));
  g.veg = mix(clamp(.5 + .4 * n + .2 * f + .3 * hill), .03, town); g.surf = town > .25 ? f > .8 ? Surf.Gravel : Surf.Dirt : Surf.Auto; g.surfW = clamp(town * 1.25) * clamp(.86 + .1 * f);
  const q = lotAt(x, z, 8); if (q === 'clay') { g.surf = Surf.Dirt; g.surfW = clamp(.75 + .3 * f); g.veg *= .25; } else if (q === 'hq' || q === 'tanks') { g.surf = Surf.Dirt; g.surfW = .85; g.veg *= .15; } else if (q === 'v1' || q === 'v2' || q === 'v3') { g.surf = Surf.Dirt; g.surfW = clamp(.42 + .35 * f); g.veg *= .7; }
  const r = riverAt(x, z); if (r && r.d < 60) { const k = q === 'dye' || q === 'dock' ? 1 : 0; g.h = bank(g.h, r, mix(26 + 10 * n, 8, k), g, k); if (r.d > 0 && k && r.d < 16) { g.surf = f > .1 ? Surf.Gravel : Surf.Mud; g.surfW = .85 * smooth(16, 9, r.d); g.veg *= .1; } if (r.d > 0 && !k && r.d < 24) { g.surf = Surf.Mud; g.surfW = .8 * smooth(24, 8, r.d); g.veg *= smooth(2, 20, r.d); } }
  void dem;
}
