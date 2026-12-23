// 招牌：一块底板加立体字。写在 +t 一面，从 +t 往回看是正的。
import { hanzi } from '../hanzi.ts';
import type { RGB } from '../city.ts';
import { T, jig, type Pen } from './kit.ts';

/** y 是字的底边，h 是字高。post 为真时两根立柱落地；bare 为真时不要底板，只有字和背后的横梁 */
export function plaque(p: Pen, txt: string, y: number, h: number, o: { c?: RGB; ink?: RGB; seed?: number; wear?: number; post?: boolean; bare?: boolean } = {}) {
  const m = p.f(), { c = T.plank, ink = T.white, seed = 1, wear = .5 } = o, n = [...txt].length, L = n * h * 1.18 - h * .18, a = L / 2 + h * .34;
  if (o.bare) { m.mat('metal', 'rust', T.steel, { seed, wear: .7 }); for (const e of [.18, .82]) m.bar([-a, y + h * e, -.06], [a, y + h * e, -.06], .07); } else { m.mat('plain', 'bark', c, { seed, wear }); m.box(0, y - h * .24, 0, a, y + h * 1.24, .05, { bottom: true }); if (p.lod > 2) { m.mat('plain', 'bark', jig(c, .7), { seed: seed + 1, wear }); for (const e of [-1, 1]) m.box(e * a, y - h * .28, 0, .05, y + h * 1.28, .08, { bottom: true }); for (const v of [y - h * .28, y + h * 1.24]) m.box(0, v, 0, a, v + .06, .08, { bottom: true }); } }
  if (o.post) { m.mat('plain', 'bark', T.old, { seed, wear: .8 }); for (const e of [-1, 1]) m.bar([e * (a - .1), p.h(e * (a - .1), 0) - .4, -.08], [e * (a - .1), y + h * 1.3, -.08], Math.max(.1, h * .14)); }
  if (p.lod < 2) return; m.mat('plain', 'plaster', ink, { seed: seed + 3, wear: wear * .7 }); hanzi(m, txt, -L / 2, y, .07, h, { d: .04 });
}
