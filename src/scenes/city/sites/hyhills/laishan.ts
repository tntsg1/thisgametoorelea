// 莱山（十峰山最南一座，海拔一千米出头）山顶的炮兵阵地（752–772）。写到的只有：企业第 100 号山地师 1 团进驻莱山（752）；山顶有炮兵，离战场十几公里（756）；联军清到莱山市南郊以后战线往南走了（764、772）。
// 阵地怎么摆都是推测：六门炮朝南排成一道浅弧，后面是射击指挥所、弹药堆、帐篷和一块钢板拼的起降坪（山上没有路，东西靠空运）。772 章以后撤走，剩下炮位、垫板和空箱子。
// 局部坐标：原点在山顶，+s 朝东，+t 朝南。
import { place, type Place } from '../../kit.ts';
import { bushes, crate, flag, lattice, oil, razor, sandbags, tent } from '../../north/kit.ts';
import { hash3 } from '../../../../shared/noise.ts';
import { people } from '../xizhou/folk.ts';
import { command, lookout } from '../xizhou/hills.ts';
import { HUE, K, MC, Site, container, floodMast, jig, mx, noise2, rng, trees, truck, type P, type Pen, type RGB } from '../xizhou/lib.ts';
import { gun } from '../xizhou/war.ts';

const EARTH: RGB = mx(MC.soil, MC.sand, .35, .88), MUD: RGB = mx(MC.soil, MC.asphalt, .38, .8), GUN: RGB = mx(MC.alloy, MC.olive, .42, .9), NET: RGB = mx(K.olive, K.grass, .5);
export const LOT: P[] = Array.from({ length: 28 }, (_, i) => { const w = i / 28 * 6.283185; return [Math.cos(w) * 186, Math.sin(w) * 148] as P; });
/** 炮位：朝南的浅弧 */ export const GUNS: [number, number, number][] = [-125, -76, -26, 26, 76, 125].map((s, i) => [s, 76 - (s / 125) ** 2 * 22, Math.PI / 2 + s * -.0011 + (i % 2 ? .03 : -.03)]);
/** 起降坪 */ export const PAD: P = [-62, -88];

