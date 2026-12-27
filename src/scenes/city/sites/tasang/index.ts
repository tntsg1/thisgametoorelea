// 塔桑河上的旧河堤（778 炸开）和新大坝（848 起），两岸是贵族的庄园、抵抗军的高地、安置村和水渠。规划和依据见 plan.ts，资料见 docs/cloud/资料-婆罗行省.md。
import type { P } from '../../poly.ts';
import { Z, cutBy, wn, type Site, type SiteDef } from '../../site.ts';
import { DAM_PLACES } from './dam.ts';
import { ground, works } from './land.ts';
import { BOX, CUTS, LINES, SITE, T, canalAt, clamp, hillAt, lotAt, plain, riverD, weightAt, zoneAt } from './plan.ts';
import { SHORE_PLACES } from './shore.ts';

const REGION: P[] = [[BOX[0] + 30, BOX[1] + 30], [BOX[2] - 30, BOX[1] + 30], [BOX[2] - 30, BOX[3] - 30], [BOX[0] + 30, BOX[3] - 30]], places = [...DAM_PLACES, ...SHORE_PLACES];
const open = (): Site => ({
  center: [257, 700], weight: weightAt, ground, plain, river: riverD, region: REGION, lines: LINES, split: () => CUTS.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), wry: 5, debris: false, yards: false, marks: () => 0, cars: 0, ruin: () => 0, worn: () => .2,
  pave: (_x, _z) => 9999, cutLine: (_l, x, z) => weightAt(x, z) < .999 || riverD(x, z) < 26 || canalAt(x, z, 9999) < 3, trail: (x, z) => riverD(x, z) > 90 && hillAt(x, z) < 1, zone: zoneAt, dense: () => .2, wild: (x, z) => zoneAt(x, z) === Z.Field ? .3 : clamp(.42 + .3 * wn(x, z, 420, 41)), turf: () => .5, keepOut: (x, z) => riverD(x, z) < 90 || canalAt(x, z, 9999) < 14 || weightAt(x, z) < .985,
  sizes: { [Z.Field]: [1e9, 3.6e4], [Z.Place]: [1e9, 1.8e4], [Z.Wild]: [1e9, 5e4] }, farm: (x, z) => zoneAt(x, z) === Z.Field ? 'crop' : 'none', build: () => true, places, place: lotAt, lit: () => true,
});
const at = new Set<number>([...Object.values(T), ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const tasang: SiteDef = { id: 'tasang', siteKey: SITE, bounds: BOX, top: 60, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), patches: [works], open };
