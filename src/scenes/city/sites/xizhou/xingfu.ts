// 幸福之家（336）：原文只提到名字，说它是几十到几百人的幸存者社区。
// 位置、房子的样子、院子里的摆设都是推测：旧城东边、去天水市的路旁一栋战前的宿舍楼，窗户用木板和铁皮补过，外面围一圈木栅，院里种菜。
// 局部坐标转了 180 度：+t 朝北，路在那一边；+s 朝西。
import { bushes, barrow, cabin, crate, fire, laundry, palisade, stump, tower, trees, truck, well, woodpile, ruin } from '../../north/kit.ts';
import { place, type Place } from '../../kit.ts';
import { RoadCls } from '../../site.ts';
import { DUST, EARTH, OLDC, PAVE, lineSign, litter } from './bits.ts';
import { field } from './crops.ts';
import { people } from './folk.ts';
import { XINGFU, XINGFU_O as O } from './plan.ts';
import { HUE, K, MC, Site, jig, mx, rng, shine, type P, type Pen, type RGB } from './lib.ts';

const WALL: RGB = mx(MC.canvas, MC.concrete, .45, .95), PATCH: RGB[] = [mx(HUE.zinc, K.rust, .35), K.plank, mx(MC.vaultBlue, MC.concrete, .5), K.old];
/** 楼面上补的东西：窗洞上的木板和铁皮、伸出来的烟管、阳台上的菜箱。楼的半长 A、半宽 B，每层 3 米 */
function patches(p: Pen, A: number, B: number, n: number) {
  const m = p.f(), r = rng(3361); for (const e of [-1, 1]) for (let f = 0; f < n; f++) for (let i = 0; i < 11; i++) { const s = -A + (i + .5) * 2 * A / 11, y = .9 + f * 2.9, k = r(), a = r(); if (k < .34) { m.mat('plain', k < .2 ? 'bark' : 'corrugated', jig(PATCH[Math.floor(a * 4)], .85 + a * .3), { wear: .8, seed: i }); m.box(s, y, e * (B + .07), .95, y + 1.5, .05); } else if (k < .46) { m.mat('metal', 'rust', K.iron, { wear: .9 }); m.limb([[s, y + 1.2, e * B], [s, y + 1.2, e * (B + .6)], [s, y + 2.6, e * (B + .6)]], [.09, .09, .09], 6); } else if (k < .62 && f) { m.mat('plain', 'bark', K.plank, { wear: .8 }); m.box(s, y - .35, e * (B + .4), .9, y + .05, .32, { bottom: true }); m.mat('plain', 'grass', mx(MC.olive, MC.straw, .3), { wear: .3 }); m.box(s, y + .05, e * (B + .4), .8, y + .32, .24); } else if (k < .8) { m.mat('lamp', 'concrete', [1, .8, .5], { lit: .45 }); m.box(s, y + .1, e * (B + .03), .6, y + 1.2, .02); } }
  // 门：雨棚、手写的招牌、台阶
  m.mat('plain', 'concrete_worn', OLDC, { wear: .8 }); for (let i = 0; i < 3; i++) m.box(0, -.6, B + 1 - i * .3, 2.6, .16 + i * .16, 1.4 - i * .3); m.mat('plain', 'corrugated', mx(HUE.zinc, K.rust, .3), { wear: .8 }); m.box(0, 3, B + 1.1, 3, 3.08, 1.3, { bottom: true }); m.mat('plain', 'bark', K.log, { wear: .7 }); for (const e of [-1, 1]) m.bar([e * 2.7, 0, B + 2.2], [e * 2.7, 3, B + 2.2], .14); m.mat('plain', 'bark', K.dark, {}); m.box(0, .5, B + .06, 1.1, 2.7, .05);
  m.mat('plain', 'bark', jig(K.plank, .95), { wear: .6 }); m.box(0, 3.15, B + 2.3, 3.6, 4.5, .08, { bottom: true }); lineSign(p.at(0, B + 2.4, 0, true, 3.35), '幸福之家', .95, mx(MC.rust, MC.hazard, .2, .95));
  // 屋顶：接雨水的桶、太阳能板、晾衣绳
  const y = n * 2.9 + .05; for (let i = 0; i < 5; i++) { m.mat('plain', 'plaster', [HUE.white, mx(MC.vaultBlue, MC.ceramic, .3)][i % 2], { wear: .5 }); m.tube(-A + 4 + i * 2.2, y, -B * .4, .7, y + 1.5, .7, 12); } m.mat('metal', 'concrete', mx(MC.vaultBlue, MC.graphite, .55, .8), { wear: .2 }); for (let i = 0; i < 6; i++) m.poly([[4 + i * 2.1, y + .4, 1.8], [5.9 + i * 2.1, y + .4, 1.8], [5.9 + i * 2.1, y + 1.5, -.4], [4 + i * 2.1, y + 1.5, -.4]]);
}
export const xingfu: Place = place('xz:xingfu', XINGFU, [], (_ch, e) => {
  const S = new Site(e, O, Math.PI), r = rng(336); S.street([[51, 101], [58, 76], [62, 48], [54, 30], [44, 26], [20, 25], [-6, 24]], 2.2, RoadCls.Dirt);
  S.area([[-40, -26], [42, -28], [50, 30], [4, 38], [-44, 30]], mx(DUST, EARTH, .45), .85); S.area([[-10, 3], [12, 3], [10, 26], [-8, 26]], PAVE, .8); for (let i = 0; i < 16; i++) S.spot((r() - .5) * 84, (r() - .5) * 56, 2 + r() * 4, r() < .5 ? mx(EARTH, MC.olive, .5) : jig(DUST, .9), .5, .5, i);
  ruin(S, 0, -8, 24, 7, 4, 'flat', 3360, 0, { keep: 1, green: .12, soot: .05, tint: WALL }); S.put(0, -8, 0, 27, 0, p => patches(p, 24, 7, 4));
  // 院里的木屋、棚子和菜地
  const H: [number, number, number, number, number][] = [[-37, 6, 1.6, 3.4, 2.6], [-36, 19, 1.5, 3, 2.4], [38, -6, -1.6, 3.6, 2.6], [38, 9, -1.5, 3, 2.5], [-24, -27, 3.1, 3.6, 2.6], [22, -28, 3.2, 3.2, 2.5]]; H.forEach(([s, t, a, w, d], i) => S.put(s, t, a, w + 2, 0, p => cabin(p, { w, d, seed: 336 + i, roof: (['tin', 'plank', 'turf'] as const)[i % 3], wall: i % 2 ? 'plank' : 'log', chim: true, lit: .7 })));
  for (const [s, t, a, b, id, k] of [[-22, 20, 9, 6, 'bed', 1], [-20, 34, 12, 5, 'yam', 2], [22, 36, 14, 6, 'bed', 3], [0, -38, 22, 7, 'wheat', 4]] as const) field(S, s, t, .02 * k, a, b, id, 40 + k);
  S.put(16, 17, 0, 3, 1, well); S.put(27, 16, .2, 4, 2, p => laundry(p, 7, 5)); S.put(-14, 9, 1.4, 4, 2, p => laundry(p, 6, 8)); shine(S, 1.3, 2.2, S.put(6, 14, 0, 2.6, 2, p => fire(p, true, true, 3))); for (const [s, t, k] of [[8, 11.6, 1], [3.6, 15.6, 2], [8.6, 16.4, 3]] as const) S.put(s, t, k, 1, 2, p => stump(p, .3, k)); S.put(-30, 12, 1.5, 3, 2, p => woodpile(p, 3.2, 1.3, 7)); S.put(31, 2, .1, 3, 2, p => woodpile(p, 2.6, 1.1, 9)); S.put(20, 9, .3, 4, 2, p => barrow(p, 4)); S.put(-4, 20, 0, 3, 2, p => { for (let i = 0; i < 6; i++) crate(p.f(), (i % 3) * 1.1 - 1.1, i > 2 ? .9 : -.3, .45, .6, .4, i % 2 ? K.plank : K.old, 0, i); });
  // 木栅、大门、瞭望台
  palisade(S, [[52, 19], [56, -4], [48, -36], [26, -48], [-26, -49], [-48, -34], [-52, 4], [-44, 38], [-18, 46], [26, 47], [46, 38]], 2.7, { seed: 9 }); S.put(47, 16, .3, 4, 0, p => tower(p, { h: 5.6, seed: 4, lit: true })); S.put(70, 30, 1.4, 5, 1, p => truck(p, { c: mx(K.rust, K.olive, .4), seed: 9, load: 'none' }));
  people(S, [[6, 14, 8, 5, 'civ'], [-22, 20, 5, 7, 'worker'], [22, 34, 5, 8, 'worker'], [30, 12, 5, 6, 'civ'], [0, 6, 4, 4, 'civ'], [-34, 12, 4, 5, 'civ']], 336); litter(S, 0, 10, 40, 24, 18, 336); bushes(S, -60, 20, 9, 30, 3, .8, .9); bushes(S, 30, -56, 10, 30, 4, .8, .9);
  trees(S, [[-62, -10, 9], [-58, 40, 10], [60, -30, 9], [10, -60, 10], [-34, -58, 9], [12, 60, 9], [70, 10, 8], [-30, 56, 8]] as [number, number, number][]);
});
