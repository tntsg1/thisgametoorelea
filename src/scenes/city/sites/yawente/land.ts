// 亚文特城的地面：真实地形上整平几处大院，挖出港池，城区是夯实的煤渣和水泥。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { L, PADS, R0, abs, base, cellOf, cityD, cityZone, clamp, frontD, inP, max, min, mix, near0, padD, portD, shoreD, smooth, urban, wn } from './plan.ts';
import { Z } from '../../site.ts';

/** 四边一公里半接回真实地形 */
export const weightAt = (x: number, z: number): number => { const [s, t] = L(x, z), m = min(s - R0.s0, R0.s1 - s, t - R0.t0, R0.t1 - t); return m < 0 ? 0 : smooth(60, 1500, m + 260 * wn(x, z, 1700, 21) * clamp(m / 500)); };
export const plain = base;
/** 城区离这一点多远，隔几百米才变一次，按格缓存 */
const near = new Map<number, number>(); const cityNear = (s: number, t: number): number => { const [i, j] = cellOf(s, t); if (urban(i, j)) return -1; const a = Math.round(s / 100), b = Math.round(t / 100), k = a * 4096 + b; let v = near.get(k); if (v === undefined) { if (near.size > 60000) near.clear(); near.set(k, v = cityD(a * 100, b * 100)); } return v; };
export function ground(x: number, z: number, g: Ground): void {
  g.water = -Infinity; let h = base(x, z); const p = x < -11600 ? portD(x, z) : 1e4;
  if (p < 420) { /* 岸壁前沿往下挖，港池慢慢接到海底 */ const [s, t] = inP(x, z), side = near0(max(abs(s) - 980, 0), 0, 60); if (t < 9) h = mix(h, min(h, -11.5), smooth(8, 1, t) * side * (1 - smooth(120, 420, p))); else if (p < 0) h -= .7 * smooth(44, 36, t); }
  g.h = h; if (h < -.4) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; }
  const n = wn(x, z, 170, 25), m = wn(x, z, 48, 27), [s, t] = L(x, z), sh = shoreD(x, z); if (p < 30) { g.veg = 0; g.surf = Surf.Concrete; g.surfW = .95; return; } if (sh < 46 + 14 * n) { g.veg = 0; g.surf = Surf.Sand; g.surfW = .92 * smooth(66, 28, sh + 10 * m); return; }
  const [i, j] = cellOf(s, t), c = cityNear(s, t), front = frontD(x, z);
  if (c < 0) { const k = cityZone(i, j), hard = k === Z.Estate ? .45 : k === Z.Industry ? .95 : .85; g.surf = padD(PADS.tower, x, z) < 0 ? Surf.Concrete : Surf.Dirt; g.surfW = clamp(hard + .1 * n); g.veg = clamp((k === Z.Estate ? .5 : .06) + .12 * m); return; }
  if (padD(PADS.air, x, z) < 40) { g.surf = Surf.Dirt; g.surfW = .5; g.veg = .35; return; }
  const e = near0(c, 0, 900), f = near0(front, 0, 160); g.surf = Surf.Dirt; g.surfW = clamp(.28 + .5 * e + .5 * f + .16 * n + .08 * m, 0, .95); g.veg = clamp((1 - .6 * e) * (1 - .85 * f) + .1 * m);
}
