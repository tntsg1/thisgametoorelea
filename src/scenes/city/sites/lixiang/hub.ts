// 理想城的中央广场：致远号就立在正中（420、500）。写到的只有这些；广场的样子全是推测，按两百年后的乌托邦来做：
// 舰身从一圈浅水里直接升起，水外是一圈两三层的白色台地，六面各有一座白桥跨水通到六边形的登舰门；再往外是环舰道路、一圈登舰楼和带林地、水池、草坡的外广场。
// 四十八道细光线从台地脚下笔直伸到广场边上。登舰廊桥挂在细拱下面，从登舰楼前的电梯筒一跨到舰身，中间不落柱。
// 每一面用自己的坐标：s 沿这一面，t 是离舰轴多远，朝外为正。
import { rng } from '../../../../shared/noise.ts';
import { M, pick, type Bld } from '../../city.ts';
import { bx, place, type Era, type Place } from '../../kit.ts';
import { bbox, inset, sdPoly, type P } from '../../poly.ts';
import { HUB, LOT } from './plan.ts';
import { HULLS, SHIP, six } from './shipform.ts';
import { ship } from './ship.ts';
import { CLEAN, WHITE, way } from './towers.ts';
import { tree } from '../../roads.ts';
import { HUE, LINE, MC, PAVE, Site, WALK, bench, doors, face, flat, glow, grove, guest, lit, shine, metal, mx, off, oval, people, plate, podium, post, raise, rim, roofOf, rr, seam, slab, soffit, spark, steps, text, use, type Mesh, type Pen, type RGB } from './marks/lib.ts';

const K = Math.tan(Math.PI / 6), WET: RGB = [.032, .075, .098], LAWN: RGB = [.17, .27, .10], INK = mx(MC.graphite, MC.alloy, .3), WAX = mx(PAVE, MC.alloy, .22, .97);
/** 水面外沿、台地外沿、环舰道路的中线、登舰楼的中线、广场边线：都是离舰轴的距离 */
const MOAT = 562, FOOT = 648, ROAD = 708, ROW = 768, RAND = 918, /** 舰壳的面 */ HULL = 481;
/** 光线的位置：正好从登舰楼之间的空当穿过去 */ const RAYS = [55.4, 166.3, 277.2, 388.1, 499];
/** 廊桥离登舰楼中线多远、各面的高度 */ const ARCH = 110.9, HIGH = [74, 96];

/** 一面里的一块地：s、t 的范围，再沿六边形的两条对角线切掉多出来的角 */
const cell = (s0: number, s1: number, t0: number, t1: number): P[] => { let p: P[] = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]]; for (const e of [-1, 1]) { const f = (q: P) => q[1] * K - e * q[0], o: P[] = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], u = f(a), v = f(b); if (u >= 0) o.push(a); if (u < 0 !== v < 0) { const k = u / (u - v); o.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } }); p = o; } return p; };
const move = (p: P[], s: number, t: number): P[] => p.map(q => [q[0] + s, q[1] + t]);
/** 水面：深色镜面 */ const wet = (m: Mesh, p: P[], y: number) => { m.mat('metal', 'concrete', WET, { seed: 5, wear: 0 }); m.cap(p, y); };
/** 一圈白沿：外壁、压顶、内壁，外壁脚下藏一条光 */
function kerb(m: Mesh, p: P[], w: number, h: number, lod: number, deep = .2) { const i = off(p, -w); plate(m, HUE.white, 3); m.loft(p, p, 0, h, { v0: 0, ao0: .75, flat: true }); rim(m, i, p, h); if (lod < 2) return; m.loft([...i].reverse(), [...i].reverse(), h - deep, h, { v0: 0, ao0: .8, flat: true }); seam(m, .55); const q = off(p, .03); m.loft(q, q, .05, .1, { v0: 0, flat: true }); }

