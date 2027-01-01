// 公共楼（617 起）：一个个四十多米见方的混凝土方块，正中挖穿一个洞，洞是什么形状就是干什么的——十字是医院，一级级往上的台阶是图书馆，方洞里架着球场的是学校，圆洞里挂着钟的是管理处。住宅全是一样的板楼，隔几条街就能靠洞认路。
// 写到的：十人一组、十组一队、十队一区，早上六点钟一响，所有屋子都空了，各组到外面集合（617）；方块和方块之间有学校、图书馆、医院（902）。
// 推测的：楼的样子、尺寸、洞的形状、钟挂在哪里。617 的时候管理处只盖到三分之一，钟先挂在空地的钢架上。
import { hanzi } from '../../hanzi.ts';
import type { Era, Item } from '../../kit.ts';
import { crane, trees } from '../../north/kit.ts';
import { tree } from '../../roads.ts';
import { At, HUE, MC, Pen, Site, jig, mx, rng, type Mesh, type P, type RGB } from '../haiya1/lib.ts';
import { bore, wallHole } from '../jinhe/ferment.ts';
import { slim } from '../luoye/lib.ts';
import { people } from '../xizhou/folk.ts';
import { BAND, COURT, COURT2, LAWN, PATH, PAVE, STEEL, hoop, seat, site } from './kit.ts';
import { ANG, T, at, plain, rect, type Cell } from './plan.ts';

/** 洞的一段：从 y0 到 y1，半宽 w */ type Step = readonly [number, number, number];
type V = [number, number, number];
const CONC: RGB = mx(MC.concrete, MC.ceramic, .42, .98), RED: RGB = mx(MC.rust, MC.ceramic, .12, 1.05), WARM: RGB = [1, .9, .74], COOL: RGB = [.93, .96, 1], BRONZE: RGB = mx(mx(MC.straw, MC.hazard, .3), MC.graphite, .3, .9), TAU = Math.PI * 2;
const HOSP: Step[] = [[10, 19, 4.6], [19, 29, 15.5], [29, 38, 4.6]], BOOK: Step[] = Array.from({ length: 8 }, (_, i): Step => [9 + i * 4, 13 + i * 4, 3 + i * 2]), PLAY: Step[] = [[10, 34, 16]];
const wAt = (q: readonly Step[]) => (y: number): number => q.find(a => y >= a[0] && y < a[1])?.[2] ?? 0;

