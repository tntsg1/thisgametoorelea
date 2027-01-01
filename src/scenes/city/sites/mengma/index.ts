// 猛犸城：像个大村子的聚居地（772 以前）→ 洪水（778）→ 教区和深水港（780、785）→ 大理石街区、李斯特的工厂（807、809）→ 猛犸大学（864）→ 红白水泥房（953）→ 市政厅前开枪、戒严（954、958）→ 格子楼（1035）。规划和依据见 plan.ts，资料见 docs/cloud/资料-婆罗行省.md。
import { clamp } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { Z, cutBy, wn, type Site, type SiteDef } from '../../site.ts';
import { build, fringe } from './build.ts';
import { flood, ground, natural, weight } from './land.ts';
import { places, smoke } from './places.ts';
import { BOX, CUTS, LINES, SITE, T, alleyAt, creek, denseAt, dry, lotAt, outAt, plain, ps, shoreD, ward, weightAt, zoneAt } from './plan.ts';

const REGION: P[] = [[BOX[0] + 40, BOX[1] + 40], [BOX[2] - 40, BOX[1] + 40], [BOX[2] - 40, BOX[3] - 40], [BOX[0] + 40, BOX[3] - 40]];
const open = (): Site => ({
  center: [-900, -1200], weight, ground, plain, lake: dry, creek, region: REGION, lines: LINES, split: () => CUTS.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), alley: alleyAt, parcel: (x, z) => ward(x, z) === 'port' ? 9e4 : undefined, wry: 6, debris: false, yards: false, fringe,
  pave: (x, z) => { const w = ward(x, z); return w === 'port' ? T.port : w === 'mill' ? (Math.abs(ps(x, z)[1] + 850) < 460 ? T.works : T.red + 8) : w === 'flats' ? T.flats : w === 'slum' ? T.red + 14 : w === 'grid' ? T.grid : 9999; }, cutLine: (_l, x, z) => weightAt(x, z) < .999 || dry(x, z) < 6, trail: (x, z) => dry(x, z) > 60 && outAt(x, z) > 60,
  zone: (x, z) => zoneAt(x, z, lotAt(x, z)), dense: denseAt, full: (x, z) => ward(x, z) === 'port', wild: (x, z) => { const w = ward(x, z); return w === 'field' ? .34 : w === 'far' ? .5 : w === 'edge' ? .24 : w === 'port' ? .03 : clamp(.04 + .07 * wn(x, z, 380, 29)); }, turf: (x, z) => { const w = ward(x, z); return w === 'field' || w === 'far' ? .5 : w === 'edge' ? .35 : .03; }, ruin: () => 0, worn: () => .16, marks: () => 0, cars: 0, keepOut: (x, z) => shoreD(x, z) < 16 || weightAt(x, z) < .985,
  sizes: { [Z.OldRes]: [1e9, 1.7e4], [Z.Urban]: [1e9, 9e4], [Z.Industry]: [1e9, 3.2e4], [Z.Field]: [1e9, 3.4e4], [Z.Place]: [1e9, 1.8e4], [Z.Wild]: [1e9, 4e4] },
  farm: (x, z) => ward(x, z) === 'field' ? 'crop' : 'none', build, places, place: lotAt, lit: () => true,
});
const at = new Set<number>([...Object.values(T), 779, 787, 789, 791, 793, 796, 805, 810, 816, 830, 924, 934, 938, 942, 946, 950, 996, 1002, 1008, 1014, ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const mengma: SiteDef = { id: 'mengma', siteKey: SITE, bounds: BOX, top: 200, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), patches: [natural, flood], smoke, open };