/** 绿岛：圆角白沿，里面是草坡；树按种子散开。lv 大于 1 时往里一级级抬高，坡上能坐 */
function isle(S: Site, s: number, t: number, a: number, b: number, R: number, o: { seed: number; trees: number; h?: number; lv?: number; da?: number }) {
  const lv = o.lv ?? 1, put = (lo: number, hi: number | undefined, f: (p: Pen) => void) => S.put(s, t, o.da ?? 0, Math.hypot(a, b), lo, f, hi), at = (k: number): P[] => move(rr(a - k * 6.2, b - k * 6.2, R - k * 6.2, 9), 0, k * 2);
  S.area(rr(a, b, R, 5).map(q => { const c = Math.cos(o.da ?? 0), d = Math.sin(o.da ?? 0); return [s + q[0] * c - q[1] * d, t + q[0] * d + q[1] * c] as P; }), LAWN);
  put(1, undefined, p => {
    const m = p.f(), { lod } = p, r = rng(o.seed * 97 + 5), n = lod > 2 ? 9 : lod > 1 ? 5 : 2; for (let k = 0; k < lv; k++) { const q = move(rr(a - k * 6.2, b - k * 6.2, Math.max(2, R - k * 6.2), n), 0, k * 2), y = k * .62; if (k) { const w = q.map(v => v); plate(m, HUE.white, 3); m.loft(w, w, y - .3, y + .5, { v0: 0, ao0: .8, flat: true }); rim(m, off(w, -.4), w, y + .5); } else kerb(m, q, .5, .5, lod, .1); m.mat('plain', 'grass', LAWN, { seed: o.seed + k }); m.cap(off(q, -.45), y + .42); }
    const top = (lv - 1) * .62 + .4, A = a - (lv - 1) * 6.2 - 2.4, B = b - (lv - 1) * 6.2 - 2.4, long = A > B * 2.2 || B > A * 2.2; for (let i = 0; i < o.trees; i++) { const u = (i + .5) / o.trees * 2 - 1, g = i * 2.39996, f = Math.sqrt((i + .6) / o.trees) * .82, x = long ? A > B ? u * A : (r() - .5) * A : Math.cos(g) * f * A, z = (long ? A > B ? (r() - .5) * B : u * B : Math.sin(g) * f * B) + (lv - 1) * 2, w = p.w(x, z); tree(p.m, p.lf, w[0], p.y + top - .1, w[1], (o.h ?? 8.5) * (.78 + r() * .4), rng(o.seed * 31 + i), lod > 2 ? i % 4 ? 2 : 3 : lod); } p.f();
    if (lod > 2 && lv > 1) for (let i = 0; i < 7; i++) { const g = r() * 6.283, k = r() * (lv - 1), e = Math.floor(r() * 9999); guest(m, Math.cos(g) * (a - k * 6.2 - 3), Math.floor(k) * .62 + .42, Math.sin(g) * (b - k * 6.2 - 3), g + 3.14, e, false, { step: .05 }); }
  });
  void at;
}
/** 水池：圆角白沿，一条踏步路从水面上穿过去，池边一圈小灯 */
function basin(S: Site, s: number, t: number, a: number, b: number, R: number, seed: number, path = true) {
  S.area(move(rr(a, b, R, 5), s, t), WET); S.put(s, t, 0, Math.hypot(a, b), 1, p => { const m = p.f(), { lod } = p, q = rr(a, b, R, lod > 2 ? 12 : lod > 1 ? 7 : 3); kerb(m, q, .7, .46, lod, .14); wet(m, off(q, -.65), .34); if (!path) return; const n = Math.round(b * 2 / 5.2), w = 3; for (let i = 0; i < n; i++) { const z = -b + (i + .5) * 2 * b / n, x = Math.sin(z / b * 2.2 + seed) * a * .3; plate(m, HUE.white, 4 + i % 3); m.box(x, .2, z, w, .58, b / n - .28, { bottom: false }); if (lod > 1) { seam(m, .7); for (const e of [-1, 1]) m.box(x + e * (w + .02), .36, z, .03, .42, b / n - .4); } } });
}
/** 水里升起的一圈细喷柱，中间一只浅碟 */
function dish(S: Site, s: number, t: number, R: number) { S.put(s, t, 0, R, 1, p => { const m = p.f(), n = p.lod > 2 ? 48 : p.lod > 1 ? 28 : 12, q = oval(0, 0, R, R, n); kerb(m, q, .8, .5, p.lod, .14); wet(m, off(q, -.75), .38); plate(m, HUE.white, 6); m.tube(0, .2, 0, R * .14, 1.5, R * .1, n, false); m.tube(0, 1.5, 0, R * .1, 2.1, R * .46, n, false); wet(m, oval(0, 0, R * .45, R * .45, n), 2.02); if (p.lod < 2) return; use(m, { sty: 'clear', tint: HUE.white, lit: .2, wear: 0 }); for (let i = 0; i < 24; i++) { const g = i / 24 * 6.283, h = 3.4 + (i % 3) * 1.1, C = Math.cos(g), D = Math.sin(g); m.limb([[C * R * .8, .3, D * R * .8], [C * R * .7, h, D * R * .7], [C * R * .5, h * 1.02, D * R * .5], [C * R * .4, 1.9, D * R * .4]], [.07, .06, .08, .12], 4); } }); }
/** 广场上的致远号立体像：只画棱线，底下一座白色圆台。只发亮，不照明 */
function image(S: Site, s: number, t: number, H: number) { S.put(s, t, 0, H * .3, 1, p => {
  const m = p.f(), { lod } = p, n = lod > 2 ? 40 : 16, k = H / SHIP.H, c = Math.cos(p.a), d = Math.sin(p.a), T = SHIP.turn, C = Math.cos(T), D = Math.sin(T); plate(m, HUE.white, 7); m.tube(0, 0, 0, 7.4, .34, 7.4, n); m.tube(0, .34, 0, 6.6, .78, 6.3, n); seam(m, .8, false); m.tube(0, .4, 0, 6.68, .5, 6.66, n, false);
  /* 朝向和真的一致：先按城市的方向转好，再换回这一面的坐标 */ const L = HULLS.map(([v, a, b]) => six(SHIP.A * a * k, SHIP.B * b * k).map(([x, z]): number[] => { const X = x * C - z * D, Z = x * D + z * C; return [X * c + Z * d, 1.6 + Math.max(0, v) * H, -X * d + Z * c]; })), w = lod > 1 ? .07 : .16; glow(m, [.42, .74, 1], .85); L.forEach((q, i) => { for (let j = 0; j < 6; j++) { const g = q[(j + 1) % 6]; if (i) m.bar(q[j], g, w, w); if (i > 1) { const o = L[i - 1]; m.bar(o[j], q[j], w * 1.3, w * 1.3); if (lod > 2) { const mid = (u: number[], v: number[]) => u.map((x, z) => (x + v[z]) / 2); m.bar(mid(o[j], o[(j + 1) % 6]), mid(q[j], g), w * .5, w * .5); } } } });
}); }

