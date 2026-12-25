// 莱山市地上的“天国”：渗着暗绿液体的黑土皮、一条条血管似的菌丝，死掉以后剩一层灰褐的干皮。画在街道之上、屋顶之下。不发光。
import { clamp, noise2, rng, smooth } from '../../../../shared/noise.ts';
import type { RGB } from '../../city.ts';
import { C as MC, mx as blend } from '../../pal.ts';
import { Batch, css, type Pic, type View } from '../../paper.ts';
import type { P } from '../../poly.ts';
import { BOX, T, huskAt, outAt, veilAt, weightAt } from './plan.ts';

/** veil 活着的菌毯、husk 死后的干皮，都是 0–1；edge 是画到哪里为止；live 是最后还有活菌毯的那一章 */
export interface Moss { box: readonly number[]; from: number; to: number; live: number; veil(x: number, z: number, ch: number): number; husk(x: number, z: number, ch: number): number; edge(x: number, z: number): number }

const GREEN = blend(MC.olive, MC.vaultBlue, .3, .34), BLACK = blend(MC.graphite, MC.olive, .4, .42), WET = blend(MC.graphite, MC.vaultBlue, .2, .26), HUSK = blend(MC.soil, MC.graphite, .35, .66), DUST = blend(MC.soil, MC.concrete, .5, .74), mix3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** 只画城区和近郊：野地里的“天国”由地球的地表自己画，往外要淡出去，不留边 */
const near = (x: number, z: number) => weightAt(x, z) * (1 - smooth(-40, 420, outAt(x, z) + 130 * noise2(x / 170, z / 170, 13)));
export const mossOf = ({ box: BOX, from, to, live: held, veil: veilAt, husk: huskAt, edge }: Moss) => (g: Pic, v: View): void => {
  const ch = v.chapter, px = v.pxPerM; if (ch < from || ch >= to || px < .004) return; const x0 = Math.max(v.minX, BOX[0]), x1 = Math.min(v.maxX, BOX[2]), z0 = Math.max(v.minZ, BOX[1]), z1 = Math.min(v.maxZ, BOX[3]); if (x0 > x1 || z0 > z1) return; const live = ch <= held;
  /* 十几格一堆分开填：几万块塞进一条路径，填一次要几十秒。堆的边打乱，叠深的接缝不会连成直线 */ const film = (step: number, al: number, bar: number, k: number) => { const by = new Map<number, Batch>(); for (let i = Math.floor(x0 / step); i <= x1 / step; i++) for (let j = Math.floor(z0 / step); j <= z1 / step; j++) { const x = (i + .5) * step, z = (j + .5) * step, w = edge(x, z); if (w < .05) continue; const h = live ? veilAt(x, z, ch) : 0, d = huskAt(x, z, ch) * .8, a = Math.max(h, d); if (a < .05) continue; const n = noise2(x / 64 + k, z / 64, 7) * .5 + noise2(x / 230 + k, z / 230, 8) * .5 + noise2(x / 19, z / 19, 11) * .2; if (n > a * 1.35 - bar) continue; const t = clamp(noise2(x / 33, z / 33, 9) * .6 + .5), q: P[] = [], s = step * 1.1; for (let u = 0; u < 7; u++) { const f = u * .898 + i * 1.7 + j; const e = s * (.62 + .34 * noise2(i * 1.3 + u, j * 1.7, 10)); q.push([x + Math.cos(f) * e, z + Math.sin(f) * e]); } const c = noise2(i / 9, j / 9, 14) * 7, id = Math.floor((i + c) / 14) * 65536 + Math.floor((j - c) / 14); let B = by.get(id); if (!B) by.set(id, B = new Batch()); B.poly(q, h > d ? t > .82 ? WET : mix3(BLACK, GREEN, t) : mix3(HUSK, DUST, t), al * Math.min(1, a * 1.4) * w); } for (const B of by.values()) B.flush(g); };
  film(clamp(5 / px, 7, 150), .66, .32, 0); if (px > .02) film(clamp(3.2 / px, 3.2, 60), .5, .62, 31);
  // 菌丝：打乱的格子连成网，粗的隔得远，细的近处才画
  const net = (s: number, w: number, al: number, lim: number) => { const X0 = Math.floor(x0 / s) - 1, X1 = Math.ceil(x1 / s) + 1, Z0 = Math.floor(z0 / s) - 1, Z1 = Math.ceil(z1 / s) + 1; if ((X1 - X0) * (Z1 - Z0) > 26000) return; const J = (i: number, j: number): P => { const q = rng((i * 73856093 ^ j * 19349663 ^ s * 977) >>> 0); return [(i + (q() - .5) * .9) * s, (j + (q() - .5) * .9) * s]; };
    for (const dry of live ? [false, true] : [true]) { g.strokeStyle = css(dry ? HUSK : GREEN, al * (dry ? .6 : 1)); g.lineWidth = Math.max(w, .7 / px); g.lineCap = 'round'; let seg = 0; g.beginPath(); for (let j = Z0; j < Z1; j++) for (let i = X0; i < X1; i++) { const p = J(i, j), h = live ? veilAt(p[0], p[1], ch) : 0, a = dry ? huskAt(p[0], p[1], ch) : h; if (a < .3 || dry && h > .3 || edge(p[0], p[1]) < .45) continue; const m = noise2(p[0] / 120, p[1] / 120, 58); for (const [u, o] of [[1, 0], [0, 1], [1, 1]]) { if (noise2(i * 3.1 + u * 7, j * 2.7 + o * 5, 60) + m * .7 < lim) continue; const e = J(i + u, j + o), b = noise2(i + u * 9, j + o * 4, 61) * s * .34; if (++seg > 500) { /* 一条路径里塞上万段，描一次要几十秒 */ g.stroke(); g.beginPath(); seg = 0; } g.moveTo(p[0], p[1]); g.quadraticCurveTo((p[0] + e[0]) / 2 - b, (p[1] + e[1]) / 2 + b, e[0], e[1]); } } g.stroke(); } };
  if (px > .02) net(130, 3.4, .66, .05); if (px > .07) net(47, 1.5, .7, .1); if (px > .35) net(16, .5, .74, .14); if (px > 1.6) net(5, .17, .7, .1);
};
export const moss = mossOf({ box: BOX, from: T.veil, to: T.green, live: T.held, veil: veilAt, husk: huskAt, edge: near });
