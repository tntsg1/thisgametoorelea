// 市中心母巢的井口和巨口（第 1 层）：裹着巨口的一圈岩土、三个时期的花瓣、脖子、土方堆、破土的触须、菌塔。外形共用 shared/maw.ts，地面场景画的是同一套。
import { bend, DROP, drop, gullet, heap, hide, TENDRILS, tendrilAt, thorns, throne, type V3 } from '../shared/maw.ts';
import { chip, cord, DARK, earth, fine, mix, mx, noise2, noise3, PALE, RED, rng, SCAR, smooth, waste } from './flesh.ts';
import { M, type Kit } from './kit.ts';
import { maw, pitR, vines, world } from './guthive.ts';
import { DEAD, SHUT, SUNK, UP } from './shive.ts';
const { sin, cos, PI, hypot, max } = Math, TAU = PI * 2;
const N = 112;
/** 花瓣四周的岩土：cavity 是贴着菌体的空腔轮廓，lip 是空腔在地面的半径，top 是地面高度，skirt 是外侧轮廓 */
function collar(k: Kit, cavity: number[][], top: (x: number, z: number) => number, skirt: number[][], shift: (y: number) => [number, number]) {
  const A = fine(cavity, 1.6), r0 = A[A.length - 1][0], r1 = skirt[0][0], m = 26, B = fine(skirt, 2.4), P: V3[][] = [], ang = (i: number) => i / N * TAU, rag = (a: number) => 1 + .05 * noise2(cos(a) * 3, sin(a) * 3, 96) + .02 * noise2(cos(a) * 11, sin(a) * 11, 97);
  for (const [r, y] of A) P.push(Array.from({ length: N }, (_, i) => { const p = chip(ang(i), r, y, .22 * smooth(0, -3, y - A[A.length - 1][1])), [x, z] = shift(y); return [p[0] + x, p[1], p[2] + z]; }));
  for (let j = 1; j <= m; j++) P.push(Array.from({ length: N }, (_, i): V3 => { const a = ang(i), r = mix(r0, r1 * rag(a), (j / m) ** 1.15), [sx, sz] = shift(0), f = 1 - j / m, x = cos(a) * r + sx * f, z = sin(a) * r + sz * f; return [x, top(x, z) + .16 * noise2(x / 3, z / 3, 98) + .05 * noise2(x, z, 99), z]; }));
  for (const [r, y] of B.slice(1)) P.push(Array.from({ length: N }, (_, i) => chip(ang(i), r * rag(ang(i)), y, 1.5))); P.push(P[0]);
  k.m(M.Rock); k.grid(P, { close: true, crease: 46, dye: (j, i) => earth(P[j][i]) });
}
const still = (): [number, number] => [0, 0], SKIRT = [[45, 0], [44, -5], [40, -14], [34, -24], [28, -34], [21.5, -42], [15, -46.5]];
/** 花瓣边上和里面的硬刺 */
const spikes = (k: Kit, s: 'shut' | 'up' | 'sunk') => { k.m(M.Flesh); for (let i = 0; i < 7; i++) for (const P of thorns(s, i)) k.sweep(P, t => .2 * (1 - t) ** .8 + .01, 7, { smooth: 1, dye: j => [...mx(DARK, PALE, .1 + .1 * j), .9] }); };
export const mouth = (k: Kit) => world(k, 1, () => {
  // 第 635 章以前：巨口收在地下，花瓣合拢着，头顶只有一口井
  k.at('岩', 0, SHUT); collar(k, [[15, -46.5], [15.2, -45], [17.6, -40], [19.6, -33], [17.4, -25], [12.6, -18.6], [9, -14.8]], (x, z) => drop(hypot(x, z), DROP.well), SKIRT, still);
  k.at('瓣', 0, SHUT); k.live(15, () => maw(k, 'shut')); spikes(k, 'shut');
  // 第 636–638 章：脖子拧着从井里伸出来，花瓣翻开，四周是呕出来的土方
  k.at('岩', 0, UP); collar(k, [[15, -46.5], [13.6, -44], [13.4, -30], [13.6, -14], [14.2, -4], [15.6, 3]], (x, z) => heap(x, z) + .8, SKIRT, y => bend('up', y));
  k.at('颈', 0, UP); k.live(15, () => { k.m(M.Flesh); const Y = Array.from({ length: 58 }, (_, j) => -48 + j * .9), O = Array.from({ length: 30 }, (_, j) => 3.4 - j * 1.77), at = (a: number, r: number, y: number): V3 => { const [x, z] = bend('up', y), R = r ? hide(a, y) - .9 * smooth(-4, 3, y) : gullet(a, y); return [cos(a) * R + x, y, sin(a) * R + z]; }, P = [...Y.map(y => [0, y]), ...O.map(y => [1, y]), [0, -48]].map(([r, y]) => Array.from({ length: 84 }, (_, i) => at(i / 84 * TAU, r, y))); k.grid(P, { close: true, crease: 66, dye: (j, i) => { const p = P[j][i], n = noise3(p[0] / 2, p[1] / 2, p[2] / 2), g = .5 + .5 * sin(p[1] * 1.45); return j < Y.length ? [...mx(DARK, SCAR, .95 - .6 * g + .2 * n), .55 + .4 * (1 - g)] : [...mx(DARK, RED, .4 + .5 * n), .9]; } }); });
  k.at('瓣', 0, UP); k.live(15, () => maw(k, 'up')); spikes(k, 'up');
  const r = rng(636); k.at('土', 0, UP); for (let i = 0; i < 230; i++) { const a = r() * TAU, d = 17 + r() ** 1.3 * 27, x = cos(a) * d, z = sin(a) * d, h = heap(x, z); if (h < .4 && r() < .75) continue; waste(k, i, x, h + .85, z, .4 + r() ** 2 * 1.7, (r() - .5) * .9); }
  k.at('须', 0, UP); k.live(14, () => { for (const q of TENDRILS) { if (q.d > 42) continue; const x = cos(q.a) * q.d, z = sin(q.a) * q.d, h = heap(x, z) + .8, { pts, rad } = tendrilAt(q, h, 22), m = pts.length - 1; k.m(M.Flesh); k.sweep(pts, t => rad[Math.round(t * m)], 12, { smooth: 1, cap: true, dye: j => { const t = j / (2 * m); return [...mx(SCAR, DARK, .25 + .6 * t + .15 * sin(j * 1.3)), .5 + .5 * smooth(0, .1, t)]; } }); } });
  k.at('土', 0, UP); for (const q of TENDRILS) { if (q.d > 42) continue; const x = cos(q.a) * q.d, z = sin(q.a) * q.d, h = heap(x, z) + .5; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + q.a; waste(k, i % 3 ? 7 : i, x + cos(a) * q.r * 2.1, h, z + sin(a) * q.r * 2.1, q.r * (.7 + .4 * r())); } }
  // 第 639 章以后：巨口缩回，留下深坑
  k.at('岩', 0, SUNK); const Y = Array.from({ length: 27 }, (_, j) => -64.5 + j * 2.4).filter(y => y < 1); collar(k, [...Y.map(y => [pitR(y) + .4, y]), [43.6, 3.6]], (x, z) => drop(max(44, hypot(x, z)), DROP.pit), [[60, 3.6], [59, -6], [55, -20], [48, -36], [43, -50], [39, -64.5]], still);
  k.at('土', 0, SUNK); for (let i = 0; i < 70; i++) { const a = r() * TAU, d = 45 + r() * 12, x = cos(a) * d, z = sin(a) * d; waste(k, i, x, drop(d, DROP.pit) + .1, z, .4 + r() ** 2 * 1.5, (r() - .5) * .6); }
  // 坑沿垂下来的断根
  k.at('索', 0, SUNK); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + r() * .2, y = -8 - r() * 44, R = pitR(y), L = 6 + r() * 12; cord(k, [[cos(a) * (R + 1), y, sin(a) * (R + 1)], [cos(a) * (R - 2), y - .6, sin(a) * (R - 2)], [cos(a + .03) * (R - 3.2), y - L * .5, sin(a + .03) * (R - 3.2)], [cos(a + .05) * (R - 2.6), y - L, sin(a + .05) * (R - 2.6)]], .5 + r() * .4, .1, i); }
  vines(k, -46, 40, [639, 639]); k.at('vine', 0, [639, 639]); k.m(M.Flesh); for (const { pts, rad } of throne()) { const m = pts.length - 1; k.sweep(pts, t => rad[Math.round(t * m)], 7, { cap: true, dye: j => [...mx(PALE, SCAR, .1 + .25 * (j % 3) / 2), .9] }); }
  void DEAD;
});
