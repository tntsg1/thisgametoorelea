// 101 号避难所地面入口的门洞（362 起被发现）。书里只写到入口在道路尽头、门很厚，门洞的样子是推测：土丘里露出混凝土门脸，两扇推拉式防爆门，里面一段甬道。
import { digits } from '../../north/kit.ts';
import { COOL, HUE, K, MC, WARM, jig, mx, type P, type Pen, type RGB } from './lib.ts';

const W = 5.4, H = 6, F = 8, BACK = -12;

/** 门洞：+t 是正面，开门以后左边一扇推开，看得见甬道和内门 */
export function portal(p: Pen, open: boolean) {
  const m = p.f(), hi = p.lod > 1, c: RGB = mx(MC.concrete, MC.canvas, .2, .9), st = (k: number, seed = 101) => m.mat('bigwall', 'concrete_worn', jig(c, k), { wear: .9, green: open ? .15 : .55, seed });
  // 覆土：四面斜坡和长草的顶
  m.mat('plain', 'grass', mx(MC.olive, MC.straw, .55, .95)); const E = W + .5; for (const e of [-1, 1]) { /* 前面的坡绕过翼墙，像锥子一样铺到地面 */ const up: P[] = [[e * E, -13], [e * 12, -13], [e * 13.6, -2], [e * 13.8, 5], [e * 13.8, 6.4], [e * 13.6, 7.2], [e * E, 7.2]]; m.loft([[e * E, -24], [e * 24, -24], [e * 26.5, -4], [e * 26, 9], [e * 22.5, 15], [e * 17.6, 14.5], [e * E, 7.2]], up, -1, 8.6, { flat: true }); }
  m.loft([[-E, -24], [E, -24], [E, BACK - .6], [-E, BACK - .6]], [[-E, -13], [E, -13], [E, BACK - .6], [-E, BACK - .6]], -1, 8.6, { flat: true }); m.cap([[-12, -13], [12, -13], [13.6, 7.2], [-13.6, 7.2]], 8.6);
  // 门脸：左右墙垛、门楣、压顶；分格缝和模板孔是凹进去的
  for (const s of [-1, 1]) { st(1); m.box(s * (W + 4.6), -1, F - 1, 4.6, 9.2, 1); m.box(s * (W + 1.1), -1, F + 2.6, 1.1, 7.1, 3.6); st(.96, 7); m.loft([[s * (W + 9.2) - 2.6, F - 1.2], [s * (W + 9.2) + 2.6, F - 1.2], [s * (W + 9.2) + 2.6, F + .4], [s * (W + 9.2) - 2.6, F + .4]], [[s * (W + 9.2) - .3, F - 1.2], [s * (W + 9.2) + .3, F - 1.2], [s * (W + 9.2) + .3, F - .2], [s * (W + 9.2) - .3, F - .2]], -1, 9.2, { flat: true }); }
  st(1.02, 3); m.box(0, H, F - 1, W + .05, 9.2, 1, { bottom: true }); st(1.08, 5); m.box(0, 9.2, F - .9, W + 9.6, 9.75, 1.45, { bottom: true }); m.box(0, 7.1, F + 2.4, W + 2.6, 8.6, 3.8, { bottom: true });
  // 甬道：地坪、两侧墙、顶板、灯带、内门
  const D = F - 1.9; m.mat('panelwall', 'concrete_worn', jig(c, .62), { wear: .7 }); for (const s of [-1, 1]) m.quad([[s * W, 0, D], [s * W, 0, BACK], [s * W, H, BACK], [s * W, H, D]], [-s, 0, 0], [[0, 0], [18, 0], [18, 6], [0, 6]], .55); m.quad([[-W, H, D], [W, H, D], [W, H, BACK], [-W, H, BACK]], [0, -1, 0], [[0, 0], [11, 0], [11, 18], [0, 18]], .4); m.quad([[-W, .04, BACK], [W, .04, BACK], [W, .04, F + 6], [-W, .04, F + 6]], [0, 1, 0], [[0, 0], [11, 0], [11, 26], [0, 26]], .7);
  m.mat('metal', 'concrete', mx(HUE.steel, HUE.dark, .3), { wear: .5 }); m.quad([[-W, 0, BACK], [W, 0, BACK], [W, H, BACK], [-W, H, BACK]], [0, 0, 1], [[0, 0], [11, 0], [11, 6], [0, 6]], .5);
  const leaf = (x: number, t: number, seed: number) => { const a = 2.72, y1 = 6.2, steel = mx(HUE.union, HUE.steel, .5); m.mat('metal', 'concrete', steel, { wear: .75, seed }); m.box(x, .12, t, a, y1, .32); m.mat('metal', 'concrete', mx(steel, HUE.dark, .25), { wear: .7, seed }); for (const y of [.35, 1.75, 3.15, 4.55, 5.75]) m.box(x, y, t + .4, a - .08, y + .24, .12, { bottom: true }); for (const k of [-1, 0, 1]) m.box(x + k * (a - .25), .3, t + .42, .16, 6, .13); if (!hi) return; m.mat('metal', 'rust', HUE.steel, { wear: .8 }); for (const y of [.47, 1.87, 3.27, 4.67, 5.87]) for (let i = 0; i < 9; i++) m.box(x - a + .5 + i * .59, y - .04, t + .54, .05, y + .06, .04, { bottom: true }); m.mat('plain', 'concrete', HUE.warn, { wear: .9 }); for (let i = 0; i < 6; i++) { const u = x - a + .35 + i * .9; m.poly([[u, .62, t + .335], [u + .42, .62, t + .335], [u + .8, 1.72, t + .335], [u + .38, 1.72, t + .335]], [0, 0, 1]); } };
  leaf(open ? W + 1.2 : 2.7, F - 2.4, 1); leaf(open ? -W + 1.3 : -2.7, F - 3.1, 2);
  m.mat('metal', 'rust', HUE.rust, { wear: 1 }); for (const t of [F - 2.4, F - 3.1]) { m.box(0, .04, t, W, .12, .05); m.box(0, H - .28, t, W, H - .02, .3, { bottom: true }); }
  if (open) { m.mat('glow', 'concrete', COOL, { lit: .7 }); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) m.box(s * 3.1, H - .14, 3 - i * 3.4, .12, H - .05, .95, { bottom: true }); }
  if (!hi) return;
  // 近处看得见的零碎：编号、警示条、分格缝、泄水孔、管线、灯、摄像头、对讲机
  m.mat('plain', 'concrete', HUE.dark); for (const s of [-1, 1]) { for (const y of [2.2, 4.6, 7]) m.box(s * (W + 5.9), y, F + .005, 3.3, y + .045, .02, { bottom: true }); m.box(s * (W + 5.8), .1, F + .005, .025, 9.1, .02); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) m.box(s * (W + 3.2 + i * 2.2), .9 + j * 2.35, F + .01, .05, 1 + j * 2.35, .02, { bottom: true }); }
  m.mat('plain', 'concrete', HUE.warn, { wear: .85 }); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) m.box(s * (W + 1.1), .3 + i * .8, F + 6.215, 1.1, .7 + i * .8, .015, { bottom: true });
  digits(m, '101', 0, 7.35, F + 6.22, 1, mx(HUE.white, HUE.conc, .2), -1);
  m.mat('metal', 'rust', HUE.steel, { wear: .8 }); for (const s of [-1, 1]) for (const [t, r] of [[0, .09], [.26, .06], [.46, .06]]) { m.tube(s * (W + 7.6) + t, 0, F + .14, r, 9.2, r, 7, false); if (t === 0) for (let i = 0; i < 5; i++) m.box(s * (W + 7.6) + .22, 1 + i * 1.8, F + .1, .42, 1.08 + i * 1.8, .1, { bottom: true }); }
  for (const s of [-1, 1]) { const x = s * (W + 1.1); m.mat('metal', 'concrete', HUE.zinc, { wear: .6 }); m.box(x, 6.75, F + 6.35, .5, 6.95, .22, { bottom: true }); if (open) { m.mat('lamp', 'concrete', WARM, { lit: .55 }); m.box(x, 6.7, F + 6.35, .42, 6.75, .16, { bottom: true }); m.box(s * 2.6, 7, F + 2.4, .7, 7.08, .14, { bottom: true }); } m.mat('metal', 'concrete', HUE.white, { wear: .4 }); m.bar([x + .7, 6.3, F + 6.2], [x + .7, 6.15, F + 6.9], .22, .18); m.mat('plain', 'concrete', HUE.dark); m.bar([x + .7, 6.15, F + 6.88], [x + .7, 6.12, F + 7], .13); }
  m.mat('metal', 'concrete', HUE.union, { wear: .6 }); m.box(W + 1.1, 1.2, F + 6.25, .22, 1.75, .09, { bottom: true }); m.mat('glow', 'concrete', open ? [.2, 1, .4] : [.02, .02, .02], { lit: open ? .8 : 0 }); m.box(W + 1.1, 1.6, F + 6.34, .1, 1.68, .02, { bottom: true });
  // 门前排水沟的铁箅子，顶上的通风竖井和天线
  m.mat('metal', 'rust', K.iron, { wear: .9 }); for (let i = 0; i < 46; i++) m.box(-W - 2 + i * .32, .05, F + 7.3, .05, .11, .3); for (const x of [-7.5, 6.5]) { st(.95, 9); m.box(x, 8.2, -4, 1.3, 10.6, 1.3); m.mat('metal', 'rust', HUE.zinc, { wear: .8 }); for (let i = 0; i < 5; i++) m.box(x, 9.2 + i * .24, -4, 1.34, 9.3 + i * .24, 1.34); m.box(x, 10.6, -4, 1.7, 10.8, 1.7, { bottom: true }); }
  m.mat('metal', 'rust', HUE.steel, { wear: .7 }); m.tube(0, 8.4, -6, .12, 17, .06, 6); for (let i = 0; i < 3; i++) m.bar([0, 14.6, -6], [Math.cos(i * 2.1) * 6, 8.6, -6 + Math.sin(i * 2.1) * 6], .03); for (let i = 0; i < 3; i++) m.bar([-1.1 + i * .1, 15 + i * .8, -6], [1.1 - i * .1, 15 + i * .8, -6], .04);
  // 发掘时挖开的土和混凝土碎块堆在两侧
  if (open) for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, x = s * (W + 5 + (i * 37 % 60) / 10), z = F + 2 + (i * 53 % 50) / 12, k = .25 + (i * 29 % 10) / 14; m.mat('plain', 'concrete_worn', jig(c, .75 + (i % 4) * .08), { wear: .9, seed: i }); m.loft([[x - k, z - k * .8], [x + k * .9, z - k], [x + k, z + k * .7], [x - k * .8, z + k]], [[x - k * .6, z - k * .4], [x + k * .4, z - k * .6], [x + k * .7, z + k * .3], [x - k * .5, z + k * .6]], -.1, k * (.7 + (i % 3) * .25), { flat: true }); }
}
