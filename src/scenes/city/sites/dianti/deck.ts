// 太空电梯的平台：岸壁、突堤码头和船、两塔之间的泊位、货场、客运站、机坪、宿舍，还有东边的军事基地。做法和位置是推测，依据见 plan.ts。
import { rng } from '../../../../shared/noise.ts';
import { M } from '../../city.ts';
import { place, type Era, type Place } from '../../kit.ts';
import { forklift, vtol } from '../../home/jushi_kit.ts';
import { flag, lampPost } from '../../north/kit.ts';
import { aaNest } from '../haibei/fort.ts';
import { airlifter } from '../shutiao/base.ts';
import { boxYard, gantry, tankVeh } from '../xizhou/industry.ts';
import { people } from '../xizhou/folk.ts';
import { HUE as XH, Marks, convoy, floodMast, prefab, stacks } from '../xizhou/lib.ts';
import { submarine } from '../yjrelic/navy.ts';
import { At, C, HUE, K, MC, Pen, boat, boxship, ferry, freighter, jetty, jig, mx, neat, palms, quay, sea, sts, truck, type P, type RGB } from '../haiya1/lib.ts';
import { ALL, CORE, DECK, FORT, FP, PA, PADS, PB, PIERS, PLAT, RIM, T, TX, box, built } from './plan.ts';
import { blade } from './blade.ts';

const PAVE: RGB = mx(MC.concrete, MC.ceramic, .3, .98), LANE: RGB = mx(MC.asphalt, MC.alloy, .3, .9), WHITE: RGB = mx(MC.ceramic, MC.concrete, .1), WARN: RGB = mx(MC.hazard, MC.straw, .35, .95), LINE: RGB = mx(MC.ceramic, MC.concrete, .25, 1.02), COOL: RGB = [.78, .9, 1];
const SLAB: RGB = mx(MC.concrete, MC.alloy, .3, .74), YARD: RGB = mx(MC.asphalt, MC.concrete, .5, .82), TAR: RGB = mx(MC.asphalt, MC.alloy, .16, .86), CORE_C: RGB = mx(MC.graphite, MC.alloy, .5, .82), LIGHT: RGB = mx(MC.concrete, MC.ceramic, .35, .82), LAWN: RGB = mx(MC.olive, MC.straw, .2, .82), JOINT: RGB = mx(MC.asphalt, MC.graphite, .4, .8);
const top = (): number => DECK;
/** 站在平台面上的画笔：别处的吊机、航空器按自己脚下的高度画 */ const up = (p: Pen): Pen => new Pen(p.m, p.lf, p.lod, top, p.x, p.z, p.a, DECK);
const frames = (e: Era, x = 0, z = 0, a = 0) => ({ S: new At(e, [x, z], a, top, true), Q: new At(e, [x, z], a, sea, true) });

