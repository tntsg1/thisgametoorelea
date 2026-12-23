// 红河镇：沙化平地上散开的一群据点（302），矿主各占一座垃圾山（333），商会各占一块有围墙的驻地；西边是马蹄镇和联盟驻地，北边是鹿头山的旧阵地。
// 规划见 plan.ts 和 docs/cloud/红河镇-规划.md。
import { clamp, noise2 } from '../../../../shared/noise.ts';
import type { Ground } from '../../../../../contracts/world.ts';
import { cutBy, within, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { places } from './places.ts';
import { LAND, LINES, LOTS, SITE, T, bareAt, weightAt, zoneAt } from './plan.ts';
import { ground as town, plain as flat } from './terrain.ts';
import { NORTH, TOP, hillAt, hillGround, hillPatches, hillWeight } from './lutou.ts';

/** 北边山里只有鹿头山几处场地，没有街道和通用的楼 */
const hills = (_x: number, z: number) => z < NORTH, weight = (x: number, z: number) => hills(x, z) ? hillWeight(x, z) : weightAt(x, z), ground = (x: number, z: number, g: Ground) => hills(x, z) ? hillGround(x, z, g) : town(x, z, g), plain = (x: number, z: number) => hills(x, z) ? hillAt(x, z) : flat(x, z);

const open = (): Site => {
  const place = within([...LOTS.map(q => [q.id, q.p] as [string, P[]]), ...places.filter(p => p.id.startsWith('hh:') && p.poly).map(p => [p.id, p.poly!] as [string, P[]])]), region = LAND.map(([x, z]) => [x * 1.06, z * 1.06] as [number, number]);
  return {
    center: [0, 0], weight, ground, plain, keepOut: (x, z) => hills(x, z), region, lines: LINES, split: () => LINES.filter(l => l.id === 'r_east' || l.id === 'r_nan' || l.id === 'r_bei').reduce(cutBy, [{ p: region, e: region.map(() => 0) }]),
    zone: (x, z) => zoneAt(x, z, place(x, z)), dense: () => 0, wild: (x, z) => place(x, z) === 'chem' ? 0 : clamp(.12 + .3 * (1 - bareAt(x, z)) + .1 * noise2(x / 300, z / 300, 31)), turf: (x, z) => place(x, z) === 'chem' ? .02 : clamp(.25 + .4 * (1 - bareAt(x, z))),
    ruin: (x, z) => clamp(.62 + .2 * noise2(x / 200, z / 200, 32)), worn: () => .8, farm: () => 'none', places, place, lit: () => true,
  };
};
export const honghe: SiteDef = { id: 'honghe', siteKey: SITE, bounds: [-10400, TOP, 9400, 8400], top: 34, patches: hillPatches, changesAt: [...new Set([...Object.values(T), ...places.flatMap(p => p.changesAt)])].sort((a, b) => a - b), open };
