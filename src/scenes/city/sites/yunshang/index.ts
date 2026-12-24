// 云上市：战前三大都市圈之一的核心（145、448），如今是一片大废墟，有变种黏菌、很难根除（267）。一条通海的大江从城里穿过，周围是富裕的聚居地（363、412）。
// 规划见 plan.ts 和 docs/cloud/云上市-规划.md；地面在 terrain.ts，各片的楼在 build.ts。
import { clamp } from '../../../../shared/noise.ts';
import { RoadCls, Z, cutBy, wn, type Site, type SiteDef } from '../../site.ts';
import { build, ruinAt } from './build.ts';
import { places } from './places.ts';
import { BOUNDS, LINES, NOROAD, RAIL, REGION, SITE, T, creekD, denseAt, farmAt, heightAt, hiveAt, lakeD, mainD, placeAt, railD, riverD, slices, weightAt, wildAt, zoneAt } from './plan.ts';
import { ground, patches, plain } from './terrain.ts';

const open = (): Site => ({
  center: [600, 200], weight: weightAt, ground, plain, river: riverD, creek: creekD, lake: lakeD, region: REGION, lines: LINES, rail: RAIL, split: () => slices().reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]),
  // 干道不过江：过江的只有断了的大桥和淹掉的隧道
  cutLine: (l, x, z) => l.cls !== RoadCls.Exp && mainD(x, z) < 30, keepOut: (x, z, m) => railD(x, z) < 13 + Math.min(m, 20) || m >= 40 && NOROAD.some(q => Math.hypot(x - q[0], z - q[1]) < q[2]),
  zone: (x, z) => zoneAt(x, z, placeAt(x, z)), dense: denseAt, wild: wildAt, turf: (x, z) => clamp(wildAt(x, z) + .2 + .3 * wn(x, z, 240, 51)), belt: (x, z) => denseAt(x, z) > .02 ? 5 : 6, height: (x, z, _b, r) => heightAt(x, z, r), ruin: ruinAt, hive: hiveAt, marks: (x, z) => clamp(.32 + .2 * wn(x, z, 520, 52)),
  // 城外的旧路多半长满了草，只剩窄窄一条
  trail: (x, z, id) => !/^[wsn]_t/.test(id ?? '') && denseAt(x, z) < .35 + .2 * wn(x, z, 210, 53),
  sizes: { [Z.Core]: [9e5, 6.2e4], [Z.Mega4]: [8e5, 4.6e4], [Z.Urban]: [8.5e5, 3.6e4], [Z.OldRes]: [6e5, 1.7e4], [Z.Estate]: [1e6, 5.6e4], [Z.Industry]: [1.5e6, 1.15e5], [Z.Unfinished]: [1e6, 7e4], [Z.Village]: [1.2e6, 3e4], [Z.Field]: [1.3e6, 4.4e4] },
  farm: (x, z) => farmAt(x, z) < 1 ? 'crop' : 'idle', build, places, place: placeAt, lit: () => true,
});
const at = new Set<number>([T.clean, ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const yunshang: SiteDef = { id: 'yunshang', siteKey: SITE, bounds: BOUNDS, top: 640, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), patches, open };
