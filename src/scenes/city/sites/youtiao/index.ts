// 油条港（733–1074）：百越海峡南岸，坐错船的一万人留下来盖的港口。规划见 plan.ts，进度见 docs/cloud/进度-百越-南岸.md。733 章以前没有人，整片还是海滩和森林。
import { Surf, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import type { Place } from '../../kit.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { sdPoly, type P } from '../../poly.ts';
import { camp } from './camp.ts';
import { farm } from './farm.ts';
import { ALL, BOX, SITE, T, basin, cleared, flat, out, shore, strip } from './plan.ts';
import { beach } from './sea.ts';
import { town } from './town.ts';

const region: P[] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], HUGE: [number, number] = [4e6, 4e6];
/** 沙滩往里多宽 */ const sand = (x: number): number => 40 + 13 * noise2(x / 130, 5, 86) + 5 * noise2(x / 31, 5, 87);
const clear: TerrainPatch = { id: 'youtiao:clear', siteKey: SITE, bounds: [-1370, -330, 1190, 1200], order: 40, changesAt: [T.land, T.camp, T.town, T.port, T.trade], apply(x, z, ch, g) {
  const k = cleared(x, z, ch); if (k <= 0 || g.h < 0) return; g.veg *= 1 - k; if (g.surf === Surf.Sand && g.surfW > .5) return; /* 踩秃的地方是土，别处是草；两种材质交界处权重降到零，看不出硬边 */ const n = noise2(x / 41, z / 41, 88) + .5 * noise2(x / 12, z / 12, 89) + .3 * noise2(x / 4.5, z / 4.5, 90) - (ch < T.camp ? -2 : ch < T.town ? -.1 : ch < T.port ? .3 : ch < T.trade ? .5 : .75), w = smooth(0, .5, Math.abs(n)); g.surf = n > 0 ? Surf.Dirt : Surf.Grass; g.surfW = Math.max(g.surfW * (1 - k), k * (n > 0 ? .8 * w : .12 + .76 * w));
} };
/** 混凝土码头前面挖深的港池 */
const dredge: TerrainPatch = { id: 'youtiao:basin', siteKey: SITE, bounds: [-220, -920, 700, -300], order: 40, changesAt: [T.port], apply(x, z, ch, g) { if (ch < T.port) return; const k = basin(x, z); if (k > 0) g.h = mix(g.h, Math.min(g.h, -8.6), k); } };
/** 只留范围、不留外轮廓：从很远处看，引擎会把外轮廓涂成一整块水泥色 */ const open = (p: Place): Place => ({ ...p, poly: [] });
const LOT = strip(-1012, 822, 40, 722);
export const youtiao: SiteDef = { id: 'youtiao', siteKey: SITE, bounds: BOX, top: 26, changesAt: ALL, patches: [clear, dredge], open: (): Site => ({
  center: [0, 100], weight: (x, z) => 1 - smooth(.8, .99, out(x, z)), plain: flat, ground(x, z, g) {
    const h = flat(x, z); g.h = h; g.water = -Infinity; g.surf = Surf.Auto; g.surfW = 0; if (h < -.4) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; } const d = z - shore(x), w = sand(x) + 4 * noise2(x / 9, z / 9, 85); g.veg = smooth(w * .9, w * 1.5, d); if (d < w + 5) { g.surf = Surf.Sand; g.surfW = clamp((w + 5 - d) / 9) * .96; }
  }, region, lines: [], split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: HUGE }, zone: () => Z.Wild, dense: () => 0, wild: () => .1, ruin: () => 0, worn: () => 0, marks: () => .8, places: [beach, camp, town, farm].map(open), place: (x, z, m) => sdPoly(LOT, x, z) < m ? 'yt:town' : undefined, lit: (_id, ch) => ch >= T.land,
}) };
