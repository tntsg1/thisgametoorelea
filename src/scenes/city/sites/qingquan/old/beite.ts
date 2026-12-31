// 贝特街儿童乐园战前的样子：正中的城堡、一大片草坪、十八处游乐设施、三座大门。写到的：儿童乐园有很多游乐设施和宽阔的草坪，正中是五层的古典城堡（4）。门、路和草坪怎么分是推测。
import { rng } from '../../../../../shared/noise.ts';
import { face, trees, type Pen, type Site } from '../../../north/kit.ts';
import { BEITE } from '../../../plan.ts';
import { bbox, curve, distLine, inside, offsetLine, sdPoly, type P } from '../../../poly.ts';
import { RIDES } from '../../../home/beite_rides.ts';
import { drone, hall } from '../new/fit.ts';
import { SKIN, china, lamp, sheet, type V } from '../new/forms.ts';
import { castle } from './castle.ts';
import { HUE, PLAY, TAU, close, ell, glow, hedge, lights, lv, path, people, words } from './kit.ts';
import { CASTLE, EAST_GATE, NORTH_GATE, SOUTH_GATE } from './plan.ts';
import { NAMES, rides } from './rides.ts';

const { cos, sin, PI, hypot, min } = Math;
/** 园里的路：一圈环路，从三座门和城堡接过来 */
const LOOP = curve([[-60, 2700], [10, 2790], [96, 2812], [98, 2900], [104, 3000], [92, 3070], [78, 3180], [-58, 3196], [-198, 3186], [-206, 3060], [-214, 2960], [-222, 2850], [-190, 2792], [-104, 2786]], 8, true);
const MAIN: P[][] = [[[-60, 2600], [-60, 2700], [-60, 2960]], curve([[242, 3040], [180, 3038], [100, 3018], [-12, 3010]], 10), curve([[-78, 3338], [-70, 3270], [-58, 3196], [-60, 3062]], 10), curve([[-108, 3012], [-150, 3024], [-206, 3050]], 10)];
const spurs = (): P[][] => NAMES.map(([k, , d]) => { const [x, z] = RIDES[k]; let o: P = LOOP[0], b = 1e9; for (const q of LOOP) { const g = hypot(q[0] - x, q[1] - z); if (g < b) { b = g; o = q; } } const e = Math.min(d, b) * .72; return [[x + (o[0] - x) / b * e, z + (o[1] - z) / b * e], o] as P[]; });

