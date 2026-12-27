// 白虎城：虎州最大的聚居地，织布和做衣服的城（713 第一家制衣厂 → 740 纺织业传进来 → 783 军阀买厂扩建 → 785 布价疯涨 → 786 倒掉一批作坊 → 806 公路 → 816 坦克营 → 849 上街 → 890 并进婆罗国）。规划和依据见 plan.ts，资料见 docs/cloud/资料-婆罗行省.md。
import { clamp } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { Z, cutBy, wn, type Site, type SiteDef } from '../../site.ts';
import { build, fringe } from './build.ts';
import { ground, weight } from './land.ts';
import { places, smoke } from './places.ts';
import { BOX, CUTS, LINES, SITE, T, alleyAt, denseAt, lotAt, mainD, outAt, plain, riverD, slopeAt, ward, weightAt, zoneAt } from './plan.ts';

const REGION: P[] = [[BOX[0] + 40, BOX[1] + 40], [BOX[2] - 40, BOX[1] + 40], [BOX[2] - 40, BOX[3] - 40], [BOX[0] + 40, BOX[3] - 40]];
const open = (): Site => ({
  center: [-700, 1500], weight, ground, plain, river: riverD, region: REGION, lines: LINES, split: () => CUTS.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), alley: alleyAt, wry: 7, debris: false, yards: false, fringe,
  pave: (x, z) => { const w = ward(x, z); return w === 'mill' ? T.road : w === 'rows' ? T.arms : w === 'old' && mainD(x, z) < 120 ? T.trade : 9999; }, cutLine: (_l, x, z) => weightAt(x, z) < .999 || riverD(x, z) < 7, trail: (x, z) => riverD(x, z) > 40 && outAt(x, z) > 60,
  zone: (x, z) => zoneAt(x, z, lotAt(x, z)), dense: denseAt, full: (x, z) => mainD(x, z) < 80 && outAt(x, z) < -60, wild: (x, z) => { const w = ward(x, z); return w === 'field' ? .26 : w === 'far' ? clamp(.45 + 2.4 * slopeAt(x, z)) : w === 'edge' ? .22 : clamp(.04 + .08 * wn(x, z, 380, 29)); }, turf: (x, z) => { const w = ward(x, z); return w === 'field' || w === 'far' ? .45 : w === 'edge' ? .3 : .03; }, ruin: () => 0, worn: () => .18, marks: () => 0, cars: 0, keepOut: (x, z) => riverD(x, z) < 18 || weightAt(x, z) < .985,
  sizes: { [Z.OldRes]: [1e9, 1.5e4], [Z.Industry]: [1e9, 3e4], [Z.Field]: [1e9, 2.8e4], [Z.Place]: [1e9, 1.8e4], [Z.Wild]: [1e9, 5e4] },
  farm: (x, z) => ward(x, z) === 'field' ? 'crop' : 'none', build, places, place: lotAt, lit: () => true,
});
const at = new Set<number>([...Object.values(T), 746, 752, 758, 764, 770, 776, 789, 792, 796, 803, 809, 826, 832, 844, 880, 900, 920, 936, ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const baihu: SiteDef = { id: 'baihu', siteKey: SITE, bounds: BOX, top: 70, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), smoke, open };
