// 新世界百货和 7 号线地铁站。
// 原文只在第 37 章提到站名“清泉市北郊 7 号线新世界百货站”。大楼、地铁口、广场的样子全是推测：按战前路口的大型百货来做，荒了两百年。
import { noise2, rng } from '../../../shared/noise.ts';
import { hanzi } from '../hanzi.ts';
import { C as MC, mx } from '../pal.ts';
import type { P } from '../poly.ts';
import { car } from '../roads.ts';
import { Occ, Site, T, bushes, digits, jig, junk, rubble, trees, type Era, type Pen } from './kit.ts';
import { metro, vent } from './huayuan.ts';
import { MALL_A, MALL_O } from './polys.ts';

/** 主楼半长、半宽，首层高，标准层高，层数，结构柱距 */
const A = 44, B = 20, G = 6.4, H = 5, N = 6, BAY = 4, top = G + H * (N - 1);
/** 第 k 层楼板的标高 */
const Y = (k: number) => k ? G + (k - 1) * H : 0;
/** 西头塌掉的边界：越往上塌得越多，边是锯齿形的 */
const west = (k: number, t: number) => k < 2 ? -A : -A + (k - 1) * 4.6 + 3.4 * noise2(t / 5, k * 1.7, 91);
/** 中庭：中间一跑挑空，顶上是玻璃天棚 */
const VOID = [-9, 15, -7, 7];

