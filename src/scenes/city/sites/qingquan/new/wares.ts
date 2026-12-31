// 空中街上的小件：招牌、机械臂、货摊上的东西、桌椅、停车用的磁轨。每种功能一种颜色，招牌、顶边、地上的线都用它。
import type { RGB } from '../../../city.ts';
import { folk } from '../../../folk.ts';
import type { Mesh } from '../../../mesh.ts';
import { C as MC, mx, TURF } from '../../../pal.ts';
import { text } from '../../lixiang/marks/lib.ts';
import { HUE } from '../old/kit.ts';
import { SKIN, china, lamp, sheet, type V } from './forms.ts';
import { COAT } from './fit.ts';

const { sin, cos, PI, hypot, floor, max, min } = Math, TAU = PI * 2;
export type R = () => number;
/** 各功能的颜色 */
export const CODE = { market: mx(TURF, MC.olive, .2, 1.05) as RGB, make: mx(MC.straw, MC.hazard, .16, 1.3) as RGB, dine: HUE.red, school: HUE.blue, clinic: mx(MC.vaultBlue, TURF, .55, 1.25) as RGB, cargo: HUE.slate, home: mx(MC.graphite, MC.alloy, .25) as RGB, metro: mx(MC.vaultBlue, MC.graphite, .2) as RGB, rest: mx(MC.olive, MC.graphite, .25) as RGB };
const LEAF = mx(TURF, MC.olive, .35), WOOD = HUE.oak, STEEL = mx(MC.alloy, MC.ceramic, .3), DARK = mx(MC.graphite, MC.alloy, .12);
/** 椭球。c 是中心，a、h、b 是三个半径 */
export const ball = (m: Mesh, c: V, a: number, h: number, b: number, n = 8, w = max(3, n >> 1)) => sheet(m, n, w, (i, j) => { const u = i / n * TAU, f = j / w * PI; return [c[0] + a * cos(u) * sin(f), c[1] + h * cos(f), c[2] + b * sin(u) * sin(f)]; }, { loopU: true });
export const paint = (m: Mesh, c: RGB, seed = 3) => m.mat('plain', 'plaster', c, { seed, wear: .04 }), steel = (m: Mesh, c: RGB = STEEL) => m.mat('metal', 'concrete', c, { seed: 5, wear: .03 });
/** 双面招牌：彩色底板上的白字。底边中点在 (s, y, t)，正面朝 a（0 是 +s）。字高 h */
export function board(m: Mesh, L: number, txt: string, s: number, y: number, t: number, a: number, h: number, c: RGB, both = true) {
  const n = [...txt].length, w = n * h * .61 + h * .35, D = max(.16, h * .05) /* 字越大笔画越厚，牌子也要跟着厚，背面的字才不会穿到正面 */, back = m.sub(s, y, t, sin(a), -cos(a)); paint(m, c, 2); m.box(0, 0, 0, w, h * 1.6, D, { bottom: true }); if (L > 1) { china(m); m.box(0, h * 1.6, 0, w, h * 1.66, D + .04); m.box(0, -h * .06, 0, w, 0, D + .04, { bottom: true }); m.mat('seam', 'concrete', SKIN.white, { lit: .7 }); text(m, txt, 0, h * .3, D + .04, h, { w: h * .11 }); if (both) text(m, txt, 0, h * .3, -D - .04, h, { w: h * .11, back: true }); } back();
}
/** 跨过走道的门：两根白柱托一块大招牌，走到哪一段一眼就知道 */
export function arch(m: Mesh, L: number, txt: string, s: number, c: RGB, w = 6.4, y = 6.2, h = 2.2) {
  china(m); for (const e of [-1, 1]) m.limb([[s, -.2, e * w], [s, y * .7, e * w], [s, y + .4, e * (w - .7)]], [.34, .26, .2], L > 1 ? 8 : 4); if (L > 1) m.bar([s, y - .1, -w], [s, y - .1, w], .22); lamp(m, c, .6); for (const e of [-1, 1]) m.box(s, 0, e * w, .42, .12, .42); board(m, L, txt, s, y, 0, 0, h, c);
}
/** 机械臂：底座在 (s, y, t)，朝 a 伸出 d 米，爪子停在高 k 处 */
export function arm(m: Mesh, L: number, s: number, y: number, t: number, a: number, d: number, k: number, hold?: RGB) {
  const p = (f: number, u: number): V => [s + cos(a) * d * f, y + u, t + sin(a) * d * f], n = L > 2 ? 7 : 4; steel(m, DARK); m.tube(s, y, t, .34, y + .3, .28, n); china(m); m.limb([p(0, .25), p(-.08, 1.1), p(.34, 1.9), p(.92, k + .9)], [.17, .15, .12, .08], n); steel(m, DARK); if (L > 1) for (const q of [p(-.08, 1.1), p(.34, 1.9)]) ball(m, q, .2, .2, .2, 6); m.limb([p(.92, k + .9), p(1, k + .3)], [.07, .05], 4); if (hold) { paint(m, hold); ball(m, p(1, k + .12), .18, .16, .18, 5); }
}
/** 圆桌和凳子；near 时坐上人 */
export function table(m: Mesh, L: number, s: number, y: number, t: number, r: R, n: number, near: boolean, c: RGB) {
  china(m); m.tube(s, y + .7, t, .72, y + .76, .74, L > 1 ? 12 : 6); m.tube(s, y, t, .3, y + .7, .07, 6, false); const a0 = r() * 6; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, x = s + cos(a) * 1.15, z = t + sin(a) * 1.15; paint(m, c); m.tube(x, y + .38, z, .22, y + .45, .24, L > 2 ? 8 : 4); steel(m); m.tube(x, y, z, .12, y + .38, .05, 4, false); if (near && r() < .62) folk(m, x, y, z, a + PI, floor(r() * 9999), false, { sit: .45, hat: false, hood: false, pack: false, coat: COAT[floor(r() * COAT.length)] }); if (L > 2) { paint(m, i % 2 ? HUE.ivory : c); m.tube(s + cos(a) * .42, y + .76, t + sin(a) * .42, .08, y + .83, .15, 6); } }
}
/** 停车、进出站用的磁轨：深色槽、两条导轨、中间一串灯。p 是中线，w 是半宽 */
export function track(m: Mesh, L: number, p: V[], w = 1.5, c: RGB = SKIN.cool) {
  const K = p.length - 1, d = p.map((_, i) => { const a = p[max(0, i - 1)], b = p[min(K, i + 1)], l = hypot(b[0] - a[0], b[2] - a[2]) || 1; return [-(b[2] - a[2]) / l, (b[0] - a[0]) / l]; }), at = (j: number, o: number, y: number): V => [p[j][0] + d[j][0] * o, p[j][1] + y, p[j][2] + d[j][1] * o], strip = (o0: number, o1: number, y: number) => sheet(m, K, 1, (j, v) => at(j, v ? o1 : o0, y), { flip: true, uv: (j, v) => [v * w * 2, j * 3], ao: () => 1 });
  m.mat('metal', 'concrete', DARK, { seed: 6, wear: .03 }); strip(-w, w, .05); if (L < 2) return; steel(m); for (const e of [-1, 1]) { strip(e * w - .13, e * w + .13, .14); if (L > 2) for (const f of [-1, 1]) sheet(m, K, 1, (j, v) => at(j, e * w + f * .13, .14 * v), { flip: f < 0 }); } lamp(m, c, .7); strip(-.1, .1, .07);
}
/** 树一样的一丛叶子，菜架和花摊用 */
const tuft = (m: Mesh, s: number, y: number, t: number, k: number, c: RGB) => { paint(m, c); m.tube(s, y, t, k * .35, y + k * .55, k * .6, 5, false); m.tube(s, y + k * .55, t, k * .6, y + k, k * .15, 5); };

