import type { Fire } from '../../fx.ts';
import type { P } from '../../poly.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { camp, strip, ways } from './camp.ts';
import { gap, slides } from './gap.ts';
import { highway, ruins } from './outer.ts';
import { cave, pit } from './pit.ts';
import { C0, E, P0, SITE, T, eras, ground, smooth, weight } from './plan.ts';

const places = [slides, ruins, highway, ways, gap, camp, strip, cave, pit], none = () => 0, region: P[] = [[-E, -E], [E, -E], [E, E], [-E, E]];
/** 营地烧着的车和油料：核爆以后的头几章 */ const smoke: Fire[] = [{ at: [[-188, 3390, 240, 1.2], [70, 3300, 170, .8], [-60, 3260, 150, .7]], from: T.blast, to: 449, black: true, R: 9 }];
export const shiluo: SiteDef = {
  id: 'shiluo', siteKey: SITE, bounds: [-E, -E, E, E], top: 130, changesAt: [...new Set(places.flatMap(p => p.changesAt))].sort((a, b) => a - b), patches: [eras], smoke,
  open: (): Site => ({
    center: [0, 0], weight, ground: (x, z, g) => ground(x, z, g, T.dig), plain: (x, z) => C0 + (P0 - C0) * smooth(3000, 8600, Math.hypot(x, z)), region, lines: [], zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] },
    dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .4, farm: () => 'none', places, lit: (_id, ch) => ch >= T.dig && ch < T.left,
  }),
};
