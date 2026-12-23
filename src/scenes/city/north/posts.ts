// 复原区的四处边界哨所（286、287）。原文只写了边界：北到远溪镇，南到五环，西到榆木区边缘，东到公路镇旧址；哨所本身、位置、样子都是推测。
// 联盟旗是蓝底加齿轮（413）。
import { rng } from '../../../shared/noise.ts';
import { C as MC, mx } from '../pal.ts';
import { RoadCls } from '../plan.ts';
import type { P } from '../poly.ts';
import { Occ, Site, T, boom, booth, bushes, board, container, crane, crate, digits, face, fence, fire, flag, glow, jersey, jig, junk, lampPost, lattice, oil, pile, poles, razor, rubble, ruin, sandbags, tent, tower, truck, walk, well, wheel, woodpile, type Era, type Pen } from './kit.ts';
import { EAST_O, NORTH_O, SOUTH_O, WEST_O } from './polys.ts';

/** 跨路雨棚：四根格构柱、桁架、金属顶、檐下灯带；s 方向是车行方向 */
function canopy(p: Pen, hw: number, lit: boolean, seed: number) {
  const m = p.f(), W = hw + 2.2, H = 5.7, c = mx(T.tin, MC.concrete, .3); m.mat('plain', 'concrete_worn', T.conc, { seed, wear: .8 }); for (const s of [-4.2, 4.2]) for (const t of [-W, 0, W]) m.box(s, -.3, t, .55, .9, .55);
  m.mat('metal', 'rust', mx(T.steel, MC.graphite, .3), { seed, wear: .7 }); for (const s of [-4.2, 4.2]) for (const t of [-W, 0, W]) lattice(m, p.lod, [s, .9, t], [0, 1, 0], [1, 0, 0], [0, 0, 1], H - .9, .24, 6, .08); for (const s of [-4.2, 4.2]) lattice(m, p.lod, [s, H + .3, -W - 1], [0, 0, 1], [1, 0, 0], [0, 1, 0], W * 2 + 2, .3, Math.round(W * 1.4), .09); for (let i = 0; i <= 6; i++) m.bar([-5.4, H + .75, -W + i * W / 3], [5.4, H + .75, -W + i * W / 3], .12);
  m.mat('plain', 'corrugated', c, { seed, wear: .7 }); m.box(0, H + .82, 0, 5.8, H + .94, W + 1.6, { bottom: true }); m.mat('plain', 'rust', mx(MC.rust, MC.straw, .35), { seed, wear: .6 }); for (const s of [-5.82, 5.82]) m.box(s, H + .5, 0, .05, H + 1.15, W + 1.6, { bottom: true }); for (const t of [-1, 1]) m.box(0, H + .5, t * (W + 1.62), 5.8, H + 1.15, .05, { bottom: true });
  for (const t of [-hw * .5, hw * .5]) for (const s of [-2.6, 2.6]) { if (lit) glow(m, s, H + .66, t, 1.1, .07, .1, 1); else { m.mat('plain', 'concrete', T.dark); m.box(s, H + .66, t, 1.1, H + .73, .1, { bottom: true }); } }
}
/** 界桩：水泥方柱，上段刷色带，正反两面有编号 */
const marker = (p: Pen, id: number) => { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { seed: id, wear: .8, green: .2 }); m.loft([[-.2, -.2], [.2, -.2], [.2, .2], [-.2, .2]], [[-.15, -.15], [.15, -.15], [.15, .15], [-.15, .15]], -.4, 1.5); m.cap([[-.15, -.15], [.15, -.15], [.15, .15], [-.15, .15]], 1.5); m.mat('plain', 'plaster', mx(MC.rust, MC.straw, .3), { wear: .8 }); m.box(0, 1.12, 0, .175, 1.34, .175, { bottom: true }); if (p.lod > 2) digits(m, String(id).padStart(3, '0'), 0, .72, -.185, .22, T.dark); };
/** 重机枪和三脚架 */
export const mg = (p: Pen) => { const m = p.f(.95); m.mat('metal', 'rust', T.iron, { wear: .4 }); m.limb([[-.5, .3, 0], [.35, .32, 0], [1.25, .34, 0]], [.075, .06, .028], 7, true); m.box(-.15, .2, 0, .34, .42, .08, { bottom: true }); for (const a of [0, 2.4, -2.4]) m.bar([0, .2, 0], [Math.cos(a) * .7, -.9, Math.sin(a) * .7], .05); m.mat('plain', 'rust', T.olive); m.box(-.1, .05, .24, .16, .3, .1, { bottom: true }); };
/** 半圈沙袋机枪位，朝 +s */
export const nest = (p: Pen, seed: number) => { sandbags(p, Array.from({ length: 11 }, (_, k) => { const w = -1.75 + k * .35; return [Math.cos(w) * 2.3, Math.sin(w) * 2.3] as P; }), 6, seed); mg(p.at(.9, 0)); const m = p.f(); for (let k = 0; k < 3; k++) crate(m, -.9, -1 + k * .7, .32, .26, .24, T.olive, 0, seed + k); };
/** 太阳能板阵列 */
const solar = (p: Pen, n: number) => { const m = p.f(); for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * 2.3, q = [[s - 1.05, .7, -.8], [s + 1.05, .7, -.8], [s + 1.05, 1.75, .8], [s - 1.05, 1.75, .8]]; m.mat('curtain', 'concrete', mx(MC.vaultBlue, MC.graphite, .6)); face(m, q, [0, .8, -.5]); m.mat('metal', 'concrete', T.steel); face(m, q.map(v => [v[0], v[1] - .04, v[2]]), [0, -.8, .5]); for (const e of [-.8, .8]) { m.bar([s + e, -.1, -.6], [s + e, .84, -.6], .05); m.bar([s + e, -.1, .6], [s + e, 1.62, .6], .05); } } };

