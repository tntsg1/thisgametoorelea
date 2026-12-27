// 石头村和州界：783 被灰狼军烧掉的村子、往南五六里的马州界碑、848 灰狼军打到最后的阵地。规划和依据见 plan.ts，资料见 docs/cloud/资料-婆罗行省.md。
import type { P } from '../../poly.ts';
import { Z, cutBy, wn, type Site, type SiteDef } from '../../site.ts';
import { build } from './build.ts';
import { ground, weight } from './land.ts';
import { places, smoke } from './places.ts';
import { BOX, CUTS, LINES, SITE, T, clamp, fieldAt, lotAt, plain, roadD, slopeAt, stony, weightAt, zoneAt } from './plan.ts';

const REGION: P[] = [[BOX[0] + 40, BOX[1] + 40], [BOX[2] - 40, BOX[1] + 40], [BOX[2] - 40, BOX[3] - 40], [BOX[0] + 40, BOX[3] - 40]];
const open = (): Site => ({
  center: [3900, 1000], weight, ground, plain, region: REGION, lines: LINES, split: () => CUTS.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), wry: 6, debris: false, yards: false,
  pave: () => 9999, cutLine: (_l, x, z) => weightAt(x, z) < .999, trail: (x, z) => roadD(x, z) > 40 && lotAt(x, z) === undefined,
  zone: (x, z) => zoneAt(x, z, lotAt(x, z)), dense: () => .2, wild: (x, z) => clamp((fieldAt(x, z) ? .12 : .3) + 1.6 * slopeAt(x, z) + .14 * wn(x, z, 380, 29)), turf: (x, z) => clamp(.5 - .3 * stony(x, z)), ruin: () => 0, worn: () => .3, marks: () => 0, cars: 0, keepOut: (x, z) => weightAt(x, z) < .985,
  sizes: { [Z.Field]: [1e9, 1.1e4], [Z.Place]: [1e9, 3e4], [Z.Wild]: [1e9, 9e4] },
  farm: (x, z, ch) => !fieldAt(x, z) ? 'none' : ch < T.burn ? 'crop' : 'idle', build, places, place: lotAt, lit: () => false,
});
export const shitou: SiteDef = { id: 'shitou', siteKey: SITE, bounds: BOX, top: 40, changesAt: [...new Set<number>([...Object.values(T), ...places.flatMap(p => p.changesAt)])].filter(c => c > 1).sort((a, b) => a - b), smoke, open };
