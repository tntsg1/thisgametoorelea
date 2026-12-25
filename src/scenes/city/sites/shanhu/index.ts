// 珊瑚城（668–1074）：建在海床上的穹顶城市。整片场地都在水面以下两百多米，地面就是海床。规划和依据见 plan.ts，进度见 docs/cloud/进度-珊瑚城.md。
import { Surf } from '../../../../../contracts/world.ts';
import type { Place } from '../../kit.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { sdPoly, type P } from '../../poly.ts';
import { noise2, smooth } from '../../../../shared/noise.ts';
import { camp, docks, GROVE, gate, grove, domes, duct2, ducts, life } from './city.ts';
import { ALL, BOX, SITE, T, bed, lane, near, reach } from './plan.ts';

const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], HUGE: [number, number] = [4e6, 4e6], open = (p: Place): Place => ({ ...p, poly: [] });
/** 礁石的程度，0 细沙 – 1 礁石，引擎按它长珊瑚和海藻。楼和管道边上扫得干净，隔开几十米以后一片一片地长，城外更密 */
function wildness(x: number, z: number): number {
  const d = near(x, z); if (d < 34) return .05; const w = .85 * smooth(130, 60, Math.hypot(x - GROVE.x, (z - GROVE.z) * 1.4)), c = smooth(34, 70, d) * smooth(12, 34, duct2(x, z)) * (1 - lane(x, z)), a = noise2(x / 210, z / 210, 341), b = noise2(x / 62 + a, z / 62, 342), e = noise2(x / 19, z / 19, 343);
  return c * w + (1 - w) * c * (.12 + .88 * smooth(-.05, .42, a * .7 + b * .5 + e * .22 + .22 * smooth(500, 1300, Math.hypot(x, z))));
}
export const shanhu: SiteDef = { id: 'shanhu', siteKey: SITE, bounds: [...BOX], top: 245, sunk: true, changesAt: ALL, open: (): Site => ({
  center: [0, 0], weight: reach, plain: bed, ground(x, z, g) { g.h = bed(x, z); g.water = -Infinity; g.veg = 0; g.surf = Surf.Reef; g.surfW = wildness(x, z); }, region, lines: [], split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: HUGE }, zone: () => Z.Wild, dense: () => 0, wild: () => 0, ruin: () => 0, worn: () => 0,
  places: [domes, ducts, docks, life, camp, gate, grove].map(open), place: (x, z, m) => near(x, z) < m ? 'sh:domes' : undefined, lit: (_id, ch) => ch < T.off || ch >= T.fix,
}) };
