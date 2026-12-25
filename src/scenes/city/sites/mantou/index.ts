// 馒头港（922–1074）：战俘坐集装箱被骗来的荒滩上盖起来的镇子。规划见 plan.ts，进度见 docs/cloud/进度-百越-南岸.md。922 章以前没有人，整片还是海滩和沼泽林。
import { Surf, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import type { Place } from '../../kit.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { sdPoly, type P } from '../../poly.ts';
import { ALL, BOX, SITE, T, W, basin, cleared, flat, out, pond, shore, strip } from './plan.ts';
import { port } from './port.ts';
import { town } from './town.ts';
import { works } from './works.ts';

const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], HUGE: [number, number] = [4e6, 4e6];
const sand = (s: number): number => 34 + 11 * noise2(s / 130, 5, 96) + 5 * noise2(s / 31, 5, 97);
const clear: TerrainPatch = { id: 'mantou:clear', siteKey: SITE, bounds: [-1520, -1250, 200, 1330], order: 40, changesAt: [T.land, T.build, T.town, T.late], apply(x, z, ch, g) {
  const k = cleared(x, z, ch); if (k <= 0 || g.h < 0) return; g.veg *= 1 - k; if (g.surf === Surf.Sand && g.surfW > .5) return; const n = noise2(x / 41, z / 41, 98) + .5 * noise2(x / 12, z / 12, 99) + .3 * noise2(x / 4.5, z / 4.5, 100) - (ch < T.build ? -.5 : ch < T.town ? -.1 : ch < T.late ? .55 : .8), w = smooth(0, .5, Math.abs(n)); g.surf = n > 0 ? Surf.Dirt : Surf.Grass; g.surfW = Math.max(g.surfW * (1 - k), k * (n > 0 ? .8 * w : .12 + .76 * w));
} };
/** 桥头平台四周挖深，接到进港水道 */
const dredge: TerrainPatch = { id: 'mantou:basin', siteKey: SITE, bounds: [600, -360, 1650, 760], order: 40, changesAt: [T.land], apply(x, z, ch, g) { if (ch < T.land) return; const k = basin(x, z); if (k > 0) g.h = mix(g.h, Math.min(g.h, -9), k); } };
/** 贮木池 */
const logs: TerrainPatch = { id: 'mantou:pond', siteKey: SITE, bounds: [-200, 880, 90, 1010], order: 41, changesAt: [T.town], apply(x, z, ch, g) { if (ch < T.town) return; const k = pond(x, z); if (k <= 0) return; g.h = mix(g.h, Math.min(g.h, -1.7), k); g.veg *= 1 - k; g.surf = Surf.Dirt; g.surfW = Math.max(g.surfW, k); } };
const open = (p: Place): Place => ({ ...p, poly: [] }), LOT = W(strip(-1000, 1100, 40, 1015));
export const mantou: SiteDef = { id: 'mantou', siteKey: SITE, bounds: BOX, top: 60, changesAt: ALL, patches: [clear, dredge, logs], open: (): Site => ({
  center: [-100, 75], weight: (x, z) => 1 - smooth(.8, .99, out(x, z)), plain: flat, ground(x, z, g) {
    const h = flat(x, z); g.h = h; g.water = -Infinity; g.surf = Surf.Auto; g.surfW = 0; if (h < -.4) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; } const d = -x - shore(z), w = sand(z) + 4 * noise2(x / 9, z / 9, 95); g.veg = smooth(w * .9, w * 1.5, d); if (d < w + 5) { g.surf = Surf.Sand; g.surfW = clamp((w + 5 - d) / 9) * .96; }
  }, region, lines: [], split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: HUGE }, zone: () => Z.Wild, dense: () => 0, wild: () => .1, ruin: () => 0, worn: () => 0, marks: () => .8, places: [port, town, works].map(open), place: (x, z, m) => sdPoly(LOT, x, z) < m ? 'mt:town' : undefined, lit: (_id, ch) => ch >= T.land,
}) };
