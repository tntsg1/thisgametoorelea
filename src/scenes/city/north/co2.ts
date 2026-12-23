// 五环线高架边上的写字楼，第二十层是战前的二氧化碳捕集器。括号里的数字是章号。
// 原文写到的：楼就在五环高架边缘（160）；捕集器占半层，和上面一层打通，整栋楼的废气由中央换气系统送上去（163）；备用聚变发电机的燃料棒在第 160 章被取走。
// 推测的：楼有多高、外形、哪几面玻璃掉了，设备的样子，楼前的广场。
import { noise2, rng } from '../../../shared/noise.ts';
import type { RGB } from '../city.ts';
import { C as MC, mx } from '../pal.ts';
import { car } from '../roads.ts';
import { RoadCls } from '../plan.ts';
import { CO2_O } from './polys.ts';
import { bushes, face, jig, junk, lattice, pile, rubble, Site, T, trees, type Era, type Pen } from './kit.ts';

const FL = 24, H = 3.9, A = 19.2, B = 14.4, BAY = 4.8, Y0 = 5.4, conc: RGB = mx(MC.concrete, MC.sand, .12, .98), glass: RGB = mx(MC.vaultBlue, MC.graphite, .52, .9), fin: RGB = mx(MC.alloy, MC.graphite, .35), pale: RGB = mx(MC.ceramic, MC.alloy, .22);
const yOf = (f: number) => f < 1 ? 0 : Y0 + (f - 1) * H; // 第 f+1 层楼面；底层高 5.4 米
const CAP = 19; // 第二十层
/** 幕墙：每块玻璃在不在由噪声定，掉的地方连成片 */
const has = (side: number, i: number, f: number) => noise2(i * .37 + side * 9.1, f * .21, 160) + noise2(i * 1.3 + side * 3, f * .9, 161) * .5 > (side === 2 ? .22 : side === 0 ? .02 : -.18);

function towerBody(p: Pen) {
  const m = p.f(), nx = A * 2 / BAY, nz = B * 2 / BAY, st = { seed: 160, wear: .8, green: .14, soot: .12 }, top = yOf(FL), near = p.lod > 2;
  if (p.lod < 1) { m.mat('ribbon', 'concrete', glass, { ...st, lit: 0 }); m.box(0, -1, 0, A, top, B); m.mat('plain', 'concrete_worn', conc, st); m.box(-2, top, 0, 8, top + 7, 6); return; }
  for (let f = 0; f <= FL; f++) { // 楼板；捕集器上面那层的西半边是空的
    const y = yOf(f); m.mat('plain', 'concrete_worn', jig(conc, .95 + (f % 3) * .03), { ...st, seed: 160 + f }); if (f === CAP + 1) m.box(A / 2, y - .32, 0, A / 2 + .3, y, B + .3, { bottom: true }); else m.box(0, y - .32, 0, A + .3, y, B + .3, { bottom: true });
  }
  m.mat('plain', 'concrete_worn', jig(conc, .9), st); for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) if (i % nx === 0 || k % nz === 0 || p.lod > 1 && i % 2 === 0 && k % 2 === 0) m.box(-A + i * BAY, -.4, -B + k * BAY, .36, top, .36);
  m.mat('panelwall', 'concrete_worn', jig(conc, .86), st); m.box(5, 0, 0, 6.2, top + 4, 4.6); // 核心筒
  // 幕墙：横梁、竖梃、还在的玻璃
  for (const [side, n, half, t] of [[0, nx, A, -B - .42], [2, nx, A, B + .42], [1, nz, B, A + .42], [3, nz, B, -A - .42]] as [number, number, number, number][]) {
    const q = (u: number, y: number, o = 0): number[] => side % 2 ? [t + Math.sign(t) * o, y, u] : [u, y, t + Math.sign(t) * o], N = side % 2 ? [Math.sign(t), 0, 0] : [0, 0, Math.sign(t)], sub = p.lod > 1 ? 2 : 1;
    for (let f = 1; f < FL; f++) { const y = yOf(f), open = f === CAP || f === CAP + 1; if (open && side !== 1) continue; for (let i = 0; i < n * sub; i++) { if (!has(side, i / sub, f)) continue; const u = -half + i * BAY / sub, w = BAY / sub, tilt = has(side, i + 40, f * 3) ? 0 : (near ? .05 : 0); m.mat('ribbon', 'concrete', jig(glass, .92 + ((i * 7 + f * 3) % 5) * .035), { seed: (i + f * 13 + side * 40) & 255, wear: .5, green: .05 }); face(m, [q(u + .05, y + .05), q(u + w - .05, y + .05), q(u + w - .05, y + H - .4, tilt), q(u + .05, y + H - .4, tilt)], N); if (near) face(m, [q(u + .05, y + .05, -.06), q(u + w - .05, y + .05, -.06), q(u + w - .05, y + H - .4, -.06), q(u + .05, y + H - .4, -.06)], N.map(v => -v)); } }
    if (p.lod < 2) continue; m.mat('metal', 'concrete_panel', fin, { seed: side, wear: .7 }); for (let i = 0; i <= n * 2; i++) { const u = -half + i * BAY / 2, r = rng(side * 100 + i), y1 = r() < .14 ? yOf(8 + Math.floor(r() * 14)) : top; m.bar(q(u, Y0, .04), q(u, y1, .04), .12); } for (let f = 1; f <= FL; f++) m.bar(q(-half, yOf(f) - .16, .05), q(half, yOf(f) - .16, .05), .1, .34);
  }
  if (!near) return; const r = rng(163); // 楼里剩下的隔墙、桌子、垂下来的吊顶和藤蔓
  for (let f = 1; f < FL; f++) if (f !== CAP && f !== CAP + 1) for (let i = 0; i < 5; i++) { const s = -A + 1.5 + r() * (A * 2 - 3), t = (r() < .5 ? -1 : 1) * (6.4 + r() * 6), y = yOf(f); if (r() < .4) { m.mat('plain', 'plaster', T.white, { seed: i + f, wear: .9, green: .1 }); m.box(s, y, t, .06, y + 2.2 + r() * 1.2, 1.4 + r()); } else { m.mat('plain', 'bark', T.plank, { seed: i + f, wear: .8 }); m.box(s, y + .68, t, .75, y + .74, .4, { bottom: true }); m.box(s, y, t, .7, y + .66, .04); } }
