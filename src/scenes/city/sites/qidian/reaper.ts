// 三台联合收割机，排成斜的一队，一台横跨四行稻田，跨度 280 米。腿走在田和田之间的路和水渠两边，长梁从防风林上面过去，梁上开着一排圆孔；割台吊在梁下，稻子吸上来，在中间的塔里脱粒，再从一头卸进卡车。
// 写到的：尘埃镇用履带车带着滚筒收稻子，那一整套叫联合收割，是巨石重工造的（902）；奇点城西边是一望无际的稻田（903）。
// 推测的：奇点城也用同一家的设备；跨度、塔高、样子都是推测，依据是这里的田本来就是一样宽的长条，四行一条水渠，机器可以跨着走。先例是大型喷灌机和斜拉桥。
import { hanzi } from '../../hanzi.ts';
import { place, type Era, type Item, type Place } from '../../kit.ts';
import { tractor } from '../../farm.ts';
import { digits, truck } from '../../north/kit.ts';
import { At, HUE, MC, Pen, jig, mx, type Mesh, type P, type RGB } from '../haiya1/lib.ts';
import { bore, wallHole } from '../jinhe/ferment.ts';
import { people } from '../xizhou/folk.ts';
import { combine } from './fields.ts';
import { ANG, REAPERS, SPAN, T, at, line, plain, rect } from './plan.ts';

type V = [number, number, number];
const WHITE: RGB = mx(MC.ceramic, MC.concrete, .08, 1.02), ORANGE: RGB = mx(MC.hazard, MC.rust, .24), STEEL: RGB = mx(MC.alloy, MC.graphite, .4), DARK: RGB = mx(MC.graphite, MC.alloy, .12, .8), GRAIN: RGB = mx(MC.straw, MC.hazard, .22, 1.15), STRAW: RGB = mx(MC.straw, MC.sand, .3, 1.02), COOL: RGB = [.95, .97, 1];
/** 梁：底高、顶高、半厚，南北两头的位置，一格多宽 */
export const BEAM = { y0: 21, y1: 29.5, d: 2.7, a: -146, b: 148, n: 28 } as const;
const W = (BEAM.b - BEAM.a) / BEAM.n / 2, CY = (BEAM.y0 + BEAM.y1) / 2, HR = 2.9, TAU = Math.PI * 2;
/** 厂名四个字写在塔两边的实心格子上，避开塔身 */ const NAME = [11, 12, 15, 16].map(i => BEAM.a + (2 * i + 1) * W);
const bar = (m: Mesh, p: V, q: V, w: number): void => { m.bar(p, q, w); };

