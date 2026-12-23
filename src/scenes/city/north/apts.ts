// 湿地公园北门外的公寓区。括号里的数字是章号。
// 原文写到的：北部的公寓区和联排楼，早期玩家在这里拾荒、打猎（48、55、57、65）；小区里看得见破败的塔式温室，住户大概在塔的内侧种菜，既是菜场又是花园（55）。
// 推测的：楼的排法、层数、中央花园、院墙、活动场。没有人住，没有灯。
import { rng } from '../../../shared/noise.ts';
import { C as MC, mx } from '../pal.ts';
import { M, type RGB } from '../city.ts';
import type { P } from '../poly.ts';
import { RoadCls } from '../plan.ts';
import { car } from '../roads.ts';
import { cart } from '../life.ts';
import { creekD } from '../terrain.ts';
import { APTS_O } from './polys.ts';
import { barrow, booth, bushes, crate, face, jig, junk, log, rod, rubble, ruin, sandbags, Site, T, trees, type Era, type Pen } from './kit.ts';

const wall: RGB = mx(MC.ceramic, MC.concrete, .5, .92), brickC: RGB = mx(MC.rust, MC.concrete, .42), paveC: RGB = mx(MC.concrete, MC.sand, .3, .95);
const TAU = Math.PI * 2;

/** 小区中央的花园：干了的圆水池、一圈花池、半圆的廊架和长椅，全长满了草。塔式温室只有 76 号街口那一座，见 st76.ts */
function garden(p: Pen) {
  const m = p.f(), n = p.lod > 2 ? 32 : 16, C = (R: number, a: number, y: number) => [Math.cos(a) * R, y, Math.sin(a) * R], ringW = (a0: number, a1: number, r0: number, r1: number, y0: number, y1: number, k: number) => { for (let i = 0; i < k; i++) { const a = a0 + (a1 - a0) * i / k, b = a0 + (a1 - a0) * (i + 1) / k, c = Math.cos((a + b) / 2), d = Math.sin((a + b) / 2); face(m, [C(r1, a, y0), C(r1, b, y0), C(r1, b, y1), C(r1, a, y1)], [c, 0, d]); face(m, [C(r0, a, y0), C(r0, b, y0), C(r0, b, y1), C(r0, a, y1)], [-c, 0, -d]); face(m, [C(r0, a, y1), C(r1, a, y1), C(r1, b, y1), C(r0, b, y1)], [0, 1, 0]); } for (const [a, e] of [[a0, -1], [a1, 1]]) face(m, [C(r0, a, y0), C(r1, a, y0), C(r1, a, y1), C(r0, a, y1)], [-Math.sin(a) * e, 0, Math.cos(a) * e]); }, st = { seed: 55, wear: .95, green: .35 };
  m.mat('plain', 'concrete_worn', T.conc, st); ringW(0, TAU, 6.6, 7.3, -.3, .55, n); m.mat('plain', 'mud', jig(T.mud, .85), { green: .5 }); m.cap(Array.from({ length: n }, (_, i): P => [Math.cos(i / n * TAU) * 6.7, Math.sin(i / n * TAU) * 6.7]), .08); m.mat('plain', 'concrete_worn', T.conc, st); m.tube(0, -.2, 0, 1.3, .9, 1, 12); m.tube(0, .9, 0, .35, 2.1, .28, 8); m.tube(0, 2.1, 0, .5, 2.35, 1.5, 12);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .12; m.mat('plain', 'brick', brickC, { ...st, seed: i }); ringW(a, a + .8, 10.4, 13.6, -.3, .5, p.lod > 1 ? 6 : 2); m.mat('plain', 'dirt', T.dirt, { green: .6 }); for (let k = 0; k < 4; k++) face(m, [C(10.6, a + .02 + k * .19, .46), C(13.4, a + .02 + k * .19, .46), C(13.4, a + .21 + k * .19, .46), C(10.6, a + .21 + k * .19, .46)], [0, 1, 0]); }
  // 廊架：北面半圈，塌了三跨
  for (let i = 0; i <= 14; i++) { const a = Math.PI + .3 + i * .18, down = i > 8 && i < 12; m.mat('plain', 'concrete_worn', wall, { ...st, seed: i }); for (const R of [17.6, 20.4]) { const [s, , t] = C(R, a, 0); m.box(s, -.3, t, .16, down ? .8 : 2.9, .16); } if (!down) { const u = C(17, a, 2.95), v = C(21, a, 2.95); m.bar(u, v, .16, .24); if (i < 14 && i !== 8) for (const R of [17.6, 20.4]) m.bar(C(R, a, 2.8), C(R, a + .18, 2.8), .18, .22); } else if (p.lod > 1) m.bar(C(17.4, a, .1), C(20.8, a + .1, 1), .16, .22); }
  if (p.lod < 2) return; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .55, [s, , t] = C(15.2, a, 0), q = p.at(s, t, a + Math.PI / 2).f(); q.mat('plain', 'concrete_worn', T.conc, { seed: i, wear: .9 }); for (const e of [-.7, .7]) q.box(e, -.1, 0, .1, .42, .22); if (i % 3 === 1) continue; q.mat('plain', 'bark', T.old, { seed: i, wear: 1 }); for (const e of [-.15, .05, .2]) q.box(0, .42, e, .95, .47, .07, { bottom: true }); } m.frame(p.x, p.y, p.z, Math.cos(p.a), Math.sin(p.a));
}
/** 塌了的一户：两边是邻居的山墙，中间剩楼板茬、露出来的楼梯和一堆瓦砾 */
function gap(p: Pen, seed: number) {
  const m = p.f(), r = rng(seed * 11 + 3); m.mat('plain', 'plaster', jig(mx(MC.vaultBlue, MC.ceramic, .7), .85), { seed, wear: .9 }); m.box(0, -.5, 5.2, 3.4, 7 + r(), .14); for (const y of [2.9, 5.7]) { const d = 1.2 + r() * 2.6; m.mat('plain', 'concrete_worn', T.conc, { seed: seed + y, wear: .9 }); m.box(0, y - .22, 5 - d, 3.4, y, d, { bottom: true }); if (p.lod > 2) { m.mat('plain', 'rust', T.rust, { wear: 1 }); for (let s = -3; s <= 3; s += .7) rod(m, [s, y - .1, 5 - 2 * d], [s + (r() - .5) * .3, y - .5 - r() * .5, 4.5 - 2 * d - r() * .7], .03); } }
  if (p.lod > 1) { m.mat('plain', 'concrete_worn', T.conc, { seed, wear: .8 }); for (let i = 0; i < 10; i++) m.box(2.7, .1 + i * .28, 1.2 + i * .28, .6, .4 + i * .28, .15, { bottom: true }); junk(p.at(-.6, -2.2), 3, seed); }
}
/** 联排楼一户门前：台阶、门廊、花池、信箱、矮墙 */
function porch(p: Pen, seed: number, L: number) {
  const m = p.f(), r = rng(seed * 7 + 1), g = seed % 2 ? 1 : -1; m.mat('plain', 'concrete_worn', T.conc, { seed, wear: .8, green: .2 }); for (let i = 0; i < 3; i++) m.box(g * 1.6, -.3, -.35 - i * .32, .95, .48 - i * .16, .17); m.mat('plain', 'plaster', jig(wall, .95), { seed, wear: .8 }); for (const s of [-.95, .95]) m.bar([g * 1.6 + s, 0, -1.3], [g * 1.6 + s, 2.6, -1.3], .16); m.mat('plain', 'concrete_worn', T.conc, { seed }); m.box(g * 1.6, 2.6, -.72, 1.2, 2.78, .75, { bottom: true });
  m.mat('plain', 'corrugated', r() < .5 ? mx(MC.alloy, MC.ceramic, .4) : mx(MC.rust, MC.canvas, .3), { seed, wear: .9 }); const o = r() < .4 ? .9 : 0; m.box(-g * 1.5, o, -.04, 1.3, 2.3, .04, { bottom: true }); m.mat('plain', 'concrete', T.dark); if (o) m.box(-g * 1.5, 0, -.02, 1.3, o, .02);
  if (p.lod < 2) return; m.mat('plain', 'brick', brickC, { seed, wear: .9, green: .25 }); if (r() < .75) m.box(g * 2.2, -.3, -L, 1.25, .75, .12); if (r() < .5) m.box(3.46, -.3, -L / 2 - .6, .1, .7, L / 2 - .7); m.mat('metal', 'rust', T.olive, { seed, wear: .9 }); m.bar([g * .5, 0, -L], [g * .5 + (r() - .5) * .3, 1.05, -L], .06); m.box(g * .5, 1, -L, .14, 1.26, .2, { bottom: true });
}
/** 儿童活动场：滑梯、秋千、攀爬架 */
function play(p: Pen) {
  const m = p.f(); m.mat('metal', 'rust', mx(MC.hazard, MC.rust, .5), { wear: 1 }); for (const s of [-3, 3]) for (const e of [1, -1]) m.bar([s, 0, e * 1.1], [s, 2.7, 0], .09); m.bar([-3, 2.7, 0], [3, 2.7, 0], .1); if (p.lod > 1) { m.mat('metal', 'rust', T.iron); for (const [s, k] of [[-1.6, .1], [.1, 0], [1.8, -.7]]) { for (const e of [-.22, .22]) rod(m, [s + e, 2.7, 0], [s + e, k < -.5 && e > 0 ? 1.4 : .5, k], .025); m.mat('plain', 'bark', T.plank); if (k > -.5) m.box(s, .46, k, .27, .5, .1, { bottom: true }); m.mat('metal', 'rust', T.iron); } }
  const q = p.at(7, 2, .5).f(); q.mat('metal', 'rust', mx(MC.vaultBlue, MC.rust, .35, 1.1), { wear: .9 }); for (const s of [-.4, .4]) { q.bar([s, 0, -1.2], [s, 2.1, 0], .08); q.bar([s, 0, .9], [s, 2.9, .9], .07); } for (let y = .35; y < 2; y += .35) q.bar([-.4, y, -1.2 + y * .57], [.4, y, -1.2 + y * .57], .05); q.box(0, 2.1, .45, .45, 2.16, .5, { bottom: true }); for (const f of [1, -1]) q.quad([[-.36, 2.16, .95], [.36, 2.16, .95], [.36, .35, 4.2], [-.36, .35, 4.2]].map(v => [v[0], v[1] + f * .015, v[2]]), [0, .87 * f, .48 * f], [[0, 0], [.7, 0], [.7, 3.7], [0, 3.7]]);
  const g = p.at(-1, 8).f(); g.mat('metal', 'rust', mx(MC.straw, MC.rust, .4), { wear: 1 }); const D = (i: number, j: number) => { const b = j * .42, a = i / 8 * TAU; return [Math.cos(a) * Math.cos(b) * 2.1, Math.sin(b) * 2.1, Math.sin(a) * Math.cos(b) * 2.1]; }; for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { g.bar(D(i, j), D(i, j + 1), .05); if (j) g.bar(D(i, j), D(i + 1, j), .05); }
}

