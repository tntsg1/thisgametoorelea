// 骆驼城的地面：城墙里是一个平缓的斜面，老港码头砌平，港池挖深，盐田压低，其余照真实地形。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { distLine } from '../../poly.ts';
import { AQUA, BOX, INNS, LOT, MARKET, MOLES, PORT, RACE, SALT, boxD, clamp, dry, fieldAt, floor, hypot, level, loopD, mainD, max, min, mix, nat, outD, roadD, saltD, smooth, wallD, wn } from './plan.ts';

export const weight = (x: number, z: number): number => { const m = min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(20, 420, m + 70 * wn(x, z, 640, 21) * clamp(m / 200)); };
/** 盐田一格一格的尺寸 */ export const PAN = { a: 70, b: 50, d: 3.2 } as const;
/** 离盐田的埂多远，格子里为正 */ export const panD = (x: number, z: number): number => { const u = ((x - SALT.x0) % PAN.a + PAN.a) % PAN.a, v = ((z - SALT.z0) % PAN.b + PAN.b) % PAN.b; return min(u, PAN.a - u, v, PAN.b - v) - PAN.d / 2; };
/** 第几格：前几排放海水，中间浓缩，最里面晒盐 */ export const panAt = (x: number, z: number): [number, number] => [floor((x - SALT.x0) / PAN.a), floor((z - SALT.z0) / PAN.b)];
const RACED = (x: number, z: number): number => { const u = max(0, Math.abs(x - RACE.c[0]) - RACE.a); return hypot(u, z - RACE.c[1]) - RACE.b; };
/** 各处场地的标高：市场、客栈、赛道各自取中间的高程 */
const PADS: [(x: number, z: number) => number, number][] = [[(x, z) => boxD(MARKET, x, z), 11.9], [(x, z) => boxD(INNS, x, z), 9.6], [(x, z) => RACED(x, z) - 60, 15.2]];
export const plain = (x: number, z: number): number => {
  const d = dry(x, z), w = wallD(x, z); let h = max(nat(x, z), min(1.6, .2 + d * .03)); h = mix(h, level(z), smooth(230, 30, w)); for (const [f, y] of PADS) h = mix(h, y, smooth(90, 8, f(x, z)));
  const s = saltD(x, z); h = mix(h, SALT.y, smooth(70, 4, s)); if (s > 0 && d < 90) h = min(h, .12 + max(0, d) * .045 + smooth(40, 90, d) * 3); const q = smooth(PORT.x0 - 60, PORT.x0 + 4, x) * smooth(PORT.x1 + 60, PORT.x1 - 4, x); if (q > 0 && w > 0) h = mix(h, mix(PORT.y, level(z), smooth(-2520, -2350, z)), q); return h;
};
export function ground(x: number, z: number, g: Ground): void {
  g.water = -Infinity; (g as { sea?: number }).sea = 0; const d = dry(x, z), inP = x > PORT.x0 && x < PORT.x1;
  if (d <= 0) { const o = -d, basin = smooth(PORT.x0 - 170, PORT.x0 - 40, x) * smooth(PORT.x1 + 170, PORT.x1 + 40, x) * smooth(-3460, -3330, z); let h = -(.1 + 2.2 * smooth(0, 70, o) + 4.4 * smooth(60, 460, o) + 1.6 * smooth(400, 1000, o)) - .3 * wn(x, z, 160, 84) * smooth(20, 90, o); h = mix(h, min(h, -7.4), basin * (inP ? 1 : smooth(10, 60, o))); if (inP) h = mix(PORT.y - 1.2, h, smooth(-2, 3, o)); g.h = h; g.veg = 0; if (h < -.4) { g.surf = Surf.Seabed; g.surfW = 1; } else { g.surf = Surf.Sand; g.surfW = .9; } return; }
  g.h = plain(x, z); if (inP && d < 30) g.h = min(g.h, PORT.y - .5); const w = wallD(x, z), n = wn(x, z, 90, 85), s = saltD(x, z);
  if (s < 2) { const p = panD(x, z), [i] = panAt(x, z); if (p > 0 && s < 0) { g.h = SALT.y - .55 * smooth(0, .9, p); g.surf = Surf.Mud; } else { g.h = SALT.y + .12; g.surf = Surf.Dirt; } void i; g.surfW = .95; g.veg = 0; return; }
  if (w < 4) { const t = min(mainD(x, z), loopD(x, z), boxD(LOT.dome, x, z) - 4); g.surf = t < .4 ? Surf.Paving : Surf.Dirt; g.surfW = .92; g.veg = t < 1 ? 0 : .03; return; } if (d < 34 + 8 * n && !inP) { g.surf = Surf.Sand; g.surfW = .9 * smooth(46, 22, d); g.veg = .15 * smooth(16, 36, d); return; }
  const bare = min(w - 46 - 12 * n, outD(x, z) - 10 - 8 * n, roadD(x, z) - 3, distLine(AQUA, x, z) - 6, inP ? -9 : 99, s - 12), k = smooth(26, -4, bare); g.surf = k > .04 ? Surf.Dirt : Surf.Auto; g.surfW = .88 * k; g.veg = (1 - k) * clamp(.42 + .5 * wn(x, z, 420, 86) + .25 * n, .08, .9);
  const f = fieldAt(x, z); if (f) { g.veg *= f.k === 'fallow' ? .35 : .04; g.surf = Surf.Dirt; g.surfW = max(g.surfW, .8); } void MOLES;
}
