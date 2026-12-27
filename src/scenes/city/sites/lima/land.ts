// 烈马城的地面：河边是冲出来的平滩，往南是山坡，两条沟往山里去。城里的土踩得发黑，马市和赛马场是踏烂的沙土，山坡上是草和灌木。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { bank } from '../../course.ts';
import { clamp, lotNear, mix, outAt, plain, riverAt, slopeAt, slumAt, smooth, weightAt, wn } from './plan.ts';

export const weight = weightAt;
export function ground(x: number, z: number, g: Ground): void {
  g.h = plain(x, z); g.water = -Infinity; const o = Math.min(outAt(x, z), slumAt(x, z) + 20), n = wn(x, z, 190, 61), f = wn(x, z, 46, 62) + .5 * wn(x, z, 15, 63), town = smooth(110, -50, o), hill = smooth(.09, .24, slopeAt(x, z));
  g.veg = mix(clamp(.42 + .4 * n + .2 * f + .5 * hill), clamp(.3 + .26 * f + .2 * n + .2 * hill), town); g.surf = town > .25 ? f > .1 ? Surf.Mud : Surf.Dirt : Surf.Auto; g.surfW = clamp(town * 1.2) * clamp(.56 + .24 * f + .16 * n) * (1 - .3 * hill);
  const { id: q, e } = lotNear(x, z); if (e < 26) { /* 边上让草长进来，不要露出一条直线 */ const hard = q === 'gov' || q === 'depot' || q === 'inn' || q === 'wharf', k = hard ? smooth(9, 0, e) : smooth(8, -26, e + 13 * n + 9 * f), v = q[0] === 'v', green = q === 'race' || q === 'stud' || q === 'horse'; if (k > .02) { g.surf = green ? Surf.Grass : Surf.Dirt; g.surfW = mix(g.surfW, green ? .5 : v ? clamp(.36 + .3 * f) : clamp(.8 + .16 * f), k); g.veg *= mix(1, green ? .1 : v ? .6 : .08, k); } }
  const r = riverAt(x, z); if (r && r.d < 70) { const k = q === 'wharf' && e < 10 ? 1 : 0; g.h = bank(g.h, r, mix(40 + 14 * n, 5, k), g, 0); if (r.d > 0 && k && r.d < 30) { g.surf = Surf.Gravel; g.surfW = .9; g.veg = 0; } if (r.d > 0 && !k && r.d < 34) { g.surf = f > -.1 ? Surf.Sand : Surf.Mud; g.surfW = .82 * smooth(34, 12, r.d); g.veg *= smooth(4, 30, r.d); } }
}