/** 伪装网：几根立杆撑着，破了一些洞，四边垂下来 */
export function net(p: Pen, A: number, B: number, H: number, seed: number) {
  const m = p.m, I = p.lod > 2 ? 9 : p.lod > 1 ? 6 : 3, J = p.lod > 2 ? 7 : p.lod > 1 ? 5 : 2, V = (i: number, j: number): number[] => { const u = i / I * 2 - 1, v = j / J * 2 - 1, e = Math.max(Math.abs(u), Math.abs(v)), s = u * A, t = v * B; return [s, p.h(s, t) + H * (1 - .55 * e ** 5) + .32 * noise2(i * .9 + seed, j * .9, 7) - .25 * Math.abs(Math.sin(u * 4.7) * Math.sin(v * 3.1)), t]; }; p.f(); m.mat('plain', 'grass', jig(NET, .85 + hash3(seed, 1, 2) * .25), { wear: 1, seed });
  for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) { if (p.lod > 1 && noise2(i * 1.7 + seed, j * 1.7, 8) > .4) continue; const q = [V(i, j), V(i, j + 1), V(i + 1, j + 1), V(i + 1, j)]; m.poly(q, [0, 1, 0]); m.poly([...q].reverse(), [0, -1, 0]); } if (p.lod < 2) return; m.mat('metal', 'rust', K.iron); for (const a of [-.72, 0, .72]) for (const b of [-.72, .72]) { const s = a * A, t = b * B, y = p.h(s, t); m.bar([s, y - .3, t], [s, y + H * .96, t], .07); }
}
/** 弹药堆：垫木上码着长箱子 */
const ammo = (p: Pen, n: number, seed: number) => { const m = p.f(), r = rng(seed); for (let i = 0; i < n; i++) crate(m, (i % 4) * 1.35 - 2, Math.floor(i / 4) % 3 * .42 - .4, .62, .19, .17, jig(K.olive, .85 + r() * .3), Math.floor(i / 12) * .36 + p.h(0, 0), i); };
/** 起降坪：一块块钢板拼起来，四边斜坡，漆着圆圈和十字 */
export function pad(p: Pen, old: number) {
  const m = p.f(), R = 15, y = Math.max(...[[-R, -R], [R, -R], [R, R], [-R, R], [0, 0]].map(q => p.h(q[0], q[1]))) + .14, N = p.lod > 1 ? 10 : 1, w = R / N; m.mat('plain', 'concrete_worn', EARTH, { wear: 1, green: .2 + old * .4 }); m.loft([[-R - 6, -R - 6], [R + 6, -R - 6], [R + 6, R + 6], [-R - 6, R + 6]], [[-R, -R], [R, -R], [R, R], [-R, R]], y - 3.2, y - .06, { flat: true });
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (old > .8 && hash3(i, j, 9) < .12) continue; m.mat('metal', 'rust', jig(mx(K.steel, MC.graphite, .3 + old * .2), .85 + hash3(i, j, 5) * .3), { seed: i * 11 + j, wear: .4 + old * .5, green: old * .3 }); const s = -R + (2 * i + 1) * w, t = -R + (2 * j + 1) * w; m.box(s, y - .08, t, w - .03, y + hash3(i, j, 3) * .02 * (1 + old * 2), w - .03); }
  if (p.lod < 1) return; m.mat('plain', 'concrete', jig(mx(MC.ceramic, MC.concrete, .2), 1 - old * .3), { wear: .5 + old * .5 }); const n = p.lod > 1 ? 40 : 14, a = 9.6, b = 10.3, Y = y + .05; for (let i = 0; i < n; i++) { if (old > .8 && hash3(i, 2, 8) < .4) continue; const u = i / n * 6.283185, v = (i + 1) / n * 6.283185; m.quad([[Math.cos(u) * a, Y, Math.sin(u) * a], [Math.cos(v) * a, Y, Math.sin(v) * a], [Math.cos(v) * b, Y, Math.sin(v) * b], [Math.cos(u) * b, Y, Math.sin(u) * b]].reverse(), [0, 1, 0], [[0, 0], [1, 0], [1, .5], [0, .5]]); } for (const [s, t] of [[4.4, .35], [.35, 4.4]]) m.box(0, Y - .03, 0, s, Y, t);
}
export const laishanTop: Place = place('hy:laishan', LOT, [752, 773, 900], (ch, e) => {
  if (ch < 752) return; const S = new Site(e, [0, 0], 0), live = ch < 773, old = live ? 0 : ch < 900 ? .6 : 1, r = rng(752);
  for (let i = 0; i < 34; i++) S.spot((r() * 2 - 1) * 140, -80 + r() * 150, 5 + r() * 12, i % 3 ? EARTH : MUD, live ? .3 : .14, .6, i, .6 + r() * .4);
  GUNS.forEach(([s, t, a], i) => {
    S.spot(s, t, 9, EARTH, live ? .85 : .4, .12, i + 3); if (live) S.put(s, t, a, 8, 1, p => gun(p, { c: GUN, seed: i, el: .62 }));
    S.put(s, t, a, 7, 1, p => sandbags(p, Array.from({ length: 13 }, (_, k) => { const w = -2.35 + k * .39; return [Math.cos(w) * 5.9, Math.sin(w) * 5.9] as P; }), live ? 5 : 3, i)); S.put(s - 8, t - 11, .1, 8, 1, p => { if (live) net(p, 6, 4.2, 3.1, i); if (live || i % 2) ammo(p, live ? 22 : 5, i); }); if (live) S.put(s + 7, t - 9, .4, 3, 2, p => { const m = p.f(); for (let k = 0; k < 9; k++) { m.mat('metal', 'rust', mx(MC.rust, MC.straw, .55, 1.1), { wear: .4 }); m.bar([(k % 5) * .3, .12 + Math.floor(k / 5) * .2, -.45], [(k % 5) * .3, .12 + Math.floor(k / 5) * .2, .45], .15); } });
  });
  S.put(-30, -6, .05, 10, 0, p => command(p, live, old)); S.put(PAD[0], PAD[1], .12, 24, 0, p => pad(p, old)); for (const [s, t] of [[-170, 30], [164, 34], [0, 122]]) S.put(s, t, 0, 4, 1, p => lookout(p, live));
  for (let i = 0; i < 9; i++) S.put(-152 + i * 38, 120 - ((i - 4) * 9.6) ** 2 * .026, -(i - 4) * .08, 20, 2, p => razor(p, 34, i, .1));
  if (live) {
    for (let i = 0; i < 10; i++) S.put(34 + (i % 5) * 15, -40 + Math.floor(i / 5) * 17, .05 * (i % 3 - 1), 5, 1, p => tent(p, { w: 5, d: 2.9, wallH: 1.5, h: 3.2, c: i % 3 ? mx(K.khaki, K.olive, .5) : HUE.corp, seed: i, lit: i % 2 ? .5 : .75 }));
    for (let i = 0; i < 4; i++) S.put(-108 - (i % 2) * 8, -44 - Math.floor(i / 2) * 4.2, 0, 4, 1, p => container(p, { c: i % 2 ? HUE.corp : GUN, office: i === 0, lit: i === 0, seed: i })); S.put(-84, -22, .3, 5, 1, p => { net(p, 7, 5, 3.4, 40); const m = p.f(); for (let i = 0; i < 8; i++) oil(m, (i % 4) * .8 - 2, Math.floor(i / 4) * .8 - .5, i % 3 ? K.olive : K.rust, i); });
    // 天线和对空警戒雷达
    S.put(-44, 12, 0, 7, 0, p => { const m = p.f(); m.mat('metal', 'rust', K.steel, { wear: .3 }); lattice(m, p.lod, [0, -.3, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], 15, .42, 12, .045, .22); m.bar([0, 14.6, 0], [0, 19, 0], .06); if (p.lod > 1) for (let i = 0; i < 3; i++) { const w = i * 2.09; m.bar([0, 13, 0], [Math.cos(w) * 7, p.h(Math.cos(w) * 7, Math.sin(w) * 7), Math.sin(w) * 7], .025); } m.mat('glow', 'concrete', [1, .12, .05], { lit: 1 }); m.box(0, 19, 0, .1, 19.2, .1, { bottom: true }); });
    S.put(-20, 22, .5, 4, 1, p => { const m = p.f(); m.mat('metal', 'rust', GUN, { wear: .3 }); m.box(0, .3, 0, 1.7, 1.5, 1.1, { bottom: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) m.bar([a * 1.4, .5, b], [a * 2.1, -.2, b * 1.7], .12); m.tube(0, 1.5, 0, .22, 3, .18, 10); m.mat('metal', 'concrete', HUE.corp, { wear: .2 }); m.box(0, 3, 0, 2.3, 5.1, .16, { bottom: true }); m.mat('plain', 'concrete', K.dark); if (p.lod > 1) for (let i = 0; i < 6; i++) m.box(0, 3.2 + i * .31, .17, 2.15, 3.36 + i * .31, .02, { bottom: true }); });
    floodMast(S, -40, -62, 9, true); floodMast(S, -84, -62, 9, true); S.put(-16, 4, 0, 3, 1, p => flag(p, 9, HUE.corp, HUE.union)); S.put(-26, -86, 2.8, 5, 1, p => truck(p, { c: HUE.corp, load: 'crates', seed: 3, lights: false })); S.put(-30, -60, .5, 5, 2, p => ammo(p, 34, 77));
    people(S, [...GUNS.map(([s, t]) => [s - 2, t - 5, 5, 4, 'corp'] as [number, number, number, number, 'corp']), [-28, 8, 9, 5, 'corp'], [60, -30, 28, 9, 'corp'], [-56, -60, 12, 6, 'corp']], 752);
  } else { for (let i = 0; i < 16; i++) S.put((r() * 2 - 1) * 120, -60 + r() * 130, r() * 6, 3, 2, p => { const m = p.f(); for (let k = 0; k < 3; k++) crate(m, k * 1.1, (k % 2) * .6, .6, .2, .18, K.old, 0, i + k); }); trees(S, Array.from({ length: old > .8 ? 60 : 16 }, (): [number, number, number] => { const w = r() * 6.28, d = 60 + r() * 118; return [Math.cos(w) * d * 1.02, Math.sin(w) * d * .8, 2 + r() * (old > .8 ? 5 : 2.5)]; }), 753); }
  bushes(S, 0, 0, 160, old ? 320 : 120, 752, .8, .9);
});
