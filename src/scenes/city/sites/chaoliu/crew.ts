// 涡轮阵里干活的人和机器，也是看出涡轮有多大的参照物。书里没有写怎么检修，全是推测：硬壳潜水服两米二高，潜水器五米长，一次来两人一机。
import { MC, mx, type Pen, type RGB } from '../haiya1/lib.ts';

const SHELL: RGB = mx(MC.ceramic, MC.concrete, .1), ORANGE: RGB = mx(MC.hazard, MC.rust, .2), DARK: RGB = mx(MC.graphite, MC.vaultBlue, .3, .5), STEEL: RGB = mx(MC.alloy, MC.graphite, .4), LIGHT: RGB = [1, .93, .78];
type V = [number, number, number];
/** 硬壳潜水服：一节一节的圆壳，背上两只气瓶，脸前一块深色圆窗 */
export function suit(p: Pen, reach: boolean): void {
  const m = p.f(), n = p.lod > 2 ? 12 : 6, c = (pts: V[], r: number[]) => m.limb(pts, r, n, true); m.mat('metal', 'concrete', SHELL, { wear: .2 }); c([[0, .95, 0], [0, 1.15, 0], [0, 1.5, 0], [0, 1.68, 0]], [.3, .36, .38, .26]); c([[0, 1.66, 0], [0, 1.78, 0], [0, 1.98, 0], [0, 2.1, 0]], [.2, .27, .25, .1]); for (const g of [-1, 1]) { c([[g * .17, .98, 0], [g * .19, .6, .02], [g * .2, .12, 0]], [.17, .15, .14]); const h: V = reach ? [g * .34, 1.5, .78] : [g * .52, .86, .2]; c([[g * .38, 1.5, 0], [g * .5, 1.22, reach ? .3 : .06], h], [.13, .12, .1]); }
  m.mat('plain', 'concrete', ORANGE, { wear: .2 }); for (const g of [-1, 1]) { m.box(g * .2, 0, .05, .13, .14, .22); c([[g * .14, 1.02, -.42], [g * .14, 1.62, -.42]], [.12, .12]); } m.mat('plain', 'concrete', DARK, {}); c([[0, 1.88, .18], [0, 1.88, .28]], [.17, .14]); if (p.lod > 2) { m.mat('seam', 'concrete', LIGHT, { lit: .8 }); for (const g of [-1, 1]) c([[g * .2, 2, .18], [g * .2, 2, .26]], [.05, .05]); }
}
/** 工作潜水器，浮在海床上方：圆舱、透明的头、两只机械手、四个推进器 */
export function tug(p: Pen): void {
  const m = p.f(2.2), lod = p.lod, n = lod > 2 ? 18 : 10, c = (pts: V[], r: number[], k = n) => m.limb(pts, r, k, true); m.mat('metal', 'concrete', ORANGE, { wear: .25 }); c([[-2.6, 0, 0], [-2.2, 0, 0], [-1, 0, 0], [.9, 0, 0], [1.3, 0, 0]], [.4, .9, 1.1, 1.1, 1.02]); m.mat('plain', 'concrete', DARK, {}); c([[1.3, 0, 0], [1.9, 0, 0], [2.2, 0, 0]], [.96, .7, .2]); m.mat('metal', 'concrete', SHELL, { wear: .2 }); m.box(-.5, .9, 0, 1.2, 1.5, .55); for (const g of [-1, 1]) { m.box(0, -1.5, g * .9, 1.9, -1.32, .09, { bottom: true }); m.bar([-.9, -.7, g * .8], [-.9, -1.4, g * .9], .1); m.bar([.9, -.7, g * .8], [.9, -1.4, g * .9], .1); }
  if (lod < 2) return; m.mat('metal', 'concrete', STEEL, { wear: .2 }); for (const g of [-1, 1]) { for (const s of [-2, .2]) c([[s - .3, .2, g * 1.35], [s + .3, .2, g * 1.35]], [.34, .34], 10); c([[1, -.8, g * .5], [2.1, -1, g * .7], [2.9, -.6, g * .45]], [.09, .08, .06], 6); } m.mat('seam', 'concrete', LIGHT, { lit: 1 }); for (const g of [-1, 1]) c([[1.1, 1, g * .6], [1.3, 1, g * .6]], [.13, .15], 8);
}
