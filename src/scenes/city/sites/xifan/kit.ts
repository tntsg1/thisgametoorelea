// 西帆港共用的零件：军团的旗、铸铁灯柱、人力吊杆、炸剩的楼、路障、浅水重炮艇。样子是推测。
import { crate, flag, junk, lampPost, rubble, sandbags } from '../../north/kit.ts';
import { M } from '../../city.ts';
import { hull } from '../haiya1/lib.ts';
import { slim } from '../luoye/lib.ts';
import { person } from '../xizhou/folk.ts';
import { DARK, IRON, MC, PI, Pen, Site, T as TT, TILES, WOOD, abs, arch, column, cornice, cos, dome, face, floor, hip, hypot, iron, jig, max, min, mix, mx, parapet, rng, round, sin, type Mesh, type P, type RGB } from '../yinyue/kit.ts';
import { near2 } from '../yinyue/town.ts';
import type { Era } from '../../kit.ts';
import { PORT, YQ, pw } from './plan.ts';

export { DARK, IRON, M, MC, PI, Pen, Site, TILES, TT, WOOD, abs, arch, column, cornice, cos, crate, dome, face, flag, floor, hip, hypot, iron, jig, junk, lampPost, max, min, mix, mx, near2, parapet, person, rng, round, rubble, sandbags, sin, slim, type Era, type Mesh, type P, type RGB };
export const LIT = .74;
/** 军团的旗：红底，金色的矛头 */ export const LEGION: RGB = mx(MC.scarlet, MC.rust, .45, .8), GOLD: RGB = mx(MC.hazard, MC.sand, .35, .92), LIONS: RGB = mx(MC.hazard, MC.rust, .3, .95), BLUE: RGB = mx(MC.vaultBlue, MC.ceramic, .12);
export const MARB: RGB = mx(MC.ceramic, MC.sand, .18, 1.04), MARBS: RGB[] = [MARB, mx(MC.ceramic, MC.concrete, .2, 1.02), mx(MC.ceramic, MC.sand, .38, 1.02), mx(MC.ceramic, MC.rust, .1, 1.02)];
export const REDB: RGB[] = [mx(MC.rust, MC.concrete, .24, .94), mx(MC.rust, MC.sand, .28, .98), mx(MC.rust, MC.graphite, .16, .96), mx(MC.rust, MC.canvas, .3, .92)], ROOFS: RGB[] = [mx(mx(MC.graphite, MC.soil, .22), MC.concrete, .28, .95), mx(MC.rust, MC.concrete, .3, .82), mx(MC.graphite, MC.concrete, .3, .95), mx(MC.rust, MC.graphite, .3, .8)];
export const GRAN: RGB = mx(MC.concrete, MC.graphite, .38, .92), GREY: RGB = mx(MC.concrete, MC.graphite, .22, .9), YELLOW: RGB = mx(MC.sand, MC.soil, .32, 1), DIRT: RGB = mx(MC.soil, MC.sand, .42, .95), BRICKWAY: RGB = mx(mx(MC.rust, MC.concrete, .52, .86), MC.sand, .16, .95), SLABWAY: RGB = mx(MC.ceramic, MC.concrete, .42, .92), KERB: RGB = mx(MC.concrete, MC.ceramic, .35, .95), ASH: RGB = mx(MC.graphite, MC.soil, .3, .6), TIN: RGB[] = [mx(MC.alloy, MC.concrete, .35), mx(MC.rust, MC.concrete, .3, .85), mx(MC.rust, MC.soil, .35, .85), mx(MC.alloy, MC.rust, .5, .85)];
export const hash = (a: number, b: number): number => { const s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - floor(s); };
export const rect = (s0: number, t0: number, s1: number, t1: number): P[] => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
/** 港口坐标的场地 */ export const port = (e: Era): Site => new Site(e, [PORT.x, PORT.z], PORT.g);
export const flat = (_x: number, _z: number): number => YQ + .06;
/** 地坪：离码头二百三十米往里慢慢抬高 */ export const lvl = (t: number): number => YQ + max(0, -t - 230) * .0028;
export { pw };

