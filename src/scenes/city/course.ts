// 真实河道进场地：河的中心线由 tools/dem.mjs --rivers 存进各场地的 dem.ts，和引擎画的河重合，场地里的一段由场地自己接着画。
import { Surf, type Ground } from '../../../contracts/world.ts';
import { mix, smooth } from '../../shared/noise.ts';
import { Path, type P } from './poly.ts';
import { wn } from './site.ts';

/** 离水边多少米（水里是负数）、水位、半宽 */ export interface Shore { d: number; lv: number; hw: number }
export class Course {
  readonly lines: P[][] = []; private paths: [Path, Path][] = [];
  /** flat：每条河 x, z, 水位, 半宽 */ constructor(flat: number[][], reach = 900) {
    for (const r of flat) { const p: P[] = [], lv: number[] = [], hw: number[] = []; for (let i = 0; i < r.length; i += 4) { p.push([r[i], r[i + 1]]); lv.push(r[i + 2]); hw.push(r[i + 3]); } this.lines.push(p); this.paths.push([new Path([p], reach, lv), new Path([p], reach, hw)]); }
  }
  at(x: number, z: number): Shore | undefined {
    let o: Shore | undefined; for (const [a, b] of this.paths) { const q = a.near(x, z); if (!q) continue; const hw = b.near(x, z)!.v; if (o && q.d - hw >= o.d) continue; o = { d: q.d - hw, lv: q.v, hw }; } if (o && o.d < 240) o.d += Math.min(9, o.hw * .1) * wn(x, z, 110, 31) + 1.6 * wn(x, z, 27, 32); return o;
  }
  d(x: number, z: number): number { return this.at(x, z)?.d ?? 1e4; }
}
/** 堤岸：离水 run 米以内的地面至少高出水面 up 米，桥面和街道跟着它走 */
export const levee = (h: number, s: Shore | undefined, up: number, run: number): number => s && s.d < run ? Math.max(h, s.lv + up * (1 - smooth(run * .15, run, s.d)) + (h - s.lv) * smooth(run * .15, run, s.d)) : h;
/** 岸坡和河床：水下按深度，水上在 w 米内升到原地面。stone 1 是石砌的岸，0 是土岸 */
export function bank(h: number, s: Shore, w: number, g: Ground, stone: number): number {
  if (s.d < 0) { g.water = s.lv; g.veg = 0; g.surf = Surf.Gravel; g.surfW = .9; return s.lv - Math.min(.9 + s.hw * .035, .5 - s.d / 7); }
  if (s.d > w * 1.6) return h; const k = smooth(0, w, s.d), y = mix(s.lv + .2, Math.max(h, s.lv + .8), k); g.veg *= smooth(2, w * .9, s.d); if (s.d < w * .62) { g.surf = stone > .5 ? Surf.Concrete : s.d < 5 ? Surf.Gravel : Surf.Grass; g.surfW = .85; } return y;
}
