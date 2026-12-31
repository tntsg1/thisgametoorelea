// 拉文卡工业区：战前的沿海冶炼区（推测）→ 南方军团第一大工业区（到 943）→ 围城和轰炸（944）→ 联盟接管（945 起）→ 港口装吊车（948–950）→ 遍地工地（961）→ 太空材料（1043 起）。规划和依据见 plan.ts，资料见 docs/cloud/资料-大荒漠.md。
import { Z, wn, type Site, type SiteDef } from '../../site.ts';
import { clamp } from '../../../../shared/noise.ts';
import { STEPS, build, fringe } from './build.ts';
import { ground, weight } from './land.ts';
import { places, smoke } from './places.ts';
import { BOX, REGION, SITE, T, cells, denseAt, dry, linesOf, lotAt, outAt, plain, railD, riv, sea, ward, weightAt, zoneAt } from './plan.ts';

const open = (): Site => ({
  center: [-600, -400], weight, ground, plain, lake: sea, river: riv, region: REGION, lines: linesOf(), split: cells, wry: 5, debris: false, yards: false, fringe,
  parcel: (x, z) => ward(x, z) === 'gang' ? 9e4 : undefined, pave: (x, z) => { const k = ward(x, z); return k === 'field' || k === 'tian' || k === 'none' ? 9999 : k === 'gong' ? T.site : T.town; }, cutLine: (_l, x, z) => weightAt(x, z) < .999 || sea(x, z) < 6, trail: (x, z) => dry(x, z) > 60 && outAt(x, z) > 300,
  zone: (x, z) => zoneAt(x, z, lotAt(x, z)), dense: denseAt, wild: (x, z) => { const k = ward(x, z); return k === 'zhi' ? .62 : k === 'jiu' ? .24 : k === 'tian' ? .3 : k === 'field' ? .06 : clamp(.03 + .05 * wn(x, z, 380, 29)); }, turf: (x, z) => { const k = ward(x, z); return k === 'zhi' ? .8 : k === 'jiu' ? .2 : k === 'tian' ? .4 : .01; }, ruin: () => 0, worn: () => .16, marks: () => 0, cars: 0, keepOut: (x, z, m) => dry(x, z) < 20 || weightAt(x, z) < .985 || railD(x, z) < 13 + m,
  sizes: { [Z.OldRes]: [1e9, 1.5e4], [Z.Village]: [1e9, 3.2e4], [Z.Estate]: [1e9, 2.4e4], [Z.Industry]: [1e9, 4e4], [Z.Field]: [1e9, 6e4], [Z.Place]: [1e9, 1.8e4], [Z.Wild]: [1e9, 9e4] },
  farm: (x, z) => ward(x, z) === 'tian' ? 'crop' : 'none', build, places, place: lotAt, lit: (_id, ch) => ch < T.siege || ch >= T.ours,
});
const at = new Set<number>([...Object.values(T), ...STEPS, ...places.flatMap(p => p.changesAt)]);
export const lawenka: SiteDef = { id: 'lawenka', siteKey: SITE, bounds: BOX, top: 700, changesAt: [...at].filter(c => c > 1).sort((a, b) => a - b), smoke, open };
