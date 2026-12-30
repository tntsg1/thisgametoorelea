import type { Fire } from '../../fx.ts';
import type { Place } from '../../kit.ts';
import type { P } from '../../poly.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { camp, strip, ways } from './camp.ts';
import { gap, slides } from './gap.ts';
import { highway, ruins } from './outer.ts';
import { cave, pit } from './pit.ts';
import { E, P0, SITE, T, eras, floorY, ground, weight } from './plan.ts';

/** 远看一个像素两百多米时引擎会把地块整片涂成水泥灰；这里的地块都是荒地，不涂 */ const bare = (p: Place): Place => ({ ...p, poly: [] }), places = [slides, ruins, highway, ways, gap, camp, strip, cave, pit].map(bare), none = () => 0, region: P[] = [[-E, -E], [E, -E], [E, E], [-E, E]];
/** 营地烧着的车和油料：核爆以后的头几章 */ const smoke: Fire[] = [{ at: [[-188, 3390, 240, 1.2], [70, 3300, 170, .8], [-60, 3260, 150, .7]], from: T.blast, to: 449, black: true, R: 9 }];
export const shiluo: SiteDef = {
  id: 'shiluo', siteKey: SITE, bounds: [-E, -E, E, E], top: 130, changesAt: [...new Set(places.flatMap(p => p.changesAt))].sort((a, b) => a - b), patches: [eras], smoke,
  open: (): Site => ({
    center: [0, 0], weight, ground: (x, z, g) => ground(x, z, g, T.dig), plain: (x, z) => { const r = Math.hypot(x, z); return r < 9500 ? floorY(r) : P0; }, region, lines: [], zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] },
    dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .4, farm: () => 'none', places, lit: (_id, ch) => ch >= T.dig && ch < T.left,
  }),
};
