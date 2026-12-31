// 永东市：云间行省西部的死城（260、363、364、415、437、632）。楼大体都在，一个活人也没有；黏菌的母巢在地下，装成幸存者设埋伏。
// 规划见 plan.ts 和 docs/cloud/永东市-规划.md。开拓者号的履带印是单独一层地形改动（terrain.ts 的 trackPatch），从城南边一直压到城外几十公里。
import { clamp } from '../../../../shared/noise.ts';
import { Z, cutBy, within, wn, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { build, ruinAt } from './build.ts';
import { BOX, LAND, LINES, LOTS, RAILS, SITE, denseAt, hiveAt, outAt, railAt, slices, REACH, trackAt, turfAt, weightAt, wildAt, zoneAt } from './plan.ts';
import { fringe } from './curb.ts';
import { places } from './places.ts';
import { creekD, ground, lakeD, plain, riverD, trackPatch } from './terrain.ts';

const place = within(LOTS.map(q => [q.id, q.p])), REGION = LAND.map(([x, z]): P => { const l = Math.hypot(x, z); return [x + x / l * 620, z + z / l * 620]; });
const open = (): Site => ({
  center: [200, -700], weight: weightAt, ground, plain, river: riverD, creek: creekD, lake: lakeD, core: (x, z) => outAt(x, z) < 500 ? weightAt(x, z) : 0, region: REGION, lines: LINES, rail: RAILS, split: () => slices().reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]),
  zone: (x, z) => zoneAt(x, z, place(x, z)), dense: denseAt, wild: wildAt, turf: turfAt, marks: (x, z) => clamp(.34 + .24 * wn(x, z, 520, 64)), ruin: ruinAt, worn: (x, z) => clamp(.4 + .3 * wildAt(x, z)), hive: hiveAt,
  keepOut: (x, z, m) => railAt(x, z) < 11 + Math.min(m, 14) || trackAt(x, z) < REACH + 6 + Math.min(m, 12),
  sizes: { [Z.Urban]: [3.4e5, 1.7e4], [Z.OldRes]: [3e5, 1.3e4], [Z.Estate]: [4e5, 3.6e4], [Z.Unfinished]: [4e5, 3.6e4], [Z.Industry]: [5e5, 6e4], [Z.Village]: [6e5, 2.8e4], [Z.Field]: [1.6e6, 2.6e5], [Z.Wild]: [2.4e6, 6e5], [Z.Place]: [3.4e5, 1.7e4] },
  trail: (x, z, id) => id !== 'gaosu' && id !== 'lianjie' && denseAt(x, z) < .5 + .16 * wn(x, z, 210, 47), farm: () => 'none' /* 荒田由 terrain.ts 的 fields 画在地形里 */, build, fringe, places, place, lit: () => false,
});
const at = new Set<number>(places.flatMap(p => p.changesAt));
export const yongdong: SiteDef = { id: 'yongdong', siteKey: SITE, bounds: BOX, top: 180, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), patches: [trackPatch], open };
