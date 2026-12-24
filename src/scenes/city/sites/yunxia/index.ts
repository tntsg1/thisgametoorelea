// 云下市：云间行省的旧都市，废墟里有母巢（267、655），第 658 章以后被联盟处理掉，后来建了定居点和特区（709、730、855）。
// 平面见 plan.ts，地面见 terrain.ts，手工场地见 places.ts。
import { clamp, noise2 } from '../../../../shared/noise.ts';
import { cutBy, within, type Site, type SiteDef } from '../../site.ts';
import { BOUNDS, BRIDGE, HIVE, HUBS, LINES, LOTS, RAIL, REGION, SITE, T, canalD, denseAt, heightAt, hiveAt, lakeD, riverD, weightAt, wildAt, zoneAt } from './plan.ts';
import { spread } from '../qingquan/paint.ts';
import { places } from './places.ts';
import { ground, plain } from './terrain.ts';

function open(): Site {
  const place = within(LOTS.map(q => [q.id, q.p])), on = (x: number) => x > BRIDGE.a[0] - 30 && x < BRIDGE.b[0] + 30;
  return {
    center: [HUBS.main[0], HUBS.main[1]], weight: weightAt, ground, plain, river: riverD, lake: lakeD, creek: canalD, region: REGION, lines: LINES, rail: RAIL,
    split: () => LINES.reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]), cutLine: (l, x) => l.id === 'e1' && on(x), keepOut: (x, z, m) => on(x) && Math.abs(z - (BRIDGE.a[1] + (x - BRIDGE.a[0]) / (BRIDGE.b[0] - BRIDGE.a[0]) * (BRIDGE.b[1] - BRIDGE.a[1]))) < 24 + Math.min(m, 10),
    zone: (x, z) => zoneAt(x, z, place(x, z)), dense: denseAt, wild: wildAt, belt: () => 5, height: heightAt, hive: hiveAt, hiveEnd: [T.cured, T.save],
    ruin: (x, z, w) => clamp(.34 + .28 * w + .2 * noise2(x / 700, z / 700, 91) + .25 * hiveAt(x, z), .1, 1), marks: (x, z) => clamp(.3 + .22 * noise2(x / 640, z / 640, 93)), turf: (x, z) => clamp(.6 * wildAt(x, z) + .25 - .5 * hiveAt(x, z)), worn: () => .62,
    farm: () => 'idle', places, place, lit: id => id === 'camp', over: (g, v) => spread(g, v, hiveAt, HIVE, 4300, [T.cured, T.save]),
  };
}
export const yunxia: SiteDef = { id: 'yunxia', siteKey: SITE, bounds: BOUNDS, top: 640, changesAt: [T.cured, T.save, T.open, T.zone], open };
