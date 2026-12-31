// 亚文特城。规划见 plan.ts，资料见 docs/cloud/资料-军团行省.md。
import { Z, type Site, type SiteDef } from '../../site.ts';
import type { Place } from '../../kit.ts';
import { air } from './air.ts';
import { alley, alleyD } from './alley.ts';
import { build } from './build.ts';
import { cast } from './cast.ts';
import { depot, idle, jail } from './east.ts';
import { fleet, front, guns } from './front.ts';
import { GOV } from './gov.ts';
import { fringe, steel } from './heavy.ts';
import { ground, plain, weightAt } from './land.ts';
import { port } from './port.ts';
import { yard } from './rail.ts';
import { tower } from './tower.ts';
import { smoke, storm, wreck965 } from './war.ts';
import { BOX, L, LINES, PADS, RAIL, RAILS, REGION, SITE, T, U, abs, cells, cellOf, cityD, frontD, max, padD, portD, railD, s17D, shoreD, urban, zone } from './plan.ts';

const none = () => 0, places: Place[] = [tower, ...GOV, yard, depot, idle, jail, steel, cast, air, front, alley, port, fleet, wreck965, guns].map(p => ({ ...p, trim: true })), PL = Object.values(PADS);
/** 手工场地占的地方：通用的楼和路让开 */
const inPlace = (x: number, z: number, m: number): string | undefined => { for (const q of PL) if (padD(q, x, z) < m) return q.id; const [s, t] = L(x, z); if (abs(s) < 42 + m && t > 390 && t < 3600) return 'axis'; if (alleyD(x, z) < m) return 'alley'; if (portD(x, z) < m) return 'port'; if (frontD(x, z) < m) return 'front'; return railD(x, z) < 13 + m ? 'rail' : undefined; };
const open = (): Site => ({
  center: [0, 0], weight: weightAt, ground, plain, lake: shoreD, region: REGION, lines: LINES, split: cells, rail: RAILS, zone, places, place: inPlace,
  sizes: { [Z.Core]: [7e5, 3.2e4], [Z.Urban]: [7e5, 2.7e4], [Z.Estate]: [7e5, 1.3e4], [Z.OldRes]: [1.7e6, 1.05e4], [Z.Industry]: [7e5, 8.6e4], [Z.Village]: [5e5, 3.4e4], [Z.Field]: [2.4e6, 1.1e5], [Z.Wild]: [9e6, 9e6], [Z.Place]: [4e6, 4e6] },
  dense: () => 1, wild: none, ruin: none, worn: none, turf: (x, z) => { const [s, t] = L(x, z), [i, j] = cellOf(s, t); return urban(i, j) ? .08 : .8; }, marks: () => .6, farm: () => 'crop',
  turn: { b: { x0: BOX[0], z0: 3000, x1: 8600, z1: 10600 }, from: T.siege, run: storm }, lit: () => true, build, fringe: (m, bl, y, lod, here, all, hit) => fringe(m, bl, y, lod, q => here(q) && !inPlace(q.x, q.z, 0), all, hit), cutLine: (l, x, z) => { const p = inPlace(x, z, 0); return !!l.through && p !== undefined && !(l.id === 'axis' && p === 'axis') && !['rail', 'front'].includes(p); },
});
void max; void cityD; void s17D; void U; void RAIL;
export const yawente: SiteDef = { id: 'yawente', siteKey: SITE, bounds: [...BOX], top: 540, smoke, changesAt: [...new Set([...Object.values(T), ...places.flatMap(p => p.changesAt)])].sort((a, b) => a - b), open };
