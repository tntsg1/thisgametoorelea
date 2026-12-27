// 猛犸城的地面：真实的三角洲平原（plan.ts 的 plain），老城里坑坑洼洼；中段填平成码头，港池挖深；一条小河从老城东边入海。
// 洪水（778、779）：塔桑河的旧河堤炸开，平原成了沼泽（778）。水面随章节变，是单独一条地形改动。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { site } from '../../../../shared/geo.ts';
import type { GroundX } from '../../../../shared/terrain.ts';
import { BOX, HS, SITE, T, clamp, creek, creekY, dem, dry, floodY, mix, millAt, outAt, parishAt, plain, ps, rawAt, smooth, weightAt, wn } from './plan.ts';

export const weight = weightAt;
const bed = (x: number, z: number, d: number): number => { const [s, t] = ps(x, z), D = -d, real = Math.min(dem(x, z), -.5 - D * .004), o = Math.max(Math.abs(s) - HS - 60, t - 760), k = 1 - smooth(0, 420, o); return mix(real, Math.min(real, -10.4 + .4 * wn(x, z, 210, 64)), k * smooth(1, 14, D)); };
export function ground(x: number, z: number, g: Ground, ch = 9999): void {
  const built = ch > T.parish, d = dry(x, z), [s, t] = ps(x, z), quay = built ? smooth(14, 2, Math.abs(s) - HS - 56) : 0, basin = built ? smooth(190, 2, Math.abs(s) - HS - 56) : 0, land = plain(x, z, ch); g.water = -Infinity;
  if (d > 140) g.h = land; else { const shore = d < 0 ? Math.max(-7, -.05 + d * .02) : land * smooth(0, 110, d) - .05 * (1 - smooth(0, 20, d)) + .3 * smooth(0, 14, d), beach = d < -20 ? mix(shore, built ? bed(x, z, d) : Math.min(dem(x, z), -.5 + d * .004), smooth(-20, -260, d)) : shore, wall = d > 1.2 ? land : mix(-10, land - 1, smooth(-2.5, 1.2, d)); g.h = mix(beach, d < -4 ? bed(x, z, d) : wall, d < 0 ? Math.max(quay, basin * smooth(0, -30, d)) : quay); }
  const c = creek(x, z); if (c < 26 && d > -160) { const lv = creekY(t), hw = mix(34, 5, smooth(120, 5200, -t)); if (c < 0) { g.h = Math.min(g.h, lv - .3 - Math.min(3.4, hw * .1) * smooth(0, -hw * .8, c)); if (d > -30) g.water = lv; g.veg = 0; g.surf = Surf.Mud; g.surfW = .9; return; } g.h = Math.min(g.h, mix(lv - .3, Math.max(lv + .2, g.h), smooth(0, 1, c / 22) ** .8)); if (g.h < lv + .4) { g.veg = .4; g.surf = Surf.Mud; g.surfW = .8; return; } }
  if (g.h < -.35) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; }
  if (quay < .5 && d < 100) { g.veg = .3 * smooth(50, 100, d); g.surf = Surf.Sand; g.surfW = .9 * smooth(125, 55, d); return; }
  const o = outAt(x, z), n = wn(x, z, 190, 65), f = wn(x, z, 46, 66) + .5 * wn(x, z, 15, 67), town = Math.max(smooth(330, -80, o), ch < T.parish ? 0 : smooth(60, 0, parishAt(x, z)), ch < T.port + 8 ? 0 : smooth(80, -40, millAt(s, t)));
  g.veg = mix(clamp(.55 + .45 * n + .2 * f), .03, town); g.surf = town > .3 ? f > .5 ? Surf.Mud : Surf.Dirt : Surf.Auto; g.surfW = clamp(town * 1.25) * clamp(.84 + .12 * f);
}
const A0: Ground = { h: 0, water: -Infinity, surf: Surf.Auto, surfW: 0, veg: 0 }, B0: Ground = { ...A0 };
/** 动工以前的样子：没有码头和挖深的港池，是一片沙滩（782 以前）；厂区、车站、大学、机场还没填平，是平原 */
export const natural: TerrainPatch = { id: 'mengma:natural', siteKey: SITE, bounds: [...BOX], order: 39, changesAt: [T.flood, T.parish, T.parish + 1, T.port - 2, T.port + 8, T.port + 12, T.works, T.uni - 3, T.uni], apply(x, z, ch, g) {
  if (!rawAt(x, z, ch)) return; const k = weightAt(x, z); if (k < .01) return; ground(x, z, A0); ground(x, z, B0, ch); g.h += (B0.h - A0.h) * k; if (k > .5) { g.surf = B0.surf; g.surfW = B0.surfW; g.veg = B0.veg; }
} };
/** 水往海边慢慢流。写进流向，水面才按浑浊的河水画 */
const F = site(SITE), DIR = ((): [number, number, number] => { const a = F.dir(0, 0), b = F.dir(600, 700), v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; })();
/** 洪水：低处全是黄水，屋基和高地露在外面 */
export const flood: TerrainPatch = { id: 'mengma:flood', siteKey: SITE, bounds: [...BOX], order: 40, changesAt: [T.flood, T.flood + 1, T.drain], apply(x, z, ch, g) {
  if (ch < T.flood || ch >= T.drain) return; const d = dry(x, z); if (d < 60) return; const k = smooth(5600, 3900, Math.hypot(x + 1700, z + 1100) + 700 * wn(x, z, 1500, 69) + 260 * wn(x, z, 420, 70)) * weightAt(x, z); if (k < .02) return; const y = mix(g.h - 1.2, floodY(x, z, ch) + .16 * wn(x, z, 1500, 68), smooth(.05, .8, k) * smooth(60, 420, d)); if (y > g.h + .03 && y > g.water) { g.water = y; g.veg = Math.min(g.veg, .25); const f = (g as GroundX).flow; if (f) { [f.x, f.y, f.z] = DIR; f.fall = 2e-4; f.lv = y; f.hw = 160; } } if (g.h < y + .5) { g.surf = Surf.Mud; g.surfW = Math.max(g.surfW, .85 * k); }
} };
