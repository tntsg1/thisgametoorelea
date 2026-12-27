// 黑蟒山的地面：密林盖到山脊，陡的地方露出岩石；谷底和小路踩出了土。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { clamp, open, plain, slopeAt, smooth, weightAt, wn } from './plan.ts';
export const weight = weightAt;
export function ground(x: number, z: number, g: Ground): void {
  g.h = plain(x, z); g.water = -Infinity; const s = slopeAt(x, z), n = wn(x, z, 120, 61) + .5 * wn(x, z, 37, 62), rock = smooth(.72, 1, s + .22 * n), o = open(x, z), thorn = smooth(.25, .6, n) * smooth(420, 300, g.h);
  if (o > .12) { g.surf = Surf.Dirt; g.surfW = o * clamp(.62 + .45 * n); g.veg = clamp(.75 * (1 - o) + .3 - .3 * n) * .8; return; } if (rock > .5) { g.surf = Surf.Rock; g.surfW = clamp(rock); g.veg = .35 * (1 - rock); return; } g.surf = Surf.Auto; g.surfW = 0; g.veg = clamp(1 - .5 * thorn);
}