const l = p.lf; if (!l) return; l.frame(p.x, p.y, p.z, Math.cos(p.a), Math.sin(p.a)); for (let i = 0; i < 34; i++) { const f = 2 + Math.floor(r() * 21), s = -A + r() * A * 2, y = yOf(f), h = 2.4 + r() * 6, w = .9 + r() * 1.3, e = r() < .5 ? -1 : 1, t = e * (B + .6); l.mat('leaf', i % 2 ? 'leaf_a' : 'leaf_b', mx(MC.olive, MC.straw, .2 + r() * .2, .85), { seed: i }); l.quad([[s - w, y - h, t], [s + w, y - h, t], [s + w, y + .4, t], [s - w, y + .4, t]], [0, .2, e], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
}
/** 第二十、二十一层的捕集器：吸收塔、压缩机、风机、管线，西半边挑空两层 */
function capture(p: Pen, taken: boolean) {
  const y = yOf(CAP), m = p.f(), n = p.lod > 2 ? 20 : 10, D = 2 * H - .4; m.mat('metal', 'corrugated', T.steel, { wear: .6 }); m.box(-A / 2 - 1, y, 0, A / 2 - 1, y + .06, B - .5, { bottom: true });
  for (let i = 0; i < 4; i++) for (const t of [-9, 9]) { const s = -16.5 + i * 4.3; m.mat('metal', 'concrete_panel', jig(pale, .94 + (i % 2) * .06), { seed: i, wear: .45 }); m.tube(s, y + .5, t, 1.55, y + D - 1, 1.55, n, false); m.tube(s, y + D - 1, t, 1.55, y + D - .4, .5, n); m.mat('metal', 'rust', T.steel); for (const h of [.4, 2.6, 4.8]) m.tube(s, y + h, t, 1.66, y + h + .16, 1.66, n, false); m.bar([s, y + D - .5, t], [s, y + D - .5, t > 0 ? 5 : -5], .5); m.bar([s, y + 1.2, t], [s, y + 1.2, t > 0 ? 6.4 : -6.4], .22); }
  m.mat('metal', 'rust', pale, { wear: .5 }); for (const t of [-5, 5]) m.bar([-18, y + D - .5, t], [-1.5, y + D - .5, t], .9); m.mat('metal', 'rust', mx(MC.hazard, MC.rust, .3), { wear: .5 }); for (const t of [-6.4, 6.4]) m.bar([-18, y + 1.2, t], [-1.5, y + 1.2, t], .26);
  for (let i = 0; i < 3; i++) { const s = -15 + i * 5; m.mat('metal', 'concrete_panel', mx(MC.vaultBlue, MC.alloy, .3), { seed: i, wear: .5 }); m.box(s, y + .1, 0, 1.7, y + 1.9, 1.5); m.limb([[s - 1.4, y + 2.5, 0], [s + 1.4, y + 2.5, 0]], [.75, .75], n, true); m.mat('metal', 'rust', T.steel); m.tube(s, y + 1.9, 0, .3, y + D - .5, .3, 10, false); }
  m.mat('metal', 'concrete_panel', pale, { wear: .4 }); m.box(-3.4, y + .1, 0, 1.2, y + 2.8, 2.4); m.mat('plain', 'concrete', T.dark); for (const t of [-1.2, 0, 1.2]) m.box(-4.64, y + .5, t, .03, y + 2.3, .42); if (taken && p.lod > 2) { m.mat('metal', 'concrete_panel', fin); m.box(-6, y + .1, 1.2, .5, y + .2, .42, { bottom: true }); } // 备用发电机，盖板卸在地上
  // 顺着东北角外墙上来的换气总管，进到二十层
  m.mat('metal', 'concrete_panel', fin, { seed: 5, wear: .7 }); m.box(-A - 1.5, 0, 4.5, 1, y + 3, 2.2); if (p.lod > 1) for (let h = 2; h < y; h += 3.9) m.box(-A - 1.5, h, 4.5, 1.08, h + .22, 2.28, { bottom: true }); m.box(-A - .2, y + 1.4, 4.5, 1.6, y + 3, 2.2, { bottom: true });
}
/** 楼顶：排风机组、冷却塔、折断的天线 */
function crown(p: Pen) { const y = yOf(FL), m = p.f(), n = p.lod > 2 ? 18 : 9; m.mat('plain', 'concrete_worn', conc, { wear: .9, green: .2 }); for (const e of [-1, 1]) { m.box(0, y, e * (B + .1), A + .3, y + 1.2, .18); m.box(e * (A + .1), y, 0, .18, y + 1.2, B); } for (const [s, t] of [[-14, -8], [-14, 0], [-14, 8], [-8, 8]]) { m.mat('metal', 'concrete_panel', jig(pale, .85), { seed: s + t + 30, wear: .8 }); m.box(s, y + .3, t, 2.2, y + 2.6, 2.2); m.mat('metal', 'rust', T.steel); m.tube(s, y + 2.6, t, 1.8, y + 3.3, 1.8, n, false); } m.mat('metal', 'rust', T.steel, { wear: .9 }); lattice(m, p.lod, [13, y, -7], [0, 1, 0], [1, 0, 0], [0, 0, 1], 11, .8, 8, .08); m.bar([13, y + 11, -7], [16.5, y + 9, -5], .1); }
/** 底层门厅、台阶、雨棚 */
function lobby(p: Pen) { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { wear: .8, green: .2 }); m.box(0, -.5, -B - 4, 13, .3, 4.4); m.box(0, -.5, -B - 9, 13.6, .15, .8); m.mat('metal', 'concrete_panel', fin, { wear: .7 }); m.box(-1, 4.5, -B - 3.4, 11, 4.95, 3.6, { bottom: true }); for (const s of [-10.4, 8.6]) m.bar([s, 0, -B - 6.4], [s, 4.5, -B - 6.4], .3); m.mat('ribbon', 'concrete', glass, { wear: .6, green: .1 }); for (let i = 0; i < 8; i++) if (i % 3 !== 1) face(m, [[-A + i * 4.8 + .1, .1, -B - .1], [-A + i * 4.8 + 4.7, .1, -B - .1], [-A + i * 4.8 + 4.7, 4.8, -B - .1], [-A + i * 4.8 + .1, 4.8, -B - .1]], [0, 0, -1]); if (p.lod > 2) { m.mat('metal', 'rust', T.steel); for (const s of [-2.8, 0, 2.8]) m.tube(s, .3, -B - .3, 1.2, 3, 1.2, 14, false); } }

