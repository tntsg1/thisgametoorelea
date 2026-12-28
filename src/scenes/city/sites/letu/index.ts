// 13 号避难所“乐土”的地面：废弃大楼里的入口、门口的分拣线和军营、三道防线、第一二道之间的空间站残骸。规划和依据见 plan.ts，资料见 docs/cloud/资料-大荒漠.md，地下见 src/vaults/ws/v13.ts。
import { Surf } from '../../../../../contracts/world.ts';
import type { Fire } from '../../fx.ts';
import type { SiteDef } from '../../site.ts';
import { small } from '../_small/frame.ts';
import { block, door } from './door.ts';
import { line1, line2, line3 } from './lines.ts';
import { E, GAP, SITE, T, clamp, hypotD, inPlot, pits, plain, smooth, trod, wn } from './plan.ts';
import { field, streets, wrecks } from './war.ts';
import { camp, gate, north, recycle, roads } from './yards.ts';

const { cos, sin } = Math, at = (g: number, r: number, s = 0): [number, number] => { const a = GAP[g][0] + s; return [-40 + cos(a) * r, -30 + sin(a) * r]; };
/** 熔炉的烟、柴油机；决战那天两个突破口和阵地上的黑烟 */
const smoke: Fire[] = [
  { at: [[240, 30, 90, .4, 34], [254, 30, 80, .34, 34], [268, 30, 86, .36, 34]], from: T.move, to: T.after, R: 700 },
  { at: [0, 1].flatMap(g => [0, 1, 2, 3, 4].map((i): [number, number, number, number, number] => { const q = at(g, 1500 + i * 300, (i % 3 - 1) * .07); return [q[0], q[1], 190 + i * 40, .75, 3]; })), from: T.fight, to: T.after, black: true, R: 2600 },
  { at: [[-900, -1180, 150, .5, 4], [520, -930, 170, .55, 4], [-420, -560, 120, .4, 4], [330, -470, 130, .45, 4]], from: T.fight, to: T.after, black: true, R: 1800 },
  { at: [0, 1].flatMap(g => [0, 2].map((i): [number, number, number, number, number] => { const q = at(g, 1700 + i * 280, .05 * (i - 1)); return [q[0], q[1], 90, .3, 3]; })), from: T.after, to: T.shut, R: 900 },
];
const def = small({
  id: 'letu', siteKey: SITE, E, top: 640, base: 1000, at: [T.war, T.move, T.dig, T.fight, T.calm], smoke,
  places: [roads, block, door, camp, recycle, north, gate, line3, ...line2, ...line1, ...wrecks, ...field, streets],
  height: (x, z, ch) => plain(x, z) + (ch >= T.fight ? pits(x, z) * (ch >= T.calm ? .6 : 1) : 0),
  paint: () => undefined,
  /* 荒漠的底子和四周一样：褐土上一道道浅沙；踩硬的地方是碎石和土，边上慢慢淡掉 */
  tune(x, z, ch, g) {
    const n = wn(x, z, 210, 42), f = wn(x, z, 46, 43) + .5 * wn(x, z, 14, 44), k = trod(x, z, ch), s = smooth(-.12, .5, n + .42 * f + .35 * wn(x + z * .4, z * 2.2, 90, 45)); g.veg = clamp(.07 + .1 * n + .08 * f) * (1 - s) * (1 - k); g.surf = Surf.Sand; g.surfW = .82 * s;
    if (ch < T.war && hypotD(x, z) < 170) { g.surf = Surf.Concrete; g.surfW = smooth(170, 120, hypotD(x, z)); g.veg = 0; return; } if (k > .12 && k > s * .6) { g.surf = Surf.Dirt; g.surfW = clamp(k * (.62 + .4 * f)); }
  },
  town: (x, z) => inPlot(x, z, 20) || hypotD(x, z) < 2700, lit: (_id, ch) => ch >= T.move && ch < T.after,
});
/** 三年战争（−1）也要换一次样子，公用框架默认不登记负的章节 */
export const letu: SiteDef = { ...def, changesAt: [T.war, ...def.changesAt] };
