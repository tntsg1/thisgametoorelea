// 拆解翻新塔（推测）：赃物从楼顶索道进来，往下一层层拆开、磨掉编号、重新装好，底下三层当场卖掉。没用的扔进后墙的熔炉。
// 依据是布格拉替人销赃（313）、是中部有名的黑市（366）、科技很高而日子很苦（768）。整座塔是敞开的黑钢架，机器和一排排工位从街上就看得见。
import { rng } from '../../shared/noise.ts';
import { jit, pick, type RGB } from '../city/city.ts';
import { folk } from '../city/folk.ts';
import type { Fire, Ticker } from '../city/fx.ts';
import { BUWEN, SHOUHUO, corners } from '../city/posters.ts';
import type { Item } from '../city/kit.ts';
import type { Mesh } from '../city/mesh.ts';
import { C as MC, mx } from '../city/pal.ts';
import { BEACON, GLOW, lin3, type Neon, image } from './signs.ts';
import { steel } from './tower.ts';

/** 四座拆解翻新塔：中心 x、z，楼顶索道站台离地高。平面沿街 100 米、进深 60 米，在大街南口两侧 */
export const REFIT: [number, number, number][] = [[188, -450, 206], [188, -590, 206], [332, -450, 206], [332, -590, 206]];
/** 塔和后墙熔炉占的地：城里的旧楼让开 */
export const refitAt = (x: number, z: number, d = 0): boolean => z > -650 - d && (x < 260 ? x > 136 - d && x < 226 + d : x > 294 - d && x < 384 + d);
const A = 50, B = 30, H = 200;
/** 各层楼板。0–2 市场，3 试机，4–7 组装，8–9 抹号，10–13 拆解，14 验货 */
const L = [0, 10, 20, 30, 42, 54, 66, 78, 90, 105, 120, 132.5, 145, 157.5, 170, H];
const kindOf = (i: number): number => i < 3 ? 0 : i < 4 ? 1 : i < 8 ? 2 : i < 10 ? 3 : i < 14 ? 4 : 5;
const LIGHT: [RGB, number][] = [[GLOW[0], .34], [GLOW[4], .4], [GLOW[5], .5], [GLOW[0], .5], [GLOW[4], .62], [GLOW[1], .5]];
const glow = (m: Mesh, c: RGB, lit: number, seed = 0) => m.mat('glow', 'concrete', c, { lit, green: 0, seed }), DARK = mx(MC.graphite, MC.rust, .22), SLAB = mx(MC.graphite, MC.concrete, .3);
const CRATE: RGB[] = [mx(MC.rust, MC.graphite, .3), mx(MC.canvas, MC.graphite, .45), mx(MC.alloy, MC.graphite, .4), mx(MC.vaultBlue, MC.graphite, .4), mx(MC.olive, MC.graphite, .3)];
/** 远处的工人：身子和头 */
const worker = (m: Mesh, s: number, y: number, t: number, c: RGB) => { m.mat('plain', 'plaster', c, { wear: .6 }); m.box(s, y, t, .26, y + 1.45, .2, { bottom: false }); m.mat('plain', 'plaster', MC.ceramic, { wear: .2 }); m.box(s, y + 1.47, t, .12, y + 1.76, .13); };
/** 机械臂：底座、大臂、小臂、爪 */
function arm(m: Mesh, s: number, y: number, t: number, d: number, e: number, q: number, lod: number) {
  const p: [number, number, number][] = [[s, y, t], [s, y + 1.8, t], [s + d * (1 + q), y + 5.2 + q, t - e * 1.2], [s + d * (3.6 + q), y + 4 - q, t - e * 3.4], [s + d * (3.8 + q), y + 2.1, t - e * 3.8]]; m.mat('metal', 'rust', mx(MC.hazard, MC.graphite, .3), { wear: .7 });
  if (lod < 3) { m.bar(p[1], p[2], .7); if (lod > 1) m.bar(p[2], p[3], .5); return; } m.box(s, y, t, .9, y + 1, .9); m.limb(p, [.6, .55, .42, .32, .2], 6); m.mat('metal', 'concrete', MC.graphite, { wear: .5 }); for (const k of [-.35, .35]) m.bar(p[4], [p[4][0] + k, p[4][1] - .9, p[4][2]], .14);
}
/** 一座塔。side：-1 在大街西边、1 在东边，正面朝大街；k 是几号塔 */
function refit(x: number, z: number, side: 1 | -1, k: number): Neon {
  const g = (up: number, I: number, c: RGB): number[] => [x - side * 34, up, z, I, ...lin3(c)], south = side; /* 局部 s 的正方向：西边的塔朝北，东边的朝南，所以朝南那一头是 s = side·A */
  return { x, z, r: 72, min: 0, glow: [...g(60, 70, GLOW[5]), ...g(104, 60, GLOW[0]), ...g(145, 90, GLOW[4]), ...g(15, 60, GLOW[0]), ...g(150, 150, GLOW[0])], build(m, y, lod) {
    const r = rng(7300 + k), F = () => m.frame(x, y, z, 0, side); F(); m.aoLo = .8;
    // 楼板、柱子、中间的滑槽
    m.mat('plain', 'concrete_worn', SLAB, { wear: .9, soot: .5 }); for (let i = 1; i < L.length; i++) if (lod > 0 || i % 2 || i > 13) m.box(0, L[i] - 1.1, 0, A, L[i], B, { bottom: true });
    m.mat('metal', 'rust', DARK, { wear: .8, soot: .5 }); for (const s of lod < 1 ? [-49, 0, 49] : [-49, -30, -10, 10, 30, 49]) for (const t of lod < 1 ? [-29, 29] : [-29, 0, 29]) m.box(s, -1, t, 1.1, H, 1.1, { top: false });
    m.mat('plant', 'concrete_worn', mx(MC.alloy, MC.graphite, .55), { wear: .8, soot: .4, lit: .1 }); m.box(0, 0, 0, 5, 192, 5, { top: false });
    // 后墙的三座熔炉和烟囱
    for (const s of [-32, 0, 32]) { m.mat('plain', 'concrete_worn', mx(MC.graphite, MC.soil, .2), { wear: .9, soot: .9 }); m.box(s, -1, -B - 7, 8, 14, 7); m.tube(s, 14, -B - 8, 2.9, H + 26 + s * .2, 2.1, lod < 1 ? 6 : 10, false); glow(m, GLOW[5], .9, s & 7); m.box(s, 1.2, -B - 14.1, 3.2, 4.6, .15); if (lod > 0) { m.mat('metal', 'rust', mx(MC.rust, MC.graphite, .4), { wear: .9 }); for (let Y = 40; Y < H + 20; Y += 34) m.box(s, Y, -B - 8, 3.2, Y + .8, 3.2, { bottom: true }); } }
    // 每层的灯
    for (let i = 0; i < L.length - 1; i++) { const [c, q] = LIGHT[kindOf(i)]; glow(m, c, q, i * 17 & 255); for (const t of lod < 2 ? [B + .12] : [-B - .12, B + .12]) m.box(0, L[i + 1] - .9, t, A - 2, L[i + 1] - .3, .1, { bottom: true }); }
    // 招牌：正面一条竖的，朝南一条短的
    const board = (s: number, Y: number, t: number, a: number, h: number) => { m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .12), { wear: .6, soot: .4 }); m.box(s, Y, t, a, Y + h, .5, { bottom: true }); }, bs = south * 40;
    board(bs, 84, B + 1.6, 9.4, 78); image(m, corners(BUWEN), bs, 123, B + 2.2, 18.2, 75, GLOW[0], .5, 3);
    if (!(k & 1)) { m.frame(x, y, z, 1, 0); board(side * -14, 100, A + 1.6, 12.5, 50); image(m, corners(SHOUHUO), side * -14, 125, A + 2.2, 24, 48, GLOW[1], .4, 5); F(); }
    // 楼顶：索道站台、吊机、警灯
    m.mat('metal', 'rust', DARK, { wear: .8 }); m.box(0, 205, 0, 24, 206, 17, { bottom: true }); for (const s of [-22, 22]) for (const t of [-15, 15]) m.box(s, H, t, .7, 205, .7, { top: false }); m.box(-38, H, 12, .9, H + 24, .9); m.bar([-46, H + 22, 12], [-8, H + 25, 12], 1); glow(m, BEACON, .9, 1); m.box(-38, H + 24, 12, .5, H + 25, .5); if (lod < 1) return;
    // 斜撑、边梁、后墙的管子
    steel(m, r, .8); for (const e of [-1, 1]) for (let i = 0; i < L.length - 1; i++) { const a = i & 1 ? 1 : -1; m.bar([e * 49.4, L[i], -29 * a], [e * 49.4, L[i + 1], 0], .7); m.bar([e * 49.4, L[i + 1], 0], [e * 49.4, L[i], 29 * a], .7); } for (const [i, s] of [[3, -20], [5, 20], [8, -20], [10, 20], [12, -20]]) for (const e of [-1, 1]) m.bar([s - 10 * e, L[i], B - .4], [s + 10 * e, L[i + 2], B - .4], .7);
    for (let i = 0; i < 6; i++) { m.mat('metal', 'rust', mx(pick(r, [MC.rust, MC.alloy, MC.concrete]), MC.graphite, .35), { wear: .9 }); const s = -46 + i * 3.1 + (i > 2 ? 60 : 0), R = .5 + r() * .7; m.tube(s, 0, -B - 1.6, R, 90 + r() * 100, R, lod > 1 ? 8 : 5, false); }
    // 拆解层的机械臂、抹号层的磨床、组装层的工位、传送带
    for (let i = 3; i < L.length - 1; i++) { const Y = L[i], q = kindOf(i); if (q !== 5) { m.mat('metal', 'concrete_worn', mx(MC.graphite, MC.alloy, .25), { wear: .7 }); for (const t of [-17, 17]) for (const e of [-1, 1]) m.box(e * 26, Y + .5, t, 19, Y + 1.1, 1.1, { bottom: true }); }
      if (q === 4) for (const e of [-1, 1]) for (let s = -43; s < 46; s += lod < 2 ? 24.4 : 12.2) if (Math.abs(s) > 7) arm(m, s, Y, e * 24, r() < .5 ? 1 : -1, e, r(), lod);
      if (q === 3) for (const e of [-1, 1]) for (let s = -42; s < 44; s += 14) { m.mat('plant', 'concrete_worn', mx(MC.graphite, MC.soil, .15), { wear: .8, soot: .8, lit: 0 }); m.box(s, Y, e * 24, 3.4, Y + 5.4, 2.6); glow(m, GLOW[5], .9, i + s & 63); m.box(s, Y + 1.4, e * 26.7, 1.5, Y + 2.9, .1); }
      if (q === 5 && lod > 1) for (const e of [-1, 1]) for (const s of [-34, -18, 18, 34]) { glow(m, GLOW[1], .7, s & 63); const n = 8; for (let j = 0; j < n; j++) { const a = j / n * Math.PI, b = (j + 1) / n * Math.PI, P = (u: number): [number, number, number] => [s + Math.cos(u) * 5, Y + 4 + Math.sin(u) * 7, e * 24]; m.bar(P(a), P(b), .6); } for (const d of [-5, 5]) m.bar([s + d, Y, e * 24], [s + d, Y + 4, e * 24], .6); }
      if ((q === 1 || q === 2) && lod < 2) { m.mat('metal', 'concrete_worn', mx(MC.alloy, MC.graphite, .5), { wear: .7 }); for (const e of [-1, 1]) m.box(0, Y + .1, e * 26, 46, Y + 1.1, .7); } else if (q === 1 || q === 2) { const st = lod < 3 ? 13 : 7.6; for (const e of [-1, 1]) for (let s = -45; s < 47; s += st) { if (Math.abs(s) < 6) continue; m.mat('metal', 'concrete_worn', mx(MC.alloy, MC.graphite, .5), { wear: .7 }); m.box(s, Y + .1, e * 26, lod < 2 ? 5 : 1.9, Y + 1, .7); if (lod > 1) worker(m, s, Y, e * 24.6, mx(MC.hazard, MC.graphite, .62)); if (lod > 2) { /* 每个工位一只铁笼，头顶一盏灯 */ m.mat('metal', 'rust', DARK, { wear: .8 }); m.bar([s - 2.6, Y, e * 23.4], [s - 2.6, Y + 3.2, e * 23.4], .09); for (const v of [1.5, 3.2]) m.bar([s - 2.6, Y + v, e * 23.4], [s + 2.6, Y + v, e * 23.4], .06); m.mat('lamp', 'concrete', MC.ceramic, { lit: .9 }); m.box(s, Y + 2.9, e * 26, 1, Y + 3, .12, { bottom: true }); } } }
      if (lod > 1) for (const t of [-17, 17]) for (let j = 0; j < (lod > 2 ? 12 : 3); j++) { const s = (r() < .5 ? -1 : 1) * (8 + r() * 36), a = .4 + r() * .7; m.mat('plain', 'corrugated', jit(r, pick(r, CRATE), .1), { wear: .8 }); m.box(s, Y + 1.1, t, a, Y + 1.7 + r() * .9, .4 + r() * .4); } }
    // 底下三层市场：一格格摊位，红蓝灯牌
    for (let i = 0; i < 3; i++) for (const t of lod < 3 ? [B - 4] : [B - 4, B - 15, -B + 15, -B + 4]) for (let s = -44; s < 46; s += lod < 2 ? 17.6 : 8.8) { if (Math.abs(s) < 7 || r() < .08) continue; const Y = L[i], a = lod < 2 ? 7 : 3.4; m.mat('shack', pick(r, ['corrugated', 'rust', 'plaster']), jit(r, pick(r, CRATE), .12), { wear: .9, lit: .7, seed: r() * 255 }); m.box(s, Y, t - 1.4, a, Y + 3.2, 1.8); m.mat('plain', 'corrugated', mx(MC.rust, MC.graphite, .3), { wear: .9 }); m.box(s, Y + 3.2, t, a + .3, Y + 3.4, 3.4, { bottom: true }); glow(m, pick(r, GLOW), .8, r() * 255); m.box(s, Y + 3.7, t + 3, a * .7, Y + 4.9, .12); if (lod > 2) { m.mat('metal', 'rust', mx(MC.alloy, MC.graphite, .4), { wear: .7 }); m.box(s, Y, t + 1.6, a * .8, Y + .95, .5); for (let j = 0; j < 3; j++) { m.mat('plain', 'corrugated', jit(r, pick(r, CRATE), .15), { wear: .6 }); m.box(s + (j - 1) * a * .5, Y + .95, t + 1.6, .3 + r() * .4, Y + 1.3 + r() * .4, .3); } } }
    if (lod > 2) { steel(m, r, .8); for (let i = 1; i < L.length; i++) for (const v of [.6, 1.2]) for (const e of [-1, 1]) m.bar([-A, L[i] + v, e * (B - .2)], [A, L[i] + v, e * (B - .2)], .09); }
    if (lod > 2) for (let i = 0; i < 14; i++) folk(m, (r() - .5) * 88, L[i % 3], B - 8.5 + r() * 2.4, r() * 6.28, i * 7 + k, false);
  } };
}
/** 跨过大街的传送廊：把西边拆下来的零件送到东边组装。h 是廊底离地高 */
const gallery = (z: number, h: number, k: number): Item => ({ x: 260, z, r: 48, min: 0, build(m, y, lod) {
  const r = rng(7400 + k); m.frame(260, y, z, 1, 0); m.mat('ribbon', 'corrugated', mx(MC.graphite, MC.rust, .3), { wear: .8, soot: .5, lit: .7, seed: k }); m.box(0, h, 0, 42, h + 5, 2.6, { bottom: true }); steel(m, r, .8); for (const e of [-3.2, 3.2]) for (const v of [-1.4, 6.6]) m.box(0, h + v, e, 42, h + v + .8, .4, { bottom: true }); if (lod < 1) return;
  const n = 12; for (const e of [-3.2, 3.2]) for (let i = 0; i < n; i++) { const a = -42 + i * 7; m.bar([a, h + (i & 1 ? 6.8 : -1), e], [a + 7, h + (i & 1 ? -1 : 6.8), e], .5); } m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .1), { wear: .6 }); if (!k) { m.box(0, h - 11, 3.4, 33, h - 1.6, .3, { bottom: true }); for (const s of [-30, 0, 30]) m.bar([s, h - 2, 3.2], [s, h, 3.2], .4); }
} });
export const refits = (): Item[] => [...REFIT.map(([x, z], i) => refit(x, z, x < 260 ? -1 : 1, i)), gallery(-450, 58, 0), gallery(-590, 116, 1)];
/** 滚动字幕：跨街廊下面一块、火石大厦正面两块。内容是推测，按 768 章说的意思写 */
const say = (at: [number, number], up: number, w: number, h: number, text: string, speed: number): Ticker => ({ at, up, w, h, text, from: -9, to: 1061, speed, c: [1, .22, .14] });
export const tickers: Ticker[] = [say([260, -450 + 3.9], 51.7, 64, 8, '看完三十秒广告才能开门　电梯按层收费　净水按桶收费　逾期按秒计息', 7), say([256, -2270 + 31.4], 150, 34, 12, '火石集团提醒您：今天的利息已经入账', 6), say([260, -2270 + 58.6], 21, 86, 7, '欠款人请到一号窗口　可以用义体抵债　可以用工时抵债', 8)];
/** 熔炉的黑烟；内战那几章南城和高楼区也在烧（1062） */
export const smoke: Fire[] = [
  /* 大街上井盖冒的热汽、工厂区烟囱的灰烟 */ { at: [[233, -300], [288, -760], [232, -1010], [287, -1290], [233, -1560], [286, -1850]].map(([x, z]) => [x, z, 15, .22, .2]), from: -9, to: 1e9, steam: true, R: 900 }, { at: [0, 1, 2, 3].map(i => [3060 + i * 230, -520 + (i & 1) * 460, 170, .4, 92]), from: -9, to: 1e9, R: 1600 },
  { at: REFIT.map(([x, z], i) => [x + (x < 260 ? -38 : 38), z, 90 + i * 12, .3, H + 26]), from: -9, to: 1061, black: true, R: 2500 }, { at: [[60, 2500, 170, .5, 40], [980, 3100, 210, .5, 30], [1560, 2650, 150, .45, 20], [-300, 3300, 160, .45, 20], [-340, -1250, 130, .4, 130], [860, -1700, 150, .4, 150]], from: 1061, to: 1066, black: true, R: 3500 }];
