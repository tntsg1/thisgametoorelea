// 第三生态保护园西边倒下的那座高楼（289、293）：横在园子和地铁站之间，底下压塌了一段地下通道。
// 原文只写到有这样一座楼。层数、尺寸、断成三截、倒向和上面长的东西都是推测。
import { hash3, noise2, rng } from '../../../shared/noise.ts';
import type { Bld } from '../city.ts';
import { M } from '../city.ts';
import { torn } from '../mass.ts';
import type { Mesh } from '../mesh.ts';
import { C as MC, mx } from '../pal.ts';
import { shrub, tree } from '../roads.ts';
import { Pen, Site, T, jig, log, rubble } from './kit.ts';

type V = [number, number, number];
const { cos, sin, min, max, abs, floor, round } = Math;
/** 楼的半宽、半进深、层高、开间 */
const W = 12, D = 10.5, FH = 3.6, CW = 4;
/** 断成的三截：离楼根多远开始、几层、偏航、俯仰、侧滚、压扁和陷进土里多少米 */
export const PARTS = [{ u: 5, n: 8, yaw: .015, pit: -.035, roll: .03, sink: 8.6 }, { u: 37, n: 9, yaw: -.03, pit: .012, roll: -.075, sink: 7.4 }, { u: 73, n: 7, yaw: .075, pit: -.05, roll: .11, sink: 9.8 }];
const C = { face: mx(MC.concrete, MC.ceramic, .42, .92), core: mx(MC.concrete, MC.ceramic, .2, .8), glass: mx(MC.graphite, MC.vaultBlue, .3, .8), room: mx(MC.concrete, MC.soil, .3, .42), moss: mx(MC.olive, MC.graphite, .22), frame: mx(MC.alloy, MC.graphite, .35), leaf: mx(MC.olive, MC.alloy, 0, 1.05), wood: mx(MC.soil, MC.olive, .25, .9) };

/** 一截楼的坐标系：局部 y 沿楼高（现在是躺着的方向），z 朝天，x 横向 */
function lay(p: Pen, k: number, dir: number): Mesh {
  const q = PARTS[k], a = dir + q.yaw, ex = cos(a), ez = sin(a), cp = cos(q.pit), sp = sin(q.pit), X0: V = [-ez, 0, ex], Y: V = [ex * cp, sp, ez * cp], Z0: V = [-ex * sp, cp, -ez * sp], c = cos(q.roll), s = sin(q.roll), X = X0.map((v, i) => v * c + Z0[i] * s), Z = Z0.map((v, i) => v * c - X0[i] * s);
  p.m.axes([p.x, p.y + D - q.sink, p.z], X, Y, Z); p.m.aoLo = .7; return p.m;
}
/** 三个露在外面的立面：朝天的、两侧的。a 沿面宽，y 沿楼高，d 往楼里多深 */
const SIDE = [{ w: W, at: (a: number, y: number, d: number): V => [a, y, D - d], n: [0, 0, 1] as V, t: [1, 0, 0] as V }, { w: D, at: (a: number, y: number, d: number): V => [W - d, y, a], n: [1, 0, 0] as V, t: [0, 0, 1] as V }, { w: D, at: (a: number, y: number, d: number): V => [d - W, y, a], n: [-1, 0, 0] as V, t: [0, 0, 1] as V }];