/** 登舰门：六边形的白色门框，从舰壳上挑出来；里面是凹进去的门厅，最里头一排玻璃门 */
function gate(S: Site, name: string) {
  S.put(0, HULL, 0, 44, 0, p => {
    const m = p.f(), { lod } = p, near = lod > 1, O: P[] = [[-33, -1], [-33, 43], [-20, 69], [20, 69], [33, 43], [33, -1]], I: P[] = [[-22, -1], [-22, 40], [-13.5, 57], [13.5, 57], [22, 40], [22, -1]], F = 27, at = (q: P, t: number) => [q[0], q[1], t];
    flat(m, HUE.white, .02); for (let i = 0; i < 5; i++) { const a = O[i], b = O[i + 1], c = I[i], d = I[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; face(m, [at(a, F), at(b, F), at(d, F + 2.4), at(c, F + 2.4)], [0, 0, 1]); face(m, [at(a, -6), at(b, -6), at(b, F), at(a, F)], [nx, ny, 0]); face(m, [at(c, 1), at(d, 1), at(d, F + 2.4), at(c, F + 2.4)], [-nx, -ny, 0]); }
    flat(m, INK, .03); face(m, [...I].map(q => at(q, 1.2)), [0, 0, 1]); if (!lod) { lit(m, LINE, .7); m.box(0, WALK + 2, 1.5, 16, WALK + 11, .2); return; }
    /* 框面上两圈细槽，外侧一圈退台 */ if (near) { const mid = (k: number) => O.map((q, i): P => [q[0] + (I[i][0] - q[0]) * k, q[1] + (I[i][1] - q[1]) * k]); flat(m, INK, .02); for (const k of [.16, .8]) { const L = mid(k); for (let i = 0; i < 5; i++) m.bar([L[i][0], L[i][1], F + 2.4 * k], [L[i + 1][0], L[i + 1][1], F + 2.4 * k], .22, .22); } flat(m, HUE.pale, .02); const G = O.map((q): P => [q[0] * 1.09, q[1] + (q[1] > 60 ? 3.2 : q[1] > 0 ? 1.6 : 0)]); for (let i = 0; i < 5; i++) { const a = G[i], b = G[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; face(m, [at(a, 15), at(b, 15), at(O[i + 1], 15), at(O[i], 15)], [0, 0, 1]); face(m, [at(a, -6), at(b, -6), at(b, 15), at(a, 15)], [nx, ny, 0]); } seam(m, .6); for (let i = 0; i < 5; i++) m.bar(at(O[i], 15.2), at(O[i + 1], 15.2), .3, .3); } /* 门框内口一圈光，门厅顶上一排排退进去的光带 */ seam(m, .9, false); for (let i = 0; i < 5; i++) for (const t of near ? [F + 2.2, 17, 8] : [F + 2.2]) { const k = .988, a = I[i], b = I[i + 1]; m.bar([a[0] * k, a[1] * k + .3, t], [b[0] * k, b[1] * k + .3, t], t > 20 ? .5 : .26, .34); }
    plate(m, HUE.white, 12); m.box(0, WALK - 1.3, F / 2 + 1, 21.8, WALK, F / 2 + 1); if (!near) { lit(m, LINE, .7); m.box(0, WALK + 1, 1.6, 17, WALK + 10, .3); return; }
    /* 门厅的后墙：竖向的白肋、横向的光、两扇合拢的大舱门 */ metal(m, HUE.lead, 4); for (const e of [-1, 1]) m.box(e * 6.3, WALK + 13, 1.8, 6.1, 52, .7); plate(m, HUE.white, 5); for (let i = -4; i <= 4; i++) m.box(i * 3.1 + (i ? Math.sign(i) * .4 : 0), WALK + 13.6, 2.7, .16, 50, .5); spark(m, LINE, .8); for (let y = 24; y < 52; y += 5.4) m.box(0, y, 2.62, 12, y + .22, .12); seam(m, .9, false); m.box(0, WALK + 13, 2.9, .12, 52, .5);
    use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed: 9 }); m.wall(20, 4, -20, 4, WALK, WALK + 11.5, { v0: 0 }); slab(m, move(rr(21.6, 3.4, 1, 3), 0, 4.4), WALK + 12.6, 1.1, { under: true, seam: .7, top: HUE.white }); doors(p.at(0, 5.2, 0, true, WALK), 7, 4.2); lit(p.f(), LINE, .8); for (const e of [-1, 0, 1]) m.box(e * 12, WALK + 11.3, 8, 4.6, WALK + 11.44, .3, { bottom: true });
    glow(m, [.86, .94, 1], .55); text(m, name, 0, 60, F + 1.9, 6.2, { step: 9.4, w: .62 }); if (lod < 3 || m.far) return; const r = rng(420); for (let i = 0; i < 12; i++) { const e = Math.floor(r() * 9999); guest(m, (r() - .5) * 34, WALK + .02, 7 + r() * 20, r() < .5 ? 1.57 : -1.57, e, false, { step: .28 }); }
  }); const L = S.e.items[S.e.items.length - 1], w = S.w(0, HULL + 14); L.lamps = [w[0], w[1], WALK + 11, 12, -40];
}
/** 跨水的白桥：从台地正中笔直通到登舰门，两道光贴着桥面；四对斜柱落在水里 */
function pier(S: Site, seed: number) {
  const t0 = HULL + 24, t1 = MOAT + 2, l = (t1 - t0) / 2; S.put(0, (t0 + t1) / 2, 0, l + 8, 0, p => {
    const m = p.f(), { lod } = p, W = 17, q: P[] = [[-W, -l], [W, -l], [W, l], [-W, l]], u = off(q, -1.7); plate(m, HUE.white, 3); m.loft(u, q, WALK - 1.5, WALK - .6, { v0: 0, ao0: .8, flat: true }); m.loft(q, q, WALK - .6, WALK, { v0: 0, flat: true }); m.mat('pave', 'concrete', HUE.white, { seed, wear: .04 }); m.cap(q, WALK); if (!lod) return; soffit(m, u, WALK - 1.5); seam(m, .7); for (const e of [-1, 1]) m.box(e * (W + .02), WALK - .5, 0, .04, WALK - .3, l); seam(m, .8, false); for (const e of [-1, 1]) m.box(e * 9, WALK, 0, .13, WALK + .03, l);
    if (lod < 2) return; for (const e of [-1, 1]) { use(m, { sty: 'clear', tint: HUE.silver, wear: .03 }); m.box(e * (W - .3), WALK, 0, .04, WALK + 1.05, l); metal(m, HUE.silver); m.box(e * (W - .3), WALK + 1.05, 0, .08, WALK + 1.13, l); } plate(m, HUE.white, 5); for (const z of [-l * .55, l * .4]) for (const e of [-1, 1]) m.limb([[e * 5, -.4, z], [e * 7.4, 3.6, z], [e * 13, WALK - 1.4, z]], [.7, .5, .8], lod > 2 ? 12 : 6);
    if (lod < 3 || m.far) return; const r = rng(seed); for (let i = 0; i < 26; i++) { const e = Math.floor(r() * 9999); guest(m, (r() - .5) * 30, WALK + .02, (r() * 2 - 1) * l, r() < .5 ? 1.57 : -1.57, e, false, { step: r() < .8 ? .3 : 0 }); }
  });
}
/** 登舰廊桥：路边一座玻璃电梯筒，两道细拱从筒脚拱到舰身，玻璃筒形的桥身挂在拱下 */
/** 拱肋的曲线：u 从地面 0 到舰身里 1，e 是左右哪一根。返回 [沿面偏移, 高度, 离舰轴多远] */
export const rib = (Y: number, u: number, e: number): number[] => { const v = 1 - u, a = ROAD + 19, b = 436 /* 舰壳最薄的地方也埋得住 */, peak = Y * 1.55 + 78; return [e * (6.6 - 4.3 * Math.sin(Math.PI * u) ** .8), 2 * u * v * peak + u * u * (Y + 24), v * v * a + 2 * u * v * (a * .58 + b * .42) + u * u * b]; };
/** 廊桥和拱肋穿进舰壳的位置（离舰轴多远，最里和最外）：装甲板厚薄不一，对着舰身模型量出来的；改了舰身要重新量。
 *  [第几面][沿面偏移为负、为正] = [廊桥里, 廊桥外, 左肋里, 左肋外, 右肋里, 右肋外] */
