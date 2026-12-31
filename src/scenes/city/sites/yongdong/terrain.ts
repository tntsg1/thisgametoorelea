// 永东市的地面：高程照真实地形，只接平河岸、修堤、挖港池和湖；材质、草木按分片写。履带印是单独一层改动，一直压到城外几十公里。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';
import { LAKE_Y, REACH, LOTS, PADS, SHOE, SITE, creekAt, dockAt, diveAt, hash, hiveAt, hiveLocal, lakeAt, outAt, pondAt, railAt, riverAt, rutAt, sinkAt, trackAt, wildAt } from './plan.ts';
import { POOL } from './river.ts';

/** 不含河湖的地面 */
export function base(x: number, z: number): number { return dem(x, z) + noise2(x / 74, z / 74, 41) * .35 + noise2(x / 23, z / 23, 42) * .08; }
export const riverD = (x: number, z: number) => Math.min(riverAt(x, z)?.d ?? 1e4, dockAt(x, z)), creekD = (x: number, z: number) => creekAt(x, z)?.d ?? 1e4;
/** 湖和水塘一起算，路和楼都让开 */
export const lakeD = (x: number, z: number) => { const l = lakeAt(x, z); return l < 200 ? l : Math.min(l, pondAt(x, z)?.d ?? 1e4); };
/** 手工场地里整平的地块：b 是场地坐标的 [西, 北, 东, 南]，run 是四周接回原地面的长度 */
export interface Pad { x: number; z: number; r: number; b: [number, number, number, number]; run: number; y: number }
const level = (x: number, z: number, h: number): number => { for (const p of PADS) { const dx = x - p.x, dz = z - p.z; if (Math.abs(dx) + Math.abs(dz) > 900) continue; const c = Math.cos(p.r), q = Math.sin(p.r), s = dx * c + dz * q, t = dz * c - dx * q, u = Math.max(0, p.b[0] - s, p.b[1] - t, s - p.b[2], t - p.b[3]) / p.run; if (u < 1) h = mix(p.y, h, smooth(0, 1, u)); } return h; };
/** 平整过的地面；桥面按它走，不低于洪水位。港口一段水面壅高，两岸修了堤 */
export function plain(x: number, z: number): number { let h = level(x, z, base(x, z)); const r = riverAt(x, z); if (r && r.d < 190) { const top = r.lv + (r.hw > 38 ? 2.6 : 1.4), k = 1 - smooth(24, 190, r.d); if (h < top) h = mix(h, top, k); if (r.d < 60) h = Math.max(h, r.lv + 3.4 * (1 - smooth(10, 60, r.d))); } const d = dockAt(x, z); if (d < 260) { const k = 1 - smooth(60, 260, d); h = mix(h, POOL + 2.6, k); } return h; }
/** 城里有砌石或混凝土护岸的一段：0 是土岸，1 是直立岸墙 */
export const wall = (x: number, z: number) => smooth(160, -160, outAt(x, z)) * smooth(-.3, -.1, wn(x, z, 640, 43));
/** 手工场地里的草木由场地自己摆；边上 25 米过渡 */
const RIM = LOTS.map(q => ({ ...q, c: Math.cos(q.r), s: Math.sin(q.r), R: Math.hypot(q.a, q.b) + 26 }));
const inLot = (x: number, z: number): number => { let k = 0; for (const q of RIM) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) > q.R || Math.abs(dz) > q.R) continue; k = Math.max(k, 1 - smooth(-3, 25, Math.max(Math.abs(dx * q.c + dz * q.s) - q.a, Math.abs(dz * q.c - dx * q.s) - q.b))); } return k; };
/** 荒了两百年的水田：田块还分得出来，田埂上的树连成行，低处的田积了水、长满芦苇，高处的又成了林子 */
function fields(x: number, z: number, f: number, g: Ground): void {
  const a = .25 + .5 * Math.round(2 * wn(x, z, 2600, 49)), c = Math.cos(a), s = Math.sin(a), X = x * c + z * s + 30 * wn(x, z, 260, 50) + 8 * wn(x, z, 70, 55), Y = z * c - x * s + 26 * wn(x, z, 240, 51) + 6 * wn(x, z, 64, 56);
  let row = Math.floor(Y / 46), y0 = row * 46 + 18 * hash(row, 3), y1 = (row + 1) * 46 + 18 * hash(row + 1, 3); if (Y < y0) { y1 = y0; row--; y0 = row * 46 + 18 * hash(row, 3); } const L = 60 + 90 * hash(row, 11), U = X / L + hash(row, 7) * 9, i = Math.floor(U), e = Math.min((U - i) * L, (i + 1 - U) * L, Y - y0, y1 - Y), k = hash(i, row), q = hash(row + 31, i), n = wn(x, z, 46, 52);
  const hedge = (1 - smooth(2, 7, e + 3 * n)) * smooth(-.45, .15, wn(x, z, 88, 57)), grown = clamp((k < .3 ? .8 : k < .5 ? .4 : .12) + (k < .5 ? .5 : .26) * n); g.veg = mix(g.veg, clamp(Math.max(hedge * (.75 + .25 * q), grown)), f); if (k < .3 || hedge > .4) return;
  g.surf = q < .5 ? Surf.DryGrass : q < .82 ? Surf.Grass : Surf.Mud; g.surfW = clamp(f * (.14 + .28 * hash(i + 5, row + 9)) * smooth(1.5, 12, e) * (.7 + .8 * n));
}
/** 岸坡：水下按深度，水上在 w 米内升到原地面。stone 是护岸的程度 */
function shore(h: number, d: number, lv: number, w: number, dep: number, g: Ground, stone: number): number {
  if (d < 0) { g.water = lv; g.veg = 0; g.surf = Surf.Mud; g.surfW = .9; return lv - dep; } const e = lv + .25, k = smooth(0, w, d), t = mix(e, Math.max(h, lv + .7), k); g.veg *= smooth(2, w * .8, d); if (d < w * .55) { g.surf = stone > .5 ? Surf.Concrete : d < 4 ? Surf.Mud : Surf.Grass; g.surfW = .85; } return t;
}
export function ground(x: number, z: number, g: Ground): void {
  const o = outAt(x, z); let h = plain(x, z); const n = wn(x, z, 260, 44), w = wildAt(x, z), hv = hiveAt(x, z); g.water = -Infinity; g.surf = Surf.Auto; g.surfW = 0;
  if (o < -40) { const e = smooth(-480, -170, o + 80 * n); g.veg = Math.max(.12 + .3 * w * smooth(-.1, .5, n), e * (.45 + .5 * smooth(-.4, .1, wn(x, z, 130, 48)))); }
  else { g.veg = clamp(.5 + .4 * smooth(-60, 60, o + 60 * n + 60 * wn(x, z, 900, 45)) * smooth(-.4, .3, wn(x, z, 1500, 46))); const f = smooth(-.3, 0, wn(x, z, 1300, 27)) * smooth(40, 240, o); if (f > 0) fields(x, z, f, g); }
  const l = inLot(x, z); if (l > 0) g.veg = mix(g.veg, .1, l); if (railAt(x, z) < 24) g.veg *= smooth(8, 24, railAt(x, z));
  if (hv > .3) { g.veg *= 1 - smooth(.3, .5, hv); g.surf = Surf.Mud; g.surfW = Math.max(g.surfW, .6 * smooth(.3, .55, hv)); }
  const r = riverAt(x, z), c = creekAt(x, z), k = dockAt(x, z), lk = lakeAt(x, z);
  if (r && r.d < 150) { const st = wall(x, z); h = shore(h, r.d, r.lv, 7 + 26 * (1 - st), Math.min(1.2 + r.hw * .07, .5 - r.d / 6), g, st); if (st < .5 && r.d > 0 && r.d < 40) reeds(x, z, g, 1 - smooth(8, 40, r.d)); }
  if (c && c.d < 40) { const q = shore(h, c.d, c.lv, 5, Math.min(1.1, .3 - c.d / 4), g, .5); h = r && r.d < 6 ? Math.min(h, q) : q; if (r && r.d < 0) g.water = r.lv; if (c.d > 0 && c.d < 14) reeds(x, z, g, .7 * (1 - smooth(4, 14, c.d))); }
  if (k < 30) { if (k < 0) { g.water = POOL; h = POOL - Math.min(4.2, 1.6 - k / 2); g.veg = 0; g.surf = Surf.Mud; g.surfW = .9; } else { h = k < 1.6 ? mix(POOL - 1.5, POOL + 2.6, smooth(0, 1.4, k)) : h; g.surf = Surf.Mud; g.surfW = .75 * (1 - smooth(2, 16, k)); g.veg *= smooth(3, 18, k); } }
  if (lk < 60) h = shore(h, lk, LAKE_Y, 9, Math.min(2.4, .4 - lk / 9), g, smooth(-.1, .1, wn(x, z, 300, 60)));
  if (o > 100) { const p = pondAt(x, z); if (p && p.d < 40) { h = shore(Math.min(h, p.y + 2.2), p.d, p.y, 8, Math.min(1.5, .3 - p.d / 9), g, 0); if (p.k > .5 && p.d < 12) reeds(x, z, g, .9 * (1 - smooth(2, 12, p.d))); } }
  if (Math.abs(x + 420) < 300 && Math.abs(z + 840) < 260) { const [u, v] = hiveLocal(x, z), q = sinkAt(u, v); if (q > 0) { h -= q; g.veg = 0; g.surf = Surf.Mud; g.surfW = Math.max(g.surfW, smooth(.4, 2, q)); } }
  if (l > .9) { const q = diveAt(x, z); if (q > 0) { h -= q; g.veg = 0; g.surf = Surf.Concrete; g.surfW = 1; } }
  g.h = h;
}
/** 芦苇：水边一片一片的，枯黄夹着绿 */
function reeds(x: number, z: number, g: Ground, k: number): void { const n = wn(x, z, 34, 61); if (n < -.15) return; g.veg = Math.max(g.veg, .55 * k); g.surf = n > .2 ? Surf.DryGrass : Surf.Grass; g.surfW = Math.max(g.surfW, .8 * k); }