/** 立面：每开间一扇窗，窗洞有半米深，玻璃剩一半，后面看得到躺倒的楼板和隔墙 */
function skin(m: Mesh, k: number, lod: number, hive: number) {
  const P = PARTS[k], L = P.n * FH, low = P.sink - D - 1.2, fine = lod > 2;
  SIDE.forEach((f, e) => {
    const cols = round(f.w * 2 / CW), cw = f.w * 2 / cols, st = (s: number) => ({ seed: s & 255, wear: 1, soot: .25, green: e ? .5 : .78, hive }), q = (a0: number, a1: number, y0: number, y1: number, d: number, ao = 1) => m.quad([f.at(a0, y0, d), f.at(a1, y0, d), f.at(a1, y1, d), f.at(a0, y1, d)], f.n, [[a0, y0], [a1, y0], [a1, y1], [a0, y1]], ao), rev = (a0: number, y0: number, a1: number, y1: number, n: V, d0: number, d1: number, ao = .5) => m.quad([f.at(a0, y0, d0), f.at(a1, y1, d0), f.at(a1, y1, d1), f.at(a0, y0, d1)], n, [[0, d0], [Math.hypot(a1 - a0, y1 - y0), d0], [Math.hypot(a1 - a0, y1 - y0), d1], [0, d1]], [1, 1, ao, ao]), neg = (v: V): V => [-v[0], -v[1], -v[2]];
    for (let j = 0; j < P.n; j++) {
      const y = j * FH, y0 = y + .95, y1 = y + 3.05, id = k * 97 + e * 31 + j; m.mat('plain', 'concrete_worn', jig(C.face, .92 + hash3(id, 0, 91) * .14), st(id));
      // 窗下墙和窗上的过梁通长，中间一垛一垛的窗间墙
      const A = max(-f.w, e ? low : -f.w); q(A, f.w, y, y0, 0); q(A, f.w, y1, y + FH, 0); m.mat('plain', 'concrete_worn', jig(C.core, .8), st(id)); for (const [s, t] of [[y + .28, y + .42]]) { rev(A, s, f.w, s, [0, 1, 0], -.14, 0, .8); rev(A, t, f.w, t, [0, 1, 0], -.14, 0, .8); q(A, f.w, s, t, -.14); rev(A, s, f.w, s, [0, -1, 0], -.14, 0, .6); }
      for (let i = 0; i < cols; i++) {
        const a = -f.w + i * cw, b = a + cw, h = hash3(id, i, 92), w0 = a + .42, w1 = b - .42; if (e && b < low) continue; m.mat('plain', 'concrete_worn', jig(C.face, .9 + h * .16), st(id + i * 7));
        const gone = h > .955; q(a, w0, y0, y1, 0); q(w1, b, y0, y1, 0); if (gone && fine) { m.mat('plain', 'rust', MC.rust, { wear: 1 }); for (let r = 0; r < 5; r++) m.bar(f.at(w0 + r * .7, y0 - .1, .1), f.at(w0 + r * .7 + (hash3(id, r, 93) - .5) * .9, y0 + .5 + hash3(id, r, 94), -.2 - hash3(id, r, 95) * .5), .03); }
        const dp = gone ? 1.6 : .5; m.mat('plain', 'plaster', jig(C.face, .72), st(id + i)); rev(w0, y0, w1, y0, [0, 1, 0], 0, dp); rev(w0, y1, w1, y1, [0, -1, 0], 0, dp); rev(w0, y0, w0, y1, f.t, 0, dp); rev(w1, y0, w1, y1, neg(f.t), 0, dp);
        const g = hash3(id, i, 96), fill = !e && noise2(a * .13 + k * 5, y * .11, 97) > .18;
        if (fill) { m.mat('crown', 'grass', jig(C.leaf, .8 + g * .3), { seed: id, hive }); q(w0, w1, y0, y1, .3 + g * .2, .75); continue; } // 朝天的窗洞积了土，长满了草
        if (g < .34) { m.mat('plain', 'concrete', C.glass, { seed: id, wear: .35, green: .3 }); q(w0, w1, y0, y1, .4, .8); } // 还没碎的玻璃，蒙着灰
        else { m.mat('plain', 'plaster', jig(C.room, .55 + g * .5), { seed: id, wear: 1, green: .35, soot: .4 }); q(w0 - .3, w1 + .3, y + .1, y + FH - .1, g > .8 ? 4.6 : 2.6, .22); if (g < .66) { m.mat('plain', 'concrete', C.glass, { seed: id, wear: .4, green: .3 }); const tri = (c: number[][]) => m.poly(c.map(v => f.at(v[0], v[1], .4)), f.n); tri([[w0, y0], [w0 + .5 + g, y0], [w0, y0 + 1.4 * g + .3]]); tri([[w1, y1], [w1 - .4 - g * .7, y1], [w1, y1 - .5 - g]]); if (g > .5) tri([[w1, y0], [w1, y0 + .9], [w1 - 1.1, y0]]); } else if (g > .7 && fine) { m.mat('plain', 'plaster', jig(T.old, .8 + g * .3), { seed: id, wear: 1, green: .3 }); const v = w0 + .3 + g; m.quad([f.at(w0, y1, .3), f.at(v, y1, .3), f.at(v - .3, y0 + .5, .1), f.at(w0 + .1, y0 + .2, .36)], f.n, [[0, 0], [1, 0], [1, 2], [0, 2]], .7); } }
        if (fine) { m.mat('metal', 'rust', C.frame, { seed: id, wear: 1 }); const c = (w0 + w1) / 2; if (g < .72) m.bar(f.at(c, y0, .37), f.at(c, y1, .37), .06); m.bar(f.at(w0, y0 + 1.5, .37), f.at(g < .5 ? w1 : c, y0 + 1.5, .37), .05); if (hash3(id, i, 98) < .16) { const z = f.at(c, y + .5, -.42); m.mat('plain', 'rust', jig(T.white, .72), { seed: id, wear: 1 }); m.box(z[0], z[1] - .32, z[2], e ? .3 : .44, z[1] + .32, e ? .44 : .3, { bottom: true }); } } // 空调外机
      }
    }
  });
  // 屋里：每层一块竖起来的楼板，窗洞里能看见
  m.mat('plain', 'concrete_worn', jig(C.core, .7), { seed: k, wear: 1, green: .3 }); for (let j = 0; j <= P.n; j++) for (const g of [-1, 1]) { const y = j * FH + g * .09; if (y < 0 || y > L) continue; m.quad([[-W + .5, y, low], [W - .5, y, low], [W - .5, y, D - .5], [-W + .5, y, D - .5]], [0, g, 0], [[0, 0], [W * 2, 0], [W * 2, D * 2], [0, D * 2]], [.12, .12, .5, .5]); }
}
/** 最末一截的楼顶：女儿墙、机房、水箱，都侧着 */
function roof(m: Mesh, L: number, low: number) {
  m.mat('plain', 'concrete_worn', C.core, { seed: 8, wear: 1, green: .5 }); m.quad([[-W, L, low], [W, L, low], [W, L, D], [-W, L, D]], [0, 1, 0], [[0, 0], [W * 2, 0], [W * 2, D * 2], [0, D * 2]], .9); m.mat('panelwall', 'concrete_worn', C.face, { seed: 8, wear: 1, green: .5 }); m.box(0, L - .1, D - .15, W, L + 1.1, .15); for (const s of [-1, 1]) m.box(s * (W - .15), L - .1, (low + D) / 2, .15, L + 1.1, (D - low) / 2); m.box(-3, L, 2.5, 4.2, L + 3.8, 3.4); m.mat('metal', 'rust', C.frame, { wear: 1 }); m.box(5.4, L, 5, 1.7, L + 2.2, 1.7); for (const s of [6.6, 8]) m.limb([[s, L, -1], [s, L + 2.6, -1], [s + .6, L + 2.6, 4]], [.22, .22, .22], 8, true); m.bar([-8, L, 7], [-8.6, L + 9, 6.2], .12); for (const y of [4, 6, 8]) m.bar([-9.4, L + y, 6.6], [-7.2, L + y, 6.8], .05);
}
/** 倒楼：楼根在 (s, t)，往 dir 方向躺 */
export function felled(S: Site, s: number, t: number, dir: number, ch: number) {
  const hive = ch >= 646 ? .22 : 0, ex = cos(dir), ez = sin(dir), at = (u: number, v: number): [number, number] => [s + ex * u - ez * v, t + ez * u + ex * v];
  const b = { ux: 1, uz: 0, a: W, b: D, h: 90, m: M.Box, sty: 'ribbon', mat: 'concrete_worn', tint: C.face, roof: 'concrete_worn', rtint: C.core, keep: 1, wear: 1, green: .7, soot: .3, lit: 0, hive } as unknown as Bld;
  PARTS.forEach((P, k) => { const L = P.n * FH, low = P.sink - D - 1.2, [x, z] = at(P.u, 0); S.put(x, z, 0, L + 4, 0, p => {
    const m = lay(p, k, dir), { lod } = p, B = { ...b, seed: 9291 + k } as Bld;
    if (lod < 2) { m.mat('ribbon', 'concrete_worn', C.face, { seed: 40 + k, wear: 1, green: .7, soot: .3, hive }); for (const [a0, b0, a1, b1] of [[W, low, W, D], [W, D, -W, D], [-W, D, -W, low]]) m.wall(a0, b0, a1, b1, 0, L, { v0: P.u, ao0: .9, ao1: .95 }); m.mat('section', 'concrete_worn', C.core, { seed: 40 + k, wear: 1, green: .4 }); m.flat(-W, low, W, D, L, .95); m.flat(-W, low, W, D, 0, .8, true); }
    else { skin(m, k, lod, hive); torn(m, B, W - .3, D - .3, L, lod, rng(k * 77 + 5)); if (k === 2) roof(m, L, low); }
    if (lod > 1) { // 朝天那一面：积下来的土和苔，一片片盖住窗间墙；裂缝和垂下来的钢筋
      m.mat('crown', 'grass', jig(C.leaf, .72), { seed: k, hive }); const n = 26, q = 13; for (let j = 0; j < n; j++) for (let i = 0; i < q; i++) { const f = (i2: number, j2: number) => noise2(i2 * .46 + k * 9, j2 * .4, 101) + .35 * noise2(i2 * 1.3, j2 * 1.2 + k, 102) - .16, g = [f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)], c = g.filter(v => v > 0).length; if (c < 3) continue; const pt = (i2: number, j2: number, v: number): V => [-W + W * 2 * i2 / q, L * j2 / n, D + .03 + min(.3, max(0, v) * .5)], A = [pt(i, j, g[0]), pt(i + 1, j, g[1]), pt(i + 1, j + 1, g[2]), pt(i, j + 1, g[3])].filter((_, e) => g[e] > 0); m.poly(A, [0, 0, 1]); }
    }
  }); });
  // 断口和两侧的瓦砾，断口处堆得高
  for (const [u, v, a, c, h] of [[34.5, 0, 5, 13, 5.4], [71, 0, 5, 13, 5], [101, 2, 6, 13, 4], [2, 0, 6, 13, 4.6], [20, -14, 14, 3.4, 2.6], [20, 14, 14, 3.4, 2.4], [53, -14, 16, 3.6, 2.8], [53, 14, 16, 3.4, 2.6], [86, -13.5, 13, 3.8, 3], [86, 15, 13, 3.8, 3]]) rubble(S, ...at(u, v), a, c, h, round(u * 3 + v + 200), dir);
  // 压在楼上的树：有的从窗洞里长起来，有的是旁边的树倒下来搭在上面
  const r = rng(733), top = (k: number, y: number, x: number) => { const P = PARTS[k]; return 2 * D - P.sink + sin(P.pit) * y + sin(P.roll) * x; };
  PARTS.forEach((P, k) => { for (let i = 0; i < 6; i++) { const y = 3 + (i + r() * .7) / 6 * (P.n * FH - 6), x = (r() - .5) * W * 1.7, h = 3.5 + r() * 6.5, [a, c] = at(P.u + y, x), H = top(k, y, x) - .5; S.put(a, c, 0, h * .6 + H, 1, p => tree(p.m, p.lf, p.x, p.y + H, p.z, h, rng(k * 17 + i), p.lod)); }
    S.put(...at(P.u + P.n * FH / 2, 0), 0, P.n * FH / 2 + 4, 2, p => { if (!p.lf) return; const q = rng(k + 900); for (let i = 0; i < (p.lod > 2 ? 90 : 40); i++) { const y = q() * P.n * FH, x = (q() - .5) * W * 1.96, [a, c] = at(P.u + y, x), g = q() < .5, [X, Z] = S.w(a, c); shrub(p.lf, X, p.y + top(k, y, x) - .1, Z, g ? .5 + q() * .5 : .9 + q() * 1.2, q, g); } }); });
  for (const [u, side, h, lean, i] of [[15, -1, 13, .2, 1], [46, 1, 15, -.3, 2], [60, -1, 12, .35, 3], [82, 1, 14, .1, 4], [94, -1, 11, -.2, 5]] as const) { const [a, c] = at(u, side * (W + 7)), k = u < 36 ? 0 : u < 71 ? 1 : 2; S.put(a, c, 0, h, 1, p => { // 倒木：根翻起来，树干搭在楼顶边上，枝子断的断、秃的秃
    const m = p.f(), H = top(k, u - PARTS[k].u, side * W) + .5, x = -side * -ez, z = -side * ex, to: V = [x * (h - 3.5) + ex * lean * h, H + .9, z * (h - 3.5) + ez * lean * h]; log(m, [0, .3, 0], to, .3, p.lod > 2 ? 9 : 5, C.wood, i); m.mat('plain', 'bark', C.wood, { seed: i, wear: .7, green: .5 }); const q = rng(i * 31); for (let e = 0; e < (p.lod > 1 ? 9 : 4); e++) { const f = .45 + q() * .5, w = q() * 6.28, l = 1.2 + q() * 2.2, o: V = [to[0] * f, .3 + (to[1] - .3) * f, to[2] * f], d: V = [o[0] + cos(w) * l * .7 + to[0] / h * l * .5, o[1] + abs(sin(w * 1.7)) * l * .7, o[2] + sin(w) * l * .7 + to[2] / h * l * .5]; m.limb([o, d], [.09, .02], 4); if (p.lf && p.lod > 1) { const [X, Z] = [p.x + d[0], p.z + d[2]]; shrub(p.lf, X, p.y + d[1] - .5, Z, .9 + q() * .7, q, false); } }
    for (let e = 0; e < 7; e++) { const w = e / 7 * 6.28; m.limb([[0, .3, 0], [-to[0] / h * .8 + cos(w) * .5, .3 + sin(w) * 1.1, -to[2] / h * .8 + cos(w) * .5], [-to[0] / h * 1.1 + cos(w) * .9, .2 + sin(w) * 1.7, -to[2] / h * 1.1 + cos(w) * .9]], [.14, .07, .02], 4); } }); }
}
