// 产业区和商场共用的货：衣服、椅子、洗衣机、成卷的布、板材。做半成品的每一步，也做店招和楼顶的大图标。
import type { RGB } from '../../../city.ts';
import type { Mesh } from '../../../mesh.ts';
import { C as MC, mx } from '../../../pal.ts';
import { SKIN, china, lamp, sheet, type V } from '../new/forms.ts';
import { ball, paint, steel } from '../new/wares.ts';
import { HUE } from '../old/kit.ts';

const { cos, sin, PI } = Math, TAU = PI * 2;
/** 布和漆的颜色 */ export const DYE: RGB[] = [HUE.red, HUE.blue, HUE.gold, HUE.ivory, HUE.green, HUE.slate, mx(MC.rust, MC.ceramic, .4) as RGB, mx(MC.vaultBlue, MC.ceramic, .5) as RGB];
export const WOOD: RGB = HUE.oak, DARK = mx(MC.graphite, MC.alloy, .12) as RGB;
/** 一个三角形；n 是朝外的方向，顶点顺序反了会自己换过来 */
export function tri3(m: Mesh, p: V[], n: V, uv: number[][]) { const [a, b, c] = p, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], k = p.map((q, i) => m.v(q[0], q[1], q[2], n[0], n[1], n[2], uv[i][0], uv[i][1], 1)); if ((e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2] >= 0) m.tri(k[0], k[1], k[2]); else m.tri(k[0], k[2], k[1]); }
/** 一件上衣，朝 +t，衣领在上。k 是肩宽的一半 */
export function shirt(m: Mesh, s: number, y: number, t: number, k: number, c: RGB, L = 3) {
  paint(m, c); const d = k * .16, B: [number, number][] = [[-.52, -1.5], [.52, -1.5], [.56, -.3], [1.12, -.72], [1.32, -.3], [.62, .34], [.24, .44], [0, .26], [-.24, .44], [-.62, .34], [-1.32, -.3], [-1.12, -.72], [-.56, -.3]];
  const tri = [[0, 1, 2], [0, 2, 12], [2, 3, 4], [2, 4, 5], [12, 10, 11], [12, 9, 10], [12, 2, 5], [12, 5, 9], [9, 5, 7], [5, 6, 7], [9, 7, 8]], q = (i: number, e: number): V => [s + B[i][0] * k, y + (B[i][1] + 1.5) * k, t + e * d];
  for (const e of [-1, 1]) for (const f of tri) { const g = e > 0 ? f : [f[0], f[2], f[1]]; tri3(m, g.map(i => q(i, e)), [0, 0, e], g.map(i => [B[i][0] * k, B[i][1] * k])); } if (L > 0) sheet(m, B.length, 1, (i, j) => q(i % B.length, j * 2 - 1), { loopU: true });
}
/** 一把椅子，坐面高 .46k，朝 +t；n 是做到第几步：1 只有坐面，2 加靠背，3 全部 */
export function seat(m: Mesh, s: number, y: number, t: number, k: number, c: RGB, n = 3) {
  const q = (a: number, y0: number, b: number, A: number, y1: number, B: number) => m.box(s + a * k, y + y0 * k, t + b * k, A * k, y + y1 * k, B * k, { bottom: true }); paint(m, c); q(0, n > 2 ? .4 : 0, 0, .3, n > 2 ? .48 : .08, .28); const h = n > 2 ? .4 : 0; if (n > 1) q(0, h + .1, -.27, .3, h + .62, .035); if (n > 2) { paint(m, WOOD); for (const e of [-1, 1]) for (const f of [-1, 1]) q(e * .25, 0, f * .22, .03, .4, .03); }
}
/** 洗衣机，门朝 +t；n：1 空壳，2 装上滚筒，3 装好门和面板 */
export function washer(m: Mesh, L: number, s: number, y: number, t: number, k: number, n = 3, c: RGB = SKIN.white) {
  paint(m, c); m.box(s, y, t, .3 * k, y + .86 * k, .3 * k); const N = L > 2 ? 18 : 10, ring = (r: number, z: number) => (i: number): V => [s + cos(i / N * TAU) * r * k, y + .42 * k + sin(i / N * TAU) * r * k, t + z * k], disc = (r: number, z: number) => { const f = ring(r, z); for (let i = 0; i < N; i++) tri3(m, [[s, y + .42 * k, t + z * k], f(i), f(i + 1)], [0, 0, 1], [[0, 0], [1, 0], [0, 1]]); };
  if (n > 1) { steel(m); disc(.24, .305); m.mat('mirror', 'concrete', SKIN.dark, { seed: 1, wear: 0 }); disc(.19, .312); } if (n > 2) { paint(m, HUE.slate); m.box(s, y + .72 * k, t + .3 * k, .27 * k, y + .82 * k, .008 * k); lamp(m, SKIN.cool, .9); m.box(s + .16 * k, y + .75 * k, t + .31 * k, .07 * k, y + .79 * k, .008 * k); }
}
/** 一卷布，轴向沿 t */
export function roll(m: Mesh, L: number, s: number, y: number, t: number, r: number, b: number, c: RGB) {
  const n = L > 2 ? 14 : 8, at = (i: number, z: number, k = 1): V => [s + cos(i / n * TAU) * r * k, y + r + sin(i / n * TAU) * r * k, t + z]; paint(m, c); sheet(m, n, 1, (i, j) => at(i, j ? b : -b), { loopU: true, flip: true }); for (const e of [-1, 1]) for (let i = 0; i < n; i++) tri3(m, e > 0 ? [[s, y + r, t + b], at(i, b), at(i + 1, b)] : [[s, y + r, t - b], at(i + 1, -b), at(i, -b)], [0, 0, e], [[0, 0], [1, 0], [0, 1]]);
  if (L > 1) { paint(m, DARK); for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const f = (u: number): V => [s + cos(u / 6 * TAU) * r * .24, y + r + sin(u / 6 * TAU) * r * .24, t + e * (b + .02)]; tri3(m, e > 0 ? [[s, y + r, t + b + .02], f(i), f(i + 1)] : [[s, y + r, t - b - .02], f(i + 1), f(i)], [0, 0, e], [[0, 0], [1, 0], [0, 1]]); } }
}
/** 一摞板 */ export const slabs = (m: Mesh, s: number, y: number, t: number, a: number, b: number, n: number, c: RGB, h = .3) => { for (let i = 0; i < n; i++) { paint(m, mx(c, MC.ceramic, i % 2 * .16) as RGB, 3 + i); m.box(s, y + i * h * 1.15, t, a, y + i * h * 1.15 + h, b, { bottom: true }); } };
/** 齿轮，朝 +t */
export function gear(m: Mesh, L: number, s: number, y: number, t: number, r: number, d: number, c: RGB) {
  const T = 9, n = T * 4, R = (i: number) => r * (i % 4 < 2 ? 1 : .78), p = (i: number, z: number, k = 0): V => { const a = (i + (i % 2 ? .22 : -.22)) / n * TAU, q = k || R(i); return [s + cos(a) * q, y + sin(a) * q, t + z]; }; paint(m, c);
  for (const e of [-1, 1]) sheet(m, n, 1, (i, j) => p(i % n, e * d, j ? r * .4 : 0), { loopU: true, flip: e > 0 }); if (L > 0) { sheet(m, n, 1, (i, j) => p(i % n, (j * 2 - 1) * d), { loopU: true }); sheet(m, n, 1, (i, j) => p(i % n, (j * 2 - 1) * d, r * .4), { loopU: true, flip: true }); }
}
/** 首尾相接的三支箭头，朝 +t */
export function cycle(m: Mesh, L: number, s: number, y: number, t: number, r: number, c: RGB) {
  paint(m, c); const at = (a: number, k = 1): V => [s + cos(a) * r * k, y + sin(a) * r * k, t]; for (let q = 0; q < 3; q++) { const a0 = q / 3 * TAU + .2, a1 = a0 + 1.35; m.limb(Array.from({ length: 7 }, (_, i) => at(a0 + (a1 - a0) * i / 6)), Array(7).fill(r * .13), L > 1 ? 8 : 5); const e = at(a1 + .52), n = L > 1 ? 10 : 5, u: V = [cos(a1), sin(a1), 0], b = at(a1), f = (i: number): V => { const w = i / n * TAU, k = r * .34; return [b[0] + u[0] * cos(w) * k, b[1] + u[1] * cos(w) * k, b[2] + sin(w) * k]; }; for (let i = 0; i < n; i++) { const A = f(i), B = f(i + 1), N: V = [A[0] - b[0], A[1] - b[1], A[2] - b[2]], l = Math.hypot(...N) || 1; tri3(m, [A, B, e], [N[0] / l, N[1] / l, N[2] / l], [[0, 0], [1, 0], [0, 1]]); tri3(m, [b, B, A], [sin(a1), -cos(a1), 0], [[0, 0], [1, 0], [0, 1]]); } }
}
/** 集装箱，长边沿 s */
export function box(m: Mesh, L: number, s: number, y: number, t: number, c: RGB, a = 6, b = 1.3, h = 2.7) {
  paint(m, c, 4); m.box(s, y, t, a, y + h, b, { bottom: true }); if (L < 2) return; paint(m, mx(c, MC.graphite, .25) as RGB); const n = L > 2 ? 10 : 5; for (const e of [-1, 1]) for (let i = 0; i < n; i++) m.box(s + (i + .5 - n / 2) * a * 1.86 / n, y + .2, t + e * b, a * .3 / n, y + h - .2, .05); steel(m); for (const e of [-1, 1]) for (const f of [-1, 1]) m.box(s + e * (a - .1), y, t + f * (b - .1), .14, y + h + .03, .14, { bottom: true }); china(m); m.box(s + a * .5, y + h * .3, t + b + .06, a * .22, y + h * .7, .02);
}
/** 一张面，正面自动朝向 dir。at(i, j) 给出网格点 */
export function patch(m: Mesh, U: number, W: number, at: (i: number, j: number) => V, dir: V | ((p: V) => V), o: Parameters<typeof sheet>[4] = {}) {
  const i = U >> 1, j = W >> 1, a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], d = typeof dir === 'function' ? dir(a) : dir;
  sheet(m, U, W, at, { ao: () => 1, ...o, flip: (e[1] * f[2] - e[2] * f[1]) * d[0] + (e[2] * f[0] - e[0] * f[2]) * d[1] + (e[0] * f[1] - e[1] * f[0]) * d[2] < 0 });
}
/** 商店：店名和招牌上的大图标。前八种是新画的，后三种用菜场那一套 */
export const SHOP: { txt: string; c: RGB }[] = [{ txt: '服装', c: HUE.red }, { txt: '家具', c: WOOD }, { txt: '电器', c: HUE.blue }, { txt: '玩具', c: HUE.gold }, { txt: '书店', c: HUE.slate }, { txt: '乐器', c: mx(MC.rust, MC.graphite, .25, 1.05) as RGB }, { txt: '珠宝', c: mx(MC.vaultBlue, MC.ceramic, .5) as RGB }, { txt: '咖啡', c: mx(MC.soil, MC.canvas, .3) as RGB }, { txt: '鲜花', c: HUE.red }, { txt: '面包', c: mx(MC.canvas, MC.hazard, .22, 1.1) as RGB }, { txt: '水果', c: HUE.green }];
/** 图标高约 2.4 米，脚在 y，朝 +t */
export function emblem(m: Mesh, L: number, k: number, y: number, t: number) {
  const c = SHOP[k].c, n = L > 2 ? 14 : 8; if (k === 0) shirt(m, 0, y, t, 1.25, c, L); else if (k === 1) seat(m, 0, y, t, 2.4, c); else if (k === 2) washer(m, L, 0, y, t, 2.6);
  else if (k === 3) { for (const [s, h, q] of [[-.75, 0, 0], [.75, 0, 1], [0, 1.25, 2]] as const) { paint(m, DYE[q]); m.box(s, y + h, t, .6, y + h + 1.2, .6, { bottom: true }); china(m); ball(m, [s, y + h + .6, t + .6], .3, .3, .06, 8); } }
  else if (k === 4) { for (let i = 0; i < 4; i++) { paint(m, DYE[(i * 3) % 8]); m.box((i % 2 - .5) * .2, y + i * .5, t, 1.15, y + i * .5 + .42, .75, { bottom: true }); china(m); m.box((i % 2 - .5) * .2 + .03, y + i * .5 + .06, t + .02, 1.14, y + i * .5 + .36, .76, { bottom: true }); } }
  else if (k === 5) { paint(m, c); for (const [y0, r] of [[.62, .72], [1.5, .52]] as const) ball(m, [0, y + y0, t], r, r, .24, n); paint(m, DARK); m.box(0, y + 1.6, t + .18, .1, y + 3.1, .06, { bottom: true }); ball(m, [0, y + 1.02, t + .24], .2, .2, .04, 8); china(m); for (const e of [-.05, .05]) m.bar([e, y + .5, t + .3], [e, y + 3, t + .27], .025); }
  else if (k === 6) { m.mat('mirror', 'concrete', c, { seed: 4, wear: 0 }); const N = 6, R = (h: number, r: number) => (i: number): V => [cos(i / N * TAU) * r, y + h, t + sin(i / N * TAU) * r]; for (const [h0, r0, h1, r1] of [[.1, .02, 1.5, 1.2], [1.5, 1.2, 2.1, .7]] as const) for (let i = 0; i < N; i++) { const a = R(h0, r0)(i), b = R(h0, r0)(i + 1), d = R(h1, r1)(i), e = R(h1, r1)(i + 1), w = (i + .5) / N * TAU, q: V = [cos(w), h1 > 2 ? .8 : -.6, sin(w)], l = Math.hypot(...q), z: V = [q[0] / l, q[1] / l, q[2] / l]; tri3(m, [a, b, d], z, [[0, 0], [1, 0], [0, 1]]); tri3(m, [b, e, d], z, [[1, 0], [1, 1], [0, 1]]); } m.cap(Array.from({ length: N }, (_, i): [number, number] => [cos(-i / N * TAU) * .7, t + sin(-i / N * TAU) * .7]).reverse(), y + 2.1); }
  else if (k === 7) { china(m); m.tube(0, y + .3, t, .6, y + 1.7, 1, n, false); m.tube(0, y + .1, t, 1.3, y + .25, 1.4, n); m.limb([[.8, y + 1.4, t], [1.5, y + 1.3, t], [1.4, y + .7, t], [.7, y + .7, t]], [.1, .1, .1, .1], 6); paint(m, c); m.tube(0, y + 1.5, t, .92, y + 1.52, .92, n); }
}
