// “跳伞抢飞艇”里会动的东西：运输机、喷气机、逃生舱、锚链、甲板上的杂物。飞艇本身在 scenes/ship。在 Worker 里生成，和城市共用材质。
// 依据：运输机是双发的“蜻蜓”（344、402）；喷气机“凌云”是不锈钢外壳、前掠翼（398、402）；逃生舱是长条的纺锤形（404）。没写到的形状都是推测。
import { Mesh } from '../city/mesh.ts';
import { Pen } from '../city/north/kit.ts';
import { C as MC, mx } from '../city/pal.ts';
import { hauler, prop as screw, wing as plane } from '../city/home/aircraft.ts';
import { facePart as face } from '../city/sites/luoye/airship.ts';
import { GUNS, HATCH } from './plot.ts';
import { rng } from '../../shared/noise.ts';

export type Part = 'deck' | 'hauler' | 'screw' | 'jet' | 'jetwing' | 'pod' | 'chain';
export const PARTS: Part[] = ['deck', 'hauler', 'screw', 'jet', 'jetwing', 'pod', 'chain'];
/** 锚链一节画多长（米），摆的时候按两头的距离伸缩 */ export const CHAIN = 600;
const STEEL = mx(MC.ceramic, MC.alloy, .55, .95), DARK = mx(MC.graphite, MC.asphalt, .3, .8), IRON = mx(MC.graphite, MC.rust, .28, .85), OLIVE = mx(MC.olive, MC.graphite, .45, .8), BLUE = mx(MC.vaultBlue, MC.ceramic, .1, 1);

/** 艇顶甲板上散放的弹药箱和油桶，老白他们落在这中间打（402、403）；摆法是推测 */
function deck(m: Mesh) {
  const r = rng(4021), y = 42.4;
  for (let i = 0; i < 46; i++) { const s = -140 + r() * 222, t = (r() < .5 ? -1 : 1) * (5 + r() * 11), q = .5 + r() * .5; if (HATCH.some(h => Math.hypot(h[0] - s, h[1] - t) < 6) || GUNS.some(h => Math.hypot(h[0] - s, h[1] - t) < 4)) continue; m.mat('plain', i % 3 ? 'bark' : 'rust', i % 3 ? mx(MC.straw, MC.soil, .5, .7) : OLIVE, { seed: i, wear: .6 }); m.box(s, y, t, q * 1.2, y + q, q * .8); if (r() < .4) m.box(s + .2, y + q, t, q * .9, y + q * 1.8, q * .7); }
  m.mat('metal', 'rust', IRON, { wear: .6 });
  // 升降平台的四根导索和轿厢
  for (const a of [-9, 9]) for (const b of [-6, 6]) m.bar([-30 + a, -44, b], [-30 + a, -560, b], .18);
}

