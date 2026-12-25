// 马夫镇：没通火车（–719）→ 车站和旅店（720、733）→ 雾边的难民营（746）→ 雾散后长大（推测）→ 902。
// 规划见 plan.ts，原文依据见 docs/cloud/资料-锦川行省.md。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { sdPoly } from '../../poly.ts';
import { Z, wn, type Site, type SiteDef } from '../../site.ts';
import { BOX, LINES, PENS, SITE, T, creekD, plain, railD, swamp, tilled, townD, waterAt, wayD, weightAt } from './plan.ts';
import { places } from './town.ts';

const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0;
const ground = (x: number, z: number, g: Ground): void => { g.h = plain(x, z); g.water = waterAt(x, z, g.h); const n = wn(x, z, 330, 101) + .5 * wn(x, z, 90, 102), d = townD(x, z), k = swamp(x, z), c = creekD(x, z), t = tilled(x, z), pen = Math.min(...PENS.map(p => sdPoly(p, x, z))); g.veg = clamp(mix(.24 + .2 * n + .3 * (1 - smooth(20, 120, c)), 1, k), .05, 1) * smooth(-10, 14, d + 12 * wn(x, z, 40, 103)) * smooth(3, 8, wayD(x, z)) * (1 - .82 * t) * smooth(-3, 3, c) * (1 - .55 * (1 - smooth(-4, 4, pen))); g.surf = Surf.Dirt; g.surfW = Math.max(clamp(.14 + .14 * n), .56 * (1 - smooth(-10, 22, d + 14 * wn(x, z, 46, 104))), .5 * t, .7 * (1 - smooth(-2, 16, c)), .35 * k, .3 * (1 - smooth(-4, 4, pen))); if (k > .25 && c > 4 && d > 10) { g.surf = Surf.Forest; g.surfW = k; } };
const patches: TerrainPatch[] = [{ id: 'scenes:mafu', siteKey: SITE, bounds: [...BOX], order: 1, changesAt: [T.lay], apply(x, z, ch, g) { if (ch >= T.lay) { const d = railD(x, z); if (d < 26) g.veg *= smooth(7, 26, d); } } }];
const open = (): Site => ({ center: [0, 0], wetland: () => true, weight: weightAt, ground, plain, region, lines: LINES, zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] }, dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => townD(x, z) < m + 6 ? 'town' : undefined, lit: () => true });
const changes = new Set<number>([...patches.flatMap(p => p.changesAt ?? []), ...places.flatMap(p => p.changesAt)]);
export const mafu: SiteDef = { id: 'mafu', siteKey: SITE, bounds: [...BOX], top: 30, changesAt: [...changes].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), patches, open };
