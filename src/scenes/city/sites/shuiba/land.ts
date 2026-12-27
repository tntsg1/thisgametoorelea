// 水坝城的地面：水库和库岸、坝下的水潭、峡谷两边的陡坡、谷口外的平原。城里是踩实的黄土和碎石，城外是田，山上是林子。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { bank } from '../../course.ts';
import { LAKE, clamp, damST, lakeSide, lotAt, lotOf, mix, outAt, plain, riverAt, slopeAt, smooth, wallAt, ward, weightAt, wn } from './plan.ts';

export const weight = weightAt;
export function ground(x: number, z: number, g: Ground): void {
  g.h = plain(x, z); g.water = -Infinity; const n = wn(x, z, 190, 61), f = wn(x, z, 46, 62) + .5 * wn(x, z, 15, 63);
  if (lakeSide(x, z) > .5) { // 水库：水退下去的一圈是光的，露着砂石
    const d = g.h - LAKE; g.veg = clamp(.6 + .3 * n) * smooth(3, 9, d + 2 * f); g.surf = d < 5 + 2 * f ? Surf.Gravel : Surf.Auto; g.surfW = d < 5 + 2 * f ? .85 : 0; if (d < 0) { g.water = LAKE; g.veg = 0; g.surf = Surf.Gravel; g.surfW = .9; if (d > -.7) g.h = LAKE - .7; } else if (d < .5) g.h = LAKE + .5; return;
  }
  const tone = wn(x, z, 82, 64) + .55 * f, o = outAt(x, z), sl = slopeAt(x, z), hill = smooth(.16, .36, sl), town = smooth(110, -60, o) * (1 - hill * .75), w = wallAt(x, z), foot = z < -480 && x < 500 && x > -1380 ? smooth(24, 8, Math.abs(w)) : 0;
  g.veg = mix(clamp(.5 + .4 * n + .2 * f + .3 * hill), .03, Math.max(town, foot * .7)); g.surf = town > .25 ? f > .7 ? Surf.Gravel : tone > .5 ? Surf.Mud : tone < -.62 ? Surf.Grass : Surf.Dirt : hill > .8 && f > .75 ? Surf.Rock : Surf.Auto; g.surfW = town > .25 ? Math.max(clamp(town * 1.2) * clamp(.84 + .1 * f), foot * .8) : hill > .8 && f > .75 ? .5 : 0;
  const q = lotAt(x, z, 8); if (q === 'scav') { g.surf = f > .1 ? Surf.Rubble : Surf.Dirt; g.surfW = .85; g.veg *= .3; } else if (q === 'camp') { const c = lotOf('camp'), k = smooth(1.08, .84, Math.hypot(((x - c.x) * Math.cos(c.r) + (z - c.z) * Math.sin(c.r)) / c.a, ((z - c.z) * Math.cos(c.r) - (x - c.x) * Math.sin(c.r)) / c.b) + .1 * f) /* 踩光的地方跟着围栏走，是一圈不齐的边 */; g.surf = Surf.Dirt; g.surfW = clamp(.6 + .3 * f) * k; g.veg = mix(g.veg, .1, k); } else if (q === 'farm1' || q === 'farm2') { g.surf = Surf.Dirt; g.surfW = clamp(.5 + .3 * f); g.veg *= .5; } else if (q === 'dam') { const lo = smooth(.34, .16, sl); g.surf = Surf.Gravel; g.surfW = clamp(.5 + .3 * f) * lo; g.veg = mix(g.veg, .35 + .3 * n, lo); }
  const r = riverAt(x, z); if (r && r.d < 70) { const [s, t] = damST(x, z), k = Math.max(q === 'quay' ? 1 : 0, Math.abs(s) < 66 && t < 96 && t > 0 || s > 60 && s < 236 && t > 0 && t < 72 ? .8 : 0); g.h = bank(g.h, r, mix(24 + 10 * n, 9, k), g, k); if (r.d > 0 && k < .5 && r.d < 26) { g.surf = Surf.Mud; g.surfW = .8 * smooth(26, 9, r.d); g.veg *= smooth(2, 22, r.d); } }
  void ward;
}