export const JOINT: number[][][] = [[[515, 525, 522, 523, 521, 522], [495, 497, 498, 499, 498, 499]], [[465, 481, 504, 505, 504, 510], [463, 463, 490, 501, 491, 501]], [[471, 476, 470, 476, 472, 477], [481, 485, 497, 498, 497, 498]], [[484, 495, 488, 489, 488, 489], [473, 492, 470, 492, 470, 470]], [[465, 465, 471, 474, 471, 474], [489, 490, 490, 490, 490, 496]], [[480, 481, 515, 526, 515, 526], [489, 514, 492, 505, 492, 493]]];
export const facing = (a: number): number => ((Math.round((a * 180 / Math.PI + 90 - 50.9) / 60) % 6) + 6) % 6;
function arch(S: Site, s: number, Y: number, seed: number) {
  const T0 = ROAD + 23, T1 = 446, mid = (T0 + T1) / 2, foot = T0 - 4, J = JOINT[facing(S.a)][s > 0 ? 1 : 0];
  S.put(s, T0, 0, 12, 0, p => {
    const m = p.f(), { lod } = p, n = lod > 2 ? 24 : lod > 1 ? 14 : 8, H = Y + 6.4; use(m, { sty: 'clear', tint: HUE.silver, lit: .8, seed }); m.tube(0, 0, 0, 4.6, H, 4.6, n, false); plate(m, HUE.white, 5); m.tube(0, H, 0, 5.8, H + .9, 5.4, n); if (!lod) return; for (let i = 0; i < 6; i++) { const g = i / 6 * 6.283 + .52, C = Math.cos(g) * 4.9, D = Math.sin(g) * 4.9; m.bar([C, -.3, D], [C, H, D], .5, .5); } seam(m, .6); m.tube(0, H - .5, 0, 5, H - .2, 5, n, false); if (lod < 2) return;
    plate(m, HUE.white, 6); for (let y = 12; y < H - 4; y += 10.5) m.tube(0, y, 0, 4.95, y + .34, 4.95, n, false); const q = oval(0, 0, 9.4, 9.4, n * 1.5); slab(m, q, 5.2, .9, { under: true, seam: .7, top: HUE.white }); use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed: 3 }); m.tube(0, 0, 0, 7.2, 4.4, 7.2, n, false); plate(m, HUE.white, 7); m.tube(0, 0, 0, 8, .22, 7.8, n); lit(m, LINE, .8); m.tube(0, 4.24, 0, 6.4, 4.3, 6.4, n, false);
    /* 轿厢 */ for (const [y, g] of [[Y * .32, .4], [Y * .74, 3.5]]) { plate(m, HUE.white, 8); m.tube(Math.cos(g) * 1.9, y, Math.sin(g) * 1.9, 1.7, y + 2.9, 1.7, 12); lit(m, LINE, .7); m.tube(Math.cos(g) * 1.9, y + .5, Math.sin(g) * 1.9, 1.76, y + 2.4, 1.76, 12, false); }
  });
  S.put(s, mid, 0, 140, 0, p => {
    const m = p.f(), { lod } = p, near = lod > 1, N = lod > 2 ? 36 : near ? 22 : lod ? 12 : 7, at = (u: number, e: number): number[] => { const q = rib(Y, u, e); q[2] -= mid; return q; };
    plate(m, HUE.white, 9); for (const e of [-1, 1]) { const q = Array.from({ length: N + 1 }, (_, i) => at(i / N, e)); m.limb(q, q.map((_, i) => 1.45 - .6 * Math.sin(Math.PI * i / N)), lod > 2 ? 12 : near ? 8 : 4); if (!lod) continue; /* 拱背上一道光，夜里远远就能看见拱的形状 */ seam(m, .75); const g = near ? .3 : .8; for (let i = 0; i < N; i++) { const c = q[i], d = q[i + 1], h = 1.5 - .6 * Math.sin(Math.PI * (i + .5) / N); m.bar([c[0] + e * h, c[1], c[2]], [d[0] + e * h, d[1], d[2]], g, g); } plate(m, HUE.white, 9); }
    const z0 = T0 - 4.4 - mid, z1 = T1 - mid, w = 2.7, sec: P[] = [[-w, 0], [-w - .5, 1.9], [-w * .62, 3.5], [w * .62, 3.5], [w + .5, 1.9], [w, 0]]; use(m, { sty: 'clear', tint: HUE.silver, lit: .85, seed }); for (let i = 0; i < 5; i++) { const c = sec[i], d = sec[i + 1], l = Math.hypot(d[0] - c[0], d[1] - c[1]), g = [-(d[1] - c[1]) / l, (d[0] - c[0]) / l, 0]; m.quad([[c[0], Y + c[1], z1], [c[0], Y + c[1], z0], [d[0], Y + d[1], z0], [d[0], Y + d[1], z1]], g, [[z1, c[1]], [z0, c[1]], [z0, d[1] + 1], [z1, d[1] + 1]]); }
    plate(m, HUE.white, 4); m.box(0, Y - .9, (z0 + z1) / 2, 3.5, Y + .05, (z0 - z1) / 2, { bottom: true }); seam(m, .7); for (const e of [-1, 1]) m.box(e * 3.52, Y - .6, (z0 + z1) / 2, .05, Y - .3, (z0 - z1) / 2, { bottom: true }); if (!lod) return;
    /* 吊索和拱肋之间的横撑 */ const M0 = near ? 30 : 15; for (let i = 1; i < M0; i++) { const u = i / M0, h = at(u, 1); if (h[2] > z0 - 3 || h[2] < Math.max(...J) + 8 - mid) continue; if (h[1] > Y + 6) { metal(m, HUE.silver); for (const e of [-1, 1]) { const g = at(u, e); m.bar([g[0], g[1], g[2]], [e * 3.4, Y, g[2]], near ? .13 : .3, near ? .13 : .3); } if (i % 3 === 0) { plate(m, HUE.white, 9); m.bar(at(u, -1), h, .5, .5); } } else if (h[1] < Y - 5 && i % 2 === 0) { plate(m, HUE.white, 9); m.bar(at(u, -1), h, .6, .6); } }
    /* 拱肋插进舰身的地方：贴着舰壳的白色套座 */ plate(m, HUE.white, 10); for (const e of [-1, 1]) { const [lo, hi] = e < 0 ? [J[2], J[3]] : [J[4], J[5]], find = (t: number) => { let u = .5; while (u < 1 && at(u, e)[2] > t - mid) u += .002; return u; }, u0 = find(hi + 9), u1 = find(hi + 1.8), u2 = find(lo - 3); m.limb([at(u0, e), at(u1, e), at(Math.min(1, u1 + .001), e), at(Math.max(u2, u1 + .01), e)], [1.7, 2.6, 5, 5], near ? 14 : 6, true); }
    /* 插进舰身的一头：白色的接口舱 */ const f = HULL + 38 - mid, box: P[] = [[-7, Y - 4], [-7, Y + 5], [-4, Y + 8.4], [4, Y + 8.4], [7, Y + 5], [7, Y - 4], [4, Y - 6.4], [-4, Y - 6.4]]; plate(m, HUE.white, 10); for (let i = 0; i < 8; i++) { const c = box[i], d = box[(i + 1) % 8], l = Math.hypot(d[0] - c[0], d[1] - c[1]), g = [-(d[1] - c[1]) / l, (d[0] - c[0]) / l, 0]; m.quad([[c[0], c[1], z1 - 12], [c[0], c[1], f], [d[0], d[1], f], [d[0], d[1], z1 - 12]], g, [[0, 0], [20, 0], [20, 6], [0, 6]]); } face(m, box.map(q => [q[0], q[1], f]), [0, 0, 1]); if (!near) return; seam(m, .9, false); for (let i = 0; i < 8; i++) { const c = box[i], d = box[(i + 1) % 8]; m.bar([c[0] * .86, (c[1] - Y - 1) * .86 + Y + 1, f + .05], [d[0] * .86, (d[1] - Y - 1) * .86 + Y + 1, f + .05], .2, .2); }
    /* 接口舱穿过舰壳的地方：一圈法兰，外沿一道光 */ { const p1 = J[1] + 1.8 - mid, p0 = J[0] - 2 - mid, big = box.map(([x, y]): P => [x * 1.42, (y - Y - 1) * 1.42 + Y + 1]); plate(m, HUE.white, 11); for (let i = 0; i < 8; i++) { const c = big[i], d = big[(i + 1) % 8], l = Math.hypot(d[0] - c[0], d[1] - c[1]), g = [-(d[1] - c[1]) / l, (d[0] - c[0]) / l, 0]; m.quad([[c[0], c[1], p0], [c[0], c[1], p1], [d[0], d[1], p1], [d[0], d[1], p0]], g, [[0, 0], [9, 0], [9, 6], [0, 6]]); } face(m, big.map(q => [q[0], q[1], p1]), [0, 0, 1]); seam(m, .8, false); for (let i = 0; i < 8; i++) { const c = big[i], d = big[(i + 1) % 8]; m.bar([c[0] * .93, (c[1] - Y - 1) * .93 + Y + 1, p1 + .05], [d[0] * .93, (d[1] - Y - 1) * .93 + Y + 1, p1 + .05], .22, .22); } }
    /* 桥身的环箍和里面的人 */ plate(m, HUE.white, 5); for (let z = z0 - 6; z > f; z -= near && lod > 2 ? 6 : 12) for (let i = 0; i < 5; i++) { const c = sec[i], d = sec[i + 1]; m.bar([c[0] * 1.03, Y + c[1] * 1.03, z], [d[0] * 1.03, Y + d[1] * 1.03, z], .16, .16); } if (lod < 3 || m.far) return; const r = rng(seed); for (let i = 0; i < 16; i++) guest(m, (r() - .5) * 3.6, Y + .06, f + r() * (z0 - f), r() < .5 ? 1.57 : -1.57, Math.floor(r() * 9999), false, { step: .3 });
  });
}

