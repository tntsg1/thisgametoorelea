// 垃圾城：几十万拾荒者的城（255、390、549）。环形议会厅在正中，旧县城围着它，东边是工厂区和车厢楼，其余是窝棚；城外三座垃圾山；西北九公里外是废弃的研究所小镇（390）。
// 规划见 plan.ts 和 docs/cloud/垃圾城-规划.md。
import { clamp, noise2 } from '../../../../shared/noise.ts';
import { Z, cutBy, within, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { build, fringe } from './build.ts';
import { places } from './places.ts';
import { smoke } from './works.ts';
import { BOX, LAB, LAND, LINES, LOTS, RING, SITE, T, bareAt, denseAt, drawn, slices, wallAt, ward, zoneAt } from './plan.ts';
import { ground, isLab, patches, plain, weight } from './terrain.ts';

const REGION = LAND.map(([x, z]) => { const l = Math.hypot(x, z); return [x + x / l * 620, z + z / l * 620] as P; }), place = within(LOTS.map(q => [q.id, q.p]));
const open = (): Site => ({
  center: [RING.x, RING.z], weight, ground, plain, region: REGION, lines: drawn(), split: () => slices().reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]),
  zone: (x, z) => zoneAt(x, z, place(x, z)), dense: denseAt, wild: (x, z) => wallAt(x, z) < 0 ? 0 : clamp(.3 * (1 - bareAt(x, z)) + .1 * noise2(x / 260, z / 260, 31)), turf: (x, z) => ward(x, z) === 'garden' ? .3 : wallAt(x, z) < 0 ? .03 : .4 * (1 - bareAt(x, z)),
  ruin: () => 0, debris: false, fringe, worn: () => .13, marks: () => .15, keepOut: (x, z, m) => isLab(x, z) || Math.abs(wallAt(x, z)) < 14 + Math.min(m, 12) || wallAt(x, z) >= 0,
  sizes: { [Z.OldRes]: [1e9, 1.7e4], [Z.Industry]: [1e9, 3.4e4], [Z.Field]: [1e9, 1.3e4], [Z.Place]: [1e9, 1.7e4], [Z.Wild]: [1e9, 4e5] },
  farm: (x, z) => ward(x, z) === 'garden' ? 'crop' : 'none', build, places, place, lit: () => true,
});
const at = new Set<number>([...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]); void T; void LAB;
export const laji: SiteDef = { id: 'laji', siteKey: SITE, bounds: [-8700, -6400, BOX[2], BOX[3]], top: 52, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), patches, smoke, open };
