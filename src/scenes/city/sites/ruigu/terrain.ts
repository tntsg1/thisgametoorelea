// 瑞谷市的地面：高程照真实地形，只把河岸接平；材质和草木按分区写。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { city } from './dem.ts';
import { duneAt, offAt } from './scrline.ts';
import { LIFT, LOTS, SITE, TURN, XING, creekAt, outAt, riverAt, wildAt } from './plan.ts';

/** 不含河道的地面 */
export function base(x: number, z: number): number { return city(x, z) + duneAt(x, z) + noise2(x / 74, z / 74, 41) * .35 + noise2(x / 23, z / 23, 42) * .08; }
/** 大房子脚下找平的一块：和盖楼时平场地一样，只比原来的坡高低一两米，四边各自接回原地面。s、t 是场地坐标，flat、run 按西北东南给 */
export interface Pad { o: [number, number]; r: number; b: [number, number, number, number]; flat: number[]; run: number[]; y: number }
export const PADS: Pad[] = [{ o: LIFT, r: TURN, b: [-3.5, -38, 127.5, 98], flat: [4, 3, 3, 3.2], run: [15, 14, 16, 6], y: 503.4 }, { o: [1500, -800], r: .06, b: [-66, -64, 66, 36], flat: [2, 3, 8, 6], run: [26, 20, 24, 40], y: 470.2 }];
const level = (x: number, z: number, h: number): number => {
  for (const p of PADS) { const dx = x - p.o[0], dz = z - p.o[1]; if (Math.abs(dx) + Math.abs(dz) > 420) continue; const c = Math.cos(p.r), q = Math.sin(p.r), s = dx * c + dz * q, t = dz * c - dx * q; let u = 0; [p.b[0] - s, p.b[1] - t, s - p.b[2], t - p.b[3]].forEach((o, i) => { u = Math.max(u, (o - p.flat[i]) / p.run[i]); }); if (u < 1) h = mix(p.y, h, smooth(0, 1, u)); }
  for (const q of XING) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) > 70 || Math.abs(dz) > 70) continue; h = mix(q.y, h, smooth(q.hw + 5, 68, Math.hypot(dx, dz))); } /* 铁路道口：街面顺着接到轨面 */ return h;
};
export const riverD = (x: number, z: number) => riverAt(x, z)?.d ?? 1e4, creekD = (x: number, z: number) => creekAt(x, z)?.d ?? 1e4;
/** 桥面按它走：不低于洪水位 */
export function plain(x: number, z: number): number { const h = level(x, z, base(x, z)), r = riverAt(x, z); return r && r.d < 60 ? Math.max(h, r.lv + 5.2 * (1 - smooth(10, 60, r.d)) + (h - r.lv) * smooth(10, 60, r.d)) : h; }
/** 城里有砌石护岸的一段（推测）：0 是土岸，1 是石坡 */
export const wall = (x: number, z: number) => smooth(120, -200, outAt(x, z)) * smooth(-.28, -.1, wn(x, z, 640, 43));
/** 手工场地里的草木由场地自己摆，地形上不再撒树；边上 25 米过渡 */
const RIM = LOTS.map(q => ({ ...q, c: Math.cos(q.r), s: Math.sin(q.r), R: Math.hypot(q.a, q.b) + 26 }));
const inLot = (x: number, z: number): number => { let k = 0; for (const q of RIM) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) > q.R || Math.abs(dz) > q.R) continue; const u = Math.abs(dx * q.c + dz * q.s) / q.a, v = Math.abs(dz * q.c - dx * q.s) / q.b, m = Math.min(q.a, q.b), wild = q.id === 'town417' ? 62 : q.id === 'kating' ? 1 : 0; /* 林子里的空地不是方的：四角收圆，边推拉几十米 */ k = Math.max(k, 1 - smooth(-3, 25, wild ? ((q.id === 'kating' ? (u ** 8 + v ** 8) ** .125 : (u ** 3.2 + v ** 3.2) ** .3125) - 1) * m - (q.id === 'kating' ? 44 * Math.max(0, wn(x, z, 70, 60) + .1) /* 营地里面一直是空的，林子只往外退 */ : -wild * (wn(x, z, 150, 58) + .55 * wn(x, z, 52, 59))) : (Math.max((u - 1) * q.a, (v - 1) * q.b)))); } return k; };
/** 荒了两百年的旧田：一块一块还分得出来，田埂上的树篱长成了大树，有的田里重新长起林子，有的还是荒草，有的露着土 */
function fields(x: number, z: number, f: number, g: Ground): void {
  const a = .3 + .5 * Math.round(2 * wn(x, z, 2400, 49)), c = Math.cos(a), s = Math.sin(a), X = x * c + z * s + 34 * wn(x, z, 260, 50) + 9 * wn(x, z, 70, 55), Y = z * c - x * s + 30 * wn(x, z, 240, 51) + 7 * wn(x, z, 64, 56);
  // 先分成宽窄不一的条，每条再各自按不同长度切段，免得砌砖一样对缝
  let row = Math.floor(Y / 62), y0 = row * 62 + 26 * hash2(row, 3), y1 = (row + 1) * 62 + 26 * hash2(row + 1, 3); if (Y < y0) { y1 = y0; row--; y0 = row * 62 + 26 * hash2(row, 3); } const L = 74 + 120 * hash2(row, 11), U = X / L + hash2(row, 7) * 9, i = Math.floor(U), e = Math.min((U - i) * L, (i + 1 - U) * L, Y - y0, y1 - Y), k = hash2(i, row), q = hash2(row + 31, i), n = wn(x, z, 46, 52);
  const hedge = (1 - smooth(3, 10, e + 4 * n)) * smooth(-.5, .1, wn(x, z, 88, 57)), grown = clamp((k < .42 ? .85 : k < .68 ? .46 : .16) + (k < .68 ? .55 : .3) * n), veg = Math.max(hedge * (.8 + .25 * q), grown); g.veg = mix(g.veg, clamp(veg), f); if (k < .42 || hedge > .4) return; g.surf = q < .62 ? Surf.DryGrass : q < .9 ? Surf.Grass : Surf.Dirt; g.surfW = clamp(f * (.12 + .26 * hash2(i + 5, row + 9)) * smooth(2, 16, e) * (.7 + .8 * n));
}
const hash2 = (i: number, j: number) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
export function ground(x: number, z: number, g: Ground): void {
  const o = outAt(x, z); let h = level(x, z, base(x, z)); const n = wn(x, z, 260, 44), w = wildAt(x, z); g.water = -Infinity;
  // 城里露出来的地是长了草的院子和空地；越往城缘树越多，城外一两百米就是林子
  if (o < -40) { const e = smooth(-480, -170, o + 80 * n); g.veg = Math.max(.12 + .3 * w * smooth(-.1, .5, n), e * (.5 + .5 * smooth(-.4, .1, wn(x, z, 130, 48)))); g.surf = Surf.Auto; g.surfW = 0; /* 城里不指定草地：指定的草比四周亮一截，从楼缝里露出来刺眼 */ }
  else { g.veg = clamp(.72 + .4 * smooth(-60, 60, o + 60 * n + 60 * wn(x, z, 900, 45))); g.surf = Surf.Auto; g.surfW = 0; const f = smooth(.12, .34, wn(x, z, 620, 46)) * smooth(40, 200, o) * (1 - smooth(700, 1500, o)); if (f > 0) fields(x, z, f, g); }
  const l = inLot(x, z); if (l > 0) g.veg = mix(g.veg, .14, l);
  { /* 防沙屏脚下：草和零散的树，迎风面的沙丘上长了灌木 */ const t = offAt(x, z); if (t < 1e3) { const k = smooth(-84, -58, t) * (1 - smooth(60, 96, t)); if (k > 0) { g.veg = mix(g.veg, t > 18 ? .34 + .3 * n : .16 + .16 * n, k); if (t > 16 && g.surfW < .2) { g.surf = Surf.DryGrass; g.surfW = .5 * smooth(16, 34, t) * (1 - smooth(62, 92, t)) * smooth(-.5, .2, n + .3 * wn(x, z, 60, 47)); } } } }
  const r = riverAt(x, z), c = creekAt(x, z);
  if (r && r.d < 130) h = shore(h, r.d, r.lv, 9 + 30 * (1 - wall(x, z)), Math.min(4, .5 - r.d / 6), g, wall(x, z));
  if (c && c.d < 40) { const q = shore(h, c.d, c.lv, 5, Math.min(1.1, .3 - c.d / 4), g, .5); h = r && r.d < 6 ? Math.min(h, q) : q; if (r && r.d < 0) { g.water = r.lv; g.surf = Surf.Gravel; g.surfW = .9; } }
  g.h = h;
}
/** 岸坡：水下按深度，水上在 w 米内升到原地面 */
function shore(h: number, d: number, lv: number, w: number, dep: number, g: Ground, stone: number): number {
  if (d < 0) { g.water = lv; g.veg = 0; g.surf = Surf.Gravel; g.surfW = .9; return lv - dep; } const e = lv + .2, k = smooth(0, w, d), t = mix(e, Math.max(h, lv + .8), k); g.veg *= smooth(2, w * .8, d); if (d < w * .55) { g.surf = stone > .5 ? Surf.Concrete : d < 5 ? Surf.Gravel : Surf.Grass; g.surfW = .85; } return t;
}
/** 驿站和小聚居地搬空以后（382），第 414 章起院里长草，只有踩得最实的几块还露着土 */
const CAMPS = RIM.filter(q => q.id === 'kating' || /^h(big|\d+)$/.test(q.id)), CB = CAMPS.reduce<[number, number, number, number]>((b, q) => [Math.min(b[0], q.x - q.R), Math.min(b[1], q.z - q.R), Math.max(b[2], q.x + q.R), Math.max(b[3], q.z + q.R)], [1e9, 1e9, -1e9, -1e9]);
export const campPatch: TerrainPatch = { id: 'scenes:ruigu-camps', siteKey: SITE, bounds: CB, order: 31, changesAt: [414], apply(x, z, ch, g) {
  if (ch < 414) return; for (const q of CAMPS) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) > q.R || Math.abs(dz) > q.R) continue; const k = 1 - smooth(-6, 14, Math.max(Math.abs(dx * q.c + dz * q.s) - q.a, Math.abs(dz * q.c - dx * q.s) - q.b)); if (k <= 0) continue; const n = wn(x, z, 38, 54), u = k * smooth(-.42, .1, n); g.veg = mix(g.veg, .34, u); g.surf = n > .22 ? Surf.Grass : Surf.DryGrass; g.surfW = .22 * u; return; }
} };
