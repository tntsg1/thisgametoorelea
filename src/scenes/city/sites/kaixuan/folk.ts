// 凯旋城的人：125 米以内用公用的模型，再远只用几块大的面。
// 引擎会把远处占不到一个像素的三角形整档省掉。公用模型的面都很碎，一百来米外身子就没了，只剩手里的火把，
// 所以近处的人在外套和裤子里面各藏一片大的面：近看被盖住，远看还有身形。
import { folk as fine } from '../../folk.ts';
import { rng } from '../xiongshi/kit.ts';
import { BLACK, MC, STONES, abs, card, cos, jig, mx, type Mesh, type RGB } from './kit.ts';

type Opt = NonNullable<Parameters<typeof fine>[7]>;
const COAT: RGB[] = [mx(MC.canvas, MC.soil, .35), mx(MC.graphite, MC.vaultBlue, .3), mx(MC.olive, MC.graphite, .25), mx(MC.rust, MC.graphite, .35), mx(MC.concrete, MC.canvas, .4), BLACK];
/** 参数和公用的 folk 相同：脚底中心 (s,y,t)，面朝 a；near 为假时用公用的简模 */
export function folk(m: Mesh, s: number, y: number, t: number, a: number, seed: number, near: boolean, o: Opt = {}): void {
  const r = rng(seed * 97 + 13), h = o.h ?? 1.56 + r() * .26, k = h / 1.75, leg = mx(MC.graphite, MC.soil, r() * .5, .9), coat = o.coat ?? jig(COAT[seed % 6], .85 + r() * .25);
  if (!m.far && !m.mid) { fine(m, s, y, t, a, seed, near, { ...o, h, coat }); if (o.sit !== undefined) return; m.mat('plain', 'plaster', coat, { wear: .5 }); card(m, s, t, a, .142 * k, y + .72 * k, y + 1.42 * k); card(m, s, t, a + Math.PI / 2, .1 * k, y + .72 * k, y + 1.42 * k); if ((o.step ?? 0) < .1) { m.mat('plain', 'plaster', leg, { wear: .5 }); card(m, s, t, a, .14 * k, y + .06, y + .9 * k); } return; }
  const side = abs(cos(a)) < .7, w = .22 * k, d = .14 * k, A = side ? w : d, B = side ? d : w; m.mat('plain', 'plaster', leg, { wear: .5 }); m.box(s, y, t, A * .72, y + .7 * k, B * .72, { top: false }); m.mat('plain', 'plaster', coat, { wear: .5 }); m.box(s, y + .62 * k, t, A, y + 1.48 * k, B, { bottom: true }); m.mat('plain', 'plaster', mx(MC.ceramic, STONES[0], .4), { wear: .1 }); m.box(s, y + 1.5 * k, t, .1 * k, y + 1.77 * k, .1 * k);
}
