// 城西北边上：402 章飞艇右翼断裂，碎片落在过河的路口；同一夜二十二架运输机在离飞艇约一公里处被击落，其中一架摔在城边的旧田里。
// 飞艇本身、锚坑和驻地在 x < −5320，归落叶城一侧。406–409 章飞艇把大块断翼吊回去修好飞走，留在这里的是蒙皮、翼肋、短舱和桨；以后被人一块块切走（拆解的经过是推测）。
// 落点按飞艇的位置和风向推的，都在离飞艇一到两公里内。
import { place, type Place } from '../../kit.ts';
import { Occ, bushes, crane, crater, fire, junk, pile, rubble, ruin, tent, trees, truck } from '../../north/kit.ts';
import { people } from '../xizhou/folk.ts';
import { shine } from '../xizhou/lib.ts';
import { MC, Site, T, jig, lane, mx, overgrown, rng, rowsAlong, toLine, type Era, type P, type RGB } from './lib.ts';
import { lotOf } from './plan.ts';
import { barrel, nacelle, wing } from './wreck.ts';

/** 飞艇的蒙皮：浅灰漆，大片熏黑 */
const HULL: RGB = mx(MC.alloy, MC.ceramic, .3, .74), OD: RGB = mx(MC.alloy, MC.olive, .3, .72);
/** 切下来码齐的铝板 */
const plates = (S: Site, s: number, t: number, a: number, n: number, seed: number) => S.put(s, t, a, 4, 1, p => { const m = p.f(), r = rng(seed); m.mat('plain', 'bark', T.old, { wear: .9 }); for (const x of [-1.6, 1.6]) m.box(x, 0, 0, .1, .16, 1.4); for (let i = 0; i < n; i++) { m.mat('plain', 'rust', jig(HULL, .8 + r() * .35), { seed: i + seed, wear: 1, soot: r() * .5 }); m.box((r() - .5) * .4, .16 + i * .07, (r() - .5) * .3, 2.2 - r() * .5, .21 + i * .07, 1.3 - r() * .3); } });

