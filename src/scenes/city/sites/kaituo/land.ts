// 开拓城一带的地面：荒漠原样接着，只在坑、营地、厂区里改材质。坑随章节出现：306 核弹坑，503 炮弹坑，510 深坑，512 塌陷。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { hash3 } from '../../../../shared/noise.ts';
import { BOX, DEEP, DEN, LOTS, NUKE, SINK, SITE, T, bowl, clamp, mix, plain, plotAt, rim, smooth, weightAt, wn } from './plan.ts';

export const weight = weightAt;
export function ground(x: number, z: number, g: Ground): void {
  g.h = plain(x, z) + .22 * wn(x, z, 46, 41); g.water = -Infinity; const id = plotAt(x, z), n = wn(x, z, 180, 42), f = wn(x, z, 40, 43) + .5 * wn(x, z, 13, 44);
  /* 梭梭、沙棘一丛丛的，大厦周围最多（505） */ const q = LOTS.tower, near = smooth(560, 300, Math.hypot(x - q.x, z - q.z)); g.veg = clamp(.10 + .16 * n + .10 * f + .34 * near * smooth(-.2, .4, n + f * .4)); g.surf = Surf.Auto; g.surfW = 0;
  if (id === 'hall' || id === 'tower') { g.surf = f > -.1 ? Surf.Concrete : Surf.Sand; g.surfW = clamp(.55 - .5 * n + .3 * f) * smooth(2, 60, rim(id, x, z) + 24 * f); if (id === 'hall') g.veg *= .5; }
  else if (id === 'town') { const e = Math.max(Math.abs(x - LOTS.town.x) / 380, Math.abs(z - LOTS.town.z) / 300), k = smooth(1.02, .8, e); g.surf = Surf.Dirt; g.surfW = clamp(k * (.5 + .3 * f)); g.veg *= 1 - .7 * k; }
  else if (id === 'tribe') { const k = smooth(6, 96, rim('tribe', x, z) + 34 * f + 20 * n); g.surf = f > 0 ? Surf.Dirt : Surf.Gravel; g.surfW = clamp(.42 + .3 * f) * k; g.veg *= 1 - .6 * k; }
}
/** 炮弹坑：每 k 米一格，格里最多一个 */
const shells = (x: number, z: number, k: number, dens: number): number => { const i0 = Math.floor(x / k), j0 = Math.floor(z / k); let h = 0; for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { if (hash3(i, j, 71) > dens) continue; const R = k * (.10 + .14 * hash3(i, j, 72)), d = Math.hypot(x - (i + .2 + .6 * hash3(i, j, 73)) * k, z - (j + .2 + .6 * hash3(i, j, 74)) * k) / R; if (d < 1.7) h += d < 1 ? -R * .3 * (1 - d * d) + R * .07 * d : R * .07 * (1.7 - d) / .7; } return h; };
const box = (c: readonly number[], k = 2.5): [number, number, number, number] => [c[0] - c[2] * k, c[1] - c[2] * k, c[0] + c[2] * k, c[1] + c[2] * k];
const bare = (g: Ground, k: number, s: Surf): void => { if (k <= 0) return; g.surf = s; g.surfW = Math.max(g.surfW, clamp(k)); g.veg *= 1 - clamp(k * 1.2); };
const { fallen, tribe } = LOTS;
export const patches: TerrainPatch[] = [
  { id: 'kaituo:nuke', siteKey: SITE, bounds: box(NUKE), order: 41, changesAt: [T.lost], apply(x, z, ch, g) { if (ch < T.lost) return; const d = Math.hypot(x - NUKE[0], z - NUKE[1]) / NUKE[2]; const k = smooth(2.3, .9, d); g.h += (bowl(x, z, NUKE, 27, 5.5, 2.1, .16) + k * (1.5 * wn(x, z, 34, 63) + .8 * wn(x, z, 12, 64)) + 3 * smooth(.4, .66, d) * smooth(1.04, .84, d) * smooth(.05, .55, wn(x, z, 88, 66)) * Math.sin(d * 13 + 4 * wn(x, z, 70, 65)) + 1.6 * smooth(1.05, .5, d) * wn(x, z, 22, 67)) * weightAt(x, z); /* 坑底和坑沿烤成硬壳 */ bare(g, smooth(2.1, 1.1, d + .2 * wn(x, z, 60, 45)) * weightAt(x, z), d < 1.02 ? Surf.Rock : Surf.Rubble); } },
  { id: 'kaituo:shell', siteKey: SITE, bounds: [tribe.x - 420, tribe.z - 330, fallen.x + 220, fallen.z + 340], order: 41, changesAt: [T.raid], apply(x, z, ch, g) { if (ch < T.raid) return; const w = weightAt(x, z), k = Math.max(smooth(330, 120, Math.hypot(x - fallen.x, (z - fallen.z) * .8)), smooth(420, 200, Math.hypot((x - tribe.x) * .9, (z - tribe.z) * 1.6)) * .8) * w; if (k < .05) return; const h = shells(x, z, 38, k * .55), f = wn(x, z, 40, 46); g.h += h; bare(g, clamp(k * .7 + .4 * f) * (ch > T.three ? .4 : 1), f > .1 ? Surf.Rubble : Surf.Dirt); } },
  { id: 'kaituo:deep', siteKey: SITE, bounds: box(DEEP), order: 42, changesAt: [T.ambush], apply(x, z, ch, g) { if (ch < T.ambush) return; const d = Math.hypot(x - DEEP[0], z - DEEP[1]) / DEEP[2]; g.h += bowl(x, z, DEEP, 39, 2.8, 3.4); bare(g, smooth(2, 1, d + .2 * wn(x, z, 40, 47)), d < 1.04 ? Surf.Rock : Surf.Rubble); } },
  { id: 'kaituo:sink', siteKey: SITE, bounds: box(SINK), order: 42, changesAt: [T.ambush, T.blast], apply(x, z, ch, g) { if (ch < T.ambush) return; const big = ch >= T.blast, d = Math.hypot(x - SINK[0], z - SINK[1]) / SINK[2], w = weightAt(x, z); g.h += (big ? bowl(x, z, SINK, 19, 1.2, 2.8, .16) : -4 * smooth(1.2, .3, Math.hypot((x - SINK[0]) / 230, (z - SINK[1]) / 44))) * w; bare(g, smooth(big ? 1.35 : 1.1, .8, d + .2 * wn(x, z, 46, 48)) * w, big && d > .8 && d < 1.06 ? Surf.Rock : Surf.Rubble); } },
  { id: 'kaituo:den', siteKey: SITE, bounds: box(DEN), order: 42, changesAt: [T.lost], apply(x, z, _ch, g) { g.h += bowl(x, z, DEN, 9, 1.2, 4); if (Math.hypot(x - DEN[0], z - DEN[1]) < DEN[2]) bare(g, 1, Surf.Rock); } },
];
void [BOX, mix];