/** 铸铁路灯（819）：雕花的灯座、三个玻璃灯头 */
export function lamp3(p: Pen, on: boolean, h = 5.6): void {
  const m = p.f(), L = p.lod, n = L > 2 ? 10 : 6, c = mx(MC.graphite, MC.olive, .25, .75); m.mat('metal', 'concrete', c, { wear: .15 }); if (L < 2) { m.box(0, 0, 0, .09, h, .09); } else { m.tube(0, 0, 0, .34, .5, .26, n); m.tube(0, .5, 0, .2, 1.3, .12, n); m.tube(0, 1.3, 0, .09, h, .06, n); m.tube(0, 1.28, 0, .17, 1.42, .17, n); m.tube(0, h - .9, 0, .15, h - .78, .15, n); for (const f of [-1, 1]) m.limb([[0, h - .85, 0], [f * .4, h - .95, 0], [f * .72, h - .7, 0], [f * .72, h - .4, 0]], [.05, .04, .04, .05], 5); }
  m.mat(on ? 'lamp' : 'plain', 'concrete', on ? TT.warm : jig(MC.ceramic, .9), { lit: .8 }); for (const [s, y] of [[0, h], [-.72, h - .4], [.72, h - .4]]) m.tube(s, y, 0, .15, y + .42, .2, L > 1 ? 8 : 4);
}
/** 挂在墙上或者杆上的长条旗，朝 −t */
export function banner(p: Pen, y0: number, y1: number, w: number, c: RGB = LEGION, k: RGB = GOLD): void { const m = p.f(), h = y1 - y0; m.mat('plain', 'plaster', c, { wear: .2 }); m.quad([[-w, y0, 0], [w, y0, 0], [w, y1, 0], [-w, y1, 0]], [0, 0, -1], [[0, 0], [w * 2, 0], [w * 2, h], [0, h]]); if (p.lod < 1) return; m.mat('metal', 'concrete', k, { wear: .1 }); const u = w * .5, y = y0 + h * .58; m.quad([[-u, y, -.03], [0, y - u * 2.2, -.03], [u, y, -.03], [0, y + u * 1.6, -.03]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]]); m.box(0, y1, 0, w + .15, y1 + .1, .06, { bottom: true }); }
/** 人力吊杆：两条木腿、一根斜臂、绞盘。这里的码头没有电动的吊车（815） */
export function derrick(p: Pen, seed: number, load = true): void {
  const m = p.f(), L = p.lod, H = 9 + seed % 3, w = .5 + (seed * 7 % 10) * .09, tip = [0, H * .98, 7.4]; m.mat('plain', 'bark', mx(WOOD, MC.soil, (seed % 4) * .15), { seed, wear: .7 }); for (const f of [-1, 1]) m.limb([[f * 1.9, -.2, -1], [0, H * .86, .5]], [.17, .12], 6); m.limb([[0, .5, .4], tip], [.19, .11], 6); m.mat('metal', 'rust', IRON); m.bar([0, H * .86, .5], tip, .05); m.bar([0, H * .86, .5], [0, .3, -5.4], .05); if (L < 1) return;
  m.mat('plain', 'bark', WOOD, { seed, wear: .6 }); m.box(0, 0, -5.4, 1.3, .3, .6); for (const f of [-1, 1]) m.box(f * 1, .3, -5.4, .1, 1.5, .4); m.mat('plain', 'plaster', mx(MC.canvas, MC.soil, .3)); m.limb([[-.9, 1, -5.4], [.9, 1, -5.4]], [.26, .26], 8, true); m.mat('metal', 'rust', IRON); m.bar(tip, [0, load ? 3 : 1.4, 7.4], .05); if (load) { m.mat('plain', 'plaster', mx(MC.canvas, MC.sand, .4), { seed }); for (let i = 0; i < 4; i++) m.box((i % 2 - .5) * .9, 1.6 + (i >> 1) * .6, 7.4, .42, 2.15 + (i >> 1) * .6, .5, { bottom: true }); } void w;
}
/** 炸剩的楼：塌掉一大半的墙、满地碎砖，烧黑 */
export function wreck(S: Site, s: number, t: number, a: number, b: number, h: number, seed: number, c: RGB, o: { mat?: 'brick' | 'plaster' | 'concrete_panel'; da?: number; keep?: number } = {}): void {
  S.bld(s, t, a, b, h, M.Frame, 'plain', o.mat ?? 'brick', jig(c, .7), { keep: o.keep ?? .42, wear: 1, soot: .75, lit: 0, green: 0, roof: 'concrete_worn', rtint: jig(GREY, .7), seed: seed * 97 & 65535 }, o.da ?? 0); rubble(S, s, t, a * 1.12, b * 1.15, min(2.6, h * .22), seed, o.da ?? 0);
  near2(S.e, () => { const r = rng(seed * 31); for (let i = 0; i < 6; i++) S.put(s + (r() * 2 - 1) * (a + 3), t + (r() * 2 - 1) * (b + 3), r() * 6, 3, 2, p => junk(p, 2.4, seed + i)); });
}
/** 街口的路障：翻倒的板车、沙袋、家具、铁丝（822），w 是半宽 */
export function barricade(p: Pen, w: number, seed: number): void { const m = p.f(), r = rng(seed * 7 + 1), n = p.lod > 1 ? 34 : 12; for (let i = 0; i < n; i++) { const s = (r() * 2 - 1) * w, y = r() * r() * 1.5, k = r(); m.mat('plain', k < .5 ? 'bark' : k < .7 ? 'rust' : 'plaster', k < .5 ? mx(WOOD, MC.soil, r() * .5) : k < .7 ? TIN[i % 4] : mx(MC.canvas, MC.soil, r() * .4), { seed: i, wear: .8 }); const L = .5 + r() * 1.1, a = r() * PI; m.bar([s - cos(a) * L, y, (r() - .5) * 1.6 - sin(a) * L * .4], [s + cos(a) * L, y + r() * .9, (r() - .5) * 1.6 + sin(a) * L * .4], .12 + r() * .3); } }
/** 浅水重炮艇：低矮的宽船身，一座双联 380 毫米炮塔（824、825） */
export function monitor(p: Pen, seed: number, aim = 0): void {
  const m = p.f(), L = p.lod, c = mx(MC.alloy, MC.graphite, .4), n = L > 1 ? 22 : 10; hull(m, L, { L: 108, B: 24, F: 3.4, T: 3.4, c, seed } as never); m.mat('metal', 'concrete', jig(c, .95), { seed, wear: .4 }); m.box(-8, 3.4, 0, 30, 6, 8.6); m.tube(20, 3.4, 0, 9.4, 7.4, 9.2, n); const k = m.sub(20, 7.4, 0, cos(aim), sin(aim)); m.mat('metal', 'concrete', c, { wear: .3 }); m.loft([[-9, -7.6], [8.4, -6], [8.4, 6], [-9, 7.6]], [[-8, -6.6], [5.6, -5.2], [5.6, 5.2], [-8, 6.6]], 0, 5); m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .25)); for (const f of [-1, 1]) m.limb([[6, 2.6, f * 2.7], [14, 3.6, f * 2.7], [27, 5.4, f * 2.7]], [1.1, .82, .56], L > 1 ? 12 : 6, true); k();
  m.mat('metal', 'concrete', jig(c, 1.05), { wear: .35 }); m.box(-14, 6, 0, 9, 12, 6.4); m.box(-12, 12, 0, 5.4, 16.4, 4.6); m.tube(-26, 6, 0, 3.2, 17, 2.8, n); if (L > 1) { m.mat('metal', 'concrete', DARK); m.box(-6.5, 13.6, 0, .1, 15, 4.2, { bottom: true }); m.mat('metal', 'rust', IRON); m.limb([[-13, 16.4, 0], [-13, 33, 0]], [.4, .18], 7); for (const y of [22, 27]) m.bar([-13, y, -4.6], [-13, y, 4.6], .14); for (const f of [-1, 1]) for (const s of [-34, 2]) { m.tube(s, 5, f * 7, 1.7, 7, 1.5, 9); m.bar([s, 6.4, f * 7], [s + 5, 8, f * 7], .24); } }
}
/** 三三两两的人；no 里的地方不站 */
export function folk(S: Site, n: number, b: [number, number, number, number], seed: number, kit: 'civ' | 'worker' | 'corp' = 'civ', no: (s: number, t: number) => boolean = () => false, haul = .25): void { near2(S.e, () => { const r = rng(seed * 71 + 5); for (let i = 0; i < n; i++) { const s = mix(b[0], b[2], r()), t = mix(b[1], b[3], r()), g = r() * 6.28, two = r() < .3, k = r(); if (no(s, t)) continue; S.put(s, t, g, .7, 2, p => person(p, { seed: seed + i, kit, pose: two ? 'talk' : k < haul ? 'carry' : 'walk' } as never)); if (two) S.put(s + sin(-g) * -.95, t - cos(g) * .95, g + PI, .7, 2, p => person(p, { seed: seed + i + 500, kit, pose: 'talk' } as never)); } }); }
