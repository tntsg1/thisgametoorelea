// 莱山市的地面：真实山脚，城区略微抹平。表土在菌毯底下是黑的，菌毯死后剩一层干皮。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { bank } from '../../course.ts';
import { LOTS, outAt, plain, riverAt, wildAt } from './plan.ts';
export { plain };
export function ground(x: number, z: number, g: Ground): void {
  const o = outAt(x, z), n = wn(x, z, 210, 44), city = 1 - smooth(-420, 60, o + 240 * n + 90 * wn(x, z, 70, 49)); g.h = plain(x, z); g.water = -Infinity; g.surf = Surf.Auto; g.surfW = 0; g.veg = mix(clamp(.62 + .4 * wn(x, z, 560, 45)), clamp(.12 + .4 * wildAt(x, z) + .2 * n), city);
  if (city > .02) { g.surf = wn(x, z, 90, 46) > .12 ? Surf.Gravel : Surf.Dirt; g.surfW = city * clamp(.4 + .3 * n + .25 * wn(x, z, 60, 47)); }
  const r = riverAt(x, z); if (r) g.h = bank(g.h, r, 14 + 18 * smooth(-200, 260, o), g, 0);
  for (const q of LOTS) { const d = Math.hypot(x - q.x, z - q.z) - q.a; if (d < 30) g.veg = mix(.08, g.veg, smooth(-10, 30, d)); }
}
