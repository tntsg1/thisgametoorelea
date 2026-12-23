// 开拓者号停驻地北边的废弃城镇，和镇里的社区医院。括号里的数字是章号。
// 原文写到的：镇子像城乡结合部，独栋房子多、高楼少，比菱湖公园一带稀（144）；医院离城区入口约 800 米，路太烂，卡车开不进去，拆下来的零件靠手推车运到停在入口的重卡上（142、144）；
// 一层地板积了厚灰，被人搜刮过不止一次；地下一层是停车场，停着约两千辆保存较好的旧车（142、144）；拆车用公司发的切割机和手动液压机，重卡旁边再压成一米见方的方块（143、144）。
// 推测的：镇子和医院的准确位置、街道走向、医院的样子、车库坡道、压机和方块堆放的位置。
import { noise2, rng } from '../../../shared/noise.ts';
import { M } from '../city.ts';
import { C as MC, mx } from '../pal.ts';
import { RoadCls } from '../plan.ts';
import { inside, type P } from '../poly.ts';
import { car } from '../roads.ts';
import { Occ, Site, T, barrow, bushes, container, crate, face, fence, jig, junk, lampPost, rubble, ruin, trees, truck, type Era, type Pen } from './kit.ts';
import { TOWN_O, TOWN_RAMP as RP, townRamp } from './polys.ts';
import { plaque } from './sign.ts';

const WALL = mx(MC.ceramic, MC.sand, .3, .95), RED = T.red, seam = mx(MC.concrete, MC.asphalt, .4);
/** 一米见方的金属块：压扁的车门、引擎盖一层层叠在一起 */
function cube(p: Pen, s: number, y: number, t: number, a: number, i: number) {
  const m = p.f(), c = Math.cos(a), d = Math.sin(a), n = p.lod > 2 ? 5 : 1; for (let k = 0; k < n; k++) { m.mat('metal', 'rust', [T.steel, mx(MC.rust, MC.alloy, .4), mx(MC.vaultBlue, MC.alloy, .5), mx(MC.canvas, MC.alloy, .4), T.iron][(i * 3 + k) % 5], { seed: i * 7 + k, wear: .8 }); m.frameBox(s, y + k / n, t, c, d, .5 - (k % 2) * .03, 1 / n, .5 - ((k + i) % 2) * .03); }
}
/** 推车上码着车门和引擎盖 */
function load(p: Pen, i: number) { const m = p.f(); m.mat('metal', 'rust', T.steel, { wear: .7 }); m.box(0, .5, 0, 1.1, .56, .6, { bottom: true }); for (const e of [-.68, .68]) { m.mat('plain', 'asphalt', T.tire); m.limb([[-.3, .34, e - .05], [-.3, .34, e + .05]], [.34, .34], p.lod > 2 ? 14 : 7, true); } m.mat('metal', 'rust', T.steel); for (const e of [-.5, .5]) m.bar([1.1, .54, e], [1.9, .95, e], .05); m.bar([1.9, .95, -.5], [1.9, .95, .5], .05); for (let k = 0; k < 6; k++) { m.mat('plain', 'rust', [T.rust, mx(MC.vaultBlue, MC.alloy, .4), mx(MC.canvas, MC.rust, .3), T.olive][(k + i) % 4], { seed: i + k, wear: .8 }); m.frameBox(-.1 + (k % 3) * .08, .58 + k * .11, (k % 2) * .06, Math.cos(k * .7), Math.sin(k * .7), .8, .09, .45); } }
/** 手动液压机：四根立柱、上横梁、油缸、压板 */
function press(p: Pen, H: number, seed: number) { const m = p.f(), n = p.lod > 2 ? 14 : 7; m.mat('metal', 'rust', mx(MC.hazard, MC.alloy, .35), { seed, wear: .5 }); m.box(0, 0, 0, .85, .35, .85); m.box(0, H, 0, .85, H + .4, .85, { bottom: true }); m.mat('metal', 'concrete', T.steel); for (const a of [-1, 1]) for (const b of [-1, 1]) m.tube(a * .7, .35, b * .7, .07, H, .07, 7, false); m.tube(0, H - .8, 0, .22, H + .9, .22, n); m.box(0, H - .95, 0, .6, H - .8, .6, { bottom: true }); m.mat('plain', 'rust', T.dark); m.box(1.15, .1, 0, .2, .9, .3); m.bar([1.15, .9, 0], [1.7, 1.5, 0], .05); }
/** 病床架、药柜：翻出来扔在门口 */
function bed(p: Pen) { const m = p.f(); m.mat('metal', 'rust', mx(MC.canvas, MC.rust, .3), { wear: 1 }); for (const e of [-.42, .42]) { m.bar([-.95, .5, e], [.95, .5, e], .04); for (const s of [-.95, .95]) m.bar([s, 0, e], [s, .95, e], .04); } for (const s of [-.95, .95]) m.bar([s, .9, -.42], [s, .9, .42], .04); m.mat('plain', 'plaster', mx(MC.canvas, MC.soil, .35), { wear: 1 }); m.box(0, .5, 0, .9, .62, .4, { bottom: true }); }

