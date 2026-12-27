// 里德布尔县的地面：赭黄的坡地和田，沟底长草；日出湖的水面不动，岸边一圈泥滩和芦苇；湖西的丘陵 860 章挨了一上午炮，弹坑连着弹坑，到 905 章才填平。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import type { GroundX } from '../../../../shared/terrain.ts';
import { hash3 } from '../../../../shared/noise.ts';
import { bank } from '../../course.ts';
import { BOX, LV, SITE, T, clamp, creekAt, lakeD, lotAt, mix, outAt, plain, railD, riverAt, shelled, slopeAt, smooth, weightAt, wn, woodAt } from './plan.ts';

export const weight = weightAt;
export function ground(x: number, z: number, g: Ground): void {
  g.h = plain(x, z); g.water = -Infinity; const o = outAt(x, z), n = wn(x, z, 210, 41), f = wn(x, z, 48, 42) + .5 * wn(x, z, 16, 43), town = smooth(90, -70, o), steep = smooth(.1, .3, slopeAt(x, z));
  g.veg = mix(clamp(.46 + .34 * n + .2 * f + .3 * steep), clamp(.2 + .24 * f + .16 * n), town); g.surf = town > .25 ? f > .25 ? Surf.Mud : Surf.Dirt : Surf.Auto; g.surfW = clamp(town * 1.2) * clamp(.62 + .22 * f + .14 * n);
  if (town <= 0) { const w = woodAt(x, z); if (w < 40) { g.veg = mix(g.veg, 1, smooth(40, -20, w)); g.surfW = 0; } }
  const q = lotAt(x, z, 10); if (q === 'fair' || q === 'barn' || q === 'station') { g.surf = Surf.Dirt; g.surfW = clamp(.74 + .16 * f); g.veg *= .12; } else if (q && q[0] === 'v') { g.surf = Surf.Dirt; g.surfW = clamp(.34 + .34 * f); g.veg *= .7; } else if (q === 'wharf') { g.surf = Surf.Gravel; g.surfW = .8; g.veg = 0; } else if (q === 'manor') { g.veg = clamp(.5 + .2 * f); g.surf = Surf.Grass; g.surfW = .4; }
  const rl = railD(x, z); if (rl < 9) { g.surf = Surf.Gravel; g.surfW = .9 * smooth(9, 6, rl); g.veg = 0; }
  const r = riverAt(x, z); if (r && r.d < 60) { g.h = bank(g.h, r, r.hw < 6.6 ? 9 + 4 * n : 24 + 12 * n, g, 0); if (r.d > 0 && r.d < 16) { g.surf = r.hw < 6.6 || f > .1 ? Surf.Rock : Surf.Gravel; g.surfW = .8 * smooth(16, 4, r.d); g.veg *= smooth(1, 14, r.d); } }
  if (r && r.lv > 551.5 && r.d > 8 && r.d < 70) { const w = smooth(8, 18, r.d) * smooth(70, 34, r.d) * clamp(.5 + 1.1 * wn(x, z, 55, 48)); g.veg = Math.max(g.veg, w); g.surfW *= 1 - w; }
  const c = creekAt(x, z); if (c && c.d < 26) { g.h = bank(g.h, c, 7 + 3 * n, g, 0); if (c.d > 0 && c.d < 10) { g.surf = c.d < 2.4 ? Surf.Mud : Surf.Grass; g.surfW = .7 * smooth(10, 3, c.d); g.veg = Math.max(g.veg, .7 * smooth(0, 3, c.d)); } }
  const l = lakeD(x, z); if (l < 0) { g.water = LV; g.h = Math.min(g.h, LV - .06 + l * .11); g.veg = 0; g.surf = Surf.Mud; g.surfW = .9; } else if (l < 30 && !q) { const reed = smooth(-.1, .5, wn(x, z, 260, 44)); g.surf = l < 7 ? Surf.Mud : Surf.Grass; g.surfW = .82 * smooth(30, 8, l); g.veg = mix(g.veg * smooth(4, 26, l), clamp(1.1 - l / 26), reed); }
}
/** 弹坑：每 k 米一格，格里最多一个。返回高差，正的是坑沿 */
const pits = (x: number, z: number, k: number, seed: number, dens: number, fill: number): number => { const i0 = Math.floor(x / k), j0 = Math.floor(z / k); let h = 0; for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { if (hash3(i, j, seed) > dens) continue; const R = k * (.09 + .15 * hash3(i, j, seed + 1)), d = Math.hypot(x - (i + .2 + .6 * hash3(i, j, seed + 2)) * k, z - (j + .2 + .6 * hash3(i, j, seed + 3)) * k) / R; if (d < 1.7) h += d < 1 ? -R * .34 * (1 - d * d) * fill + R * .07 * d : R * .07 * (1.7 - d) / .7; } return h; };
const fill = (ch: number): number => ch < T.west || ch >= T.fill ? 0 : ch < T.crop ? 1 : .55;
export const patches: TerrainPatch[] = [
  { id: 'lidebuer:still', siteKey: SITE, bounds: BOX, order: 40, apply(x, z, _ch, g) { const f = (g as GroundX).flow; if (f && weightAt(x, z) > 0 && lakeD(x, z) < 30) { f.fall = -1; f.d = 1e9; } } },
  { id: 'lidebuer:shell', siteKey: SITE, bounds: BOX, order: 41, changesAt: [T.west, T.crop, T.fill], apply(x, z, ch, g) { const k = fill(ch); if (!k || g.water > -1e8 || weightAt(x, z) < .9) return; const s = shelled(x, z); if (s < .12 || outAt(x, z) < 30 || lotAt(x, z, 4) || railD(x, z) < 12) return; const h = pits(x, z, 62, 71, s * .8, k) + pits(x, z, 34, 75, s * .62, k), f = wn(x, z, 60, 45) + .5 * wn(x, z, 18, 46); g.h += h * .9; const bare = clamp(s * 1.3 + .3 * f) * k; if (bare > .16) { g.surf = f > .3 ? Surf.Mud : Surf.Dirt; g.surfW = Math.max(g.surfW, clamp(bare)); g.veg *= 1 - clamp(bare * 1.2); } } },
];
