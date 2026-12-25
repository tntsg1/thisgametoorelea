// 莱山市：从十峰山下来进海涯行省的第一站。规划见 plan.ts，手工场地见 places.ts，地上的菌毯见 moss.ts，依据见 docs/cloud/资料-海涯行省.md。
import type { P } from '../../poly.ts';
import { Z, cutBy, within, type Site as Def, type SiteDef } from '../../site.ts';
import { M, Use, estateBlock, filled, oldBlock, urbanBlock, type Ctx } from '../../city.ts';
import { moss } from './moss.ts';
import { places as make } from './places.ts';
import { BOX, LAND, LINES, LOTS, SITE, STATIONS, T, denseAt, mid, outAt, riverD, weightAt, wildAt, zoneAt } from './plan.ts';
import { ground, plain } from './terrain.ts';

const at = within(LOTS.map(q => [q.id, q.p])), REGION = LAND.map(([x, z]): P => { const l = Math.hypot(x, z); return [x + x / l * 560, z + z / l * 560]; });
/** 荒了两百年的小城：菌液把墙脚泡软了，墙面发黑发绿；没有挨过大轰炸，塌得比海北市少 */
const build = (c: Ctx) => filled(() => {
  const { bl, r } = c; if (bl.use !== Use.Built || bl.z !== Z.Urban && bl.z !== Z.OldRes && bl.z !== Z.Estate) return false; if (bl.z === Z.Urban) urbanBlock(c); else if (bl.z === Z.Estate) estateBlock(c, mid(...bl.c) > .02); else oldBlock(c);
  for (const b of c.out) { b.green = Math.min(.34, b.green * .4 + r() * .14); b.soot = Math.max(b.soot, .3 + r() * .55); if (b.sty === 'curtain' || b.sty === 'curtainG') { b.sty = 'ribbon'; b.mat = 'concrete_worn'; } if (b.m !== M.House && r() < .3) b.keep = Math.min(b.keep, .35 + r() * .6); } return true;
});
const open = (): Def => { const places = make(); return {
  center: [90, 60], weight: weightAt, ground, plain, river: riverD, core: (x, z) => outAt(x, z) < 360 ? weightAt(x, z) : 0, region: REGION, lines: LINES, split: () => LINES.filter(l => !l.id?.startsWith('gaojia')).reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]),
  zone: (x, z) => zoneAt(x, z, at(x, z)), dense: denseAt, wild: wildAt, turf: () => .04, marks: () => .1, ruin: (x, z) => Math.min(.95, .5 + .4 * wildAt(x, z)), worn: () => .95, gloom: [T.veil, T.green], over: moss,
  height: (x, z, _b, r) => { const k = mid(x, z), u = r(), v = r(); return 11 + 16 * u + k * (14 + 58 * v * v); }, build, lit: id => STATIONS.some(q => 'ls:' + q[0] === id), trail: (x, z) => outAt(x, z) > 200, farm: () => 'none',
  sizes: { [Z.Urban]: [2.8e5, 1.5e4], [Z.OldRes]: [2.6e5, 1.2e4], [Z.Estate]: [3e5, 2.4e4], [Z.Industry]: [4e5, 4e4], [Z.Village]: [5e5, 2.4e4], [Z.Wild]: [2e6, 5e5], [Z.Place]: [2.8e5, 1.6e4] },
  places, place: at,
}; };
export const laishan: SiteDef = { id: 'laishan', siteKey: SITE, bounds: BOX, top: 78, changesAt: [T.veil, 603, 605, 607, T.purge, T.north, 760, 761, 762, 763, T.south, 766, 768, 770, T.held, 773, 790, 800, 810, 820, T.green], open };