export function town(ch: number, e: Era) {
  const S = new Site(e, TOWN_O), r = rng(142), work = ch >= 142 && ch < 164, stripped = ch >= 142, occ = new Occ(), roads: [P[], number][] = [[[[-306, 2], [-130, 0], [40, 3], [210, -2], [380, 0], [505, 4]], 6], [[[-306, -112], [40, -108], [402, -112]], 4.5], [[[-306, 108], [40, 112], [505, 108]], 4.5], [[[-130, -200], [-132, 0], [-128, 200]], 4.5], [[[40, -200], [42, 0], [38, 200]], 4.5], [[[212, -200], [210, 0], [214, 200]], 4.5], [[[378, -198], [380, 0], [384, 200]], 4.5]];
  for (const [p, hw] of roads) { S.street(p, hw, RoadCls.St, { ruin: .85 }); occ.line(p, hw + 1.6); }
  // 镇子的边不是一刀切齐的：沿场地边往里退零到五十米，医院和东头路口不退
  const core: P[] = [[-300, -200], [366, -200], [560, 200], [-300, 200]], rim: P[] = []; for (let i = 0; i < 4; i++) { const a = core[i], b = core[(i + 1) % 4], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 22); for (let k = 0; k < n; k++) { const s = a[0] + (b[0] - a[0]) * k / n, t = a[1] + (b[1] - a[1]) * k / n, d = Math.hypot(s - 110, t) || 1, q = (i === 3 && t < 20 || i === 1 && Math.abs(t) < 40 ? 4 : 6 + 52 * Math.max(0, .5 + .9 * noise2(s * .016, t * .016, 144))); rim.push([s - (s - 110) / d * q, t - t / d * q]); } }
  S.area(rim, mx(MC.soil, T.grass, .7), .38); for (let i = 0; i < 230; i++) { const s = -292 + r() * 800, t = -192 + r() * 384; if (!inside(rim, s, t)) continue; S.spot(s, t, 4 + r() * 14, r() < .6 ? jig(T.grass, .8 + r() * .3) : r() < .5 ? mx(MC.concrete, MC.soil, .4) : T.dirt, .6, .5, i + 142); }

  // ───── 社区医院 ─────
  const yard: P[] = [[-292, -56], [-140, -56], [-140, -9], [-292, -9]]; S.area(yard, mx(MC.concrete, MC.sand, .25, .9), .92); for (let i = 0; i < 26; i++) S.spot(-286 + r() * 140, -52 + r() * 40, 1.5 + r() * 4, r() < .5 ? jig(T.grass, .85) : seam, .6, .5, i + 700);
  occ.add(-278, -30, 24); occ.add(-250, -62, 24); occ.add(-215, -60, 24); occ.add(-180, -60, 24); occ.add(-160, -34, 22); occ.add(-240, -30, 30); occ.add(-205, -30, 24);
  ruin(S, -212, -66, 44, 9, 4, 'office', 1421, 0, { mat: 'plaster', tint: WALL, keep: .96, lit: 0, wear: 1, green: .35, lean: 0, h: 15.4 }); ruin(S, -160, -36, 21, 8, 2, 'office', 1422, Math.PI / 2, { mat: 'plaster', tint: jig(WALL, .94), keep: .86, lit: 0, wear: 1, green: .4, lean: 0, h: 7.8 });
  S.put(-204, -57, 0, 40, 1, p => { const m = p.f(), st = { seed: 142, wear: 1, green: .2 }; // 门厅、雨棚、楼顶字牌、十字
    m.mat('plain', 'concrete_worn', T.conc, st); m.box(0, 3.3, 3.6, 8.4, 3.7, 3.8, { bottom: true }); for (const s of [-7.4, -2.6, 2.6, 7.4]) m.box(s, -.3, 6.6, .28, 3.3, .28); m.box(0, -.4, 4, 9, .16, 4.4); m.mat('plain', 'concrete', T.glass); m.box(0, .16, .1, 6.2, 3.2, .12); m.mat('metal', 'rust', T.steel, { wear: .8 }); for (let i = 0; i <= 8; i++) m.bar([-6.2 + i * 1.55, .16, .26], [-6.2 + i * 1.55, 3.2, .26], .08);
    m.mat('plain', 'plaster', WALL, st); m.box(0, 15.4, -.6, 9.6, 16.1, .3); plaque(p.at(0, -.2, 0, true, 0), '社区医院', 16.5, 2.6, { bare: true, ink: RED, seed: 142, wear: 1 }); m.mat('plain', 'plaster', T.white, { wear: .9, seed: 3 }); p.f(); m.box(-22, 9.4, .25, 1.9, 13.2, .1, { bottom: true }); m.mat('plain', 'plaster', RED, { wear: .9 }); m.box(-22, 10.9, .38, 1.35, 11.7, .05, { bottom: true }); m.box(-22, 9.95, .38, .4, 12.65, .05, { bottom: true });
    if (p.lod < 2) return; for (const s of [-34, -28, 12, 20, 28, 33]) { m.mat('plain', 'corrugated', mx(MC.alloy, MC.canvas, .4), { seed: s & 7, wear: .9 }); m.box(s, 4.6 + (s & 1) * 3.9, .55, .55, 5.5 + (s & 1) * 3.9, .3, { bottom: true }); } m.mat('metal', 'rust', T.rust, { wear: 1 }); for (const s of [-38, 24]) m.bar([s, 0, .3], [s, 15, .3], .12); });
  // 被翻过的东西：病床、柜子、纸箱
  for (let i = 0; i < 12; i++) S.put(-226 + r() * 40, -48 + r() * 9, r() * 6, 1.6, 2, p => i % 3 ? bed(p) : crate(p.f(), 0, 0, .5, 1.6, .3, mx(MC.canvas, MC.rust, .25), 0, i)); S.put(-190, -30, .5, 5, 1, p => { truck(p, { c: T.white, load: 'none', seed: 142 }); const m = p.f(); m.mat('plain', 'plaster', mx(MC.canvas, MC.rust, .2), { wear: 1 }); m.box(-1.4, .9, 0, 1.9, 2.9, 1.15, { bottom: true }); m.mat('plain', 'plaster', RED, { wear: 1 }); for (const f of [-1, 1]) { m.box(-1.4, 1.85, f * 1.17, .55, 2.1, .02, { bottom: true }); m.box(-1.4, 1.55, f * 1.17, .15, 2.4, .02, { bottom: true }); } });
  // 地库坡道：两车道，斜着伸进主楼底下
  S.put(RP.s, 0, 0, 42, 0, p => ramp(p, stripped));
  for (const s of [-286, -240, -190, -146]) S.put(s, -12, 0, 2, 1, p => lampPost(p, 6, false)); fence(S, [[-292, -9], [-292, -100], [-140, -100]], { h: 1.9, rails: 2, seed: 142, step: 3.2 }); trees(S, [[-284, -84, 9], [-150, -88, 10], [-178, -18, 8], [-222, -16, 7], [-288, -26, 8]], 142); bushes(S, -215, -84, 34, 40, 142, .5, 1); bushes(S, -200, -22, 14, 12, 143, .6, .9);
  // 旧车：路边、院里
  for (let i = 0; i < 64; i++) { const [p, hw] = roads[i % 7 < 4 ? 0 : i % roads.length], k = Math.floor(r() * (p.length - 1)), f = r(), a = p[k], b = p[k + 1], w = Math.atan2(b[1] - a[1], b[0] - a[0]), o = (r() < .5 ? -1 : 1) * hw * (.35 + r() * .5), s = a[0] + (b[0] - a[0]) * f - Math.sin(w) * o, t = a[1] + (b[1] - a[1]) * f + Math.cos(w) * o; if (Math.abs(s - RP.s) < 9 && Math.abs(t) < 9 || s > 366 + (t + 200) * .485) continue; S.put(s, t, w + (r() - .5) * .5, 3, 1, p => car(p.m, p.x, p.y, p.z, p.a, rng(i + 1420), p.lod, 1)); }
  if (work) { // 142–163：院里用手动压机压扁零件，推车一路推到镇口的重卡
    for (let i = 0; i < 3; i++) S.put(-228 + i * 8, -20 - (i % 2) * 4, .2 * i, 2.4, 1, p => press(p, 1.7, i + 1)); for (let i = 0; i < 9; i++) S.put(-238 + r() * 34, -36 + r() * 20, r() * 6, 2, 1, p => { const m = p.f(); for (let k = 0; k < 7; k++) { m.mat('plain', 'rust', [T.rust, mx(MC.vaultBlue, MC.alloy, .4), mx(MC.canvas, MC.rust, .3), T.steel][(k + i) % 4], { seed: i * 3 + k, wear: .8 }); m.frameBox((k % 3 - 1) * .12, k * .09, (k % 2) * .1, Math.cos(k), Math.sin(k), .72, .08, .5); } });
    for (const [s, t, a] of [[-246, -9, 1.5], [-216, -3, 0], [-168, 2.5, 0], [-96, -2.4, 3.14], [-40, 2.4, 0], [66, 2.5, 0], [150, -2.6, 3.14], [262, 2.4, 0], [345, 2.6, .1]]) S.put(s, t, a, 2.2, 1, p => load(p, Math.abs(s) | 0));
    S.put(462, -9, .02, 9, 0, p => { truck(p, { c: mx(MC.alloy, MC.graphite, .3), load: 'none', seed: 9, lights: false }); for (let i = 0; i < 6; i++) cube(p, -2.9 + (i % 3) * 1.08, 1.25 + (i > 2 ? 1 : 0), i % 2 ? .5 : -.5, 0, i); }); S.put(448, 9, .1, 7, 0, p => { container(p, { c: mx(MC.alloy, MC.canvas, .3), seed: 3 }); press(p.at(5.6, 0), 2.6, 7); });
    S.put(462, 14, 0, 8, 1, p => { for (let i = 0; i < 26; i++) { const k = i % 9, y = Math.floor(i / 9); cube(p, -5 + (k % 5) * 1.3 + y * .2, y * 1.01, (k > 4 ? 1.3 : 0) + (i % 3) * .05, (i % 4 - 1.5) * .05, i); } }); S.put(474, 6, .3, 4, 1, p => junk(p, 2.6, 142)); S.put(444, -3, 1, 2, 2, p => barrow(p, 3));
  }
  // ───── 镇子：独栋房子带小院，少数几栋高楼，主街上几间铺面 ─────
  for (const [s, t, a, fl, k] of [[98, -62, 22, 11, 1], [300, 62, 20, 9, 2], [-60, 64, 21, 10, 3], [336, -58, 9, 13, 4]]) { occ.add(s - a * .5, t, 13); occ.add(s + a * .5, t, 13); ruin(S, s, t, a, k === 4 ? 9 : 7, fl, 'flat', 1430 + k, 0, { keep: [.92, .7, 1, .85][k - 1], lean: 0, green: .5 }); rubble(S, s + a, t + 6, 7, 5, 1.8, k); }
  for (let s = -112; s < 400; s += 17 + r() * 9) for (const e of [-1, 1]) { const a = 6 + r() * 3.4, t = e * 14.6; if (r() < .34 || !occ.free(s, t, a + .6)) continue; occ.add(s, t, a); ruin(S, s, t, a, 5.4, 1 + (r() * 2.4 | 0), 'shop', 1450 + s, e > 0 ? Math.PI : 0, { lit: 0 }); }
  for (let i = 0; i < 1500; i++) { const s = -290 + r() * 800, t = -190 + r() * 380, a = 4.6 + r() * 3.6, b = 3.8 + r() * 1.6, side = Math.abs(t) < 108 && Math.abs(t) > 60 || Math.abs(t) > 150; if (!inside(rim, s - a - 4, t) || !inside(rim, s + a + 4, t) || !occ.free(s, t, a + 6.5)) continue; occ.add(s, t, a + 5.5); if (r() < .09) { rubble(S, s, t, a, b, 1.5, i, r()); continue; }
    ruin(S, s, t, a, b, r() < .62 ? 2 : 1, 'house', i + 1500, side ? 0 : Math.PI, { lit: 0, green: .3 + r() * .4 }); if (r() < .5) fence(S, [[s - a - 3.4, t + b + 4], [s + a + 3.4, t + b + 4], [s + a + 3.4, t - b - 1]], { h: 1.1, rails: 2, seed: i, step: 2.4 }); if (r() < .3) S.put(s + a + 1.4, t + b + 1, r() * 6, 3, 2, p => car(p.m, p.x, p.y, p.z, p.a, rng(i), p.lod, 1)); if (r() < .14) S.put(s, t + b + 2.6, r() * 6, 2, 2, p => junk(p, 1.4, i)); }
  const tr: [number, number, number][] = []; for (let i = 0; i < 1300; i++) { const s = -294 + r() * 830, t = -194 + r() * 388; if (s > 362 + (t + 200) * .485 || !occ.free(s, t, 1.6)) continue; if (r() < .3 && tr.length < 230) tr.push([s, t, 5 + r() * 9]); else if (i < 900) bushes(S, s, t, 2 + r() * 3.6, 7, i, .6, .85); } trees(S, tr, 144);
}
/** 坡道、挡墙、门洞和洞口里停着的车；拆过以后洞口两边堆着空车壳 */
function ramp(p: Pen, stripped: boolean) {
  const m = p.f(), { b, d, t0, t1, t2 } = RP, y = (t: number) => -townRamp(t), st = { seed: 144, wear: .9, green: .2 }, w = b + .4; m.mat('plain', 'concrete_worn', T.conc, st);
  face(m, [[-b, .06, t0 + .8], [b, .06, t0 + .8], [b, -d + .03, t1], [-b, -d + .03, t1]], [0, 1, .15]); face(m, [[-b, -d + .03, t1], [b, -d + .03, t1], [b, -d + .03, t2], [-b, -d + .03, t2]], [0, 1, 0]);
  for (const e of [-1, 1]) { m.mat('plain', 'concrete_worn', jig(T.conc, .88), st); face(m, [[e * b, .6, t0 - 2], [e * b, .6, t2], [e * b, -d - .1, t2], [e * b, -d - .1, t1], [e * b, -.2, t0 - 2]], [-e, 0, 0]); m.box(e * (b + .2), -.4, (t0 + t1) / 2 - 1, .2, .8, (t0 - t1) / 2 - 1); m.box(e * (b + 1.3), -.5, (t0 + t1) / 2, .95, .06, (t0 - t1) / 2 + 1); }
  if (p.lod > 2) { m.mat('plain', 'concrete_worn', jig(T.conc, .76), st); for (let t = t0 - .6; t > t1; t -= .6) m.box(0, y(t) + .02, t, b - .3, y(t) + .06, .08); } m.mat('plain', 'plaster', mx(MC.hazard, MC.canvas, .25), { wear: .9 }); if (p.lod > 1) for (let t = t0 - 1; t > t1; t -= 3) m.box(0, y(t - .6) + .04, t - .6, .07, y(t) + .1, .7);
  m.mat('plain', 'concrete_worn', T.conc, st); m.box(0, -.9, (t1 + t2) / 2 - .4, w, .1, (t1 - t2) / 2 + .6, { bottom: true }); m.box(0, -.9, t1 + .1, w, 1.1, .2, { bottom: true }); m.mat('plain', 'concrete', T.dark); face(m, [[-b, -d, t2], [b, -d, t2], [b, 0, t2], [-b, 0, t2]], [0, 0, 1]); plaque(p.at(0, t1 + .34, 0, true), '地下停车场', .1, .72, { c: mx(MC.vaultBlue, MC.graphite, .25), ink: T.white, seed: 142, wear: .9 });
  m.mat('metal', 'rust', T.steel, { wear: .9 }); for (const e of [-1, 1]) m.bar([e * (b + .5), 0, t0], [e * (b + .5), 2.7, t0], .12); m.mat('plain', 'plaster', mx(MC.hazard, MC.canvas, .1), { wear: 1 }); m.bar([-b - .5, 2.6, t0], [b + .5, 2.3, t0], .16);
  for (const [s, t, k] of stripped ? [[1.6, t1 - 2, 1]] : [[-1.7, t1 + 2, 1], [1.7, t1 - 1.6, 2], [-1.7, t1 - 3, 3], [1.6, t1 + 7, 4]]) { const q = p.at(s, t, Math.PI / 2, true, y(t) + .05); car(q.m, q.x, q.y, q.z, q.a, rng(k + 60), q.lod, .3); }
  if (stripped) for (let i = 0; i < 5; i++) { const q = p.at(b + 4.6 + (i % 2) * 4.6, t0 - 6 - (i >> 1) * 6, .2 * i); shell(q, i); }
}
/** 拆剩的车壳：只有底盘、立柱、车顶 */
function shell(p: Pen, i: number) { const m = p.f(); m.mat('plain', 'rust', [T.rust, mx(MC.rust, MC.alloy, .5), mx(MC.vaultBlue, MC.rust, .4)][i % 3], { seed: i, wear: 1 }); m.box(0, .15, 0, 2.1, .4, .9, { bottom: true }); for (const e of [-.82, .82]) { m.bar([-1.1, .4, e], [-.7, 1.3, e * .86], .08); m.bar([1.1, .4, e], [.45, 1.3, e * .86], .08); m.bar([0, .4, e], [-.05, 1.32, e * .86], .07); } m.box(-.1, 1.28, 0, .62, 1.36, .74, { bottom: true }); m.mat('metal', 'rust', T.iron, { wear: 1 }); m.box(1.55, .4, 0, .35, .75, .4); }
