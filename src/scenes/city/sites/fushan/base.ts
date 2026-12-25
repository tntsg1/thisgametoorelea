// 府山基地里的东西，按章节排：731 占下来搭帐篷；740 挖洞、修路、铺铁路；757 建成；814 铁路全线通车；910 山梁上架起风车。布置是推测，见 plan.ts。
import { mix } from '../../../../shared/noise.ts';
import { links, seg } from '../../../land/links.ts';
import { site as frame } from '../../../../shared/geo.ts';
import { place, type Era, type Place } from '../../kit.ts';
import { board, booth, bricks, bushes, cement, crate, digger, flag, oil, pile, rebar, sandbags, tent, tower, up } from '../../north/kit.ts';
import { RoadCls } from '../../site.ts';
import type { P } from '../../poly.ts';
import { dozer } from '../haibei/base.ts';
import { net, pad } from '../hyhills/laishan.ts';
import { flak } from '../xizhou/bits.ts';
import { orca } from '../xizhou/corp.ts';
import { people } from '../xizhou/folk.ts';
import { command } from '../xizhou/hills.ts';
import { HUE, K, MC, Site, container, convoy, floodMast, jig, mesh, mx, prefab, rng, stacks, trees, truck, type RGB } from '../xizhou/lib.ts';
import { gun } from '../xizhou/war.ts';
import { BACK, bore, CON, crossing, drumMill, gantry, MUCK, plant, shutter, trackway, tub } from './bits.ts';
import { dem } from './dem.ts';
import { ADITS, BORE, graded, padY, LINES, MILLS, PAD, SITE, T, padAt } from './plan.ts';

const PI = Math.PI, EARTH: RGB = mx(MC.soil, MC.sand, .35, .84), MUD: RGB = mx(MC.soil, MC.asphalt, .38, .78), GRIT: RGB = mx(MC.concrete, MC.soil, .42, .72), SLAB: RGB = mx(MC.concrete, MC.sand, .2, .82);
const box = (a: number, b: number, c: number, d: number): P[] => [[a, b], [c, b], [c, d], [a, d]];
/** 穿山铁路在这里的实际走线：[x, z, 路基海拔]，从城外线路的数据里取，道口和站台才对得上轨面 */
let TR: [number, number, number][] | undefined; const rails = () => TR ??= (() => { const l = links().find(q => q.id === 'hy_rail')!, f = frame(SITE), o: [number, number, number][] = []; for (let i = Math.max(0, seg(l, 0)); i < l.n; i++) { if (Math.abs(l.lat[i] - 23.976) > .008 || Math.abs(l.lon[i] - 108.002) > .006) continue; const q = f.fromLL(l.lon[i], l.lat[i]); o.push([q[0], q[1], l.y[i]]); } return o; })();
/** 护坡顶端那条线上，山坡最高的地方比洞口高多少 */ const riseAt = (x: number, z: number) => { let h = 0; for (let k = -6; k <= 6; k += 2) { const X = x - BORE.deep - BACK; h = Math.max(h, graded(X, z + k, dem(X, z + k)) - padY(z)); } return h; };
/** 铁路上纵坐标为 z 的一点：[x, 路基海拔, 走向] */ const railAt = (z: number): [number, number, number] => { const R = rails(); let i = 0; while (i + 2 < R.length && R[i + 1][1] < z) i++; const a = R[i], b = R[i + 1], u = (z - a[1]) / (b[1] - a[1]); return [mix(a[0], b[0], u), mix(a[2], b[2], u), Math.atan2(b[1] - a[1], b[0] - a[0])]; };
const WAY = LINES[0].pts, inPad = WAY.filter(q => padAt(q[0], q[1]) < 3);
/** 公路过铁路的两处：在折线上找交点 */
const crossAt = (north: boolean): { x: number; z: number; a: number; y: number; ra: number } => { let b = 1e9, o = { x: 0, z: 0, a: 0, y: 0, ra: 0 }; for (let i = 0; i + 1 < WAY.length; i++) { const p = WAY[i], q = WAY[i + 1]; if (north !== p[1] < 100) continue; for (let k = 0; k < 6; k++) { const x = mix(p[0], q[0], k / 6), z = mix(p[1], q[1], k / 6), [rx, y, ra] = railAt(z), d = Math.abs(x - rx); if (d < b) { b = d; o = { x: rx, z, a: Math.atan2(q[1] - p[1], q[0] - p[0]), y, ra }; } } } return o; };

