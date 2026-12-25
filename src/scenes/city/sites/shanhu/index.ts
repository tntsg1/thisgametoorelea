// 珊瑚城（668–1074）：建在海床上的穹顶城市。整片场地都在水面以下两百多米，地面就是海床。规划和依据见 plan.ts，进度见 docs/cloud/进度-珊瑚城.md。
import { Surf } from '../../../../../contracts/world.ts';
import type { Place } from '../../kit.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { sdPoly, type P } from '../../poly.ts';
import { camp, docks, domes, ducts, life } from './city.ts';
import { ALL, BOX, SITE, T, bed, near, reach } from './plan.ts';

const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], HUGE: [number, number] = [4e6, 4e6], open = (p: Place): Place => ({ ...p, poly: [] });
export const shanhu: SiteDef = { id: 'shanhu', siteKey: SITE, bounds: [...BOX], top: 245, changesAt: ALL, open: (): Site => ({
  center: [0, 0], weight: reach, plain: bed, ground(x, z, g) { g.h = bed(x, z); g.water = -Infinity; g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; }, region, lines: [], split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: HUGE }, zone: () => Z.Wild, dense: () => 0, wild: () => 0, ruin: () => 0, worn: () => 0,
  places: [domes, ducts, docks, life, camp].map(open), place: (x, z, m) => near(x, z) < m ? 'sh:domes' : undefined, lit: (_id, ch) => ch < T.off || ch >= T.fix,
}) };
