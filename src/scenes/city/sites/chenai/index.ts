// 尘埃镇：老镇子（525–566）→ 门外来了几百人（559）→ 烧毁（567）→ 重建（614–727）→ 更大更整齐的新镇子和大片稻田（728、902）。
// 规划见 plan.ts，原文依据见 docs/cloud/资料-锦川行省.md。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import type { Fire } from '../../fx.ts';
import { sdPoly } from '../../poly.ts';
import { Z, wn, type Site, type SiteDef } from '../../site.ts';
import { BOX, LINES, PAD, SITE, T, WOOD, YARD, forest, grove, plain, railD, tilled, townD, wayD, weightAt } from './plan.ts';
import { places } from './town.ts';

const region: [number, number][] = [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], none = () => 0;
/** 墙里踩光了草，墙外只有窄窄一圈 */ const bare = (d: number, x: number, z: number): number => .55 * (1 - smooth(-3, 14, d + 9 * wn(x, z, 46, 44)));
const ground = (x: number, z: number, g: Ground): void => { g.h = plain(x, z); g.water = -Infinity; const n = wn(x, z, 330, 41) + .5 * wn(x, z, 90, 42), f = forest(x, z), cut = smooth(-6, 26, Math.min(sdPoly(YARD, x, z), sdPoly(PAD, x, z)) + 9 * wn(x, z, 40, 43)); g.veg = clamp(mix(.34 + .3 * n, .95 + .1 * n, f), .06, 1) * (.42 + .58 * cut) * smooth(-2, 9, townD(x, z, false) + 5 * wn(x, z, 30, 47)) * smooth(3, 8, wayD(x, z)); g.surf = Surf.Dirt; g.surfW = Math.max(clamp(.1 + .12 * n), .34 * (1 - cut), bare(townD(x, z, false), x, z)); const w = f > .2 ? grove(x, z) * cut : 0; if (w > .25 && wayD(x, z) > 7) { g.surf = Surf.Forest; g.surfW = w; } };
const patches: TerrainPatch[] = [{ id: 'scenes:chenai', siteKey: SITE, bounds: [...BOX], order: 1, changesAt: [T.raid, T.start, T.done], apply(x, z, ch, g) {
  if (ch >= T.start) { const d = townD(x, z); if (d < 40) { g.veg *= smooth(-2, 9, d + 5 * wn(x, z, 30, 47)); const v = bare(d, x, z); if (v > g.surfW) { g.surf = Surf.Dirt; g.surfW = v; } } }
  const late = ch >= T.done, idle = ch >= T.burn && ch < T.done, w = sdPoly(WOOD, x, z) + 26 * wn(x, z, 70, 45), k = 1 - smooth(-20, 40, w); if (k > 0) g.veg = Math.max(g.veg, k * (late ? .3 : .96)) * smooth(4, 10, wayD(x, z)); if (late || ch >= T.start) g.veg *= smooth(8, 26, railD(x, z));
  const t = tilled(x, z, late); if (t > 0) { g.veg *= 1 - t * (idle ? .5 : .82); const v = t * (idle ? .3 : late ? .34 : .5); if (v > g.surfW) { g.surf = Surf.Dirt; g.surfW = v; } }
  /* 门外挨炮的地方翻起了土（559） */ if (ch >= T.raid && ch < T.start) { const r = Math.hypot((x - 420) * .8, z - 10), q = 1 - smooth(20, 95, r + 24 * wn(x, z, 40, 46)); if (q > 0) { g.veg *= 1 - q * .7; g.surfW = Math.max(g.surfW, q * .85); } }
} }];
const open = (): Site => ({ center: [0, 0], wetland: () => true, weight: weightAt, ground, plain, region, lines: LINES, zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e6, 4e6], [Z.Place]: [4e6, 4e6] }, dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .8, farm: () => 'none', places, place: (x, z, m) => townD(x, z) < m + 6 ? 'town' : undefined, lit: (_id, ch) => ch < T.burn || ch >= T.start });
const smoke: Fire[] = [{ at: [[-172, -110, 110, .7, 12]], from: T.raid, to: T.calm, black: true, R: 700 }, { at: [[-150, -60, 150, .9], [-40, 90, 170, 1], [90, -90, 160, .9], [180, 60, 150, .8], [-170, 80, 130, .8], [40, 150, 140, .8]], from: T.burn, to: T.cold, black: true, R: 3600 }];
const changes = new Set<number>([...patches.flatMap(p => p.changesAt ?? []), ...places.flatMap(p => p.changesAt), ...smoke.flatMap(f => [f.from, f.to]), ...LINES.flatMap(l => [l.from, l.to]).filter((c): c is number => c !== undefined)]);
export const chenai: SiteDef = { id: 'chenai', siteKey: SITE, bounds: [...BOX], top: 40, changesAt: [...changes].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), patches, smoke, open };