/** 履带印。四座平台排成两行两列，压出十二道四米宽的槽，深半米多，挤出来的土堆在槽边；中间的草木给底盘蹭倒了。两百章里草长回来一些，槽底常年积着泥 */
export const trackPatch: TerrainPatch = { id: 'scenes:yongdong-track', siteKey: SITE, bounds: [-23200, -2200, 19200, 5600], order: 33, changesAt: [], apply(x, z, _ch, g) {
  const d = trackAt(x, z); if (d > REACH + 34) return; const wet = g.water > -1e8 && g.water > g.h, e = rutAt(d), n = wn(x, z, 31, 62), deep = .62 + .22 * wn(x, z, 210, 63); if (!wet || g.water - g.h < 1.2) { const cut = 1 - smooth(SHOE / 2 - .25, SHOE / 2 + .55, e), rim = smooth(SHOE / 2 + .1, SHOE / 2 + .8, e) * (1 - smooth(SHOE / 2 + 1, SHOE / 2 + 2.4, e)); g.h += rim * (.26 + .12 * n) - cut * deep; }
  const lane = 1 - smooth(REACH + SHOE / 2 + 2, REACH + SHOE / 2 + 9 + 5 * n, d); g.veg = Math.min(g.veg, mix(1, .1 + .12 * n, lane)); if (e < SHOE / 2 + 1.6 + .8 * n) { g.surf = Surf.Mud; g.surfW = Math.max(g.surfW, .95); } else if (lane > .3) { g.surf = n > .1 ? Surf.Grass : Surf.DryGrass; g.surfW = Math.max(g.surfW, .5 * lane); }
} };
