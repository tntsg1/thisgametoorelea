// 花园街站南面开阔地上的两块场地：西边是废弃的田径场，东边是荒掉的小公园。
// 原文只写到站南有一片开阔地，在那里挖了多道防线（267）；田径场、公园和里面的东西都是推测。
import { rng } from '../../../shared/noise.ts';
import type { RGB } from '../city.ts';
import { C as MC, mx } from '../pal.ts';
import { curve, type P } from '../poly.ts';
import { Site, T, bushes, face, fence, jig, ruin, walk, type Occ, type Pen } from './kit.ts';

/** 一条折线两侧各 w 米的带子，铺小路和画线用 */
const band = (l: P[], w: number): P[] => { const n = l.length, side = (k: number) => l.map((q, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(n - 1, i + 1)], x = b[0] - a[0], z = b[1] - a[1], d = Math.hypot(x, z) || 1; return [q[0] - z / d * w * k, q[1] + x / d * w * k] as P; }); return [...side(1), ...side(-1).reverse()]; };
/** 跑道形：直段半长 H，弯道半径 R */
const oval = (s: number, t: number, H: number, R: number, n = 14): P[] => Array.from({ length: n * 2 + 2 }, (_, i) => { const k = i > n ? 1 : 0, w = (i - k) / n * Math.PI - Math.PI / 2; return [s + (k ? -H : H) + Math.cos(w) * R, t + Math.sin(w) * R] as P; });

/** 看台的一段，长 2a：往后一级级升高，前面有栏板，背后是墙；顶棚的钢架从后面挑出来，塌掉的只剩架子。+t 是场地 */
function stand(p: Pen, a: number, seed: number, roof: number) {
  const m = p.f(), N = 11, st = { seed, wear: .95, green: .35 }; m.mat('plain', 'concrete_worn', T.conc, st); for (let i = 0; i < N; i++) m.box(0, i ? .6 + i * .42 - .5 : -.6, -i * .8, a - .06, 1 + i * .42, .4); const top = 1 + N * .42, back = -N * .8;
  m.box(0, -.6, back - .1, a, top + .5, .16); m.box(0, -.6, 1.1, a - .7, 1.05, .09); m.mat('plain', 'concrete', T.dark); for (const s of [-a * .5, a * .5]) m.box(s, .2, back - .28, 1.1, 2.6, .03);
  if (p.lod > 1) { const c = mx(MC.vaultBlue, MC.ceramic, .35, .72), r = rng(seed); for (let i = 0; i < N; i++) for (const e of [-1, 1]) { const k0 = r(), l = (a - .9) * (r() < .3 ? .25 + r() * .5 : 1) / 2; if (k0 < .2) continue; m.mat('plain', 'plaster', jig(c, .8 + r() * .3), { seed: seed + i, wear: 1 }); m.box(e * (.55 + l), 1 + i * .42, -i * .8 - .12, l, 1.36 + i * .42, .17); } m.mat('plain', 'concrete_worn', jig(T.conc, 1.1), st); for (let i = 0; i < N; i++) m.box(0, 1 + i * .42, -i * .8 + .2, .5, 1.2 + i * .42, .2); }
  const H = top + 4.4, f = 2.2; m.mat('metal', 'rust', mx(T.steel, MC.rust, .45), { seed, wear: 1 }); for (const s of [-a, a]) { m.bar([s, top, back], [s, H, back], .22); m.bar([s, H - .2, back], [s, H + .9, f], .16); m.bar([s, H - 1.7, back], [s, H + .3, back + 4.6], .11); if (p.lod > 1) for (let i = 1; i < 4; i++) m.bar([s, H - 1.7 + i * .5, back + i * 1.15], [s, H - .1 + i * .13, back + i * 1.2], .07); }
  if (roof < .2) return; const n = 5; m.mat('plain', 'corrugated', mx(T.tin, MC.rust, .4), { seed, wear: 1, green: .2 }); for (let i = 0; i < n; i++) { if ((seed * 7 + i * 3) % 10 > roof * 10) continue; const s0 = -a + i * 2 * a / n, s1 = s0 + 2 * a / n - .04, d = (seed + i) % 5 === 0 ? 1.8 : 0, y = (t: number) => H + .02 + (t - back) / (f - back) * 1.1; const q = [[s0, y(back) + .1, back], [s1, y(back) + .1, back], [s1, y(f) - d, f - d * .6], [s0, y(f) + .1, f]]; face(m, q, [0, 1, 0]); face(m, q.map(v => [v[0], v[1] - .06, v[2]]), [0, -1, 0]); }
}
/** 球场灯塔：四边形钢架杆，顶上一排排灯罩，早就没有电 */
function mast(p: Pen, H: number, down: boolean, seed: number) {
  const m = p.f(), at = (h: number, s: number, t: number) => down ? [h, .5 + s * .7 + .3 * Math.sin(h), t] : [s, h, t]; m.mat('plain', 'concrete_worn', T.conc, { wear: .9 }); m.box(0, -.5, 0, 1.1, .5, 1.1); m.mat('metal', 'rust', mx(T.steel, MC.rust, .5), { seed, wear: 1 }); const w = (h: number) => .75 - .5 * h / H, n = p.lod > 1 ? 8 : 3;
  for (const i of [-1, 1]) for (const j of [-1, 1]) m.bar(at(.3, i * w(0), j * w(0)), at(H, i * w(H), j * w(H)), .12); for (let k = 0; k < n; k++) { const a = H * k / n, b = H * (k + 1) / n, d = k & 1 ? 1 : -1; for (const j of [-1, 1]) { m.bar(at(a, -d * w(a), j * w(a)), at(b, d * w(b), j * w(b)), .06); m.bar(at(a, j * w(a), -d * w(a)), at(b, j * w(b), d * w(b)), .06); } }
  for (let i = 0; i < 3; i++) { const h = H + .3 + i * .95; m.bar(at(h, 0, -2.3), at(h, 0, 2.3), .09); if (p.lod > 1) for (let j = 0; j < 5; j++) { if ((seed + i * 5 + j * 3) % 7 < 2) continue; const c = at(h, .25, -1.9 + j * .95); m.box(c[0], c[1] - .3, c[2], .2, c[1] + .3, .33, { bottom: true }); } }
}
/** 球门：七米三宽 */
const goal = (p: Pen, down: boolean) => { const m = p.f(), q = (y: number, t: number, s = 0) => down ? [2.44 - y + s, .1 + s * .3, t] : [s, y, t]; m.mat('metal', 'rust', mx(T.white, MC.rust, .35), { wear: 1 }); for (const e of [-3.66, 3.66]) { m.bar(q(-.2, e), q(2.44, e), .12); m.bar(q(2.44, e), q(1.9, e, -1), .06); m.bar(q(1.9, e, -1), q(0, e, -1.8), .06); } m.bar(q(2.44, -3.66), q(2.44, 3.66), .12); m.bar(q(1.9, -3.66, -1), q(1.9, 3.66, -1), .05); };