export function co2(ch: number, e: Era) {
  const S = new Site(e, CO2_O); S.area([[-60, -44], [62, -48], [62, 46], [-60, 48]], mx(MC.concrete, MC.olive, .22, .9), .85); S.area([[-34, -40], [34, -40], [34, 22], [-34, 22]], mx(MC.concrete, MC.sand, .15, .98), .9, { u: [1, 0], s: 3, c: mx(MC.concrete, MC.graphite, .3) });
  S.put(0, 0, 0, 100, 0, p => { towerBody(p); if (p.lod > 0) { capture(p, ch >= 160); crown(p); lobby(p); } }); S.street([[-52, -47], [-50, 42], [54, 40]], 3.4, RoadCls.Lane, { ruin: .5, lamps: false });
  // 掉下来的玻璃和幕墙框架，堆在南面和西面墙脚
  for (const [s, t, a, b, k] of [[-6, 21, 14, 4, 1], [15, 20, 7, 3.4, 2], [-27, -4, 4, 9, 3]]) rubble(S, s, t, a, b, 1.3, k); for (let i = 0; i < 8; i++) S.put(-18 + i * 5.4, 24 + (i % 3) * 2, i, 4, 2, p => { const m = p.f(); m.mat('metal', 'concrete_panel', fin, { seed: i, wear: .9 }); for (const u of [0, 1.2]) m.bar([-2, .1 + u * .2, u - .6], [2, .3, u - .5], .07); m.mat('ribbon', 'concrete', glass, { wear: .7 }); face(m, [[-1.6, .16, -.6], [.6, .2, -.6], [.2, .34, .6], [-1.8, .36, .5]], [0, 1, .1]); });
  // 楼前广场：花坛里的树长过了头，路障、撞在一起的车；东侧是下地库的坡道口
  for (const s of [-24, 24]) S.put(s, -31, 0, 8, 1, p => { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { wear: .8, green: .3 }); for (const x of [-1, 1]) { m.box(0, -.3, x * 3, 7, .55, .25); m.box(x * 6.8, -.3, 0, .25, .55, 3); } m.mat('plain', 'dirt', T.dirt); m.box(0, -.3, 0, 6.6, .35, 2.8); }); trees(S, [[-26, -31, 10], [-21, -30, 8], [23, -31, 11], [27, -32, 7], [-44, 30, 9], [46, 26, 10], [48, -30, 9], [36, 34, 8]], 160); for (const [s, t, R, n] of [[-24, -31, 5, 14], [24, -31, 5, 14], [0, 28, 20, 40], [-40, 0, 12, 30], [44, 0, 12, 30], [10, -40, 18, 24]]) bushes(S, s, t, R, n, s + t + 90, .7, .8);
  for (const [i, [s, t, a]] of ([[-9, -34, .3], [-4, -36, 1.2], [9, -33, 2.7], [42, 10, 1.5], [-49, 14, 1.6], [30, 37, .1]] as number[][]).entries()) S.put(s, t, a, 4, 1, p => { car(p.f(), 0, 0, 0, 0, rng(i + 160), p.lod); if (i === 1) junk(p.at(3, 1), 1.6, 5); });
  S.put(34, 0, 0, 14, 1, p => { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { wear: .8, green: .2 }); for (const x of [-3.6, 3.6]) face(m, [[x, 0, -11], [x, 0, 9], [x, 3.1, 9], [x, 3.1, 3], [x, .5, -11]], [Math.sign(x), 0, 0]); for (const x of [-3.6, 3.6]) m.box(x, -.3, -1, .2, 1, 10); m.box(0, 2.8, 6, 3.8, 3.2, 3.4, { bottom: true }); m.mat('plain', 'concrete', T.dark); face(m, [[-3.4, 0, 3], [3.4, 0, 3], [3.4, 2.8, 3], [-3.4, 2.8, 3]], [0, 0, -1]); m.mat('metal', 'rust', mx(MC.hazard, MC.rust, .3), { wear: .8 }); m.bar([-3.2, 1, -10], [1.2, .2, -10.6], .1); }); for (const [s, t] of [[33, -8], [36, -3]]) S.put(s, t, s, 3, 2, p => pile(p, 1.8, .6, 'rubble', T.conc, s)); S.put(-14, -28, .4, 5, 2, p => junk(p, 2.4, 12));
}
