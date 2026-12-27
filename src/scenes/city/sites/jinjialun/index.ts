// 金加仑港：帝国的东海岸大港（658）→ 联盟登陆（696）→ 巷战（699–708）→ 停火以后重建（709 起）→ 工厂、铁路、地铁、廉租楼（770）→ 婆罗海上最亮的城（934）→ 高楼和汽车（1032）。
// 规划见 plan.ts，资料见 docs/cloud/资料-婆罗行省.md。
import { Z, cutBy, wn, within, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { build, fringe } from './build.ts';
import { clamp } from '../../../../shared/noise.ts';
import { ground, plain, weight } from './land.ts';
import { places } from './places.ts';
import { BOX, LINES, LOTS, REACH, RENEW, SITE, T, alleyAt, denseAt, dry, outAt, renewAt, ward, zoneAt } from './plan.ts';

const place = within(LOTS), REGION: P[] = REACH.map(([x, z]): P => { const l = Math.hypot(x, z + 4000); return [x + x / l * 700, z + (z + 4000) / l * 700]; });
const open = (): Site => ({
  center: [0, -1000], weight, ground, plain, lake: dry, region: REGION, lines: LINES, split: () => [...LINES.filter(l => l.closed), ...LINES.filter(l => !l.closed && !/^[st]\d/.test(l.id)), ...LINES.filter(l => /^s\d/.test(l.id)), ...LINES.filter(l => /^t\d/.test(l.id))].reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), alley: alleyAt, pave: renewAt, wry: 7,
  zone: (x, z) => zoneAt(x, z, place(x, z)), dense: denseAt, wild: (x, z) => ward(x, z) === 'field' ? .3 : ward(x, z) === 'edge' ? .22 : clamp(.08 + .12 * wn(x, z, 380, 29)), turf: (x, z) => ward(x, z) === 'field' ? .4 : .04, ruin: () => 0, debris: false, fringe, worn: () => .13, marks: () => .3, cars: 0, keepOut: (x, z) => dry(x, z) < 24 || outAt(x, z) > 1300,
  sizes: { [Z.OldRes]: [1e9, 1.3e4], [Z.Estate]: [1e9, 3.6e4], [Z.Industry]: [1e9, 3.6e4], [Z.Field]: [1e9, 3.2e4], [Z.Place]: [1e9, 1.8e4], [Z.Wild]: [1e9, 4e5] },
  farm: (x, z) => ward(x, z) === 'field' ? 'crop' : 'none', build, places, place, lit: () => true,
});
const at = new Set<number>([...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined), ...RENEW, T.city]);
export const jinjialun: SiteDef = { id: 'jinjialun', siteKey: SITE, bounds: BOX, top: 96, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), open };