/** 田径场：标准四百米跑道，中间足球场。(s, t) 是场地中心，看台在 −t 一侧，靠着大路 */
export function stadium(S: Site, occ: Occ, s: number, t: number, old: number) {
  const r = rng(761), H = 42.2, R = 36.5, W = 9.8, red = mx(MC.rust, MC.sand, .45, .62), turf = mx(T.grass, MC.olive, .4), line = mx(MC.ceramic, MC.sand, .4, .8), paint = (l: P[], w: number, a: number) => S.e.areas.push({ p: band(l, w).map(q => S.w(q[0], q[1])), c: line, a }); S.area(oval(s, t, H + 5, R + W + 5), mx(T.dirt, T.grass, .62), .6); S.area(oval(s, t, H, R + W, 22), red, .92); S.area(oval(s, t, H, R, 22), mx(turf, T.dirt, .18), .97);
  // 跑道线和球场线分段画，掉漆的地方断开
  for (let i = 0; i <= 8; i++) { const o = oval(s, t, H, R + i * W / 8, 24); o.push(o[0]); for (let j = 0; j < o.length - 1; j += 3) { const l = curve(o.slice(j, j + 4), 14); if (r() < .78) paint(l, .1, .5 + r() * .4); } }
  for (const [a, b] of [[[-52, -34], [52, -34]], [[-52, 34], [52, 34]], [[-52, -34], [-52, 34]], [[52, -34], [52, 34]], [[0, -34], [0, 34]], [[-52, -20], [-35.5, -20]], [[-35.5, -20], [-35.5, 20]], [[-35.5, 20], [-52, 20]], [[52, -20], [35.5, -20]], [[35.5, -20], [35.5, 20]], [[35.5, 20], [52, 20]]] as [P, P][]) for (let k = 0; k < 6; k++) if (r() < .7) paint([[s + a[0] + (b[0] - a[0]) * k / 6, t + a[1] + (b[1] - a[1]) * k / 6], [s + a[0] + (b[0] - a[0]) * (k + 1) / 6, t + a[1] + (b[1] - a[1]) * (k + 1) / 6]], .08, .35 + r() * .4);
  paint(Array.from({ length: 33 }, (_, i) => [s + Math.cos(i * .19635) * 9.15, t + Math.sin(i * .19635) * 9.15] as P), .08, .6);
  S.area([[s - 30, t + R + W + 3], [s - 21, t + R + W + 3], [s - 21, t + R + W + 6], [s - 30, t + R + W + 6]], T.bag, .85); S.area(band([[s - 21, t + R + W + 4.5], [s + 22, t + R + W + 4.5]], .7), red, .75); // 沙坑和助跑道
  // 塑胶起皮、长草、积泥：跑道上的斑块比草地上的多
  for (let i = 0; i < 130; i++) { const w = r() * 6.283, q = R + r() * W, on = r() < .62, c = Math.cos(w), d = Math.sin(w), x = on ? s + (c > 0 ? 1 : -1) * H * (r() < .5 ? 1 : r()) + c * q : s + (r() - .5) * 110, z = on ? t + d * q : t + (r() - .5) * 62; S.spot(x, z, .8 + r() * r() * (on ? 5 : 9), r() < .55 ? T.grass : r() < .5 ? T.mud : mx(T.dirt, T.grass, .5), .5 + r() * .35, .7, i, .5 + r() * .5); }
  for (let i = 0; i < 8; i++) { const a = s - 43.75 + i * 12.5; occ.bar(a, t - R - W - 6, 0, 6.4, 6, 1); S.put(a, t - R - W - 2.6, 0, 9, 1, p => stand(p, 6.2, 31 + i * 5, [.7, .9, .5, 0, .1, .4, .8, .6][i])); }
  for (const [x, z, k] of [[-74, -46, 0], [76, -45, 0], [-70, 47, 1], [73, 48, 0]]) { occ.add(s + x, t + z, 3); S.put(s + x, t + z, k ? 2.2 : z < 0 ? 1.571 : -1.571, k ? 24 : 6, 1, p => mast(p, 21, !!k, 7 + x)); }
  S.put(s - 52, t, 0, 4, 1, p => goal(p, false)); S.put(s + 52, t, Math.PI, 4, 1, p => goal(p, true));
  // 围网只剩断断续续的几段
  const F = oval(s, t, H + 8, R + W + 7.5, 16); for (const [a, b] of [[1, 6], [8, 15], [19, 23], [26, 31]]) fence(S, F.slice(a, b + 1).filter(q => q[1] > t - R - 6), { h: 2.6, rails: 2, wire: true, seed: a });
  S.put(s - H - R - 4, t + 12, 0, 6, 1, p => { const m = p.f(); m.mat('metal', 'rust', T.iron, { wear: 1 }); for (const e of [-4, 4]) { m.bar([0, -.4, e], [0, 7.4, e], .24); m.bar([0, 5, e], [-2.2, -.2, e], .14); } m.mat('plain', 'rust', mx(MC.vaultBlue, MC.graphite, .55), { seed: 5, wear: 1 }); m.box(.15, 3.1, 0, .16, 7.6, 5.2, { bottom: true }); m.mat('plain', 'plaster', T.dark); if (p.lod > 1) for (let i = 0; i < 2; i++) for (let j = 0; j < 6; j++) if ((i * 3 + j * 5) % 7) m.box(.33, 3.7 + i * 1.8, -4 + j * 1.6, .03, 4.9 + i * 1.8, .55, { bottom: true }); });
  for (let i = 0; i < 22; i++) { const w = r() * 6.283; bushes(S, s + Math.cos(w) * (H + R * r()), t + Math.sin(w) * (R + W) * r(), 2 + r() * 4, 8, i + 60, .8 + old * .15, .7); }
}

