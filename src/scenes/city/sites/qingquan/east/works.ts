// 东南产业区里的一片：坯料仓、制衣厂、家具厂、电器厂、机器人维修厂、回收站和货运地铁站。
// 写到的：城市的产业集中在东南角，沿二环、三环呈扇形（31）。推测的：里面做什么、怎么做。
// 走法：坯料从地铁运来，进仓；按订单取料，沿架空的传送带进三座厂房，从西头进、东头出，一站一站加工；成品往南送到货运站，坐地铁进城；旧东西送回回收站，打碎以后又当坯料。没有高炉和烟囱，热从屋顶的散热片和水池散掉。
import { rng } from '../../../../../shared/noise.ts';
import type { RGB } from '../../../city.ts';
import type { Mesh } from '../../../mesh.ts';
import { trees, type Pen, type Site } from '../../../north/kit.ts';
import { C as MC, mx } from '../../../pal.ts';
import { oval } from '../new/fit.ts';
import { SKIN, china, lamp, sheet, type V } from '../new/forms.ts';
import { CODE, arm, ball, board, paint, steel, track } from '../new/wares.ts';
import { HUE, close, gOld, lv, people } from '../old/kit.ts';
import { DARK, DYE, WOOD, box, cycle, gear, roll, seat, shirt, slabs, washer } from './goods.ts';
import { light, way } from './mall.ts';
import { DOCK, WA, WB } from './plan.ts';

const { sin, cos, PI, min, max, abs, floor } = Math, TAU = PI * 2;
const pave = (m: Mesh, c: RGB = SKIN.pearl) => m.mat('pave', 'concrete', c, { seed: 3, wear: .04 }), glass = (m: Mesh) => m.mat('clear', 'concrete', SKIN.silver, { seed: 7, wear: .02, lit: .4 });
const ORANGE = mx(MC.hazard, MC.rust, .35, 1.12) as RGB, TINT = { cloth: HUE.red, wood: CODE.make, elec: HUE.blue, fix: ORANGE, back: CODE.market, rail: CODE.metro, raw: HUE.slate };

