// 天都的地面：黑土和黄土掺着的平地，城里是踩实的黄泥，城外是田；两条河；码头那一段石砌的岸；天宫砸下来以后广场陷下去一人深（880）。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { bank } from '../../course.ts';
import { HUB, SKY, T, SITE, innerD, lotAt, outAt, plain, quayAt, riverAt, wallAt, weightAt } from './plan.ts';

export const weight = weightAt;
export function ground(x: number, z: number, g: Ground): void {
  g.h = plain(x, z); g.water = -Infinity; const o = outAt(x, z), n = wn(x, z, 190, 61), f = wn(x, z, 46, 62) + .5 * wn(x, z, 15, 63), town = smooth(120, -60, o), w = wallAt(x, z), foot = Math.max(smooth(26, 8, Math.abs(w)), w < 0 ? smooth(44, 28, innerD(x, z)) : 0);
  g.veg = mix(clamp(.52 + .4 * n + .2 * f), .02, Math.max(town, foot * .7)); g.surf = town > .25 ? f > .8 ? Surf.Gravel : Surf.Dirt : Surf.Auto; g.surfW = Math.max(clamp(town * 1.25) * clamp(.86 + .1 * f), foot * .8);
  const q = lotAt(x, z, 8); if (q === 'base' || q === 'air') { g.surf = Surf.Dirt; g.surfW = q === 'base' ? .85 : clamp(.35 + .4 * f); g.veg *= q === 'base' ? .2 : .75; } else if (q === 'village') { g.surf = Surf.Dirt; g.surfW = clamp(.42 + .35 * f); g.veg *= .75; }
  const r = riverAt(x, z); if (r && r.d < 60) { const k = quayAt(x, z); g.h = bank(g.h, r, mix(26 + 12 * n, 15, k), g, k); if (r.d > 0 && k < .5 && r.d < 26) { g.surf = Surf.Mud; g.surfW = .8 * smooth(26, 10, r.d); g.veg *= smooth(2, 20, r.d); } }
}
/** 天宫砸出来的坑：底下陷进去一人深，四周裂开、往外翘一点 */
export const sinkAt = (x: number, z: number): number => { const u = Math.abs(x - HUB[0]) - SKY.A, v = Math.abs(z - HUB[1]) - SKY.B, d = Math.hypot(Math.max(0, u), Math.max(0, v)) + (u < 0 && v < 0 ? Math.max(u, v) : 0) + 5 * wn(x, z, 40, 64) + 2 * wn(x, z, 11, 65); return 1.8 * smooth(16, 1, d) - .7 * smooth(34, 20, d) * smooth(12, 20, d); };
export const patches: TerrainPatch[] = [{ id: 'tiandu:sink', siteKey: SITE, bounds: [HUB[0] - 160, HUB[1] - 200, HUB[0] + 160, HUB[1] + 200], order: 40, changesAt: [T.crash], apply(x, z, ch, g) { if (ch >= T.crash) g.h -= sinkAt(x, z); } }];