/** 一圈一圈的壳：每圈 [s, 中心高, 半宽, 半高, 方度] */
function shell(m: Mesh, R: number[][], n: number) {
  const P = R.map(([s, y, w, h, e]) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), k = 2 / e; return [s, y + Math.sign(d) * Math.abs(d) ** k * h, Math.sign(c) * Math.abs(c) ** k * w]; }));
  for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < n; j++) { const a = (j + 1) / n * Math.PI * 2, k = (j + 1) % n, N = [0, Math.sin(a) / R[i][3], Math.cos(a) / R[i][2]], l = Math.hypot(...N); face(m, [P[i][j], P[i][k], P[i + 1][k], P[i + 1][j]], N.map(v => v / l)); }
  const E = P[P.length - 1]; face(m, E, [R[R.length - 1][0] > R[0][0] ? 1 : -1, 0, 0]);
}
/** “凌云”：机头朝 +s，长十八米，鸭翼、双垂尾、单发；翼另外画，好让它断 */
function jet(m: Mesh) {
  m.mat('metal', 'concrete', STEEL, { seed: 12, wear: .15 }); shell(m, [[-7.6, 0, .62, .62, 2], [-5, 0, 1, .8, 2.3], [-1, 0, 1.25, .85, 2.8], [2.4, .05, 1.2, .82, 2.8], [4.6, .12, .72, .74, 2.3], [6.8, .05, .46, .52, 2], [9.2, -.12, .2, .2, 2], [10.2, -.16, .03, .03, 2]], 16);
  for (const e of [-1, 1]) { plane(m, [-4.4, .55, e * .7], 2.7, [-6.4, 3, e * 1.5], 1.2, .14); plane(m, [3.6, .25, e * .9], 1.5, [2.3, .3, e * 2.9], .6, .1); m.mat('metal', 'concrete', DARK, { wear: .2 }); m.box(2.5, -.55, e * 1.18, .1, .45, .24); m.mat('metal', 'concrete', STEEL, { seed: 12, wear: .15 }); }
  m.mat('metal', 'rust', DARK, { wear: .5 }); m.limb([[-7.4, 0, 0], [-8.4, 0, 0]], [.66, .52], 14); m.limb([[-8.2, 0, 0], [-7.9, 0, 0]], [.46, .44], 14, true); m.mat('plain', 'concrete', mx(MC.vaultBlue, MC.graphite, .7, .7), { wear: 0 }); shell(m, [[2.6, .72, .3, .2, 2], [3.8, .78, .46, .5, 2], [5.2, .62, .4, .46, 2], [6.4, .4, .12, .14, 2]], 12);
  m.mat('plain', 'plaster', BLUE, { wear: .2 }); m.box(-1.5, .84, 0, .5, .9, .5); m.mat('plain', 'concrete', mx(MC.ceramic, MC.graphite, .25), { wear: .2 }); shell(m, [[-2.2, -1.35, .1, .1, 2], [-1.6, -1.35, .34, .34, 2], [1.6, -1.35, .34, .34, 2], [2.3, -1.35, .05, .05, 2]], 10); m.box(0, -1.1, 0, .7, -.7, .1);
}
/** 凌云的一片前掠翼，根部在原点，往 +t 伸 */
function jetwing(m: Mesh) { m.mat('metal', 'concrete', STEEL, { seed: 14, wear: .15 }); plane(m, [0, 0, 0], 4.2, [2.4, .05, 6.4], 1.5, .22); m.mat('metal', 'rust', DARK, { wear: .2 }); m.bar([-1, -.12, 2], [-2.9, -.12, 2], .2); m.bar([.4, -.1, 4.4], [-1.2, -.1, 4.4], .16); m.mat('plain', 'plaster', BLUE, { wear: .2 }); m.box(.1, .12, 3.4, .55, .17, .55); }
function pod(m: Mesh) { m.mat('armor', 'concrete', mx(MC.graphite, MC.alloy, .3, .9), { seed: 31, wear: .2 }); shell(m, [[-12, 0, 1.5, 1.5, 2], [-9, 0, 2.5, 2.5, 2.2], [-2, 0, 3.1, 3, 2.3], [6, 0, 2.6, 2.5, 2.2], [11, 0, 1.3, 1.2, 2], [14, 0, .1, .1, 2]], 18); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .785, c = Math.cos(a), d = Math.sin(a); plane(m, [-7, d * 2.3, c * 2.3], 4, [-10.5, d * 5, c * 5], 2, .3); } m.mat('metal', 'rust', DARK, { wear: .6 }); m.limb([[-11.6, 0, 0], [-13.4, 0, 0]], [1.5, 1.1], 14); m.mat('metal', 'concrete', mx(MC.hazard, MC.rust, .38, .85), { wear: .4 }); m.limb([[3, 0, 0], [3.7, 0, 0]], [3, 3], 18); }
/** 一根拉直的锚链，从原点往 +s，中间稍微垂下去 */
function chain(m: Mesh) { m.mat('metal', 'rust', IRON, { seed: 3, wear: .8 }); const n = Math.round(CHAIN / 3.5); for (let j = 0; j < n; j++) { const u = (j + .5) / n, s = u * CHAIN, y = -Math.sin(u * Math.PI) * CHAIN * .018, v = j % 2; for (const h of [-.72, .72]) m.bar([s - 2.1, y + (v ? h : 0), v ? 0 : h], [s + 2.1, y + (v ? h : 0), v ? 0 : h], .5); for (const g of [-1, 1]) m.bar([s + g * 2.1, y + (v ? -.9 : 0), v ? 0 : -.9], [s + g * 2.1, y + (v ? .9 : 0), v ? 0 : .9], .5); } }

export function make(k: Part): Mesh {
  const m = new Mesh(0, 0, 0); m.frame(0, 0, 0, 1, 0); m.aoLo = .7;
  if (k === 'deck') deck(m);
  else if (k === 'hauler') { const p = new Pen(m, undefined, 3, () => 0, 0, 0, 0, -2.8); hauler(p, { seed: 4, c: OLIVE, bare: true }); /* 尾门放下来的跳板（402） */ p.f(); m.mat('metal', 'concrete', mx(OLIVE, MC.graphite, .3, .8), { wear: .4 }); face(m, [[-5.6, 1.5, -.9], [-5.6, 1.5, .9], [-9, .7, .9], [-9, .7, -.9]], [-.2, 1, 0]); face(m, [[-5.6, 1.42, -.9], [-5.6, 1.42, .9], [-9, .62, .9], [-9, .62, -.9]], [.2, -1, 0]); m.mat('plain', 'concrete', MC.asphalt, { wear: 0 }); face(m, [[-5.4, 1.55, -.95], [-5.4, 1.55, .95], [-8.7, 2.5, .6], [-8.7, 2.5, -.6]], [0, -1, 0]); }
  else if (k === 'screw') screw(m, 0, 0, 0, 1.75, 3, 0); else if (k === 'jet') jet(m); else if (k === 'jetwing') jetwing(m); else if (k === 'pod') pod(m); else chain(m);
  return m;
}
