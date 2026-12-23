// 花园街站：贝特街和布朗农庄之间的地铁站，往下通 117 号避难所（183、184、187、267）。括号里的数字是章号。
// 原文写到的：佣兵驻扎在站口，后来被北郊的人赶进站里（183）；南边环线出入口有一片开阔地，在那里构筑防线，五百人以上和重火力，多道纵深（267）；坐车从站南上公路去 76 号街（274）。
// 推测的：站口的样子，风亭，街区，防线的具体布置，开阔地原来是田径场和小公园（见 park.ts）。地下部分由避难所场景负责，这里只做地面。
import { noise2, rng } from '../../../shared/noise.ts';
import { M } from '../city.ts';
import { C as MC, mx } from '../pal.ts';
import { RoadCls } from '../plan.ts';
import type { P } from '../poly.ts';
import { car } from '../roads.ts';
import { Occ, Site, T, bushes, crate, crater, face, fire, flag, glow, jersey, jig, junk, lampPost, oil, razor, rubble, ruin, sandbags, tent, tower, trees, truck, walk, type Era, type Pen } from './kit.ts';
import { garden, stadium } from './park.ts';
import { HUAYUAN_O } from './polys.ts';
import { hog } from './posts.ts';
import { trench } from './yumu.ts';

/** 地铁口：矮墙、台阶、扶手、弧形玻璃雨棚、立柱站牌。台阶从 −s 端进去往下 */
export function metro(p: Pen, o: { open: boolean; lit: boolean; seed: number }) {
  const m = p.f(), { open, lit, seed } = o, L = 7.2, W = 2.7, fine = p.lod > 1, st = { seed, wear: .9, green: .25 }; m.mat('plain', 'concrete_worn', T.conc, st); m.box(-L - 1.6, -.4, 0, 1.6, .1, W + .5); for (const e of [-1, 1]) m.box(0, -.4, e * W, L, .95, .2); m.box(L, -.4, 0, .2, .95, W + .2); m.mat('plain', 'concrete', mx(MC.concrete, MC.sand, .3), st); for (const e of [-1, 1]) m.box(0, .95, e * W, L + .1, 1.03, .27);
  // 往下的台阶：越往里越暗
  for (let i = 0; i < 18; i++) { const k = Math.max(.05, 1 - i / 11), s = -L + .4 + i * .78; m.mat('plain', 'concrete_worn', jig(T.conc, k * .8), { seed: i, wear: .8 }); m.box(s, .04 + .012 * (18 - i), 0, .3, .06 + .012 * (18 - i), W - .22); m.mat('plain', 'concrete', T.dark); m.box(s + .39, .03, 0, .1, .045, W - .22); }
  if (fine) { m.mat('metal', 'concrete', T.steel, { wear: .5 }); for (const t of [-W + .35, 0, W - .35]) { m.bar([-L, .95, t], [L * .4, .55, t], .05); for (let i = 0; i < 5; i++) m.bar([-L + i * 2.2, .1, t], [-L + i * 2.2, .95 - i * .09, t], .04); } }
  m.mat('metal', 'rust', mx(T.steel, MC.graphite, .3), { seed, wear: .8 }); const N = 6, A = p.lod > 2 ? 7 : 4, arc = (i: number, s: number) => { const w = Math.PI * i / A; return [s, 1.35 + Math.sin(w) * 1.75, -Math.cos(w) * (W + .05)]; };
  for (let i = 0; i <= N; i++) { const s = -L + i * L * 2 / N; for (const e of [-1, 1]) m.bar([s, .9, e * (W + .05)], [s, 1.4, e * (W + .05)], .1); for (let j = 0; j < A; j++) m.bar(arc(j, s), arc(j + 1, s), .1); } for (const j of [0, A >> 1, A]) m.bar(arc(j, -L), arc(j, L), .08);
  for (let i = 0; i < N; i++) for (let j = 0; j < A; j++) { if ((i * 7 + j * 3 + seed) % 5 < 2) continue; const s0 = -L + i * L * 2 / N, s1 = s0 + L * 2 / N, w = Math.PI * (j + .5) / A, q = [arc(j, s0), arc(j, s1), arc(j + 1, s1), arc(j + 1, s0)]; m.mat('curtain', 'concrete', mx(MC.vaultBlue, MC.alloy, .5), { seed: i + j, wear: .9, green: .3 }); for (const f of [1, -1]) face(m, q, [0, f * Math.sin(w), -f * Math.cos(w)]); }
  // 站牌
  const S0 = -L - 2.6; m.mat('metal', 'rust', T.iron, { wear: .6 }); m.box(S0, -.3, W + 1, .12, 5.2, .12); m.mat('plain', 'rust', mx(MC.vaultBlue, MC.graphite, .2), { seed, wear: .8 }); m.box(S0, 3.7, W + 1, .1, 5.3, .85, { bottom: true }); m.mat('plain', 'plaster', T.white, { wear: .7 }); for (const f of [-1, 1]) { m.box(S0 + f * .11, 4.55, W + 1, .012, 4.72, .6, { bottom: true }); m.bar([S0 + f * .11, 4.05, W + .6], [S0 + f * .11, 4.45, W + .85], .07); m.bar([S0 + f * .11, 4.45, W + .85], [S0 + f * .11, 4.12, W + 1], .07); m.bar([S0 + f * .11, 4.12, W + 1], [S0 + f * .11, 4.45, W + 1.15], .07); m.bar([S0 + f * .11, 4.45, W + 1.15], [S0 + f * .11, 4.05, W + 1.4], .07); }
  if (lit) for (const s of [-4.8, 0, 4.8]) glow(m, s, 2.95, 0, .7, .06, .1, 1); if (!open) { const r = rng(seed); m.mat('plain', 'rust', T.rust, { wear: 1 }); for (let i = 0; i < 9; i++) m.bar([-L - .2 + r() * .4, .2 + i * .24, -W], [-L - .2 + r() * .4, .3 + i * .24 + r() * .3, W], .1, .04); }
}
/** 风亭：混凝土方塔，百叶，检修门 */
export const vent = (p: Pen, h: number, seed: number) => { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { seed, wear: .9, green: .4 }); m.box(0, -.4, 0, 2.6, h * .42, 1.9); for (const s of [-2.45, 2.45]) for (const t of [-1.75, 1.75]) m.box(s, h * .42, t, .15, h, .15); m.box(0, h, 0, 3, h + .3, 2.3, { bottom: true }); m.mat('plain', 'concrete', T.dark); m.box(0, h * .42, 0, 2.2, h, 1.5); m.mat('metal', 'rust', mx(T.steel, MC.rust, .4), { wear: .9 }); const n = p.lod > 1 ? 9 : 4; for (let i = 0; i < n; i++) { const y = h * .42 + (i + .5) * h * .58 / n; for (const e of [-1, 1]) { m.bar([-2.3, y, e * 1.72], [2.3, y, e * 1.72], .03, .16); m.bar([e * 2.42, y, -1.6], [e * 2.42, y, 1.6], .03, .16); } } m.mat('plain', 'rust', mx(MC.olive, MC.graphite, .3), { wear: .9 }); m.box(1.2, .1, -1.92, .45, 2, .03); };
/** 迫击炮位 */
export const mortar = (p: Pen, seed: number) => { sandbags(p, Array.from({ length: 15 }, (_, k) => { const w = -2.7 + k * .386; return [Math.cos(w) * 1.9, Math.sin(w) * 1.9] as P; }), 4, seed); const m = p.f(); m.mat('metal', 'rust', T.iron, { wear: .5 }); m.limb([[-.25, .12, 0], [.55, 1.45, 0]], [.09, .08], 9, true); m.box(-.3, .02, 0, .3, .12, .3); for (const e of [-1, 1]) m.bar([.3, 1, 0], [.8, .05, e * .45], .04); for (let k = 0; k < 4; k++) crate(m, -.9, -.9 + k * .6, .34, .24, .22, T.olive, 0, seed + k); };

