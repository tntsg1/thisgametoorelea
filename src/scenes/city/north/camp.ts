// 冬柳营地。括号里的数字是章号。
// 原文写到的：战前是森林公园，有护林员小屋和游客区；约七十户、两百人，木屋和窝棚；北门，中间是带水井的空地，一条街通到北门；西北角是厚土墙（206）；
// 匪徒从北面放火，之后人都撤走（206、210）；第 228 章起是巡逻线上的一个点。
// 推测的：其余街巷、各家院子、菜地、南面的旧停车场、巡逻点怎么摆。
import { mix, noise2, rng, smooth } from '../../../shared/noise.ts';
import { RoadCls } from '../plan.ts';
import type { P } from '../poly.ts';
import { car } from '../roads.ts';
import { Occ, Site, T, bushes, booth, cabin, container, crate, crater, fence, fire, flag, hides, jersey, jig, lampPost, laundry, log, logGate, oil, palisade, pile, ring, sandbags, stump, tent, tower, trees, truck, walk, well, woodpile, board, type Era, type Pen } from './kit.ts';
import { CAMP_O } from './polys.ts';
import { mx, C as MC } from '../pal.ts';
import { M } from '../city.ts';

const wall = ring(44, 100, 82, .1, 3), GN = wall.reduce((b, p, i) => p[1] < wall[b][1] ? i : b, 0), GS = wall.reduce((b, p, i) => Math.abs(p[0] - 6) + (p[1] > 0 ? 0 : 999) < Math.abs(wall[b][0] - 6) + (wall[b][1] > 0 ? 0 : 999) ? i : b, 0);
const N0 = wall[GN], S0 = wall[GS], main: P[] = [[N0[0], N0[1] - 4], [N0[0] + 2, -58], [3, -34], [0, -12]], south: P[] = [[1, 22], [5, 46], [S0[0], S0[1] + 4]], west: P[] = [[-15, 6], [-44, 9], [-80, 2]], east: P[] = [[15, 7], [46, 3], [84, 10]];
const loop = ring(36, 70, 57, .12, 5).map(p => [p[0], p[1] + 2] as P), inner = ring(28, 41, 35, .13, 8).map(p => [p[0], p[1] + 4] as P), lanes = [main, south, west, east, [...loop, loop[0]], [...inner, inner[0]]];
/** 206 章的火从北门往南烧：越靠北烧得越重 */
const burnAt = (s: number, t: number) => Math.min(1, Math.max(0, smooth(6, -46, t + noise2(s / 22, t / 22, 74) * 26) * 1.15));

