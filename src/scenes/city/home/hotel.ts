// 远方之风大酒店，老板莱斯顿。括号里的数字是章号。
// 原文写到的：在巨石城外墙的外侧（199），和正门隔着一条街，招牌挂在富丽堂皇的大门上，门口站着侍者（248）；下了高架走不远就到（251）；
// 牌匾挂在巨门对面的大厦上，门前是广场（353）；顶层豪华套间有落地窗，视线刚好越过巨壁，望得到内城（544）；
// 第 546 章玩家给旁边的高架桥装了升降梯，把路边卡车上的货一车一车降下来，又在酒店门口搭棚子、拉隔离带。
// 推测的：楼的尺寸和层数（巨壁高 60 米，套间的地面定在 66 米）、门廊、落客道、升降梯的构造。
import { M, type RGB } from '../city.ts';
import { hanzi } from '../hanzi.ts';
import { bx, type Era } from '../kit.ts';
import { bench, goods } from '../life.ts';
import { board, booth, container, crate, flag, glow, jersey, jig, lampPost, lattice, Pen, Site, T, tent, trees, truck } from '../north/kit.ts';
import { C as MC, mx as blend } from '../pal.ts';
import type { P } from '../poly.ts';
import { bollard, joints, pave, planter, stone } from './kit.ts';

/** 酒店、门前广场和后面的卸货场：x0, z0, x1, z1 */
export const HOTEL: [number, number, number, number] = [-7950, 9096, -7758, 9200];
/** 楼心。正门朝西，对着巨壁的正门 */
const O: P = [-7832, 9146], WALL: RGB = blend(MC.canvas, MC.ceramic, .5, 1), TRIM: RGB = blend(MC.soil, MC.rust, .28, .9), GOLD: RGB = blend(MC.sand, MC.hazard, .22, .95), OLD = { wear: .3, green: .02, soot: .08 };
/** 主楼半长、半宽、高；裙楼半长、前后边、高 */
const A = 25, B = 9.2, TOP = 66, PA = 33, P0 = -13, P1 = 17, PH = 12.6;

