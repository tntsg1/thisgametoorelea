// 柳溪镇：跃马行省海边的渔镇，918 章以后空了。规划和依据见 plan.ts。
import { Z, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { ground, plain } from './land.ts';
import { ALL, BOX, HOLD, LINES, SITE, brookD, sdPoly, weightAt } from './plan.ts';
import { places } from './places.ts';

const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]];
const open = (): Site => ({
  center: [40, -200], weight: weightAt, ground, plain, lake: () => 1e4, creek: brookD, region, lines: LINES, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] },
  zone: () => Z.Wild, dense: () => 0, wild: () => .1, ruin: () => 0, worn: () => .3, marks: () => 0, cars: 0, farm: () => 'none', places, place: (x, z, m) => sdPoly(HOLD, x, z) < m - 30 ? 'town' : undefined, lit: () => true,
});
export const liuxi: SiteDef = { id: 'liuxi', siteKey: SITE, bounds: [...BOX], top: 26, changesAt: ALL, open };