export function camp(ch: number, e: Era) {
  const S = new Site(e, CAMP_O), r = rng(206), burnt = ch >= 206, post = ch >= 228, live = !burnt, occ = new Occ(), bu = (s: number, t: number) => burnt ? burnAt(s, t) : 0, grass = jig(T.grass, .92), path = burnt ? mx(T.dirt, T.char, .12) : T.dirt;
  for (const l of lanes) occ.line(l, 2.6); occ.add(0, 5, 17);
  // 地面：踩实的泥地、院子、草；火烧过的地方发黑
  S.area(wall.map(p => [p[0] * .985, p[1] * .985] as P), mx(T.grass, T.dirt, .42), .8); for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = Math.sqrt(r()); S.spot(Math.cos(a) * d * 92, Math.sin(a) * d * 74, 5 + r() * 9, r() < .5 ? grass : mx(T.dirt, MC.sand, .2), .5, .4, i); }
  S.spot(0, 5, 17.5, path, .95, .16, 4); for (const l of lanes) S.street(l, l === main || l === south ? 2.7 : 1.9, RoadCls.Dirt);
  if (burnt) for (let i = 0; i < 60; i++) { const a = r() * 6.28, d = Math.sqrt(r()), s = Math.cos(a) * d * 104, t = Math.sin(a) * d * 86; if (burnAt(s, t) > .3 + r() * .4) S.spot(s, t, 4 + r() * 9, post ? mx(T.char, T.grass, .45) : jig(T.char, 1.15), post ? .5 : .75, .5, i + 90); }

  // 围墙：西北角是夯土墙，其余是削尖的圆木
  const isMud = (p: P) => p[0] < -30 && p[1] < -14, gap = 3.4; for (let i = 0; i < wall.length; i++) {
    let a = wall[i], b = wall[(i + 1) % wall.length]; const j = (i + 1) % wall.length; const cut = (p: P, q: P): P => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * gap / l, p[1] + (q[1] - p[1]) * gap / l]; }; if (i === GN || i === GS) a = cut(a, b); if (j === GN || j === GS) b = cut(b, a);
    palisade(S, [a, b], isMud(wall[i]) && isMud(wall[j]) ? 3.4 : 3.1, { seed: i * 5, mud: isMud(wall[i]) && isMud(wall[j]), burnt: bu });
  }
  const gateA = Math.atan2(wall[(GN + 1) % 44][1] - wall[(GN + 43) % 44][1], wall[(GN + 1) % 44][0] - wall[(GN + 43) % 44][0]); S.put(N0[0], N0[1], gateA, 5, 1, p => logGate(p, { lit: live, burn: burnt ? 1 : 0 })); S.put(S0[0], S0[1], Math.PI, 5, 1, p => logGate(p, { lit: live || post, open: 1.4 }));
  for (const [s, t, b] of [[N0[0] + 9, N0[1] + 5, burnt], [-93, -2, false], [92, 18, false], [S0[0] - 9, S0[1] - 5, false]] as [number, number, boolean][]) { occ.add(s, t, 3.4); if (!b) S.put(s, t, r() * .4, 4, 1, p => tower(p, { h: 5.6, lit: live, seed: s | 0 })); else S.put(s, t, .3, 4, 1, p => { const m = p.f(); for (const [a, c, h] of [[-1.7, -1.6, 3.2], [1.7, -1.7, 1.4], [-1.6, 1.7, 4.4]]) log(m, [a, -.4, c], [a * .8, h, c * .8], .11, 6, T.char); for (let i = 0; i < 6; i++) log(m, [i - 3, .1 + i * .06, -2], [3 - i * .7, .4, 1.6 + i * .2], .1, 5, T.char, i, false); }); }

  // 空地：水井、告示牌、火塘、长桌
  S.put(2, 4, .4, 3, 2, well); S.put(-9, -5, .2, 2, 2, p => board(p, { w: 1.2, h: .9, lines: 4, seed: 5 })); S.put(-8, 14, 0, 3, 2, p => fire(p, live, true, 3)); S.put(10, 12, 0, 3, 2, p => fire(p, live || post, false, 4));
  S.put(-7, 14, .5, 6, 3, p => { const m = p.f(); for (const t of [-3.2, 3.4]) { m.mat('plain', 'bark', T.plank, { seed: 7, wear: .8 }); m.box(0, .7, t, 1.7, .77, .42, { bottom: true }); for (const s of [-1.4, 1.4]) { log(m, [s, 0, t - .3], [s, .7, t + .3], .05, 5, T.old); log(m, [s, 0, t + .3], [s, .7, t - .3], .05, 5, T.old); } for (const q of [-.85, .85]) log(m, [-1.6, .38, t + q], [1.6, .38, t + q], .13, 7, T.log, 3); } });
  // 护林员小屋：战前留下，石基、门廊、烟囱；公社会堂用原来的游客中心
  occ.add(-24, -3, 9.5); S.put(-24, -3, -1.35, 8, 1, p => cabin(p, { w: 5.6, d: 3.6, h: 3, seed: 21, porch: true, chim: true, roof: 'tile', lit: live || post ? .8 : 0, burn: burnt && !post ? .1 : 0 }));
  occ.add(25, 31, 14); S.bld(25, 31, 11, 6, 4.4, M.House, 'house', 'plaster', mx(MC.canvas, MC.concrete, .5), { roof: 'roof_tile', rtint: mx(MC.rust, MC.graphite, .45), lit: live ? .7 : 0, wear: .9, green: .35 }, .32); S.put(25, 31, .32, 13, 2, p => { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { wear: .8 }); m.box(0, -.3, -8, 8, .35, 2.4); for (let i = 0; i < 3; i++) m.box(0, -.3, -10.6 - i * .35, 2.4, .25 - i * .1, .3); for (let i = 0; i < 6; i++) { m.mat('plain', 'bark', T.old, { wear: .8 }); m.bar([-7.5 + i * 3, .35, -10], [-7.5 + i * 3, 3.2, -10], .2); } m.quad([[-8.6, 4.05, -5.8], [8.6, 4.05, -5.8], [8.6, 3.2, -10.7], [-8.6, 3.2, -10.7]], [0, .98, -.17], [[0, 0], [17, 0], [17, 5], [0, 5]]); m.quad([[-8.6, 4, -5.8], [8.6, 4, -5.8], [8.6, 3.15, -10.7], [-8.6, 3.15, -10.7]], [0, -.98, .17], [[0, 0], [17, 0], [17, 5], [0, 5]], .5); });

  // 沿街巷摆七十户：木屋、板棚、窝棚；院里有菜地、柴堆、晾衣绳
  let n = 0; const front = (s: number, t: number, a: number, W: number, D: number) => [-1, 0, 1].every(i => occ.free(s + Math.cos(a) * i * (W - D * .6), t + Math.sin(a) * i * (W - D * .6), D + .35)), hold = (s: number, t: number, a: number, W: number, D: number) => { for (const i of [-1, 0, 1]) occ.add(s + Math.cos(a) * i * (W - D * .6), t + Math.sin(a) * i * (W - D * .6), D + .35); };
  for (const l of lanes) { walk(l, 2.1, (s0, t0, w) => { for (const sd of [1, -1]) {
    const W = 2.7 + r() * 1.5, D = 2 + r() * .7, off = 3.1 + D + r() * 1.7, s = s0 - Math.sin(w) * off * sd, t = t0 + Math.cos(w) * off * sd, k = r(); if (Math.hypot(s / 98, t / 80) > .95 || !front(s, t, w, W, D)) continue; hold(s, t, w, W, D); const b = bu(s, t), id = ++n, a = (sd > 0 ? w : w + Math.PI) + (r() - .5) * .18, lit = live && r() < .7 ? .55 + r() * .4 : 0; if (post && b > .9 && r() < .22) continue;
    S.put(s, t, a, W + 1.4, 1, p => cabin(p, { w: W, d: D, h: 2.25 + (id % 4) * .12, seed: id, wall: k < .55 ? 'log' : 'plank', roof: k < .3 ? 'plank' : k < .5 ? 'turf' : k < .78 ? 'plank' : 'tin', chim: id % 5 === 0, lit, burn: b }));
    const bs = s - Math.sin(w) * (D + 4) * sd, bt = t + Math.cos(w) * (D + 4) * sd; if (Math.hypot(bs / 98, bt / 80) > .95) continue; const q = r();
    if (q < .4 && occ.take(bs, bt, 2.8)) { const c = Math.cos(w), z = Math.sin(w), qd = (u: number, v: number): P => [bs + c * u - z * v, bt + z * u + c * v]; S.area([qd(-3.4, -2.4), qd(3.4, -2.4), qd(3.4, 2.4), qd(-3.4, 2.4)], burnt ? mx(MC.soil, T.grass, .5) : mx(MC.soil, MC.asphalt, .3), .95, { u: [c, z], s: .8, c: burnt ? mx(T.grass, MC.soil, .3) : mx(MC.olive, MC.straw, .1, 1.1) }); if (live) bushes(S, bs, bt, 2.2, 12, id, .3, .55); fence(S, [qd(-3.7, -2.7), qd(3.7, -2.7), qd(3.7, 2.7), qd(-3.7, 2.7)], { h: .8, seed: id, step: 1.9 }); }
    else if (q < .58 && occ.take(bs, bt, 1.8)) S.put(bs, bt, a + (r() - .5), 3, 2, p => woodpile(p, 2.6, 1.1, id)); else if (q < .7 && occ.take(bs, bt, 2.4)) { if (live) S.put(bs, bt, a + r(), 4, 3, p => laundry(p, 5, id)); } else if (q < .8 && occ.take(bs, bt, 2.6)) S.put(bs, bt, a, 4, 3, p => hides(p, 2, id)); else if (q < .9 && occ.take(bs, bt, 1.4)) S.put(bs, bt, a, 2, 2, p => shed(p, id, bu(bs, bt)));
    if (id % 3 === 0) S.put(s + Math.cos(w) * (W + .8), t + Math.sin(w) * (W + .8), a, 1.5, 3, p => { const m = p.f(); oil(m, 0, 0, id % 2 ? T.blue : T.rust, id); if (id % 2) crate(m, .1, .75, .35, .5, .3, T.plank, 0, id); });
  } }); }
  // 牲口圈、手推车、草垛
  if (occ.take(-52, 40, 8)) { fence(S, [[-59, 34], [-46, 33], [-44, 46], [-58, 47], [-59, 34]], { h: 1.3, rails: 3, seed: 9 }); S.spot(-52, 40, 7, T.mud, .9, .15, 2); S.put(-56, 44, .1, 3, 2, p => cabin(p, { w: 2, d: 1.3, h: 1.7, seed: 77, wall: 'plank', roof: 'tin' })); S.put(-48, 37, 0, 2, 2, p => pile(p, 1.7, 1.5, 'grass', T.hay, 5)); }

  // 南面的旧停车场和游客区：裂开的水泥地、报废车、指示牌
  const lot: P[] = [[-22, 96], [30, 93], [34, 128], [-18, 131]]; S.area(lot, mx(MC.concrete, MC.asphalt, .4), .9); for (let i = 0; i < 14; i++) S.spot(-16 + r() * 44, 97 + r() * 30, 1.5 + r() * 2.5, grass, .8, .5, i + 40); S.street([[S0[0], S0[1] + 4], [6, 95], [8, 132], [14, 170], [18, 205]], 2.8, RoadCls.Dirt);
  for (const [s, t, a] of [[-14, 103, 1.6], [-8.5, 104, 1.5], [20, 100, 1.62], [25.6, 101, 1.5], [-3, 121, .4]]) S.put(s, t, a, 3, 1, p => car(p.m, p.x, p.y, p.z, p.a, rng(s * 7 + t | 0), p.lod, 1)); S.put(-20, 90, .5, 3, 2, p => board(p, { w: 1.7, h: 1.2, c: mx(MC.soil, MC.olive, .3), lines: 5, seed: 12 })); bushes(S, 6, 112, 26, 46, 8, .7);
  S.put(14, 90, .2, 3, 1, p => tower(p, { h: 3.2, seed: 6 }), 1);
  for (const [s, t] of [[-34, 104], [-40, 112], [46, 108]]) S.put(s, t, r() * 3, 3, 3, p => { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { wear: .9, green: .4 }); m.box(0, .68, 0, .9, .78, .45, { bottom: true }); m.box(0, 0, 0, .18, .68, .3); for (const q of [-.85, .85]) m.box(0, 0, q, .8, .44, .18); });
  // 墙外：树桩圈、砍树的空地
  for (let i = 0; i < 130; i++) { const a = r() * 6.283, d = 1.09 + r() * .42, s = Math.cos(a) * 100 * d, t = Math.sin(a) * 82 * d; if (Math.abs(s - 4) < 7 && t > 0 || t > 90 && Math.abs(s - 6) < 32) continue; const q = .16 + r() * .2; S.put(s, t, r() * 6, .6, 3, p => stump(p, q, i)); }
  for (let i = 0; i < 26; i++) { const a = r() * 6.283; bushes(S, Math.cos(a) * 122, Math.sin(a) * 102, 11, 22, i + 60, .55); }
  // 村里留着的老树；北面的被烧死
  const old: [number, number, number][] = []; for (let i = 0; i < 60 && old.length < 15; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .88, s = Math.cos(a) * 100 * d, t = Math.sin(a) * 82 * d; if (!occ.take(s, t, 1.6)) continue; if (bu(s, t) > .4) { const h = 5 + r() * 5; S.put(s, t, r() * 6, 3, 1, p => { const m = p.f(), q = rng(i + 5); log(m, [0, -.4, 0], [q() - .5, h, q() - .5], .2, 7, T.char, i, false); if (p.lod > 1) for (let k = 0; k < 7; k++) { const y = h * (.35 + q() * .6), w = q() * 6.28, l = 1 + q() * 1.8; log(m, [0, y, 0], [Math.cos(w) * l, y + l * .6, Math.sin(w) * l], .06, 5, T.char, k, false); } }); } else old.push([s, t, 7 + r() * 5]); } trees(S, old, 3);

  if (burnt) { for (const [s, t, R, i] of [[N0[0] - 12, -62, 2.4, 1], [N0[0] + 22, -56, 1.9, 2], [-16, -50, 2.2, 3], [12, -88, 2.6, 4]]) crater(S, s, t, R, i, post ? .15 : .9); for (let i = 0; i < 34; i++) { const s = (r() - .5) * 150, t = -72 + r() * 60; if (Math.hypot(s / 96, t / 78) < .95 && burnAt(s, t) > .4) S.put(s, t, r() * 6, 2, 2, p => { const m = p.f(), q = rng(i + 31); for (let k = 0; k < 6; k++) { const a = q() * 6.28; log(m, [q() - .5, .08 + q() * .1, q() - .5], [Math.cos(a) * 1.8, .1 + q() * .5, Math.sin(a) * 1.8], .07 + q() * .06, 5, T.char, k, false); } }); } }
  if (!post) return;
  // 巡逻点（228）：借护林员小屋，外加板房、岗楼、沙袋、帐篷、电台天线
  for (let i = 0; i < 40; i++) { const a = r() * 6.28, d = Math.sqrt(r()); bushes(S, Math.cos(a) * d * 90, Math.sin(a) * d * 72, 5, 16, i + 200, .65); }
  S.put(13.5, -7, .2, 4, 1, p => tower(p, { h: 8.4, steel: true, lit: true, seed: 4 })); S.put(-11, 20, -.25, 4, 1, p => container(p, { c: mx(MC.olive, MC.concrete, .3), office: true, lit: true, seed: 6 })); S.put(-3, -7.5, 0, 3, 2, p => flag(p, 9, T.blue, T.white)); S.put(3, 17.5, .1, 4, 1, p => tent(p, { lit: 1, seed: 3 })); S.put(11, 19, .16, 4, 1, p => tent(p, { lit: 1, seed: 8 }));
  S.put(0, -14, 0, 7, 2, p => { sandbags(p, [[-6.4, 1.8], [-5.8, 0], [-2.6, 0]], 6, 1); sandbags(p, [[2.6, 0], [5.8, 0], [6.4, 1.8]], 6, 2); }); S.put(-17, 11, 1.57, 4, 2, p => sandbags(p, [[-3, 0], [3, 0]], 5, 3)); S.put(N0[0], N0[1] - 7, 0, 7, 2, p => jersey(p.at(-3.6, 0), 2, 3)); S.put(N0[0] + 4.8, N0[1] - 6, .1, 4, 2, p => jersey(p, 2, 5)); S.put(16, 5, 1.9, 5, 1, p => truck(p, { load: 'crates', seed: 2 }));
  S.put(-13, 24.5, .1, 4, 2, p => { const m = p.f(); m.mat('plain', 'corrugated', T.olive, { wear: .5 }); m.box(0, .15, 0, 1.1, 1.25, .55); m.mat('metal', 'rust', T.iron); for (let i = 0; i < 6; i++) m.box(-.7 + i * .28, .4, -.56, .03, 1, .02); m.tube(.8, 1.25, 0, .06, 2, .06, 7); for (let i = 0; i < 4; i++) oil(m, 2 + (i % 2) * .65, -.3 + (i > 1 ? .65 : 0), i % 2 ? T.olive : T.rust, i); });
  S.put(-28, 5, 0, 3, 1, p => { const m = p.f(); m.mat('metal', 'rust', T.steel, { wear: .4 }); for (let i = 0; i < 3; i++) m.bar([Math.cos(i * 2.09) * .32, 0, Math.sin(i * 2.09) * .32], [Math.cos(i * 2.09) * .12, 15, Math.sin(i * 2.09) * .12], .05); if (p.lod > 1) for (let y = .8; y < 15; y += .8) for (let i = 0; i < 3; i++) { const k = mix(.32, .12, y / 15), a = i * 2.09, b = a + 2.09; m.bar([Math.cos(a) * k, y, Math.sin(a) * k], [Math.cos(b) * k, y + .4, Math.sin(b) * k], .02); } m.tube(0, 15, 0, .025, 18.5, .012, 5); if (p.lod > 2) for (let i = 0; i < 3; i++) m.bar([Math.cos(i * 2.09) * 6, 0, Math.sin(i * 2.09) * 6], [0, 13, 0], .018); m.mat('lamp', 'concrete', [1, .2, .12], { lit: .8 }); m.box(0, 15, 0, .08, 15.16, .08); });
  for (const [s, t, a] of [[-15, -4, .8], [15, 14, 3.6], [1, 24, 4.6], [N0[0] - 5, N0[1] + 5, 1.2]]) S.put(s, t, a, 3, 1, p => lampPost(p, 5.5, true, true)); S.put(S0[0] + 6, S0[1] + 8, 0, 3, 1, p => booth(p, { c: mx(MC.olive, MC.concrete, .4), lit: true, seed: 2 }));
}
const shed = (p: Pen, id: number, burn: number) => { const m = p.f(), h = burn > .5 ? 1 : 2.1; m.mat('plain', 'bark', burn > .3 ? T.char : jig(T.old, .9 + (id % 5) * .05), { seed: id, wear: .8, soot: burn }); m.box(0, 0, 0, .75, h, .7); m.box(0, h, 0, .9, h + .07, .9, { bottom: true }); if (burn < .3) { m.mat('plain', 'bark', T.dark); m.box(.1, .15, -.705, .33, 1.85, .012); m.mat('plain', 'bark', T.plank, { seed: id + 1 }); m.box(-.3, .15, -.9, .03, 1.85, .22); } };
