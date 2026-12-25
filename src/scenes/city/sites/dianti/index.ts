// 新太空电梯的海上基座（805–1074）。规划和依据见 plan.ts；空中的升降舱、同步轨道上的圆环、近地防御平台在 src/scenes/lift。
import { Surf } from '../../../../../contracts/world.ts';
import type { Place } from '../../kit.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { base } from './deck.ts';
import { ALL, BOX, DECK, SITE, T, keep, off, rise } from './plan.ts';

const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], HUGE: [number, number] = [4e6, 4e6], open = (p: Place): Place => ({ ...p, poly: [] }), DEEP = -1874;
export const dianti: SiteDef = { id: 'dianti', siteKey: SITE, bounds: BOX, top: 1590, changesAt: ALL,
  /* ground() 给的是建成以后的台面；还没填出来的章节，由这条地形改动把它按回海底 */ patches: [{ id: 'dianti:mount', siteKey: SITE, bounds: BOX, order: 40, changesAt: ALL, apply(x, z, ch, g) { const d = off(x, z, ch), w = off(x, z, T.run) < 0; if (d > 2060) { if (w) { g.h = DEEP; g.surf = Surf.Seabed; } return; } const h = rise(d, x, z), k = keep(d), b = w ? DEEP : g.h; g.h = Math.max(b, b + (h - b) * k); g.veg = 0; if (d < -84) { g.surf = Surf.Concrete; g.surfW = 1; } }, deck: (x, z) => off(x, z, T.run) < 0 ? DECK : undefined }],
  open: (): Site => ({ center: [0, 0], weight: (x, z) => off(x, z, T.run) < 0 ? 1 : 0, plain: () => DECK, ground(_x, _z, g) { g.h = DECK; g.water = -Infinity; g.veg = 0; g.surf = Surf.Concrete; g.surfW = 1; }, region, lines: [], split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: HUGE }, zone: () => Z.Wild, dense: () => 0, wild: () => 0, ruin: () => 0, worn: () => 0, places: [base].map(open), place: () => 'dt:base', lit: (_id, ch) => ch >= T.start }) };