/** 沿多边形一圈的岸壁。gaps 是码头接上来的位置，不影响岸壁本身 */
function shoreWall(e: Era, poly: P[], seed: number): void {
  const cx = poly.reduce((s, q) => s + q[0], 0) / poly.length, cz = poly.reduce((s, q) => s + q[1], 0) / poly.length;
  poly.forEach((q0, i) => { let a = q0, b = poly[(i + 1) % poly.length]; const w0 = Math.atan2(b[1] - a[1], b[0] - a[0]), mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (-Math.sin(w0) * (mid[0] - cx) + Math.cos(w0) * (mid[1] - cz) < 0) [a, b] = [b, a]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), Q = new At(e, a, Math.atan2(b[1] - a[1], b[0] - a[0]), sea); quay(Q, 0, L, DECK, 30, RIM, seed + i * 40); });
}
/** 深海货轮靠在突堤两边 */
function berths(e: Era, ch: number): void {
  const run = ch >= T.run, late = ch >= T.late; PIERS.forEach(({ e: g, z, len }, i) => { if (ch < T.top && i % 2) return; const Q = new At(e, [g * PA, z], g > 0 ? -Math.PI / 2 : Math.PI / 2, sea), D = new At(e, [g * PA, z], g > 0 ? -Math.PI / 2 : Math.PI / 2, top); jetty(Q, 0, -4, len, 17, 860 + i, { y: DECK, lamps: 2, lit: true });
    const near = 17 + 1.2 + 13.4, busy = run ? 4 : 2; for (let k = 0; k < busy; k++) { const side = k % 2 ? -1 : 1, t = len * (k < 2 ? .28 : .74), kind = (i * 3 + k) % 5; if (!late && run && (i + k) % 5 === 3) continue; Q.put(side * near, t, Math.PI / 2 * (k < 2 ? 1 : -1), 90, 0, p => kind < 3 ? boxship(p, i * 5 + k, { L: 160, lit: .8, load: .5 + (i + k) % 3 * .25 }) : freighter(p, i * 7 + k, { L: 118, lit: .7, open: true })); }
    for (const t of [len * .24, len * .52, len * .8]) if (run) D.put(0, t, Math.PI / 2, 44, 0, p => sts(up(p), i + Math.round(t), { lit: true, up: (i + Math.round(t)) % 3 ? 0 : 1.1 })); else D.put(0, t, Math.PI / 2, 24, 0, p => gantry(up(p), 30, 20, i)); for (let k = 0; k < 6; k++) D.put(k % 2 ? 5 : -5, 30 + k * len / 7, Math.PI / 2, 4.4, 1, p => truck(p, { c: [HUE.union, K.olive, WHITE][k % 3], load: k % 2 ? 'crates' : 'canvas', seed: i * 9 + k, lights: true })); });
}
/** 潜艇码头：海豚号靠在南头（1025） */
function subs(e: Era): void {
  const Q = new At(e, [0, PB], 0, sea); jetty(Q, -190, -4, 200, 11, 870, { y: DECK, lamps: 2, lit: true }); jetty(Q, 190, -4, 200, 11, 871, { y: DECK, lamps: 2, lit: true });
  for (const [s, L, R, k] of [[-190 + 11 + 9, 118, 7, 1], [-190 - 11 - 7, 86, 5.4, 2], [190 - 11 - 7, 86, 5.4, 3], [190 + 11 + 9, 118, 7, 4]] as const) Q.put(s, 104, Math.PI / 2, L * .55, 0, p => { p.f(-R * .28); submarine(p.m, p.lod, L, R, 1025 + k); }); Q.put(0, 150, .1, 60, 0, p => ferry(p, 3, { L: 104, lit: .95 }));
}

/** 升降舱的泊位：下沉的环形导轨、四条对中臂、两边的登舱桥 */
export function cradle(p: Pen, seed: number, live: boolean): void {
  const m = p.f(), lod = p.lod, n = lod > 1 ? 36 : 14, ring = (r: number): P[] => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.28318) * r, Math.sin(i / n * 6.28318) * r] as P); m.mat('metal', 'concrete', C.grey, { wear: .3, seed }); m.loft(ring(27), ring(25), 0, 2.2, { flat: true }); const O = ring(25), I = ring(17); for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.poly([[O[i][0], 2.2, O[i][1]], [I[i][0], 2.2, I[i][1]], [I[j][0], 2.2, I[j][1]], [O[j][0], 2.2, O[j][1]]], [0, 1, 0]); m.poly([[I[i][0], .2, I[i][1]], [I[j][0], .2, I[j][1]], [I[j][0], 2.2, I[j][1]], [I[i][0], 2.2, I[i][1]]], [-(I[i][0] + I[j][0]) / 34, 0, -(I[i][1] + I[j][1]) / 34]); } m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .2), { wear: .4 }); m.cap(ring(17), .2);
  m.mat(live ? 'glow' : 'plain', 'concrete', COOL, { lit: live ? .55 : 0 }); m.loft(ring(25.1), ring(25), 1.2, 1.7, { flat: true }); if (lod < 1) return;
  for (let i = 0; i < 4; i++) { const w = i * Math.PI / 2 + Math.PI / 4, c = Math.cos(w), s = Math.sin(w); m.mat('metal', 'concrete', WHITE, { wear: .2, seed: i }); m.bar([c * 29, 0, s * 29], [c * 25, 30, s * 25], 3.4, 4.2); m.bar([c * 25, 29, s * 25], [c * 14.6, 33, s * 14.6], 2, 2.6); m.mat('metal', 'concrete', WARN, { wear: .3 }); m.bar([c * 15.4, 32.6, s * 15.4], [c * 13.6, 33.4, s * 13.6], 3, 3.4); if (lod > 1) { m.mat('metal', 'concrete', C.grey, { wear: .3 }); m.bar([c * 32, 0, s * 32], [c * 26, 22, s * 26], .8); m.box(c * 30, 0, s * 30, 3.4, 3, 3.4); } }
  /* 登舱桥 */ for (const e of [-1, 1]) { m.mat('ribbon', 'concrete', WHITE, { lit: .8, wear: .1 }); m.box(e * 27, 13, 0, 13, 17.4, 2.6, { bottom: true }); m.mat('metal', 'concrete', C.grey, { wear: .3 }); m.box(e * 38, 0, 0, 3.4, 21, 4.4); if (lod > 1) { m.mat('metal', 'concrete', WARN, { wear: .4 }); m.box(e * 14.4, 12.6, 0, .5, 17.8, 3, { bottom: true }); } }
}

