// 天都和天宫：西岚帝国的都城（697 起）→ 城破起火（832）→ 婆罗国的首都（839 起）→ 天宫砸下来（880）→ 挨炸（899）。规划和依据见 plan.ts，资料见 docs/cloud/资料-婆罗行省.md。
import { Z, cutBy, wn, type Site, type SiteDef } from '../../site.ts';
import { clamp } from '../../../../shared/noise.ts';
import { build, fringe } from './build.ts';
import { ground, patches, weight } from './land.ts';
import { places, smoke } from './places.ts';
import { BOX, CUTS, HUB, LINES, REGION, SITE, T, alleyAt, denseAt, lotAt, mainD, outAt, plain, riverD, wallAt, ward, weightAt, zoneAt } from './plan.ts';

const open = (): Site => ({
  center: HUB, weight, ground, plain, river: riverD, region: REGION, lines: LINES, split: () => CUTS.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), alley: alleyAt, parcel: (x, z) => lotAt(x, z) === 'port' ? 9e4 : undefined, wry: 7, debris: false, yards: false, fringe,
  pave: (x, z) => ward(x, z) === 'court' ? 0 : 9999, cutLine: (l, x, z) => weightAt(x, z) < .999 || riverD(x, z) < 7 || Math.abs(wallAt(x, z)) < 9 && !/^(west|north|east|south|out)/.test(l.id ?? ''), trail: (x, z) => riverD(x, z) > 40 && outAt(x, z) > 60,
  zone: (x, z) => zoneAt(x, z, lotAt(x, z)), dense: denseAt, wild: (x, z) => { const w = ward(x, z); return w === 'field' ? .28 : w === 'edge' ? .2 : clamp(.05 + .08 * wn(x, z, 380, 29)); }, turf: (x, z) => ward(x, z) === 'field' ? .4 : .03, ruin: () => 0, full: (x, z) => mainD(x, z) < 90 && wallAt(x, z) < -40, worn: () => .2, marks: () => 0, cars: 0, keepOut: (x, z) => riverD(x, z) < 20 || weightAt(x, z) < .985,
  sizes: { [Z.OldRes]: [1e9, 1.5e4], [Z.Field]: [1e9, 3.2e4], [Z.Place]: [1e9, 1.8e4], [Z.Wild]: [1e9, 4e4] },
  farm: (x, z) => ward(x, z) === 'field' ? 'crop' : 'none', build, places, place: lotAt, lit: () => true,
});
const at = new Set<number>([...Object.values(T), 845, 848, 852, 858, 888, 893, 905, 908, 911, 920, 930, ...patches.flatMap(p => p.changesAt ?? []), ...smoke.flatMap(f => [f.from, f.to]), ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const tiandu: SiteDef = { id: 'tiandu', siteKey: SITE, bounds: BOX, top: 90, changesAt: [...at].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), patches, smoke, open };