// ───────── 坯料仓 ─────────
/** 一座敞开的立体货架：一头是布，中间是板，另一头是钢卷。堆垛机在巷道里上下取货 */
const RA = 78, RB = 216, RH = 40;
function store(p: Pen, k: number) { // k：沿 t 的第几段，一共六段
  const m = p.f(), L = lv(p), r = rng(310 + k), B = RB / 6, kind = floor(k / 2), F = 5, fh = 7.2, X = [-62, -32, 2, 32, 62]; pave(m); m.box(0, -.6, 0, RA + 4, .25, B);
  for (const [i, x] of X.entries()) { if (L < 1 && i > 0 && i < 4) continue;
    if (L) { steel(m); for (let j = 0; j <= (L > 1 ? 6 : 2); j++) for (const e of [-1, 1]) m.box(x + e * 9, 0, -B + j * 2 * B / (L > 1 ? 6 : 2), .28, RH - 4, .28); paint(m, TINT.raw); for (let f = 0; f <= F; f++) for (const e of L > 1 ? [-1, 1] : [1]) m.box(x + e * 9, f * fh + .3, 0, .2, f * fh + .75, B, { bottom: true }); }
    const n = L > 2 ? 9 : L > 1 ? 6 : 3; for (let f = 0; f < F; f++) for (let j = 0; j < n; j++) { const c = DYE[floor(r() * DYE.length)], t = -B + (j + .5) * 2 * B / n, y = f * fh + .8, w = B / n * .84; if (r() < .1) continue; if (L < 1) { paint(m, kind === 0 ? c : kind === 1 ? WOOD : MC.alloy); m.box(x, y, t, 8.4, y + 5, w); continue; } if (kind === 0) { if (L > 1) for (const e of [-1, 1]) for (let h = 0; h < 2; h++) { const q = DYE[floor(r() * DYE.length)]; const back = m.sub(x + e * 4.4, y + h * 2.7, t, 0, 1); roll(m, L, 0, 0, 0, 1.32, 4, q); back(); } else { paint(m, c); m.box(x, y, t, 8.4, y + 5, w); } } else if (kind === 1) slabs(m, x, y, t, 8, w, L > 1 ? 7 : 2, j % 3 ? WOOD : c, L > 1 ? .62 : 2.4); else if (L > 1) { const back = m.sub(x, y, t, 1, 0); for (const e of [-1, 1]) roll(m, L, e * 4.2, 0, 0, 2.4, w * .8, (j + f) % 3 ? MC.alloy as RGB : mx(MC.canvas, MC.hazard, .3) as RGB); back(); } else { steel(m); m.box(x, y, t, 8, y + 4.6, w * .8); } } }
  if (L > 0) for (const x of [-47, -15, 17, 47]) { const t = (r() * 1.4 - .7) * B, y = floor(r() * F) * fh + 1; steel(m); for (const e of [-1, 1]) m.box(x + e * 2.4, 0, t, .3, RH - 4, .3); paint(m, HUE.gold); m.box(x, y, t, 4.6, y + .6, 2.6, { bottom: true }); m.box(x, y + .6, t, 3.6, y + 3, 1.8); lamp(m, SKIN.warm, .8); m.box(x, RH - 4, t, 3, RH - 3.8, .5, { bottom: true }); }
  // 屋顶：一张白板，上面一排排散热片
  china(m); m.box(0, RH, 0, RA + 7, RH + 1.4, B, { bottom: true }); paint(m, TINT.raw); for (const e of [-1, 1]) m.box(e * (RA + 7), RH - .6, 0, .3, RH + 2, B, { bottom: true }); if (L) { steel(m); for (let i = 0; i < (L > 1 ? 16 : 6); i++) m.box(-RA + (i + .5) * RA / (L > 1 ? 8 : 3), RH + 1.4, 0, .14, RH + 4, B * .8); }
}
// ───────── 三座厂房 ─────────
const HA = 170, HB = 42, K = 10; type Line = 'cloth' | 'wood' | 'elec';
/** 屋顶：十瓣，北边翘起来进天光 */
const vault = (s: number, t: number): number => 15 + 4.5 * (1 - (t / HB) ** 2) - 3 * t / HB + 3.4 * abs(sin((s + HA) / (2 * HA / K) * PI)) ** .7;
/** 半成品：u 从 0 到 1，做到了哪一步 */
function piece(m: Mesh, L: number, kind: Line, u: number, s: number, y: number, t: number, i: number) {
  const c = DYE[(i * 5 + 2) % DYE.length]; if (kind === 'cloth') { if (u < .2) roll(m, L, s, y, t, .62, 1.3, c); else if (u < .45) { paint(m, c); m.box(s, y, t, 1.9, y + .08, 1.2); if (L > 2) { china(m); for (let k = 0; k < 4; k++) m.box(s - 1.2 + k * .8, y + .08, t, .03, y + .1, 1); } } else shirt(m, s, y + .1, t, .95, c, L); }
  else if (kind === 'wood') { if (u < .2) slabs(m, s, y, t, 1.7, 1, 4, WOOD, .22); else seat(m, s, y, t, 2.6, c, u < .45 ? 1 : u < .7 ? 2 : 3); } else washer(m, L, s, y, t, 2.3, u < .3 ? 1 : u < .65 ? 2 : 3, i % 4 ? SKIN.white : c);
}
function plant(p: Pen, kind: Line, half: number) { // half：-1 西半，1 东半
  const m = p.f(), L = lv(p), c = TINT[kind], n = L > 2 ? 40 : L > 1 ? 30 : 10, W = L > 1 ? 8 : 3, S = (i: number) => half < 0 ? -HA + i / n * HA : i / n * HA, T = (j: number) => -HB - 3 + j / W * (2 * HB + 9), r = rng(kind.length * 7 + half + 3); pave(m); m.box(half * HA / 2, -.6, 0, HA / 2 + (half ? 2 : 0), .25, HB + 2);
  china(m); sheet(m, n, W, (i, j) => [S(i), vault(S(i), T(j)), T(j)], { flip: true, ao: () => 1 }); if (L) { m.mat('seam', 'concrete', SKIN.white, { lit: .7 }); sheet(m, n, W, (i, j) => [S(i), vault(S(i), T(j)) - .7, T(j)], { ao: () => .8 }); } m.mat('seam', 'concrete', c, { lit: .6 }); sheet(m, n, 1, (i, j) => [S(i), vault(S(i), HB + 6) + .5 - j * 1.9, HB + 6.1], { flip: true }); paint(m, c); sheet(m, n, 1, (i, j) => [S(i), vault(S(i), -HB - 3) + .5 - j * 1.9, -HB - 3.1], {});
  // 北墙、两头的墙，中间留出进料口和出料口
  china(m, SKIN.white, 6); m.box(half * HA / 2, 0, -HB, HA / 2, 15.5, .4); if (L) { glass(m); m.box(half * HA / 2, 9, -HB + .5, HA / 2 - 2, 14.5, .1); } china(m, SKIN.white, 6); for (const e of [-1, 1]) m.box(half * HA, 0, e * 27, .4, 15.2, 14.6); m.box(half * HA, 9, 0, .4, 16, 12.6, { bottom: true });
  // 前沿的柱子：每两瓣一对，上头分叉
  steel(m); for (let i = 0; i <= K / 2; i++) { const s = half * i * 2 * HA / K; if (half > 0 && !i) continue; for (const e of L > 1 ? [-1, 1] : [0]) m.limb([[s, 0, HB + 2], [s, 8, HB + 2], [s + e * 7, vault(s + e * 7, HB + 3) - .8, HB + 3]].slice(0, 3) as V[], [.55, .42, .26], L > 1 ? 7 : 4); if (L > 1) m.limb([[s, 0, -6], [s, vault(s, -6) - .8, -6]], [.42, .3], 6); }
  if (L < 1) { paint(m, c); m.box(half * HA / 2, .25, 24, HA / 2 - 6, 2.4, 3); return; }
  // 两条线，从西往东。每站两只机械臂，头上一盏灯；半成品越往东越完整
  for (const [q, t] of [[0, 2], [1, 24]] as const) { track(m, L, Array.from({ length: 5 }, (_, i): V => [half * HA * (i / 4), 1.1, t]), 1.9, SKIN.warm); paint(m, DARK); m.box(half * HA / 2, .25, t, HA / 2, 1.1, 1.5);
    const N = L > 1 ? 13 : 7; for (let i = 0; i < N; i++) { const s = half < 0 ? -HA + (i + .5) * HA / N : (i + .5) * HA / N, u = (s + HA) / 2 / HA; piece(m, L, kind, u, s, 1.24, t, i + q * 3 + (half > 0 ? 20 : 0)); if (L < 2) continue; if (i % 2) for (const e of [-1, 1]) arm(m, L, s + 1.6, .25, t + e * 4.2, -e * PI / 2, 3.2, 2.2 + r() * 1.4, u < .5 ? undefined : c); lamp(m, SKIN.warm, i % 3 ? .9 : 1); m.box(s, 9.2, t, 2.4, 9.34, .3, { bottom: true }); paint(m, DARK); m.box(s, 9.34, t, 2.5, 9.6, .3); } }
  // 悬挂线：做好的衣服、椅子挂着往东走
  if (L > 1 && half > 0) { steel(m); m.box(HA / 2, 9.4, 36, HA / 2, 9.6, .12, { bottom: true }); for (let i = 0; i < 22; i++) { const s = 6 + i * 7.4; steel(m); m.bar([s, 9.4, 36], [s, 8.2, 36], .06); if (kind === 'cloth') shirt(m, s, 5.2, 36, 1.5, DYE[i % DYE.length], L); else if (kind === 'wood') seat(m, s, 5.4, 36, 2.6, DYE[(i * 3) % DYE.length]); else washer(m, L, s, 5.6, 36, 2.8, 3, i % 3 ? SKIN.white : DYE[i % DYE.length]); } }
  // 参观和验收的走廊
  if (L > 1) { pave(m); m.box(half * HA / 2, 5.4, -30, HA / 2 - 2, 5.7, 1.7, { bottom: true }); steel(m); m.box(half * HA / 2, 6.7, -28.4, HA / 2 - 2, 6.8, .05, { bottom: true }); for (let i = 0; i < 6; i++) m.box(half * (8 + i * 30), .25, -30, .16, 5.4, .16); people(p, 7, 40 + half, q => [half * q() * 160, -30.8 + q() * 1.6, 5.7], .2); people(p, 5, 50 + half, q => [half * q() * 160, 13 + (q() - .5) * 5, .25], 0); }
}
/** 厂名和楼顶的大图标：产品放大十几倍 */
function badge(p: Pen, kind: Line, txt: string) {
  const m = p.f(), L = lv(p), c = TINT[kind], y = 23.4; steel(m); for (const e of [-1, 1]) m.box(e * 7, 14, 0, .5, y + 1, .5); if (kind === 'cloth') shirt(m, 0, y, 0, 8.4, c, max(1, L)); else if (kind === 'wood') seat(m, 0, y, 0, 17, c); else washer(m, max(1, L), 0, y, 0, 18, 3); board(m, L, txt, 0, 12.4, 15, PI / 2, 5, c);
}
// ───────── 传送带 ─────────
/** 架空的白色管廊，朝南一侧敞着，看得见里面走的货 */
function belt(p: Pen, len: number, goods: (m: Mesh, L: number, i: number, s: number) => void) {
  const m = p.f(), L = lv(p), y = 11, n = max(3, floor(len / 5)); china(m); m.box(0, y - .5, 0, len, y, 2.4, { bottom: true }); m.box(0, y + 4.6, 0, len, y + 5, 2.6, { bottom: true }); m.box(0, y, -2.4, len, y + 4.6, .12); steel(m); for (let i = 0; i <= floor(len / 14); i++) { const s = -len + i * 2 * len / floor(len / 14); m.box(s, -.4, 0, .4, y - .5, .4); if (L > 1) m.box(s, y, 2.4, .12, y + 4.6, .12); } if (L < 1) return; paint(m, DARK); m.box(0, y, 0, len, y + .35, 1.5); lamp(m, SKIN.warm, .7); m.box(0, y + 4.45, 0, len, y + 4.55, .15, { bottom: true }); for (let i = 0; i < n; i++) goods(m, L, i, -len + (i + .5) * 2 * len / n);
}
// ───────── 维修厂 ─────────
/** 干活的机器人，高 h 米，朝 a。没有脸，头是一只黑色的观察窗；open 时胸口的盖板打开 */
export function mech(m: Mesh, L: number, s: number, y: number, t: number, a: number, h: number, c: RGB, open = false, wave = 0) {
  const back = m.sub(s, y, t, sin(a), -cos(a)), k = h / 6, n = L > 2 ? 9 : 5, B = (x: number, y0: number, z: number, A: number, y1: number, C: number) => m.box(x * k, y0 * k, z * k, A * k, y1 * k, C * k, { bottom: true }), J = (q: number[][], w: number[]) => m.limb(q.map(v => v.map(u => u * k)), w.map(u => u * k), n);
  paint(m, c); B(0, 3, 0, .72, 4.75, .46); B(0, 2.55, 0, .5, 3, .36); B(0, 4.95, .02, .34, 5.6, .34); for (const e of [-1, 1]) { B(e * .98, 4.1, 0, .28, 4.85, .36); B(e * .42, 0, .14, .28, .34, .52); } m.mat('mirror', 'concrete', SKIN.dark, { seed: 1, wear: 0 }); B(0, 5.12, .36, .27, 5.44, .02); steel(m, DARK); m.box(0, 4.7 * k, 0, .16 * k, 5 * k, .16 * k);
  for (const e of [-1, 1]) { const up = e > 0 ? wave : 0; steel(m, DARK); J([[e * .4, 2.7, 0], [e * .44, 1.5, .12], [e * .42, .3, 0]], [.2, .17, .15]); J([[e * 1.1, 4.4, 0], [e * 1.26, 3.3 + up * 1.4, .1 + up * .3], [e * 1.2, 2.3 + up * 3.4, .5]], [.17, .14, .12]); paint(m, c); B(e * .44, 1.7, .06, .24, 2.5, .24); B(e * .43, .5, .04, .24, 1.3, .26); if (L > 1) ball(m, [e * 1.2 * k, (2.2 + up * 3.4) * k, .5 * k], .2 * k, .2 * k, .2 * k, 7); }
  if (open) { m.mat('plain', 'concrete', DARK); B(0, 3.3, .47, .5, 4.5, .02); lamp(m, SKIN.cool, 1); for (let i = 0; i < 3; i++) B(-.3 + i * .3, 3.5, .5, .07, 4.3, .02); paint(m, c); B(.86, 3.3, .8, .04, 4.5, .36); } back();
}
const FA = 95, FB = 62;
function fixer(p: Pen) {
  const m = p.f(), L = lv(p), r = rng(77), N = 5, w = 2 * FA / N; pave(m); m.box(0, -.6, 0, FA + 3, .25, FB + 2); china(m, SKIN.white, 6); m.box(0, 0, -FB, FA, 21, .5); for (const e of [-1, 1]) m.box(e * FA, 0, -6, .5, 21, FB - 6);
  // 五个拱形的修理间，一间一个拱
  const n = L > 1 ? 14 : 6, U = L > 1 ? 6 : 2; for (let i = 0; i < N; i++) { const s0 = -FA + (i + .5) * w, at = (a: number, b: number, o = 0): V => { const q = PI * a / n; return [s0 - cos(q) * (w / 2 + o), 12 + sin(q) * (13 + o), FB + 4 - b / U * (2 * FB + 4)]; }; china(m); sheet(m, n, U, (a, b) => at(a, b), { flip: false, ao: () => 1 }); if (L) sheet(m, n, U, (a, b) => at(a, b, -.6), { flip: true, ao: () => .85 }); paint(m, TINT.fix); for (let a = 0; a < n; a++) m.bar(at(a, 0, .1), at(a + 1, 0, .1), 1.3, 1.5); china(m); if (i) m.box(-FA + i * w, 0, 0, .7, 12, FB); }
  for (const e of [-1, 1]) { china(m); m.box(e * FA, 0, 0, .7, 12, FB); } if (L < 1) { paint(m, HUE.gold); for (let i = 0; i < N; i++) m.box(-FA + (i + .5) * w, 0, 20, 5, 13, 4); return; }
  for (let i = 0; i < N; i++) { const s = -FA + (i + .5) * w, c = [HUE.gold, SKIN.white, HUE.blue, HUE.gold, HUE.green][i]; steel(m, DARK); m.box(s, .25, 26, 9, .9, 9); lamp(m, SKIN.warm, .8); m.box(s, .9, 34.6, 8, 1, .12); lamp(m, SKIN.cool, 1); for (const e of [-1, 1]) m.box(s + e * 6, 20, 24, 2.6, 20.2, 1.2, { bottom: true });
    if (i === 2) { /* 磁悬浮车和无人机的那一间 */ for (const e of [-1, 1]) { steel(m); m.box(s + e * 5, .9, 26, .3, 6, .3); paint(m, e > 0 ? HUE.red : SKIN.white); m.limb([[s + e * 5 - 1, 7, 21], [s + e * 5 - .4, 7.4, 24], [s + e * 5, 7.3, 28], [s + e * 5, 6.9, 31]] as V[], [.3, 1.5, 1.6, .4], L > 1 ? 10 : 6, true); } } else { mech(m, L, s, .9, 25, PI / 2, 14, c, i % 2 === 0, i === 1 ? .7 : 0); steel(m); for (const e of [-1, 1]) m.limb([[s + e * 8, 20, 22], [s + e * 8, 12, 22], [s + e * 5, 11, 23]] as V[], [.35, .3, .2], 6); }
    if (L > 1) { for (const e of [-1, 1]) arm(m, L, s + e * 12, .25, 33, e > 0 ? PI + .5 : -.5, 6, 5 + r() * 3, HUE.gold); for (let k = 0; k < 4; k++) { box(m, 1, s - 12 + k * 8, .25, -20 - r() * 20, DYE[floor(r() * DYE.length)], 2.4, 1.6, 2.4); } } }
  if (L > 1) people(p, 9, 71, q => [(q() - .5) * 170, 38 + q() * 16, .25], 0);
}
function fixSign(p: Pen) { const m = p.f(), L = lv(p); steel(m); for (const e of [-1, 1]) m.box(e * 6, 18, 0, .5, 30, .5); gear(m, max(1, L), 0, 37, 0, 9, 1.3, TINT.fix); board(m, L, '机器人维修厂', 0, 26.4, 10, PI / 2, 5, TINT.fix); }
/** 修好的排成三排，等着装车 */
const fleet = (p: Pen) => { const m = p.f(), L = lv(p); pave(m, SKIN.white); m.box(0, -.4, 0, 60, .1, 17); for (let i = 0; i < 24; i++) mech(m, min(L, 2), -54 + (i % 8) * 15.4, .1, -10 + floor(i / 8) * 10, PI / 2, 5.4, [HUE.gold, SKIN.white, HUE.blue][floor(i / 8)], false, i === 11 ? 1 : 0); };
// ───────── 回收 ─────────
function reclaim(p: Pen) {
  const m = p.f(), L = lv(p), n = L > 1 ? 28 : 12, C = [HUE.red, WOOD, MC.alloy as RGB], N = ['旧衣', '旧家具', '旧电器']; pave(m); m.box(0, -.6, 0, 92, .25, 40); for (let i = 0; i < 3; i++) { const s = -56 + i * 56; china(m); m.limb([[s, 6, 0], [s, 11, 0], [s, 21, 0], [s, 27, 0]] as V[], [2.4, 9, 15, 15.6], n); paint(m, C[i]); m.limb([[s, 26.4, 0], [s, 28, 0]] as V[], [16, 16], n); m.limb([[s, 15.5, 0], [s, 17.5, 0]] as V[], [12.4, 13.4], n); steel(m); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .8; m.limb([[s + cos(a) * 13, -.4, sin(a) * 13], [s + cos(a) * 11, 14, sin(a) * 11]] as V[], [.6, .45], 6); } m.mat('plain', 'concrete', DARK); m.cap(Array.from({ length: n }, (_, j): [number, number] => [s + cos(-j / n * TAU) * 15.4, sin(-j / n * TAU) * 15.4]).reverse(), 25.4);
    if (L) { const r = rng(90 + i); for (let k = 0; k < (L > 1 ? 26 : 8); k++) { const a = r() * TAU, q = r() * 12, y = 25.4 + (1 - q / 12) * 3; if (i === 0) { paint(m, DYE[floor(r() * DYE.length)]); m.box(s + cos(a) * q, y - .6, sin(a) * q, 1.4, y + .5, 1); } else if (i === 1) seat(m, s + cos(a) * q, y - .5, sin(a) * q, 3, DYE[floor(r() * DYE.length)]); else washer(m, 1, s + cos(a) * q, y - .5, sin(a) * q, 2.6, 2, SKIN.white); } board(m, L, N[i], s, 12, 17, PI / 2, 2.6, C[i] === MC.alloy ? HUE.slate : C[i]); }
    /* 漏斗底下的粉碎机，出来的是颗粒，装箱 */ steel(m, DARK); m.box(s, 0, 0, 4, 6, 4); if (L) { paint(m, C[i]); m.box(s, .25, 9, 3, 2.2, 3); } }
  cycle(m, max(1, L), 0, 44, 0, 9, TINT.back); steel(m); m.box(0, 28, 0, .6, 36, .6); board(m, L, '回收站', 0, 30, 3, PI / 2, 4.4, TINT.back);
}
// ───────── 货运地铁站 ─────────
const Q = [-26, -13, 13, 26], CARGO = [HUE.red, CODE.make, HUE.blue, CODE.market, HUE.slate, SKIN.white] as RGB[];
/** 坑：两边的墙、四股道、当中的月台；两头是隧道口 */
function pit(p: Pen, up: number, half: number) {
  const m = p.f(up), L = lv(p), D = -DOCK.d, A = DOCK.a - 6, B = DOCK.b - 1; m.mat('plain', 'concrete', SKIN.dark, { seed: 5, wear: .1 }); m.box(half * A / 2, D - .6, 0, A / 2, D, B + 1); china(m, SKIN.white, 5); for (const e of [-1, 1]) { m.box(half * A / 2, D, e * (B + 1), A / 2, .5, 1.4); if (L > 1) { paint(m, TINT.rail); m.box(half * A / 2, D + 5.6, e * (B - .45), A / 2, D + 6.4, .08); lamp(m, SKIN.warm, .8); m.box(half * A / 2, -.9, e * (B - .5), A / 2, -.7, .1); china(m, SKIN.white, 5); } } pave(m); m.box(half * A / 2, D, 0, A / 2 - 12, D + 1.3, 7); if (L) { lamp(m, HUE.gold, .7); for (const e of [-1, 1]) m.box(half * A / 2, D + 1.3, e * 6.7, A / 2 - 12, D + 1.33, .12); }
  for (const t of Q) track(m, L, [[0, D + .02, t], [half * A / 2, D + .02, t], [half * A, D + .02, t]] as V[], 1.7); china(m, SKIN.white, 6); m.box(half * (A + 3), D + 6.2, 0, 4, 3.4, B + 3, { bottom: true }); m.mat('plain', 'concrete', MC.graphite as RGB); m.box(half * (A + 4), D, 0, .5, D + 6.4, B); paint(m, TINT.rail); m.box(half * (A - 1.2), .4, 0, .3, 3.6, B + 3); board(m, L, '货运地铁站', half * (A - 2), 3.6, 0, half > 0 ? PI : 0, 5, TINT.rail);
  if (L > 1) people(p, 6, 60 + half, q => [half * (20 + q() * 260), (q() - .5) * 8, D + 1.3 + up], 0);
}
/** 一列货运地铁：平板车，每节两只集装箱 */
function train(p: Pen, up: number, seed: number, n: number) { const m = p.f(up), L = lv(p), y = -DOCK.d + .5, r = rng(seed); for (let i = 0; i < n; i++) { const s = (i + .5 - n / 2) * 15.4; paint(m, DARK); m.box(s, y, 0, 7.4, y + .55, 1.45, { bottom: true }); if (i === n - 1) { china(m); m.limb([[s - 7, y + 2.2, 0], [s + 2, y + 2.2, 0], [s + 6, y + 1.9, 0], [s + 7.6, y + 1.3, 0]] as V[], [1.9, 1.9, 1.5, .4], L > 1 ? 12 : 6, true); paint(m, TINT.rail); m.box(s - 2, y + 1.7, 0, 5, y + 2.2, 1.95); continue; } for (const e of [-1, 1]) if (r() < .86) box(m, L, s + e * 3.65, y + .55, 0, CARGO[floor(r() * CARGO.length)], 3.5, 1.35, 2.7); } }
/** 龙门吊：跨在坑上，正把一只箱子吊起来 */
function crane(p: Pen, up: number, t0: number, y0: number, c: RGB) {
  const m = p.f(up), L = lv(p), B = DOCK.b + 20, H = 19; paint(m, HUE.gold); for (const e of [-1, 1]) for (const f of [-1, 1]) m.limb([[f * 6, 0, e * B], [f * 4, H, e * (B - 3)]] as V[], [.75, .6], L > 1 ? 7 : 4); for (const f of [-1, 1]) m.box(f * 4, H, 0, .7, H + 2, B + 6, { bottom: true }); for (const e of [-1, 1]) m.box(0, H, e * (B - 3), 5, H + 1.4, .7, { bottom: true }); steel(m, DARK); m.box(0, H + 2, t0, 5, H + 4, 3, { bottom: true }); for (const e of [-1, 1]) for (const f of [-1, 1]) m.bar([e * 2.6, H + 2, t0 + f], [e * 2.6, y0 + 3.4, t0 + f], .1); paint(m, ORANGE); m.box(0, y0 + 3, t0, 3.4, y0 + 3.5, 1.3, { bottom: true }); box(m, L, 0, y0, t0, c, 3.5, 1.35, 2.9); if (L > 1) { lamp(m, SKIN.warm, 1); for (const f of [-1, 1]) m.box(f * 4, H - .2, t0, .5, H, 6, { bottom: true }); }
}
/** 地面上码着的箱子 */
const stack = (p: Pen, seed: number) => { const m = p.f(), L = lv(p), r = rng(seed); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const h = 1 + floor(r() * 3.4), c = CARGO[floor(r() * CARGO.length)]; for (let k = 0; k < h; k++) box(m, L, -16 + i * 8, .1 + k * 2.95, -1.9 + j * 3.8, r() < .7 ? c : CARGO[floor(r() * CARGO.length)], 3.5, 1.35, 2.9); } };
/** 厂区路：两条车道，车道中间嵌着磁条，自己走的平板车排着队运箱子 */
function roadway(S: Site, l: [number, number][], w: number) { way(S, l, w, mx(MC.asphalt, MC.ceramic, .42) as RGB); const [a, b] = l, len = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.atan2(b[1] - a[1], b[0] - a[0]), at = (d: number, e: number): [number, number] => [a[0] + cos(h) * d - sin(h) * e, a[1] + sin(h) * d + cos(h) * e]; for (const e of [-1, 1]) way(S, [at(2, e * w * .5), at(len - 2, e * w * .5)], .35, HUE.gold); const r = rng(floor(a[0] * 7 + a[1] * 3) & 1023); for (let d = 14; d < len - 14; d += 16 + r() * 30) { const e = r() < .5 ? -1 : 1, q = at(d, e * w * .5), k = floor(r() * 4), c = CARGO[floor(r() * CARGO.length)], f = r() * 3; S.put(q[0], q[1], h + (e > 0 ? 0 : PI), 6, 1, p => { const m = p.f(), L = lv(p); china(m); m.box(0, .3, 0, 4.4, 1, 1.5, { bottom: true }); lamp(m, TINT.rail, .8); m.box(0, .3, 0, 4.45, .42, 1.55); if (k === 0) for (const s of [-2.4, 0, 2.4]) roll(m, L, s, 1, 0, 1, 1.2, DYE[floor(f * 2 + s + 3) % 8]); else if (k === 1) slabs(m, 0, 1, 0, 3.4, 1.2, 5, WOOD); else box(m, L, 0, 1, 0, c, 3.5, 1.35, 2.6); }); } }
/** 散热水池：一排排白色的散热片立在水里 */
function cool(p: Pen) { const m = p.f(), L = lv(p), q = oval(0, 0, 62, 44, L > 1 ? 40 : 18, 3); china(m); m.loft(q, q, -.4, .8, { flat: true }); m.mat('mirror', 'concrete', mx(MC.vaultBlue, MC.graphite, .3) as RGB, { seed: 2, wear: 0 }); m.cap(oval(0, 0, 60.6, 42.6, L > 1 ? 40 : 18, 3).reverse(), .5); china(m); for (let i = 0; i < 9; i++) { const s = -44 + i * 11, h = 13 + 3 * sin(i * .9), W = L > 1 ? 10 : 4; sheet(m, W, 2, (a, b): V => { const t = -30 + a / W * 60; return [s + sin(a / W * PI) * 2.4, .5 + b / 2 * h * (1 - .35 * (t / 30) ** 2), t]; }, { flip: true }); sheet(m, W, 2, (a, b): V => { const t = -30 + a / W * 60; return [s + .35 + sin(a / W * PI) * 2.4, .5 + b / 2 * h * (1 - .35 * (t / 30) ** 2), t]; }, {}); } }