/** 防线的壕沟：前六条是三道防线（路西、路东各三段），后面是交通壕 */
const TR: P[][] = [
  [[300, 15], [307, 27], [303, 40], [311, 56], [315, 78], [309, 97], [300, 111], [303, 124], [291, 136]], [[303, -15], [297, -27], [306, -39], [299, -53], [287, -61], [292, -76], [281, -88], [284, -101]],
  [[236, 41], [229, 52], [240, 61], [234, 73], [219, 80], [225, 93], [211, 102], [215, 114], [203, 127]], [[236, -15], [242, -26], [232, -37], [239, -49], [232, -61], [227, -76], [217, -87], [221, -103]],
  [[123, 15], [118, 28], [125, 39], [119, 54], [123, 66], [114, 78], [120, 95], [131, 107], [127, 124]], [[152, -15], [147, -28], [157, -41], [161, -56], [154, -69], [160, -83], [148, -93], [151, -107]],
  [[240, 61], [253, 66], [261, 60], [274, 67], [287, 63], [296, 70], [311, 68]], [[232, -37], [220, -34], [209, -39], [195, -33], [181, -38], [170, -34], [157, -41]], [[239, -49], [254, -52], [262, -46], [275, -55], [287, -61]], [[211, 102], [196, 96], [186, 103], [171, 95], [157, 101], [146, 97], [131, 107]],
];