// ───────── 菜场 ─────────
/** 每种货：招牌、货的颜色 */
export const GOODS: { txt: string; c: RGB[] }[] = [
  { txt: '青菜', c: [LEAF, mx(LEAF, MC.straw, .3, 1.2), HUE.green, mx(MC.hazard, MC.straw, .25)] }, { txt: '水果', c: [HUE.red, HUE.gold, mx(MC.straw, HUE.green, .4, 1.2), mx(MC.hazard, MC.straw, .5, 1.1)] },
  { txt: '鲜鱼', c: [mx(MC.alloy, MC.ceramic, .5), mx(MC.vaultBlue, MC.ceramic, .45), mx(MC.rust, MC.ceramic, .5)] }, { txt: '鲜花', c: [HUE.red, mx(MC.ceramic, MC.rust, .2), HUE.gold, mx(MC.vaultBlue, HUE.red, .45, 1.2)] },
  { txt: '面包', c: [mx(MC.canvas, MC.hazard, .22, 1.1), mx(MC.canvas, MC.soil, .3, 1.15), mx(MC.canvas, MC.ceramic, .35)] }, { txt: '肉', c: [mx(MC.rust, HUE.red, .5, 1.05), mx(MC.rust, MC.ceramic, .4), mx(MC.rust, MC.graphite, .15)] },
  { txt: '禽蛋', c: [mx(MC.ceramic, MC.canvas, .3, 1.05), SKIN.white, mx(MC.canvas, MC.ceramic, .4)] }, { txt: '豆花', c: [SKIN.white, mx(MC.ceramic, MC.straw, .25), mx(MC.canvas, MC.soil, .4)] },
];
/** 摊顶上两米高的大模型：不看字也知道卖什么 */
export function icon(m: Mesh, L: number, k: number, y: number, t: number) {
  const n = L > 2 ? 14 : 8, q = GOODS[k].c;
  if (k === 0) { paint(m, mx(MC.hazard, MC.straw, .22)); m.limb([[-1.1, y + .5, t], [-.2, y + 1, t], [.7, y + 1.4, t]], [.04, .34, .5], n, true); for (const a of [-.5, 0, .5]) { paint(m, LEAF); m.limb([[.68, y + 1.4, t], [1.2, y + 1.9 + a * .4, t + a], [1.7, y + 2.1 + a, t + a * 1.7]], [.1, .16, .03], 5); } }
  else if (k === 1) { paint(m, q[0]); sheet(m, n, 8, (i, j) => { const u = i / n * TAU, f = j / 8 * PI, w = 1.05 * sin(f) * (1 + .12 * cos(f)); return [cos(u) * w, y + 1.05 + .95 * cos(f) - .28 * Math.exp(-((sin(f) / .35) ** 2)) * Math.sign(cos(f)), t + sin(u) * w]; }, { loopU: true }); paint(m, WOOD); m.limb([[0, y + 1.7, t], [.12, y + 2.4, t]], [.06, .08], 5); paint(m, LEAF); m.limb([[.1, y + 2.2, t], [.55, y + 2.5, t], [1, y + 2.35, t]], [.03, .2, .02], 5); }
  else if (k === 2) { paint(m, q[1]); m.limb([[-1.5, y + 1.1, t], [-1, y + 1.1, t], [-.1, y + 1.1, t], [.7, y + 1.1, t], [1.2, y + 1.1, t]], [.05, .42, .62, .34, .1], n); for (const e of [-1, 1]) m.poly([[1.1, y + 1.1, t], [1.9, y + 1.1 + e * .75, t], [1.6, y + 1.1, t]], [0, 0, 1]), m.poly([[1.1, y + 1.1, t], [1.9, y + 1.1 + e * .75, t], [1.6, y + 1.1, t]].reverse(), [0, 0, -1]); paint(m, DARK); for (const e of [-1, 1]) ball(m, [-1.1, y + 1.25, t + e * .34], .09, .09, .05, 6); }
  else if (k === 3) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; paint(m, q[i % 2]); ball(m, [cos(a) * .72, y + 1.5 + sin(a) * .72, t], .42, .42, .2, L > 2 ? 8 : 6); } paint(m, HUE.gold); ball(m, [0, y + 1.5, t], .36, .36, .3, 8); paint(m, LEAF); m.limb([[0, y, t], [0, y + .8, t]], [.09, .07], 5); }
  else if (k === 4) { paint(m, q[0]); m.limb([[-1.5, y + .7, t], [-1.1, y + .78, t], [0, y + .85, t], [1.1, y + .78, t], [1.5, y + .7, t]], [.12, .48, .6, .48, .12], n); paint(m, q[2]); for (const s of [-.8, -.25, .3, .85]) m.limb([[s - .15, y + 1.2, t + .3], [s, y + 1.44, t], [s + .15, y + 1.2, t - .3]], [.05, .08, .05], 5); }
  else if (k === 5) { paint(m, q[0]); ball(m, [-.35, y + 1.05, t], 1, .78, .6, n); china(m); m.limb([[.4, y + 1.2, t], [1.4, y + 1.55, t]], [.17, .14], 7); for (const e of [-1, 1]) ball(m, [1.5, y + 1.6 + e * .14, t], .2, .2, .2, 6); }
  else if (k === 6) { for (const [s, h, c] of [[-.75, .85, 0], [.2, 1.1, 1], [1.05, .8, 2]] as const) { paint(m, q[c]); ball(m, [s, y + h * .95, t], h * .62, h * .9, h * .62, n); } }
  else { china(m); m.tube(0, y + .3, t, .7, y + 1.1, 1.25, n, false); paint(m, HUE.blue); m.tube(0, y + .85, t, 1.13, y + 1, 1.22, n, false); paint(m, SKIN.white); ball(m, [0, y + 1, t], 1.15, .5, 1.15, n); }
}
/** 一个摊位。局部坐标：s 沿街，t 从走道往外；摊宽九米，深八米 */
export function stall(m: Mesh, L: number, k: number, r: R, near: boolean) {
  const G = GOODS[k], tint = k === 7 || k === 6 ? mx(G.c[2], MC.ceramic, .2) : G.c[0], n = L > 2 ? 10 : 6;
  // 台面：白壳里斜着摆三排货筐
  china(m, SKIN.white, 4); m.box(0, 0, 1.9, 3.9, .78, 1.25); if (L > 1) { lamp(m, tint, .5); m.box(0, .12, .62, 3.9, .2, .05); }
  if (L < 2) { paint(m, G.c[0]); m.box(0, .78, 1.9, 3.7, 1.1, 1.1); } else for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { const s = (i - 2) * 1.52, t = 1.02 + j * .8, y = .8 + j * .2, c = G.c[(i + j * 2) % G.c.length]; paint(m, mx(WOOD, MC.ceramic, .3)); m.box(s, .7, t, .7, y, .37); paint(m, c, i); if (L < 3 || !near) { m.box(s, y, t, .6, y + .16, .3); continue; }
    if (k === 2) for (const e of [-.3, .1]) m.limb([[s - .5, y + .1, t + e], [s, y + .12, t + e], [s + .42, y + .1, t + e + .05], [s + .58, y + .1, t + e - .06]], [.02, .11, .05, .1], 5); else if (k === 4) for (const e of [-.4, 0, .4]) m.limb([[s + e, y + .1, t - .28], [s + e, y + .14, t], [s + e, y + .1, t + .28]], [.05, .14, .05], 6); else if (k === 0) for (const e of [-.42, 0, .42]) tuft(m, s + e, y, t + (r() - .5) * .1, .36, c); else if (k === 3) for (const e of [-.42, 0, .42]) { paint(m, LEAF); m.tube(s + e, y, t, .1, y + .4, .16, 5, false); paint(m, G.c[floor(r() * G.c.length)]); ball(m, [s + e, y + .48, t], .22, .16, .22, 6); } else if (k === 7) m.box(s, y, t, .5, y + .2, .26); else for (let e = 0; e < 7; e++) ball(m, [s + (e % 4 - 1.5) * .32 + (e > 3 ? .16 : 0), y + .1 + (e > 3 ? .16 : 0), t + (e % 2 - .5) * .26], .15, k === 6 ? .18 : .14, .15, 6); }
  // 后墙：现摘的种植架、鱼缸、烤炉、冷柜
  if (L < 2) { china(m); m.box(0, 0, 7, 3.7, 2.7, .8); } else if (k === 0 || k === 1 || k === 3) { steel(m); for (const s of [-3.6, 0, 3.6]) m.box(s, 0, 7.2, .07, 3.3, .5); for (let y = 0; y < 4; y++) { china(m); m.box(0, .45 + y * .75, 7.2, 3.6, .55 + y * .75, .5, { bottom: true }); if (L > 1) { lamp(m, mx(MC.ceramic, HUE.red, .3), .5); m.box(0, .4 + y * .75, 6.8, 3.5, .44 + y * .75, .04); } for (let i = 0; i < (L > 1 ? 9 : 4); i++) { const s = -3.3 + i * (L > 1 ? .82 : 2.2); tuft(m, s, .55 + y * .75, 7.2, L > 1 ? .5 : .9, k === 0 ? G.c[(i + y) % 3] : LEAF); if (k !== 0 && L > 2) { paint(m, G.c[(i + y) % G.c.length]); ball(m, [s + .1, .9 + y * .75, 6.95], .13, .13, .13, 5); } } } }
  else if (k === 2) { m.mat('mirror', 'concrete', mx(MC.vaultBlue, MC.ceramic, .22, 1.1), { seed: 2, wear: 0 }); m.box(0, .5, 7, 3.7, 2.7, .8); china(m); m.box(0, 0, 7, 3.9, .5, .95); m.box(0, 2.7, 7, 3.9, 2.95, .95, { bottom: true }); if (L > 1) for (let i = 0; i < 8; i++) { const s = -3 + i * .85, y = .95 + (i * 5 % 7) * .23; paint(m, G.c[i % 3]); m.limb([[s - .3, y, 6.16], [s, y, 6.14], [s + .22, y, 6.16], [s + .34, y + .02, 6.16]], [.02, .11, .04, .1], 5); } }
  else if (k === 4) { steel(m, DARK); m.box(0, 0, 7, 3.7, 2.7, .9); for (const s of [-2.4, 0, 2.4]) for (const y of [.5, 1.6]) { lamp(m, SKIN.amber, .8); m.box(s, y, 6.08, .9, y + .7, .04); } }
  else { china(m); m.box(0, 0, 7, 3.7, 2.7, .8); for (let j = 0; j < 3; j++) { lamp(m, SKIN.cool, .5); m.box(0, .5 + j * .75, 6.18, 3.4, .55 + j * .75, .05); for (let i = 0; i < 6; i++) { paint(m, G.c[(i + j) % G.c.length]); m.box(-2.9 + i * 1.16, .56 + j * .75, 6.1, .42, .95 + j * .75, .12); } } }
  if (L > 1) arm(m, L, -1.6, 0, 4.4, -PI / 2 + .5, 2.2, 1.3, G.c[0]); if (near) arm(m, L, 1.9, 0, 4.4, -PI / 2 - .7, 2, 1.7, G.c[1 % G.c.length]);
  // 花瓣一样的顶：一根柱子托着，前沿翘起，底下有灯
  const U = L > 1 ? n : 4, W = L > 1 ? 6 : 2, at = (o: number) => (i: number, j: number): V => { const u = i / U * 2 - 1, v = j / W, w = 4.5 * (1 - .5 * v ** 3) * (1 - .1 * (1 - v)); return [u * w, 4 + 1 * (1 - v) ** 2 - .5 * u * u - .3 * v + o, .1 + v * 8]; }; paint(m, mx(tint, MC.ceramic, .18), 2); sheet(m, U, W, at(.1), { flip: true, ao: () => 1 }); china(m, SKIN.white, 2); sheet(m, U, W, at(0), { ao: () => .85 }); m.limb([[0, 0, 5.4], [0, 2.8, 5.6], [0, 3.9, 4.6]], [.2, .16, .3], n); if (L < 2) return;
  lamp(m, SKIN.warm, .8); for (const e of [-1, 1]) m.bar([e * 1.6, 4.16, .9], [e * 1.6, 3.55, 5], .14, .05); lamp(m, tint, .6); m.limb(Array.from({ length: U + 1 }, (_, i) => at(.05)(i, 0)), Array(U + 1).fill(.07), 4); board(m, L, G.txt, 0, 5.02, .25, -PI / 2, .8, mx(tint, MC.graphite, k === 7 || k === 6 || k === 4 ? .35 : .12)); icon(m, L, k, 5.1, 2.6);
}
/** 衣服架上的一件衣服：只有衣服，没有人 */
export const coat = (m: Mesh, s: number, y: number, t: number, c: RGB, along = true) => { paint(m, c); const q = (a: number, b: number): [number, number] => along ? [s + a, t + b] : [s + b, t + a]; m.tube(s, y, t, .24, y + .75, .2, 6, false); m.tube(s, y + .75, t, .2, y + .95, .07, 6); for (const e of [-1, 1]) { const a = q(e * .18, 0), b = q(e * .34, 0); m.limb([[a[0], y + .86, a[1]], [b[0], y + .3, b[1]]], [.09, .07], 4); } };
/** 一把椅子，座面高四十五厘米 */
export const chair = (m: Mesh, L: number, s: number, y: number, t: number, a: number, c: RGB, k = 1) => { const back = m.sub(s, y, t, cos(a), sin(a)), U = L > 2 ? 8 : 4; paint(m, c); const f = (i: number, j: number, o: number): V => { const v = i / U, w = (j / 2 * 2 - 1) * .26 * k; return v < .5 ? [(.28 - v * 1.05) * k, (.45 + o) * k, w] : [(-.245 - (v - .5) * .22 - o) * k, (.45 + (v - .5) * 1.05) * k, w]; }; sheet(m, U, 2, (i, j) => f(i, j, .03)); sheet(m, U, 2, (i, j) => f(i, j, -.03), { flip: true }); steel(m); m.tube(0, 0, 0, .24 * k, .06 * k, .2 * k, 8); m.tube(0, .06 * k, 0, .04 * k, .42 * k, .04 * k, 5, false); back(); };
export { LEAF, WOOD, DARK };