/** 公寓区。S 坐标：正东、正南，原点在中央花园 */
export function apts(ch: number, e: Era) {
  const S = new Site(e, APTS_O, 0), r = rng(5548), street = (p: P[], hw: number, cls: RoadCls = RoadCls.Lane) => S.street(p, hw, cls, { ruin: .85 });
  // 路：西门进来，绕中央花园一圈，南北两条支路，联排楼之间的巷子
  street([[-243, 18], [-190, 20], [-60, 16], [-24, 12]], 4.4, RoadCls.St); street(Array.from({ length: 25 }, (_, i): P => [Math.cos(i / 24 * TAU) * 27, Math.sin(i / 24 * TAU) * 27]), 3.4); street([[0, 27], [2, 90], [0, 180], [-2, 262]], 3.4); street([[-150, 20], [-152, 120], [-150, 262], [-2, 262], [160, 258], [168, 120], [160, 14], [27, 4]], 3.2); street([[-2, -27], [-4, -80], [6, -210], [10, -352]], 3.4);
  for (const t of [-104, -178, -252, -326]) street([[-132, t], [4, t], [162, t]], 2.8); street([[162, -326], [164, -178], [162, -60], [160, 14]], 2.8);
  // 中央花园和环形广场
  S.area(Array.from({ length: 28 }, (_, i): P => [Math.cos(i / 28 * TAU) * 24.5, Math.sin(i / 28 * TAU) * 24.5]), paveC, .92); S.put(0, 0, .13, 22, 0, garden); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .65; bushes(S, Math.cos(a) * 12, Math.sin(a) * 12, 2.6, 16, i, .6, 1); } bushes(S, 0, 0, 6, 26, 9, .9, .9); trees(S, [[12, 1.6, 9], [-6, 10.4, 7], [-11, -5, 11], [5, -11, 8]], 55);
  // 板楼六栋：六到十一层，单元门朝北，一栋塌了半边
  const slabs: [number, number, number, number, object][] = [[-82, 78, 11, 1, {}], [84, 80, 9, 2, { keep: .82 }], [-80, 148, 7, 3, {}], [86, 150, 11, 4, { keep: .46, green: .5 }], [-78, 218, 6, 5, {}], [82, 216, 8, 6, { keep: .93 }]];
  slabs.forEach(([s, t, fl, k, o]) => { ruin(S, s, t, 33, 6.8, fl, 'flat', 550 + k, 0, { lean: 0, ...o }); S.area([[s - 36, t - 14], [s + 36, t - 14], [s + 36, t + 13], [s - 36, t + 13]], mx(MC.concrete, MC.olive, .35, .85), .6); for (const u of [-22, 0, 22]) S.put(s + u, t - 6.8, 0, 4, 1, p => { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { seed: u, wear: .9, green: .2 }); m.box(0, 2.7, -1.1, 1.8, 2.9, 1.1, { bottom: true }); for (const q of [-1.6, 1.6]) m.bar([q, 0, -2], [q, 2.7, -2], .18); m.box(0, -.3, -1.2, 1.7, .22, 1.2); m.mat('plain', 'concrete', T.dark); m.box(0, .22, -.02, .75, 2.4, .03); if (p.lod > 1 && u) junk(p.at(3.4, -1.6), 1.2, k * 5 + u); }); if (k === 4) { rubble(S, s + 25, t - 11, 9, 5, 3, 71); rubble(S, s + 16, t + 12, 11, 5, 2.4, 72); } });
  // 联排楼：八排，两排共用一条巷子，每排四段；有的塌了，有的屋顶穿了
  let id = 0; for (let i = 0; i < 8; i++) for (const [c, n] of [[-96, 8], [-36, 6], [44, 7], [112, 9]]) for (let k = 0; k < n; k++) { const s = c + (k - (n - 1) / 2) * 7.1, sd = 900 + id++, q = r(), z = [-104, -178, -252, -326][i >> 1] + (i % 2 ? -17.5 : 17.5), dir = i % 2 ? Math.PI : 0; /* 门朝巷子 */
      if (q < .13) { S.put(s, z, dir, 8, 1, p => gap(p, sd)); S.spot(s, z + (i % 2 ? 7 : -7), 5, jig(T.mud, .9), .6, .3, sd); } else S.bld(s, z, 3.52, 5.4, 8.1 + (sd % 3) * .35, M.House, 'house', k % 3 === 1 ? 'brick' : 'plaster', jig(k % 3 === 1 ? brickC : [wall, mx(MC.canvas, MC.ceramic, .5), mx(MC.concrete, MC.vaultBlue, .15)][sd % 3], .82 + r() * .2), { roof: 'roof_tile', rtint: mx(MC.graphite, MC.rust, .25 + r() * .35), wear: .8 + r() * .2, green: .2 + r() * .45, soot: r() < .15 ? .7 : .1, keep: r() < .2 ? .74 : 1, lit: 0 }, dir);
      if (q >= .13) S.put(s, z + (i % 2 ? 5.4 : -5.4), dir, 7, 1, p => porch(p, sd, 7.4)); if (q > .82) S.put(s, z + (i % 2 ? 13.4 : -13.4), 0, 3, 1, p => car(p.m, p.x, p.y, p.z, 1.57 + (r_(sd) - .5) * .3, rng(sd), p.lod)); if (q > .4 && q < .7) bushes(S, s, z + (i % 2 ? 9 : -9), 2.6, 7, sd, .4, .9); if (q > .3 && q < .55) bushes(S, s, z + (i % 2 ? -9 : 9), 3, 8, sd + 3, .4, 1); }
  // 大门、门卫亭、停车场、活动场、自行车棚
  S.put(-226, 18, 0, 9, 1, p => { const m = p.f(); m.mat('plain', 'brick', brickC, { wear: .9, green: .3 }); for (const e of [-1, 1]) m.box(0, -.5, e * 7.4, .7, e > 0 ? 4.6 : 2.4, .7); for (const [a, b] of [[8.1, 32], [-32, -8.1]]) for (let t = a; t < b - 2; t += 5.6) { if ((t * 7 | 0) % 4 === 1) continue; m.mat('plain', 'brick', brickC, { seed: t & 255, wear: .9, green: .35 }); m.box(0, -.5, t + 2.6, .13, .55, 2.6); m.mat('metal', 'rust', T.iron, { wear: 1 }); m.bar([0, 1.9, t], [0, 1.9, t + 5.2], .05); for (let k = 0; k <= (p.lod > 2 ? 14 : 5); k++) rod(m, [0, .5, t + k * 5.2 / (p.lod > 2 ? 14 : 5)], [0, 2.1, t + k * 5.2 / (p.lod > 2 ? 14 : 5)], .03); } m.mat('metal', 'rust', mx(MC.alloy, MC.rust, .4), { wear: 1 }); m.bar([0, 4.4, 7.4], [1.8, .4, -5], .22); m.bar([.6, 4.2, 7.4], [2.4, .3, -4.6], .16); });
  S.put(-216, 5, 0, 3, 1, p => booth(p, { c: mx(MC.alloy, MC.vaultBlue, .2), seed: 8 })); S.area([[-138, 36], [-122, 36], [-122, 112], [-138, 112]], mx(MC.asphalt, MC.olive, .2), .85); for (let i = 0; i < 17; i++) { if (i % 5 === 3) continue; S.put(-130, 40 + i * 4.2, 0, 3, 1, p => car(p.m, p.x, p.y, p.z, (i * 37 % 5 - 2) * .05, rng(i + 41), p.lod)); }
  S.spot(-30, 116, 13, mx(MC.sand, MC.olive, .3), .7, .2, 3); S.put(-34, 112, .2, 12, 2, play); S.area([[-20, 40], [22, 40], [20, 250], [-18, 250]], mx(MC.olive, MC.sand, .22, .8), .5);
  S.put(38, 116, 1.5708, 9, 1, p => { const m = p.f(); m.mat('metal', 'rust', mx(MC.alloy, MC.rust, .4), { wear: 1 }); for (let s = -8; s <= 8; s += 4) { m.bar([s, 0, 1], [s, 2.4, 1], .09); m.bar([s, 2.4, 1], [s, 2.15, -1.2], .07); } m.mat('plain', 'corrugated', mx(MC.vaultBlue, MC.alloy, .5), { wear: 1 }); for (const s of [-6, -2, 6]) for (const f of [1, -1]) m.quad([[s - 2, 2.46 + f * .01, 1.2], [s + 2, 2.46 + f * .01, 1.2], [s + 2, 2.18 + f * .01, -1.4], [s - 2, 2.18 + f * .01, -1.4]], [0, f, .1], [[0, 0], [4, 0], [4, 2.6], [0, 2.6]]); });
  // 拾荒的人留下的：门口挑出来的一堆、手推车、空弹壳一样扔着的箱子、临时掩体
  if (ch >= 48) { S.put(-204, 28, .4, 5, 2, p => { junk(p, 2.6, 48); cart(p.at(4.4, .6, .6), 3); barrow(p.at(3, -2.4, 2), 5); for (let i = 0; i < 4; i++) crate(p.at(-3.4, i * 1.1 - 1.6, .1 * i).f(), 0, 0, .45, .5, .4, T.plank, 0, i); }); S.put(-30, -40, .7, 4, 2, p => { sandbags(p, [[-2.4, 0], [0, .5], [2.4, 0]], 4, 9); junk(p.at(0, 2.4), 1.4, 50); }); S.put(-52, -96, 0, 3, 2, p => { const m = p.f(); log(m, [-1.6, .2, 0], [1.6, .2, 0], .18, 8); junk(p.at(0, 1.6), 1, 51); }); }
  // 院子里长起来的树和灌木
  const tr: [number, number, number][] = []; for (let i = 0; i < 74; i++) { const s = -190 + r() * 370, t = 34 + r() * 300; if (slabs.some(q => Math.abs(q[0] - s) < 38 && Math.abs(q[1] - t) < 13) || Math.abs(s) < 7 || Math.abs(s + 150) < 7 || Math.abs(s - 164) < 8 || Math.abs(t - 260) < 7 || s < -120 && s > -140 && t < 115 || Math.hypot(s + 32, t - 116) < 14 || creekD(...S.w(s, t)) < 4) continue; tr.push([s, t, 6 + r() * 7]); } trees(S, tr, 55); for (let i = 0; i < 26; i++) { const s = -118 + r() * 236, t = 40 + r() * 208; if (slabs.some(q => Math.abs(q[0] - s) < 40 && Math.abs(q[1] - t) < 11)) continue; bushes(S, s, t, 6, 16, i + 300, .5, 1); }
}
const r_ = (k: number) => rng(k)();
