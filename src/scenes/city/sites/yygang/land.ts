// 海港库区的地面：岸上是平的，前沿落到十四米多深；四周慢慢接回真实地形。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { BACK, BOX, RAILT, ROAD, S0, S1, YQ, abs, loc, max, min } from './plan.ts';

export const weight = (x: number, z: number): number => { const [s, t] = loc(x, z); return smooth(0, 125, min(s - S0 + 150, S1 + 130 - s, t + 640, 455 - t, z - BOX[1], x - BOX[0], BOX[2] - x, BOX[3] - z)); };
/** 离水边多远，岸上为正 */
export const dry = (x: number, z: number): number => { const [s, t] = loc(x, z), o = max(S0 - s, s - S1, 0); return -t - 60 * smooth(0, 90, o) - o * .1; };
export const plain = (): number => YQ;
export function ground(x: number, z: number, g: Ground): void {
  const [s, t] = loc(x, z), d = dry(x, z), o = max(S0 - s, s - S1, 0), quay = smooth(16, 2, o); g.water = -Infinity; (g as { sea?: number }).sea = 0;
  const wall = d > 34 ? YQ : d > 2 ? YQ - 1.4 : mix(-14.4, YQ - 1.4, smooth(-3, 2, d)), beach = mix(-13, YQ, smooth(-95, 60, d)); g.h = mix(beach, wall, quay) + (d < -10 ? .4 * wn(x, z, 170, 61) : 0);
  if (g.h < -.4) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; }
  if (o > 6) { g.veg = .3 * smooth(40, 90, d); g.surf = Surf.Sand; g.surfW = .8 * smooth(130, 60, d); return; }
  /* 场地往后：先是压实的土，再慢慢变成草地和树林，边界弯弯曲曲 */ const n = wn(x, z, 210, 62), n2 = wn(x, z, 60, 63), far = mix(395, mix(330, 216, smooth(880, 1020, s)), smooth(-90, 40, s)) + 34 * n + 12 * n2, k = smooth(far + 36, far - 8, d); g.surf = k > .04 ? Surf.Dirt : Surf.Auto; g.surfW = .88 * k; g.veg = (1 - k) * smooth(0, 1, .55 + .7 * n + .3 * n2 + (d - far - 60) / 160);
}
void ROAD; void RAILT; void BACK; void abs;
