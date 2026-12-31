// 永夜港的地面：福尔斯湾北岸的真实地形；码头前沿填平，港池挖深，防波堤是抛石的长堤；北郊有一条排污的明渠；城外是沙地和一丛丛的矮灌木，越往北沙越多。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { BOX, HS, bingFill, bw, clamp, dem, ditchD, ditchY, dry, heiAt, mix, moleD, outAt, pengAt, plain, ps, smooth, ward, weightAt, wn } from './plan.ts';

export const weight = weightAt;
/** 海底：天然的浅滩；防波堤以内挖到十米 */
const bed = (x: number, z: number, d: number): number => { const [s, t] = ps(x, z), D = -d, raw = dem(x, z), real = Math.min(raw - 3 * smooth(-5, -1, raw), -.4 - D * .004), o = Math.max(Math.abs(s) - HS - 260, t - 1650); return mix(real, Math.min(real, -10 + .4 * wn(x, z, 210, 64)), (1 - smooth(0, 380, o)) * smooth(1, 14, D)); };
export function ground(x: number, z: number, g: Ground): void {
  const d = dry(x, z), [s, t] = ps(x, z), quay = t > -400 ? smooth(14, 2, Math.abs(s) - HS - 56) : 0, land = plain(x, z); g.water = -Infinity;
  if (d > 140) g.h = land; else { const shore = d < 0 ? Math.max(-6, -.05 + d * .02) : land * smooth(0, 120, d) - .05 * (1 - smooth(0, 20, d)) + .3 * smooth(0, 14, d), beach = d < -20 ? mix(shore, bed(x, z, d), smooth(-20, -260, d)) : shore, wall = d > 1.2 ? land : mix(-10, land - 1, smooth(-2.5, 1.2, d)); g.h = mix(beach, d < -4 ? bed(x, z, d) : wall, quay); }
  /* 冰坞：靠岸的一半是平地，靠海的一半挖深，墙根陡直 */ if (x > -3900 && x < -2800 && z > 3000 && z < 4800) { const [u, v] = bw(x, z), f = bingFill(x, z); if (Math.abs(u) < 345 && v > -840) { if (f > .02) { g.h = mix(Math.min(g.h, d < 0 ? -9 : g.h), 3.2, f); if (g.h > -.3) { g.surf = Surf.Dirt; g.surfW = .95 * f; g.veg = 0; return; } } else if (v < 800) g.h = Math.min(g.h, -14); } }
  const m = d < 40 ? moleD(x, z) : 1e9; if (m < 34) { const top = 4.2 - Math.max(0, m - 5.5) * .56 + .5 * wn(x, z, 6, 81) * smooth(4, 8, m); if (top > g.h) { g.h = top; g.veg = 0; g.surf = m < 4.6 ? Surf.Concrete : Surf.Rock; g.surfW = 1; if (g.h < -.6) g.surf = Surf.Seabed; return; } }
  if (g.h < -.35) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; } if (d < 100 && quay < .5) { g.veg = .22 * smooth(50, 100, d); g.surf = Surf.Sand; g.surfW = .92 * smooth(130, 60, d); return; }
  const q = z < -3200 && z > -5200 && x < 0 ? ditchD(x, z) : 1e9, w = ward(x, z), n = wn(x, z, 190, 65), f = wn(x, z, 46, 66) + .5 * wn(x, z, 15, 67);
  if (q < 40) { const y = ditchY(x, z), cut = q < 3.2 ? y - 1.1 : y - 1.1 + (q - 3.2) * .62; if (cut < g.h) { g.h = cut; if (cut < y) g.water = y; g.veg = .1 * smooth(5, 14, q); g.surf = q < 9 ? Surf.Mud : Surf.Dirt; g.surfW = .95; return; } }
  const out = outAt(x, z), town = Math.max(smooth(90, -40, out), t > -840 && Math.abs(s) < HS + 60 ? 1 : 0, smooth(-.12, .06, heiAt(x, z)), smooth(-120, 60, pengAt(x, z)) * (out > 0 ? 1 : 0)), soft = w === 'wei' || w === 'wei2' || w === 'zhai' ? 1 : 0;
  if (town > .35 && w !== 'tian') { g.veg = soft ? .3 + .2 * n : .03; g.surf = soft ? (f > .1 ? Surf.DryGrass : Surf.Dirt) : f > .74 ? Surf.Gravel : Surf.Dirt; g.surfW = clamp(town * 1.25) * clamp(.86 + .1 * f); return; }
  /* 城外：天然的灌木地原样接着，只在城边和北面露出一块块沙地，越靠场地的边越淡 */ const rimD = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z), sand = smooth(.16, .62, n + .34 * f + .22 * smooth(1400, 0, out) + .2 * smooth(-3000, -6000, z)) * smooth(500, 1900, rimD);
  g.veg = clamp((.92 + .2 * n) * (1 - .8 * sand)) * (1 - .8 * town); g.surf = Surf.Sand; g.surfW = .62 * sand; if (w === 'tian') { g.surf = Surf.Farmland; g.surfW = .9; g.veg = .1; }
}
