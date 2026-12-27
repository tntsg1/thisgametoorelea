// 蕉头湾：蕉头村、海滩上的“弃船之乡”旅馆、河边泊位、南北两条半岛（714–961）。规划和依据见 plan.ts。
import { smooth } from '../../../../shared/noise.ts';
import type { Place } from '../../kit.ts';
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { Path, type P } from '../../poly.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { FLAGS, HILL } from './capes.ts';
import { dem as demN } from './dem_n.ts';
import { dem as demS } from './dem_s.ts';
import { inn } from './inn.ts';
import { BOX, CAMP, FLAG, HOLD, LINES, SITE, TRENCH, sdPoly, shape, streetD, weightAt, wn } from './plan.ts';
import { smoke, village } from './village.ts';

const places = [...village, ...inn];
function ground(x: number, z: number, g: Ground): void {
  const h = g.h = shape(x, z), n = wn(x, z, 46, 717); g.water = -Infinity; if (h < -.4) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; }
  if (h < 2.3 + n * .35) { g.veg = 0; g.surf = Surf.Sand; g.surfW = 1; return; }
  const d = streetD(x, z); if (d < 9 + 6 * n) { g.veg = .04; g.surf = Surf.Sand; g.surfW = .92; return; } g.veg = d < 30 ? .3 : .8; const k = smooth(3.7 + n * .5, 2.6, h) * .75; g.surf = k > .08 ? Surf.Sand : Surf.Auto; g.surfW = k;
}
const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]];
const open = (): Site => ({
  center: [100, 100], weight: weightAt, ground, plain: (x, z) => Math.max(1.2, shape(x, z)), lake: () => 1e4, region, lines: LINES, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] },
  zone: () => Z.Wild, dense: () => 0, wild: () => .1, ruin: () => 0, worn: () => .2, marks: () => 0, cars: 0, farm: () => 'none', places, place: (x, z, m) => sdPoly(HOLD, x, z) < m - 30 ? 'village' : undefined, lit: () => true,
});
const at = new Set<number>([...places.flatMap(p => p.changesAt), ...smoke.flatMap(f => [f.from, f.to])]);
export const jiaotou: SiteDef = { id: 'jiaotou', siteKey: SITE, bounds: [...BOX], top: 34, changesAt: [...at].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), smoke, open };

/** 半岛上的场地：地面照真实山势，只把草木砍掉、露出土 */
function knoll(id: string, box: [number, number, number, number], dem: (x: number, z: number) => number, far: (x: number, z: number) => number, bare: number, dirt: number, places: Place[]): SiteDef {
  const region: P[] = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]], weight = (x: number, z: number): number => 1 - smooth(20, 170, far(x, z) + 30 * wn(x, z, 150, 718));
  return { id, siteKey: SITE, bounds: box, top: 16, changesAt: [...new Set(places.flatMap(p => p.changesAt))].filter(c => c > 1).sort((a, b) => a - b), open: () => ({
    center: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2], weight, plain: dem, lake: () => 1e4, region, lines: [], split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] }, zone: () => Z.Wild, dense: () => 0, wild: () => .1, ruin: () => 0, worn: () => .2, marks: () => 0, cars: 0, farm: () => 'none', places, place: (x, z, m) => far(x, z) < m - 20 ? 'camp' : undefined, lit: () => true,
    ground(x, z, g) { g.h = dem(x, z); g.water = -Infinity; const k = smooth(-20, 80, far(x, z) + 60 * wn(x, z, 70, 719)), n = wn(x, z, 26, 720); g.veg = bare + (1 - bare) * k; const w = (1 - k) * smooth(-.5, .35, n) * dirt; g.surf = w > .06 ? Surf.Dirt : Surf.Auto; g.surfW = w > .06 ? w : 0; },
  }) };
}
const line = new Path([TRENCH[0], TRENCH[1]], 200), ridge = (x: number, z: number): number => Math.min((line.near(x, z)?.d ?? 1e4) - 90, Math.hypot(Math.max(0, Math.abs(x - CAMP[0]) - 130), Math.max(0, Math.abs(z - CAMP[1]) - 70)) - 40);
export const jiaotouS = knoll('jiaotou_s', [800, 5000, 4500, 7000], demS, ridge, .1, .8, HILL), jiaotouN = knoll('jiaotou_n', [6080, -4000, 6680, -3400], demN, (x, z) => Math.hypot(x - FLAG[0], z - FLAG[1]) - 90, .5, .3, FLAGS);
