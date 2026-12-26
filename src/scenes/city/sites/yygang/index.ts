// 海港库区：银月城南边的货运码头。规划见 plan.ts，资料见 docs/cloud/资料-落霞行省.md。
import { Z, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { ground, plain, weight, dry } from './land.ts';
import { places, smoke } from './port.ts';
import { BOX, C } from './plan.ts';

const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0;
const open = (): Site => ({ center: C, weight, ground, plain, lake: dry, region, lines: [], zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e7, 4e7], [Z.Place]: [4e7, 4e7] }, dense: none, wild: none, ruin: none, worn: none, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => dry(x, z) > -m ? 'town' : undefined, lit: () => true });
export const yygang: SiteDef = { id: 'yygang', siteKey: 'oasis:yinyue', bounds: [...BOX], top: 70, changesAt: [...new Set(places.flatMap(p => p.changesAt))].sort((a, b) => a - b), smoke, open };