function wreck(ch: number, e: Era) {
  const L = lotOf('wing'), S = new Site(e, [L.x, L.z], L.r), r = rng(402), c = Math.cos(L.r), d = Math.sin(L.r), loc = (x: number, z: number): P => [(x - L.x) * c + (z - L.z) * d, (z - L.z) * c - (x - L.x) * d], down = ch >= 402, cut = ch >= 406, old = ch >= 414, occ = new Occ(), road: P[] = [[-4502, -3170], [-4481, -2640]].map(v => loc(v[0], v[1])), off = (s: number, t: number) => toLine(road, s, t);
  S.area([[-87, -71], [87, -71], [87, 71], [-87, 71]], mx(T.dirt, T.grass, .5), .8);
  if (down) { for (const [s, t, R] of [[-6, 0, 26], [34, -26, 15], [-42, 34, 13]]) occ.add(s, t, R * .8); }
  // 路口的旧房子：断翼从一排平房上犁过去
  rowsAlong(S, occ, road, 9, 402, { fl: [1, 3], kinds: ['house', 'shop', 'flat'], gap: .4, skip: (s, t) => Math.abs(t) > 62, look: (s, t) => down && Math.hypot(s, t) < 46 ? { keep: .3 + r() * .4, soot: .7, wear: 1 } : {} });
  if (!down) rowsAlong(S, occ, [[-60, 14], [-20, 6]], 1, 403, { fl: [1, 2], kinds: ['house'] }); else { rubble(S, 17, 5, 9, 6, 2.6, 31, .2); rubble(S, -30, 12, 11, 5, 2, 32, -.1); }
  overgrown(S, occ, 86, 70, 404, .7, (s, t) => Math.min(off(s, t) - 12, down ? toLine([[-34, -6], [24, 4], [40, -30]], s, t) - 17 : 99)); lane(S, road, 9);
  if (down) {
    const k = old ? .16 : cut ? .5 : .82, soot = old ? .2 : .7; S.area([[-44, -9], [-8, -15], [26, -10], [33, 3], [12, 13], [-38, 12]], mx(T.mud, MC.graphite, .55), old ? .5 : .9);
    // 主梁段：四十来米，斜插进路基，一头压在房子的废墟上
    S.put(-4, 0, .16, 24, 0, p => wing(p, old ? 34 : 42, 13, 10, 3.4, k, 2, { c: HULL, soot, roll: .2, dy: .4, green: old ? .3 : 0, rib: .13, step: 2 })); if (!cut) S.put(36, -26, 1.1, 14, 0, p => wing(p, 21, 9, 5, 2.4, .8, 5, { c: HULL, soot, roll: -.3, dy: .2, rib: .12, step: 1.8 })); else S.put(36, -26, 1.1, 14, 0, p => wing(p, 15, 8, 6, 2.1, old ? .1 : .3, 5, { c: HULL, soot, roll: -.3, rib: .12, step: 1.8, green: old ? .4 : 0 }));
    // 并排的螺旋桨短舱掉在四处
    ([[-40, 32, .5, 1.15], [21, 24, 2.3, 1.15], [58, 6, -.9, 1], [-62, -24, 1.9, 1.1]] as const).forEach(([s, t, a, R], i) => { if (old && i % 2) { S.put(s, t, a, 3, 2, p => junk(p, 2.4, i + 40)); return; } S.put(s, t, a, 5, 1, p => nacelle(p, 5.4, R, 3.1, i + 1, { soot })); crater(S, s + 1, t, 3, i + 140, old ? .1 : .7); });
    for (let i = 0; i < (old ? 26 : 60); i++) { const w = r() * 6.283, D = 8 + r() ** .7 * 62, s = Math.cos(w) * D, t = Math.sin(w) * D * .8, l = .5 + r() * r() * 2.6; if (Math.abs(s) > 84 || Math.abs(t) > 68) continue; S.put(s, t, r() * 6.28, l + .5, 2, p => { const m = p.f(); m.mat('plain', 'rust', jig(HULL, .7 + r() * .4), { seed: i, wear: 1, soot: soot * r() }); m.bar([-l, .06, 0], [l, .1 + r() * .5, (r() - .5) * .8], .5 + r() * 1.1, .035); }); }
    if (cut && !old) { // 拆解：吊机、气割、码好的板子、拉货的卡车（推测）
      S.put(-14, 24, 0, 16, 0, p => { crane(p, 15, 13, -1.2, 7); }); S.put(4, 22, .1, 4, 1, p => truck(p, { load: 'none', c: T.blue })); S.put(16, 34, 1.5, 4, 1, p => truck(p, { load: 'crates', c: T.olive, seed: 4 })); for (const [s, t, a, n] of [[-28, 30, .1, 16], [-28, 35, .06, 9], [28, 14, 1.4, 12]]) plates(S, s, t, a, n, n); S.put(-46, 52, .3, 4, 1, p => tent(p, { w: 4, d: 6, c: T.blue, lit: .3 })); S.put(-36, 54, -.2, 3, 1, p => tent(p, { w: 3, d: 4, c: T.khaki, seed: 3 })); shine(S, 2, .5); S.put(-40, 46, 0, 1.4, 1, p => fire(p, true, true)); shine(S, .8, .8); people(S, [[-8, 14, 4, 5, 'worker'], [-26, 26, 3, 3, 'worker'], [-40, 48, 3, 3, 'civ']], 71);
    } else if (old) { plates(S, -28, 32, .1, 4, 5); S.put(-14, 26, .4, 3, 2, p => pile(p, 2.4, .8, 'rust', jig(HULL, .7), 6)); bushes(S, -2, 1, 11, 60, 91, .7, .9); bushes(S, -14, 4, 6, 30, 92, .6, 1); trees(S, [[-10, -8, 6], [12, 9, 5], [-28, -12, 7]], 93); }
    else { S.put(-2, 12, 0, 1.6, 1, p => fire(p, ch < 404)); }
  }
}
/** 运输机：四发、上单翼，机身摔成三截，划出一道长沟 */
function plane(ch: number, e: Era) {
  const L = lotOf('plane'), S = new Site(e, [L.x, L.z], L.r), r = rng(22), down = ch >= 402, cut = ch >= 406, old = ch >= 414, occ = new Occ(); S.area([[-81, -55], [81, -55], [81, 55], [-81, 55]], mx(T.grass, T.dirt, .4), .7);
  if (down) { S.area([[-76, -3], [-40, -4.4], [-8, -3.6], [22, -5], [34, 0], [24, 6], [-10, 4], [-44, 3], [-76, 2]], mx(T.mud, MC.graphite, .45), old ? .45 : .9); for (let i = -7; i < 4; i++) occ.add(i * 11, 0, 8); occ.add(24, 20, 9); occ.add(20, -22, 10); }
  overgrown(S, occ, 79, 53, 405, .85, (s, t) => down ? Math.min(toLine([[-76, 0], [22, 0]], s, t) - 15, Math.hypot(s - 21, t + 17) - 15, Math.hypot(s + 4, t - 12) - 13) : 9); ruin(S, 58, -38, 7, 5, 1, 'house', 131, .4, { keep: .5, green: .6 }); ruin(S, 66, 30, 6, 4.6, 2, 'house', 132, -.3, { green: .6 }); rubble(S, -58, 36, 6, 5, 1.6, 133);
  if (!down) return; const k = old ? .22 : cut ? .5 : .86, soot = old ? .25 : .65, g = old ? .4 : 0;
  for (const s of [-1, 1]) S.put(-34, s * 5.4, .03 * s, 20, 1, p => { const m = p.f(); m.mat('plain', 'dirt', jig(T.dirt, .9), { wear: .7, green: g }); for (let i = 0; i < 9; i++) { const x = -20 + i * 5, a = p.h(x, 0), h = .5 + .5 * Math.sin(i * 1.7) ** 2; m.loft([[x - 2.7, -1.3], [x + 2.7, -1.3], [x + 2.7, 1.3], [x - 2.7, 1.3]], [[x - 2, -.3], [x + 2, -.3], [x + 2, .3], [x - 2, .3]], a - .3, a + h); } });
  S.put(-2, .6, .1, 9, 0, p => barrel(p, 12.5, 1.75, 1.75, k, 3, { c: OD, soot, sink: .5, green: g })); S.put(12.5, 3.4, .55, 5, 0, p => barrel(p, 7, 1.7, .55, k * .9, 7, { c: OD, soot, sink: .7, green: g })); S.put(-21, -2.6, -.35, 8, 0, p => { barrel(p, 11, .5, 1.6, k, 11, { c: OD, soot, sink: .1, green: g }); const m = p.f(); m.mat('plain', 'rust', jig(OD, .95), { wear: 1, soot: soot * .5, green: g }); if (!old) { for (const f of [-1, 1]) { m.poly([[-5, 1.8, f * .06], [-1.6, 2.4, f * .06], [-3.8, 6.6, f * .06], [-5.6, 6.6, f * .06]], [0, 0, f]); } } for (const f of [-1, 1]) m.bar([-4.6, 1.7, f * .4], [-5.2, 1.9 + (f > 0 ? .9 : -.7), f * 4.6], 1.8, .12); });
  S.put(18, -20, .9, 9, 0, p => wing(p, 15, 3.6, 2.2, .75, k, 4, { c: OD, soot, roll: .12, green: g, step: 1.2 })); S.put(-4, 12, 1.35, 7, 0, p => wing(p, 11, 3.8, 3, .75, k * .9, 9, { c: OD, soot, roll: -.2, green: g, step: 1.2 })); ([[24, 19, 1], [28, -13, 2], [-13, 16, 3], [6, -10, 4]] as const).forEach(([s, t, i]) => { if (old && i > 2) return; S.put(s, t, i * 1.7, 3, 1, p => nacelle(p, 3.2, .62, 2, i + 5, { soot })); });
  crater(S, 16, 4, 4.2, 151, old ? .1 : .8); for (let i = 0; i < 34; i++) { const s = -50 + r() * 100, t = (r() + r() - 1) * 34, l = .4 + r() * 1.3; S.put(s, t, r() * 6.28, l + .4, 2, p => { const m = p.f(); m.mat('plain', 'rust', jig(OD, .7 + r() * .4), { seed: i, wear: 1, soot: soot * r() }); m.bar([-l, .05, 0], [l, .08 + r() * .4, (r() - .5) * .6], .3 + r() * .8, .03); }); }
  if (cut && !old) { S.put(4, 14, 1.2, 4, 1, p => truck(p, { load: 'crates', c: T.khaki, seed: 6 })); plates(S, 12, 14, .3, 9, 8); people(S, [[2, 6, 3, 4, 'worker'], [12, 11, 2, 2, 'worker']], 72); } else if (old) { bushes(S, -2, 1, 6, 30, 95, .6, .9); bushes(S, -21, -2, 5, 26, 96, .7, .8); trees(S, [[-9, 5, 5], [8, -3, 4], [-28, 3, 6]], 97); }
}
export const ship: Place[] = [place('wing', lotOf('wing').p, [402, 404, 406, 414], wreck), place('plane', lotOf('plane').p, [402, 406, 414], plane)];
