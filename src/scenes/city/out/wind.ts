// 晨风社区：北郊的幸存者聚居地。代表是戴猎人帽的杜从林，能派出二十名猎人（199）；第 205 章答应搬走，由 404 号避难所安置。
// 位置和样子是推测：照“社区”两个字，放在战前的一处旧小区里，六栋板楼围着院子，缺口用旧车和砖墙堵上。第 209 章以后人走空了。
import { rng } from '../../../shared/noise.ts';
import { M } from '../city.ts';
import { cart } from '../life.ts';
import { barrow, bushes, cabin, crate, face, fence, fire, hides, jersey, jig, junk, laundry, log, Occ, oil, pile, razor, rubble, Site, T, tower, trees, truck, well, woodpile, type Era, type Pen } from '../north/kit.ts';
import { plaque } from '../north/sign.ts';
import { C as MC, mx } from '../pal.ts';
import type { P } from '../poly.ts';
import { car } from '../roads.ts';
import { RoadCls } from '../site.ts';
import { DAWNWIND_A, DAWNWIND_O } from './polys.ts';
import { yard } from './ground.ts';

/** 楼顶的菜地、雨水桶、旗杆 */
function roofFarm(p: Pen, a: number, seed: number) {
  const m = p.f(), r = rng(seed); for (let i = 0; i < Math.floor(a / 2.6); i++) { const s = -a + 2.2 + i * 5.2, t = (i % 2 - .5) * 4.4; m.mat('plain', 'bark', T.old, { seed: i, wear: .9 }); m.box(s, 0, t, 1.9, .42, 1.2); m.mat('plain', 'dirt', T.dirt); m.box(s, .42, t, 1.8, .45, 1.1); if (p.lod > 2) { m.mat('plain', 'bark', T.cut); for (let k = 0; k < 6; k++) m.bar([s - 1.5 + k * .6, .4, t], [s - 1.5 + k * .6 + (r() - .5) * .1, 1.3, t], .035); } }
  for (let i = 0; i < 4; i++) oil(m, a - 1.4 - (i % 2) * .7, -4 + (i >> 1) * .7, T.blue, i); m.mat('plain', 'corrugated', mx(MC.alloy, MC.ceramic, .3), { seed, wear: .8 }); m.tube(-a + 1.8, .3, 4, 1.1, 2.2, 1.05, p.lod > 1 ? 12 : 6);
}
/** 院门：水泥墩、横梁、两扇拼焊的铁皮门 */
function yardGate(p: Pen, live: boolean) {
  const m = p.f(), G = 4.2; m.mat('plain', 'concrete_worn', T.conc, { seed: 2, wear: 1, green: .25 }); for (const e of [-1, 1]) m.box(e * (G + .8), -.6, 0, .8, 5, .8); m.box(0, 4.3, 0, G + 1.6, 5.1, .6, { bottom: true }); const w = live ? 1.3 : .5; for (const e of [-1, 1]) { const q = (d: number, y: number) => [e * (G - d * Math.cos(w)), y, -d * Math.sin(w)]; m.mat('plain', 'corrugated', mx(T.tin, MC.rust, .4 + e * .12), { seed: e + 4, wear: 1 }); const f = [q(0, .1), q(G, .1), q(G, 3.6), q(0, 3.6)], n = [Math.sin(w) * e, 0, Math.cos(w)]; face(m, f, n); face(m, f, n.map(v => -v)); if (p.lod > 1) { m.mat('metal', 'rust', T.iron); for (const y of [.5, 1.9, 3.3]) m.bar(q(0, y), q(G, y), .1); } }
  if (p.lod > 0) plaque(p.at(0, .62, 0, true), '晨风社区', 4.4, .62, { bare: true, ink: mx(MC.ceramic, MC.rust, .3), wear: 1, seed: 3 });
}
/** 靶场：土坡和草靶 */
const range = (p: Pen) => { const m = p.f(); m.mat('plain', 'dirt', T.dirt, { wear: .8, green: .2 }); m.loft([[-7, -2.4], [7, -2.4], [7, 2], [-7, 2]], [[-6, -.5], [6, -.5], [6, .3], [-6, .3]], -.3, 2.8); m.cap([[-6, -.5], [6, -.5], [6, .3], [-6, .3]], 2.8); if (p.lod < 2) return; for (let i = 0; i < 4; i++) { const s = -4.5 + i * 3; for (const e of [-.35, .35]) log(m, [s + e, -.2, 3.6], [s, 1.8, 3.2], .04, 4, T.old, i); m.mat('plain', 'bark', T.cut, { seed: i }); m.limb([[s, 1.15, 3.3], [s, 1.15, 3.5]], [.5, .5], 14, true); m.mat('plain', 'plaster', T.red); m.limb([[s, 1.15, 3.5], [s, 1.15, 3.52]], [.2, .2], 10, true); } };