/** s 沿楼的长边（朝南），t 朝西，正对巨壁 */
function body(p: Pen) {
  const m = p.f(), L = p.lod, c = (P0 + P1) / 2, d = (P1 - P0) / 2; m.aoLo = .8;
  // 裙楼三层：首层大玻璃，上面两层窗；檐口一道深色线脚
  m.mat('plain', 'concrete', stone, { wear: .3 }); m.box(0, -1.2, c, PA + .5, .5, d + .5); m.mat('hotel', 'plaster', WALL, { seed: 5, lit: .85, ...OLD }); m.box(0, .5, c, PA, PH, d); m.mat('plain', 'plaster', TRIM, { wear: .35 }); m.box(0, PH, c, PA + .5, PH + .9, d + .5, { bottom: true }); m.box(0, 4.9, c, PA + .18, 5.3, d + .18, { bottom: true }); const roof = () => m.mat('roof', 'concrete', blend(MC.concrete, MC.graphite, .25), { seed: 4, wear: .5 }); roof(); m.flat(-PA + .1, P0 + .1, PA - .1, P1 - .1, PH + .93);
  // 顶层套间：退进去一圈，四面落地窗，屋檐挑出来
  m.mat('plain', 'concrete', jig(WALL, .96), { wear: .3 }); m.box(0, TOP, 0, A + .5, TOP + .7, B + .5, { bottom: true }); m.mat('curtain', 'concrete', blend(MC.alloy, MC.graphite, .3), { seed: 9, wear: .06, lit: 1 }); m.box(0, TOP + .7, 0, A - 3.4, TOP + 5.6, B - 2.2); m.mat('plain', 'plaster', TRIM, { wear: .3 }); m.box(0, TOP + 5.6, 0, A - 1, TOP + 6.5, B + .2, { bottom: true }); roof(); m.flat(-A + 1.5, -B + .3, A - 1.5, B - .3, TOP + 6.53);
  m.mat('plain', 'concrete_worn', T.conc, { wear: .6 }); m.box(-12, TOP + 6.5, -1, 5, TOP + 10, 3.6); if (L < 1) return;
  // 楼面上的竖线脚和电梯间
  m.mat('plain', 'plaster', TRIM, { seed: 2, wear: .4 }); for (const s of [-A, -A / 3, A / 3, A]) for (const e of [-1, 1]) m.box(s, PH, e * (B + .12), .7, TOP, .3); m.mat('panelwall', 'concrete', jig(WALL, .92), { seed: 3, wear: .4 }); m.box(-A - 2.2, PH, 0, 2.2, TOP + 8.5, 4.4);
  // 屋顶：水箱、天线、冷却机组
  m.mat('metal', 'rust', T.tin, { wear: .6 }); for (const s of [2, 7]) { m.tube(s, TOP + 7.4, -2, 1.7, TOP + 10.6, 1.7, 14); for (const w of [0, 1.57, 3.14, 4.71]) m.bar([s + Math.cos(w) * 1.4, TOP + 6.5, -2 + Math.sin(w) * 1.4], [s + Math.cos(w) * 1.4, TOP + 7.4, -2 + Math.sin(w) * 1.4], .16); } m.bar([-12, TOP + 10, -1], [-12, TOP + 20, -1], .2); m.bar([-13.4, TOP + 17, -1], [-10.6, TOP + 17, -1], .09); if (L > 1) for (let i = 0; i < 4; i++) m.box(-20 + i * 3.2, PH + .9, P0 + 2.4, 1.1, PH + 2.5, .9);
  // 露台栏杆
  if (L > 2) { m.mat('metal', 'rust', GOLD, { wear: .3 }); for (const e of [-1, 1]) { m.bar([-A, TOP + 1.8, e * (B + .3)], [A, TOP + 1.8, e * (B + .3)], .07); for (let i = 0; i <= 25; i++) m.bar([-A + i * 2, TOP + .7, e * (B + .3)], [-A + i * 2, TOP + 1.8, e * (B + .3)], .05); } }
  // 大门：八根金柱的门廊，红地毯台阶，转门，门楣上的招牌
  const F = P1 + .02, G = F + 7; m.mat('plain', 'plaster', WALL, { wear: .2 }); m.box(0, 6.3, (F + G) / 2, 15, 8.1, 3.9, { bottom: true }); m.mat('plain', 'plaster', TRIM, { wear: .25 }); m.box(0, 8.1, (F + G) / 2, 15.5, 8.6, 4.3, { bottom: true }); m.mat('metal', 'concrete', GOLD, { wear: .15 }); for (let i = 0; i < 8; i++) { const s = -13.4 + i * 3.83; if (i === 3 || i === 4) continue; m.tube(s, .5, G - .4, .42, 6.3, .38, L > 2 ? 16 : 8, false); m.box(s, .5, G - .4, .6, .95, .6); m.box(s, 5.9, G - .4, .6, 6.3, .6, { bottom: true }); }
  m.mat('plain', 'concrete', stone, { wear: .3 }); for (let i = 0; i < 4; i++) m.box(0, -.8, (F + G) / 2 + (3 - i) * .2, 15.5, .12 + i * .125, 4 + (3 - i) * .2); if (L > 1) { m.mat('plain', 'plaster', T.red, { wear: .3 }); m.box(0, .5, (F + G) / 2, 2.2, .53, 4); for (let i = 0; i < 4; i++) m.box(0, -.1, G + 1.2 - i * .4, 2.2, .15 + i * .125, .22); }
  for (const s of [-6.4, 0, 6.4]) { m.mat('metal', 'concrete', GOLD, { wear: .15 }); m.tube(s, 3.5, F + .3, 1.7, 4.1, 1.7, 16); for (let i = 0; i < 6; i++) { const w = i * .628 - .0; m.bar([s + Math.cos(w) * 1.62, .5, F + .3 + Math.sin(w) * 1.62], [s + Math.cos(w) * 1.62, 3.5, F + .3 + Math.sin(w) * 1.62], .08); } }
  m.mat('plain', 'plaster', T.red, { wear: .2 }); m.box(0, 8.7, G - .2, 14.6, 12.2, .22); m.mat('glow', 'concrete', [1, .82, .5], { lit: .85 }); hanzi(m, '远方之风大酒店', -12.7, 9.2, G + .1, 2.4, { step: 3.83, w: .27, d: .1 }); if (L > 1) for (const s of [-9.6, -3.2, 3.2, 9.6]) glow(m, s, 6.2, (F + G) / 2, .4, .1, .4, .8);
}
/** 高架边的升降梯（546）：四根格构柱夹着一块平台，顶上绞车，桥面护栏拆开一段搭了过桥板。t 朝桥 */
function lift(p: Pen) {
  const m = p.f(), H = 11.5, HT = H + 6.2, a = 3.6, b = 2.7, y = 6.4, blue = blend(MC.vaultBlue, MC.alloy, .25, .9), haz = blend(MC.hazard, MC.rust, .2); m.mat('plain', 'concrete_worn', T.conc, { wear: .6 }); m.box(0, -.6, 0, a + 1.2, .2, b + 1);
  m.mat('metal', 'rust', blue, { wear: .5 }); for (const s of [-a, a]) for (const t of [-b, b]) { if (p.lod < 1) m.bar([s, 0, t], [s, HT, t], .5); else lattice(m, p.lod, [s, .2, t], [0, 1, 0], [1, 0, 0], [0, 0, 1], HT, .3, 9, .13); } m.mat('metal', 'rust', blue, { wear: .5 }); for (const t of [-b, b]) m.bar([-a - .3, HT, t], [a + .3, HT, t], .34, .42); for (const s of [-a, 0, a]) m.bar([s, HT, -b], [s, HT, b], .3, .36); if (p.lod < 1) return;
  for (const s of [-a, a]) for (const [y0, y1] of [[.3, 6], [6, HT]]) { m.bar([s, y0, -b], [s, y1, b], .1); m.bar([s, y1, -b], [s, y0, b], .1); }
  // 绞车、钢索、配重
  m.mat('metal', 'rust', T.iron, { wear: .5 }); m.box(-1.2, HT + .2, 0, 1.3, HT + 1.5, .9); m.limb([[.6, HT + .9, 0], [2.2, HT + .9, 0]], [.55, .55], 14, true); for (const s of [-a + .5, a - .5]) for (const t of [-b + .5, b - .5]) m.bar([s, y + .3, t], [s, HT, t], .05); m.mat('plain', 'concrete_worn', T.conc, { wear: .7 }); m.box(a + .75, 5.2, 0, .3, 8.2, .9, { bottom: true }); m.mat('metal', 'rust', T.steel); m.bar([a + .75, 8.2, 0], [a + .75, HT, 0], .05);
  // 平台上正降下来一车货
  m.mat('plain', 'rust', haz, { wear: .6 }); m.box(0, y, 0, a - .5, y + .28, b - .3, { bottom: true }); for (const s of [-a + .55, a - .55]) for (const h of [.7, 1.3]) m.bar([s, y + h, -b + .4], [s, y + h, b - .4], .06); for (let i = 0; i < 10; i++) crate(m, -2.2 + (i % 5) * 1.1, i > 4 ? .75 : -.75, .5, .8, .62, i % 3 ? T.plank : T.olive, y + .28, i); for (let i = 0; i < 4; i++) crate(m, -1.6 + i * 1.1, 0, .5, .7, .6, T.plank, y + 1.08, i + 12);
  // 过桥板、桥上的围栏和停着卸货的卡车
  m.mat('plain', 'rust', jig(haz, .9), { wear: .7 }); m.box(0, H + .02, b + 1.1, a - .6, H + .2, 1.4, { bottom: true }); const on = (s: number, t: number, a2 = 0) => p.at(s, t, a2, true, H + .05); for (const s of [-a - 1, a + 1]) jersey(on(s, b + 4.4, 1.571), 3, s & 3); for (const [i, s] of [-19, -10, 1, 11, 21].entries()) truck(on(s, b + 6 + (i === 2 ? 0 : 1.4), i === 2 ? 1.571 : .03), { c: jig([T.olive, T.blue, T.khaki, T.olive, T.blue][i], .85), load: i > 2 ? 'none' : 'crates', seed: i + 60 });
  // 地面：操纵台，刚卸下来的货
  if (p.lod > 1) { const q = p.at(-a - 1.6, -1.5).f(); q.mat('plain', 'rust', blue, { wear: .5 }); q.box(0, 0, 0, .4, 1.15, .3); q.mat('plain', 'plaster', T.white, { wear: .5 }); q.box(0, 1.15, 0, .42, 1.2, .32); board(p.at(-a - 3.4, -2.6, Math.PI), { w: 1.5, h: 1.1, c: T.blue, lines: 4, seed: 12 }); for (let i = 0; i < 6; i++) goods(p.at(-6 + (i % 3) * 5.5, -7 - Math.floor(i / 3) * 5), 2.6, i + 31); }
}
/** 门口的救济棚（546–549）：两排棚子，隔离带围出排队的路 */
function relief(p: Pen) {
  for (let i = 0; i < 4; i++) tent(p.at(-24 + i * 16, 0, 1.571), { w: 5, d: 8, wallH: 1.8, h: 3.3, c: i % 2 ? T.white : T.blue, seed: i + 40, lit: .5 }); if (p.lod < 2) return; const m = p.f(); for (let k = 0; k < 4; k++) for (let i = 0; i < 12; i++) { const s = -26 + i * 4.6, t = 8 + k * 2.2; m.mat('metal', 'rust', T.steel, { wear: .3 }); m.bar([s, 0, t], [s, 1, t], .06); if (i < 11) { m.mat('plain', 'plaster', T.red, { wear: .3 }); m.bar([s, .92, t], [s + 4.6, .92, t], .02, .06); } } for (let i = 0; i < 5; i++) goods(p.at(-28 + i * 13, -6.4), 2.4, i + 90);
}

