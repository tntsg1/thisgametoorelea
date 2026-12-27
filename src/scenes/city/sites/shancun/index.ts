// 黑蟒山南边的山村：老人向问路的人指了去黑蟒山的路。规划和依据见 plan.ts，资料见 docs/cloud/资料-婆罗行省.md。
import type { P } from '../../poly.ts';
import { Z, cutBy, type Site, type SiteDef } from '../../site.ts';
import { build } from './build.ts';
import { ground, weight } from './land.ts';
import { places, smoke } from './places.ts';
import { BOX, CUTS, LINES, SITE, T, fieldAt, idle, lotAt, plain, roadD, weightAt, woods, zoneAt } from './plan.ts';

const REGION: P[] = [[BOX[0] + 40, BOX[1] + 40], [BOX[2] - 40, BOX[1] + 40], [BOX[2] - 40, BOX[3] - 40], [BOX[0] + 40, BOX[3] - 40]];
const open = (): Site => ({
  center: [0, 0], weight, ground, plain, region: REGION, lines: LINES, split: () => CUTS.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), wry: 7, debris: false, yards: false, sizes: { [Z.Field]: [1e9, 5200], [Z.Place]: [1e9, 3e4], [Z.Wild]: [1e9, 1.4e5] },
  pave: () => 9999, cutLine: (_l, x, z) => weightAt(x, z) < .999, trail: (x, z) => roadD(x, z) > 40 && lotAt(x, z) === undefined, zone: zoneAt, dense: () => .2, wild: (x, z) => fieldAt(x, z) ? .2 : .35 + .5 * woods(x, z), ruin: () => 0, worn: () => .3, marks: () => 0, cars: 0, keepOut: (x, z) => weightAt(x, z) < .985,
  farm: (x, z, ch) => !fieldAt(x, z) ? 'none' : idle(x, z, ch) ? 'idle' : 'crop', build, places, place: lotAt, lit: () => false,
});
export const shancun: SiteDef = { id: 'shancun', siteKey: SITE, bounds: BOX, top: 30, changesAt: [...new Set<number>([...Object.values(T), ...places.flatMap(p => p.changesAt)])].filter(c => c > 1).sort((a, b) => a - b), smoke, open };
