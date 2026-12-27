// 山村的土坯房。样子是推测。
import type { Era } from '../lima/kit.ts';
import { DIRT, MC, MUD, PALEWOOD, STONE, Site, THATCH, abs, cos, hash, jig, mx, rng, round, sin, wood, type P, type Pen, type RGB } from '../shitou/kit.ts';
export * from '../shitou/kit.ts';
export { bushes, fence } from '../tiandu/kit.ts';
export { rick } from '../lima/kit.ts';
export { woodpile } from '../../north/kit.ts';
export const here = (e: Era): Site => new Site(e, [0, 0], 0);
const WALL: RGB[] = [mx(MC.sand, MC.rust, .24, .92), mx(MC.sand, MC.soil, .35), mx(MC.soil, MC.rust, .3, 1.05), mx(MC.sand, MC.ceramic, .25, .94)], BAND: RGB[] = [mx(MC.rust, MC.soil, .3, .9), mx(MC.ceramic, MC.sand, .4), mx(MC.graphite, MC.soil, .5)];
/** 土坯房：a、b 半长半宽，门朝 −t。四坡厚草顶，前面一条矮廊；left 没人住了：顶塌一块、门用木板钉上 */
export function mudhut(p: Pen, a: number, b: number, seed: number, left: boolean): void {
  const m = p.f(), L = p.lod, r = rng(seed * 17 + 3), h = 2.3, c = jig(WALL[seed & 3], left ? .8 : 1), v = 1.5, W = { seed, wear: left ? .9 : .5, green: left ? .3 : 0 }; m.mat('plain', 'dirt', jig(MUD[0], .85), { seed, wear: .7 }); m.box(0, -.8, -v / 2, a + .5, .3, b + .5 + v / 2); m.mat('plain', 'plaster', c, W); m.box(0, .3, 0, a, h + .3, b); m.mat('plain', 'plaster', BAND[seed % 3], W); if (L > 0) m.box(0, .3, 0, a + .015, .85, b + .015);
  const D = (hash(seed, 2) - .5) * a; if (L > 0) { m.mat('plain', 'concrete', mx(MC.graphite, MC.soil, .2, .4)); if (!left) m.box(D, .3, -b - .02, .5, 2.15, .04); for (const s of [-a * .66, a * .66]) if (abs(s - D) > 1) m.box(s, 1.25, -b - .02, .28, 1.75, .04); wood(m, PALEWOOD, seed, .8); if (left) for (let i = 0; i < 4; i++) m.bar([D - .6, .6 + i * .45, -b - .06], [D + .6, .7 + i * .42, -b - .06], .12); for (const f of [-1, 1]) m.box(D + f * .55, .3, -b - .03, .06, 2.25, .07); const n = round(a * 2 / 2.2); for (let i = 0; i <= n; i++) m.tube(-a + i * 2 * a / n, .2, -b - v + .15, .08, h - .05, .07, L > 2 ? 7 : 4); m.box(0, h - .12, -b - v + .15, a + .1, h + .02, .07, { bottom: true }); }
  /* 草顶：两层，外面一层出檐，里面一层撑出厚度 */ const E = .7, y0 = h - .28, H = h + .3 + b * .95, F = -b - v - .25, B = b + E, R = a * .45, th: RGB = left ? mx(THATCH[seed % 3], MC.graphite, .35) : THATCH[seed % 3], bot: P[] = [[-a - E, F], [a + E, F], [a + E, B], [-a - E, B]], z = (F + B) / 2 + .25, top: P[] = [[-R, z - .12], [R, z - .12], [R, z + .12], [-R, z + .12]]; m.mat('plain', 'grass', th, { seed, wear: .7, green: left ? .5 : .05 }); m.loft(bot, bot.map((q): P => [q[0] * .995, q[1]]), y0, y0 + .24, { flat: true }); m.loft(bot, top, y0 + .24, H, { flat: true }); m.mat('plain', 'grass', jig(th, .8), { seed: seed + 1, wear: .7 }); m.box(0, H - .1, z, R + .25, H + .14, .22); m.mat('plain', 'bark', jig(PALEWOOD, .5)); m.quad([[-a - E, y0, F], [a + E, y0, F], [a + E, y0, B], [-a - E, y0, B]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  if (left && L > 1) { m.mat('plain', 'concrete', mx(MC.graphite, MC.soil, .3, .5)); const s = (r() - .5) * a, q = .55, y = y0 + .24 + (H - y0 - .24) * q, t = F + (z - .12 - F) * q; m.limb([[s - .9, y - .1, t - .1], [s, y + .1, t], [s + .8, y + .15, t + .1]], [.3, .55, .25], 7, true); } void [STONE, DIRT, cos, sin];
}