export function hotel(ch: number, e: Era) {
  const S = new Site(e, O, Math.PI / 2), R = (s0: number, t0: number, s1: number, t1: number, c: RGB, a?: number) => S.area([[s0, t0], [s1, t0], [s1, t1], [s0, t1]], c, a), [x, z] = O;
  // 楼后卸货场、门前广场、落客道、花池
  R(-47, -72, 50, 20, blend(MC.concrete, MC.asphalt, .45, .9), .95); R(-46, 18, 40, 112, pave, .96); R(-22, 27, 22, 34, blend(MC.asphalt, MC.concrete, .2, .96), .95); R(-9, 34, 9, 110, blend(pave, MC.sand, .35, 1.04), .95);
  e.blds.push(bx(x, z, A, B, TOP, 'hotel', 'plaster', WALL, { m: M.Tower, lit: .95, roof: 'concrete', seed: 77, ...OLD, tag: 'hotel' }, Math.PI / 2), bx(x - (P0 + P1) / 2, z, PA, (P1 - P0) / 2, PH, 'plain', 'plaster', WALL, { m: M.Custom, lit: 0 }, Math.PI / 2)); S.put(0, 0, 0, 72, 0, body);
  S.put(0, 72, 0, 60, 2, p => joints(p, 40, 34, (s, t) => Math.abs(s) < 9 || Math.abs(Math.abs(s) - 27) < 9 && Math.abs(t) < 9)); for (const s of [-27, 27]) { R(s - 8, 64, s + 8, 80, blend(MC.olive, MC.straw, .2, .96), .95); trees(S, [[s - 4, 68, 6.5], [s + 4, 76, 7.5], [s + 3, 67, 6]], s & 15); }
  for (const s of [-13, 13]) { S.put(s, 38, 0, 3, 1, p => planter(p, s & 15)); S.put(s, 60, 0, 3, 1, p => lampPost(p, 6.5, true)); S.put(s, 92, 0, 3, 1, p => lampPost(p, 6.5, true)); S.put(s, 46, s > 0 ? 1.571 : -1.571, 3, 2, p => bench(p, s & 7)); } for (const [i, s] of [-29, 29].entries()) S.put(s, 36, 0, 3, 1, p => flag(p, 11, i ? T.red : T.khaki, T.white)); for (let i = 0; i < 18; i++) { const s = -21.5 + i * 2.53; S.put(s, 35, 0, 1, 3, bollard); }
  for (const [i, s] of [-15, -8.4, 9, 16].entries()) S.put(s, 30.4, i % 2 ? .02 : Math.PI, 4, 1, p => truck(p, { kind: 'pickup', c: jig([T.dark, T.red, T.khaki, T.dark][i], .85), load: 'none', seed: i + 14 })); S.put(30, 28, 0, 4, 1, p => booth(p, { lit: true, seed: 6 }));
  for (let i = 0; i < 4; i++) S.put(-34 + i * 7, -24, 1.571, 5, 1, p => container(p, { c: jig([T.blue, T.rust, T.olive, T.khaki][i], .85), seed: i + 3 }));
  if (ch >= 546) S.put(24, -67.5, Math.PI, 30, 0, lift); if (ch >= 546 && ch < 550) S.put(0, 48, 0, 40, 1, relief);
}