/** 6 号避难所的地面入口（推测）：夹在两座台地之间的玻璃圆厅，顶上悬着一圈光环。入口的位置和 vaults/s6.ts 里的大门、盘旋坡道对应 */
const SIX: P = [-480, -330];
function shelter(S: Site, s: number, t: number) {
  S.put(s, t, 0, 24, 0, p => {
    const m = p.f(), { lod } = p, n = lod > 2 ? 48 : lod > 1 ? 28 : lod ? 14 : 8, H = 27, o = (R: number) => oval(0, 0, R, R, n); use(m, { sty: 'clear', tint: HUE.silver, lit: 1, seed: 6 }); m.loft(o(15), o(15), -.5, H - 2, { v0: 0 }); slab(m, o(20), H, 1.8, { under: lod > 1, seam: .8, top: null }); if (!lod) { m.cap(o(20), H); return; }
    plate(m, HUE.white, 6); rim(m, o(8), o(20), H); const w = [...o(8)].reverse(); m.loft(w, w, H - 2, H, { v0: 0, flat: true }); for (const y of [WALK, 17.6]) slab(m, o(16.4), y, .9, { under: lod > 1, seam: .5, top: HUE.white }); plate(m, HUE.white, 6); for (let k = 0; k < 12; k++) { const g = k / 12 * 6.283 + .26, C = Math.cos(g), D = Math.sin(g); m.limb([[C * 18.6, -.4, D * 18.6], [C * 16.2, 13, D * 16.2], [C * 18.4, H - 1.6, D * 18.4]], [.5, .36, .6], lod > 1 ? 8 : 4); }
    seam(m, 1, false); m.loft(o(11.2), o(11.2), H + 5, H + 5.6, { v0: 0, flat: true }); m.loft([...o(10.6)].reverse(), [...o(10.6)].reverse(), H + 5, H + 5.6, { v0: 0, flat: true }); rim(m, o(10.6), o(11.2), H + 5.6); rim(m, o(10.6), o(11.2), H + 5, false); metal(m, HUE.silver); for (let k = 0; k < 6; k++) { const g = k / 6 * 6.283; m.bar([Math.cos(g) * 10.9, H, Math.sin(g) * 10.9], [Math.cos(g) * 10.9, H + 5, Math.sin(g) * 10.9], .16, .16); }
    plate(m, HUE.white, 7); m.box(0, 5.6, 19.4, 12, 9.8, .6, { bottom: true }); glow(m, [.86, .94, 1], .6); text(m, '6号避难所', 0, 6.5, 20.1, 2.5, { step: 3.9, w: .26 }); if (lod > 1) { doors(p.at(0, 15.6, 0, true), 3, 3.6); lit(p.f(), LINE, .8); m.box(0, 5.3, 17.4, 8, 5.46, .3, { bottom: true }); }
  }); shine(S, 5, 9, 26);
}
/** 一面广场。i 是第几面 */
function side(e: Era, i: number) {
  const a = HUB[i], b = HUB[(i + 1) % 6], S = new Site(e, [0, 0], Math.atan2((a[1] + b[1]) / 2, (a[0] + b[0]) / 2) - Math.PI / 2), r = rng(4200 + i);
  /** 让开炸鸡店的地块 */ const free = (s: number, t: number, R: number) => { const [x, z] = S.w(s, t); return sdPoly(LOT.chicken, x, z) > R + 2; };
  // 地面底图：给远处看的颜色
  S.area(cell(-900, 900, 430, MOAT), WET); for (const [t, w] of [[MOAT + 3, 5], [802, 1.2], [RAND - 6, 1.2]]) S.area(cell(-900, 900, t, t + w), t < 700 ? HUE.white : INK);
  // 石板：光线之间一格一张；环舰道路底下的一条压低，路面在它上面
  const cut = [...[...RAYS].reverse().map(v => -v), ...RAYS]; for (let k = 0; k <= cut.length; k++) { const s0 = k ? cut[k - 1] : -640, s1 = k < cut.length ? cut[k] : 640; for (const [t0, t1, y] of [[MOAT, 686, .02], [686, 730, -.1], [730, RAND, .02]]) { const q = cell(s0, s1, t0, t1); if (q.length < 3) continue; const s = Math.round((Math.max(s0, -540) + Math.min(s1, 540)) / 2 / 6.4) * 6.4, t = Math.round((t0 + t1) / 2 / 3.2) * 3.2; S.put(s, t, 0, 90, 0, p => { const m = p.f(); m.mat('pave', 'concrete', (k + (t0 > 700 ? 1 : 0)) % 2 ? PAVE : WAX, { wear: .04 }); m.cap(move(q, -s, -t), p.lod > 1 ? y : p.lod ? y + .03 : y + .1); }); } }
  // 水面和白沿。转角处接着往外伸的水道
  for (const s of [-255, -85, 85, 255]) { const q = cell(s < 0 ? s - (s < -200 ? 200 : 85) : s - 85, s < 0 ? s + 85 : s + (s > 200 ? 200 : 85), 440, MOAT); S.put(s, 510, 0, 110, 0, p => wet(p.f(), move(q, -s, -510), p.lod ? .34 : .4)); S.put(s, MOAT + .6, 0, 86, 1, p => { const m = p.f(); plate(m, HUE.white, 3); m.box(s > 200 ? -13 : s < -200 ? 13 : 0, 0, 0, Math.abs(s) > 200 ? 64 : 85, .6, .7); if (p.lod > 1) { seam(m, .6); m.box(s > 200 ? -13 : s < -200 ? 13 : 0, .42, -.72, Math.abs(s) > 200 ? 64 : 85, .5, .03); } }); }
  // 水面中间一道细白的堰，里高外低，水从上面漫过去；堰外一排水下灯
  for (const f of [-1, 1]) for (const [s0, s1] of [[22, 160], [160, 303]]) { const l = (s1 - s0) / 2; S.put(f * (s0 + s1) / 2, 526, 0, l, 1, p => { const m = p.f(); wet(m, [[-l, -26], [l, -26], [l, 0], [-l, 0]], p.lod > 1 ? .62 : .7); plate(m, HUE.white, 3); m.box(0, 0, .3, l, .7, .3); if (p.lod < 2) return; m.mat('clear', 'concrete', HUE.white, { wear: 0, lit: .15 }); m.quad([[-l, .66, .62], [l, .66, .62], [l, .34, .9], [-l, .34, .9]], [0, .3, .95], [[0, 0], [l * 2, 0], [l * 2, .4], [0, .4]]); spark(m, LINE, .8); for (let i = 0; i < l / 6; i++) m.tube(-l + (i + .5) * 2 * l / Math.ceil(l / 6), .3, 7, .34, .39, .34, 10); }); }
  // 台地：正中一段平台，两边各两座，往转角一级级矮下去
  S.put(0, 605, 0, 62, 0, p => {
    const m = p.f(), { lod } = p, q = rr(45, 43, 6, lod > 2 ? 6 : lod > 1 ? 3 : 1); slab(m, q, WALK, 1.3, { under: lod > 1, seam: .6, top: HUE.white }); if (lod < 2) return; /* 栏板让开桥口和大台阶 */ for (const [z, w] of [[42.6, 33.6], [-42.6, 17.2]]) for (const e of [-1, 1]) { const x = e * (w + 39.4) / 2, l = (39.4 - w) / 2; use(m, { sty: 'clear', tint: HUE.silver, wear: .03 }); m.box(x, WALK, z, l, WALK + 1.05, .04); metal(m, HUE.silver); m.box(x, WALK + 1.05, z, l, WALK + 1.13, .08, { bottom: true }); }
    seam(m, .8, false); for (const e of [-1, 1]) m.box(e * 9, WALK, 0, .13, WALK + .03, 42.4); plate(m, HUE.white, 3); for (const x of [-30, -10, 10, 30]) for (const z of [-24, 24]) { m.limb([[x, -.5, z], [x, 3.4, z]], [.8, .6], lod > 2 ? 12 : 6); for (const e of [-1, 1]) m.limb([[x, 3, z], [x, 5.4, z + e * 5], [x, WALK - 1.2, z + e * 11]], [.55, .42, .6], lod > 2 ? 10 : 5); }
    /* 平台两侧的长条花池和坐凳 */ for (const e of [-1, 1]) for (const z of [-22, 14]) { const b = move(rr(2.2, 11, 2, lod > 2 ? 6 : 3), e * 35, z); plate(m, HUE.white, 3); m.loft(b, b, WALK, WALK + .5, { v0: 0, flat: true }); rim(m, off(b, -.4), b, WALK + .5); m.mat('plain', 'grass', LAWN, { seed: 3 }); m.cap(off(b, -.35), WALK + .44); for (let k = 0; k < 4; k++) { const w = p.w(e * 35, z - 8 + k * 5.4); tree(p.m, p.lf, w[0], p.y + WALK + .3, w[1], 5.4 + (k * 7 % 3) * .7, rng(i * 97 + k + z), lod > 2 ? 2 : lod); } p.f(); }
  }); S.put(0, FOOT, 0, 42, 1, p => { steps(p, 32, WALK, HUE.pale, .36); const m = p.f(); plate(m, HUE.white, 3); for (const e of [-1, 1]) { const x = e * 33; m.loft([[x - .7, 0], [x + .7, 0], [x + .7, 19], [x - .7, 19]], [[x - .7, 0], [x + .7, 0], [x + .7, .4], [x - .7, .4]], 0, WALK, { v0: 0, flat: true }); } if (p.lod > 1) { seam(m, .8); for (const e of [-1, 1]) m.bar([e * 32.2, WALK + .1, .2], [e * 32.2, .3, 18.4], .12, .12); } });
  for (const f of [-1, 1]) {
    S.put(f * 114, 605, 0, 82, 0, p => { podium(p, 70, 41, 30, 2, { seed: 60 + i * 4 + f, amp: 5 }); }); shine(S, 7, 9, 26); for (const x of [58, 170]) { S.put(f * x, FOOT + 2, 0, 2, 1, () => {}); shine(S, 6, 7, 22); } grove(S, f * 114, 605, 0, rr(63, 34, 24, 5), roofOf(2), 7, 640 + i * 4 + f, { people: 6, h: 7 });
    S.put(f * 114, 605, 0, 40, 1, p => { const m = p.f(roofOf(2)), n = p.lod > 2 ? 28 : p.lod > 1 ? 16 : 8, q = oval(0, 0, 34, 15, n, 0, .72); use(m, { sty: 'clear', tint: HUE.silver, lit: .9, seed: 8 }); const g = off(q, -3.4); m.loft(g, g, 0, 5, { v0: 0 }); slab(m, q, 6, 1, { under: p.lod > 1, seam: .6, top: HUE.white }); if (p.lod > 1) { plate(m, HUE.white, 5); for (let k = 0; k < 12; k++) { const v = k / 12 * 6.283; m.tube(Math.cos(v) * 31, 0, Math.sin(v) * 12.6, .2, 5.1, .34, 8, false); } } });
    S.put(f * 230, 605, 0, 60, 0, p => { podium(p, 45, 38, 28, 1, { seed: 90 + i * 4 + f, amp: 4 }); }); grove(S, f * 230, 605, 0, rr(39, 32, 23, 5), roofOf(1), 9, 700 + i * 4 + f, { people: 4, h: 8 });
    // 台地和环舰道路之间：两条长绿岛
    for (const [s, l] of [[104, 40], [216, 46]]) isle(S, f * s, 676, l, 5.6, 5.4, { seed: 800 + i * 9 + s + f, trees: 7, h: 8 }); for (const s of [47, 160, 276]) post(S, f * s, 690, Math.PI / 2, 9);
    arch(S, f * ARCH, HIGH[i % 2], 30 + i * 2 + f);
    // 登舰楼门前的路边
    for (const s of [221.8, 332.6]) if (free(f * s, 731, 24)) isle(S, f * s, 731, 24, 3.6, 3.4, { seed: 860 + i * 7 + s + f, trees: 4, h: 7 });
    // 外广场：每两道光线之间一格，林地、水池、草坡轮着来
    ([[110.9, 0], [221.8, 1], [332.6, 2]] as const).forEach(([s, k]) => { const x = f * s, w = (k + i) % 3; if (!free(x, 858, 34)) return; if (w === 0) for (const d of [-31, 0, 31]) isle(S, x + d, 858, 7, 40, 6.8, { seed: 900 + i * 11 + s + d + f, trees: 6, h: 9.5 }); else if (w === 1) { basin(S, x, 858, 40, 36, 30, i + s); } else isle(S, x, 858, 42, 38, 34, { seed: 940 + i * 13 + s + f, trees: 9, lv: 4, h: 9 }); if (!w) for (const d of [-15.5, 15.5]) for (const t of [836, 858, 880]) bench(S, x + d, t, Math.PI / 2, 2); });
    if (!free(f * 332.6, 858, 34)) for (const d of [-46, 46]) isle(S, f * 332.6 + d, 884, 7, 19, 6.8, { seed: 960 + d, trees: 4, h: 8 });
    isle(S, f * 430, 880, 20, 24, 18, { seed: 980 + i * 5 + f, trees: 6, h: 9 });
  }
  // 光线：深色石条里嵌一道细光，从台地脚下伸到广场边上，断在环舰道路和登舰楼之间
  for (const s of cut) if (Math.abs(s) < 400) for (const [t0, t1] of [[FOOT + 21, 692], [724, 798], [798, RAND - 3]]) { const lo = Math.max(t0, Math.abs(s) / K + 6); if (t1 - lo < 8 || !free(s, (lo + t1) / 2, (t1 - lo) / 2)) continue; const l = (t1 - lo) / 2; S.put(s, (lo + t1) / 2, 0, l, 1, p => { const m = p.f(); flat(m, INK, .03); m.flat(-.62, -l, .62, l, p.lod > 1 ? .035 : .08); seam(m, .85, false); m.flat(-.14, -l, .14, l, p.lod > 1 ? .045 : .1); }); }
  for (const s of cut) for (const t of [812, 858, 904]) if (Math.abs(s) < t * K - 26 && free(s, t, 3)) post(S, s + (s < 0 ? -2.2 : 2.2), t, s < 0 ? Math.PI : 0, 9);
  // 正中一格留空：同心的光环，三面立着舰的立体像，三面是水碟
  S.put(0, 852, 0, 44, 1, p => { const m = p.f(), n = p.lod > 2 ? 72 : p.lod > 1 ? 40 : 20; for (const R of [16, 27, 38]) { flat(m, INK, .03); rim(m, oval(0, 0, R - .5, R - .5, n), oval(0, 0, R + .5, R + .5, n), p.lod > 1 ? .035 : .08); seam(m, .8, false); rim(m, oval(0, 0, R - .1, R - .1, n), oval(0, 0, R + .1, R + .1, n), p.lod > 1 ? .045 : .1); } }); if (i % 2) dish(S, 0, 852, 9); else image(S, 0, 852, 30);
  people(S, [[0, 842, 12, 13], [-22, 868, 8, 10], [26, 838, 8, 11], [0, 676, 14, 12], [-70, 812, 8, 9], [70, 814, 8, 9], [-190, 808, 7, 9], [186, 810, 7, 9], [-277, 850, 6, 10], [277, 850, 6, 10], [0, 604, 14, 13, WALK], [-20, 630, 8, 10, WALK], [22, 585, 8, 10, WALK], [150, 690, 6, 5], [-150, 690, 6, 5]].filter(q => free(q[0], q[1], 16)) as [number, number, number, number, number?][], 60 + i);
  { const c = Math.cos(S.a), d = Math.sin(S.a), s = SIX[0] * c + SIX[1] * d, t = SIX[1] * c - SIX[0] * d; if (t > 400 && Math.abs(s) < t * K) shelter(S, Math.sign(s) * 185, 618); }
  gate(S, '致远号'); pier(S, 70 + i); void r;
}
/** 转角：水道从舰脚伸到环舰道路，两边白沿，中间一道光；路外是一座圆形的树岛 */
function corner(e: Era, i: number) {
  const S = new Site(e, [0, 0], Math.atan2(HUB[i][1], HUB[i][0]) - Math.PI / 2), R0 = MOAT / Math.cos(Math.PI / 6), W = 15, R1 = 768, t = (R0 + R1) / 2, q: P[] = [[0, R0], [W, R0 - W * K], [W, R1], [-W, R1], [-W, R0 - W * K]]; S.area(q, WET);
  S.put(0, t, 0, (R1 - R0) / 2 + 4, 0, p => { const m = p.f(), z = R0 - t, l = (R1 - R0) / 2; wet(m, move(q, 0, -t), p.lod ? .34 : .4); if (!p.lod) return; plate(m, HUE.white, 3); for (const e of [-1, 1]) m.box(e * (W + .6), 0, 3, .7, .6, l - 2); m.box(0, 0, l + .6, W + 1.3, .6, .7); seam(m, .9, false); m.box(0, .34, 0, .16, .4, l - 1); if (p.lod < 2) return; seam(m, .6); for (const e of [-1, 1]) m.box(e * (W - .12), .42, 3, .03, .5, l - 2); for (const v of [-l * .28, l * .42]) { slab(m, move(rr(W + 3.4, 3.4, 2, p.lod > 2 ? 6 : 3), 0, v), 1.15, .5, { under: false, seam: .7, top: HUE.white }); } void z; });
  for (const f of [-1, 1]) for (const v of [690, 730]) isle(S, f * 25, v, 4.6, 15, 4.4, { seed: 1200 + i * 3 + v + f, trees: 3, h: 8 }); isle(S, 0, 884, 34, 34, 34, { seed: 1300 + i, trees: 11, lv: 3, h: 10 }); for (const f of [-1, 1]) post(S, f * 40, 884, f < 0 ? Math.PI : 0, 9); people(S, [[-44, 860, 6, 6], [46, 902, 6, 6], [30, 745, 5, 5]], 90 + i);
}

