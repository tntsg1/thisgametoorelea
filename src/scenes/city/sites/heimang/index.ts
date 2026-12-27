// 黑蟒山：灰狼军残部藏身的山谷营地、山脊岗哨、南坡林子。规划和依据见 plan.ts，资料见 docs/cloud/资料-婆罗行省.md。
import type { P } from '../../poly.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { build } from './build.ts';
import { ground, weight } from './land.ts';
import { places, smoke } from './places.ts';
import { BOX, SITE, T, lotAt, plain } from './plan.ts';

const REGION: P[] = [[BOX[0] + 40, BOX[1] + 40], [BOX[2] - 40, BOX[1] + 40], [BOX[2] - 40, BOX[3] - 40], [BOX[0] + 40, BOX[3] - 40]];
const open = (): Site => ({
  center: [-900, -900], weight, ground, plain, region: REGION, lines: [], split: () => [{ p: REGION, e: [0, 0, 0, 0] }], debris: false, yards: false, sizes: { [Z.Wild]: [4e7, 4e7], [Z.Place]: [4e7, 4e7] },
  zone: () => Z.Wild, dense: () => 0, wild: () => .8, ruin: () => 0, worn: () => 1, marks: () => 0, cars: 0, farm: () => 'none', build, places, place: lotAt, lit: () => false,
});
export const heimang: SiteDef = { id: 'heimang', siteKey: SITE, bounds: BOX, top: 60, changesAt: [...new Set<number>([...Object.values(T), ...places.flatMap(p => p.changesAt)])].filter(c => c > 1).sort((a, b) => a - b), smoke, open };
