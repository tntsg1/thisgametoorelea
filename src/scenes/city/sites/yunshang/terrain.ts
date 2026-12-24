// 云上市的地面：高程照真实地形（两米到五米半的平原），挖出江、支流、运河、湖、沉下去的低地和弹坑，江边垒起防汛堤。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, noise2, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';
import { dig } from './digs.ts';
import { CLV, FLOOD, LV, SITE, UP, DOWN, burnAt, creekD, farmAt, holeAt, lakeD, mainD, marshAt, outAt, outerD, placeAt, riverD, sinkAt, tribD, weightAt } from './plan.ts';

/** 不含水面的地面：城里填高过，比城外高一米左右 */
const base = (x: number, z: number) => mix(clamp(dem(x, z), 2.5, 6), 4.3 + .35 * wn(x, z, 1700, 40), smooth(500, -700, outAt(x, z))) + .16 * noise2(x / 74, z / 74, 41) + .05 * noise2(x / 23, z / 23, 42);
/** 防汛堤：离岸 6–60 米垒到五米六，往里缓缓落回地面 */
const levee = (h: number, d: number, city: number) => Math.max(h, mix(4.4, 5.6, city) - 1.4 * smooth(70, 190, d));
/** 桥面和高架按它走：不低于堤顶，低地里也不跟着下去 */
export const plain = (x: number, z: number): number => { const h = base(x, z), d = mainD(x, z); return d < 190 ? Math.max(h, 5.6 - 1.2 * smooth(60, 190, d)) : h; };
/** 岸：d 离水边多少米，lv 水位，dep 深度，w 岸坡宽，stone 是不是砌石 */
function shore(h: number, d: number, lv: number, w: number, dep: number, g: Ground, stone: number): number {
  if (d < 0) { g.water = lv; g.veg = 0; g.surf = Surf.Mud; g.surfW = .9; return lv - dep; }
  if (d < w * .8) { g.surf = stone > .5 ? Surf.Concrete : Surf.Mud; g.surfW = stone > .5 ? .9 : .75 * (1 - smooth(w * .4, w * .8, d)); } g.veg *= stone > .5 ? smooth(4, 30, d) * .5 + .1 : smooth(w * .3, w, d);
  return mix(lv + .15, Math.max(h, lv + .6), stone > .5 ? smooth(0, w, d) : smooth(-2, w, d));
}
export function ground(x: number, z: number, g: Ground): void {
  const o = outAt(x, z), n = wn(x, z, 260, 43), city = smooth(-150, -900, o); let h = base(x, z); g.water = -Infinity;
  // 城里：院子和空地长着草，树靠街坊自己种；城外：有人种的田、荒田和芦苇荡
  if (o < -40) { const e = smooth(-620, -150, o + 90 * n); g.veg = Math.max(.1 + .22 * smooth(-.1, .5, n), e * (.3 + .4 * smooth(-.4, .1, wn(x, z, 130, 44)))); g.surf = Surf.Auto; g.surfW = 0; }
  else { const m = marshAt(x, z), f = farmAt(x, z); /* 离城越远越接近没人动过的野地，和范围外的真实地形接得上 */ const a = smooth(300, 2600, o + 500 * wn(x, z, 1400, 48)); g.veg = f < 1 ? .08 : mix(mix(.3 + .4 * smooth(.05, .4, wn(x, z, 380, 45)), .96, a), .3, m * (1 - .6 * a)); g.surf = f < 1 ? Surf.Farmland : m > .45 ? Surf.Grass : Surf.Auto; g.surfW = f < 1 ? .5 * (1 - smooth(.9, 1, f)) : m > .45 ? .5 * smooth(.45, .8, m) : 0; h -= .9 * smooth(.5, 1, m) * smooth(.92, 1.25, f); }
  const b = burnAt(x, z); if (b > 0) { g.veg *= 1 - .8 * b; g.surf = Surf.Dirt; g.surfW = Math.max(g.surfW, .5 * b); }
  // 低地：沉下去的城区和城外湿地里的浅水
  const s = sinkAt(x, z); if (s > 0) { h -= s; if (h < FLOOD + .5) { g.water = FLOOD; g.surf = Surf.Mud; g.surfW = .7; g.veg *= .3; } }
  else if (o > 60 && h < 2.35) { const w = marshAt(x, z), y = 1.6 + .35 * wn(x, z, 300, 46); if (w > .5) { h = Math.min(h, mix(h, y, smooth(.5, .8, w))); if (h < 1.75) { g.water = 1.62; g.surf = Surf.Mud; g.surfW = .7; g.veg = .1; } } }
  const p = placeAt(x, z); if (p) g.veg = Math.min(g.veg, .06);
  if (!p) { const c = holeAt(x, z); if (c) { h += c; if (h < 1.7 && c < 0) g.water = Math.max(g.water, 1.55); if (c < -.4) { g.surf = Surf.Mud; g.surfW = .8; g.veg = 0; } } }
  // 湖、运河、支流、江，由小到大，后面的盖住前面的
  const k = lakeD(x, z); if (k < 60) h = shore(h, k, 1.7, 26, Math.min(3.2, .4 - k / 26), g, 0);
  // 运河水位比江高半米多，到河口平缓地降下来，不然两片水之间有一道台阶
  const t = tribD(x, z), r = mainD(x, z), c = creekD(x, z), cl = c < 26 ? mix(LV, CLV, smooth(10, 320, Math.min(t, r))) : CLV; if (c < 26) h = c < 0 || h > cl ? shore(h, c, cl, city > .4 ? 2.4 : 9, Math.min(1.9, .5 - c / 4), g, city) : h;
  if (t < 60) { const e = shore(levee(h, t, city * .4), t, LV, city > .4 ? 3 : 16, Math.min(4.5, .7 - t / 6), g, city); h = c < 0 && t > 0 ? Math.min(h, e) : e; if (c < 0 && t > 0) { g.water = cl; g.veg = 0; } }
  if (r < 190) { const l = levee(h, r, city), e = shore(l, r, LV, city > .4 ? 4 : 34, Math.min(11, 1.2 - r / 9), g, city), cut = Math.min(t, c) < 3 && r > 0; h = cut ? h : e; }
  if (p) { const y = dig(p, x, z, h); if (y < h - .3) { h = y; g.surf = Surf.Concrete; g.surfW = .8; g.veg = 0; if (h < LV) { g.water = LV; g.surf = Surf.Mud; } } }
  g.h = h;
}
void riverD;
/** 城外的江：上游接到天水大江，下游入海。水面和海一样高，到了海里就交给引擎 */
const BIG = 330, box = (p: [number, number][], m: number): [number, number, number, number] => [Math.min(...p.map(q => q[0])) - m, Math.min(...p.map(q => q[1])) - m, Math.max(...p.map(q => q[0])) + m, Math.max(...p.map(q => q[1])) + m];
const carve = (id: string, p: [number, number][], m: number): TerrainPatch => ({ id: 'scenes:yunshang-' + id, siteKey: SITE, bounds: box(p, m), order: 12, apply(x, z, _ch, g) {
  const v = weightAt(x, z); if (v >= 1 || v <= 0 && g.h < -.2 && g.water < -1e8 /* 已经是海或天水大江 */) return; const d = Math.min(outerD(x, z), mainD(x, z)); if (d > BIG) return; const n = wn(x, z, 210, 47);
  if (d < 0) { g.h = LV - Math.min(11, 1 - d / 14); g.water = LV; g.veg = 0; g.surf = Surf.Mud; g.surfW = .9; return; }
  // 滩地：近水是泥滩，再往里是芦苇，然后是矮堤
  const w = 70 + 60 * n, k = smooth(0, w, d); g.h = mix(LV + .1, Math.max(g.h, 1.2), k) + .9 * smooth(150, 190, d) * smooth(260, 215, d); g.veg *= smooth(w * .7, w * 1.6, d); if (d < w * .7) { g.surf = Surf.Mud; g.surfW = .85; } else if (d < w * 1.8) { g.surf = Surf.Grass; g.surfW = .6; }
} });
export const patches: TerrainPatch[] = [carve('up', UP, 1000), carve('down', DOWN, 2800)];
