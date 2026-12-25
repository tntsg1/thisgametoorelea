// 希望镇和希望农庄：平常日子（–568）→ 堵门挖工事（569）→ 变种人攻西门（571、572）→ 灰雾（598）→ 搬空（614）→ 荒草（推测）。
// 规划见 plan.ts，原文依据见 docs/cloud/资料-锦川行省.md。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import type { Fire } from '../../fx.ts';
import { Z, wn, type Site, type SiteDef } from '../../site.ts';
import { BOX, LINES, SITE, T, farmD, forest, grove, plain, tilled, townD, wayD, weightAt } from './plan.ts';
import { places } from './town.ts';

const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0, inD = (x: number, z: number) => Math.min(townD(x, z), farmD(x, z));
const ground = (x: number, z: number, g: Ground): void => { g.h = plain(x, z); g.water = -Infinity; const n = wn(x, z, 330, 71) + .5 * wn(x, z, 90, 72), f = forest(x, z), d = inD(x, z), t = tilled(x, z); g.veg = clamp(mix(.32 + .28 * n, .95 + .1 * n, f), .06, 1) * smooth(-2, 9, d + 5 * wn(x, z, 30, 73)) * smooth(3, 8, wayD(x, z)) * (1 - .82 * t); g.surf = Surf.Dirt; g.surfW = Math.max(clamp(.1 + .12 * n), .55 * (1 - smooth(-3, 14, d + 9 * wn(x, z, 46, 74))), .3 * t); const w = f > .2 ? grove(x, z) : 0; if (w > .25 && d > 12 && wayD(x, z) > 7) { g.surf = Surf.Forest; g.surfW = w; } };
const patches: TerrainPatch[] = [{ id: 'scenes:xiwang', siteKey: SITE, bounds: [...BOX], order: 1, changesAt: [T.fight, T.calm, T.empty, T.wild], apply(x, z, ch, g) {
  /* 西门外挨过炮（571） */ if (ch >= T.fight && ch < T.empty) { const q = 1 - smooth(30, 110, Math.hypot((x + 460) * .8, z - 20) + 24 * wn(x, z, 40, 76)); if (q > 0) { g.veg *= 1 - q * (ch < T.calm ? .75 : .45); g.surfW = Math.max(g.surfW, q * (ch < T.calm ? .8 : .5)); } }
  /* 没人种地以后草长起来，墙里也一样 */ if (ch >= T.empty) { const w = ch >= T.wild ? 1 : .35, t = tilled(x, z), d = inD(x, z), s = Math.max(t, 1 - smooth(-3, 14, d)) * smooth(2, 5, wayD(x, z)); if (s > 0) { g.veg = Math.max(g.veg, s * w * (.3 + .3 * wn(x, z, 60, 77))); g.surfW *= 1 - s * w * .6; } }
} }];
const open = (): Site => ({ center: [0, 0], wetland: () => true, weight: weightAt, ground, plain, region, lines: LINES, zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] }, dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => inD(x, z) < m + 6 ? 'town' : undefined, lit: (_id, ch) => ch < T.empty });
const smoke: Fire[] = [{ at: [[-470, -30, 120, .7, 2], [-520, 70, 100, .6, 2]], from: T.fight, to: T.calm, black: true, R: 900 }], changes = new Set<number>([...patches.flatMap(p => p.changesAt ?? []), ...places.flatMap(p => p.changesAt), ...smoke.flatMap(f => [f.from, f.to])]);
export const xiwang: SiteDef = { id: 'xiwang', siteKey: SITE, bounds: [...BOX], top: 40, changesAt: [...changes].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), patches, smoke, open };