/** 每处都有的部分：雨棚、岗亭、道闸、错开的水泥墩、机枪位、办公板房、围网、界桩、路灯 */
function base(S: Site, occ: Occ, hw: number, seed: number, o: { wing: number; cls?: RoadCls }) {
  const A = hw + 27, r = rng(seed); S.area([[-40, -A], [38, -A - 2], [42, A], [-38, A + 2]], mx(T.gravel, T.dirt, .4), .85); if (o.cls !== undefined) S.street([[-60, 0], [0, 0], [62, 0]], hw, o.cls); for (let i = 0; i < 26; i++) { const s = -38 + r() * 76, t = (r() < .5 ? -1 : 1) * (hw + 2 + r() * 24); S.spot(s, t, 1.5 + r() * 4, r() < .5 ? T.mud : mx(T.conc, T.gravel, .5), .55, .5, i); }
  occ.add(0, 0, hw + 6); for (const s of [-30, -16, 16, 30]) occ.add(s, 0, hw + 2);
  S.put(0, 0, 0, hw + 6, 1, p => { canopy(p, hw, true, seed); const n = Math.floor(hw / 2.4); for (const e of [-3, 0, 3]) solar(p.at(e, (e ? 1 : -1) * hw * .45, 1.571, true, 6.1), n >> 1 || 1); for (let i = 0; i < 3; i++) { const m = p.f(6.64); m.mat('plain', 'corrugated', T.tin, { seed: i, wear: .7 }); m.box(-2 + i * 2, 0, hw * .3 * (i - 1), .55, .7, .55); } }); S.put(0, 0, 0, 3, 1, p => booth(p, { lit: true, seed })); for (const e of [-1, 1]) { S.put(2.6 * e, 0, 0, 2, 2, p => jersey(p, 1, seed)); S.put(e * 4.6, e * 1.5, e * 1.571, hw, 2, p => boom(p, hw - 2.4, e > 0 && seed % 2 === 0)); }
  for (const e of [-1, 1]) for (const [d, f] of [[17, 1], [28, -1]]) S.put(e * d, e * f * hw * .52, 1.571, hw, 1, p => jersey(p, Math.round(hw * .42), seed + d));
  for (const e of [-1, 1]) { occ.add(13, e * (hw + 5), 4); S.put(13, e * (hw + 5), 0, 3, 1, p => nest(p, seed + e)); S.put(24, e * (hw + 2.2), 1.571, 3, 2, p => board(p, { w: 1.6, h: 1.1, y: 1.5, c: e > 0 ? T.blue : mx(MC.rust, MC.straw, .3), seed, lines: 3 })); for (const s of [-24, 10, 34]) S.put(s, e * (hw + 2.6), -e * 1.571, 4, 1, p => lampPost(p, 6.4, true, true)); }
  const t0 = -(hw + 11); occ.add(-14, t0, 7); S.put(-14, t0, Math.PI, 4, 1, p => container(p, { office: true, lit: true, seed, c: T.blue })); S.put(-14, t0 - 2.7, Math.PI, 4, 1, p => container(p, { office: false, seed: seed + 1, c: mx(MC.alloy, MC.concrete, .4) })); S.put(-14, t0 - 1.3, Math.PI, 4, 1, p => container(p, { office: true, lit: true, seed: seed + 2, c: mx(MC.alloy, MC.concrete, .3), y: 2.66 }));
  S.put(-7, t0 + 1, 0, 3, 2, p => flag(p, 9, T.blue, T.white)); occ.add(4, hw + 13, 4); S.put(4, hw + 13, 0, 5, 1, p => tower(p, { h: 8.5, steel: true, lit: true, seed })); S.put(-24, t0, 0, 4, 2, p => { const m = p.f(); m.mat('plain', 'rust', mx(T.olive, MC.sand, .3), { seed, wear: .6 }); m.box(0, .2, 0, 1.3, 1.5, .6); m.mat('metal', 'rust', T.iron); m.tube(.8, 1.5, .2, .06, 2.4, .06, 7); for (let i = 0; i < 6; i++) m.box(-1 + i * .22, .6, -.61, .07, 1.2, .02); for (let i = 0; i < 4; i++) oil(m, -2.2 - (i % 2) * .7, -.4 + (i >> 1) * .7, i % 3 ? T.rust : T.blue, i); }); occ.add(-25, t0, 4); S.put(-26, t0 - 8, 0, 8, 2, p => solar(p, 5)); occ.add(-26, t0 - 8, 7);
  // 围网和界桩：从路两侧往外拉
  for (const e of [-1, 1]) { const a = e * (hw + 3.4), b = e * o.wing; fence(S, [[14, a + e * 5.6], [15, e * o.wing * .55], [13, b]], { h: 2.2, rails: 1, wire: true, seed: seed + e, step: 3 }); walk([[17.5, a + e * 6], [17, b]], 6.2, (s, t, k, i) => S.put(s, t, k, 4, 2, p => razor(p, 6, seed + i))); walk([[21, a], [20, b]], 24, (s, t, _k, i) => S.put(s, t, 1.571, 1, 2, p => marker(p, seed * 20 + i * 2 + (e > 0 ? 1 : 0)))); }
  poles(S, [[-38, hw + 5], [6, hw + 6], [40, hw + 5]], 7.5, 26);
}
/** 四周的灌木和旧车 */
function edge(S: Site, occ: Occ, seed: number, R: number, n: number) { const r = rng(seed); for (let i = 0; i < n; i++) { const s = (r() - .5) * 2 * R, t = (r() - .5) * 2.4 * R; if (occ.free(s, t, 2) && Math.abs(t) > 20) bushes(S, s, t, 1.6 + r() * 2.4, 6, i, .6, .85); } }