function mucky(S: Site, seed: number, n: number, k: number) { const r = rng(seed); for (let i = 0; i < n; i++) { const x = 96 + r() * 200, z = -40 + r() * 620; if (padAt(x, z) > -5) continue; S.spot(x, z, 5 + r() * r() * 22, i % 3 ? jig(EARTH, .9 + r() * .2) : MUD, k * (.4 + r() * .6), .5, i, .5 + r() * .5); } }
/** 站着的火炮、帐篷、弹药：刚占下来的样子（731） */
function camp(S: Site) {
  mucky(S, 731, 60, .7); for (let i = 0; i < 24; i++) S.put(118 + (i % 4) * 17, 40 + Math.floor(i / 4) * 21, .04 * (i % 3 - 1), 6, 1, p => tent(p, { w: 5.4, d: 3, wallH: 1.5, h: 3.3, c: mx(K.khaki, K.olive, .3 + (i % 4) * .15), seed: i, lit: i % 3 ? .7 : .4 }));
  S.put(150, 214, PI / 2, 10, 0, p => command(p, true, 0)); S.put(168, 230, 0, 4, 1, p => flag(p, 10, HUE.union, HUE.white)); for (let i = 0; i < 6; i++) { S.put(142 + i * 24, 470 + (i % 2) * 5, PI / 2 + .04 * (i - 3), 8, 1, p => gun(p, { c: K.olive, seed: i, el: .7 })); S.put(142 + i * 24, 470 + (i % 2) * 5, PI / 2, 7, 1, p => sandbags(p, Array.from({ length: 11 }, (_, k): P => { const w = -2.1 + k * .42; return [Math.cos(w) * 5.8, Math.sin(w) * 5.8]; }), 4, i)); }
  for (let i = 0; i < 12; i++) S.put(212 + (i % 3) * 5.5, 60 + Math.floor(i / 3) * 24, PI / 2 + .05 * (i % 2), 5, 1, p => truck(p, { c: [K.olive, HUE.union, K.khaki][i % 3], load: i % 2 ? 'canvas' : 'crates', seed: i, lights: false })); stacks(S, 256, 330, 16, 40, 73, 60); for (const [s, t] of [[120, 20], [276, 10], [276, 540], [120, 540]]) S.put(s, t, 0, 5, 0, p => tower(p, { h: 8, lit: true, roof: true, seed: 3 }));
  for (const [s, t] of [[190, 34], [190, 180], [150, 330]]) floodMast(S, s, t, 9, true); people(S, [[150, 100, 26, 40, 'civ'], [200, 300, 18, 40, 'civ'], [200, 480, 18, 60, 'civ']], 731);
}
/** 挖洞的工地（740）：洞口的拱架、窄轨和矿车、渣堆、搅拌站、钢筋场、隧道口的模板台车 */
function dig(S: Site, e: Era) {
  mucky(S, 740, 90, .8); S.area(box(150, 336, 214, 470), GRIT, .8); ADITS.forEach(([x, z], i) => {
    S.put(x + 2, z, PI, 22, 0, p => bore(p, { n: i + 1, done: i < 1, lit: true, open: 1, rise: riseAt(x, z) })); S.spot(x + 16, z, 17, MUCK, .85, .3, i, .7); const L = 62; S.put(x + 2 + L / 2, z + 1.4, 0, L / 2, 1, p => trackway(p, L)); S.put(x + 26 + i * 6, z + 1.4, 0, 8, 1, p => tub(p, 6, i % 2 === 0, i)); S.put(x + 58, z + 12, .4 * i, 13, 1, p => pile(p, 9 + (i % 2) * 2, 4.6, 'rubble', MUCK, 30 + i, .8));
    S.put(x + 40, z - 13, 2.6 + i, 8, 1, p => digger(p, { c: mx(MC.hazard, MC.straw, .4), slew: 1.2 + i, seed: i })); S.put(x + 12, z + 12, .2, 4, 1, p => container(p, { c: i % 2 ? HUE.union : K.olive, office: true, lit: true, seed: i })); floodMast(S, x + 22, z - 10, 10, true); if (i % 2) S.put(x + 60, z - 16, 1.3, 5, 1, p => dozer(p, i));
  });
  S.put(176, 60, 0, 30, 0, p => plant(p, true)); S.area(box(150, 30, 214, 96), GRIT, .85); for (let i = 0; i < 5; i++) S.put(150 + (i % 3) * 6, 104 + Math.floor(i / 3) * 5, .1, 4, 1, p => cement(p, 6, i, true)); for (let i = 0; i < 8; i++) S.put(190 + (i % 2) * 12, 112 + Math.floor(i / 2) * 5, .02 * i, 6, 1, p => rebar(p, 10, 18, i)); for (let i = 0; i < 6; i++) S.put(170 + i * 3, 142, 0, 2, 2, p => bricks(p, mx(MC.concrete, MC.graphite, .2), 8, i));
  for (let i = 0; i < 16; i++) S.put(116 + (i % 2) * 17, 500 + Math.floor(i / 2) * 9.5, 0, 6, 1, p => tent(p, { w: 5.4, d: 3, wallH: 1.5, h: 3.3, c: mx(K.khaki, K.olive, .3 + (i % 4) * .15), seed: i, lit: .6 })); prefab(S, 210, 542, 0, 10, { fl: 2, done: .8, seed: 4, lit: .7 }); S.put(182, 520, 0, 4, 1, p => flag(p, 10, HUE.union, HUE.white));
  // 铺到隧道口的铁路：轨排、道砟、台车
  for (let i = 0; i < 7; i++) S.put(railAt(-20 + i * 9)[0] - 8, -20 + i * 9, PI / 2, 5, 1, p => { const m = p.f(); for (let k = 0; k < 4; k++) { m.mat('plain', 'bark', K.old, { seed: k, wear: .9 }); for (let j = 0; j < 8; j++) m.box(-3.5 + j, k * .34 + p.h(0, 0), 0, .12, k * .34 + .16, 1.25); m.mat('metal', 'rust', HUE.rust, { wear: .8 }); for (const t of [-.72, .72]) m.box(0, k * .34 + .16, t, 4, k * .34 + .3, .05); } });
  { const [x, , a] = railAt(772); S.put(x, 772, a, 9, 0, p => shutter(p, 5)); for (const [z, s] of [[742, -9], [752, 10]] as const) { const q = railAt(z); S.put(q[0] + s, z, a + .3 * s, 7, 1, p => s < 0 ? digger(p, { slew: 2, seed: 5 }) : truck(p, { c: K.olive, seed: 4, load: 'none' })); } const q = railAt(716); S.put(q[0], 716, q[2], 9, 1, p => tub(up(p, .55), 5, true, 9)); }
  convoy(e, inPad, 52, 2.4, 740, { load: 'crates' }); people(S, [...ADITS.map(([x, z]) => [x + 22, z, 9, 14, 'worker'] as [number, number, number, number, 'worker']), [180, 70, 12, 24, 'worker'], [176, 520, 14, 26, 'worker'], [300, 20, 8, 12, 'worker']], 740);
}
/** 建成以后（757 起）：四个带防爆门的洞、营房、库房、站台、起降坪、高炮 */
function built(S: Site, e: Era, ch: number) {
  const run = ch >= T.rail, late = ch >= T.late, r = rng(757); mucky(S, 757, late ? 26 : 46, late ? .3 : .45);
  S.area(box(88, 190, 122, 474), SLAB, .92); ADITS.forEach(([x, z], i) => { S.put(x + 2, z, PI, 22, 0, p => bore(p, { n: i + 1, done: true, lit: true, open: i === 1 ? .45 : 1, rise: riseAt(x, z) })); S.area(box(82, z - 4.6, 222, z + 4.6), SLAB, .96); floodMast(S, x + 20, z - 17, 11, true); if (i % 2 === 0) S.put(x + 21, z + 13, PI, 6, 1, p => truck(p, { c: K.olive, load: 'canvas', seed: i, lights: false })); });
  // 营房和指挥楼
  S.area(box(140, 226, 210, 346), GRIT, .7); for (let i = 0; i < 4; i++) prefab(S, 176, 238 + i * 26 + (i > 1 ? 16 : 0), 0, 17, { fl: 2, c: i % 2 ? HUE.white : mx(HUE.white, K.khaki, .35), seed: i, lit: .75 }); S.put(146, 268, 0, 4, 1, p => flag(p, 11, HUE.union, HUE.white)); S.put(148, 318, PI, 3, 1, p => board(p, { w: 2.2, h: 1.6, c: HUE.union, seed: 5, lines: 4 }));
  // 库房和油料
  S.area(box(136, 380, 214, 440), SLAB, .75); for (let i = 0; i < 3; i++) S.put(154 + i * 24, 410, PI / 2, 19, 0, p => hall(p, 17, 9.4, 6.4, i, i !== 1)); S.area(box(120, 478, 262, 560), GRIT, .85); for (let i = 0; i < 18; i++) if (r() < .85) S.put(132 + (i % 9) * 13.5, 494 + Math.floor(i / 9) * 24, PI / 2 + (r() - .5) * .06, 5, 1, p => truck(p, { c: [K.olive, HUE.union, K.khaki, HUE.white][i % 4], load: (['canvas', 'none', 'crates'] as const)[i % 3], seed: i, lights: false })); for (let i = 0; i < 4; i++) S.put(136 + i * 9, 578, 0, 5, 1, p => tankVehAt(p, i));
  for (let i = 0; i < 3; i++) S.put(228 + i * 9, 574 - i * 3, 0, 5, 0, p => fuel(p, i)); S.put(212, 572, .2, 3, 1, p => { const m = p.f(); for (let i = 0; i < 12; i++) oil(m, (i % 4) * .7, Math.floor(i / 4) * .7, i % 3 ? HUE.union : K.rust, i); });
  // 站台：贴着铁轨，上面一台龙门吊、成排的集装箱
  { const z0 = 70, z1 = 330, N = 26; for (let i = 0; i < N; i++) { const z = mix(z0, z1, (i + .5) / N), [x, y, a] = railAt(z); S.put(x - 7.2, z, a, 6, 0, p => { const m = p.f(), h = Math.max(.5, y + 1.25 - p.y); m.mat('plain', 'concrete_worn', CON, { seed: i, wear: .4 }); m.box(0, -1, 0, 5.1, h, 5.1); m.mat('plain', 'concrete', mx(MC.hazard, MC.ceramic, .3), { wear: .5 }); m.box(0, h, -4.7, 5.1, h + .015, .12); }); if (i % 5 === 2) S.put(x - 11, z, a, 3, 1, p => { const m = p.f(), h = y + 1.25 - p.y; m.mat('metal', 'concrete', HUE.zinc, { wear: .3 }); m.tube(0, h, 0, .08, h + 5.4, .06, 6); m.mat('lamp', 'concrete', [1, .86, .62], { lit: .9 }); m.box(0, h + 5.3, -.5, .14, h + 5.42, .5, { bottom: true }); }); }
    S.area(box(238, 60, 292, 344), SLAB, .8); const c: RGB[] = [HUE.union, HUE.rust, HUE.white, K.olive, mx(MC.vaultBlue, MC.straw, .35)]; for (let i = 0; i < 40; i++) { const s = 262 + (i % 3) * 6.8, t = 82 + Math.floor(i / 3) * 14.5 + (i % 2) * 6.6; if (t > 330 || r() < .16) continue; const hi = r() < .45; S.put(s, t, PI / 2, 4, 1, p => { container(p, { c: c[i % 5], seed: i }); if (hi) container(p, { c: c[(i * 3 + 1) % 5], seed: i + 50, y: 2.62 }); }); } const g = railAt(196); S.put(g[0] - 17, 196, g[2] - PI / 2, 24, 0, p => gantry(up(p, .1), 21.5, 13, .2)); }
  // 起降坪和高炮
  for (const [s, t] of [[158, 24], [204, -34]]) S.put(s, t, .06, 24, 0, p => pad(p, late ? .5 : .1)); if (!late || ch < T.wind) S.put(158, 24, 1.2, 32, 0, p => orca(up(p, .6), { seed: 3, open: true, lit: true })); for (const [s, t, a] of [[122, 92, .6], [286, -34, -.7], [292, 552, .9]]) { S.put(s, t, a, 6, 1, p => flak(p, 3)); S.put(s, t, a, 7, 1, p => sandbags(p, Array.from({ length: 14 }, (_, k): P => { const w = -2.6 + k * .4; return [Math.cos(w) * 5.6, Math.sin(w) * 5.6]; }), 4, 7)); }
  for (const [s, t] of [[112, 134], [292, 30], [292, 470], [150, 590]]) S.put(s, t, 0, 5, 0, p => tower(p, { h: 10, steel: true, lit: true, roof: true, seed: 5 })); for (const [s, t] of [[206, 60], [206, 220], [206, 356], [240, 470], [150, 470], [250, 350]]) floodMast(S, s, t, 13, true);
  S.put(130, 150, 0, 12, 1, p => { net(p, 9, 6, 4, 3); const m = p.f(); for (let i = 0; i < 10; i++) crate(m, (i % 5) * 1.4 - 3, Math.floor(i / 5) * 1.3 - .6, .6, .4, .4, K.olive, 0, i); });
  convoy(e, inPad, run ? 78 : 60, 2.4, 757, { load: 'canvas' }); people(S, [[110, 252, 10, 18, 'corp'], [110, 420, 8, 18, 'corp'], [200, 240, 16, 26, 'civ'], [276, 200, late ? 8 : 16, 50, 'worker'], [180, 500, 10, 40, 'worker']], ch);
}
/** 半圆拱顶的库房 */
function hall(p: Pen, a: number, b: number, h: number, seed: number, open: boolean) {
  const m = p.f(), n = p.lod > 1 ? 14 : 7, c = mx(HUE.zinc, K.olive, .35); m.mat('plain', 'concrete_worn', CON); m.box(0, -.8, 0, a + .4, .18, b + .4); m.mat('plain', 'corrugated', c, { seed, wear: .35 }); const at = (i: number): [number, number] => { const w = PI * i / n; return [-Math.cos(w) * b, .18 + Math.sin(w) * h]; }; for (let i = 0; i < n; i++) { const [t0, y0] = at(i), [t1, y1] = at(i + 1), l = Math.hypot(t1 - t0, y1 - y0); m.quad([[-a, y0, t0], [a, y0, t0], [a, y1, t1], [-a, y1, t1]], [0, (t1 - t0) / l, -(y1 - y0) / l], [[0, i], [2 * a, i], [2 * a, i + 1], [0, i + 1]], .8 + .2 * Math.sin(PI * i / n)); }
  for (const e of [-1, 1]) { m.mat('plain', 'corrugated', jig(c, .92), { seed: seed + 1, wear: .4 }); m.poly((e > 0 ? Array.from({ length: n + 1 }, (_, i) => at(n - i)) : Array.from({ length: n + 1 }, (_, i) => at(i))).map(([t, y]) => [e * a, y, t]), [e, 0, 0]); m.mat('plain', open && e < 0 ? 'concrete' : 'corrugated', open && e < 0 ? HUE.deep : HUE.union, { seed, wear: .4 }); m.box(e * (a + .04), .18, 0, .05, 4.6, 2.9); if (p.lod > 1) { m.mat('lamp', 'concrete', [1, .86, .62], { lit: .7 }); m.box(e * (a + .3), 5, 0, .25, 5.12, .2, { bottom: true }); } }
}
function tankVehAt(p: Pen, i: number) { truck(p, { c: K.olive, seed: 20 + i, load: 'armor' }); }
/** 卧式油罐 */ function fuel(p: Pen, i: number) { const m = p.f(); m.mat('plain', 'concrete_worn', CON, { seed: i }); for (const s of [-2.4, 2.4]) m.box(s, -.5, 0, .4, 1.1, 1.3); m.mat('metal', 'rust', jig(HUE.white, .95), { seed: i, wear: .4 }); m.limb([[-4, 2.2, 0], [-3.7, 2.2, 0], [3.7, 2.2, 0], [4, 2.2, 0]], [.9, 1.45, 1.45, .9], p.lod > 1 ? 16 : 8, true); if (p.lod > 1) { m.mat('metal', 'rust', HUE.steel); m.box(0, 3.6, 0, .4, 3.95, .4); for (const e of [-1, 1]) m.bar([3, 0, e * 1.6], [3, 3.6, e * .5], .06); } }
type Pen = Parameters<typeof booth>[0];

