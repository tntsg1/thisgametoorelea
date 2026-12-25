// 府山基地（731–）：府山东北脚的一处军事基地。布局见 plan.ts，建筑见 base.ts，构件见 bits.ts。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, smooth } from '../../../../shared/noise.ts';
import { Z, within, wn, type Site, type SiteDef } from '../../site.ts';
import { fushanBase, fushanMill } from './base.ts';
import { dem } from './dem.ts';
import { BOX, LINES, PAD, SITE, T, boreAt, graded, millAt, padAt, way } from './plan.ts';

const base = (x: number, z: number) => graded(x, z, dem(x, z)), place = within([['fs:base', PAD]]);
/** 离修过的地面多远：场坪外六十米、公路外四十米、风车脚下十几米以内都算 */ const outAt = (x: number, z: number) => Math.min(padAt(x, z) - 60, way(x, z)[0] - 42, millAt(x, z) - 16);
const weight = (x: number, z: number) => { const e = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return e <= 0 ? 0 : (1 - smooth(0, 74, outAt(x, z) + 16 * wn(x, z, 60, 3))) * smooth(0, 34, e); };
/** 山壁削开的地方露着石头，场坪上是踩实的土，铺的碎石和混凝土画在 base.ts 里 */
function ground(x: number, z: number, g: Ground): void {
  g.water = -Infinity; const h = base(x, z), d = padAt(x, z), e = 3, st = Math.hypot(base(x + e, z) - base(x - e, z), base(x, z + e) - base(x, z - e)) / (2 * e), raw = smooth(.5, 2.5, Math.abs(h - dem(x, z))), n = wn(x, z, 34, 11);
  g.h = h + (d > 3 ? n * .5 * smooth(3, 14, d) * (1 - smooth(12, 7, way(x, z)[0])) : 0); if (d < 0) { const k = wn(x, z, 21, 12) + .5 * n; g.surf = Surf.Dirt; /* 不用碎石：引擎会在碎石地上撒大石头 */ g.surfW = .7 + .25 * clamp(k); g.veg = .04 * smooth(-9, 0, d); return; }
  const rock = clamp((st - .62) * 2.4 + .35 * n) * Math.max(raw, smooth(1, 1.6, st)); g.surf = rock > .25 ? Surf.Rock : Surf.Dirt; g.surfW = rock > .25 ? clamp(.4 + rock * .6) : raw * .24 * (1 - smooth(4, 26, d)); g.veg = clamp(.86 * (1 - rock) * (1 - .55 * raw) * smooth(-2, 22, d + 8 * n));
}
/** 740 章起洞口往山里挖进去的一截 */
const bores: TerrainPatch = { id: 'fushan:bores', siteKey: SITE, bounds: [60, 190, 100, 470], order: 40, changesAt: [T.dig], apply(x, z, ch, g) { const y = ch >= T.dig ? boreAt(x, z) : undefined; if (y !== undefined) { g.h = y; g.veg = 0; g.surf = Surf.Dirt; g.surfW = 1; } } };

const open = (): Site => ({
  center: [200, 280], weight, plain: base, ground, region: [[BOX[0], BOX[1]], [BOX[2], BOX[1]], [BOX[2], BOX[3]], [BOX[0], BOX[3]]], lines: LINES, zone: (x, z) => place(x, z) ? Z.Place : Z.Wild, dense: () => 0, wild: () => .7, ruin: () => 0, places: [fushanBase, fushanMill], place, lit: (_id, ch) => ch >= T.taken, /* 在“天国”里：601–830 章草木枯死 */ gloom: [601, 830],
});
export const fushan: SiteDef = { id: 'fushan', siteKey: SITE, bounds: BOX, top: 40, changesAt: [T.taken, T.dig, T.done, T.rail, T.late, T.wind], patches: [bores], open };
