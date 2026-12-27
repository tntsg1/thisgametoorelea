// 里德布尔县和日出湖：雄狮城西南十五公里的丘陵和田地。天王之乱（827）→ 十万守军挖战壕（857–859）→ 湖西丢了（860）、县城丢了（861）→ 翻在旷野里的装甲列车（864）→ 田慢慢种回来（885 以后）。规划和依据见 plan.ts，资料见 docs/cloud/资料-婆罗行省.md。
import { clamp } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { Z, cutBy, wn, type Site, type SiteDef } from '../../site.ts';
import { build, fringe } from './build.ts';
import { ground, patches, weight } from './land.ts';
import { places, smoke } from './places.ts';
import { BOX, CUTS, LINES, SITE, T, alleyAt, creekD, daD, denseAt, lakeD, lotAt, outAt, plain, railD, riverD, shelled, slopeAt, ward, weightAt, zoneAt } from './plan.ts';

const REGION: P[] = [[BOX[0] + 40, BOX[1] + 40], [BOX[2] - 40, BOX[1] + 40], [BOX[2] - 40, BOX[3] - 40], [BOX[0] + 40, BOX[3] - 40]];
const wet = (x: number, z: number): number => Math.min(lakeD(x, z), riverD(x, z)), burnt = (x: number, z: number): number => shelled(x, z) * .95;
const open = (): Site => ({
  center: [3200, 0], weight, ground, plain, lake: lakeD, river: riverD, creek: creekD, region: REGION, lines: LINES, split: () => CUTS.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), alley: alleyAt, wry: 7, debris: false, yards: false, fringe,
  pave: () => 9999, cutLine: (_l, x, z) => weightAt(x, z) < .999 || wet(x, z) < 4, trail: () => false, scorch: { from: T.west, to: T.crop, at: burnt },
  zone: (x, z) => zoneAt(x, z, lotAt(x, z)), dense: denseAt, full: (x, z) => daD(x, z) < 60 && outAt(x, z) < -40, wild: (x, z) => { const w = ward(x, z); return w === 'wood' ? .95 : w === 'field' ? .2 : w === 'edge' ? .3 : w === 'town' ? clamp(.34 + .2 * wn(x, z, 260, 47)) : clamp(.3 + 1.6 * slopeAt(x, z)); }, turf: (x, z) => { const w = ward(x, z); return w === 'field' ? .4 : w === 'town' ? .2 : w === 'edge' ? .4 : .55; },
  ruin: () => 0, worn: () => .2, marks: () => 0, cars: 0, keepOut: (x, z) => wet(x, z) < 10 || creekD(x, z) < 4 || railD(x, z) < 14 || weightAt(x, z) < .985,
  sizes: { [Z.OldRes]: [1e9, 1.5e4], [Z.Field]: [1e9, 3e4], [Z.Place]: [1e9, 1.8e4], [Z.Wild]: [1e9, 5e4] },
  farm: (x, z, ch) => ward(x, z) !== 'field' ? 'none' : ch >= T.dig && ch < T.crop && (shelled(x, z) > .24 || wn(x, z, 340, 48) > .1) ? 'idle' : 'crop', build, places, place: lotAt, lit: (_id, ch) => ch < T.west || ch >= T.mend,
});
const at = new Set<number>([...Object.values(T), 885, 895, 905, 915, 925, 935, 945, ...patches.flatMap(p => p.changesAt ?? []), ...smoke.flatMap(f => [f.from, f.to]), ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const lidebuer: SiteDef = { id: 'lidebuer', siteKey: SITE, bounds: BOX, top: 60, changesAt: [...at].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), patches, smoke, open };