/** 道口、岗亭和铁丝网：740 起 */
function gates(S: Site, e: Era, ch: number) {
  for (const n of [true, false]) { const q = crossAt(n), t = Math.PI / 2 + (q.ra - q.a - Math.PI / 2); S.put(q.x, q.z, q.a, 14, 0, p => crossing(p, q.y + .69 - p.y, t, 4.9, ch >= T.rail)); const c = Math.cos(q.a), d = Math.sin(q.a), k = n ? -1 : 1; S.put(q.x + c * 13 * k + d * 8, q.z + d * 13 * k - c * 8, q.a, 3, 1, p => booth(p, { c: HUE.union, lit: true, seed: 3 })); }
  if (ch < T.done) return; const W = (x: number, z: number) => { let b = 1e9; for (let i = 0; i + 1 < WAY.length; i++) { const p = WAY[i], q = WAY[i + 1], u = Math.max(0, Math.min(1, ((x - p[0]) * (q[0] - p[0]) + (z - p[1]) * (q[1] - p[1])) / ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2))); b = Math.min(b, Math.hypot(x - mix(p[0], q[0], u), z - mix(p[1], q[1], u))); } return Math.min(b - 6.5, Math.abs(x - railAt(z)[0]) - 5); };
  mesh(e, [...PAD.slice(0, 8), PAD[8]].map(([x, z]): P => [x - (x > 300 ? 4 : 0), z]), 3, { razor: true, gate: (x, z) => W(x, z) < 0 });
}
export const fushanBase: Place = place('fs:base', PAD, [T.taken, T.dig, T.done, T.rail, T.late, T.wind], (ch, e) => {
  const S = new Site(e, [0, 0], 0); if (ch < T.taken) return;
  S.area(PAD.map(([x, z]): P => [220 + (x - 220) * .985, 280 + (z - 280) * .99]), ch < T.dig ? mx(MC.soil, MC.concrete, .3, .74) : GRIT, ch < T.dig ? .55 : .74);
  if (ch >= T.dig) { S.street(inPad, 4.8, RoadCls.New); gates(S, e, ch); }
  if (ch < T.dig) camp(S); else if (ch < T.done) dig(S, e); else built(S, e, ch);
  // 场坪外面的山坡：砍过的树又长回来一些
  { const r = rng(12), o: [number, number, number][] = []; for (let i = 0; i < 90; i++) { const x = 60 + r() * 300, z = -110 + r() * 760, d = padAt(x, z); if (d < 6 || d > 42 || Math.abs(x - (z > -440 && z < 800 ? railAt(z)[0] : 0)) < 14 || WAY.some(q => Math.hypot(q[0] - x, q[1] - z) < 13)) continue; o.push([x, z, 2.4 + r() * (ch >= T.late ? 6 : 3.2)]); } trees(S, o, 731); }
  { const r = rng(9); for (let i = 0; i < 26; i++) { const x = 70 + r() * 280, z = -90 + r() * 720, d = padAt(x, z); if (d > 7 && d < 50 && Math.abs(x - railAt(z)[0]) > 14 && !WAY.some(q => Math.hypot(q[0] - x, q[1] - z) < 18)) bushes(S, x, z, 9, 9, 731 + i, .7, .9); } }
});
/** 西北山梁上的滚筒状风车（910） */
export const fushanMill: Place = place('fs:mill', [[-6, -300], [-6, -530], [-200, -530], [-200, -300]], [T.wind], (ch, e) => { if (ch < T.wind) return; const S = new Site(e, [0, 0], 0); for (const [i, [x, z]] of MILLS.entries()) { S.put(x, z, i * .4, 30, 0, p => drumMill(p, i * .37, true)); S.spot(x, z, 9, GRIT, .8, .4, i, .8); } });
