// 雄狮城：狮州首府，一百万人。天王军的后方（827）→ 二十万人驻防（857）→ 城门被踹开（861）、南城被烧（862）→ 军团占着（863–955）→ 慢慢盖回来。规划和依据见 plan.ts，资料见 docs/cloud/资料-婆罗行省.md。
import { Z, cutBy, wn, type Site, type SiteDef } from '../../site.ts';
import { clamp } from '../../../../shared/noise.ts';
import { build, fringe } from './build.ts';
import { ground, patches, weight } from './land.ts';
import { places, smoke } from './places.ts';
import { BOX, CUTS, HUB, LINES, REGION, SITE, T, alleyAt, burntAt, denseAt, lotAt, mainD, outAt, onBridge, plain, railD, riverD, tilled, wallAt, ward, weightAt, zoneAt } from './plan.ts';

const open = (): Site => ({
  center: HUB, weight, ground, plain, river: riverD, region: REGION, lines: LINES, split: () => CUTS.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), alley: alleyAt, wry: 6, debris: false, yards: false, fringe,
  pave: (x, z) => ward(x, z) === 'grand' ? 0 : 9999, cutLine: (l, x, z) => weightAt(x, z) < .999 || riverD(x, z) < 6 || onBridge(x, z) || Math.abs(wallAt(x, z)) < 8 && !/^(spine|x3|xw|a1|out)/.test(l.id ?? ''), trail: (x, z, id) => !/^(out|yard|manor)/.test(id ?? '') && riverD(x, z) > 40 && outAt(x, z) > 60 && railD(x, z) > 30,
  scorch: { from: T.fire, to: 885, at: burntAt }, zone: (x, z) => zoneAt(x, z, lotAt(x, z)), dense: denseAt, wild: (x, z) => { const w = ward(x, z); return w === 'field' ? .28 : w === 'edge' ? .2 : w === 'grand' ? .62 : clamp(.05 + .08 * wn(x, z, 380, 29)); }, turf: (x, z) => { const w = ward(x, z); return w === 'field' ? .4 : w === 'grand' ? .96 : .03; }, ruin: () => 0, full: (x, z) => mainD(x, z) < 90 && wallAt(x, z) < -40 && ward(x, z) !== 'grand', worn: () => .2, marks: () => 0, cars: 0, keepOut: (x, z) => riverD(x, z) < 20 || railD(x, z) < 16 || weightAt(x, z) < .985,
  sizes: { [Z.OldRes]: [1e9, 1.5e4], [Z.Field]: [1e9, 3.2e4], [Z.Place]: [1e9, 1.8e4], [Z.Wild]: [1e9, 4e4] },
  farm: (x, z) => ward(x, z) === 'field' && tilled(x, z) ? 'crop' : 'none', build, places, place: lotAt, lit: (_id, ch) => ch < T.fire || ch >= T.mend,
});
const at = new Set<number>([...Object.values(T), 885, 870, 875, 882, 890, 898, 908, 918, 928, 940, 948, 975, 985, 1020, 1040, ...patches.flatMap(p => p.changesAt ?? []), ...smoke.flatMap(f => [f.from, f.to]), ...places.flatMap(p => p.changesAt), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const shizhou: SiteDef = { id: 'shizhou', siteKey: SITE, bounds: BOX, top: 90, changesAt: [...at].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), patches, smoke, open };
