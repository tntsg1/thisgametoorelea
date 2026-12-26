// 造船厂的地面：北头是浅水塘，中间一片坡面斜着伸进水里，南边是直立的码头，后面平地；四周慢慢接回真实地形。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { BOX, QUAY, S0, S1, WAYS, YQ, loc, max, min, way } from './plan.ts';

export const weight = (x: number, z: number): number => { const [s, t] = loc(x, z); return smooth(0, 120, min(s - S0 + 90, S1 + 120 - s, t + 640, 460 - t, z - BOX[1], x - BOX[0], BOX[2] - x, BOX[3] - z)); };
/** 岸线：坡面和码头是直的，北头水塘往里凹 */
const edge = (s: number, x: number, z: number): number => { const n = smooth(WAYS[0] - 6, WAYS[0] - 60, s), o = max(0, s - QUAY[1], WAYS[0] - 120 - s); return -46 * n * smooth(WAYS[0] - 210, WAYS[0] - 120, s) + (n > 0 || o > 0 ? 7 * wn(x, z, 70, 71) * max(n, smooth(0, 30, o)) : 0); };
/** 离水边多远，岸上为正 */ export const dry = (x: number, z: number): number => { const [s, t] = loc(x, z); return -(t - edge(s, x, z)); };
export const plain = (): number => YQ;
export function ground(x: number, z: number, g: Ground): void {
  const [s, t] = loc(x, z), d = dry(x, z); g.water = -Infinity; (g as { sea?: number }).sea = 0;
  const inW = smooth(WAYS[0] - 14, WAYS[0], s) * smooth(WAYS[1] + 12, WAYS[1], s), inQ = smooth(QUAY[0] - 8, QUAY[0] - 2, s) * smooth(QUAY[1] + 10, QUAY[1] + 2, s);
  const natural = d > 0 ? mix(.1, YQ, smooth(0, 46, d)) : -max(0, min(s < WAYS[0] ? 2.6 : 8, -d * .055)), wall = d > 30 ? YQ : d > 2 ? YQ - 1.3 : mix(-9.6, YQ - 1.3, smooth(-3, 2, d)), slip = t > 0 ? max(way(t), -8.6) - 3 * smooth(90, 160, t) : way(t);
  const deep = -mix(2.6, 9, smooth(-900, -520, s)); g.h = mix(mix(natural, slip, inW), wall, inQ); if (t > 10) g.h = mix(g.h, min(-.6, deep + .35 * wn(x, z, 150, 72)), smooth(12, 120, t));
  if (g.h < -.4) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; }
  const yard = max(inW, inQ), n = wn(x, z, 190, 73), n2 = wn(x, z, 55, 74), far = 398 + 30 * n + 10 * n2, k = smooth(far + 34, far - 8, d) * smooth(S0 + 10, S0 + 90, s + 20 * n) * smooth(S1 + 6, S1 - 70, s + 20 * n);
  if (d < 34 && yard < .5) { g.veg = .2 * smooth(18, 34, d); g.surf = Surf.Sand; g.surfW = .85 * smooth(40, 16, d) + .5 * k; return; }
  g.surf = k > .04 ? Surf.Dirt : Surf.Auto; g.surfW = .9 * k; g.veg = (1 - k) * smooth(0, 1, .5 + .7 * n + .3 * n2 + (d - far - 40) / 150);
}