/** 六角亭：石台、六根柱、攒尖顶；塌了两片屋面 */
function pavilion(p: Pen, R: number) {
  const m = p.f(), q = (i: number, k: number, y: number) => [Math.cos(i * 1.0472) * k, y, Math.sin(i * 1.0472) * k]; m.mat('plain', 'concrete_worn', T.stone, { wear: .8, green: .4 }); m.tube(0, -.6, 0, R + .8, .45, R + .8, 6); m.mat('plain', 'bark', mx(MC.rust, MC.soil, .35, .7), { wear: 1 }); for (let i = 0; i < 6; i++) { m.bar(q(i, R, .4), q(i, R, 3.4), .26); m.bar(q(i, R, 3.2), q(i + 1, R, 3.2), .2); if (i % 6 !== 1) m.bar(q(i, R, .95), q(i + 1, R, .95), .12); }
  for (let i = 0; i < 6; i++) { m.mat('plain', 'bark', mx(MC.rust, MC.soil, .5, .55), { wear: 1 }); m.bar(q(i, R + 1.3, 3.25), q(i, .1, 5.5), .14); if (i === 2 || i === 3) continue; m.mat('plain', 'roof_tile', mx(MC.graphite, MC.olive, .25, 1.05), { seed: i, wear: .9, green: .5 }); const f = [q(i, R + 1.4, 3.3), q(i + 1, R + 1.4, 3.3), [0, 5.6, 0]]; face(m, f, [0, 1, 0]); face(m, f.map(v => [v[0], v[1] - .08, v[2]]), [0, -1, 0]); }
}
/** 干掉的喷泉：石砌池圈缺了一截，池里积土长草，中间剩基座和半截塑像 */
function dry(p: Pen, R: number) {
  const m = p.f(), n = p.lod > 1 ? 20 : 10; for (let i = 0; i < n; i++) { if (i === 3 || i === 4 && n > 10) continue; const a = i / n * 6.283, b = (i + .97) / n * 6.283, c = (w: number, k: number): P => [Math.cos(w) * k, Math.sin(w) * k], q = [c(a, R), c(b, R), c(b, R - .55), c(a, R - .55)]; m.mat('plain', 'concrete_worn', jig(T.stone, .92 + (i * 7 % 5) * .04), { seed: i, wear: .9, green: .3 }); m.loft(q.slice().reverse(), q.slice().reverse(), -.5, .62 + (i % 3) * .03); m.cap(q.slice().reverse(), .62 + (i % 3) * .03); }
  m.mat('plain', 'concrete_worn', T.stone, { wear: .9, green: .25 }); m.box(0, -.4, 0, 1.3, .8, 1.3); m.box(0, .8, 0, .9, 2.3, .9); m.mat('metal', 'rust', mx(MC.olive, MC.graphite, .45), { wear: .9 }); m.limb([[-.25, 2.3, -.05], [-.18, 3, 0], [-.02, 3.35, .05]], [.17, .2, .27], 7); m.limb([[.3, 2.3, .1], [.2, 2.95, .1], [.02, 3.35, .05]], [.17, .2, .27], 7); m.limb([[0, 3.3, .05], [.08, 3.9, .1]], [.3, .24], 7, true);
}
/** 长椅：混凝土腿，木条断了几根 */
const bench = (p: Pen, seed: number) => { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { seed, wear: .9 }); for (const e of [-.75, .75]) m.box(e, -.2, 0, .07, .43, .22); m.mat('plain', 'bark', T.old, { seed, wear: 1 }); for (let i = 0; i < 4; i++) if ((seed + i * 3) % 5) m.box(0, .43, -.18 + i * .12, .95, .47, .045); if (p.lod > 2 && seed % 3) for (const y of [.62, .8]) m.box(0, y, .3, .95, y + .1, .025, { bottom: true }); };
/** 儿童乐园：滑梯、秋千、攀爬架、跷跷板 */
function play(p: Pen) {
  const m = p.f(), blue = mx(MC.vaultBlue, MC.rust, .35, .9), red = mx(MC.rust, MC.ceramic, .2, .9), pole = (c: RGB) => m.mat('metal', 'rust', c, { wear: 1 }); pole(blue); for (const e of [-.5, .5]) { m.bar([-5.6, -.2, e], [-5.6, 3.3, e], .09); m.bar([-4.4, -.2, e], [-4.4, 2.2, e], .09); m.bar([-7, -.1, e], [-5.6, 2.1, e], .06); } m.box(-5, 2, 0, .65, 2.08, .55, { bottom: true }); for (let i = 0; i < 6; i++) m.bar([-6.9 + i * .24, .15 + i * .36, -.5], [-6.9 + i * .24, .15 + i * .36, .5], .05); pole(red); const sl = [[-4.4, 2.1], [-2, .5], [-1.2, .35]]; for (let i = 0; i < 2; i++) { const q = [[sl[i][0], sl[i][1], -.32], [sl[i + 1][0], sl[i + 1][1], -.32], [sl[i + 1][0], sl[i + 1][1], .32], [sl[i][0], sl[i][1], .32]]; face(m, q, [0, 1, 0]); face(m, q.map(v => [v[0], v[1] - .04, v[2]]), [0, -1, 0]); for (const e of [-.33, .33]) m.bar([sl[i][0], sl[i][1] + .12, e], [sl[i + 1][0], sl[i + 1][1] + .12, e], .05, .24); }
  pole(blue); for (const s of [1, 5.4]) for (const e of [-1, 1]) m.bar([s, -.2, 4 + e * 1.1], [s, 2.6, 4], .09); m.bar([1, 2.6, 4], [5.4, 2.6, 4], .1); if (p.lod > 1) for (const [s, k] of [[2, 0], [3.2, .3], [4.4, 1]]) { for (const e of [-.22, .22]) m.bar([s + e, 2.6, 4], [s + e * (k === 1 ? .2 : 1), k === 1 ? 1.2 : .55, 4 + k * .4], .025); if (k < 1) m.box(s, .5, 4 + k * .4, .26, .56, .13, { bottom: true }); }
  pole(red); const A = p.lod > 1 ? 8 : 5, d = (i: number, k: number) => { const w = i / A * 6.283, e = k * .52; return [4 + Math.cos(w) * 1.9 * Math.cos(e), Math.sin(e) * 1.9, -3.4 + Math.sin(w) * 1.9 * Math.cos(e)]; }; for (let i = 0; i < A; i++) for (let k = 0; k < 3; k++) { m.bar(d(i, k), d(i, k + 1), .05); if (k) m.bar(d(i, k), d(i + 1, k), .05); } m.mat('plain', 'bark', T.old, { wear: 1 }); m.bar([-3.6, .2, -4], [-.4, 1, -4.2], .22, .06); pole(blue); m.bar([-2, -.2, -4.1], [-2, .55, -4.1], .16);
}
/** 园门：两根方柱，横梁塌下来一头 */
const arch = (p: Pen) => { const m = p.f(); m.mat('plain', 'brick', mx(MC.rust, MC.sand, .35, .8), { wear: 1, green: .3 }); for (const e of [-1, 1]) { m.box(0, -.4, e * 4.6, .7, 4.4 - (e > 0 ? .9 : 0), .7); m.box(0, -.4, e * 8.2, .35, 1.9, 2.8); } m.mat('metal', 'rust', T.iron, { wear: 1 }); for (const y of [0, .7]) m.bar([0, 4.3 + y, -4.6], [.6, 1.5 + y, 4.2], .12); for (let i = 0; i < 7; i++) { const k = i / 6; m.bar([.6 * k, 4.3 - 2.8 * k, -4.6 + 8.8 * k], [.6 * k, 5 - 2.8 * k, -4.6 + 8.8 * k], .07); } };

