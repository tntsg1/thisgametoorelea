// 清泉市北二环边上的地铁站口。括号里的数字是章号。
// 原文写到的：北二环边上是破败的街道（635）；一带有坍塌的高架路桥，附近有通往地下、一片漆黑的地铁站（639）；浪潮时子实体从二环到三环之间各个地铁站口涌出来（633）；第 640 章母巢死去。
// 推测的：站口占哪个街坊、站房和站前广场的样子、残楼和公交站台、菌毯铺到哪里、死后多久散掉。塌掉的高架是环线本身（roads.ts），这里只补掉在广场边上的几块桥面板。
import { rng } from '../../../shared/noise.ts';
import { sign } from '../home/jushi_kit.ts';
import { joints } from '../home/kit.ts';
import { metro, vent } from '../north/huayuan.ts';
import { bushes, face, jig, lampPost, rubble, ruin, Site, T, trees, type Era, type Pen } from '../north/kit.ts';
import { titan } from '../home/dawn_late.ts';
import { yard } from '../out/ground.ts';
import { C as MC, mx } from '../pal.ts';
import { curve } from '../poly.ts';
import { RoadCls } from '../site.ts';
import { CON, fruit, mat, old, slab, stubs, wrecks } from './bits.ts';
import { RING2_A, RING2_O } from './polys.ts';

const E90 = Math.PI / 2, BLUE = mx(MC.vaultBlue, MC.graphite, .2, .9), WALL = mx(MC.ceramic, MC.sand, .3, .82);
/** 站房：钢架撑着折板屋顶，东头两跨塌到地上；里面是黑的，扶梯口朝下 */
function hall(p: Pen) {
  const m = p.f(), L = p.lod, r = rng(639); m.mat('plain', 'concrete_worn', jig(CON, .85), old(1)); m.box(0, -.8, 0, 25, .35, 10); for (let i = 0; i < 3; i++) m.box(0, -.8, 10.4 + i * .8, 25 + i * .8, .22 - i * .13, .4);
  m.mat('plain', 'concrete_worn', WALL, old(2)); m.box(-4, 0, -9.6, 21, 8.4, .4); m.box(-24.6, 0, -3, .4, 8.4, 7); m.box(-15, 0, -5.4, 4.2, 5.2, 4.2);
  // 柱子和折板：每跨 8 米，一边高一边低；最东两跨垮下来斜搭在地上
  for (let i = 0; i < 6; i++) { const s = -20.6 + i * 8.2, fall = i > 3; m.mat('metal', 'rust', mx(T.steel, MC.rust, .3), old(i, 0)); for (const t of [-8.4, 8.4]) { if (fall && t > 0) { m.bar([s - 3, .3, t], [s + 2, 1.4 + i * .3, t + 2.6], .3); continue; } m.box(s, .3, t, .24, fall ? 5 : 8.6, .24); } if (i > 4) break; const y = fall ? 4.6 : 9, roll = fall ? -.34 : 0; for (const e of [-1, 1]) slab(m, [s + 4.1 + e * 1.95, y + (fall ? -1.4 * e : 0), fall ? 2 : 0], 0, fall ? .26 : 0, e * .36 + roll, 2.2, 10.6, .22, jig(CON, .92 + e * .05), i * 3 + e, { mat: 'plaster' }); if (L > 1 && !fall) for (const t of [-8.4, 0, 8.4]) m.bar([s, 8.5, t], [s + 8.2, 8.5, t], .16); }
  if (L < 1) return;
  // 玻璃幕只剩框子；扶梯口是个黑洞，三道扶手伸下去
  p.f(); m.mat('metal', 'concrete', mx(T.steel, MC.graphite, .4), old(3, 0)); for (let i = 0; i <= 13; i++) { const s = -24 + i * 2.05; m.bar([s, .3, 9.4], [s, i % 5 === 3 ? 4.4 : 8.2, 9.4], .1); } for (const y of [3.2, 5.8]) m.bar([-24, y, 9.4], [2.6, y, 9.4], .08); m.mat('curtain', 'concrete', mx(MC.vaultBlue, MC.alloy, .4), { seed: 6, wear: 1, green: .2 }); for (const i of [0, 2, 7, 11]) { const s = -24 + i * 2.05; face(m, [[s, 3.2, 9.4], [s + 2.05, 3.2, 9.4], [s + 2.05, 5.8 - i % 3 * .7, 9.4], [s, 5.8, 9.4]], [0, 0, 1]); }
  m.mat('plain', 'concrete', T.dark, { wear: 0 }); m.box(-1, .3, -2, 6, .42, 3.3); m.box(-15, .5, -1.16, 2.6, 3.4, .06); m.mat('plain', 'concrete_worn', jig(CON, .7), old(5)); for (const t of [-5.5, 1.5]) m.box(-1, .3, t, 6.2, 1.25, .2); m.box(5.3, .3, -2, .2, 1.25, 3.6); m.mat('metal', 'rust', T.steel, old(6)); for (const t of [-3.6, -1.9, -.2]) { m.bar([-7, 1.3, t], [-4, 1.2, t], .09); m.bar([-4, 1.2, t], [2, .45, t], .09); }
  for (let i = 0; i < 12; i++) slab(m, [13 + r() * 12, .6 + r() * 1.6, -8 + r() * 20], r() * 3, (r() - .5) * .8, (r() - .5) * .8, 1 + r() * 2, .8 + r() * 1.6, .25, jig(CON, .8 + r() * .2), i + 20); if (L > 1) for (let i = 0; i < 6; i++) stubs(m, 12 + r() * 12, 1.6, -6 + r() * 16, 4, r);
  sign(p, '地铁', { s: -14, y: 6.1, t: 9.7, h: 1.7, c: BLUE, ink: T.white, step: 2.4, pad: .7 });
}
/** 公交站台：长条雨棚，只剩一半顶板 */
const shelter = (p: Pen, seed: number) => { const m = p.f(); m.mat('plain', 'concrete_worn', CON, old(seed)); m.box(0, -.4, 0, 9, .18, 1.5); m.mat('metal', 'rust', T.steel, old(seed + 1, 0)); for (let i = 0; i < 5; i++) { m.bar([-8 + i * 4, .1, -.9], [-8 + i * 4, 2.9, -.9], .13); m.bar([-8 + i * 4, 2.9, -1], [-8 + i * 4, 3.1, 1.3], .1); } m.mat('plain', 'corrugated', mx(T.tin, BLUE, .35), old(seed + 2)); for (let i = 0; i < 4; i++) if ((i + seed) % 3) m.box(-6 + i * 4, 3, .2, 1.95, 3.08, 1.3, { bottom: true }); m.mat('plain', 'plaster', jig(T.white, .75), old(seed + 3)); m.box(8.2, .6, -.6, .08, 2.6, .8, { bottom: true }); };