/** 梁的一格：两面开圆孔，孔边一圈橙色的边 */
function panel(p: Pen, i: number): void {
  const m = p.f(), L = p.lod, solid = i < 1 || i > BEAM.n - 2 || Math.abs(i - 13.5) < 3; m.mat('metal', 'concrete', WHITE, { seed: i, wear: .12 }); m.flat(-W, -BEAM.d, W, BEAM.d, BEAM.y1); m.flat(-W, -BEAM.d, W, BEAM.d, BEAM.y0, .6, true);
  if (L < 1 || solid) { for (const e of [1, -1]) wallHole(m, 0, e, W, BEAM.d, [BEAM.y0, BEAM.y1], () => 0, () => {}); if (!solid) { m.mat('plain', 'concrete', DARK); for (const e of [1, -1]) m.box(0, CY - HR * .8, e * BEAM.d, HR * .8, CY + HR * .8, .05); } }
  else { const n = L > 2 ? 14 : L > 1 ? 10 : 6, ys = [BEAM.y0, ...Array.from({ length: n + 1 }, (_, k) => CY - HR * Math.cos(Math.PI * k / n)), BEAM.y1], w = (y: number): number => Math.sqrt(Math.max(0, HR * HR - (y - CY) ** 2)); for (const e of [1, -1]) wallHole(m, 0, e, W, BEAM.d, ys, w, () => {}); bore(m, BEAM.d, ys.slice(1, -1), w, jig(WHITE, .8), true);
    if (L > 1) { m.mat('metal', 'concrete', ORANGE, { wear: .2 }); const k = L > 2 ? 20 : 12, c = (a: number, e: number): V => [Math.cos(a) * (HR + .22), CY + Math.sin(a) * (HR + .22), e * (BEAM.d + .06)]; for (const e of [1, -1]) for (let q = 0; q < k; q++) bar(m, c(q / k * TAU, e), c((q + 1) / k * TAU, e), .36); } }
  /* 梁顶是送粮的带式输送机，罩着壳；旁边一条走人的过道 */ m.mat('metal', 'corrugated', STEEL, { wear: .2 }); m.box(0, BEAM.y1, -.7, W, BEAM.y1 + 1.5, 1.1); m.mat('metal', 'concrete', ORANGE, { wear: .2 }); m.box(0, BEAM.y0 - .35, 0, W, BEAM.y0, .5, { bottom: true }); if (L > 2) { m.mat('metal', 'concrete', STEEL); for (const s of [-W + .1, 0]) m.box(s, BEAM.y1, 2.5, .05, BEAM.y1 + 1.1, .05); for (const y of [.55, 1.1]) m.box(0, BEAM.y1 + y - .04, 2.5, W, BEAM.y1 + y, .04, { bottom: true }); }
  /* 割台前面的投光灯，照着要割的稻子 */ m.mat('lamp', 'concrete', COOL, { lit: .95 }); for (const e of [1, -1]) m.box(0, BEAM.y0 - .5, e * (BEAM.d + .3), .9, BEAM.y0 - .15, .25, { bottom: true });
}
/** 履带：长十三米，链板一片片看得见 */
function crawler(m: Mesh, L: number, t: number, b: number, y: number): void {
  const R = 1.3, A = 5.2, n = L > 2 ? 16 : 8; m.mat('plain', 'asphalt', DARK, { wear: .5 }); m.box(0, y - .05, t, A, y + R * 2, b, { bottom: true }); for (const e of [-1, 1]) m.limb([[e * A, y + R, t - b], [e * A, y + R, t + b]], [R + .05, R + .05], n, true); if (L < 2) return;
  m.mat('metal', 'rust', jig(STEEL, .7), { wear: .5 }); for (let i = 0; i < 9; i++) for (const f of [-1, 1]) m.box(-A + i * A / 4, y + .5, t + f * b, .48, y + 1.45, .07); if (L > 2) { m.mat('metal', 'concrete', jig(DARK, 1.5), { wear: .6 }); for (let i = 0; i < 20; i++) m.box(-A + (i + .5) * A / 10, y + R * 2, t, .2, y + R * 2 + .1, b + .05); }
}
/** 一条腿：每条履带上两根斜柱，收到梁底。tt 是履带的位置，b 是履带半宽，y 是地面比机器的基准高多少 */
function leg(p: Pen, tt: readonly number[], b: number, y: number, no: number): void {
  const m = p.f(), L = p.lod, k = L > 2 ? 12 : L > 1 ? 8 : 5; for (const t of tt) { crawler(m, L, t, b, y); m.mat('metal', 'concrete', ORANGE, { wear: .25 }); m.box(0, y + 2.7, t, 4.6, y + 3.7, b * .8, { bottom: true }); m.mat('metal', 'concrete', WHITE, { wear: .14 }); const q = tt.length > 1 ? t * .45 : 0; for (const e of [-1, 1]) m.limb([[e * 3.8, y + 3.6, t], [e * 2.9, 12, (t + q) / 2], [e * 1.5, BEAM.y0 + .4, q]], [.72, .95, 1.25], k); if (L > 1) { m.mat('metal', 'concrete', STEEL); bar(m, [-3, 10.5, (t + q) / 2], [3, 10.5, (t + q) / 2], .5); } }
  m.mat('metal', 'concrete', ORANGE, { wear: .2 }); m.box(0, BEAM.y0 - 1, 0, 3, BEAM.y0, tt.length > 1 ? 4.2 : 2.2, { bottom: true }); if (L < 2) return; /* 腿上的梯子和编号 */ m.mat('metal', 'concrete', STEEL); const t = tt[tt.length - 1]; if (L > 2) for (let i = 0; i < 40; i++) { const u = i / 40; m.box(3.7 - u * 2.2, y + 3.8 + u * 16.6, t * (1 - u * .55) + b + .2, .3, y + 3.86 + u * 16.6, .04); }
  for (const f of [1, -1] as const) { m.mat('metal', 'concrete', WHITE); m.box(0, y + 4, t + f * .3, 1.5, y + 6, .2, { bottom: true }); digits(m, '0' + no, 0, y + 4.25, t + f * .52, 1.5, DARK, -f as 1 | -1); }
}
/** 割台：拨禾轮、割刀、搅龙槽，一根吸上去的管子，两条吊臂。up 是收工以后抬高多少。往 −s 走 */
function header(p: Pen, B: number, up: number, seed: number): void {
  const m = p.f(), L = p.lod, y = up, n = L > 1 ? 6 : 4; m.mat('metal', 'concrete', ORANGE, { wear: .25, seed }); m.box(-7, y + .35, 0, 1, y + 1.9, B, { bottom: true }); for (const e of [-1, 1]) m.loft([[-10.9, e * B - .14], [-6, e * B - .14], [-6, e * B + .14], [-10.9, e * B + .14]], [[-9, e * B - .14], [-6, e * B - .14], [-6, e * B + .14], [-9, e * B + .14]], y + .2, y + 2.5);
  m.mat('metal', 'concrete', STEEL, { wear: .4 }); m.box(-9.9, y + .25, 0, .3, y + .4, B, { bottom: true }); const c: P = [-9.3, y + 1.95], R = 1.45, a0 = seed * .7; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, q: P = [c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R]; m.mat('metal', 'concrete', i % 2 ? WHITE : ORANGE, { wear: .2 }); bar(m, [q[0], q[1], -B + .3], [q[0], q[1], B - .3], .16); if (L > 1) { m.mat('metal', 'concrete', STEEL); for (const t of L > 2 ? [-B + .4, -B / 2, 0, B / 2, B - .4] : [-B + .4, B - .4]) bar(m, [c[0], c[1], t], [q[0], q[1], t], .1); if (L > 2) for (let t = -B + .8; t < B; t += .9) bar(m, [q[0], q[1], t], [q[0] + .1, q[1] - .42, t], .05); } }
  /* 吸稻子的管子和吊臂 */ m.mat('metal', 'concrete', WHITE, { wear: .1 }); m.limb([[-6.6, y + 1.2, 0], [-4.6, y + 4.5, 0], [-2.6, 13, 0], [-1, BEAM.y0, 0]], [1.5, 1.05, .95, 1.1], L > 2 ? 12 : L > 1 ? 8 : 5); m.mat('metal', 'concrete', STEEL, { wear: .2 }); for (const e of [-1, 1]) { bar(m, [-6.5, y + 1.9, e * B * .62], [-3.4, 11 + up * .4, e * B * .62], .5); bar(m, [-3.4, 11 + up * .4, e * B * .62], [-1.6, BEAM.y0, e * B * .62], .5); if (L > 1) { m.mat('metal', 'concrete', ORANGE); bar(m, [-5.4, y + 4.6, e * B * .62], [-2, BEAM.y0 - 1, e * B * .62 + .5], .24); m.mat('metal', 'concrete', STEEL); } }
  /* 后面压稻草的滚筒 */ m.mat('metal', 'rust', jig(STEEL, 1.1), { wear: .3 }); m.limb([[5.4, y + 1.05, -B], [5.4, y + 1.05, B]], [1, 1], L > 1 ? 12 : 6, true); for (const e of [-1, 1]) bar(m, [5.4, y + 1, e * B * .8], [1.4, BEAM.y0, e * B * .62], .36);
}
/** 中间的塔：下半截是脱粒筒，四周四个旋风分离器，上面是拉索的塔头 */
function tower(p: Pen): void {
  const m = p.f(), L = p.lod, n = L > 2 ? 28 : L > 1 ? 18 : 10, mt = (c: RGB, w = .1): unknown => m.mat('metal', 'concrete', c, { wear: w }); mt(WHITE); m.tube(0, 14, 0, 3, 19, 6, n); m.tube(0, 19, 0, 6, 43, 6, n); m.tube(0, 43, 0, 6, 47.5, 3.4, n); m.tube(0, 47.5, 0, 3.4, 58, 2.9, n); m.tube(0, 58, 0, 2.9, 61, 1.1, n, true); mt(ORANGE, .2); for (const [y, h, r] of [[30, 1.1, 6.15], [42, 1.1, 6.15], [56.4, 1, 3.15]]) m.tube(0, y, 0, r, y + h, r, n, true); mt(STEEL, .3); m.tube(0, 61, 0, .25, 66, .1, 5);
  for (let i = 0; i < 4; i++) { const a = (i + .5) * Math.PI / 2, x = Math.cos(a) * 8.2, z = Math.sin(a) * 8.2, k = L > 1 ? 14 : 7; mt(jig(WHITE, .93)); m.tube(x, 34, z, .5, 39, 2, k); m.tube(x, 39, z, 2, 46, 2, k, true); mt(STEEL, .2); m.limb([[x, 46, z], [x * .96, 48.4, z * .96], [x * .6, 49.4, z * .6], [x * .2, 49.6, z * .2]], [.9, .9, .9, .9], L > 1 ? 8 : 5); m.limb([[x, 34, z], [x * .85, 31, z * .85], [x * .6, 29, z * .6]], [.5, .5, .5], L > 1 ? 7 : 4); }
  m.mat('seam', 'concrete', [1, .2, .12], { lit: .9 }); m.box(0, 66, 0, .3, 66.6, .3); if (L > 1) { /* 塔上一圈观察窗，梁下吊着驾驶舱 */ m.mat('pane', 'concrete', [1, .9, .7], { lit: .7 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, q = a + .3; m.quad([[Math.cos(a) * 6.03, 26, Math.sin(a) * 6.03], [Math.cos(q) * 6.03, 26, Math.sin(q) * 6.03], [Math.cos(q) * 6.03, 28, Math.sin(q) * 6.03], [Math.cos(a) * 6.03, 28, Math.sin(a) * 6.03]], [Math.cos(a + .15), 0, Math.sin(a + .15)], [[0, 0], [1.8, 0], [1.8, 2], [0, 2]]); } }
  mt(WHITE); m.box(-6.6, 15.4, 0, 2.6, 19.4, 3.4, { bottom: true }); m.mat('pane', 'concrete', [1, .93, .8], { lit: .8 }); m.box(-9.1, 16.2, 0, .16, 18.7, 3.1, { bottom: true });
  /* 拉索 */ m.mat('metal', 'concrete', L > 1 ? WHITE : jig(WHITE, .9)); for (const e of [-1, 1]) for (let i = 1; i < 5; i++) for (const s of L > 1 ? [-1, 1] : [0]) bar(m, [s * 1.4, 57.6 - i * .9, e * 2.4], [s * 2.2, BEAM.y1, e * (4 + i * 31)], L > 1 ? .24 : .4);
  /* 梁上的厂名 */ if (L > .5) for (const f of [1, -1]) { const q = p.at(0, 0, f * Math.PI / 2, true).f(); q.mat('metal', 'concrete', ORANGE, { wear: .1 }); [...'巨石重工'].forEach((c, i) => hanzi(q, c, f * NAME[f > 0 ? i : 3 - i] - 2.8, CY - 2.8, BEAM.d + .12, 5.6, { flat: true })); }
}
/** 卸粮：一根弯管伸到卡车上面，稻谷往下流 */
const spout = (p: Pen): void => { const m = p.f(), k = p.lod > 1 ? 10 : 5; m.mat('metal', 'concrete', ORANGE, { wear: .2 }); m.limb([[0, BEAM.y0, 0], [.2, 12, 0], [-.4, 6.6, 0], [-1.2, 4.3, 0]], [1, .8, .7, .75], k); m.mat('plain', 'dirt', GRAIN); m.limb([[-1.2, 4.4, 0], [-1.5, 3.2, 0], [-1.6, 2, 0]], [.34, .3, .5], 6); };
/** 卡车，装了稻谷的车厢里堆着尖 */
const hauler = (p: Pen, seed: number, full: boolean): void => { truck(p, { c: seed % 3 ? HUE.union : mx(MC.olive, MC.ceramic, .2), load: 'none', seed }); if (!full) return; const m = p.f(); m.mat('plain', 'dirt', GRAIN, { seed }); m.loft([[-3.6, -1.08], [.55, -1.08], [.55, 1.08], [-3.6, 1.08]], [[-2.6, -.25], [-.4, -.25], [-.4, .25], [-2.6, .25]], 1.5, 2.25); };
/** 一排稻草捆，直径三米四，滚圆的，放倒在割完的田里 */
const bales = (p: Pen, seed: number): void => { const m = p.f(), n = p.lod > 2 ? 14 : p.lod > 1 ? 9 : 5; for (let i = 0; i < 6; i++) { const s = -55 + i * 22 + (seed * 7 + i * 5) % 6, y = p.h(s, 0), a = ((seed + i * 3) % 7 - 3) * .12, d: P = [Math.sin(a) * 1.7, Math.cos(a) * 1.7]; m.mat('plain', 'bark', jig(STRAW, .92 + (seed + i) % 5 * .04), { seed: seed + i, wear: .3 }); m.limb([[s - d[0], y + 1.65, -d[1]], [s + d[0], y + 1.65, d[1]]], [1.7, 1.7], n, true); } };

function build(ch: number, e: Era): void {
  const work = ch < T.reap; REAPERS.forEach((q, i) => {
    const tc = q.j * 70 + SPAN / 2, o = at(q.s, tc), Y = plain(o[0], o[1]), S = new At(e, o, ANG, () => Y), G = new At(e, o, ANG, plain), up = work ? 0 : 5, dy = (t: number): number => { const [x, z] = S.w(0, t); return plain(x, z) - Y; };
    for (let k = 0; k < BEAM.n; k++) S.put(0, BEAM.a + (2 * k + 1) * W, Math.PI / 2, 7, 0, p => panel(p, k)); S.put(0, 0, 0, 84, 0, tower);
    for (const f of [-1, 1]) S.put(0, f * 140, 0, 16, 0, p => leg(p, [-3.7, 5.6], .8, dy(f * 140), i + 1)); S.put(0, 0, 0, 14, 0, p => leg(p, [0], 1.25, dy(0), i + 1));
    for (const t of [-121.2, -88.8, -51.2, -18.8, 18.8, 51.2, 88.8, 121.2]) S.put(0, t, 0, 17, 0, p => header(p, 15.4, dy(t) + up, Math.round(t) & 15));
    /* 夜里割稻：远处看得见一长排灯 */ const last = (e.items as Item[])[(e.items as Item[]).length - 1]; for (let t = -126; t < 130; t += 36) { const [x, z] = S.w(-4, t); (last.lamps ??= []).push(x, z, 20, work ? 9 : 2, -34); }
    for (let r = 0; r < 4; r++) for (const g of [-15, 15]) for (let k = 0; k < 4; k++) G.put(96 + k * 132 + (r * 37 + g) % 20, -105 + r * 70 + g, 0, 60, 1, p => bales(p, i * 16 + r * 4 + k + (g > 0 ? 50 : 0))); if (!work) return;
    const R = new At(e, at(q.s, tc + q.out * 140), ANG, plain); R.put(0, 0, 0, 12, 0, spout); for (const [s, full] of [[0, 1], [-15, 0], [-27, 0], [-39, 0], [26, 1], [74, 1], [150, 1], [262, 1], [420, 1]]) R.put(s, 0, 0, 5, 1, p => hauler(p, i * 9 + (s & 63), !!full));
    /* 普通收割机、拖拉机和人，拿来比大小 */ G.put(-30, -70 + 20, Math.PI, 6, 1, p => combine(p, 3)); G.put(24, 71, .1, 5, 1, p => tractor(p.f(), 1)); people(G as never, [[12, 3, 3, 5, 'worker'], [14, q.out * 131, 4, 7, 'worker'], [9, q.out * 136, 1, 3, 'droid'], [26, 66, 2, 3, 'worker']], 300 + i);
  });
}
const S0 = REAPERS[2].s, S9 = REAPERS[0].s;
export const reapers: Place = place('qd:reaper', line(rect(S0 - 40, 830, S9 + 640, 1700)), [T.gold, T.reap], (ch, e) => { if (ch >= T.gold) build(ch, e); });
