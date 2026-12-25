// 十号定居点（916–935）和金色海岸号残骸。规划见 plan.ts，进度见 docs/cloud/进度-海涯-海岸.md。
import { smooth } from '../../../../shared/noise.ts';
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { Z, wn, type Site, type SiteDef } from '../../site.ts';
import { places } from './places.ts';
import { BOX, LINES, MARKET, SITE, T, WALL, sdPoly, shape, streetD, weightAt } from './plan.ts';

function ground(x: number, z: number, g: Ground): void {
  const h = g.h = shape(x, z), d = sdPoly(WALL, x, z); g.water = -Infinity; if (h < -.5) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; }
  const n = wn(x, z, 60, 104); if (h < 2.1 + n * .9) { g.veg = 0; g.surf = x > -640 ? n > -.2 ? Surf.Rock : Surf.Gravel : Surf.Sand; g.surfW = .95; return; }
  if (d < 2) { g.veg = streetD(x, z) < 26 ? .02 : .12; g.surf = Surf.Dirt; g.surfW = .85; return; }
  if (d < 22 + 16 * n || Math.max(MARKET.x0 - x, x - MARKET.x1, MARKET.z0 - z, z - MARKET.z1) < 6 + 8 * n) { g.veg = .3; g.surf = Surf.Dirt; g.surfW = .75 * smooth(.35, -.15, n); return; }
  if (h < 4.4 + n * 2.2) { g.veg = .35; g.surf = x > -640 ? Surf.Gravel : Surf.Sand; g.surfW = .55; return; } g.veg = 1; g.surf = Surf.Auto; g.surfW = 0;
}
/** 899 章以前这里还没有人：村子那块平地照样长着草木 */
const patches: TerrainPatch[] = [{ id: 'scenes:haiya10-wild', siteKey: SITE, bounds: [...BOX], order: 1, changesAt: [T.found], apply(x, z, ch, g) { if (ch < T.found && g.h > 3.2 && weightAt(x, z) > 0) { g.veg = 1; g.surf = Surf.Auto; g.surfW = 0; } } }];
const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]];
const open = (): Site => ({
  center: [0, 0], weight: weightAt, ground, plain: (x, z) => Math.max(1.2, shape(x, z)), lake: () => 1e4, region, lines: LINES, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] },
  zone: () => Z.Wild, dense: () => 0, wild: () => .2, ruin: () => 0, worn: () => .2, marks: () => .7, farm: () => 'none', places, place: (x, z, m) => sdPoly(WALL, x, z) < m ? 'village' : undefined, lit: (_id, ch) => ch >= T.found,
});
const changes = new Set<number>([T.found, ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const haiya10: SiteDef = { id: 'haiya10', siteKey: SITE, bounds: [...BOX], top: 70, changesAt: [...changes].filter(c => c > 1).sort((a, b) => a - b), patches, open };
