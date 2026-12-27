// 金加仑港的地面：冲积平原，从海边慢慢往北抬高；码头前面挖深；总督府坐在一块高地上；城里是踩实的土，城外是田；北边靠近永流河的荒地是红土（701、703）。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { GOV, PIERS, Q0, Q1, STEEL, CEMENT, AIR, YQ, dry, outAt, weightAt } from './plan.ts';

export const weight = weightAt;
/** 总督府的高地：顶上是平的，四面缓坡 */
const knoll = (x: number, z: number): number => { const d = Math.hypot((x - GOV.x) / 1.12, z - GOV.z) * (1 + .1 * wn(x, z, 130, 61)); return GOV.h * (1 - smooth(128, 330, d)); };
const pad = (q: { x: number; z: number; a: number; b: number; r: number }, x: number, z: number, m: number): number => { const c = Math.cos(q.r), s = Math.sin(q.r), u = (x - q.x) * c + (z - q.z) * s, v = (z - q.z) * c - (x - q.x) * s; return smooth(m, 0, Math.max(Math.abs(u) - q.a, Math.abs(v) - q.b)); };
/** 不含水的地面 */
export function plain(x: number, z: number): number {
  const d = dry(x, z); let h = YQ - 1.3 * (1 - smooth(0, 240, d)) * smooth(40, 420, Math.max(Q0 - x, x - Q1)) + Math.max(0, d - 300) * .00062 + (.7 * wn(x, z, 900, 62) + .3 * wn(x, z, 260, 63)) * smooth(420, 1100, d);
  for (const q of [STEEL, CEMENT, AIR]) { const k = pad(q, x, z, 160); if (k > 0) h = mix(h, YQ + .4 + Math.max(0, dry(q.x, q.z) - 300) * .00062, k); }
  return h + knoll(x, z);
}
/** 海底：港池挖到十二米，外面按天然的缓坡 */
const bed = (x: number, z: number, d: number): number => { const D = -d, o = Math.max(Q0 - 150 - x, x - Q1 - 60, z - 1050), k = smooth(420, 0, o), t = -Math.min(13, .5 + D * .0085); return mix(t, Math.min(t, -11.8 + .5 * wn(x, z, 210, 64)), k * smooth(1, 14, D)); };
export function ground(x: number, z: number, g: Ground): void {
  const d = dry(x, z), o = Math.max(Q0 - x, x - Q1), quay = smooth(14, 2, o); g.water = -Infinity; (g as { sea?: number }).sea = 0;
  const land = plain(x, z), beach = mix(-1.1, land, smooth(-34, 120, d)), wall = d > 1.2 ? land : mix(-11.6, land - 1, smooth(-2.5, 1.2, d)); g.h = d > 130 ? land : mix(d < -30 ? bed(x, z, d) : beach, d < -4 ? bed(x, z, d) : wall, quay);
  if (g.h < -.35) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; }
  if (o > 4 && d < 110) { g.veg = .35 * smooth(55, 110, d); g.surf = Surf.Sand; g.surfW = .9 * smooth(135, 60, d); return; }
  const e = outAt(x, z), n = wn(x, z, 190, 65), f = wn(x, z, 46, 66) + .5 * wn(x, z, 15, 67), town = smooth(420, -60, e), red = smooth(-9000, -9700, z + 260 * n);
  g.veg = mix(clamp(.5 + .45 * n + .2 * f), .02, town) * (1 - .75 * red); g.surf = town > .3 || red > .3 ? f > .72 && town > .3 ? Surf.Gravel : Surf.Dirt : Surf.Auto; g.surfW = Math.max(clamp(town * 1.25) * clamp(.86 + .1 * f), .9 * red);
  const y = Math.max(pad(STEEL, x, z, 60), pad(CEMENT, x, z, 60)); if (y > 0) { g.veg *= 1 - .8 * y; } void PIERS;
}