export function ring2(ch: number, e: Era) {
  const S = new Site(e, RING2_O, RING2_A), r = rng(635), live = ch >= 633 && ch < 640, dead = ch >= 640 && ch < 660, pave = mx(MC.concrete, MC.sand, .2, .82), soil = mx(MC.soil, MC.concrete, .62, .95);
  yard(S, [[-188, -84], [176, -86], [170, 96], [120, 128], [-182, 98]], soil, .9, 8, 3); S.area([[-118, -89], [120, -88], [112, -30], [-108, -28]], pave, .92); S.put(0, -59, 0, 118, 2, p => joints(p, 112, 28, (s, t) => Math.sin(s * 1.3 + t * 1.9) > .62));
  for (let i = 0; i < 190; i++) { const s = -184 + r() * 350, t = -84 + r() * 200, back = t > -26; S.spot(s, t, (back ? 3 : 1.6) + r() * (back ? 13 : 5), r() < (back ? .68 : .5) ? jig(T.grass, .75 + r() * .3) : r() < .5 ? mx(MC.concrete, MC.asphalt, .4) : mx(MC.soil, MC.straw, .3, .8), .5, .45, i); }
  // 站房朝着环线（北），两边各有一个露天的站口，都没有灯
  S.put(0, -48, Math.PI, 32, 0, hall); S.put(-74, -70, 0, 11, 0, p => metro(p, { open: true, lit: false, seed: 2 })); S.put(82, -68, Math.PI, 11, 0, p => metro(p, { open: ch >= 633, lit: false, seed: 5 })); for (const [s, t] of [[-44, -40], [50, -38]]) S.put(s, t, .1, 5, 0, p => vent(p, 5.4, s & 31));
  for (const [i, s] of [-104, -46, 48, 108].entries()) S.put(s, -84, Math.PI, 10, 1, p => shelter(p, i * 7 + 1)); for (const s of [-120, -60, 0, 60, 120]) S.put(s, -87, E90, 3, 1, p => lampPost(p, 7.5, false));
  // 掉在广场边上的高架桥面板和护栏
  for (const [i, [s, t, a, k]] of ([[26, -80, .3, 1], [38, -74, -.5, .8], [-22, -82, 1.1, .7], [-134, -72, .2, 1.1], [-146, -62, .9, .7]] as const).entries()) S.put(s, t, a, 9, 0, p => { const m = p.f(); slab(m, [0, 1.1 + i % 2 * .5, 0], 0, .16 - i % 3 * .14, .2 - i % 2 * .34, 7.4 * k, 4.6 * k, 1.1, jig(CON, .9), i + 70); if (p.lod > 0) for (const e of [-1, 1]) slab(m, [e * 3 * k, 2.4 + i % 2 * .5, 4.2 * k], 0, .16, .1, 2.6 * k, .24, 1, jig(CON, 1.02), i + 80); stubs(m, 7 * k, 1.4, 0, 7, rng(i + 3), 1.8); });
  // 广场背后的破街：临街铺子和板楼，塌的塌、歪的歪
  S.street(curve([[-196, 12], [-120, 4], [-40, 9], [50, 2], [130, 8], [186, 2]], 8), 5, RoadCls.St); S.street(curve([[12, -28], [16, 0], [8, 40], [20, 84], [14, 130]], 8), 4, RoadCls.St);
  const B: [number, number, number, number, number, 'shop' | 'flat' | 'office', number][] = [[-166, -22, 13, 9, 3, 'shop', .8], [-134, -20, 14, 8, 4, 'office', .5], [140, -22, 15, 9, 4, 'office', .85], [168, -22, 9, 8, 3, 'shop', .7], [-160, 38, 18, 8, 6, 'flat', .9], [-116, 34, 15, 9, 4, 'shop', .6], [-78, 33, 16, 8, 7, 'flat', .75], [-36, 34, 14, 9, 3, 'shop', .4], [46, 32, 15, 9, 5, 'office', .8], [86, 30, 16, 8, 6, 'flat', .55], [130, 33, 16, 9, 3, 'shop', .85], [-150, 76, 17, 8, 6, 'flat', .8], [-96, 78, 19, 8, 6, 'flat', .95], [-34, 82, 16, 8, 5, 'flat', .5], [56, 80, 18, 8, 6, 'flat', .85], [106, 84, 16, 8, 6, 'flat', .7]];
  B.forEach(([s, t, a, b, fl, k, keep], i) => ruin(S, s, t, a, b, fl, k, 6350 + i * 3, (i % 3 - 1) * .03 + (t < 0 ? Math.PI : 0), { keep, green: .3, soot: .25 })); for (const [s, t, a, b, h, q] of [[-134, -8, 12, 6, 2.6, .1], [-36, 22, 11, 6, 2.8, .2], [86, 44, 13, 6, 2.6, 0], [-34, 70, 13, 6, 3, .1], [14, 60, 8, 7, 2.2, .6]]) rubble(S, s, t, a, b, h, Math.round(s + 200), q);
  wrecks(S, [[-150, 8, .1], [-128, 1, 3], [-96, 6, .3], [-60, 11, 3.3], [-18, 5, .2], [30, 0, 1.2], [62, 6, .1], [98, 3, 2.9], [150, 9, .2], [-90, -80, .1], [-32, -79, 3.1], [66, -78, .1], [94, -79, 3], [10, 28, 1.6], [16, 98, 1.5]], 635); trees(S, [[-176, 60, 9], [-128, 56, 8], [-56, 56, 9], [28, 58, 10], [122, 58, 9], [152, 72, 11], [-120, 100, 9], [-10, 104, 10], [80, 104, 8], [-100, -52, 6], [104, -50, 7]], 635); for (const [s, t, R] of [[-150, 58, 9], [-60, 60, 8], [76, 58, 9], [140, 100, 9], [-14, -34, 5], [60, -52, 4], [-90, -46, 5]]) bushes(S, s, t, R, 14, s + 200, .5, .9);
  /* 街上那台被黏菌操纵的泰坦，约六层楼高（635–639） */ if (live) S.put(34, -58, 2.9, 14, 0, p => titan(p, { live: true, seed: 3 }));
  // 菌毯从三个站口往外爬；640 章以后枯成灰黑，660 章前散掉（推测）
  if (live || dead) { const out: [number, number, number][] = []; for (const [s, t, n, R] of [[1, -46, 12, 24], [-80, -70, 8, 14], [88, -68, 8, 14]]) for (let i = 0; i < n; i++) { const a = r() * 6.283, d = R * Math.sqrt(r()); out.push([s + Math.cos(a) * d, t + Math.sin(a) * d * .8, 1 - d / R]); } out.forEach(([s, t, k], i) => { S.put(s, t, i * 1.7, 7, i % 3 ? 1 : 0, p => mat(p, 2.4 + k * 3.4 + rng(i)() * 1.6, .35 + k * .5, i + 200, dead)); if (i % 2 === 0) S.put(s + 1.4, t - .8, i, 4, 1, p => fruit(p, .5 + k * 1.3 + rng(i + 7)() * .5, i + 230, dead)); }); }
}
