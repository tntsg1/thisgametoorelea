// 千柱之城塔桑：一千根图腾柱、丘顶的石台、绕柱的环路和红土院落（658、706–711、754、770、839、880）。规划和依据见 plan.ts。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { Z, cutBy, wn, type Site, type SiteDef } from '../../site.ts';
import { build, fringe } from './build.ts';
import { HUBS } from './hub.ts';
import { BOX, CUTS, HUB, LINES, POOLS, REGION, SITE, TERRACE, denseAt, lotAt, outAt, plain, polar, poolD, radius as RAD, shape, stoned, streetD, ward, weightAt, zoneAt } from './plan.ts';
import { STREETS } from './street.ts';
import { totems } from './totem.ts';

function ground(x: number, z: number, g: Ground): void {
  g.h = shape(x, z); const d = poolD(x, z); g.water = -Infinity; if (d < 6) for (const q of POOLS) if (Math.hypot(x - q.c[0], z - q.c[1]) < 80) g.water = q.y; if (d < 13) { g.veg = 0; g.surf = Surf.Gravel; g.surfW = 1; return; }
  const [r] = polar(x, z), o = outAt(x, z), n = wn(x, z, 60, 183) + .5 * wn(x, z, 19, 184), town = smooth(160, -80, o), hill = r < 440; const s = streetD(x, z), path = hill ? smooth(9, 3, s) : 0;
  g.veg = hill ? r < TERRACE + 8 ? 0 : clamp(.34 + .34 * n) * (1 - path) : mix(clamp(.55 + .3 * n), .03, town); const red = hill ? clamp(.72 - .5 * n) : clamp(.9 * town + .34 * (1 - town) * (n > .2 ? 1 : 0)); g.surf = red > .1 ? Surf.Dirt : Surf.Auto; g.surfW = red;
}
const open = (): Site => { const places = [...HUBS, ...totems(), ...STREETS]; return {
  center: HUB, weight: weightAt, ground, plain, lake: poolD, region: REGION, lines: LINES, split: () => CUTS.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), wry: 5, pave: () => 9999, cutLine: (l, x, z) => stoned(l.id) || weightAt(x, z) < .999,
  zone: (x, z) => zoneAt(x, z, lotAt(x, z)), dense: denseAt, wild: (x, z) => ward(x, z) === 'field' ? .3 : .06, turf: (x, z) => ward(x, z) === 'field' ? .4 : .05, ruin: () => 0, debris: false, yards: false, fringe, worn: () => .16, marks: () => 0, cars: 0, trail: (x, z) => outAt(x, z) > 60,
  sizes: { [Z.OldRes]: [1e9, 2.4e4], [Z.Field]: [1e9, 3.2e4], [Z.Place]: [1e9, 3e4], [Z.Wild]: [1e9, 3e4] }, farm: (x, z) => ward(x, z) === 'field' ? 'crop' : 'none', build, places,
  place: (x, z, m) => ward(x, z) === 'hill' && RAD(x, z) < 424 + m ? 'hill' : ward(x, z) === 'camp' ? 'camp' : poolD(x, z) < 15 + m ? 'pool' : lotAt(x, z, m), lit: () => true,
}; };
export const qianzhu: SiteDef = { id: 'qianzhu', siteKey: SITE, bounds: BOX, top: 72, changesAt: [], open };
