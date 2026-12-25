// 广田市的地面：真实的江边盆地，江岸有堤。城里没有菌毯，表土是两百年风化的混凝土渣（796）。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { bank } from '../../course.ts';
import { wn } from '../../site.ts';
import { LOTS, outAt, plain, riverAt, wildAt } from './plan.ts';
export { plain };
export function ground(x: number, z: number, g: Ground): void {
  const o = outAt(x, z), n = wn(x, z, 210, 44), city = 1 - smooth(-420, 60, o + 240 * n + 90 * wn(x, z, 70, 49)), w = wildAt(x, z); g.h = plain(x, z); g.water = -Infinity; g.surf = Surf.Auto; g.surfW = 0; g.veg = mix(clamp(.55 + .42 * wn(x, z, 640, 45)), clamp(.06 + .5 * w + .16 * n), city);
  if (city > .02) { g.surf = wn(x, z, 90, 46) > .1 ? Surf.Gravel : Surf.Dirt; g.surfW = city * clamp(.34 + .3 * n + .25 * wn(x, z, 60, 47)); }
  const r = riverAt(x, z); if (r) g.h = bank(g.h, r, (r.hw > 60 ? 22 : 11) + 26 * smooth(-200, 260, o), g, o < -80 && r.hw > 60 && wn(x, z, 520, 48) > -.12 ? 1 : 0);
  for (const q of LOTS) { const d = Math.max(Math.abs((x - q.x) * Math.cos(q.r) + (z - q.z) * Math.sin(q.r)) - q.a, Math.abs((z - q.z) * Math.cos(q.r) - (x - q.x) * Math.sin(q.r)) - q.b); if (d < 40) g.veg = mix(.05, g.veg, smooth(-4, 40, d)); }
}