export function chenfeng(ch: number, e: Era) {
  const S = new Site(e, DAWNWIND_O, DAWNWIND_A), occ = new Occ(), r = rng(1991), live = ch < 209, old = ch >= 286, wall = mx(MC.concrete, MC.canvas, .3);
  yard(S, [[-104, -86], [104, -86], [108, 60], [60, 92], [-70, 88], [-106, 62]], mx(T.gravel, T.dirt, .5), .86, 8); S.area([[-62, -40], [62, -40], [62, 44], [-62, 44]], mx(T.dirt, T.conc, .3), .85); S.street([[0, 118], [0, 78], [0, 46]], 4.4, RoadCls.St, { ruin: .9 }); S.street([[-60, 46], [0, 46], [62, 46]], 3.4, RoadCls.St, { ruin: .9 }); S.street([[-60, -44], [62, -44]], 3.4, RoadCls.St, { ruin: .9 }); S.street([[-62, -44], [-62, 46]], 3, RoadCls.St, { ruin: .9 }); S.street([[62, -44], [62, 46]], 3, RoadCls.St, { ruin: .9 });
  // 六栋板楼：两栋住人的楼缺口补过，一栋塌了半边
  const slab = (s: number, t: number, a: number, da: number, fl: number, seed: number, keep = 1, lit = 0) => { S.bld(s, t, a, 5.6, fl * 2.9, M.Slab, 'flatOld', seed % 2 ? 'plaster' : 'concrete_worn', jig(wall, .92 + (seed % 5) * .04), { roof: 'concrete_worn', rtint: jig(T.conc, .85), seed: 1990 + seed, keep, wear: .95, green: old ? .5 : .25, soot: .1, lit: live ? lit : 0 }, da); occ.bar(s, t, da, a, 6, 3); };
  slab(-36, -58, 25, 0, 6, 1, 1, .4); slab(34, -58, 24, 0, 6, 2, .72); slab(-36, 62, 24, 0, 6, 3, 1, .45); slab(37, 62, 24, 0, 7, 4, 1, .3); slab(-80, 2, 26, 1.571, 6, 5, .9); slab(80, 0, 26, 1.571, 6, 6, 1, .2); rubble(S, 62, -58, 7, 7, 2.6, 5); rubble(S, 52, -74, 9, 5, 1.6, 6, .2);
  for (const [s, t, h, a, i] of [[-36, -58, 17.5, 22, 1], [-36, 62, 17.5, 21, 3], [37, 62, 20.4, 21, 4]] as const) S.put(s, t, 0, 25, 1, p => roofFarm(p.at(0, 0, 0, true, h), a, i));
  // 楼与楼之间的缺口：旧车叠两层，后面砖墙，墙头铁丝网
  const gaps: [number, number, number, number][] = [[-1, -62, 0, 9], [-72, -44, 1.2, 12], [72, -42, -1.2, 13], [-72, 50, -1.1, 12], [74, 50, 1.1, 11]]; gaps.forEach(([s, t, a, L], g) => { S.put(s, t, a, L + 2, 1, p => { const m = p.f(), r = rng(g * 17 + 5); m.mat('plain', 'brick', mx(MC.rust, MC.concrete, .45), { seed: g, wear: 1, green: .25 }); m.box(0, -.5, 0, L, 3, .24); m.box(0, 3, 0, L, 3.2, .34, { bottom: true }); for (let i = 0; i < Math.floor(L / 2.3); i++) for (let k = 0; k < 2; k++) if (r() < .95) { const u = p.at(-L + 2.4 + i * 4.7 + k * .5, 1.9, .06 * (k ? -1 : 1), true, k * 1.35); car(u.m, u.x, u.y, u.z, u.a, rng(g * 31 + i * 7 + k), p.lod, 1); } }); S.put(s, t, a, L, 2, p => razor(p, L * 1.8, g + 3, 3.1)); occ.bar(s, t, a, L, 3, 0); });
  S.put(0, 78, 0, 7, 0, p => yardGate(p, live)); for (const e2 of [-1, 1]) S.put(e2 * 9, 78, 0, 4, 1, p => { const m = p.f(); m.mat('plain', 'brick', mx(MC.rust, MC.concrete, .45), { seed: 9, wear: 1, green: .2 }); m.box(0, -.5, 0, 3.6, 3.2, .26); }); occ.add(0, 78, 14); S.put(-16, 72, 0, 4, 0, p => tower(p, { h: 8, seed: 2, lit: live })); S.put(66, -66, .3, 4, 0, p => tower(p, { h: 9, seed: 5, lit: false })); occ.add(-16, 72, 4); for (const s of [-7, 6]) S.put(s, 92, .1 * s, 3, 2, p => jersey(p, 3, s + 9));
  // 院子：井、猎棚、皮架、熏肉房、靶场、菜地、伙房
  S.put(4, 4, 0, 3, 1, well); occ.add(4, 4, 4); S.put(-34, -12, 0, 8, 1, p => cabin(p, { w: 5, d: 3.2, seed: 3, roof: 'tin', wall: 'plank', porch: true, chim: true, lit: live ? .8 : 0 })); occ.add(-34, -12, 8); S.put(-14, -28, 0, 5, 1, p => cabin(p, { w: 2.4, d: 2.2, h: 2.8, seed: 5, roof: 'tin', wall: 'brick', chim: true })); occ.add(-14, -28, 5); S.put(30, -30, 0, 9, 1, range); occ.add(30, -28, 9); S.put(36, 18, .1, 7, 1, p => cabin(p, { w: 5.4, d: 3, seed: 8, roof: 'tin', wall: 'plank', porch: true, lit: live ? .7 : 0 })); occ.add(36, 18, 8);
  for (const [s, t] of [[-26, 6], [-40, 8], [-30, 18]] as P[]) { S.put(s, t, 0, 4, 1, p => live ? hides(p, 4, s & 7) : hides(p, 2, s & 7)); occ.add(s, t, 4.5); } for (const [s, t] of [[-6, 26], [16, 28], [-50, 26], [46, -8]] as P[]) { occ.add(s, t, 5); S.area([[s - 4.6, t - 3.6], [s + 4.6, t - 3.6], [s + 4.6, t + 3.6], [s - 4.6, t + 3.6]], live ? T.dirt : mx(T.dirt, T.grass, .6), .95, live ? { u: [1, 0], s: .8, c: mx(MC.olive, MC.straw, .2) } : undefined); fence(S, [[s - 5, t - 4], [s + 5, t - 4], [s + 5, t + 4], [s - 5, t + 4], [s - 5, t - 4]], { h: .8, rails: 2, seed: s & 15, step: 2 }); }
  if (live) for (const [s, t] of [[14, 8], [-22, -20], [46, 30]] as P[]) S.put(s, t, 0, 2, 1, p => fire(p, true, true, s & 7)); for (let i = 0; i < 30; i++) { const s = -56 + r() * 112, t = -38 + r() * 78; if (!occ.take(s, t, 2.2)) continue; S.put(s, t, r() * 6.28, 3, 2, p => { const k = i % 6; if (k === 0) woodpile(p, 3.4, 1.2, i); else if (k === 1) cart(p, i); else if (k === 2) barrow(p, i); else if (k === 3) junk(p, 1.8, i); else if (k === 4) { for (let j = 0; j < 4; j++) crate(p.f(), j * .9 - 1.4, (j % 2) * .4, .4, .5, .32, j % 2 ? T.plank : T.olive, 0, j); } else if (live) laundry(p, 5, i); else pile(p, 1.4, .5, 'rubble', T.conc, i); }); }
  for (let i = 0; i < 12; i++) { const s = (r() - .5) * 200, t = 84 + r() * 24; if (Math.abs(s) > 9) S.put(s, t, r() * 6.28, 3, 1, p => car(p.m, p.x, p.y, p.z, p.a, rng(i * 13), p.lod, 1)); } if (!live && ch < 240) S.put(12, 98, 1.4, 6, 1, p => truck(p, { load: 'none', burn: true, seed: 5 }));
  const L: [number, number, number][] = [[-52, 40, 9], [54, 38, 8], [-54, -36, 10], [56, -34, 7], [22, -8, 9], [-12, 14, 8]]; for (let i = 0; i < 60; i++) { const s = -120 + r() * 240, t = -104 + r() * 212; if (Math.abs(s) > 94 || Math.abs(t) > 78) if (occ.take(s, t, 3.4) && Math.abs(s) > 8) L.push([s, t, 7 + r() * 7]); } trees(S, L, 1991); for (let i = 0; i < (old ? 90 : live ? 16 : 44); i++) { const s = -110 + r() * 220, t = -92 + r() * 190; if (occ.free(s, t, 1.4) && Math.abs(s) > 6) bushes(S, s, t, 1.6 + r() * 2.4, 16, i + 7, .85, .75); }
}
