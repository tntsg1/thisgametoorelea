// 永夜港：南方军团在福尔斯湾北岸的殖民港（817）→ 停满军舰和水上飞机（883）→ 广播站前的僵持和封城（893–897）→ 联盟登陆（930–932）→ 前进基地（933 起）。规划和依据见 plan.ts，资料见 docs/cloud/资料-大荒漠.md。
import { Z, wn, type Site, type SiteDef } from '../../site.ts';
import { clamp } from '../../../../shared/noise.ts';
import { build, fringe } from './build.ts';
import { ground, weight } from './land.ts';
import { places, smoke } from './places.ts';
import { BOX, LINES, REGION, SITE, T, alleyAt, cells, denseAt, dry, lotAt, outAt, plain, ward, weightAt, zoneAt } from './plan.ts';

const open = (): Site => ({
  center: [-600, 200], weight, ground, plain, lake: dry, region: REGION, lines: LINES, split: cells, alley: alleyAt, parcel: (x, z) => ward(x, z) === 'gang' ? 9e4 : undefined, wry: 7, debris: false, yards: false, fringe,
  pave: (x, z) => { const w = ward(x, z); return w === 'hei' || w === 'peng' || w === 'field' || w === 'tian' || w === 'none' ? 9999 : T.town; }, cutLine: (_l, x, z) => weightAt(x, z) < .999 || dry(x, z) < 6 || lotAt(x, z)?.startsWith('fan') === true, trail: (x, z) => dry(x, z) > 60 && outAt(x, z) > 60,
  zone: (x, z) => zoneAt(x, z, lotAt(x, z)), dense: denseAt, wild: (x, z) => { const w = ward(x, z); return w === 'field' ? .22 : w === 'tian' ? .3 : w === 'zhai' ? .6 : w === 'wei' || w === 'wei2' ? .34 : clamp(.04 + .07 * wn(x, z, 380, 29)); }, turf: (x, z) => { const w = ward(x, z); return w === 'wei2' || w === 'zhai' ? .7 : w === 'wei' ? .45 : w === 'field' ? .1 : w === 'tian' ? .4 : .02; }, ruin: () => 0, worn: () => .16, marks: () => 0, cars: 0, keepOut: (x, z) => dry(x, z) < 20 || weightAt(x, z) < .985,
  sizes: { [Z.OldRes]: [1e9, 1.5e4], [Z.Village]: [1e9, 3.2e4], [Z.Estate]: [1e9, 2.4e4], [Z.Industry]: [1e9, 4e4], [Z.Field]: [1e9, 3.2e4], [Z.Place]: [1e9, 1.8e4], [Z.Wild]: [1e9, 4e4] },
  farm: (x, z) => ward(x, z) === 'tian' ? 'crop' : 'none', full: (x, z) => { const w = ward(x, z); return w === 'hei' || w === 'peng'; }, build, places, place: lotAt, lit: (_id, ch) => ch < T.land || ch >= T.base,
});
const at = new Set<number>([...Object.values(T), 898, 931, 937, 941, 950, 958, 964, 970, 976, ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const yongye: SiteDef = { id: 'yongye', siteKey: SITE, bounds: BOX, top: 130, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), smoke, open };