/** 主楼：楼板、柱子、外挂的金属墙板，墙板掉了的地方看得见里面 */
function store(p: Pen) {
  const m = p.f(), skin = mx(MC.ceramic, MC.sand, .3, .82), rib = mx(MC.alloy, MC.graphite, .3), r = rng(737), low = p.lod < 1;
  if (low) { m.mat('panelwall', 'concrete_worn', skin, { seed: 7, wear: .9, green: .25 }); m.box(6, 0, 0, A - 6, top, B); m.box(-A + 8, 0, 0, 8, Y(3), B - .5); return; }
  // 楼板：中庭四周各一块，西头按塌掉的边界收
  for (let k = 0; k <= N; k++) { const y = Y(k); m.mat('plain', 'concrete_worn', jig(T.conc, .82 + k % 2 * .08), { seed: k, wear: .95, green: k > 3 ? .4 : .2 }); const strip = (t0: number, t1: number, s0: number, s1: number) => { for (let t = t0; t < t1 - .01; t += 4) { const u = Math.min(t1, t + 4), w = Math.max(s0, west(k, (t + u) / 2)); if (w < s1 - 1) m.box((w + s1) / 2, y - .42, (t + u) / 2, (s1 - w) / 2, y, (u - t) / 2, { bottom: true }); } };
    if (!k) { m.box(0, -.8, 0, A + .4, .12, B + .4); continue; } strip(-B + .3, VOID[2], -A, A - .3); strip(VOID[3], B - .3, -A, A - .3); strip(VOID[2], VOID[3], -A, VOID[0]); strip(VOID[2], VOID[3], VOID[1], A - .3); }
  // 柱子和断头钢筋
  for (let i = 0; i <= 11; i++) for (let j = 0; j <= 5; j++) { const s = -A + .8 + i * (2 * A - 1.6) / 11, t = -B + .8 + j * (2 * B - 1.6) / 5; let k = N; while (k > 1 && west(k, t) > s - .4) k--; m.mat('plain', 'concrete_worn', T.conc, { seed: i * 7 + j, wear: .9, green: .2 }); m.box(s, 0, t, .42, Y(k) - (k < N ? r() * 2 : 0), .42); if (k < N && p.lod > 1) { m.mat('metal', 'rust', T.rust, { wear: 1 }); for (const [a, b] of [[-.25, -.25], [.25, -.2], [.2, .25], [-.22, .22]]) m.bar([s + a, Y(k) - 1.6, t + b], [s + a * 2 + (r() - .5), Y(k) + .5 + r() * 1.1, t + b * 2 + (r() - .5)], .04); } }
  // 外墙：每层一块四米宽的压型金属板，竖向肋条，掉了一部分
  const gone = (s: number, t: number, k: number) => noise2(s / 13 + k * .31, t / 11 + k * .47, 92) > .3 || west(k + 1, t) > s - 2, panel = (s: number, t: number, along: boolean, k: number, id: number) => {
    const y0 = Y(k) + .06, y1 = Y(k + 1) - .06, c = jig(skin, .9 + ((id * 37 + k * 11) % 17) / 17 * .16); if (gone(s, t, k)) { if (p.lod > 1 && id % 3 === 0 && west(k + 1, t) < s - 2) { m.mat('metal', 'rust', T.rust, { seed: id, wear: 1 }); for (const e of [-.9, .9]) m.box(s + (along ? e * BAY * .5 : 0), y0, t + (along ? 0 : e * BAY * .5), .06, y1, .06); } return; }
    m.mat('panelwall', 'concrete_worn', c, { seed: id + k * 31, wear: .9, green: .28, soot: .12 }); m.box(s, y0, t, along ? BAY / 2 - .05 : .09, y1, along ? .09 : BAY / 2 - .05); if (p.lod < 2) return; m.mat('metal', 'rust', rib, { seed: id, wear: .8 }); const f = along ? Math.sign(t) : Math.sign(s); for (const e of [-1, 0, 1]) m.box(s + (along ? e * 1.32 : f * .17), y0, t + (along ? f * .17 : e * 1.32), along ? .07 : .12, y1, along ? .12 : .07); };
  for (let k = 1; k < N; k++) { for (let i = 0; i < 22; i++) for (const f of [-1, 1]) { const s = -A + (i + .5) * BAY; if (f > 0 && s > 26) continue; panel(s, f * B, true, k, i + (f > 0 ? 40 : 0)); } for (let i = 0; i < 10; i++) for (const f of [-1, 1]) { const t = -B + (i + .5) * BAY; if (f > 0 && t > 4) continue; panel(f * A, t, false, k, i + (f > 0 ? 80 : 100)); } }
  // 首层橱窗：玻璃大半碎了，窗框还在；门厅两跑宽
  for (let i = 0; i < 22; i++) for (const f of [-1, 1]) { const s = -A + (i + .5) * BAY, door = f > 0 && Math.abs(s - 2) < 5; m.mat('metal', 'rust', rib, { seed: i, wear: .9 }); m.box(s - BAY / 2, .1, f * B, .1, G - .4, .1); m.box(s, G - 1.5, f * B, BAY / 2, G - 1.38, .07, { bottom: true }); if (f < 0) { m.mat('plain', 'concrete_worn', T.conc, { seed: i, wear: 1, green: .35 }); if (i % 4 !== 1) m.box(s, 0, f * B, BAY / 2, G - .4, .12); continue; } if (door) continue; m.mat('plain', 'concrete_worn', T.conc, { seed: i, wear: .9 }); m.box(s, 0, f * B, BAY / 2, .5, .16); if ((i * 5 + 2) % 7 < 4) continue; m.mat('curtainG', 'concrete', mx(MC.alloy, MC.graphite, .4), { seed: i, wear: 1, green: .3 }); for (const q of [-1, 1]) m.quad([[s - 1.9, .52, B], [s + 1.9, .52, B], [s + 1.9, G - 1.5 - (i % 3) * .9, B], [s - 1.9, G - 1.5, B]], [0, 0, q], [[0, 0], [4, 0], [4, 4], [0, 4]]); }
  // 雨棚：沿南面通长出挑，西段掉下来一头
  m.mat('plain', 'concrete_worn', jig(T.conc, 1.04), { seed: 3, wear: .9, green: .3 }); m.box(6, G - .5, B + 2, 30, G - .1, 2.1, { bottom: true }); m.mat('plain', 'rust', mx(T.red, MC.ceramic, .12), { wear: 1, seed: 4 }); m.box(6, G - .62, B + 4.12, 30, G + .5, .06, { bottom: true }); m.mat('metal', 'rust', T.steel, { wear: 1 }); for (let i = 0; i < 9; i++) m.bar([-20 + i * 6.5, G + 3.2, B + .1], [-20 + i * 6.5, G, B + 3.8], .09);
  m.mat('plain', 'concrete_worn', jig(T.conc, .9), { seed: 5, wear: 1, green: .3 }); m.quad([[-25, G - .1, B + .2], [-25, G - .1, B + 4], [-37, .3, B + 5], [-37, 1.4, B + .6]], [-.45, .89, 0], [[0, 0], [4, 0], [4, 12], [0, 12]]); m.quad([[-25, G - .5, B + .2], [-25, G - .5, B + 4], [-37, 0, B + 5], [-37, 1, B + .6]], [.45, -.89, 0], [[0, 0], [4, 0], [4, 12], [0, 12]]);
  // 女儿墙、中庭天棚、屋顶设备
  const yT = Y(N); m.mat('plain', 'concrete_worn', T.conc, { wear: .9, green: .3 }); m.box(12, yT, -B + .2, 32, yT + 1.1, .2); m.box(6, yT, B - .2, 20, yT + 1.1, .2); m.box(A - .2, yT, -6, .2, yT + 1.1, 14);
  const [v0, v1, v2, v3] = VOID; m.box((v0 + v1) / 2, yT, v2, (v1 - v0) / 2 + .3, yT + .9, .3); m.box((v0 + v1) / 2, yT, v3, (v1 - v0) / 2 + .3, yT + .9, .3); m.mat('metal', 'rust', mx(T.steel, MC.rust, .4), { wear: 1 }); const arc = (w: number, s: number) => [s, yT + .9 + Math.sin(w) * 4.2, -Math.cos(w) * 7]; for (let i = 0; i <= 6; i++) { const s = v0 + i * (v1 - v0) / 6; for (let j = 0; j < 8; j++) m.bar(arc(j * .3927, s), arc((j + 1) * .3927, s), .17); } for (let j = 0; j <= 8; j++) m.bar(arc(j * .3927, v0), arc(j * .3927, v1), .11);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) { if (noise2(i * .9, j * .7, 93) > .02) continue; const s0 = v0 + (i + .03) * (v1 - v0) / 6, s1 = v0 + (i + .97) * (v1 - v0) / 6, w = (j + .5) * .3927, q = [arc(j * .3927, s0), arc(j * .3927, s1), arc((j + 1) * .3927, s1), arc((j + 1) * .3927, s0)]; m.mat('curtainG', 'concrete', mx(MC.alloy, MC.graphite, .3), { seed: i * j, wear: 1, green: .35 }); for (const f of [1, -1]) m.quad(q, [0, f * Math.sin(w), -f * Math.cos(w)], [[0, 0], [4, 0], [4, 3], [0, 3]]); }
  m.mat('plain', 'concrete_worn', T.conc, { wear: .9, green: .3 }); m.box(29, yT, -11, 6, yT + 4.2, 4); m.box(-6, yT, -14, 4, yT + 3.4, 3); if (p.lod > 1) for (let i = 0; i < 7; i++) { const s = 4 + i * 5.2, t = -15 + (i % 2) * 4; if (s > 21 && s < 37) continue; m.mat('metal', 'rust', mx(T.tin, MC.rust, .45), { seed: i, wear: 1 }); m.box(s, yT + .3, t, 1.7, yT + 2.1, 1.1); m.mat('plain', 'concrete', T.dark); for (const e of [-.8, .8]) m.tube(s + e, yT + 2.1, t, .6, yT + 2.35, .6, 10); }
  // 里面：中庭的扶梯、柜台、货架
  if (p.lod > 1) for (let k = 0; k < N - 1; k++) { const y = Y(k) + .1, h = Y(k + 1) - Y(k), d = k % 2 ? -1 : 1, s0 = 3 - d * 6.5, s1 = 3 + d * 6.5; for (const t of [-2.2, 2.2]) { m.mat('metal', 'rust', mx(T.steel, MC.graphite, .3), { seed: k, wear: .9 }); m.bar([s0, y - .3, t], [s1, y + h - .3, t], 1.5, .75); m.mat('plain', 'asphalt', T.tire); for (const e of [-.78, .78]) m.bar([s0, y + 1, t + e], [s1, y + h + 1, t + e], .08, .1); } }
  if (p.lod > 2) for (let i = 0; i < 90; i++) { const k = r() * N | 0, s = -A + 3 + r() * (2 * A - 6), t = (r() < .5 ? -1 : 1) * (8.6 + r() * 9.5); if (west(k, t) > s - 2) continue; m.mat('plain', r() < .5 ? 'plaster' : 'rust', jig([T.white, T.tin, T.plank, T.red][i % 4], .6 + r() * .3), { seed: i, wear: 1 }); const w = r() < .5; m.box(s, Y(k), t, w ? 1.2 : .35, Y(k) + (w ? 1 : 1.9), w ? .35 : 1.1); }
}
/** 东南角的圆厅：玻璃幕墙，顶上一只钢架地球，“新世界”的标志 */
function rotunda(p: Pen) {
  const m = p.f(), R = 9.4, hi = top + 5, n = p.lod > 2 ? 28 : p.lod > 1 ? 20 : 10, at = (i: number, q: number, y: number) => { const w = i / n * 6.28318; return [Math.cos(w) * q, y, Math.sin(w) * q]; }; m.mat('plain', 'concrete_worn', T.conc, { wear: .9, green: .25 }); m.tube(0, -.6, 0, R + .5, .5, R + .5, n); if (p.lod < 1) { m.mat('curtainG', 'concrete', mx(MC.alloy, MC.graphite, .35), { wear: .9 }); m.tube(0, 0, 0, R, hi, R, n); }
  else { m.mat('plain', 'concrete_worn', jig(T.conc, .9), { wear: .95 }); m.tube(0, 0, 0, 2.6, hi, 2.6, 10); for (let k = 1; k <= N + 1; k++) { const y = Math.min(hi, Y(Math.min(k, N)) + (k > N ? 5 : 0)); m.mat('plain', 'concrete_worn', T.conc, { seed: k, wear: .9, green: .2 }); m.tube(0, y - .45, 0, R - .1, y, R - .1, n); m.cap(Array.from({ length: n }, (_, i) => { const q = at(n - i, R - .1, 0); return [q[0], q[2]] as P; }), y - .45); }
    for (let k = 0; k <= N; k++) { const y0 = Y(k) + .02, y1 = (k < N ? Y(k + 1) : hi) - .45; for (let i = 0; i < n; i++) { const a = at(i, R, y0), b = at(i + 1, R, y0), w = (i + .5) / n * 6.28318; m.mat('metal', 'rust', mx(T.steel, MC.rust, .25), { seed: i, wear: .9 }); if (p.lod > 1 || i % 2 === 0) m.bar(a, [a[0], y1, a[2]], .14); if (k) { m.bar([a[0], y0 + 1.1, a[2]], [b[0], y0 + 1.1, b[2]], .08); } if (noise2(i * .55, k * .8, 94) > .12) continue; m.mat('curtainG', 'concrete', jig(mx(MC.alloy, MC.vaultBlue, .35), .8), { seed: i + k * 9, wear: 1, green: .25 }); for (const f of [1, -1]) m.quad([a, b, [b[0], y1, b[2]], [a[0], y1, a[2]]], [Math.cos(w) * f, 0, Math.sin(w) * f], [[0, 0], [3, 0], [3, 4], [0, 4]]); } } }
  // 钢架地球：经纬圈，几条断了；铁皮做的大陆板块剩下几片
  const c = hi + 7.2, q = 6; m.mat('metal', 'rust', mx(T.steel, MC.rust, .4), { wear: 1 }); m.tube(0, hi, 0, 3.4, hi + 1.4, 2.2, 12); const K = p.lod > 1 ? 24 : 12, g = (la: number, lo: number, z = q) => [Math.cos(la) * Math.cos(lo) * z, c + Math.sin(la) * z, Math.cos(la) * Math.sin(lo) * z], w = p.lod < 1 ? .5 : .2;
  for (let i = 0; i < (p.lod < 1 ? 5 : 10); i++) { const lo = i * Math.PI / (p.lod < 1 ? 5 : 10); for (let k = 0; k < K; k++) if ((i * 5 + k) % 23) m.bar(g(k / K * 6.28318, lo), g((k + 1) / K * 6.28318, lo), w); } for (const la of [-1, -.55, 0, .55, 1]) for (let k = 0; k < K; k++) if ((k + la * 20 | 0) % 19) m.bar(g(la, k / K * 6.28318), g(la, (k + 1) / K * 6.28318), la ? w : w * 2);
  if (p.lod < 1) return; m.mat('plain', 'corrugated', mx(MC.vaultBlue, MC.rust, .45), { wear: 1, green: .1 }); for (let i = 0; i < 34; i++) for (let k = 0; k < 14; k++) { const la = -1.2 + k * .175, lo = i / 34 * 6.28318; if (noise2(Math.cos(lo) * 1.5 + 4, Math.sin(lo) * 1.5 + la * 1.6, 95) < .16) continue; const f = [g(la, lo, q + .1), g(la, lo + .185, q + .1), g(la + .175, lo + .185, q + .1), g(la + .175, lo, q + .1)], u = g(la + .09, lo + .09, 1); for (const e of [1, -1]) m.quad(f, [u[0] * e, (u[1] - c) * e, u[2] * e], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
}
/** 屋顶大字：“新世界百货”，背后是钢桁架。“界”歪了，“货”掉到雨棚上 */
function sign(p: Pen) {
  const m = p.f(), y = Y(N) + 1.4, h = 6, step = 7.4; m.mat('metal', 'rust', T.rust, { wear: 1 }); for (const e of [0, 3.2, 6.6]) m.bar([-1, y + e, 0], [step * 5 - .5, y + e, 0], .16); for (let i = 0; i <= 10; i++) { const s = -1 + i * (step * 5 + .5) / 10; m.bar([s, y - 1.6, 0], [s, y + 6.6, 0], .15); if (p.lod) m.bar([s, y + 5.6, 0], [s, y - 1.4, -4], .11); }
  m.mat('plain', 'plaster', mx(T.red, MC.rust, .2), { wear: 1, seed: 9 }); hanzi(m, '新世界百货', 0, y + .2, .45, h, { step, w: .72, d: .5, tilt: [0, 0, -.2, .02, null] });
}
/** 掉在广场上的“货”字 */
const fallen = (p: Pen) => { const m = p.f(); m.mat('plain', 'plaster', mx(T.red, MC.rust, .3), { wear: 1, seed: 9 }); const q = p.lod > 1 ? .5 : .5; m.box(-2.6, -.2, 0, .35, 1.2, 2.4); m.bar([-2.6, .4, -2], [2.4, .25, -2.2], .5, q); m.bar([-2.2, 1, 1.8], [2.8, .3, 2], .5, q); m.bar([.2, .4, -2.4], [.4, .5, 2.4], .5, q); m.bar([2.4, .3, -2.2], [2.9, .3, .4], .5, q); m.mat('metal', 'rust', T.rust, { wear: 1 }); m.bar([-3.4, .1, -1], [3.6, .7, 1.2], .14); };
/** 地铁站立牌：蓝底，“7”号线，竖排站名 */
const pylon = (p: Pen) => { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { wear: .8 }); m.box(0, -.4, 0, 1.1, .3, .5); m.mat('plain', 'rust', mx(MC.vaultBlue, MC.graphite, .15), { wear: .75, seed: 6 }); m.box(0, .3, 0, .82, 7.4, .2); m.mat('plain', 'plaster', T.white, { wear: .8 }); m.box(0, 5.55, .21, .66, 7.15, .02, { bottom: true }); m.box(0, 5.55, -.21, .66, 7.15, .02, { bottom: true }); if (p.lod < 1) return; digits(m, '7', 0, 5.75, .24, 1.2, mx(MC.vaultBlue, MC.graphite, .15), 1); digits(m, '7', 0, 5.75, -.24, 1.2, mx(MC.vaultBlue, MC.graphite, .15), -1); m.mat('plain', 'plaster', T.white, { wear: .7 }); for (const back of [false, true]) hanzi(m, '新世界百货站', back ? .29 : -.29, 4.66, back ? -.23 : .23, .58, { down: true, step: .74, w: .06, d: .03, back }); };

export function mall(_ch: number, e: Era) {
  const S = new Site(e, MALL_O, MALL_A), r = rng(3707), occ = new Occ(), pave = mx(MC.concrete, MC.graphite, .14); S.area([[-71, -40], [72, -40], [70.5, 41], [-71.5, 41]], pave, .95); S.area([[-70, 11], [70, 11], [69, 40], [-70, 40]], mx(MC.concrete, MC.sand, .3, .96), .92); S.area([[38, -38], [70, -38], [69, 8], [38, 8]], mx(MC.asphalt, MC.concrete, .25), .92);
  const C: P = [-12, -13], turn: P = [C[0] + A - 5.4, C[1] + B - 5.4]; S.put(C[0], C[1], 0, 52, 0, store); S.put(turn[0], turn[1], 0, 14, 0, rotunda); S.put(C[0] - 18, C[1] + B - .8, 0, 40, 0, sign); S.put(7, 19, .5, 5, 0, fallen); occ.bar(C[0], C[1], 0, A + 3, B + 5, 0); occ.add(turn[0], turn[1], 12); occ.add(7, 19, 5);
  // 西头塌下来的楼板堆在墙根
  rubble(S, -58, -12, 9, 15, 4.6, 71); rubble(S, -47, -18, 10, 9, 6.5, 72, .3); rubble(S, -50, 6, 8, 5, 2.4, 73, -.2); occ.bar(-56, -10, 0, 13, 18, 0); S.put(-60, 8, 0, 6, 1, p => junk(p, 3.6, 7));
  // 两个地铁口、风亭、站牌。台阶朝东进、朝西进各一个，贴着南面大街
  for (const [s, t, a, k] of [[-44, 29, 0, 2], [54, 30, Math.PI, 5]]) { S.put(s, t, a, 10, 0, p => metro(p, { open: k === 2, lit: false, seed: k })); occ.bar(s, t, 0, 11, 5, 0); } S.put(-58, 34.5, 0, 3, 0, pylon); occ.add(-58, 34.5, 2.5); S.put(64, 20, 0, 4, 0, p => vent(p, 4.8, 3)); S.put(-66, 22, 0, 4, 0, p => vent(p, 5.4, 4)); occ.add(64, 20, 4.5); occ.add(-66, 22, 4.5);
  // 广场：树池、旱喷的水池、灯柱
  S.put(-10, 27, 0, 9, 1, p => { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { wear: .9, green: .4 }); m.tube(0, -.4, 0, 7.4, .55, 7.2, 28, false); m.tube(0, -.4, 0, 6.6, .5, 6.6, 28, false); m.cap(Array.from({ length: 28 }, (_, i) => [Math.cos(-i * .2244) * 6.6, Math.sin(-i * .2244) * 6.6] as P), .16); m.tube(0, .1, 0, 1.6, 1.5, 1.1, 14); m.tube(0, 1.5, 0, 2.2, 1.75, 2.5, 14); }); occ.add(-10, 27, 9); bushes(S, -10, 27, 6, 60, 5, .8, .8);
  for (const s of [-30, 14, 28, 42]) { occ.add(s, 34, 3); S.put(s, 34, 0, 3, 1, p => { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { seed: s & 7, wear: .9, green: .4 }); for (const e2 of [-1, 1]) { m.box(0, -.3, e2 * 1.7, 1.9, .5, .2); m.box(e2 * 1.7, -.3, 0, .2, .5, 1.5); } }); bushes(S, s, 34, 2.4, 22, s & 15, .5, .9); } trees(S, [[-30, 34, 10], [14, 34, 8.5], [28, 34, 11], [42, 34, 9], [66, 36, 12], [-67, 36, 11], [-66, 4, 13], [-64, -34, 12], [40, -36, 10], [66, -35, 9]], 37);
  // 东侧停车场和路边：两百年没动过的车
  for (let i = 0; i < 26; i++) { const s = 42 + (i % 9) * 3.1, t = i < 9 ? -31 : i < 18 ? -17 : -3; if (r() < .34) continue; occ.add(s, t, 2.4); S.put(s, t, 1.571 + (r() - .5) * .12 + (r() < .1 ? .5 : 0), 3, 1, p => car(p.m, p.x, p.y, p.z, p.a, rng(i * 97 + 5), p.lod, 1)); }
  { const L: P[] = []; for (let i = 0; i <= 9; i++) for (const t of [-31, -17, -3]) L.push([40.4 + i * 3.1, t]); for (const [s, t] of L) S.area([[s - .07, t - 2.6], [s + .07, t - 2.6], [s + .07, t + 2.6], [s - .07, t + 2.6]], mx(MC.ceramic, MC.concrete, .3), .55); }
  for (let i = 0; i < 90; i++) { const s = -70 + r() * 140, t = -39 + r() * 79, k = r(); if (occ.free(s, t, 1)) S.spot(s, t, 1 + r() * r() * 5, k < .45 ? T.grass : k < .75 ? T.dirt : T.mud, .55 + r() * .25, .6, i, .5 + r() * .5); } for (let i = 0; i < 12; i++) { const s = -68 + r() * 136, t = r() < .5 ? 12 + r() * 27 : -38 + r() * 4; if (occ.free(s, t, 3)) bushes(S, s, t, 3 + r() * 3, 26, i + 60, .7, .8); }
}