/** 平台面：按用途分成几片深浅不同的铺装，每六十米一道伸缩缝；宿舍区有草地和树 */
function floor(S: At, ch: number): void {
  const A = (c: RGB, k: number, ...q: number[]): void => { for (let i = 0; i < q.length; i += 4) S.area(box(q[i], q[i + 1], q[i + 2], q[i + 3]), c, k); }; S.area(PLAT.map(([x, z]) => [x * .985, z * .99] as P), SLAB, .96);
  A(YARD, .94, -580, -1070, -110, -610, 110, -1070, 580, -610, -1010, -1510, -150, -1200, 150, -1510, 1010, -1200); A(TAR, .94, -1140, 480, -690, 1470, 690, 480, 1140, 1000); A(CORE_C, .95, -640, -386, 640, 386); A(YARD, .94, -1160, -386, -642, 386, 642, -386, 1160, 386); A(LIGHT, .95, -300, 460, 300, 900);
  if (ch >= T.top) { A(LAWN, .92, -1000, 1600, -60, 1625, 60, 1600, 1000, 1625, -900, 1682, -60, 1770, 60, 1682, 900, 1770, -520, 940, -330, 1460, 330, 940, 520, 1460, -300, 920, -110, 1460, 110, 920, 300, 1460); const r = rng(1031), at: [number, number, number][] = []; for (let i = 0; i < 260; i++) { const g = i % 4, x = g < 2 ? (g ? 1 : -1) * (340 + r() * 170) : (g > 2 ? 1 : -1) * (120 + r() * 170), z = 950 + r() * 500; if (Math.abs(z - 1205) < 14) continue; at.push([x, z, 5 + r() * 6]); } for (let i = 0; i < 60; i++) at.push([(i % 2 ? 1 : -1) * (80 + r() * 800), 1690 + r() * 74, 5 + r() * 5]); palms(S, at.filter((_, i) => i % 3), 1031); }
  const J = new Marks(false); for (let x = -1200; x <= 1200; x += 60) J.add(JOINT, x - .22, -2000, x + .22, 2000); for (let z = -1980; z <= 1980; z += 60) J.add(JOINT, -1205, z - .22, 1205, z + .22); J.put(S as never, JOINT, 320);
}
/** 两塔之间的谷地，和它南北两头 */
function valley(e: Era, ch: number): void {
  const { S } = frames(e), k = built(ch), run = ch >= T.run, late = ch >= T.late, L = new Marks(false); for (const g of [-1, 1]) S.put(g * TX, 0, g > 0 ? -Math.PI / 2 : Math.PI / 2, 1200, 0, p => blade(p, g > 0 ? 3 : 8, k, run));
  if (ch < T.half) return site1(e, S); floor(S, ch); PADS.forEach((z, i) => S.put(0, z, 0, 46, 0, p => cradle(p, i, run)));
  L.add(LANE, -96, -1500, -62, 1500, 62, -1500, 96, 1500, -1180, -420, -640, -386, 640, -420, 1180, -386, -1180, 386, -640, 420, 640, 386, 1180, 420, -1180, -1660, 1180, -1626, -1180, 1500, 1180, 1534, -1196, -1660, -1162, 1534, 1162, -1660, 1196, 1534, -640, -420, -606, 420, 606, -420, 640, 420, -640, -420, 640, -386, -640, 386, 640, 420);
  for (const x of [-79, 79]) for (let z = -1490; z < 1490; z += 24) L.add(LINE, x - .25, z, x + .25, z + 10); for (const x of [-1179, 1179, -623, 623]) for (let z = -1600; z < 1500; z += 24) if (Math.abs(x) > 700 || Math.abs(z) < 380) L.add(LINE, x - .25, z, x + .25, z + 10); for (const z of [-1643, 1517, -403, 403]) for (let x = -1150; x < 1150; x += 24) L.add(LINE, x, z - .25, x + 10, z + .25);
  /* 警戒线 */ for (const z of PADS) for (const e2 of [-1, 1]) L.add(WARN, e2 * 48, z - 40, e2 * 49, z + 40); for (const z of [-236, 236]) for (let x = -54; x < 54; x += 6) L.quad(WARN, [x, z - 2], [x + 3, z - 2], [x + 5, z + 2], [x + 2, z + 2]); L.put(S as never);
  for (const z of [-300, 300, -110, 0, 110]) for (const x of [-116, 116]) floodMast(S as never, x, z, 26, true, COOL); if (!run) { for (let i = 0; i < 4; i++) S.put(i % 2 ? 40 : -40, -300 + i * 200, 0, 40, 0, p => gantry(up(p), 46, 34, i)); stacks(S as never, 0, 330, 60, 30, 903, 40); }
  /* 南头客运站：两层的长厅，屋顶一道一道往前挑 */ if (ch >= T.top) S.put(0, 640, 0, 260, 0, p => terminal(p, run)); if (run) people(S as never, [[-40, 520, 40, 60, 'civ'], [50, 560, 40, 50, 'civ'], [0, 240, 24, 50, 'civ'], [0, -240, 24, 50, 'worker'], [0, 60, 14, 40, 'worker'], ...(late ? [[-60, 470, 60, 70, 'civ'] as [number, number, number, number, 'civ']] : [])], 1024);
  /* 北头货场 */ for (const g of [-1, 1]) { boxYard(S as never, g * 340, -700, 200, 66, 40 + g, run ? .85 : .5); boxYard(S as never, g * 340, -980, 200, 66, 50 + g, run ? .8 : .4); for (const z of [-700, -980]) for (const x of late ? [220, 440] : [330]) S.put(g * x, z, 0, 90, 0, p => gantry(up(p), 146, 26, x)); }
  for (const g of [-1, 1]) for (let i = 0; i < 4; i++) for (const z of [-1280, -1440]) { if (!run && i % 2) continue; S.bld(g * (250 + i * 210), z, 88, 46, 21 + (i * 3 + (z > -1300 ? 1 : 0)) % 4 * 3, M.Box, 'plant', 'concrete', jig(WHITE, .93 + (i * 5 + (g > 0 ? 2 : 0)) % 4 * .025), { roof: 'corrugated', rtint: jig(HUE.steel, .95), lit: .6, wear: .1, green: 0, soot: .04, seed: 8400 + i * 8 + (g > 0 ? 4 : 0) + (z > -1300 ? 1 : 0) }); }
  if (run) { convoy(e, [[-79, -1480], [-79, -450]], 46, 6, 71, { lights: true, load: 'crates' }); convoy(e, [[79, -1480], [79, -450]], 46, 6, 72, { lights: true, load: 'crates' }); convoy(e, [[-1179, -1600], [-1179, 1500]], 90, 6, 73, { lights: true }); convoy(e, [[1179, -1600], [1179, 1500]], 90, 6, 74, { lights: true }); for (let i = 0; i < 14; i++) S.put((i % 2 ? 1 : -1) * (108 + i % 5 * 9), -560 - i * 58, i * 1.3, 2.6, 2, p => forklift(p, WARN, i)); }
  /* 电力和冷却：塔外侧各一排聚变机组 */ for (const g of [-1, 1]) for (let i = 0; i < 3; i++) { const z = -240 + i * 240; S.bld(g * 790, z, 62, 84, 34, M.Box, 'shellH', 'concrete', jig(WHITE, .96), { roof: 'concrete', rtint: PAVE, lit: .5, wear: .08, green: 0, soot: .03, seed: 8500 + i + (g > 0 ? 3 : 0) }); for (const q of [-1, 1]) S.bld(g * 910, z + q * 44, 30, 30, 30, M.Tank, 'plain', 'concrete', WHITE, { wear: .1, green: 0, seed: 8520 + i * 2 + (q > 0 ? 1 : 0) }); for (const q of [-46, 0, 46]) S.put(g * 620, z + q, 0, 116, 0, p => { const m = p.f(); m.mat('metal', 'concrete', HUE.steel, { wear: .2 }); m.limb([[g * 108, 8, 0], [g * -30, 8, 0], [g * -52, 12, 0], [g * -104, 60, 0]], [4, 4, 4, 4], p.lod > 1 ? 14 : 7); if (p.lod > 0) for (const x of [-20, 20, 60, 100]) m.box(g * x, -.2, 0, 1.4, 5, 5); }); }
  /* 机坪：运输机和垂直起降机 */ for (let i = 0; i < 5; i++) S.put(-1010 + (i % 2) * 74, 640 + i * 92, i % 2 ? 2.6 : .5, 24, 0, p => airlifter(up(p), i)); for (let i = 0; i < 6; i++) S.put(880 + (i % 3) * 66, 700 + (i / 3 | 0) * 76, 1.5, 10, 0, p => vtol(up(p), { seed: i, c: i % 2 ? WHITE : K.olive }));
  /* 宿舍和办公楼 */ dorms(e, S, ch); for (const [x, z] of [[-820, 560], [820, 560], [-820, 980], [820, 980], [-560, -560], [560, -560], [-560, -1130], [560, -1130], [0, -1130], [0, 1080]] as P[]) floodMast(S as never, x, z, 30, true, COOL);
}
/** 849：塔的基础刚浇完，到处是钢筋、水泥和临时房 */
function site1(e: Era, S: At): void {
  for (const [s, t, a, n] of [[-520, 480, 0, 12], [-420, 520, 0, 12], [420, 480, 0, 14], [420, 520, 0, 10], [-520, -520, 0, 12], [480, -520, 0, 14]] as const) prefab(S as never, s, t, a, n, { fl: 2, c: XH.white, seed: s + 900, lit: .8 }); for (let i = 0; i < 10; i++) stacks(S as never, -60 + (i % 2) * 120, -440 + i * 92, 34, 26, 849 + i, 30); for (let i = 0; i < 4; i++) S.put(0, -360 + i * 240, 0, 60, 0, p => gantry(up(p), 90, 36, i)); boxYard(S as never, -640, -200, 90, 60, 849, .6); boxYard(S as never, 640, 200, 90, 60, 850, .6);
  for (const x of [-660, -160, 160, 660]) for (const z of [-430, 0, 430]) floodMast(S as never, x, z, 26, true); people(S as never, [[0, -300, 34, 80, 'worker'], [0, 200, 34, 80, 'worker'], [-460, 440, 20, 50, 'worker'], [460, -460, 20, 50, 'worker']], 849); convoy(e, [[-20, -560], [-20, 560]], 60, 5, 849, { lights: true });
}
/** 客运站：弧形的层叠屋面，下面是通高玻璃 */
function terminal(p: Pen, open: boolean): void {
  const m = p.f(), lod = p.lod, n = lod > 1 ? 18 : 8, A = 230, arc = (r: number, d: number): P[] => { const q: P[] = []; for (let i = 0; i <= n; i++) { const u = -1 + 2 * i / n; q.push([u * A * r, -d + 34 * u * u]); } for (let i = n; i >= 0; i--) { const u = -1 + 2 * i / n; q.push([u * A * r, d * .72 + 34 * u * u]); } return q; };
  for (const [k, y0, y1, r, d] of [[0, 0, 13, .96, 46], [1, 14.6, 24, .86, 36], [2, 25.6, 33, .62, 24]] as const) { m.mat('pane', 'concrete', WHITE, { lit: open ? .9 : 0, wear: .05, seed: k }); m.loft(arc(r, d), arc(r, d), y0 - (k ? 0 : .5), y1, { v0: 0 }); m.mat('metal', 'concrete', WHITE, { wear: .08, seed: k + 4 }); const O = arc(r * 1.05, d + 9); m.loft(arc(r * 1.04, d + 7), O, y1, y1 + .8, { flat: true }); m.loft(O, O, y1 + .8, y1 + 1.6, { flat: true }); const top2 = O; for (let i = 0; i < n; i++) { const j = 2 * n + 1 - i; for (const [y, f] of [[y1 + 1.6, 1], [y1, -1]] as const) m.poly(f > 0 ? [[top2[i][0], y, top2[i][1]], [top2[j][0], y, top2[j][1]], [top2[j - 1][0], y, top2[j - 1][1]], [top2[i + 1][0], y, top2[i + 1][1]]] : [[top2[i][0], y, top2[i][1]], [top2[i + 1][0], y, top2[i + 1][1]], [top2[j - 1][0], y, top2[j - 1][1]], [top2[j][0], y, top2[j][1]]], [0, f, 0]); } if (lod > 0 && open) { m.mat('seam', 'concrete', COOL, { lit: .5, soot: .8 }); m.loft(arc(r * 1.051, d + 9.1), arc(r * 1.051, d + 9.1), y1 + 1, y1 + 1.35, { flat: true }); } }
  if (lod < 1) return; m.mat('metal', 'concrete', WHITE, { wear: .1 }); for (let i = 0; i <= 12; i++) { const u = -1 + i / 6; m.bar([u * A * .98, 0, -53 + 34 * u * u], [u * A * .94, 13, -44 + 34 * u * u], 1.1, 1.6); }
}
/** 平台南边的宿舍、食堂、办公楼 */
function dorms(e: Era, S: At, ch: number): void {
  const r = rng(1027), late = ch >= T.late, n = ch < T.top ? 6 : late ? 14 : 11; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const x = (i % 2 ? 1 : -1) * (110 + (i >> 1) * 128), z = 1650 + j * 150, h = 26 + Math.floor(r() * 5) * 7.2; if (Math.abs(x) > PA - 460 && j) continue; S.bld(x, z, 48, 17, h, M.Box, j ? 'suite' : 'flatBay', 'concrete', [WHITE, jig(WHITE, .9), mx(MC.ceramic, MC.sand, .2)][(i + j) % 3], { roof: 'concrete', rtint: PAVE, lit: .75, wear: .1, green: 0, soot: .03, seed: 8600 + i * 2 + j }); }
  for (let i = 0; i < 9; i++) for (const z of [1590, 1725]) S.put(-640 + i * 160, z, 0, 2.4, 1, p => lampPost(p, 8, true)); people(S as never, [[-120, 1600, 20, 50, 'civ'], [180, 1600, 20, 60, 'worker'], [0, 1740, 20, 40, 'civ']], 1027); S.put(0, 1560, 0, 2, 1, p => flag(p, 22, HUE.union, WHITE));
}
/** 军事基地（1027） */
function fort(e: Era): void {
  const S = new At(e, [FORT.x, FORT.z], 0, top), w = FORT.a, h = FORT.b, OL = mx(MC.olive, MC.concrete, .35, .95); shoreWall(e, FP, 940); const Q = new At(e, [PA - 2, FORT.z], -Math.PI / 2, sea); jetty(Q, 0, 0, FORT.x - w - PA + 6, 8, 941, { y: DECK, lamps: 2, lit: true });
  const L = new Marks(false); L.add(LANE, -330, -14, 330, 14, 100, -260, 128, 260); for (let x = -320; x < 320; x += 24) L.add(LINE, x, -.25, x + 10, .25); for (let i = 0; i < 3; i++) for (let k = 0; k < 24; k++) { const a = k / 24 * 6.28318, b = (k + 1) / 24 * 6.28318, o = 230 + (i % 2) * 74, t = -200 + i * 66, R = 17; L.quad(LINE, [o + Math.cos(a) * R, t + Math.sin(a) * R], [o + Math.cos(b) * R, t + Math.sin(b) * R], [o + Math.cos(b) * (R - 1.4), t + Math.sin(b) * (R - 1.4)], [o + Math.cos(a) * (R - 1.4), t + Math.sin(a) * (R - 1.4)]); } L.put(S as never);
  for (let i = 0; i < 3; i++) S.put(230 + (i % 2) * 74, -200 + i * 66, i, 10, 0, p => vtol(up(p), { seed: i, c: K.olive })); for (let i = 0; i < 2; i++) S.put(-60 + i * 76, -190, Math.PI / 2, 24, 0, p => airlifter(up(p), i * 3 + 1)); for (let i = 0; i < 8; i++) S.put(170 + (i % 4) * 15, 70 + (i >> 2) * 18, Math.PI / 2, 5, 1, p => tankVeh(p, { c: OL, seed: i }));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) S.bld(-280 + i * 110, 90 + j * 90, 42, 14, 15 + j * 4, M.Box, 'flat', 'concrete', jig(OL, 1.15 + j * .08), { roof: 'concrete', rtint: PAVE, lit: .7, wear: .15, green: 0, seed: 8700 + i * 2 + j }); for (let i = 0; i < 3; i++) S.bld(-300 + i * 84, -190, 34, 40, 15, M.Shed, 'shed', 'corrugated', jig(OL, 1.1), { roof: 'corrugated', rtint: jig(HUE.steel, .9), lit: .4, wear: .15, green: 0, seed: 8720 + i });
  for (const [x, z] of [[-370, -280], [370, -280], [370, 280], [-370, 280], [0, 292]] as P[]) S.put(x, z, .6, 6, 0, p => aaNest(p, Math.round(x + z) & 63)); for (const [x, z, R] of [[-60, 250, 17], [-14, 262, 11]] as const) S.put(x, z, 0, R * 1.6, 0, p => { const m = p.f(), n = p.lod > 1 ? 24 : 10; m.mat('panelwall', 'concrete', PAVE, { wear: .2 }); m.tube(0, -.3, 0, R * .8, 9, R * .74, n, true); m.mat('panelwall', 'concrete', WHITE, { wear: .08 }); const K0 = p.lod > 1 ? 9 : 5; for (let k = 0; k < K0; k++) { const a = -.55 + 2.12 * k / K0, b = -.55 + 2.12 * (k + 1) / K0; m.tube(0, 9 + R * (.52 + Math.sin(a)), 0, R * Math.cos(a), 9 + R * (.52 + Math.sin(b)), Math.max(.01, R * Math.cos(b)), n, false); } });
  for (const [x, z] of [[-340, 40], [0, 40], [340, 40], [0, -260], [200, 180]] as P[]) floodMast(S as never, x, z, 22, true); people(S as never, [[-200, 40, 16, 40, 'worker'], [60, -120, 14, 30, 'worker'], [200, 40, 12, 24, 'worker']], 1028); 
}
/** 805：几条勘测船和一圈浮标；811 以后多一座自升式钻探平台 */
function survey(e: Era): void {
  const Q = new At(e, [0, 0], 0, sea); for (const [i, [s, t, a]] of ([[0, 0, .4], [420, -260, 2.2], [-520, 340, 4]] as const).entries()) Q.put(s, t, a, 60, 0, p => i ? boat(p, i + 2, { L: 34, lit: .8 }) : freighter(p, 5, { L: 104, lit: .8 }));
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28318; Q.put(Math.cos(a) * 760, Math.sin(a) * 760, a, 3, 1, p => { const m = p.f(); m.mat('metal', 'rust', WARN, { wear: .4 }); m.tube(0, -1, 0, 1.4, .8, 1.4, 10); m.bar([0, .8, 0], [0, 4.4, 0], .3); m.mat('lamp', 'concrete', [1, .3, .15], { lit: .7 }); m.box(0, 4.4, 0, .26, 4.9, .26, { bottom: true }); }); }
}

export const base: Place = place('dt:base', box(-PA - 500, -PB - 60, FORT.x + FORT.a + 40, PB + 260), ALL, (ch, e) => {
  if (ch < T.survey) return; if (ch < T.start) return survey(e); const early = ch < T.half; shoreWall(e, early ? CORE : PLAT, 850); valley(e, ch);
  if (early) { const Q = new At(e, [0, 0], 0, sea); for (const [s, t, a, k] of [[-300, 660, 0, 0], [320, 660, 0, 1], [-200, -662, 0, 2], [360, -664, 0, 3]] as const) Q.put(s, t, a, 84, 0, p => k % 2 ? boxship(p, k, { L: 160, lit: .7, load: .5 }) : freighter(p, k, { L: 118, lit: .7, open: true })); } else berths(e, ch);
  if (ch >= T.top) { fort(e); subs(e); } neat(e, .12);
});
