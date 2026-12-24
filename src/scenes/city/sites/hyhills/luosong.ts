// 罗松山：岩石山，火炬教会残部最后守的地方，山上有战壕和防炮洞（801）；地势险要，比不上十峰山。
// 战壕的走向、防炮洞和指挥所的位置都是推测：主脊朝南、朝西两面陡，守的人把战壕开在坡沿上，防炮洞挖在背后。801 章被攻下，留下弹坑和烧黑的石头，以后慢慢长草。
// 局部坐标：原点在主脊上，+s 朝东，+t 朝南。
import { place, type Place } from '../../kit.ts';
import { bushes, crate, crater, flag, junk, lattice, log, razor, stump, tent } from '../../north/kit.ts';
import { boulder } from '../xizhou/bits.ts';
import { people } from '../xizhou/folk.ts';
import { adit, command, lookout, mortar } from '../xizhou/hills.ts';
import { K, MC, Site, jig, mx, noise2, rng, trees, type P, type RGB } from '../xizhou/lib.ts';
import { trench } from '../xizhou/war.ts';

const MUD: RGB = mx(MC.soil, MC.asphalt, .38, .8), STONE: RGB = mx(MC.concrete, MC.soil, .3, .82), CULT: RGB = mx(MC.rust, K.dark, .2, .95);
export const LOT: P[] = [[-262, -205], [-120, -230], [120, -200], [290, -60], [300, 150], [170, 218], [20, 212], [-120, 160], [-232, 70], [-262, -70]];
/** 坡沿上的主战壕：从西沿拐到南沿 */
export const FRONT: P[] = [[-222, -168], [-198, -118], [-186, -66], [-172, -14], [-160, 34], [-134, 74], [-96, 98], [-54, 120], [-12, 138], [34, 150], [80, 160], [126, 158], [172, 146], [214, 126]];
/** 第二道和交通壕 */
export const BACK: P[][] = [[[-122, -60], [-104, -14], [-72, 26], [-28, 52], [22, 66], [74, 76], [128, 74]], [[-104, -14], [-140, 4], [-166, 6]], [[-28, 52], [-38, 82], [-26, 108], [-34, 126]], [[74, 76], [84, 104], [74, 128], [82, 156]]];
export const luosongTop: Place = place('hy:luosong', LOT, [791, 801, 802, 900], (ch, e) => {
  if (ch < 791) return; const S = new Site(e, [0, 0], 0), live = ch < 802, hot = ch >= 801 && ch < 900, old = live ? 0 : ch < 900 ? .55 : 1, r = rng(801);
  for (let i = 0; i < 40; i++) S.spot(-200 + r() * 430, -150 + r() * 320, 4 + r() * 12, i % 3 ? STONE : MUD, old > .8 ? .14 : .3, .6, i, .6 + r() * .4);
  // 敌人从西南两面上来：主战壕走向的右手边
  trench(S, FRONT, 1, 801, old); BACK.forEach((q, i) => trench(S, q, i === 1 ? -1 : 1, 810 + i, Math.min(1, old + .1)));
  for (const [s, t, a] of [[-128, -98, 2.2], [-96, -52, 2.5], [-50, 2, 2.9], [-10, 24, 3.1], [44, 34, 3.2], [98, 44, 3.3], [152, 92, 3.5]]) S.put(s, t, a, 9, 1, p => adit(p, Math.round(s + 130), live && s % 4 !== 0, old));
  S.put(20, -26, .1, 10, 0, p => command(p, live, old)); for (const [s, t] of [[-206, -100], [-116, 88], [58, 158], [220, 118]]) S.put(s, t, 0, 4, 1, p => lookout(p, live));
  if (live) { for (let i = 0; i < 5; i++) S.put(-60 + i * 34, -4 + (i % 2) * 6, i * .3, 4, 1, mortar); S.put(2, -40, 0, 4, 1, p => flag(p, 9, CULT, K.dark)); for (let i = 0; i < 9; i++) S.put(40 + (i % 3) * 13, -96 + Math.floor(i / 3) * 14, .08 * (i % 3 - 1), 4, 1, p => tent(p, { w: 3.4, d: 2.3, c: i % 2 ? K.tarp : mx(K.khaki, MC.graphite, .3), seed: i, lit: i % 3 ? 0 : .45 })); S.put(-6, -20, 0, 6, 1, p => { const m = p.f(); m.mat('metal', 'rust', K.iron); lattice(m, p.lod, [0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], 9, .36, 9, .035, .2); m.bar([0, 9, 0], [0, 12, 0], .05); }); people(S, [[20, -14, 12, 6, 'civ'], [-120, 40, 40, 9, 'civ'], [40, 130, 60, 10, 'civ'], [60, -80, 22, 7, 'civ']], 801); }
  if (hot) for (let i = 0; i < 46; i++) { const a = r() < .55; crater(S, a ? -40 + r() * 270 : -236 + r() * 90, a ? 60 + r() * 130 : -160 + r() * 230, 1.8 + r() * 3.4, i + 801, live ? .85 : .5); }
  for (let i = 0; i < 8; i++) S.put(-150 + i * 46, i < 2 ? 100 - i * 4 : 176 - Math.abs(i - 5) * 5, .1 * (i % 3 - 1), 14, 2, p => razor(p, 26, i, .15));
  // 露出来的岩石：沿坡沿成片，山顶上零散
  for (let i = 0; i < 70; i++) { const rim = i < 44, q = FRONT[Math.floor(r() * FRONT.length)], s = rim ? q[0] + (r() - .5) * 60 : -190 + r() * 420, t = rim ? q[1] + 12 + r() * 34 : -190 + r() * 330, R = (rim ? 1.2 : .7) + r() ** 2 * (rim ? 5 : 2.6); if (!rim && Math.hypot(s - 20, t + 26) < 16) continue; S.put(s, t, r() * 6, R * 1.3, R > 2 ? 1 : 2, p => boulder(p, R, R * (.5 + (i % 5) * .12), i, jig(STONE, hot && i % 3 === 0 ? .6 : .9 + (i % 4) * .05), .1 + old * .25)); }
  if (!live) { for (let i = 0; i < 14; i++) S.put(-150 + r() * 340, -90 + r() * 200, r() * 6, 3, 2, p => i % 2 ? junk(p, 1.8, i) : crate(p.f(), 0, 0, .55, .4, .35, K.old, 0, i)); for (let i = 0; i < 22; i++) S.put(-200 + r() * 420, -170 + r() * 320, r() * 6, 5, 2, p => { if (i % 3) stump(p, .2, i); else log(p.f(), [0, .2, 0], [4.6, .24, 1.1], .18, 7, ch < 900 ? K.char : K.old, i); }); trees(S, Array.from({ length: old > .8 ? 46 : 8 }, (_, i): [number, number, number] => [-190 + r() * 420, -190 + r() * 300 + 6 * noise2(i, 1, 3), 2 + r() * (old > .8 ? 4.5 : 2)]), 802); }
  bushes(S, 0, -20, 200, old ? 300 : 110, 801, .6, .85);
});