export function works(S: Site) {
  const up = gOld(...S.w(0, DOCK.t - DOCK.b - 30)); S.area([[-WA, -WB], [WA, -WB], [WA, WB], [-WA, WB]], mx(MC.concrete, MC.ceramic, .4, .92) as RGB, 1); for (const [t, h] of [[-372, 14], [58, 20], [164, 14], [368, 16]] as const) S.area([[-WA + 8, t - h], [WA - 8, t - h], [WA - 8, t + h], [-WA + 8, t + h]], HUE.lawn, 1);
  for (let k = 0; k < 6; k++) S.put(-330, -110 + (k + .5 - 3) * RB / 3, 0, 92, 0, p => store(p, k)); S.put(-330 + RA + 9, -110, 0, 30, 0, p => { const m = p.f(), L = lv(p); steel(m); for (const e of [-1, 1]) m.box(0, 30, e * 9, .4, RH + 10, .4); const back = m.sub(0, RH + 3, 0, 0, -1); roll(m, 3, 0, 0, 0, 7, 9, HUE.red); back(); board(m, L, '坯料仓', 1, RH - 11, 0, 0, 7, TINT.raw); });
  for (const [k, t, txt] of [['cloth', -290, '制衣厂'], ['wood', -150, '家具厂'], ['elec', -10, '电器厂']] as const) { for (const h of [-1, 1]) S.put(-20 + h * HA / 2, t, 0, 100, 0, p => plant(p.at(-h * HA / 2, 0, 0, true), k, h)); S.put(-20, t + HB - 8, 0, 26, 0, p => badge(p, k, txt)); S.put(-218, t, 0, 32, 0, p => belt(p, 27, (m, L, i, s) => k === 'cloth' ? roll(m, L, s, 11.35, 0, .9, 1.2, DYE[i % 8]) : k === 'wood' ? slabs(m, s, 11.35, 0, 1.6, 1.2, 4, WOOD, .3) : roll(m, L, s, 11.35, 0, 1, 1, MC.alloy as RGB))); S.put(178, t, 0, 32, 0, p => belt(p, 27, (m, L, i, s) => piece(m, L, k, 1, s, 11.35, 0, i))); }
  // 成品往南送：一条南北向的带子收拢三家的货，一直送到货运站的吊车底下
  for (const t of [-240, -140, -40, 60, 140]) S.put(207, t, PI / 2, 52, 0, p => belt(p, 50, (m, L, i, s) => i % 2 ? undefined : box(m, L, s, 11.35, 0, CARGO[i % 5], 1.7, 1.1, 2)));
  S.put(345, -190, 0, 118, 0, fixer); S.put(345, -190 + FB - 6, 0, 34, 0, fixSign); S.put(345, -96, 0, 66, 0, fleet); S.put(345, 40, 0, 100, 0, reclaim); S.put(-330, 200, 0, 66, 0, cool);
  for (const h of [-1, 1]) S.put(h * DOCK.a / 2, DOCK.t, 0, 182, 0, p => pit(p.at(-h * DOCK.a / 2, 0, 0, true), up - p.y, h)); for (const [i, t] of Q.entries()) S.put([-120, 90, -40, 170][i], DOCK.t + t, i % 2 ? PI : 0, 92, 0, p => train(p, up - p.y, 500 + i, 11)); for (const [i, s] of [-190, 30, 214].entries()) S.put(s, DOCK.t, 0, 64, 0, p => crane(p, up - p.y, [13, -26, 34][i], [-2, 3, 8][i], CARGO[i]));
  for (let i = 0; i < 9; i++) for (const e of [-1, 1]) S.put(-300 + i * 75, DOCK.t + e * (DOCK.b + 11), 0, 24, 0, p => stack(p, 600 + i * 2 + e));
  for (const t of [-222, -82, 96]) roadway(S, [[-222, t], [190, t]], 9); roadway(S, [[-236, -330], [-236, 190]], 9); roadway(S, [[226, -300], [226, 190]], 9); roadway(S, [[-440, 130], [440, 130]], 13);
  // 大门、路灯和树
  S.put(-WA + 14, 130, 0, 30, 0, p => { const m = p.f(), L = lv(p); china(m); for (const e of [-1, 1]) m.limb([[0, -.4, e * 22], [0, 12, e * 21], [0, 17, e * 15]] as V[], [1.2, 1, .7], L > 1 ? 10 : 5); board(m, L, '东南产业区', 0, 14, 0, PI, 6, TINT.raw); });
  for (let i = 0; i < 12; i++) for (const t of [130, 96]) light(S, -430 + i * 76, t, 9, 9, 30); for (let i = 0; i < 5; i++) for (const t of [-222, -82]) light(S, -160 + i * 70, t, 9, 8, 26); const r = rng(888), T: [number, number, number][] = []; for (const t of [-372, 58, 164, 368]) for (let i = 0; i < 26; i++) { const s = -440 + i * 35 + r() * 14; if (t === 58 && abs(s - 207) < 9 || t > 100 && t < 200 && (abs(s + 330) < 74 || abs(s - 207) < 9)) continue; T.push([s, t + (r() - .5) * 18, 7 + r() * 6]); } trees(S, T, 88); void close; void cos;
}
