// 烈马城：马州的城，大河和支流汇合处的骡马集散地（780 给灰狼军供粮草 → 783 北边逃来的人 → 848 归婆罗国 → 858 民兵防残部 → 868 有人坐船去天都赶考）。规划和依据见 plan.ts，资料见 docs/cloud/资料-婆罗行省.md。
import { clamp } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { Z, cutBy, wn, type Site, type SiteDef } from '../../site.ts';
import { build, fringe } from './build.ts';
import { ground, weight } from './land.ts';
import { places, smoke } from './places.ts';
import { BOX, CUTS, LINES, SITE, T, alleyAt, daD, denseAt, lotAt, mainD, outAt, plain, riverD, slopeAt, ward, weightAt, zoneAt } from './plan.ts';

const REGION: P[] = [[BOX[0] + 40, BOX[1] + 40], [BOX[2] - 40, BOX[1] + 40], [BOX[2] - 40, BOX[3] - 40], [BOX[0] + 40, BOX[3] - 40]];
const open = (): Site => ({
  center: [8750, -4700], weight, ground, plain, river: riverD, region: REGION, lines: LINES, split: () => CUTS.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), alley: alleyAt, wry: 8, debris: false, yards: false, fringe,
  pave: (x, z) => ward(x, z) === 'old' && daD(x, z) < 60 ? T.calm : 9999, cutLine: (_l, x, z) => weightAt(x, z) < .999 || riverD(x, z) < 7, trail: (x, z) => riverD(x, z) > 40 && outAt(x, z) > 60,
  zone: (x, z) => zoneAt(x, z, lotAt(x, z)), dense: denseAt, full: (x, z) => mainD(x, z) < 70 && outAt(x, z) < -50, wild: (x, z) => { const w = ward(x, z); return w === 'field' ? .2 : w === 'far' ? clamp(.4 + 2.2 * slopeAt(x, z)) : w === 'edge' ? .24 : clamp(.05 + .08 * wn(x, z, 380, 29)); }, turf: (x, z) => { const w = ward(x, z); return w === 'field' || w === 'far' ? .5 : w === 'edge' ? .32 : .16; }, ruin: () => 0, worn: () => .2, marks: () => 0, cars: 0, keepOut: (x, z) => riverD(x, z) < 18 || weightAt(x, z) < .985,
  sizes: { [Z.OldRes]: [1e9, 1.3e4], [Z.Field]: [1e9, 2.6e4], [Z.Place]: [1e9, 1.8e4], [Z.Wild]: [1e9, 5e4] },
  farm: (x, z) => ward(x, z) === 'field' ? 'crop' : 'none', build, places, place: lotAt, lit: () => true,
});
const at = new Set<number>([...Object.values(T), 787, 792, 797, 806, 811, 816, 821, 826, 900, 910, 920, 930, 940, ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const lima: SiteDef = { id: 'lima', siteKey: SITE, bounds: BOX, top: 60, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), smoke, open };
