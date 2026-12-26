// 佩特拉要塞：双头峰之间的山口城。规划和依据见 plan.ts，资料见 docs/cloud/资料-落霞行省.md。
import { Z, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { fort } from './fort.ts';
import { keep } from './keep.ts';
import { dry, ground, plain, weight } from './land.ts';
import { sights, smoke } from './market.ts';
import { outs } from './out.ts';
import { homes } from './town.ts';
import { behind, BOX, edge, ringD, SITE } from './plan.ts';

const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0, places = [fort, keep, homes, ...sights, ...outs];
const inTown = (x: number, z: number, m: number): boolean => ringD(x, z) < m + 10 || z < 1840 + m && behind(x, z - m) && x > edge(z, -1) - 420 - m && x < edge(z, 1) + 420 + m;
const open = (): Site => ({ center: [60, 500], weight, ground, plain, lake: dry, region, lines: [], zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] }, dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => inTown(x, z, m) ? 'town' : undefined, lit: () => true });
export const petra: SiteDef = { id: 'petra', siteKey: SITE, bounds: [...BOX], top: 120, changesAt: [...new Set(places.flatMap(p => p.changesAt))].sort((a, b) => a - b), smoke, open };
