// 东区商圈的商场：四层退台，朝院子的一面一间挨一间敞开着。巨蛋外面的一圈和西北边的商业广场用同一套零件。
// 写到的：东区是清泉市的核心商圈（289），巨蛋附近有一座商业广场（289）。推测的：环形、退台、店铺的种类。
import { rng } from '../../../../../shared/noise.ts';
import type { RGB } from '../../../city.ts';
import type { Mesh } from '../../../mesh.ts';
import { Pen, type Site } from '../../../north/kit.ts';
import { C as MC, mx } from '../../../pal.ts';
import { tree } from '../../../roads.ts';
import { bench } from '../new/fit.ts';
import { SKIN, china, lamp, type V } from '../new/forms.ts';
import { board, icon, paint, stall, steel } from '../new/wares.ts';
import { HUE, close, gOld, glow, lv, path, people, words } from '../old/kit.ts';
import { beast } from './beasts.ts';
import { DARK, DYE, SHOP, WOOD, emblem, patch, seat, shirt, washer } from './goods.ts';

const { sin, cos, PI, hypot, max, floor } = Math, TAU = PI * 2;
/** 院子边线上的一点：位置，沿边线的方向。+t 朝院子，往外是 −t */ export interface Edge { s: number; t: number; ux: number; uz: number }
export type Line = (u: number) => Edge;
/** 每层高、每层往后退多少、檐廊宽、店深 */ export const FH = 5.4, BACK = 4.6, VER = 5.2, SHOPD = 9;
const lawn = (m: Mesh, k = 5) => m.mat('plain', 'grass', SKIN.green, { seed: k, wear: .25, green: .6 }), glass = (m: Mesh) => m.mat('clear', 'concrete', SKIN.silver, { seed: 7, wear: .02, lit: .5 });
/** 原点固定、标高固定的画笔：一圈东西分成很多件登记，画的时候都用同一个坐标系 */
export function hub(S: Site, s: number, t: number, r: number, min: number, f: (p: Pen) => void, max?: number) { const o = S.w(0, 0), y = gOld(o[0], o[1]); S.put(s, t, 0, r, min, p => f(new Pen(p.m, p.lf, p.lod, p.gy, o[0], o[1], p.a, y)), max); }
/** old/kit.ts 的路灯和路用的是离 404 号避难所的坐标，这里换成场地里的 */
export const light = (S: Site, s: number, t: number, h: number, I: number, R: number) => { const q = S.w(s, t); glow(S, q[0], q[1], h, I, R); }, way = (S: Site, l: [number, number][], w: number, c?: RGB) => path(S, l.map(q => S.w(q[0], q[1])), w, c);
/** 店里的货：衣架、椅子、洗衣机、书架、面包和水果 */
function wares(m: Mesh, L: number, k: number, W: number, seed: number) {
  const r = rng(seed * 17 + 3), n = L > 2 ? 5 : 3, X = (i: number) => (i + .5 - n / 2) * W * 1.7 / n; if (k === 0) { for (const t of [-2.4, -5.2]) { steel(m); m.bar([-W * .8, 1.9, t], [W * .8, 1.9, t], .06); for (let i = 0; i < n; i++) shirt(m, X(i), .9, t, .5, DYE[floor(r() * 8)], L); } }
  else if (k === 1) for (let i = 0; i < n; i++) seat(m, X(i), .1, -3 - (i % 2) * 2.4, 1.7, DYE[floor(r() * 8)]); else if (k === 2) for (let i = 0; i < n; i++) washer(m, L, X(i), .1, -4.6, 1.7, 3, i % 2 ? SKIN.white : DYE[floor(r() * 8)]);
  else { for (const t of [-3, -6.4]) { paint(m, WOOD); m.box(0, .05, t, W * .78, k === 4 ? 2.6 : 1, .5); for (let y = k === 4 ? .5 : 1; y < (k === 4 ? 2.6 : 1.05); y += .7) for (let i = 0; i < n * 2; i++) { paint(m, k > 7 ? SHOP[k].c : DYE[floor(r() * 8)]); m.box((i + .5 - n) * W * .76 / n, y, t + .04, W * .3 / n, y + .4 + r() * .16, k === 4 ? .5 : .34); } } }
}
/** 一间店：+t 是院子。W 半宽，f 第几层 */
function shop(m: Mesh, L: number, W: number, f: number, k: number, seed: number) {
  const c = SHOP[k].c, y = f * FH; const back = m.sub(0, y, -f * BACK, 1, 0); // 从这里起，t = 0 是这一层的外沿
  china(m); for (const e of [-1, 1]) m.box(e * W, 0, -VER - SHOPD / 2, .16, FH - .5, SHOPD / 2); lamp(m, SKIN.warm, .85); m.box(0, FH - .62, -VER - 2, W * .9, FH - .5, .5, { bottom: true }); m.mat('seam', 'concrete', mx(c, MC.ceramic, .45) as RGB, { lit: .55 }); m.box(0, 0, -VER - SHOPD + .1, W, FH - .5, .1);
  m.mat('seam', 'concrete', c, { lit: .6 }); m.box(0, FH - 1.5, -VER, W * .94, FH - .52, .22, { bottom: true }); if (L < 2) { lamp(m, c, .5); m.box(0, .3, -VER - SHOPD + .3, W * .8, 2.4, .05); back(); return; }
  { const b = m.sub(0, 0, -VER, 1, 0); wares(m, L, k, W, seed); if (f === 0 || (seed + f) % 2) { const u = m.sub(0, 0, 0, 1, 0); if (k > 7) icon(m, L, [3, 4, 1][k - 8], f ? FH - 2.8 : FH - .3, 1.4); else emblem(m, L, k, f ? FH - 3.2 : FH - .3, 1.4); u(); } b(); }
  if (L > 1) board(m, L, SHOP[k].txt, -W * .5, FH - 1.62, -VER + .3, PI / 2, .95, mx(c, MC.graphite, .3) as RGB, false);
  // 檐廊外沿：一条花池当栏杆
  if (f) { china(m); m.box(0, 0, -.45, W, .75, .4); lawn(m, seed & 63); m.limb([[-W, .95, -.45], [-W * .3, 1.12, -.4], [W * .4, .92, -.5], [W, .98, -.45]], [.42, .5, .4, .42], L > 2 ? 7 : 4); } back();
}
/** 一段商场：u0 到 u1，n 间，四层；D 是总进深 */
function wing(p: Pen, F: Line, u0: number, u1: number, n: number, D: number, seed: number, skip?: (i: number) => boolean) {
  const L = lv(p), N = L > 1 ? n * 2 : n, q = (u: number, d: number, y: number): V => { const e = F(u); return [e.s + e.uz * d, y, e.t - e.ux * d]; }, U = (i: number) => u0 + (u1 - u0) * i / N; const out = (sg: number): ((v: V) => V) => () => { const e = F(U(N >> 1)); return [-e.uz * sg, 0, e.ux * sg]; };
  { const m = p.f(); for (let f = 0; f <= 4; f++) { const y = f * FH, a = max(0, f === 4 ? 4 * BACK - BACK + VER * .4 : f * BACK), thick = .5; if (f === 0) { m.mat('pave', 'concrete', SKIN.pearl, { seed: 3, wear: .04 }); patch(m, N, 1, (i, j) => q(U(i), j * D, .08), [0, 1, 0]); continue; } if (f === 4) lawn(m, 9); else m.mat('pave', 'concrete', SKIN.pearl, { seed: 3, wear: .04 }); patch(m, N, 1, (i, j) => q(U(i), a + j * ((f === 4 ? D : a + VER + SHOPD) - a), y), [0, 1, 0]); if (L) { m.mat('seam', 'concrete', SKIN.warm, { lit: .5 }); patch(m, N, 1, (i, j) => q(U(i), a + j * ((f === 4 ? D : a + VER + SHOPD) - a), y - thick), [0, -1, 0]); } china(m, SKIN.white, 6); patch(m, N, 1, (i, j) => q(U(i), a, y - thick - .25 + j * .85), out(1)); if (L) { lamp(m, SKIN.warm, .8); patch(m, N, 1, (i, j) => q(U(i), a - .03, y - .42 + j * .14), out(1)); } }
    // 背面：朝街的玻璃，外面一层起伏的白色竖片
    glass(m); patch(m, N, 1, (i, j) => q(U(i), D, j * 4 * FH), out(-1)); china(m); const R = L > 2 ? n * 6 : L > 1 ? n * 3 : 0; for (let i = 0; i <= R; i++) { const u = u0 + (u1 - u0) * i / R, h = 2.4 + sin(u * 9 + seed) * 1.6; m.bar(q(u, D + .4, h), q(u, D + 1.5, h + 3), .14, .7); m.bar(q(u, D + 1.5, h + 3), q(u, D + .4, 4 * FH + 1.4), .14, .7); }
    for (const u of [u0, u1]) for (let f = 0; f < 4; f++) { const a = f * BACK + VER; china(m, SKIN.white, 6); const e = F(u), sg = u === u0 ? -1 : 1; patch(m, 1, 1, (i, j) => q(u, a + i * (D - a), f * FH + j * FH), [e.ux * sg, 0, e.uz * sg]); } }
  if (L) for (let i = 0; i < n; i++) { const u = u0 + (u1 - u0) * (i + .5) / n, e = F(u), g = F(u0 + (u1 - u0) * i / n), h = F(u0 + (u1 - u0) * (i + 1) / n), W = hypot(h.s - g.s, h.t - g.t) / 2; if (L > 1 && skip?.(i)) continue; for (let f = 0; f < 4; f++) { const m = p.f(), back = m.sub(e.s, 0, e.t, e.ux, e.uz); shop(m, L, W, f, (seed * 3 + i * 4 + f * 5) % 11, seed * 40 + i * 4 + f); back(); } }
  // 朝街一面：两幅竖招牌，挂着放大的货
  if (L) for (const [i, h] of [.25, .75].entries()) { const u = u0 + (u1 - u0) * h, e = F(u), k = (seed + i) % 4, c = [HUE.red, HUE.gold, HUE.blue, HUE.green][k], m = p.f(), b = m.sub(e.s + e.uz * (D + 1.9), 0, e.t - e.ux * (D + 1.9), -e.ux, -e.uz); china(m); m.box(0, 4, 0, 4.2, 19, .3, { bottom: true }); paint(m, c); m.box(0, 4.4, .3, 3.9, 8, .08); m.mat('seam', 'concrete', SKIN.white, { lit: .9 }); words(m, ['服装', '家具', '电器', '玩具'][k], 0, 4.9, .42, 2.5, SKIN.white, .9); lamp(m, SKIN.warm, .9); m.box(0, 18.3, 1, 3.6, 18.5, .3, { bottom: true }); if (k === 0) shirt(m, 0, 10, .8, 2.7, c, L); else if (k === 1) seat(m, 0, 9.4, 1.8, 6, c); else if (k === 2) washer(m, L, 0, 9.4, 1.8, 6.6, 3, c); else { const q = m.sub(0, 9, 1.4, 0, 1); beast(m, L, '企鹅', 7); q(); } b(); }
  // 楼顶的树、逛街的人
  if (L) { const r = rng(seed + 60); for (let i = 0; i < n; i++) { const v = q(u0 + (u1 - u0) * (i + .3 + r() * .4) / n, 4 * BACK + 6 + r() * (D - 4 * BACK - 9), 0), w = p.w(v[0], v[2]); tree(p.m, p.lf, w[0], p.y + 4 * FH, w[1], 4 + r() * 4, rng(seed * 9 + i), L); } }
  if (close(p)) people(p, n * 4, seed, r => { const f = floor(r() * 4), v = q(u0 + (u1 - u0) * r(), f * BACK + (f ? 1.4 + r() * 3 : .5 + r() * 1.7), f * FH + .1); return [v[0], v[2], v[1]]; }, .25);
}
/** 沿整条边线摆商场：gap 是空出来的大门 */
export function arcade(S: Site, F: Line, u0: number, u1: number, len: number, D: number, seed: number, skip?: (i: number) => boolean) { const n = max(1, Math.round(len / 9.4)), K = max(1, Math.round(n / 4)); for (let k = 0; k < K; k++) { const a = floor(n * k / K), b = floor(n * (k + 1) / K), ua = u0 + (u1 - u0) * a / n, ub = u0 + (u1 - u0) * b / n, e = F((ua + ub) / 2); hub(S, e.s + e.uz * D / 2, e.t - e.ux * D / 2, hypot(D, (b - a) * 10) / 2 + 6, 0, p => wing(p, F, ua, ub, b - a, D, seed + k, skip && (i => skip(a + i)))); } }
/** 自动扶梯：从院子上到第 f 层 */
export function escalator(m: Mesh, L: number, a: V, b: V) { const l = hypot(b[0] - a[0], b[2] - a[2]) || 1, px = -(b[2] - a[2]) / l, pz = (b[0] - a[0]) / l; for (const e of [-.75, .75]) { const o = (v: V, y = 0): V => [v[0] + px * e, v[1] + y, v[2] + pz * e]; steel(m, DARK); m.bar(o(a, .05), o(b, .05), 1.1, .4); china(m); for (const g of [-.62, .62]) m.bar([a[0] + px * (e + g), a[1] + .75, a[2] + pz * (e + g)], [b[0] + px * (e + g), b[1] + .75, b[2] + pz * (e + g)], .1, .95); if (L > 1) { lamp(m, SKIN.cool, .7); for (const g of [-.62, .62]) m.bar([a[0] + px * (e + g), a[1] + 1.27, a[2] + pz * (e + g)], [b[0] + px * (e + g), b[1] + 1.27, b[2] + pz * (e + g)], .12, .06); } } }
/** 喷泉：一圈水，水柱是亮的 */
export function fountain(p: Pen, R: number) { const m = p.f(), L = lv(p), n = L > 1 ? 36 : 16; china(m); m.tube(0, -.3, 0, R, .55, R, n, false); m.tube(0, .55, 0, R, .56, R - .6, n, false); m.mat('mirror', 'concrete', mx(MC.vaultBlue, MC.ceramic, .2) as RGB, { seed: 2, wear: 0 }); m.tube(0, .3, 0, R - .6, .32, R - .7, n); lamp(m, SKIN.cool, .7); for (let i = 0; i < (L > 1 ? 14 : 6); i++) { const a = i / (L > 1 ? 14 : 6) * TAU, q = (r: number, y: number): V => [cos(a) * r, y, sin(a) * r]; m.limb([q(R * .8, .3), q(R * .66, 3.4), q(R * .4, 4.3), q(R * .2, 2.6), q(R * .14, .3)], [.05, .09, .1, .09, .06], 4); } }

