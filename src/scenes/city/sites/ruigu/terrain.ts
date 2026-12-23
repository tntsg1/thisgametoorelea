// 瑞谷市的地面：高程照真实地形，只把河岸接平；材质和草木按分区写。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { city } from './dem.ts';
import { creekAt, outAt, riverAt, side, wildAt } from './plan.ts';

/** 不含河道的地面 */
export function base(x: number, z: number): number { return city(x, z) + noise2(x / 74, z / 74, 41) * .35 + noise2(x / 23, z / 23, 42) * .08; }
export const riverD = (x: number, z: number) => riverAt(x, z)?.d ?? 1e4, creekD = (x: number, z: number) => creekAt(x, z)?.d ?? 1e4;
/** 桥面按它走：不低于洪水位 */
export function plain(x: number, z: number): number { const h = base(x, z), r = riverAt(x, z); return r && r.d < 60 ? Math.max(h, r.lv + 5.2 * (1 - smooth(10, 60, r.d)) + (h - r.lv) * smooth(10, 60, r.d)) : h; }
/** 城里有砌石护岸的一段（推测）：0 是土岸，1 是石坡 */
export const wall = (x: number, z: number) => smooth(120, -200, outAt(x, z)) * smooth(-.28, -.1, wn(x, z, 640, 43));
export function ground(x: number, z: number, g: Ground): void {
  const o = outAt(x, z); let h = base(x, z); const n = wn(x, z, 260, 44), w = wildAt(x, z); g.water = -Infinity;
  // 城外：林子、荒草、旧田；城里露出来的地都是长了草的院子和空地
  g.veg = o < -40 ? .12 + .3 * w * smooth(-.1, .5, n) : clamp(.25 + .75 * smooth(-.25, .35, wn(x, z, 900, 45) + (z < 0 ? .3 : side(x, z) > 0 ? .1 : -.28)) * smooth(-40, 260, o)); g.surf = o < -40 ? n > .1 ? Surf.Grass : Surf.DryGrass : g.veg > .55 ? Surf.Auto : Surf.Grass; g.surfW = o < -40 ? .8 : g.veg > .55 ? 0 : .5;
  const r = riverAt(x, z), c = creekAt(x, z);
  if (r && r.d < 130) h = shore(h, r.d, r.lv, 9 + 30 * (1 - wall(x, z)), Math.min(4, .5 - r.d / 6), g, wall(x, z));
  if (c && c.d < 40) { const q = shore(h, c.d, c.lv, 5, Math.min(1.1, .3 - c.d / 4), g, .5); h = r && r.d < 6 ? Math.min(h, q) : q; if (r && r.d < 0) { g.water = r.lv; g.surf = Surf.Gravel; g.surfW = .9; } }
  g.h = h;
}
/** 岸坡：水下按深度，水上在 w 米内升到原地面 */
function shore(h: number, d: number, lv: number, w: number, dep: number, g: Ground, stone: number): number {
  if (d < 0) { g.water = lv; g.veg = 0; g.surf = Surf.Gravel; g.surfW = .9; return lv - dep; } const e = lv + .2, k = smooth(0, w, d), t = mix(e, Math.max(h, lv + .8), k); g.veg *= smooth(2, w * .8, d); if (d < w * .55) { g.surf = stone > .5 ? Surf.Concrete : d < 5 ? Surf.Gravel : Surf.Grass; g.surfW = .85; } return t;
}
