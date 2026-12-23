// 霜矛村子中间的空场。原文写到的手艺：远方带来的风干肉做法（213），自家养鸡卖鸡蛋（222），篝火边跳舞（223），
// 虫胶做的黑、红两色染料（228），挤奶卖奶（213），族长的屋子坐得下一圈人（283）。摆法是推测。
import { rng } from '../../../shared/noise.ts';
import { C as MC, mx } from '../pal.ts';
import { Site, T, bushes, cabin, crate, face, fence, fire, jig, log, oil, trees, woodpile, type Occ, type Pen } from './kit.ts';

const RED = mx(MC.rust, MC.hazard, .18, .82), BLACK = mx(MC.graphite, MC.soil, .15, .7), MEAT = mx(MC.rust, MC.soil, .5, .72);
/** 晾肉架：两头人字木架，三道横杆，一条条肉挂着 */
function rack(p: Pen, w: number, seed: number) {
  const m = p.f(), r = rng(seed), n = p.lod > 2 ? 6 : 4; for (const s of [-w, 0, w]) for (const e of [-1, 1]) log(m, [s, -.3, e * .9], [s, 2.5, -e * .12], .07, n, T.log, seed); const rows: [number, number][] = [[2.3, 0], [1.62, -.36], [1.62, .36]]; for (const [y, t] of rows) log(m, [-w - .3, y, t], [w + .3, y, t], .045, n, T.log, seed); if (p.lod < 2) return;
  for (const [y, t] of rows) for (let s = -w + .2; s < w; s += p.lod > 2 ? .24 : .7) { if (r() < .1) continue; const h = .5 + r() * .4, b = p.lod > 2 ? .07 : .24; m.mat('plain', 'plaster', jig(MEAT, .8 + r() * .5), { seed: Math.floor(s * 9), wear: .6 }); m.box(s, y - h, t, b, y + .03, .018, { bottom: true }); }
}
/** 熏房：木板小屋，屋檐下的缝冒烟 */
const smokehouse = (p: Pen) => { cabin(p, { w: 1.8, d: 1.8, h: 2.7, wall: 'plank', roof: 'plank', chim: false, lit: 0, seed: 213 }); const m = p.f(); m.mat('plain', 'plaster', T.dark, { soot: 1 }); for (const e of [-1, 1]) m.box(e * 1.84, 2.2, 0, .02, 2.42, 1.4, { bottom: true }); };
/** 染坊：四口大缸、搅棍、棚子，染好的布挂在长竿上，一半黑一半红 */
function dye(p: Pen) {
  const m = p.f(), n = p.lod > 2 ? 18 : 9; for (const [i, s] of [-3.4, -1.2, 1, 3.2].entries()) { m.mat('plain', 'concrete_worn', mx(MC.soil, MC.rust, .35), { seed: i, wear: .7 }); m.tube(s, -.1, 0, .62, .55, .86, n, false); m.tube(s, .55, 0, .86, 1.05, .74, n, false); m.mat('plain', 'plaster', i % 2 ? BLACK : RED); m.tube(s, .9, 0, .74, .93, .74, n); if (p.lod > 2) log(m, [s - .2, .7, .1], [s + .7, 2, -.3], .03, 5, T.cut, i); }
  for (const s of [-4.6, 0, 4.6]) for (const t of [-1.4, 1.4]) log(m, [s, -.3, t], [s, t < 0 ? 2.5 : 2.9, t], .08, 6, T.log); m.mat('plain', 'corrugated', mx(T.tin, MC.rust, .35), { wear: .9 }); for (const f of [1, -1]) face(m, [[-5, 2.5 + f * .02, -1.8], [5, 2.5 + f * .02, -1.8], [5, 3 + f * .02, 1.8], [-5, 3 + f * .02, 1.8]], [0, f, -f * .14]);
  for (const s of [-5, -1.7, 1.7, 5]) log(m, [s, -.3, 4], [s, 3.1, 4], .07, 6, T.log); log(m, [-5.3, 3, 4], [5.3, 3, 4], .05, 6, T.log); for (let i = 0; i < 9; i++) { const s = -4.4 + i * 1.1, h = 1.7 + (i * 7 % 4) * .22, c = jig(i % 3 === 1 ? BLACK : i % 3 ? mx(RED, MC.canvas, .25) : RED, .9 + (i % 4) * .07), k = p.lod > 2 ? 4 : 1; m.mat('curtain', 'plaster', c, { seed: i, wear: .3 }); for (const f of [1, -1]) for (let j = 0; j < k; j++) { const a = -.46 + j * .92 / k, b = a + .92 / k, u = (v: number) => 4 + f * .012 + Math.sin(v * 9 + i) * .1; face(m, [[s + a, 3 - h, u(a)], [s + b, 3 - h, u(b)], [s + b, 3.02, 4 + f * .012], [s + a, 3.02, 4 + f * .012]], [0, 0, f]); } }
  if (p.lod > 2) for (let i = 0; i < 5; i++) crate(m, 5.6 + (i % 2) * .5, -1 + i * .5, .22, .22, .3, T.old, 0, i);
}
/** 鸡舍：架高的木箱、斜板、下蛋的格子 */
function coop(p: Pen) {
  const m = p.f(); for (const s of [-1.7, 1.7]) for (const t of [-.8, .8]) log(m, [s, -.3, t], [s, .8, t], .06, 5, T.log); m.mat('plain', 'bark', T.plank, { wear: .8, seed: 222 }); m.box(0, .8, 0, 1.9, 2, .95, { bottom: true }); m.mat('plain', 'corrugated', T.tin, { wear: 1 }); for (const f of [1, -1]) face(m, [[-2.2, 2 + f * .02, -1.3], [2.2, 2 + f * .02, -1.3], [2.2, 2.5 + f * .02, 1.3], [-2.2, 2.5 + f * .02, 1.3]], [0, f, -f * .2]);
  if (p.lod < 2) return; m.mat('plain', 'bark', T.old); m.bar([-1, .85, 1], [-1.4, 0, 2.6], .4, .04); m.mat('plain', 'concrete', T.dark); m.box(-1, .85, .96, .26, 1.4, .02, { bottom: true }); for (let i = 0; i < 4; i++) m.box(.1 + i * .45, 1.1, .96, .18, 1.45, .02, { bottom: true });
}
/** 奶站：长桌和一排奶桶 */
function milk(p: Pen) { const m = p.f(), n = p.lod > 2 ? 12 : 6; m.mat('plain', 'bark', T.plank, { wear: .7 }); m.box(0, .72, 0, 1.6, .8, .5, { bottom: true }); for (const s of [-1.4, 1.4]) m.box(s, 0, 0, .06, .72, .45); m.mat('metal', 'concrete', mx(MC.alloy, MC.ceramic, .4), { wear: .4 }); for (let i = 0; i < 8; i++) { const s = -1.6 + (i % 5) * .75, t = i < 5 ? 1.1 : 1.8, y = 0; m.tube(s, y, t, .24, y + .55, .24, n, false); m.tube(s, y + .55, t, .24, y + .72, .14, n, false); m.tube(s, y + .72, t, .17, y + .8, .17, n); } }