/** 方块的外壳：半宽 W、高 H、半深 D。正反两面是清水混凝土，开着洞；两侧是成排的窗 */
function shell(m: Mesh, lod: number, W: number, H: number, D: number, ys: number[], w: (y: number) => number, seed: number, lit: number): void {
  m.mat('bigwall', 'concrete', CONC, { seed, wear: .12 }); for (const e of [1, -1]) wallHole(m, 0, e, W, D, ys, w, () => {}); m.mat('hotel', 'concrete', jig(CONC, .98), { seed, lit, wear: .08 }); m.wall(W, -D, W, D, 0, H); m.wall(-W, D, -W, -D, 0, H);
  m.mat('plain', 'concrete_worn', jig(CONC, .9), { seed, wear: .2 }); m.flat(-W, -D, W, D, H); m.mat('plain', 'concrete', CONC, { wear: .12 }); for (const e of [-1, 1]) { m.box(0, H, e * (D - .25), W, H + 1.2, .25); m.box(e * (W - .25), H, 0, .25, H + 1.2, D - .5); } if (lod > 1) { m.mat('metal', 'concrete', STEEL, { wear: .2 }); for (const [s, t, a, b, h] of [[-W * .5, 0, 4, 3, 3], [W * .45, D * .3, 2.4, 2.4, 2.2], [W * .3, -D * .5, 3, 1.6, 2]]) m.box(s, H, t, a, H + h, b); }
}
/** 台阶形的洞的内壁，刷成一种颜色，一眼看得出形状；gap 里的那几面不画（另外摆书架） */
function lining(m: Mesh, D: number, q: readonly Step[], c: RGB, side = true): void {
  m.mat('plain', 'plaster', c, { wear: .1 }); const ledge = (a: number, b: number, y: number, up: number): void => { for (const g of a < .01 ? [0] : [-1, 1]) { const p = g ? [g * a, g * b] : [-b, b], l = Math.min(...p), r = Math.max(...p); m.quad([[l, y, -D], [r, y, -D], [r, y, D], [l, y, D]], [0, up, 0], [[l, -D], [r, -D], [r, D], [l, D]], .85); } };
  q.forEach(([a, b, w], i) => { if (side) for (const g of [-1, 1]) m.quad([[g * w, a, -D], [g * w, a, D], [g * w, b, D], [g * w, b, -D]], [-g, 0, 0], [[-D, a], [D, a], [D, b], [-D, b]], [.72, .72, .95, .95]); const p = i ? q[i - 1][2] : 0; if (w > p) ledge(p, w, a, 1); if (i && p > w) ledge(w, p, a, -1); if (i === q.length - 1) ledge(0, w, b, -1); });
}
/** 底层：一圈玻璃，上面挑出一片薄雨篷，写着名字 */
function foot(m: Mesh, lod: number, W: number, D: number, txt: string, ink: RGB, h = 2.6): void {
  m.mat('pane', 'concrete', WARM, { lit: .7 }); m.box(0, .3, 0, W * .8, 4.6, D + .08, { top: false }); m.mat('metal', 'concrete', STEEL, { wear: .1 }); for (const f of [-1, 1]) { const n = lod > 2 ? 12 : lod > 1 ? 6 : 0; for (let i = 0; i <= n && n; i++) m.box(-W * .8 + i * W * 1.6 / n, .3, f * (D + .12), .09, 4.6, .1); } m.mat('plain', 'concrete', CONC, { wear: .1 }); m.box(0, 4.6, 0, W * .84, 5, D + 4, { bottom: true }); m.box(0, -.3, 0, W * .9, .22, D + 5); for (const s of [-1, 1]) for (const f of [-1, 1]) m.box(s * W * .78, 0, f * (D + 3.5), .3, 4.6, .3); m.mat('lamp', 'concrete', WARM, { lit: .85 }); for (const f of [-1, 1]) m.box(0, 4.5, f * (D + 2), W * .6, 4.58, .12, { bottom: true });
  m.mat('glow', 'concrete', ink, { lit: .5 }); hanzi(m, txt, -([...txt].length * 1.2 - .2) * h / 2, 5.3, D + .2, h, { step: h * 1.2, flat: true });
}
/** 一座公共楼，朝 +t。画好以后，洞里的东西另外摆 */
function block(S: Site, s: number, t: number, W: number, H: number, D: number, q: readonly Step[], c: RGB, txt: string, seed: number, lit: number, f?: (p: Pen, m: Mesh) => void): void {
  const ys = [...new Set([0, ...q.flatMap(a => [a[0], a[1]]), H])].sort((a, b) => a - b); S.put(s, t, 0, W * 1.42 + 3, 0, p => { const m = p.f(); shell(m, p.lod, W, H, D, ys, wAt(q), seed, lit); lining(m, D, q, c, txt !== '图书馆'); foot(m, p.lod, W, D, txt, c); f?.(p, m); });
}
/** 洞里的楼板当地面，人、树、篮球架都摆在上面。坐标还是方块自己的 */
const deck = (e: Era, c: Cell, s: number, t: number, y: number): At => { const o = at(c.s + s, c.t + t), g = plain(o[0], o[1]); return new At(e, o, ANG, () => g + y); };
const glow = (e: Era, x: P, h: number, I: number, R: number): void => { const l = e.items as Item[], i = l[l.length - 1]; (i.lamps ??= []).push(x[0], x[1], h, I, R); };
const yardOf = (e: Era, c: Cell, sec: boolean): Site => { const S = site(e, c.s, c.t); if (!sec) { S.area(rect(-84, -70, 84, 70), PAVE, 1); for (let i = 0; i < 9; i++) S.area(rect(-82 + i * 20, -66, -79.6 + i * 20, 66), PATH, 1); for (const f of [-1, 1]) for (const u of [-1, 1]) S.area(rect(f * 56 - 24, u * 46 - 18, f * 56 + 24, u * 46 + 18), LAWN, 1); } for (const f of [-1, 1]) for (const u of [-1, 1]) trees(S, Array.from({ length: 6 }, (_, i): [number, number, number] => [f * 56 - 17 + (i % 3) * 17, u * 46 - 9 + (i > 2 ? 18 : 0), 6.5 + (i + c.seed) % 3]), c.seed + f * 3 + u & 511); return S; };