/** 商业广场：西、北两翼连成一个拐角，院子里是玻璃穹顶、喷泉和摊位。后来塌掉的就是这一座 */
export function plaza(S: Site) {
  const X = -58, Z = -46, R = 26, T = 52, E = 112, D = 46, l1 = T - (Z + R), l2 = R * PI / 2, l3 = E - (X + R), all = l1 + l2 + l3; const F: Line = u => { if (u < l1) return { s: X, t: T - u, ux: 0, uz: -1 }; if (u < l1 + l2) { const a = (u - l1) / R; return { s: X + R - cos(a) * R, t: Z + R - sin(a) * R, ux: sin(a), uz: -cos(a) }; } return { s: X + R + u - l1 - l2, t: Z, ux: 1, uz: 0 }; };
  S.area([[-124, -108], [124, -108], [124, 106], [-124, 106]], HUE.path, 1); S.area([[56, -30], [116, -30], [116, 62], [56, 62]], HUE.lawn, 1); arcade(S, F, 0, all, all, D, 11);
  for (const [a, b] of [[[-46, 0, 22], [-60.5, FH, 22]], [[20, 0, -34], [20, FH, -48.5]], [[60, 0, -34], [60, FH, -48.5]]] as [V, V][]) S.put(b[0], b[2], 0, 14, 1, p => escalator(p.f(), lv(p), [a[0] - b[0], 0, a[2] - b[2]], [0, b[1], 0]));
  // 玻璃穹顶：和废墟里只剩半边肋的那一座同一处
  S.put(30, 40, .3, 18, 0, p => { const m = p.f(), L = lv(p), K = 14, n = L > 1 ? 8 : 4, at = (i: number, k: number): V => { const a = i / K * TAU, w = k / n * 1.5; return [cos(a) * 13 * cos(w), 1.4 + 10.7 * sin(w), sin(a) * 13 * cos(w)]; }; china(m); for (let i = 0; i < K; i++) for (let k = 0; k < n; k++) { m.bar(at(i, k), at(i, k + 1), .22); if (L > 1) m.bar(at(i, k), at(i + 1, k), .14); } m.tube(0, -.3, 0, 13.6, 1.2, 13.4, L > 1 ? 28 : 14, false); m.mat('pave', 'concrete', SKIN.pearl); m.tube(0, 1.1, 0, 13.3, 1.15, 13, L > 1 ? 28 : 14); if (L > 1) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, back = m.sub(cos(a) * 7.4, 1.15, sin(a) * 7.4, -sin(a), cos(a)); if (i % 2) shirt(m, 0, 1.2, 0, 1.3, DYE[i], L); else emblem(m, L, [1, 3, 6][i >> 1], 0, 0); back(); } lamp(m, SKIN.warm, .8); m.tube(0, 9.6, 0, 1, 11.4, .5, 10); people(p, 14, 66, r => { const a = r() * TAU, q = 2 + r() * 9; return [cos(a) * q, sin(a) * q, 1.15]; }, .3); });
  S.put(-30, 82, 0, 12, 0, p => fountain(p, 8)); for (let i = 0; i < 7; i++) S.put(-6 + i * 10.4, 84, PI, 9, 1, p => stall(p.f(), lv(p), [3, 1, 4, 0, 7, 2, 6][i], rng(700 + i), close(p)));
  S.put(-40, 60, 0, 40, 0, p => { const m = p.f(), L = lv(p); steel(m); for (const e of [-1, 1]) m.limb([[e * 24, -.4, 0], [e * 24, 9, 0], [e * 16, 13.4, 0]], [.7, .6, .4], L > 1 ? 8 : 4); board(m, L, '东区商业广场', 0, 12, 0, PI / 2, 5, HUE.red); }); for (const [s, t] of [[-24, 0], [-24, 26], [4, 4], [40, 0], [84, 16]]) S.put(s, t, .4, 3, 2, p => bench(p.f(), 0, 0, 0, 0));
  for (const [s, t] of [[-36, -12], [0, 20], [36, -10], [-46, 66], [-10, 66], [60, 76], [100, 70], [84, 0], [84, 44]]) light(S, s, t, 6, 7, 20); for (const [s, t] of [[72, -14], [96, -8], [70, 18], [104, 24], [74, 48], [100, 52], [-12, 40], [-34, 34], [10, -16]]) S.put(s, t, 0, 5, 1, p => tree(p.m, p.lf, p.x, p.y, p.z, 7 + (s & 3), rng(s + 300), p.lod)); S.put(0, 20, 0, 60, 1, p => people(p, 60, 67, r => [-50 + r() * 150, -36 + r() * 90], .25));
}
