import type { Place } from '../../kit.ts';
import type { P } from '../../poly.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { dress } from './dress.ts';
import { E, LINES, SITE, T, eras, ground, plain, weight } from './plan.ts';
import { belt, gates, lines, tracks } from './ring.ts';
import { ammo, camp, core, guns, motor, water } from './yards.ts';

/** 远看一个像素两百多米时引擎会把地块整片涂成水泥灰；基地大半是空地，不涂 */ const bare = (p: Place): Place => ({ ...p, poly: [] }), places = [tracks, belt, lines, gates, guns, water, ammo, motor, camp, core, dress].map(bare), none = () => 0, region: P[] = [[-3100, -3100], [3100, -3100], [3100, 3100], [-3100, 3100]];
export const haojiao: SiteDef = {
  id: 'haojiao', siteKey: SITE, bounds: [-E, -E, E, E], top: 60, changesAt: [T.open, T.siege, T.left, T.sand], patches: [eras],
  open: (): Site => ({
    center: [0, 0], weight, ground: (x, z, g) => ground(x, z, g, T.open), plain, region, lines: LINES, zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] },
    dense: none, wild: () => .06, ruin: none, worn: none, marks: () => .5, cars: 0, farm: () => 'none', places, lit: (_id, ch) => ch >= T.open && ch < T.left,
  }),
};