/** 空场：篝火、晾肉架、染坊、鸡舍、奶站、族长的屋子 */
export function square(S: Site, occ: Occ, ch: number) {
  const town = ch >= 1027; S.put(267, -95, Math.PI, 9, 0, p => { cabin(p, { w: 7.2, d: 4.2, h: 3.3, wall: 'log', roof: 'tile', chim: true, porch: true, lit: .8, seed: 283 }); }); occ.bar(267, -95, 0, 8.4, 5.8, -20); S.put(277, -90.5, .1, 3, 2, p => woodpile(p, 3, 1.4, 283));
  for (const [s, t, k] of [[275, -61, 6], [282, -51, 7], [222, -72, 8], [217, -57, 5], [237, -66, 4]]) { S.spot(s, t, k, mx(T.dirt, MC.soil, .35), .7, .35, s); S.spot(s + 3, t + 1, k * .6, mx(T.dirt, MC.sand, .45), .6, .4, s + 1); }
  S.put(275, -61, 0, 7, 1, p => { fire(p, true, true, 223); const m = p.f(); for (let i = 0; i < 7; i++) { const a = i * .8976 + .2, c = Math.cos(a) * 4.4, d = Math.sin(a) * 4.4, u = -Math.sin(a) * 1.3, v = Math.cos(a) * 1.3; log(m, [c - u, .25, d - v], [c + u, .25, d + v], .25, p.lod > 2 ? 9 : 5, jig(T.log, .85 + (i % 3) * .1), i); } });
  S.put(282, -53, .12, 8, 1, dye); S.put(221, -75, .05, 6, 1, p => rack(p, 4.4, 1)); S.put(222, -71, .02, 6, 1, p => rack(p, 4.4, 2)); if (!town) S.put(233, -78, .1, 3, 1, smokehouse); S.put(214, -58, 0, 4, 1, coop); fence(S, [[209, -61], [219, -61], [219, -53.4], [209, -53.4], [209, -61]], { h: 1.1, rails: 3, seed: 222, step: 1.6 });
  S.put(238, -66, -.1, 3, 2, milk); S.put(228, -64, .6, 2, 3, p => { const m = p.f(); oil(m, 0, 0, T.blue, 2); crate(m, 1, .1, .5, .4, .4, T.old, .2, 3); crate(m, 1.1, 0, .35, .3, .3, T.plank, .9, 4); }); trees(S, [[253, -80, 9], [242, -84, 8], [288, -72, 8], [208, -48, 7]], 27); bushes(S, 206, -66, 3, 9, 27, .4, .6);
}
