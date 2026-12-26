// 骆驼城：驼峰王国的王都。规划和依据见 plan.ts，资料见 docs/cloud/资料-落霞行省.md。
import { Z, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { churches } from './church.ts';
import { courts, smoke } from './court.ts';
import { ground, plain, weight } from './land.ts';
import { farmland, outs } from './out.ts';
import { BOX, SITE, dry, wallD } from './plan.ts';
import { cityPlace } from './town.ts';

const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0, places = [cityPlace, ...churches, ...courts, ...outs, farmland];
const open = (): Site => ({ center: [0, -640], weight, ground, plain, lake: dry, region, lines: [], zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] }, dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => wallD(x, z) < m ? 'town' : undefined, lit: () => true });
export const luotuo: SiteDef = { id: 'luotuo', siteKey: SITE, bounds: [...BOX], top: 90, changesAt: [...new Set(places.flatMap(p => p.changesAt))].sort((a, b) => a - b), smoke, open };