/** 大门：两座带尖顶的圆塔，中间一道弧形的薄梁，梁上立着园名。+t 朝外 */
function gate(p: Pen, txt: string, w: number, h: number) {
  const m = p.f(), L = lv(p), n = L > 1 ? 24 : 10; for (const e of [-1, 1]) { const s = e * w; m.mat('castle', 'plaster', HUE.ivory, { seed: 3 + e, wear: .04, lit: .8 }); m.tube(s, -.6, 0, 2.6, 9.5, 2.4, n, false); m.mat('plain', 'concrete', SKIN.sand, { seed: 2, wear: .05 }); m.tube(s, 8.4, 0, 2.4, 9.5, 3.1, n, false); m.tube(s, 9.5, 0, 3.1, 10.5, 3.1, n); m.mat('plain', 'roof_tile', e > 0 ? HUE.slate : HUE.red, { seed: 5, wear: .06 }); m.tube(s, 10.5, 0, 2.9, 16.4, .06, n); m.mat('metal', 'concrete', HUE.brass, { wear: .03 }); m.limb([[s, 16.2, 0], [s, 18, 0]], [.1, .03], 5); m.mat('plain', 'plaster', e > 0 ? HUE.gold : HUE.blue, { wear: .03 }); for (const f of [-1, 1]) face(m, [[s, 18, 0], [s, 17, 0], [s + 2, 17.4, .3]], [0, 0, f]); if (L > 1) { m.mat('plain', 'plaster', PLAY[e > 0 ? 0 : 1], { wear: .03 }); for (const f of [-1, 1]) { const q: V[] = [[s - .8, 7.8, f * 2.62], [s + .8, 7.8, f * 2.62], [s + .8, 3.4, f * 2.72], [s, 2.6, f * 2.74], [s - .8, 3.4, f * 2.72]]; face(m, q, [0, 0, f]); } } }
  const K = L > 1 ? 24 : 8, A = (i: number, y: number, t: number): V => { const k = i / K * 2 - 1; return [k * (w - 2.2), 8.2 + 2.6 * (1 - k * k) + y, t]; }; china(m, SKIN.white, 6); for (const e of [-1, 1]) sheet(m, K, 1, (i, j) => A(i, j * .9, e * .55), { flip: e > 0 }); sheet(m, K, 1, (i, j) => A(i, .9, j * 1.1 - .55), {}); sheet(m, K, 1, (i, j) => A(i, 0, j * 1.1 - .55), { flip: true }); lamp(m, SKIN.warm, .9); for (const e of [-1, 1]) sheet(m, K, 1, (i, j) => A(i, .1 + j * .2, e * .57), { flip: e > 0 });
  const y = 11.5, wide = [...txt].length * h * .67; china(m, SKIN.white, 6); m.box(0, y - .3, 0, wide + .5, y + h + .45, .14, { bottom: true }); words(m, txt, 0, y, .2, h, HUE.red); const b = p.at(0, 0, PI, true); words(b.f(), txt, 0, y, .2, h, HUE.red); p.f(); lamp(m, SKIN.warm, 1); m.box(0, y - .35, 0, [...txt].length * h * .67, y - .15, .3, { bottom: true });
  people(p, 16, w | 0, r => [(r() - .5) * w * 1.4, (r() - .5) * 14, undefined, r() < .5 ? PI / 2 : -PI / 2], .5);
}
/** 草坪上的人：铺着毯子野餐、放风筝、踢球 */
function lawn(p: Pen, k: number) {
  if (!lv(p)) return; const m = p.f(), r = rng(k * 13 + 5); for (let i = 0; i < 3; i++) { const s = (r() - .5) * 26, t = (r() - .5) * 26, back = m.sub(s, p.h(s, t), t, cos(i), sin(i)); m.mat('plain', 'plaster', PLAY[(i + k) % 5], { wear: .05 }); m.flat(-1.4, -1, 1.4, 1, .05); if (lv(p) > 1) { m.mat('plain', 'bark', HUE.oak); m.box(.5, .05, .2, .3, .35, .2); } back(); people(p.at(s, t, i), 3, k * 7 + i, q => [(q() - .5) * 2.4, (q() - .5) * 1.8], .6); }
  if (k % 2 === 0) { const s = (r() - .5) * 20, t = (r() - .5) * 20, h = 20 + r() * 16, a = .6, S = s + cos(a) * h * .8, T = t + sin(a) * h * .8; m.mat('plain', 'plaster', PLAY[k % 4], { wear: .02 }); for (const f of [-1, 1]) face(m, [[S - 1.1, h, T], [S, h + 1.5, T + .2], [S + 1.1, h, T], [S, h - 1.7, T - .2]], [0, 0, f]); m.mat('plain', 'plaster', SKIN.white); m.limb([[s, 1.2, t], [(s + S) / 2, h * .42, (t + T) / 2], [S, h, T]], [.012, .012, .012], 3); m.mat('plain', 'plaster', PLAY[(k + 1) % 4]); m.limb([[S, h - 1.7, T], [S - .8, h - 3, T + .5], [S - .3, h - 4.4, T + .3]], [.07, .06, .03], 4); people(p.at(s, t), 2, k, q => [q() * 1.2, q() * 1.2, undefined, a], .7); }
  people(p, 5, k * 3 + 1, q => [(q() - .5) * 34, (q() - .5) * 34], .7);
}
export function beite(S: Site) {
  S.e.areas.push({ p: BEITE, c: HUE.lawn, a: 1, rows: { u: [.24, .97], s: 9, c: HUE.meadow, o: [-60, 3010] } }); for (const l of spurs()) path(S, l, 1.8); path(S, [...LOOP, LOOP[0]], 3.2); path(S, MAIN[0], 6.5); path(S, MAIN[1], 4.4); path(S, MAIN[2], 4); path(S, MAIN[3], 2.6); for (const g of [NORTH_GATE, EAST_GATE, SOUTH_GATE]) S.e.areas.push({ p: ell(g[0], g[1], 17, 17, 36), c: HUE.path, a: 1 });
  castle(S); rides(S); lights(S, MAIN[0], 7.6, 24); lights(S, MAIN[1], 5.6); lights(S, LOOP, 4.4, 30);
  for (const [k] of NAMES) { const [x, z, , R] = RIDES[k]; for (let i = 0; i < (R > 16 ? 6 : 4); i++) { const a = i * TAU / (R > 16 ? 6 : 4) + .4; glow(S, x + Math.cos(a) * R * .8, z + Math.sin(a) * R * .8, 5, 6, min(26, R * 1.1)); } } for (let i = 0; i < 10; i++) { const a = i * TAU / 10; glow(S, CASTLE[0] + Math.cos(a) * 42, CASTLE[1] + Math.sin(a) * 42, 6, 6, 22); }
  S.put(...NORTH_GATE, PI, 26, 0, p => gate(p, '贝特街儿童乐园', 17, 2.8)); S.put(...EAST_GATE, -PI / 2, 18, 0, p => gate(p, '儿童乐园', 11, 2.6)); S.put(...SOUTH_GATE, 0, 18, 0, p => gate(p, '儿童乐园', 11, 2.6)); for (const g of [NORTH_GATE, EAST_GATE, SOUTH_GATE]) { S.put(g[0], g[1], 0, 2, 9, () => {}); S.e.items[S.e.items.length - 1].lamps = [g[0], g[1], 7, 1, 24]; }
  // 门边的小亭子：咖啡、医务、领孩子
  for (const [x, z, t] of [[-26, 2650, '咖啡'], [-96, 2652, '医务'], [130, 2690, '冰淇淋'], [-120, 3178, '小吃'], [196, 3066, '咖啡']] as [number, number, string][]) S.put(x, z, .3, 9, 1, p => { hall(p.f(), lv(p), 0, 0, 4.6, 4.6, .05, 3.4, t, rng(x & 63), false, [0, PI / 2, PI, -PI / 2]); people(p, 7, x & 31, r => { const a = r() * TAU, R = 6 + r() * 3; return [cos(a) * R, sin(a) * R]; }); if (close(p)) drone(p.f(), 7, 6.5, 2, 1, 3, true); });
  // 围着园子的树篱和一圈大树；中间的草坪空着
  const E = offsetLine([...BEITE, BEITE[0]], sdPoly(BEITE, ...CASTLE) < 0 && inside(BEITE, ...offsetLine([...BEITE, BEITE[0]], 7)[0]) ? 7 : -7), W: P[] = []; for (let i = 0; i + 1 < E.length; i++) { const a = E[i], b = E[i + 1], n = Math.max(1, Math.round(hypot(b[0] - a[0], b[1] - a[1]) / 9)); for (let k = 0; k < n; k++) W.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } W.push(E[E.length - 1]); const door = (x: number, z: number) => [NORTH_GATE, EAST_GATE, SOUTH_GATE].some(g => hypot(x - g[0], z - g[1]) < 17); hedge(S, W, 1.7, .6, door);
  const clear = (x: number, z: number, m: number) => !door(x, z) && hypot(x - CASTLE[0], z - CASTLE[1]) > 62 && NAMES.every(([k]) => hypot(x - RIDES[k][0], z - RIDES[k][1]) > RIDES[k][3] * (k === 'coaster' ? 1.02 : 1.12) + 5 + m) && NAMES.every(([k, , d]) => { const [a, b] = RIDES[k], u = CASTLE[0] - a, v = CASTLE[1] - b, l = hypot(u, v), w = (x - a) * u / l + (z - b) * v / l, g = Math.abs((x - a) * -v / l + (z - b) * u / l); return !(w > 0 && w < d + 26 && g < 9); }) && distLine(LOOP, x, z, true) > 6.5 && MAIN.every((l, i) => distLine(l, x, z) > (i ? 8 : 11)), r = rng(4), B = bbox(BEITE), T: [number, number, number][] = [];
  for (let i = 0; i < 2600; i++) { const x = B.x0 + r() * (B.x1 - B.x0), z = B.z0 + r() * (B.z1 - B.z0), d = -sdPoly(BEITE, x, z); if (d < 10 || !clear(x, z, 0) || r() > (d < 34 ? .8 : .07) || T.some(q => hypot(q[0] - x, q[1] - z) < 7.5)) continue; T.push([x, z, 8 + r() * 6]); } trees(S, T, 6);
  for (const e of [-1, 1]) for (let z = 2640; z < 2950; z += 13) if (clear(-60 + e * 13.5, z, -8)) trees(S, [[-60 + e * 11.5, z, 9.5]], z);
  let k = 0; for (let z = 2680; z < 3300; z += 42) for (let x = -360; x < 230; x += 42) { if (!inside(BEITE, x, z) || -sdPoly(BEITE, x, z) < 24 || !clear(x, z, 9) || hypot(x - CASTLE[0], z - CASTLE[1]) < 74) continue; const q = k++; S.put(x, z, 0, 24, 1, p => lawn(p, q)); }
}
