// 鱼叉号：南海联盟的战舰。原文只写了它是南海联盟的船。外形是推测：联盟有反应堆和潜艇制造厂，水面舰按战前技术做成内倾隐身船型，
// 垂直发射、综合桅杆、近防炮、直升机平台，长 112 米。单位米，船头朝 +z。
import { on } from './craft.ts';
import { deckAt, K } from './destroyer.ts';
import { B, Convex, ngon, rect, type V3 } from './geo.ts';
import { anchor, bitts, blocks, ciws, edge, fence, glaze, hatchd, house, hullS, lids, plating, rafts, repaint, stealthGun, stern, vent, windlass } from './naval.ts';

export const HT = 6.0;
const Z: V3 = [0, 0, 1];
/** 反舰导弹发射箱：四联，斜着朝舷外 */
const quad = (b: B) => { b.m('dark').box([0, .25, 0], [1.9, .5, 2.4], .02); b.at([0, 1.25, 0], [0, 0, -.35], () => { for (const x of [-.46, .46]) for (const y of [-.44, .44]) { b.m('house').cyl([-1.9 + 0 * x, y, x], [1.9, y, x], .40, .40, .03, 16); b.m('dark').cyl([1.9, y, x], [1.98, y, x], .42, .42, .02, 16); for (const q of [-1.1, 0, 1.1]) b.ring([q, y, x], [1, 0, 0], .41, .03, 16, 4); } }); };
export const harpoon = (b: B) => repaint(b, { paint: 'npaint', house: 'nhouse' }, () => {
  const S = hullS([[-56, 5.6, 9.2, 5.6, 5.5, 2.6], [-46, 5.9, 9.1, 6.4, 4.9, 2.8], [-34, 6.1, 9.0, 6.8, 2.4, 3.2], [0, 6.2, 9.0, 7.0, K, 3.8], [22, 5.7, 9.2, 6.3, K, 3], [38, 4.2, 9.8, 4.0, K, 2.2], [50, 2.0, 10.5, 1.5, 1.8, 1.7, .25], [56, .3, 11, .15, 2.5, 1.5, .55]], HT), at = deckAt(S), y = (z: number) => at(z)[1];
  plating(b, S, S.u(-56, -42, -28, -14, 0, 14, 27, 38, 47, 56), { t: .09, nw: 2, nu: 3 }); blocks(b, S, S.u(-30, -20, -10, 0, 10, 20, 30)); stern(b, [-3.1, 3.1], 3.2, -47, 1.55, { top: 4.9, rud: [-3.1, 3.1], hr: 2.6, Ls: 12, blades: 5 }); for (const v of [.06, .94]) anchor(b, S, S.u(48)[0], v, .75);
  // 上层建筑：一整块内倾的墙面
  const y0 = y(0) - .15, G = house(b, y0, y0 + 5.4, [-31, 23, 6.0], [-30, 17.6, 4.7], { cut: 3.4 }), B1 = house(b, y0 + 5.4, y0 + 8.6, [-1, 15.6, 4.6], [0, 12.6, 3.7], { cut: 2.6 }), F = house(b, y0 + 5.4, y0 + 9.4, [-19, -8, 3.4], [-18, -9.4, 2.5], { cut: .6 });
  glaze(b, B1, [0, y0 + 7.5, 8], Z, 3.4, .75, 4, .35); b.both(() => { glaze(b, B1, [2.4, y0 + 7.5, 10], [1, 0, 1], 2.6, .75, 4, .35); glaze(b, B1, [0, y0 + 7.5, 6.6], [1, 0, 0], 6.0, .75, 7, .35); });
  // 综合桅杆：棱台，四面相控阵
  const q = (h: number, w: number, z: number): V3[] => [[-w, h, z - w], [w, h, z - w], [-w, h, z + w], [w, h, z + w], [-w * 1.25, h, z], [w * 1.25, h, z], [0, h, z - w * 1.25], [0, h, z + w * 1.25]], M = Convex.hull([...q(y0 + 8.6, 2.7, 5.2), ...q(y0 + 16.4, 1.5, 5.0)]).tidy(); b.m('house').conv(M, .06); for (const [h, w, k] of [[y0 + 11.4, 1.5, 'panel'], [y0 + 14.4, .8, 'panel']] as const) for (const d of [[1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1]] as V3[]) { const [p, n] = M.hit([0, h, 5.1], d); b.aim(p, n, () => { b.m('dark').prism(ngon(8, w * 1.12, 0, 0, Math.PI / 8), -.02, .07, { b: .02 }); b.m(k).prism(ngon(8, w, 0, 0, Math.PI / 8), .05, .12, { b: .02 }); }); }
  b.m('house').cyl([0, y0 + 16.4, 5], [0, y0 + 17.2, 5], .9, .8, .03, 20); b.m('white').ball([0, y0 + 18, 5], 1.0, 20); b.m('dark'); for (const s of [-1, 1]) b.stick([s * .9, y0 + 16.4, 4.4], [s * 1.0, y0 + 21, 4.3], .04, 5);
  // 排气塔：格栅
  b.m('black').box([0, y0 + 9.42, -13.7], [3.6, .1, 6.8], .02); b.m('dark'); for (let i = 0; i < 9; i++) b.box([0, y0 + 9.5, -16.8 + i * .78], [3.7, .1, .08], 0); b.both(() => { const [p, n] = F.hit([0, y0 + 7.2, -13.6], [1, 0, 0]); b.aim(p, n, () => { b.m('black').prism(rect(5.4, 1.8, .1), -.02, .03); b.m('dark'); for (let i = 0; i < 9; i++) b.box([0, -.8 + i * .2, .05], [5.3, .05, .12], 0); }); });
  // 前甲板：主炮、垂直发射、近防炮
  b.at([0, y(37), 37], 0, () => stealthGun(b, 1.05, .08)); b.at([0, y(28.4) - .02, 28.4], 0, () => lids(b, 4, 8)); b.at([0, y0 + 5.4, 18.4 - .6], 0, () => { b.m('house').cyl([0, -.1, 0], [0, .5, 0], 1.1, 1.1, .02, 20); b.at([0, .5, 0], 0, () => ciws(b, 0, .1)); }); b.at([0, y0 + 5.4, -27], 0, () => ciws(b, Math.PI, .2)); b.at([0, y(46), 46], 0, () => windlass(b, .8, 3));
  b.at([1.6, y0 + 5.4, -4.2], 0, () => quad(b)); b.at([-1.6, y0 + 5.4, -6.6 + .2], [0, Math.PI, 0], () => quad(b)); b.at([0, y0 + 5.4, -22.6], 0, () => lids(b, 6, 4));
  // 机库、飞行甲板
  { const [p, n] = G.hit([0, y0 + 2.6, -28], [0, 0, -1]); b.aim(p, n, () => { b.m('dark').prism(rect(5.0, 4.5, .1), -.02, .06); b.m('house', .8); for (let i = 0; i < 11; i++) b.box([0, -2.0 + i * .4, .08], [4.7, .34, .06], .01); }); } const yd = y(-43) + .10; b.m('white'); b.ring([0, yd, -43], [0, 1, 0], 3.6, .09, 40, 4); b.box([0, yd, -43], [.24, .04, 2.6], 0).box([-.9, yd, -43], [.24, .04, 2.6], 0).box([.9, yd, -43], [.24, .04, 2.6], 0).box([0, yd, -43], [1.6, .04, .24], 0).box([0, yd, -51.6], [9.8, .04, .2], 0).box([0, yd, -33], [9.8, .04, .2], 0); b.both(s => { b.box([4.9, yd, -42.3], [.2, .04, 18.6], 0); const P = edge(S, S.u(-55)[0], S.u(-32)[0], 8, s, -.6, -.1); b.m('dark'); for (let i = 0; i < 8; i++) { const a = P[i], c = P[i + 1]; b.stick(a, c, .03, 4); b.stick([a[0] - s * .7, a[1], a[2]], a, .03, 4); b.stick([a[0] - s * .7, a[1], a[2]], c, .015, 3); } b.m('white'); });
  hatchd(b, G, y0 + .2, [0, 0, 12], [1, 0, 0]); hatchd(b, G, y0 + .2, [0, 0, -18], [1, 0, 0]); b.both(s => { for (const [z, w] of [[-6, 5.6], [-24, 3.0]] as const) { const [p, n] = G.hit([0, y0 + 1.9, z], [1, 0, 0]); b.aim(p, n, () => { b.m('black').prism(rect(w + .1, 2.5, .1), -.02, .012); b.m('house', .94).prism(rect(w, 2.4, .08), -.01, .03, { b: .01 }); b.m('dark'); for (const x of [-w * .4, w * .4]) b.box([x, -1.1, .05], [.3, .1, .05], 0); }); } fence(b, edge(S, S.u(23)[0], S.u(47)[0], 9, s), 2.2); b.at([4.1, y0 + 5.4, 10 - 26], 0, () => rafts(b, 2)); const p = at(-54, .1); bitts(b, [p[0], p[1], -54]); const c = at(43, .1); bitts(b, [c[0], c[1], 43]); vent(b, [2.8, y0 + 5.4, 14.6 - 12], .2, .5); });
  void on;
});
