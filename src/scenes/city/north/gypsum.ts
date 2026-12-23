// 菱湖流出去的小溪边上的石膏矿。括号里的数字是章号。
// 原文写到的：两个玩家在湖边没找到硫磺，却在菱湖往外流的一条小河旁发现了石膏；在那之前烧水泥的人已经在往料里掺石膏粉了（44）；碾好的石膏粉装瓶放在木工房里（50）。
// 推测的：矿点在溪边哪一段、挖出来的两级台阶、料堆、推车、跳板和晾粉的棚子。
import { noise2, rng } from '../../../shared/noise.ts';
import { spill } from '../home/kit.ts';
import { C as MC, mx } from '../pal.ts';
import { RoadCls } from '../plan.ts';
import type { P } from '../poly.ts';
import { Site, T, barrow, bushes, crate, face, jig, log, pile, trees, type Era, type Pen } from './kit.ts';
import { GYP_A, GYP_O } from './polys.ts';

const WHITE = mx(MC.ceramic, MC.canvas, .25, 1.02), VEIN = mx(MC.ceramic, MC.concrete, .55), RUST = mx(MC.canvas, MC.rust, .25);
/** 一道石膏岩面：沿 s 从 a 到 b、底高 y0、顶高 y1，层理横着走，夹灰色泥层。t 给出每一处岩面的位置 */
function ledge(p: Pen, a: number, b: number, y0: number, y1: number, t: (s: number) => number, seed: number, bend: (s: number) => number = () => 0) {
  const m = p.f(), n = Math.max(3, Math.round((b - a) / (p.lod > 2 ? .7 : 2))), K = p.lod > 2 ? 5 : 2, Q = (i: number, k: number) => { const s = a + (b - a) * i / n, e = noise2(s * .8, k * 1.7, seed), y = y0 + (y1 - y0) * k / K; return [s, y + (k === K ? bend(s) : 0), t(s) + (1 - k / K) * .55 + e * .34]; };
  for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) { const q = noise2(i * .31, k * 2.3, seed + 5); m.mat('plain', 'rubble', k % 3 === 2 ? jig(VEIN, .95 + q * .1) : q > .32 ? RUST : jig(WHITE, .95 + q * .12), { seed: seed + k, wear: .5 }); const A = Q(i, k), B = Q(i + 1, k), C = Q(i + 1, k + 1), D = Q(i, k + 1); face(m, [A, B, C], [0, .3, 1]); face(m, [A, C, D], [0, .3, 1]); if (p.lod > 2 && k < K - 1) { const L = Q(i, k + 1), R = Q(i + 1, k + 1); face(m, [L, R, [R[0], R[1] + .02, R[2] - .3], [L[0], L[1] + .02, L[2] - .3]], [0, 1, 0]); } }
}
/** 敲下来的石膏块：有棱的薄板状，断面发亮 */
function lumps(p: Pen, R: number, n: number, seed: number) { const m = p.f(), r = rng(seed); if (p.lod < 3) n = n / 3 | 0; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = R * Math.sqrt(r()), s = Math.cos(a) * d, t = Math.sin(a) * d, w = r() * 3.1, c = Math.cos(w), z = Math.sin(w), l = .1 + r() * r() * .42, b = l * (.5 + r() * .4), h = l * (.35 + r() * .5), y = p.h(s, t), q = [[-l, -b], [l * .8, -b], [l, b * .6], [-l * .4, b]].map(([x, v]) => [s + c * x - z * v, t + z * x + c * v] as P), u = q.map(([x, v]) => [s + (x - s) * .8, t + (v - t) * .8] as P); m.mat('plain', 'rubble', r() < .2 ? VEIN : jig(WHITE, .92 + r() * .1), { seed: i, wear: .3 }); m.loft(q, u, y - .05, y + h); m.cap(u, y + h); } }
export function gypsum(ch: number, e: Era) {
  const S = new Site(e, GYP_O, GYP_A), r = rng(44), on = ch >= 44, SOIL = mx(MC.soil, MC.canvas, .3);
  for (const [s, t, R, k] of [[0, -9, 11, 1], [-7, -10, 8, 2], [8, -9, 8, 3], [0, -17, 9, 4]]) S.spot(s, t, R, k % 2 ? mx(MC.ceramic, MC.sand, .35, .95) : jig(WHITE, .92), .85, .35, k + 44); for (let i = 0; i < 26; i++) S.spot((r() - .5) * 30, -4 - r() * 17, .8 + r() * 2.4, r() < .5 ? SOIL : VEIN, .55, .5, i + 60);
  // 岩面都从沟外的平地量高度：下台阶面 −2.9，上台阶面 −1.5
  S.put(0, -34, 0, 30, 1, p => { p = p.at(0, 34, 0, true); ledge(p, -13.5, 13.5, -3.1, -1.42, s => -14.3 + noise2(s * .25, 2, 4) * .8, 1); ledge(p, -10.5, 10.5, -1.62, .06, s => -20.3 + noise2(s * .25, 7, 4) * .8, 2, s => noise2(s * .5, 1, 9) * .12); for (const e2 of [-1, 1]) { const q = p.at(e2 * 13.6, -9.5, e2 > 0 ? Math.PI / 2 : -Math.PI / 2, true); ledge(q, -5, 5.4, -3, -.6, () => -.2, 3 + e2, s => (e2 > 0 ? s : -s) * -.16); } });
  trees(S, [[-26, -14, 7], [-22, -28, 8], [24, -16, 7], [18, -30, 9], [-34, -34, 8], [32, -36, 8], [6, -42, 8]], 44); for (const [s, t, R] of [[-19, -12, 4], [19, -11, 4], [-14, -25, 4], [15, -25, 3.6], [-28, -2, 4], [26, -3, 4], [-30, -22, 5]]) bushes(S, s, t, R, 14, s + 90, .7, .8);
  S.put(5, -9, 0, 7, 2, p => lumps(p, 5, 26, 3)); S.put(-6, -8, 0, 7, 2, p => lumps(p, 4.6, 22, 4)); if (!on) return;

  // ───── 44 章起：有人来挖 ─────
  S.street([[-6, -27], [-3, -36], [4, -50]], 1.5, RoadCls.Dirt); S.put(-8, -25, .2, 5, 1, p => { pile(p, 2, 1.1, 'rubble', jig(WHITE, .95), 44); lumps(p, 2.8, 26, 9); }); spill(S, GYP_O[0] + Math.cos(GYP_A) * -8 - Math.sin(GYP_A) * -25, GYP_O[1] + Math.sin(GYP_A) * -8 + Math.cos(GYP_A) * -25, 1.8, jig(WHITE, .95), 44);
  S.put(3.4, -10.6, .4, 2, 2, p => { barrow(p, 3); const m = p.f(.42); m.mat('plain', 'rubble', WHITE, { wear: .3 }); for (let i = 0; i < 7; i++) m.box(-.1 + (i % 3) * .22, i > 3 ? .16 : .06, -.12 + (i % 2) * .22, .12, i > 3 ? .34 : .2, .1); });
  // 镐、钎、铁锹、筐
  S.put(-3, -12.6, 0, 3, 2, p => { const m = p.f(); for (const [s, t, a] of [[0, 0, .3], [.5, -.3, -.2]]) { m.mat('plain', 'bark', T.plank, { wear: .6 }); m.bar([s, 0, t], [s + a, 1.05, t - .5], .045); m.mat('metal', 'rust', T.iron, { wear: .6 }); m.limb([[s + a - .3, .94, t - .5], [s + a, 1.06, t - .5], [s + a + .3, .94, t - .5]], [.015, .04, .015], 5, true); } m.mat('metal', 'rust', T.steel, { wear: .7 }); m.bar([1.4, .05, .3], [2.6, .08, .1], .04); m.bar([1.3, .05, .6], [2.4, .07, .7], .04); for (const [s, t] of [[-1.2, .7], [-1.9, .3], [2.2, 1.6]]) { m.mat('plain', 'bark', mx(MC.straw, MC.soil, .3), { wear: .6 }); m.tube(s, 0, t, .24, .42, .32, p.lod > 2 ? 12 : 6, false); m.mat('plain', 'rubble', WHITE); m.tube(s, .3, t, .29, .5, .12, 7); } });
  // 木跳板：从下台阶搭到平地
  S.put(9.5, -28, 0, 13, 1, p => { p = p.at(0, 28, 0, true); const m = p.f(), run = (a: number[], b: number[], k: number) => { m.mat('plain', 'bark', T.plank, { seed: k, wear: .8 }); for (const w of [-.32, .32]) m.bar([a[0] + w, a[1], a[2]], [b[0] + w, b[1], b[2]], .5, .06); m.mat('plain', 'bark', T.old, { seed: k }); const n = 9; for (let i = 1; i < n; i++) { const f = i / n; m.box(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + .02, a[2] + (b[2] - a[2]) * f, .58, a[1] + (b[1] - a[1]) * f + .08, .03, { bottom: true }); } }; run([0, -2.75, -9.6], [0, -1.4, -15.4], 1); run([-1, -1.38, -16.4], [-1, .12, -21.8], 2); for (const t of [-12, -18.6]) log(m, [-1.2, t < -15 ? -1 : -2.3, t], [1, t < -15 ? -1 : -2.3, t], .09, 6); });
  // 晾粉的棚子：四根木柱、篷布顶，底下是装粉的袋子和一副石碾
  S.put(-14, -31, .15, 5, 1, p => { const m = p.f(); m.mat('plain', 'bark', T.log, { wear: .7 }); for (const s of [-2.1, 2.1]) for (const t of [-1.5, 1.5]) m.bar([s, -.3, t], [s, t < 0 ? 2.1 : 2.6, t], .12); for (const t of [-1.5, 1.5]) m.bar([-2.3, t < 0 ? 2.1 : 2.6, t], [2.3, t < 0 ? 2.1 : 2.6, t], .1); m.mat('plain', 'plaster', mx(MC.canvas, MC.olive, .3), { wear: .8 }); const q = [[-2.5, 2.1, -1.9], [2.5, 2.1, -1.9], [2.5, 2.72, 1.9], [-2.5, 2.72, 1.9]]; face(m, q, [0, 1, 0]); face(m, q.map(v => [v[0], v[1] - .03, v[2]]), [0, -1, 0]); m.mat('plain', 'rubble', T.stone, { wear: .5 }); m.tube(-1, 0, 0, .62, .42, .6, p.lod > 2 ? 16 : 8); m.limb([[-1.32, .72, 0], [-.68, .72, 0]], [.28, .28], p.lod > 2 ? 14 : 7, true); m.mat('plain', 'bark', T.plank); m.bar([-1.4, .72, 0], [.2, .74, 0], .06); m.mat('plain', 'rubble', WHITE); m.tube(-1, .42, 0, .56, .46, .4, 10); for (let i = 0; i < 5; i++) { m.mat('plain', 'plaster', jig(T.bag, .9 + (i % 3) * .08), { seed: i, wear: .7 }); m.box(.75 + (i % 3) * .5, i > 2 ? .26 : 0, .6 - (i > 2 ? .1 : 0), .23, i > 2 ? .5 : .28, .36); } crate(m, 1.2, -.8, .4, .4, .3, T.plank, 0, 4); });
}
