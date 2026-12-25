// 锦河市的地面：平原按 plan.ts 的 flat() 走。盆地（src/shared/basin.ts）推上来以前，真实地形还是七八百米到一千米的山，
// basin 这一层先自己压平；盆地到位以后它发现底下已经是平的，自动不起作用，可以整层删掉。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { LAKE_Y, diveAt, gapAt, LOTS, RBOX, SITE, flat, hash, lakeAt, lotD, outAt, railAt, riverAt, trunk, wildAt } from './plan.ts';

export const riverD = (x: number, z: number): number => riverAt(x, z)?.d ?? 1e4;
const base = (x: number, z: number): number => flat(x, z) + .5 * noise2(x / 240, z / 240, 41) + .12 * noise2(x / 31, z / 31, 42) + 2.2 * smooth(150, 900, outAt(x, z)) * wn(x, z, 1400, 43);
/** 不含河湖的地面。两岸不低于水面三米 */
export function plain(x: number, z: number): number { let h = base(x, z); const r = riverAt(x, z); if (r && r.d < 160) { const top = r.lv + 3; if (h < top) h = mix(h, top, 1 - smooth(20, 160, r.d)); } return h; }
/** 城里的一段河砌了堤：1 是直立的石墙，0 是土岸 */
export const wall = (x: number, z: number): number => smooth(120, -120, outAt(x, z));
function shore(h: number, d: number, lv: number, w: number, dep: number, g: Ground, stone: number): number {
  if (d < 0) { g.water = lv; g.veg = 0; g.surf = Surf.Mud; g.surfW = .9; return lv - dep; } const k = smooth(0, w, d), t = mix(lv + .25, Math.max(h, lv + .7), k); g.veg *= smooth(2, w * .8, d); if (d < w * .55) { g.surf = stone > .5 ? Surf.Concrete : d < 4 ? Surf.Mud : Surf.Grass; g.surfW = .85; } return t;
}
/** 荒了两百年的田：田块还分得出来，田埂长成树行 */
function fields(x: number, z: number, f: number, g: Ground): void {
  const a = .2 + .6 * Math.round(2 * wn(x, z, 2600, 49)), c = Math.cos(a), s = Math.sin(a), X = x * c + z * s + 30 * wn(x, z, 260, 50) + 8 * wn(x, z, 70, 55), Y = z * c - x * s + 26 * wn(x, z, 240, 51) + 6 * wn(x, z, 64, 56);
  let row = Math.floor(Y / 58), y0 = row * 58 + 20 * hash(row, 3), y1 = (row + 1) * 58 + 20 * hash(row + 1, 3); if (Y < y0) { y1 = y0; row--; y0 = row * 58 + 20 * hash(row, 3); } const L = 80 + 110 * hash(row, 11), U = X / L + hash(row, 7) * 9, i = Math.floor(U), e = Math.min((U - i) * L, (i + 1 - U) * L, Y - y0, y1 - Y), k = hash(i, row), n = wn(x, z, 46, 52);
  const hedge = (1 - smooth(2, 7, e + 3 * n)) * smooth(-.45, .15, wn(x, z, 88, 57)); g.veg = mix(g.veg, clamp(Math.max(hedge * .85, (k < .4 ? .75 : k < .6 ? .4 : .14) + .3 * n)), f); if (k < .4 || hedge > .4) return; g.surf = Surf.Grass; g.surfW = clamp(f * (.12 + .3 * hash(i + 5, row + 9)) * smooth(1.5, 12, e) * (.7 + .8 * n));
}
export function ground(x: number, z: number, g: Ground): void {
  const o = outAt(x, z), n = wn(x, z, 260, 44), w = wildAt(x, z); let h = plain(x, z); g.water = -Infinity; g.surf = Surf.Auto; g.surfW = 0;
  if (o < -40) { const e = Math.max(smooth(-420, -120, o + 80 * n), smooth(-50, 50, gapAt(x, z))); g.veg = Math.max(.16 + .34 * w * smooth(-.1, .5, n), e * (.5 + .45 * smooth(-.4, .1, wn(x, z, 130, 48)))); }
  else { g.veg = clamp(.55 + .4 * smooth(-60, 60, o + 60 * n + 60 * wn(x, z, 900, 45)) * smooth(-.4, .3, wn(x, z, 1500, 46))); const f = smooth(-.3, 0, wn(x, z, 1300, 27)) * smooth(40, 240, o); if (f > 0) fields(x, z, f, g); }
  let l = 0; for (const q of LOTS) { const d = lotD(q, x, z); if (d < 25) l = Math.max(l, 1 - smooth(-3, 25, d)); } if (l > 0) g.veg = mix(g.veg, .1, l); const ra = railAt(x, z); if (ra < 24) g.veg *= smooth(8, 24, ra);
  const r = riverAt(x, z); if (r && r.d < 130) h = shore(h, r.d, r.lv, 6 + 16 * (1 - wall(x, z)), Math.min(1 + r.hw * .07, .5 - r.d / 6), g, wall(x, z)); const k = lakeAt(x, z); if (k < 60) h = shore(h, k, LAKE_Y, 9, Math.min(2.2, .4 - k / 9), g, smooth(-.1, .1, wn(x, z, 300, 60))); g.h = l > 0 ? h - diveAt(x, z) : h;
}
/** 盆地推上来以前的压平：城和南郊四周十二公里是平原，再往外八公里慢慢爬上真实的山 */
const basin: TerrainPatch = { id: 'scenes:jinhe-basin', siteKey: SITE, bounds: [-20500, -20500, 21000, 23500], order: -1, changesAt: [], apply(x, z, _ch, g) {
  const h = flat(x, z), far = smooth(30, 90, Math.abs(g.h - h)); if (far <= 0) return; const n = wn(x, z, 3400, 61), d = Math.hypot((x - 200) * 1.02, (z - 1500) * .94) + 1500 * n + 500 * wn(x, z, 1200, 62), k = (1 - smooth(11500, 19500, d)) * smooth(0, 900, Math.min(x + 20500, 21000 - x, z + 20500, 23500 - z)) * far; if (k <= 0) return;
  const t = trunk(x, z), roll = smooth(9000, 14000, d) * (16 * n + 7 * wn(x, z, 900, 63)); g.h = mix(g.h, h + roll, k); if (k > .3) g.water = -Infinity; g.veg = mix(g.veg, clamp(.6 + .5 * wn(x, z, 1500, 46)), smooth(.3, .8, k)); if (k > .6) { g.surf = Surf.Grass; g.surfW = .25 * smooth(.6, 1, k) * smooth(0, 300, t.d); }
} };
/** 小河在场地以外的两头：上游到山脚，下游汇进干流 */
const stream: TerrainPatch = { id: 'scenes:jinhe-river', siteKey: SITE, bounds: RBOX, order: 31, changesAt: [], apply(x, z, _ch, g) { const r = riverAt(x, z); if (!r || r.d > 90 || g.h < r.lv - 9 || g.h > r.lv + 60) return; const was = g.water; g.h = shore(g.h, r.d, r.lv, 20, Math.min(1 + r.hw * .07, .5 - r.d / 6), g, 0); if (r.d >= 0 && was > g.h) g.water = was; } };
export const patches: TerrainPatch[] = [basin, stream];
