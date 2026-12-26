import type { P } from '../../poly.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { E, LINES, SITE, T, eras, ground, plain, weight } from './plan.ts';
import { belt, gates, lines, tracks } from './ring.ts';
import { ammo, camp, core, guns, motor, water } from './yards.ts';

const places = [tracks, belt, lines, gates, guns, water, ammo, motor, camp, core], none = () => 0, region: P[] = [[-3100, -3100], [3100, -3100], [3100, 3100], [-3100, 3100]];
export const haojiao: SiteDef = {
  id: 'haojiao', siteKey: SITE, bounds: [-E, -E, E, E], top: 60, changesAt: [T.open, T.siege, T.left, T.sand], patches: [eras],
  open: (): Site => ({
    center: [0, 0], weight, ground: (x, z, g) => ground(x, z, g, T.open), plain, region, lines: LINES, zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] },
    dense: none, wild: () => .06, ruin: none, worn: none, marks: () => .5, cars: 0, farm: () => 'none', places, lit: (_id, ch) => ch >= T.open && ch < T.left,
  }),
};