/** 小公园。(s, t) 是喷泉位置，园门开在 +t 一侧，对着大路。返回几条园路，给别处避让 */
export function garden(S: Site, occ: Occ, s: number, t: number, old: number): P[][] {
  const r = rng(977), at = (l: P[]): P[] => curve(l.map(q => [s + q[0], t + q[1]] as P), 4), pave = mx(MC.concrete, T.grass, .3 + old * .25), lawn = mx(T.grass, MC.olive, .3), paths = [at([[-8, 44], [-3, 30], [2, 18], [0, 9]]), at([[8, -4], [27, -9], [45, 2], [62, -6], [74, -27], [60, -43], [36, -38], [18, -47], [-4, -40], [-10, -22], [-5, -8]]), at([[-8, 2], [-28, 9], [-49, 1], [-66, -14], [-88, -10], [-95, 14], [-78, 30], [-52, 25], [-31, 30], [-8, 33]]), at([[45, 2], [54, 20], [73, 27], [84, 42]]), at([[-49, 1], [-44, -22], [-26, -34], [-10, -30]])];
  for (const [x, z, a, k] of [[-60, 8, 34, 0], [26, -24, 30, 1], [62, 12, 26, 2], [-34, -26, 25, 3], [-90, -30, 18, 4], [20, 28, 17, 5]]) S.spot(s + x, t + z, a, k % 2 ? lawn : mx(lawn, T.dirt, .3), .7, .5, k + 40, .72);
  // 池塘干成一片泥塘，岸边一圈石头，窄的地方有座小桥
  const pond = curve([[33, -26], [44, -30], [56, -24], [58, -14], [47, -9], [40, -15], [29, -12], [22, -18]].map(q => [s + q[0], t + q[1]] as P), 3, true); S.area(pond, mx(T.mud, T.dirt, .25), .94); for (let i = 0; i < 12; i++) S.spot(s + 26 + r() * 30, t - 27 + r() * 15, 1.5 + r() * 3, r() < .5 ? jig(T.mud, .7) : T.grass, .6, .6, i + 7); walk(pond, 1.5, (x, z, a, i) => { if (i % 7 < 5) S.put(x, z, a, 1.2, 2, p => { const m = p.f(), k = .3 + (i * 7 % 5) * .07; m.mat('plain', 'rubble', jig(T.stone, .85 + (i % 4) * .08), { seed: i, wear: .8, green: .4 }); m.box(0, -.3, 0, .55 + k * .5, k * .8, k); }); }); for (let i = 0; i < 9; i++) bushes(S, s + 27 + r() * 28, t - 25 + r() * 13, 1.6 + r() * 2, 12, i + 200, .95, 1.1);
  for (const l of paths) { S.area(band(l, 2.3), T.dirt, .5); S.area(band(l, 1.45), pave, .93); } S.area(Array.from({ length: 26 }, (_, i) => [s + Math.cos(i / 26 * 6.283) * 11.5, t + Math.sin(i / 26 * 6.283) * 11.5] as P), pave, .93); for (let i = 0; i < 90; i++) { const l = paths[i % paths.length], q = l[Math.floor(r() * l.length)]; S.spot(q[0] + (r() - .5) * 3, q[1] + (r() - .5) * 3, .7 + r() * 1.7, r() < .75 ? T.grass : T.mud, .75, .7, i + 11); }
  occ.add(s, t, 9); S.put(s, t, .3, 8, 1, p => dry(p, 6.2)); for (let i = 0; i < 4; i++) bushes(S, s + (r() - .5) * 8, t + (r() - .5) * 8, 1.6, 12, i + 230, .9, .8); occ.add(s + 66, t - 17, 6); S.put(s + 66, t - 17, .4, 6, 1, p => pavilion(p, 2.7)); occ.add(s - 72, t + 8, 9); S.area(Array.from({ length: 18 }, (_, i) => [s - 72 + Math.cos(i / 18 * 6.283) * 10, t + 8 + Math.sin(i / 18 * 6.283) * 8.5] as P), T.bag, .8); S.put(s - 72, t + 8, .5, 9, 1, play); S.put(s - 8, t + 45, 1.571, 9, 1, arch);
  occ.bar(s - 30, t - 42, .1, 9, 5, 1); ruin(S, s - 30, t - 42, 8, 4.2, 1, 'shop', 1977, .1, { keep: .7, wear: 1, green: .6 }); occ.bar(s + 30, t + 18, -.3, 5, 3.4, 1); ruin(S, s + 30, t + 18, 4.2, 2.8, 1, 'house', 1983, -.3, { keep: .8, wear: 1, green: .5 });
  for (const l of paths) { occ.line(l, 1.6); walk(l, 15, (x, z, a, i) => { const e = i % 2 ? 1 : -1; S.put(x - Math.sin(a) * 2.2 * e, z + Math.cos(a) * 2.2 * e, a + (e > 0 ? 0 : Math.PI), 1.4, 2, p => bench(p, i * 3 + Math.round(l[0][0]))); }, 6); }
  return paths;
}