const ring = (p: P[], d: number): P[] => inset({ p, e: p.map(() => d) })!.p;
/** 登舰楼：和街坊的裙房同一种圆角白色台地楼。位置和大小不动，磁悬浮列车和飞行器的线路按它们绕 */
function halls(): Bld[] { const r = rng(420), out: Bld[] = []; for (let i = 0; i < 6; i++) { const p = ring(HUB, RAND - ROW), a = p[i], b = p[(i + 1) % 6], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let k = 0; k < 7; k++) { const t = (k + 1) / 8; if (Math.abs(t - .5) < .06) continue; const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, h = 26 + r() * 34, tint = pick(r, WHITE), seed = Math.floor(r() * 65535); if (sdPoly(LOT.chicken, x, z) < 30) continue; out.push(bx(x, z, Math.min(48, L / 22), 26, h, 'shellH', 'concrete', tint, { ...CLEAN, m: M.Podium, tag: 'neat', lit: .9, seed }, ang)); } } return out; }

const plaza = place('lx:hub', HUB, [], (_ch, e) => {
  e.areas.push({ p: HUB, c: PAVE }); const a = ring(HUB, RAND - ROAD); e.streets.push(way([...a, a[0]], 12)); e.blds.push(...halls()); for (let i = 0; i < 6; i++) { side(e, i); corner(e, i); } raise(e); e.items.push(ship);
});
/** 周围的街坊沿广场外的路切开，不伸进广场，也不压在路上 */
export const hub: Place = (() => { const p = HUB.map(([x, z]): P => [x * 1.03, z * 1.03]); return { ...plaza, poly: p, b: bbox(p), trim: true }; })();
