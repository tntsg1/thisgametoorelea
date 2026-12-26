// 比斯特镇：2 号绿洲外面的边陲要塞，后来是联盟的飞地。规划和依据见 plan.ts，资料见 docs/cloud/资料-落霞行省.md。
import type { P } from '../../poly.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { air } from './air.ts';
import { fort } from './fort.ts';
import { base, dry, eras, ground, weight } from './land.ts';
import { BOX, SITE, T, boxD, fortD, rect } from './plan.ts';
import { rail } from './station.ts';
import { newTown } from './town.ts';
import { war } from './war.ts';
import { works } from './works.ts';

const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0, places = [...fort, ...war, air, newTown, ...works, rail], TOWN = rect(1390, -1300, 4660, 2060);
const inTown = (x: number, z: number, m: number): boolean => fortD(x, z) < 330 + m || boxD(TOWN, x, z) < m;
const open = (): Site => ({ center: [900, 0], weight, ground: (x, z, g) => ground(x, z, g), plain: base, lake: dry, region, lines: [], zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] }, dense: none, wild: () => .08, ruin: none, worn: none, marks: () => .5, cars: 0, farm: () => 'none', places, place: (x, z, m) => inTown(x, z, m) ? 'town' : undefined, lit: (_id, ch) => ch < T.fall || ch >= T.base });
export const bisite: SiteDef = { id: 'bisite', siteKey: SITE, bounds: [...BOX], top: 90, changesAt: [...new Set(places.flatMap(p => p.changesAt))].sort((a, b) => a - b), patches: [eras], open };
