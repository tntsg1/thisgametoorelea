// 西帆港：军团在婆罗行省西海岸的租借港（715）→ 红砖洋房（759）→ 大理石楼和工厂（776、819）→ 暴动和舰炮（822–825）→ 重新开港（834）→ 空袭（851）→ 归还（955）。规划和依据见 plan.ts，资料见 docs/cloud/资料-婆罗行省.md。
import { Z, cutBy, wn, type Site, type SiteDef } from '../../site.ts';
import { clamp } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { build, fringe } from './build.ts';
import { ground, weight } from './land.ts';
import { places, smoke } from './places.ts';
import { BOX, CUTS, LINES, SITE, T, alleyAt, denseAt, dry, lotAt, outAt, plain, ward, weightAt, zoneAt } from './plan.ts';

const REGION: P[] = [[BOX[0] + 40, BOX[1] + 40], [BOX[2] - 40, BOX[1] + 40], [BOX[2] - 40, BOX[3] - 40], [BOX[0] + 40, BOX[3] - 40]];
const open = (): Site => ({
  center: [-400, 1200], weight, ground, plain, lake: dry, region: REGION, lines: LINES, split: () => CUTS.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), alley: alleyAt, parcel: (x, z) => ward(x, z) === 'port' ? 9e4 : undefined, wry: 6, debris: false, yards: false, fringe,
  pave: (x, z) => { const w = ward(x, z); return w === 'port' ? T.brick : w === 'rows' ? T.brick + 6 : w === 'mill' ? T.works : 9999; }, cutLine: (_l, x, z) => weightAt(x, z) < .999 || dry(x, z) < 6, trail: (x, z) => dry(x, z) > 60 && outAt(x, z) > 60,
  zone: (x, z) => zoneAt(x, z, lotAt(x, z)), dense: denseAt, wild: (x, z) => { const w = ward(x, z); return w === 'field' ? .3 : w === 'cape' ? .85 : w === 'hill' ? .7 : w === 'edge' ? .22 : clamp(.05 + .09 * wn(x, z, 380, 29)); }, turf: (x, z) => { const w = ward(x, z); return w === 'field' ? .4 : w === 'hill' || w === 'cape' ? .7 : .03; }, ruin: () => 0, worn: () => .14, marks: () => 0, cars: 0, keepOut: (x, z) => dry(x, z) < 20 || weightAt(x, z) < .985,
  sizes: { [Z.OldRes]: [1e9, 1.5e4], [Z.Village]: [1e9, 3.2e4], [Z.Industry]: [1e9, 3.6e4], [Z.Field]: [1e9, 3.2e4], [Z.Place]: [1e9, 1.8e4], [Z.Wild]: [1e9, 4e4] },
  farm: (x, z) => ward(x, z) === 'field' ? 'crop' : 'none', build, places, place: lotAt, lit: () => true,
});
const at = new Set<number>([...Object.values(T), 728, 734, 748, 754, 760, 766, 808, 812, 816, 837, 840, 850, 860, 880, 900, 916, ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const xifan: SiteDef = { id: 'xifan', siteKey: SITE, bounds: BOX, top: 90, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), smoke, open };