export function huayuan(ch: number, e: Era) {
  const S = new Site(e, HUAYUAN_O, 1.7), r = rng(183), occ = new Occ(), merc = ch < 183, ours = ch >= 183, line = ch >= 267, fight = ch >= 267 && ch < 284, calm = ch >= 284, hw = 9, old = ch < 284 ? 0 : ch < 420 ? .5 : .85;
  S.area([[-150, -128], [118, -120], [120, 128], [-150, 132]], mx(MC.concrete, T.grass, .62), .8); occ.line([[-150, 0], [330, 0]], hw + 4.5);
  for (const [a, b] of [[[-62, -128], [-62, 130]], [[104, -124], [104, 130]], [[-146, -70], [104, -70]], [[-146, 74], [104, 74]]] as [P, P][]) { S.street([a, b], 4.6, RoadCls.St, { ruin: .92 }); occ.line([a, b], 6.4); }
  // 站前广场、两个站口、风亭、站房
  S.area([[-22, -34], [44, -34], [44, -11], [-22, -11]], mx(MC.concrete, MC.graphite, .12), .92); S.area([[-24, 11], [48, 11], [48, 52], [-24, 52]], mx(MC.concrete, MC.graphite, .12), .92); for (let i = 0; i < 44; i++) S.spot(-22 + r() * 66, (r() < .4 ? -1 : 1) * (12 + r() * (i % 2 ? 20 : 38)), 1 + r() * 2.6, r() < .6 ? T.grass : T.mud, .6, .6, i);
  occ.add(-4, 18, 10); occ.add(10, 18, 8); S.put(2, 18, 0, 10, 1, p => metro(p, { open: ours || merc, lit: ours, seed: 2 })); occ.add(-2, -18, 10); occ.add(12, -18, 8); S.put(4, -18, Math.PI, 10, 1, p => metro(p, { open: false, lit: false, seed: 7 })); for (const [s, t, h] of [[36, 24, 4.6], [38, -26, 3.8], [-46, 40, 5.4]]) { occ.add(s, t, 5); S.put(s, t, 0, 4, 1, p => vent(p, h, s | 0)); }
  occ.bar(8, 41, 0, 17, 8, 1); S.bld(8, 41, 16, 7, 9.5, M.Box, 'shop', 'concrete_worn', mx(MC.concrete, MC.sand, .25), { keep: .72, wear: 1, green: .55, roof: 'concrete_worn', seed: 811 }); S.put(8, 32.6, 0, 16, 1, p => { const m = p.f(); m.mat('plain', 'concrete_worn', T.conc, { wear: .9, green: .3 }); m.box(0, 4, 0, 13, 4.35, 2.2, { bottom: true }); for (let i = 0; i < 6; i++) m.tube(-12 + i * 4.8, -.2, -1.7, .24, 4, .22, 9, false); m.mat('plain', 'rust', mx(MC.vaultBlue, MC.rust, .3), { wear: 1 }); for (let i = 0; i < 5; i++) if (i !== 3) m.box(-6 + i * 2.6, 4.5, -2.1, .85, 6, .08, { bottom: true }); });
  // 街区
  for (let i = 0; i < 5200; i++) { const s = -146 + r() * 248, t = -124 + r() * 250, k = r(), kind = k < .42 ? 'shop' : k < .8 ? 'flat' : 'office', a = kind === 'shop' ? 4.5 + r() * 4 : 7.5 + r() * 5, b = kind === 'shop' ? 4 + r() * 2.5 : 5.5 + r() * 2, d = r() < .65 ? 0 : 1.571; if (s > -27 && s < 51 && t > -36 && t < 53 || !occ.bar(s, t, d, a, b, i < 700 ? 1.6 : .8)) continue; if (r() < .17) rubble(S, s, t, a, b, 1.5 + r() * 2.4, i, d); else ruin(S, s, t, a, b, kind === 'shop' ? 1 + Math.floor(r() * 3) : 3 + Math.floor(r() * 5), kind, i + 1830, d, { keep: .3 + r() * .6, wear: 1, green: .35 + r() * .4, soot: r() < .4 ? .6 : .15 }); }
  for (let i = 0; i < 34; i++) { const s = -146 + r() * 300, t = (r() - .5) * 13; if (ours && Math.abs(t) < 5) continue; S.put(s, t, r() * .7 - .35, 3, 2, p => car(p.m, p.x, p.y, p.z, p.a, rng(i), p.lod, 1)); }
  // 佣兵的营地（183 以前），之后是联盟的站口守卫
  if (merc) { for (let i = 0; i < 5; i++) S.put(26 + (i % 3) * 7, 14 + Math.floor(i / 3) * 8, .2 * i, 4, 1, p => tent(p, { seed: i, c: mx(MC.graphite, MC.olive, .5), lit: .8 })); S.put(20, 24, 0, 3, 2, p => fire(p, true, true, 2)); S.put(-14, 12.5, -.6, 4, 1, p => sandbags(p, [[-3, 0], [0, -1], [3, 0]], 6, 3)); S.put(-20, 24, 0, 4, 2, p => junk(p, 1.8, 4)); }
  else { S.put(-12, 14, 2.6, 4, 1, p => sandbags(p, [[-3, 0], [0, -1.2], [3, 0]], 6, 3)); S.put(-12, 23, -2.6, 4, 1, p => sandbags(p, [[-3, 0], [0, 1.2], [3, 0]], 6, 5)); for (const [s, t, a] of [[-13, 28, 3.4], [26, 14, -.2], [24, 30, 1.2]]) S.put(s, t, a, 4, 1, p => lampPost(p, 5.6, true, true)); S.put(-18, 30, 0, 3, 2, p => flag(p, 7, T.blue, T.white)); S.put(28, 12.5, 0, 6, 1, p => truck(p, { load: 'crates', seed: 2 })); if (calm) S.put(40, 14, .1, 6, 1, p => truck(p, { load: 'canvas', seed: 5, c: T.blue })); for (let i = 0; i < 6; i++) S.put(20 + i * 1.3, 26 + (i % 2), 0, 2, 2, p => crate(p.f(), 0, 0, .5, .8, .5, i % 2 ? T.olive : T.plank, 0, i)); }
  // 南面的开阔地：西边田径场，东边小公园。底色用大小不一的草斑、土斑叠出来，外缘越过场地边界，看不出直边
  { const g = mx(T.grass, T.dirt, .48), d = mx(T.dirt, T.grass, .3), dry = mx(mx(MC.straw, MC.olive, .3), T.dirt, .45, .92), q = rng(419); for (let i = 0; i < 74; i++) { const s = 116 + q() * 210, e2 = i % 2 ? 1 : -1, t = e2 > 0 ? 18 + q() * 122 : -16 - q() * 100; S.spot(s, t, 11 + q() * 17, i % 4 === 0 ? dry : i % 4 === 1 ? d : g, .62, .5, i + 300, .6 + q() * .4); } for (let i = 0; i < 40; i++) { const k = i / 40, c = i % 3 === 0 ? d : i % 3 === 1 ? g : mx(MC.olive, T.grass, .4), at: P = k < .36 ? [112 + k / .36 * 215, 139 + q() * 8] : k < .64 ? [322 + q() * 10, 140 - (k - .36) / .28 * 240] : [326 - (k - .64) / .36 * 214, -104 - q() * 14]; S.spot(at[0], at[1], 6 + q() * 13, c, .6, .7, i + 380, .5 + q() * .5); } }
  for (let i = 0; i < 170; i++) { const s = 114 + r() * 212, t = i % 2 ? 14 + r() * 122 : -14 - r() * 92, k = r(); S.spot(s, t, 1.2 + r() * r() * 6, k < .4 ? mx(mx(MC.straw, MC.olive, .3), T.dirt, .3) : k < .7 ? T.dirt : mx(MC.olive, T.grass, .5), .5, .7, i + 520, .5 + r() * .5); }
  stadium(S, occ, 217, 80, old); garden(S, occ, 215, -62, old);
  // 沿场地边长起来的树：一丛一丛，把外面的街坊和场地隔开
  { const q = rng(733), clump: [number, number, number][] = []; for (const [s, t] of [[120, 134], [146, 139], [171, 133], [205, 140], [252, 137], [281, 141], [318, 60], [321, 112], [118, -108], [139, -116], [163, -112], [196, -119], [246, -113], [312, -30], [314, -60], [300, -98], [129, -20], [276, -22], [196, -26]] as P[]) for (let i = 0, n = 3 + q() * 5; i < n; i++) { const a = s + (q() - .5) * 17, b = t + (q() - .5) * 13; if (occ.free(a, b, 1.6)) { clump.push([a, b, 5.5 + q() * 7]); occ.add(a, b, 1.6); } } trees(S, clump, 47); }
  // 开阔地上的三道防线（267）
  if (line) {
    // 壕沟顺着地形和旧建筑走：南面一道贴着跑道弯和池塘外侧，中间一道斜穿球场，北面一道挡在街区前；几条交通壕把它们连起来
    for (const l of TR) { trench(S, l, Math.round(l[0][0] + l[0][1]), old); occ.line(l, 4.5); }
    for (const s of [268, 204, 140]) for (const e2 of [-1, 1]) S.put(s, e2 * hw * .5, 1.571, 6, 1, p => jersey(p, 3, s));
    TR.slice(0, 6).forEach((l, n) => { for (const i of [1, 3, 5]) { const [s, t] = l[i], k = n * 7 + i, L = r() * 9; S.put(s + 5.4, t, (r() - .5) * .7, 3, 1, p => { sandbags(p, Array.from({ length: 11 }, (_, q) => { const w = -1.75 + q * .35; return [Math.cos(w) * 2.4, Math.sin(w) * 2.4] as P; }), fight ? 6 : 4, k, mx(T.bag, T.grass, old * .35)); if (fight) { const m = p.f(.9); m.mat('metal', 'rust', T.iron); m.limb([[-.5, .3, 0], [1.3, .34, 0]], [.075, .03], 7, true); for (const w of [0, 2.4, -2.4]) m.bar([0, .2, 0], [Math.cos(w) * .7, -.9, Math.sin(w) * .7], .05); } }); if (fight && i < 5) S.put(s - 9, t + L, .4, 3, 1, p => mortar(p, k)); } });
    for (let i = 0; i < 46; i++) { const t = -88 + i * 4.7; if (Math.abs(t) > hw) { const s = 320 + 7 * noise2(t / 34, 3, 5) + (i % 2) * 4.5, a = r() * 3; if (r() < 1 - old * .45) S.put(s, t, a, 1.5, 2, p => hog(p, i)); } }
    for (const l of [[[323, 14], [327, 38], [321, 66], [326, 98], [317, 128]], [[316, -14], [321, -34], [313, -55], [315, -74], [303, -92]], [[246, 42], [251, 58], [245, 76], [233, 92], [229, 110], [218, 126]], [[252, -15], [256, -30], [249, -45]]] as P[][]) walk(l, 6.2, (u, t, w, i) => { if ((i * 7 % 10) / 10 > old * .6) S.put(u, t, w, 4, 2, p => razor(p, 6, i)); });
    for (let i = 0; i < 60; i++) { const s = 226 + r() * 100, t = -100 + r() * 236, R = 1 + r() * 2.2; if (Math.abs(t) > hw + 4 && occ.free(s, t, R + .6)) crater(S, s, t, R, i + 9, .9 - old * .8); } for (let i = 0; i < 26; i++) S.spot(240 + r() * 84, -96 + r() * 226, 3 + r() * 7, mx(T.char, T.dirt, .45 + old * .4), .42 - old * .2, .6, i);
    if (fight) { for (const [s, t] of [[128, -24], [130, 26]]) S.put(s, t, 0, 5, 1, p => tower(p, { h: 9, steel: true, lit: true, seed: s })); for (let i = 0; i < 4; i++) S.put(120, 34 + i * 9, 0, 4, 1, p => tent(p, { c: T.tarp, lit: .7, seed: i, wallH: 1 })); S.put(124, -34, 1.4, 6, 1, p => truck(p, { load: 'crates', seed: 6 })); for (let i = 0; i < 9; i++) S.put(118 + (i % 3), -46 - Math.floor(i / 3), 0, 1, 2, p => oil(p.f(), 0, 0, i % 2 ? T.rust : T.blue, i)); }
  }
  const tr: [number, number, number][] = []; for (let i = 0; i < 700; i++) { const s = -148 + r() * 474, t = -124 + r() * 254, open = s > 112; if (!occ.free(s, t, 1.4) || Math.abs(t) < hw + 3) continue; if (open && s > 129 && s < 305 && t > 34 && t < 127 && r() < .8) continue; if (r() < (open ? .16 + old * .1 : .2) && tr.length < 170) tr.push([s, t, 5 + r() * 7]); else if (r() < .4) bushes(S, s, t, 1.4 + r() * 2.2, 6, i, .7, .8); } trees(S, tr, 71);
}