/** 医院：十字洞，横臂里是花园，晚上整个十字亮着 */
export function hospital(e: Era, c: Cell, sec: boolean, lit: number): void {
  const S = yardOf(e, c, sec), G = deck(e, c, 0, -8, 19); block(S, 0, -8, 24, 46, 21, HOSP, RED, '医院', c.seed, lit, (p, m) => {
    /* 十字的边在正面描一圈，离远了也认得出 */ m.mat('glow', 'concrete', [1, .3, .2], { lit: .55 }); for (const f of [-1, 1]) for (const [s, y0, a, y1] of [[-4.6, 10, .22, 19], [4.6, 10, .22, 19], [-15.5, 19, .22, 29], [15.5, 19, .22, 29], [-4.6, 29, .22, 38], [4.6, 29, .22, 38], [0, 9.8, 4.8, 10.2], [0, 37.8, 4.8, 38.2], [-10, 18.8, 5.6, 19.2], [10, 18.8, 5.6, 19.2], [-10, 28.8, 5.6, 29.2], [10, 28.8, 5.6, 29.2]]) m.box(s, y0, f * (21 + .06), a, y1, .16, { bottom: true });
    /* 横臂里种树，边上有玻璃栏板 */ m.mat('plain', 'grass', LAWN, { green: .6 }); for (const g of [-1, 1]) m.box(g * 10, 19, 0, 4.2, 19.35, 18); if (p.lod > 1) { m.mat('metal', 'concrete', HUE.glass); for (const f of [-1, 1]) for (const g of [-1, 1]) m.box(g * 10, 19, f * 20.4, 5.3, 20.2, .05); }
    m.mat('lamp', 'concrete', COOL, { lit: .9 }); for (const t of [-12, 0, 12]) for (const g of [-1, 1]) m.box(g * 10, 28.7, t, 1.6, 28.95, .5, { bottom: true });
  }); for (const g of [-1, 1]) for (const t of [-13, -4, 5, 14]) G.put(g * (9 + (t & 1)), t, 0, 3, 1, p => tree(p.m, p.lf, p.x, p.y + .3, p.z, 4.6 + (t & 3) * .5, rng(c.seed + t + g & 1023), p.lod)); glow(e, at(c.s, c.t + 14), 24, 7, 30);
  if (!sec) return; for (let i = 0; i < 6; i++) S.put(-50 + i * 20, 22, 0, 1.4, 2, p => seat(p)); slim(e, () => { people(G as never, [[0, 6, 3, 4, 'civ'], [0, -8, 1, 2, 'droid']], c.seed); people(S, [[0, 24, 10, 22, 'civ'], [0, 18, 2, 5, 'droid']], c.seed + 1); });
}
const SPINE: RGB[] = [mx(MC.rust, MC.ceramic, .15), mx(HUE.union, MC.ceramic, .1), mx(MC.olive, MC.ceramic, .2), mx(MC.hazard, MC.canvas, .3), mx(MC.canvas, MC.ceramic, .5), mx(MC.graphite, MC.vaultBlue, .4), mx(MC.rust, MC.soil, .5)];
/** 图书馆：洞从下往上一级级放宽，级差是满墙的书，级面上坐着看书 */
export function library(e: Era, c: Cell, sec: boolean, lit: number): void {
  const S = yardOf(e, c, sec); block(S, 0, -8, 24, 46, 21, BOOK, mx(MC.sand, MC.ceramic, .42, 1.02), '图书馆', c.seed, lit, (p, m) => {
    const L = p.lod, D = 20.4; for (const g of [-1, 1]) BOOK.forEach(([y, , w], i) => { /* 四米高的一级：下面三层书架 */ m.mat('plain', 'bark', mx(MC.sand, MC.rust, .3, .9), { seed: i, wear: .1 }); m.quad([[g * w, y, -21], [g * w, y, 21], [g * w, y + 4, 21], [g * w, y + 4, -21]], [-g, 0, 0], [[0, 0], [42, 0], [42, 4], [0, 4]], .8); if (L < 1) return; const n = L > 2 ? 26 : L > 1 ? 12 : 6; for (let k = 0; k < 3; k++) for (let j = 0; j < n; j++) { const a = -D + j * 2 * D / n, b = a + 2 * D / n * (.8 + (j * 5 + k) % 4 * .06), y0 = y + .35 + k * 1.15, h = .78 + (j * 3 + k + i) % 3 * .09; m.mat('plain', 'plaster', jig(SPINE[(j * 5 + k * 3 + i * 2) % 7], .85 + (j + k) % 4 * .1), { wear: .2 }); m.quad([[g * (w - .06), y0, a], [g * (w - .06), y0, b], [g * (w - .06), y0 + h, b], [g * (w - .06), y0 + h, a]], [-g, 0, 0], [[a, 0], [b, 0], [b, h], [a, h]], .95); }
      if (L < 2) return; /* 级面边上一道灯和矮桌 */ m.mat('lamp', 'concrete', WARM, { lit: .7 }); m.box(g * (w - .2), y + 3.86, 0, .12, y + 3.94, D, { bottom: true }); m.mat('plain', 'bark', mx(MC.sand, MC.ceramic, .5), { wear: .2 }); for (let j = 0; j < 7; j++) m.box(g * (w - 1.2), y, -18 + j * 6, .45, y + .74, 1.5); });
    m.mat('metal', 'concrete', HUE.glass); if (L > 1) for (const f of [-1, 1]) for (const g of [-1, 1]) BOOK.forEach(([y, , w]) => m.box(g * (w - 1), y, f * 20.8, 1, y + 1.1, .04));
  }); glow(e, at(c.s, c.t + 14), 26, 6, 30); if (!sec) return; for (let i = 0; i < 6; i++) S.put(-50 + i * 20, 22, 0, 1.4, 2, p => seat(p)); slim(e, () => { people(S, [[0, 24, 8, 22, 'civ'], [0, 18, 1, 4, 'droid']], c.seed); for (const [i, g] of [[1, 1], [2, -1], [3, 1], [4, -1]] as const) people(deck(e, c, 0, -8, BOOK[i][0]) as never, [[g * (BOOK[i][2] - 1.1), 14 - i * 2, 1, .4, 'civ']], c.seed + i); });
}
/** 学校：方洞里架着球场，前面的地上还有跑道 */
export function school(e: Era, c: Cell, sec: boolean, lit: number, name: string): void {
  const S = site(e, c.s, c.t); if (!sec) { S.area(rect(-84, -70, 84, 70), LAWN, 1); S.area(rect(-80, -66, 80, -6), PAVE, 1); const R = (a: number, b: number): P[] => Array.from({ length: 40 }, (_, i) => { const w = i / 40 * TAU, x = Math.cos(w), z = Math.sin(w); return [Math.sign(x) * (a - b) + x * b - 14, 35 + z * b]; }); S.area(R(56, 29), COURT, 1); S.area(R(48, 21), LAWN, 1); S.area(rect(50, 6, 80, 34), COURT2, 1); S.area(rect(50, 38, 80, 64), COURT2, 1); }
  const G = deck(e, c, 0, -40, 10.05); block(S, 0, -40, 24, 46, 21, PLAY, BAND[3], name, c.seed, lit, (p, m) => {
    m.mat('plain', 'plaster', COURT, { wear: .2 }); m.box(0, 10, 0, 15.4, 10.05, 20.4); m.mat('plain', 'plaster', HUE.white, { wear: .1 }); if (p.lod > 0) { for (const e1 of [-1, 1]) { m.box(e1 * 8, 10, 0, .07, 10.07, 15); m.box(0, 10, e1 * 15, 8, 10.07, .07); m.box(0, 10, e1 * 9.4, 2.4, 10.07, .06); } m.box(0, 10, 0, 8, 10.07, .07); }
    /* 两头挂着网，球飞不出去；顶上是灯 */ m.mat('metal', 'concrete', STEEL); if (p.lod > 1) for (const f of [-1, 1]) { const n = p.lod > 2 ? 22 : 8; for (let i = 0; i <= n; i++) m.box(-16 + i * 32 / n, 10, f * 20.6, .035, 22, .035); for (let i = 0; i < (p.lod > 2 ? 9 : 4); i++) m.box(0, 11 + i * 12 / (p.lod > 2 ? 9 : 4), f * 20.6, 16, 11.06 + i * 12 / (p.lod > 2 ? 9 : 4), .03, { bottom: true }); } m.mat('lamp', 'concrete', COOL, { lit: .9 }); for (const t of [-12, 0, 12]) for (const g of [-1, 1]) m.box(g * 9, 33.6, t, 1.8, 33.9, .5, { bottom: true });
  }); glow(e, at(c.s, c.t - 18), 24, 6, 30); S.put(-44, -12, 0, 2, 1, p => { const m = p.f(); m.mat('metal', 'concrete', HUE.white); m.tube(0, 0, 0, .1, 11, .06, 6); m.mat('plain', 'plaster', HUE.union); m.box(1.3, 9.2, 0, 1.2, 10.8, .03, { bottom: true }); }); trees(S, Array.from({ length: 18 }, (_, i): [number, number, number] => [-80 + i * 9.4, 67, 6 + i % 3]), c.seed & 511); if (!sec) return;
  for (const f of [-1, 1]) G.put(0, f * 15.2, f > 0 ? Math.PI : 0, 2, 1, p => hoop(p)); for (const t of [8, 40]) { S.put(65, t, 0, 2, 2, p => hoop(p)); S.put(65, t + 23, Math.PI, 2, 2, p => hoop(p)); } slim(e, () => { people(G as never, [[0, 4, 6, 10, 'civ']], c.seed + 5); people(S, [[-14, 35, 10, 28, 'civ'], [65, 20, 5, 9, 'civ'], [0, -12, 8, 16, 'civ']], c.seed); });
}