/** 北：远溪镇以南的公路上，商队歇脚的地方 */
export function postN(ch: number, e: Era) {
  if (ch < 286) return; const S = new Site(e, NORTH_O, -1.758), occ = new Occ(), hw = 15, r = rng(2861); base(S, occ, hw, 1, { wing: 82, cls: RoadCls.Hwy });
  occ.add(-24, 34, 13); for (let i = 0; i < 5; i++) S.put(-34 + (i % 3) * 10, 28 + Math.floor(i / 3) * 10, r() * .5 - .25, 4, 1, p => tent(p, { seed: i, lit: i % 2 ? .8 : 0, c: [T.khaki, T.tarp, mx(MC.rust, MC.canvas, .5)][i % 3], wallH: 1.1 })); S.put(-13, 40, 0, 3, 2, p => fire(p, true, true, 3)); S.put(-9, 31, 0, 3, 2, well); S.put(-20, 47, .2, 4, 2, p => woodpile(p, 5, 1.3, 2)); occ.add(-12, 38, 8);
  for (let i = 0; i < 3; i++) S.put(-36 + i * 11.5, -(hw - 3.6), Math.PI, 6, 1, p => truck(p, { load: (['crates', 'canvas', 'logs'] as const)[i], seed: i + 3, c: [T.olive, mx(MC.rust, MC.olive, .4), T.blue][i] }));
  // 无线电桅杆：信号要覆盖到榆木区以北（220）
  occ.add(22, -40, 6); S.put(22, -40, .4, 14, 0, p => { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc); m.box(0, -.4, 0, 1.4, .3, 1.4); m.mat('metal', 'rust', mx(T.steel, MC.rust, .25), { wear: .6 }); lattice(m, p.lod, [0, .3, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], 27, .55, 18, .09, .2); m.tube(0, 27, 0, .05, 32, .02, 5); for (const y of [18, 21, 24]) for (const a of [0, 2.1, 4.2]) { m.bar([0, y, 0], [Math.cos(a) * 1.3, y, Math.sin(a) * 1.3], .05); m.box(Math.cos(a) * 1.3, y - .7, Math.sin(a) * 1.3, .1, y + .7, .1, { bottom: true }); } if (p.lod > 1) for (const a of [.5, 2.6, 4.7]) for (const y of [12, 22]) m.bar([0, y, 0], [Math.cos(a) * 11, 0, Math.sin(a) * 11], .025); });
  edge(S, occ, 11, 46, 90);
}
/** 西：落霞公路修通以后才有（415），路政和木料检查 */
export function postW(ch: number, e: Era) {
  if (ch < 415) return; const S = new Site(e, WEST_O, -2.982), occ = new Occ(), hw = 13; base(S, occ, hw, 2, { wing: 74 });
  // 地磅、石料堆、养路机械
  occ.add(-18, hw + 14, 11); S.put(-18, hw + 14, 0, 9, 1, p => { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { wear: .7 }); m.box(0, -.3, 0, 8.4, .14, 2.3); m.mat('metal', 'rust', T.steel, { wear: .8 }); m.box(0, .14, 0, 7, .2, 1.7); m.mat('plain', 'rust', MC.straw); for (const e2 of [-1, 1]) m.box(0, .2, e2 * 1.75, 7, .34, .06); }); S.put(-18, hw + 14, 0, 6, 1, p => truck(p.at(0, 0, 0, true, .2), { load: 'logs', seed: 5 })); S.put(-7.5, hw + 19, 1.571, 3, 1, p => booth(p, { lit: true, seed: 4 }));
  for (let i = 0; i < 4; i++) { const s = 18 + i * 6, t = -(hw + 17 + (i % 2) * 5); occ.add(s, t, 4); S.put(s, t, 0, 4, 1, p => pile(p, 2.9, 1.9, 'gravel', jig(T.gravel, .85 + i * .06), i)); }
  occ.add(26, hw + 17, 5); S.put(26, hw + 17, -.5, 5, 1, p => { const m = p.f(), c = mx(MC.sand, MC.rust, .3), n = p.lod > 2 ? 20 : 10; m.mat('metal', 'rust', T.steel, { wear: .8 }); for (const [s, R, w] of [[1.7, .72, .95], [-1.5, .8, .3]]) { if (w > .5) m.limb([[s, R, -w], [s, R, w]], [R, R], n, true); else for (const t of [-.8, .8]) wheel(m, s, t, R, .34, n); } m.mat('plain', 'rust', c, { wear: .6 }); m.box(-1.2, .9, 0, 1.5, 1.7, .75, { bottom: true }); m.box(1.3, 1.1, 0, 1.2, 1.35, 1.06, { bottom: true }); for (const a of [-.3, -1.9]) for (const t of [-.7, .7]) m.bar([a, 1.6, t], [a, 2.9, t], .07); m.box(-1.1, 2.9, 0, 1.15, 3, .95, { bottom: true }); m.mat('plain', 'concrete', T.dark); m.box(-1.2, 1.7, 0, .3, 2.25, .3); });
  S.put(10, hw + 24, .2, 5, 2, p => woodpile(p, 7, 1.6, 3)); edge(S, occ, 12, 44, 80);
}
/** 南：贝特街通向五环的路口，面对市区，工事最重 */
export function postS(ch: number, e: Era) {
  if (ch < 286) return; const S = new Site(e, SOUTH_O, 1.4276), occ = new Occ(), hw = 11, r = rng(2863); base(S, occ, hw, 3, { wing: 66 });
  // 水泥高墙、射击孔、墙后踏台
  for (const s2 of [-1, 1]) for (let i = 0; i < 11; i++) { const t = s2 * (hw + 9 + i * 4.1); S.put(22 + (i % 3) * .1, t, 1.571, 3, 1, p => { const m = p.f(); m.mat('plain', 'concrete_worn', jig(T.conc, .9 + (i * 7 % 5) * .04), { seed: i, wear: .8, soot: .3, green: .1 }); m.loft([[-2, -.75], [2, -.75], [2, .75], [-2, .75]], [[-2, -.16], [2, -.16], [2, .16], [-2, .16]], -.3, .7); m.box(0, .6, 0, 2, 3.5, .16); m.mat('plain', 'concrete', T.dark); m.box(0, 1.9, 0, .45, 2.12, .175); if (p.lod > 1) { m.mat('metal', 'rust', T.rust); for (const e2 of [-1.7, 1.7]) m.box(e2, 2.9, 0, .05, 3.1, .19); m.mat('plain', 'bark', T.old, { wear: .9 }); m.box(0, .72, .95, 2, .8, .42, { bottom: true }); for (const e2 of [-1.6, 1.6]) m.bar([e2, -.2, 1.25], [e2, .74, 1.25], .08); } }); if (i % 3 === 1) S.put(22, t, 1.571, 3, 2, p => razor(p, 7.5, i, 3.5)); occ.add(22, t, 3); }
  // 反冲击的钢桩
  for (let i = 0; i < 26; i++) { const t = (i - 12.5) * 4.6 + (r() - .5); if (Math.abs(t) < hw + 1) continue; const s = 33 + (i % 2) * 4.5; S.put(s, t, r() * 3, 1.5, 2, p => hog(p, i)); occ.add(s, t, 2); }
  occ.add(4, -(hw + 14), 4); S.put(4, -(hw + 14), 0, 5, 1, p => tower(p, { h: 10, steel: true, lit: true, seed: 9 }));
  for (let i = 0; i < 3; i++) { const s = -32 + i * 8; occ.add(s, hw + 18, 4); S.put(s, hw + 18, 1.571, 5, 1, p => truck(p, { load: i === 1 ? 'armor' : 'canvas', seed: i, c: T.olive })); }
  edge(S, occ, 13, 40, 50);
}
/** 三根槽钢焊成的拒马 */
export const hog = (p: Pen, seed: number) => { const m = p.f(); m.mat('metal', 'rust', mx(T.rust, T.iron, (seed % 4) * .2), { seed, wear: 1 }); for (const [a, b] of [[[-.75, 0, -.5], [.75, 1.25, .5]], [[.75, 0, -.5], [-.75, 1.25, .5]], [[0, 0, .85], [0, 1.25, -.75]]]) m.bar(a, b, .14, .14); };
/** 东：公路镇旧址外，回收品分拣和集装箱堆场 */
export function postE(ch: number, e: Era) {
  if (ch < 286) return; const S = new Site(e, EAST_O, -.1206), occ = new Occ(), hw = 14, r = rng(2864); base(S, occ, hw, 4, { wing: 78, cls: RoadCls.Hwy });
  for (let i = 0; i < 14; i++) { const s = -36 + (i % 5) * 7.2, t = hw + 20 + Math.floor(i / 5) * 3.4; S.put(s, t, (i * 5 % 3 - 1) * .03, 4, 1, p => container(p, { seed: i, c: [T.blue, mx(MC.rust, MC.graphite, .2), mx(MC.olive, MC.alloy, .4), mx(MC.straw, MC.rust, .4)][i % 4] })); if (i % 3 === 0) S.put(s + .3, t, .04, 4, 1, p => container(p, { seed: i + 20, c: [mx(MC.alloy, MC.concrete, .4), T.blue][i % 2], y: 2.62 })); } occ.add(-22, hw + 24, 19);
  for (let i = 0; i < 9; i++) { const s = 18 + (i % 3) * 8, t = hw + 16 + Math.floor(i / 3) * 7.5; occ.add(s, t, 4); S.put(s, t, r() * 6, 4, 1, p => i % 3 === 2 ? pile(p, 2.6, 1.5, 'rust', jig(T.rust, .9), i) : junk(p, 2.3, i + 5)); }
  occ.add(4, hw + 30, 4); S.put(4, hw + 30, 0, 6, 1, p => crane(p, 11, 9, 2.4, 3)); S.put(-30, -(hw - 3.6), Math.PI, 6, 1, p => truck(p, { load: 'crates', seed: 8 }));
  for (const [s, t, a, b, f] of [[30, -40, 6, 4.6, 2], [16, -47, 7, 4, 1], [40, 44, 6, 5, 2]]) { occ.add(s, t, 9); ruin(S, s, t, a, b, f, 'shop', s, 0, { keep: .4, green: .6, wear: 1 }); rubble(S, s + 5, t + 5, 3.4, 2.6, 1, s, .4); } edge(S, occ, 14, 46, 90);
}
