// 瑞谷市的地面：高程照真实地形，只把河岸接平；材质和草木按分区写。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { city } from './dem.ts';
import { LIFT, LOTS, TURN, creekAt, outAt, riverAt, wildAt } from './plan.ts';

/** 不含河道的地面 */
export function base(x: number, z: number): number { return city(x, z) + noise2(x / 74, z / 74, 41) * .35 + noise2(x / 23, z / 23, 42) * .08; }
/** 大房子脚下找平的一块：和盖楼时平场地一样，只比原来的坡高低一两米，四边各自接回原地面。s、t 是场地坐标，flat、run 按西北东南给 */
export interface Pad { o: [number, number]; r: number; b: [number, number, number, number]; flat: number[]; run: number[]; y: number }
export const PADS: Pad[] = [{ o: LIFT, r: TURN, b: [-3.5, -38, 127.5, 98], flat: [4, 3, 3, 3.2], run: [15, 14, 16, 6], y: 503.4 }, { o: [1500, -800], r: .06, b: [-66, -64, 66, 36], flat: [2, 3, 8, 6], run: [26, 20, 24, 40], y: 470.2 }];
const level = (x: number, z: number, h: number): number => {
  for (const p of PADS) { const dx = x - p.o[0], dz = z - p.o[1]; if (Math.abs(dx) + Math.abs(dz) > 420) continue; const c = Math.cos(p.r), q = Math.sin(p.r), s = dx * c + dz * q, t = dz * c - dx * q; let u = 0; [p.b[0] - s, p.b[1] - t, s - p.b[2], t - p.b[3]].forEach((o, i) => { u = Math.max(u, (o - p.flat[i]) / p.run[i]); }); if (u < 1) h = mix(p.y, h, smooth(0, 1, u)); } return h;
};
export const riverD = (x: number, z: number) => riverAt(x, z)?.d ?? 1e4, creekD = (x: number, z: number) => creekAt(x, z)?.d ?? 1e4;
/** 桥面按它走：不低于洪水位 */
export function plain(x: number, z: number): number { const h = level(x, z, base(x, z)), r = riverAt(x, z); return r && r.d < 60 ? Math.max(h, r.lv + 5.2 * (1 - smooth(10, 60, r.d)) + (h - r.lv) * smooth(10, 60, r.d)) : h; }
/** 城里有砌石护岸的一段（推测）：0 是土岸，1 是石坡 */
export const wall = (x: number, z: number) => smooth(120, -200, outAt(x, z)) * smooth(-.28, -.1, wn(x, z, 640, 43));
/** 手工场地里的草木由场地自己摆，地形上不再撒树；边上 25 米过渡 */
const RIM = LOTS.map(q => ({ ...q, c: Math.cos(q.r), s: Math.sin(q.r), R: Math.hypot(q.a, q.b) + 26 }));
const inLot = (x: number, z: number): number => { let k = 0; for (const q of RIM) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) > q.R || Math.abs(dz) > q.R) continue; k = Math.max(k, 1 - smooth(-3, 25, Math.max(Math.abs(dx * q.c + dz * q.s) - q.a, Math.abs(dz * q.c - dx * q.s) - q.b))); } return k; };
export function ground(x: number, z: number, g: Ground): void {
  const o = outAt(x, z); let h = level(x, z, base(x, z)); const n = wn(x, z, 260, 44), w = wildAt(x, z); g.water = -Infinity;
  // 城外：林子、荒草、旧田；城里露出来的地都是长了草的院子和空地
  g.veg = o < -40 ? .12 + .3 * w * smooth(-.1, .5, n) : clamp(.2 + .8 * smooth(-60, 240, o + 120 * n + 160 * wn(x, z, 900, 45))); g.surf = o < -40 ? n > .1 ? Surf.Grass : Surf.DryGrass : Surf.Auto; g.surfW = .8;
  // 城外两百米以内长回林子，和真实地形的林地接上；中间夹几块荒掉的旧田
  if (o >= -40) { const f = smooth(.3, .42, wn(x, z, 620, 46)) * (1 - smooth(500, 1100, o)); if (f > .1) { g.veg *= 1 - .75 * f; g.surf = Surf.DryGrass; g.surfW = .55 * f; } else { g.surf = Surf.Grass; g.surfW = .5 * (1 - smooth(-40, 90, o + 60 * n)); } }
  const l = inLot(x, z); if (l > 0) g.veg = mix(g.veg, .14, l);
  const r = riverAt(x, z), c = creekAt(x, z);
  if (r && r.d < 130) h = shore(h, r.d, r.lv, 9 + 30 * (1 - wall(x, z)), Math.min(4, .5 - r.d / 6), g, wall(x, z));
  if (c && c.d < 40) { const q = shore(h, c.d, c.lv, 5, Math.min(1.1, .3 - c.d / 4), g, .5); h = r && r.d < 6 ? Math.min(h, q) : q; if (r && r.d < 0) { g.water = r.lv; g.surf = Surf.Gravel; g.surfW = .9; } }
  g.h = h;
}
/** 岸坡：水下按深度，水上在 w 米内升到原地面 */
function shore(h: number, d: number, lv: number, w: number, dep: number, g: Ground, stone: number): number {
  if (d < 0) { g.water = lv; g.veg = 0; g.surf = Surf.Gravel; g.surfW = .9; return lv - dep; } const e = lv + .2, k = smooth(0, w, d), t = mix(e, Math.max(h, lv + .8), k); g.veg *= smooth(2, w * .8, d); if (d < w * .55) { g.surf = stone > .5 ? Surf.Concrete : d < 5 ? Surf.Gravel : Surf.Grass; g.surfW = .85; } return t;
}
