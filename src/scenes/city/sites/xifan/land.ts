// 西帆港的地面：真实的孟买半岛（plan.ts 的 plain）；东侧填平成码头，港池挖深；城里是踩实的黄土，北边郊外临海的一片是红土（827）。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { HS, clamp, dem, dry, mix, outAt, plain, portAt, ps, smooth, ward, weightAt, wn } from './plan.ts';

export const weight = weightAt;
/** 海底：天然的浅滩；码头外面挖到九米 */
const bed = (x: number, z: number, d: number): number => { const [s, t] = ps(x, z), D = -d, raw = dem(x, z), real = Math.min(raw - 5 * smooth(-7, -1, raw), -.4 - D * .004), o = Math.max(Math.abs(s) - HS - 60, t - 760), k = 1 - smooth(0, 420, o); return mix(real, Math.min(real, -9.2 + .4 * wn(x, z, 210, 64)), k * smooth(1, 14, D)); };
export function ground(x: number, z: number, g: Ground): void {
  const d = dry(x, z), [s] = ps(x, z), east = x > -300, quay = east ? smooth(14, 2, Math.abs(s) - HS - 56) : 0; g.water = -Infinity; const land = plain(x, z);
  if (d > 140) g.h = land; else { const shore = d < 0 ? Math.max(-7, -.05 + d * .024) : land * smooth(0, 110, d) - .05 * (1 - smooth(0, 20, d)) + .3 * smooth(0, 14, d), beach = d < -20 ? mix(shore, bed(x, z, d), smooth(-20, -260, d)) : shore, wall = d > 1.2 ? land : mix(-9, land - 1, smooth(-2.5, 1.2, d)); g.h = mix(beach, d < -4 ? bed(x, z, d) : wall, quay); }
  if (g.h < -.35) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; }
  if (quay < .5 && d < 100) { g.veg = .3 * smooth(50, 100, d); g.surf = Surf.Sand; g.surfW = .9 * smooth(125, 55, d); return; }
  const w = ward(x, z), e = outAt(x, z), n = wn(x, z, 190, 65), f = wn(x, z, 46, 66) + .5 * wn(x, z, 15, 67); if (w === 'cape' || w === 'hill') { g.veg = clamp(.7 + .3 * n); g.surf = Surf.Auto; g.surfW = 0; return; }
  const town = Math.max(smooth(420, -60, e), portAt(x, z) < 60 ? 1 : 0), red = smooth(-4900, -5500, z + 260 * n) * smooth(700, 300, d); g.veg = mix(clamp(.5 + .45 * n + .2 * f), .03, town) * (1 - .75 * red); g.surf = town > .3 || red > .3 ? f > .74 && town > .3 ? Surf.Gravel : Surf.Dirt : Surf.Auto; g.surfW = Math.max(clamp(town * 1.25) * clamp(.86 + .1 * f), .85 * red);
}