// ───────── 管理处 ─────────
const HW = 36, HH = 72, HD = 18, CY = 42, CR = 21, SPOT: P = [-28, -24];
/** 钟：一口铜钟，肩圆、腰直、口外撇；顶上的横梁架在洞里 */
function bell(m: Mesh, lod: number, y: number, k: number): void {
  const n = lod > 2 ? 32 : lod > 1 ? 18 : 10, q: [number, number][] = [[0, 8.3], [.7, 8.5], [2.2, 7.5], [5.5, 6.3], [10.5, 5.6], [13.6, 5.1], [15.4, 3.9], [16.3, 1.6]]; m.mat('metal', 'concrete', BRONZE, { wear: .25 }); for (let i = 0; i + 1 < q.length; i++) m.tube(0, y + q[i][0] * k, 0, q[i][1] * k, y + q[i + 1][0] * k, q[i + 1][1] * k, n, i === q.length - 2); m.mat('metal', 'concrete', jig(BRONZE, 1.5), { wear: .1 }); for (const [h, r] of [[2.3, 7.5], [3.1, 7.25], [11.6, 5.5]]) m.tube(0, y + h * k, 0, (r + .12) * k, y + (h + .35) * k, (r + .08) * k, n, true);
  m.mat('plain', 'concrete', mx(MC.graphite, MC.rust, .3, .4)); const c = Array.from({ length: n }, (_, i): V => [Math.cos(i / n * TAU) * 8 * k, y + .1 * k, Math.sin(i / n * TAU) * 8 * k]); for (let i = 0; i < n; i += 2) m.quad([[0, y + .1 * k, 0], c[i], c[(i + 1) % n], c[(i + 2) % n]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], .6); m.mat('metal', 'concrete', STEEL, { wear: .3 }); m.limb([[0, y + 2 * k, 0], [0, y - 1.6 * k, 0], [0, y - 2.6 * k, 0], [0, y - 3.6 * k, 0]], [.3 * k, .3 * k, 1.1 * k, .2 * k], 8, true);
}
/** 管理处：全城最大的方块，72 米高。圆洞里挂着钟，洞边十二道刻度，底下那道最长，是六点 */
export function hall(e: Era, c: Cell, sec: boolean, lit: number, ch: number): void {
  const S = site(e, c.s, c.t), done = ch >= T.second, [s0, t0] = SPOT; if (!sec) { S.area(rect(-84, -70, 84, 70), PAVE, 1); S.area(rect(20, -62, 78, -10), LAWN, 1); /* 集合的格子：十人一组，十组一队 */ if (ch >= T.square) for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) S.area(rect(-76 + i * 19, 12 + j * 27, -62 + i * 19, 34 + j * 27), mx(PAVE, MC.sand, .3, .9), .95); }
  trees(S, Array.from({ length: 12 }, (_, i): [number, number, number] => [28 + (i % 4) * 14, -54 + (i >> 2) * 18, 7 + i % 3]), c.seed & 511);
  S.put(s0, t0, 0, HW * 1.2 + 6, 0, p => {
    const m = p.f(), L = p.lod, n = L > 2 ? 30 : L > 1 ? 18 : 10, ys = [0, ...Array.from({ length: n + 1 }, (_, i) => CY - CR * Math.cos(Math.PI * i / n)), HH], w = (y: number): number => Math.sqrt(Math.max(0, CR * CR - (y - CY) ** 2));
    if (!done) { /* 617：只盖到洞底，钢筋还露着 */ const H = 20; shell(m, L, HW, H, HD, [0, H], () => 0, c.seed, .1); if (L > 1) { m.mat('metal', 'rust', MC.rust, { wear: .8 }); for (let i = 0; i < 48; i++) for (const f of [-1, 1]) m.box(-HW + .6 + i * 1.52, H, f * (HD - .5), .05, H + 2.6 + i % 3 * .3, .05); } m.mat('metal', 'concrete', mx(MC.hazard, MC.canvas, .3), { wear: .4 }); for (let i = 0; i < 13; i++) m.box(-HW + i * 6, 0, HD + 1.6, .07, H + 2, .07); for (let y = 2; y < H + 2; y += 3) m.box(0, y, HD + .9, HW, y + .12, .8, { bottom: true }); return; }
    shell(m, L, HW, HH, HD, ys, w, c.seed, lit); bore(m, HD, ys.slice(1, -1), w, mx(CONC, HUE.union, .16, .92), true); foot(m, L, HW, HD, '奇点城', HUE.white, 6);
    bell(m, L, 33.2, 1); m.mat('metal', 'concrete', mx(HUE.union, MC.graphite, .3), { wear: .15 }); m.box(0, 50, 0, Math.sqrt(CR * CR - 64) + .6, 52.6, 1.6, { bottom: true }); for (const g of [-1, 1]) m.box(g * 3.2, 48.6, 0, .5, 50, 1, { bottom: true });
    for (const f of [-1, 1]) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, six = i === 6, l = six ? 7 : i % 3 ? 2 : 3.6, r0 = CR + 1.2, x = Math.sin(a), y = Math.cos(a), z = f * (HD + .1); m.mat('seam', 'concrete', six ? [1, .62, .2] : WARM, { lit: .85 }); m.bar([x * r0, CY + y * r0, z], [x * (r0 + l), CY + y * (r0 + l), z], six ? 1.1 : .55); }
    m.mat('lamp', 'concrete', WARM, { lit: .95 }); for (const g of [-1, 1]) for (const t of [-9, 9]) m.box(g * 9, CY - 18.6, t, 1.4, CY - 18.2, .8);
  }); if (done) { glow(e, at(c.s + s0, c.t + t0 + HD + 3), 30, 12, 34); glow(e, at(c.s + s0, c.t + t0 + HD + 3), 5, 6, 26); }
  else { S.put(s0 - 20, t0 - 28, 0, 30, 1, p => crane(p, 62, 44, .6, 3)); S.put(s0 + 46, t0 + 4, 0, 30, 1, p => crane(p, 74, 46, 2.9, 5)); S.put(30, 20, 0, 6, 1, p => { const m = p.f(); m.mat('metal', 'rust', mx(MC.alloy, MC.rust, .3), { wear: .4 }); for (const g of [-1, 1]) for (const f of [-1, 1]) m.bar([g * 3.4, 0, f * 2.4], [g * 2.6, 9, f * 1.2], .34); for (const f of [-1, 1]) m.bar([-2.9, 9, f * 1.2], [2.9, 9, f * 1.2], .36); m.bar([0, 9, -1.3], [0, 9, 1.3], .4); bell(m, p.lod, 4.6, .26); }); }
  if (!sec) return; for (let i = 0; i < 5; i++) S.put(30 + i * 11, -6, 0, 1.4, 2, p => seat(p)); slim(e, () => people(S, [[-38, 24, 7, 14, 'civ'], [20, 24, 5, 12, 'civ'], [-20, 50, 5, 16, 'civ'], [s0, t0 + HD + 8, 3, 9, 'droid'], [32, 24, 2, 4, 'civ']], c.seed));
}
