// 岩山市的地面：高程照海涯的精细地形，只挖出人工湖、溢洪道和几块平地。921 章核爆以后草木烧光、土石发黑。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import type { Pic, View } from '../../paper.ts';
import { css } from '../../paper.ts';
import { C as MC, mx } from '../../pal.ts';
import { BOX, HC, LAKE_LV, LOTS, ROPE, SITE, T, blastK, clamp, creekAt, dem, lakeD, lotOf, mix, noise2, outAt, rng, roadD, smooth, wildAt, wn } from './plan.ts';

const PADS = LOTS.filter(q => q.kind !== 'slide' && q.kind !== 'spa').map(q => ({ ...q, c: Math.cos(q.r), s: Math.sin(q.r), y: Math.max(dem(q.x, q.z), lakeD(q.x, q.z) < 200 ? LAKE_LV + 1.8 : 0) })), TOP = { x: ROPE.b[0], z: ROPE.b[1], y: dem(ROPE.b[0], ROPE.b[1]) + 2 };
/** 不含湖和溪的地面 */
export function base(x: number, z: number): number {
  let h = dem(x, z) + .35 * noise2(x / 74, z / 74, 431) + .08 * noise2(x / 23, z / 23, 432); const l = lakeD(x, z); /* 湖边一圈抬到水面以上，西头就是土坝 */ if (l < 190) h = mix(Math.max(h, LAKE_LV + 1.7), h, smooth(46, 190, l)); for (const q of PADS) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) + Math.abs(dz) > 420) continue; const u = Math.max(Math.abs(dx * q.c + dz * q.s) - q.a, Math.abs(dz * q.c - dx * q.s) - q.b); if (u < 60) h = mix(q.y, h, smooth(-4, 60, u)); } const t = Math.hypot(x - TOP.x, z - TOP.z); if (t < 90) h = mix(TOP.y, h, smooth(24, 90, t)); return h;
}
export const creekD = (x: number, z: number): number => creekAt(x, z)?.d ?? 1e4;
const inLot = (x: number, z: number): number => { let k = 0; for (const q of PADS) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) + Math.abs(dz) > 300) continue; k = Math.max(k, 1 - smooth(-2, 26, Math.max(Math.abs(dx * q.c + dz * q.s) - q.a, Math.abs(dz * q.c - dx * q.s) - q.b))); } return k; };
export function ground(x: number, z: number, g: Ground): void {
  const o = outAt(x, z), n = wn(x, z, 260, 433), w = wildAt(x, z); let h = base(x, z); g.water = -Infinity; g.surf = Surf.Auto; g.surfW = 0; if (o < -40) { const e = smooth(-420, -120, o + 80 * n); g.veg = Math.max(.14 + .4 * w * smooth(-.15, .45, n), e * (.55 + .45 * smooth(-.4, .1, wn(x, z, 130, 434)))); } else g.veg = clamp(.75 + .4 * smooth(-60, 60, o + 60 * n));
  const p = inLot(x, z); if (p > 0) g.veg = mix(g.veg, .1, p); const rd = roadD(x, z); if (rd < 30 && o > -60) g.veg *= smooth(8, 26, rd);
  const l = lakeD(x, z), c = creekAt(x, z); if (l < 60) { if (l < 0) { h = LAKE_LV - Math.min(7, .5 - l / 9); g.water = LAKE_LV; g.veg = 0; g.surf = Surf.Mud; g.surfW = .85; } else { const k = smooth(0, 26, l); h = mix(LAKE_LV + .25, h, k); g.veg *= smooth(1, 30, l); if (l < 5) { g.surf = Surf.Gravel; g.surfW = .85; } } }
  if (c && c.d < 90 && l > 8) { if (c.d < 0) { h = c.lv - Math.min(1, .3 - c.d / 4); g.water = c.lv; g.veg = 0; g.surf = Surf.Gravel; g.surfW = .9; } else { const e = 5 + 1.7 * Math.max(0, h - c.lv), k = smooth(0, e, c.d); h = mix(Math.min(h, c.lv + .2), h, k); if (c.d < 4) { g.veg *= .2; g.surf = Surf.Gravel; g.surfW = .8; } } }
  g.h = h;
}
export function plain(x: number, z: number): number { const h = base(x, z), c = creekAt(x, z); return c && c.d < 40 ? Math.max(h, c.lv + 3.4) : h; }

const S = lotOf('slide'), box: [number, number, number, number] = [BOX[0], BOX[1], BOX[2], BOX[3]];
/** 921：草木烧光，近处的土翻出来，远处半死不活；山坡上林子朝外倒成一片 */
export const patches: TerrainPatch[] = [{ id: 'scenes:yanshan-blast', siteKey: SITE, bounds: box, order: 1, changesAt: [T.blast], apply(x, z, ch, g) {
  if (ch < T.blast) return; const e = Math.min(x - box[0], box[2] - x, z - box[1], box[3] - z), k = blastK(x, z) * smooth(0, 500, e); if (k <= .02) return; g.veg *= 1 - smooth(.04, .3, k); if (g.water > g.h) return; const n = wn(x, z, 70, 435); g.surf = n > .1 && k > .62 ? Surf.Rubble : Surf.Mud; g.surfW = clamp(smooth(.06, .34, k) * (.8 + .3 * n));
} }];
void S;
/** 地面贴图上的焦痕：从爆心往外一层层变淡，边上碎成一块一块，再加一道道朝外的灰纹 */
let scorch: Path2D[] | undefined, rays: Path2D | undefined;
export function burnt(g: Pic, v: View): void {
  if (v.chapter < T.blast) return; const C = mx(MC.graphite, MC.soil, .22, .46); scorch ??= [.86, .7, .54, .4, .27, .15, .08, .04].map((lv, i) => { const p = new Path2D(), N = 240; for (let j = 0; j <= N; j++) { const a = j / N * 6.28318, c = Math.cos(a), s = Math.sin(a); let r = 60; while (r < 4100 && blastK(HC[0] + c * r, HC[1] + s * r) > lv) r += 24; r += 40 * noise2(c * 9 + i, s * 9, 436); if (j) p.lineTo(HC[0] + c * r, HC[1] + s * r); else p.moveTo(HC[0] + c * r, HC[1] + s * r); } p.closePath(); return p; });
  if (!rays) { rays = new Path2D(); const r = rng(921); for (let i = 0; i < 620; i++) { const a = r() * 6.283, d = 260 + r() * 2300, L = 60 + r() * 240, w = 2 + r() * 9, c = Math.cos(a), s = Math.sin(a), q = (u: number, t: number): [number, number] => [HC[0] + c * u - s * t, HC[1] + s * u + c * t]; rays.moveTo(...q(d, -w * .3)); rays.lineTo(...q(d + L * .4, -w)); rays.lineTo(...q(d + L, 0)); rays.lineTo(...q(d + L * .4, w)); rays.closePath(); } }
  scorch.forEach((p, i) => { g.fillStyle = css(C, [.2, .18, .16, .15, .16, .2, .26, .24][i]); g.fill(p); }); g.fillStyle = css(mx(MC.concrete, MC.graphite, .4, .8), .13); g.fill(rays);
}
