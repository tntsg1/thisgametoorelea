// 凯旋城。规划见 plan.ts，资料见 docs/cloud/资料-军团行省.md。
import { Z, within, type Site, type SiteDef } from '../../site.ts';
import { air } from './air.ts';
import { build } from './build.ts';
import { guard, offices, school, station, works } from './civic.ts';
import { HALLS, hill } from './hill.ts';
import { post } from './kit.ts';
import { ground, plain, weightAt } from './land.ts';
import { avenues } from './marks.ts';
import { navy, port } from './port.ts';
import { fringe } from './street.ts';
import { wall } from './wall.ts';
import { BOX, GUARD, H, LINES, RAILS, SITE, airD, cells, cityD, clamp, guardD, inF, navyD, near0, portD, railD, schoolD, shoreD, stationD, suburb, wallD, worksD, zone } from './plan.ts';

const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0;
const places = [hill, wall, port, navy, air, guard, school, station, works, ...offices, ...avenues].map(p => p.id.endsWith('wall') ? p : { ...p, trim: true }), own = within([['hill', HALLS], ...[works, ...offices].map((p): [string, [number, number][]] => [p.id, p.poly!])]), inPlace = (x: number, z: number, m: number): string | undefined => own(x, z, m) ?? (railD(x, z) < 12 + m ? 'rail' : wallD(x, z) < 26 + m ? 'wall' : portD(x, z) < m || navyD(x, z) < m ? 'port' : airD(x, z) < 30 + m ? 'air' : guardD(x, z) < 14 + m ? 'guard' : schoolD(x, z) < 14 + m ? 'school' : stationD(x, z) < 14 + m ? 'station' : undefined);
const open = (): Site => ({
  center: H, weight: weightAt, ground, plain, lake: shoreD, region, lines: LINES, split: cells, rail: RAILS, zone, places, place: inPlace,
  sizes: { [Z.Core]: [6e5, 1.35e4], [Z.Urban]: [9e5, 2.3e4], [Z.Estate]: [9e5, 3.6e4], [Z.OldRes]: [1.1e6, 3e4], [Z.Industry]: [1.3e6, 9e4], [Z.Field]: [2.4e6, 9e4], [Z.Wild]: [9e6, 9e6], [Z.Place]: [4e6, 4e6] },
  dense: (x, z) => { const c = cityD(x, z); return c < 0 ? 1 : worksD(x, z) < 0 ? 1 : clamp(1.05 - 1.1 * near0(-suburb(x, z), 0, 900)); }, wild: none, ruin: none, worn: none, turf: (x, z) => cityD(x, z) < 0 ? .12 : .88, marks: () => .7, farm: () => 'crop', debris: false,
   lit: () => true, build, fringe: (m, bl, y, lod, here, all, hit) => fringe(m, bl, y, lod, q => here(q) && !inPlace(q.x, q.z, 0), all, hit),
  /** 大道到了空港、学院、禁卫府、车站的门口就停 */ cutLine: (l, x, z) => !!l.through && !['wall', 'rail', 'hill', undefined].includes(inPlace(x, z, 0)), neat: { post: (m, lod) => post(m, lod, true, 6.4, true) },
});
void GUARD; void inF;
export const kaixuan: SiteDef = { id: 'kaixuan', siteKey: SITE, bounds: [...BOX], top: 120, changesAt: [...new Set(places.flatMap(p => p.changesAt))].sort((a, b) => a - b), open };
