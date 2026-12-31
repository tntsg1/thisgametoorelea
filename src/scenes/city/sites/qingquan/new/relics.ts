// 废墟里的对比物，全按真实大小：横在大街上的四百米长磁悬浮列车、停在楼脚的商队、二十层上下的拾荒者营地和索桥。
// 站在它们旁边，才看得出后面那座楼有多大。列车和营地的样子是推测。
import { rng } from '../../../../../shared/noise.ts';
import type { Bld, RGB } from '../../../city.ts';
import type { Mesh } from '../../../mesh.ts';
import { Pen, T, fire, flag, laundry, oil, tent, truck, up } from '../../../north/kit.ts';
import { C as MC, mx } from '../../../pal.ts';
import { crowd } from './fit.ts';
import { grove, isCoarse, reg, sheet, solid, type V } from './forms.ts';
import { flowLeft, harm } from './wreck.ts';
import { lanePt, levelY, loop } from './lane.ts';
import { one } from './plan.ts';
import type { P } from '../../../poly.ts';

const { sin, cos, PI, hypot, abs, max, min, floor } = Math, TAU = PI * 2;
/** 一节车多长、一列几节 */ const CAR = 25, CARS = 16;
const PAINT: RGB = mx(MC.ceramic, MC.soil, .24), BAND: RGB = mx(MC.graphite, MC.soil, .2, .7), STRIPE: RGB = mx(MC.rust, MC.ceramic, .15);
type Y = (x: number, z: number) => number;

/** 一个大街区里放哪些。y 是地面高 */
export function relics(poly: P[], seed: number, y: Y, big: Bld[], bad: (x: number, z: number, m: number) => boolean): Bld[] {
  const out: Bld[] = [], r = rng(seed * 13 + 7), q = loop(poly, seed), N = q.length / 2; let lane = 0;
  const put = (tag: string, x: number, z: number, h: number, w: number, a: number, b: number, H: number, dir = 0) => out.push({ ...one(x, z, w, a, b, H, tag, r() * 65535, dir, 0), y: h, wear: .9, hive: 0 });
  /** 车道外侧、大街上的一点：离车道 d 米 */ const side = (i: number, d: number): [number, number, number] => { const c = lanePt(q, i); let s = 1; if (hypot(c[0] - c[3] * 30 - mid[0], c[1] + c[2] * 30 - mid[1]) < hypot(c[0] - mid[0], c[1] - mid[1])) s = -1; return [c[0] - c[3] * d * s, c[1] + c[2] * d * s, Math.atan2(c[3], c[2])]; };
  const mid = poly.reduce((a, p) => [a[0] + p[0] / poly.length, a[1] + p[1] / poly.length] as P, [0, 0] as P), step = lanePt(q, 0), len = hypot(q[2] - q[0], q[3] - q[1]) || 20; void step;
  const straight = (n: number) => { for (let k = 0; k < 14; k++) { const i = floor(r() * N), a = side(i, 0)[2], ok = Array.from({ length: n + 1 }, (_, j) => side(i + j, 24)).every(p => abs(Math.atan2(sin(p[2] - a), cos(p[2] - a))) < .14 && !bad(p[0], p[1], 20)); if (ok) return i; } return -1; };
  if (r() < .17) { const n = Math.ceil(CAR * CARS / len), i0 = straight(n); if (i0 >= 0) { lane = i0 + 1; const A = side(i0, 24), B = side(i0 + n, 24), w = Math.atan2(B[1] - A[1], B[0] - A[0]); let x = A[0], z = A[1], a = w; for (let k = 0; k < CARS; k++) { const kink = r() < .22 ? (r() - .5) * .7 : 0, aim = w + kink; a = a * .25 + aim * .75; const cx = x + cos(a) * CAR / 2, cz = z + sin(a) * CAR / 2; put('d_car', cx, cz, y(cx, cz), a, CAR / 2, 2, 5, k === 0 ? 2 : k === CARS - 1 ? 1 : 0); x += cos(a) * (CAR + .5); z += sin(a) * (CAR + .5); } } }
  if (r() < .3 && harm(mid[0], mid[1]) < .72) { const i = straight(5); if (i >= 0 && abs(i + 1 - lane) > 24) { const p = side(i + 2, 25); put('d_convoy', p[0], p[1], y(p[0], p[1]), p[2], 46, 12, 9); } }
  for (const b of big) if (b.tag === 'd_flow' && harm(b.x, b.z) < .75) { const f = perch(b); if (f && r() < .6) put('d_camp', b.x + b.ux * f.s, b.z + b.uz * f.s, (b.y ?? y(b.x, b.z)) + f.h, Math.atan2(b.uz, b.ux), f.w, 14, 20, Math.round(f.gap)); }
  return out;
}
/** 断掉的空中街：战前从一座楼照直通到对面那座。返回的 dir：0 还通着，1 断成两截，2 一头垂下来 */
export function broken(big: Bld[], seed: number, base: number): Bld[] {
  const r = rng(seed * 19 + 11), S = big.map(b => { const h = harm(b.x, b.z), f = solid({ ...b, tag: b.tag!.replace('d_', 'q_') }), F = b.tag === 'd_flow' ? flowLeft(b) : undefined, y0 = b.y ?? base; return { b, y0, R: hypot(b.a, b.b) + 30, up: (s: number, y: number) => F ? F.left(s / F.A) > y + 12 : y < b.h * (.78 - .5 * h), f }; }), hit = (x: number, h: number, z: number) => S.find(o => { const dx = x - o.b.x, dz = z - o.b.z, s = dx * o.b.ux + dz * o.b.uz; return dx * dx + dz * dz < o.R * o.R && o.up(s, h - o.y0) && o.f(s, h - o.y0, -dx * o.b.uz + dz * o.b.ux); }), out: Bld[] = [];
  for (let i = 0; i < 46 && out.length < 4 && S.length > 1; i++) { const A = S[floor(r() * S.length)], flat = A.b.tag === 'd_flow' || A.b.tag === 'd_frame', s = flat ? (r() * 2 - 1) * A.b.a * .75 : 0, w = flat ? (r() < .5 ? 1 : -1) * PI / 2 : r() * TAU, h = base + levelY(1 + floor(r() * 4)) + 22, x0 = A.b.x + A.b.ux * s, z0 = A.b.z + A.b.uz * s, ux = A.b.ux * cos(w) - A.b.uz * sin(w), uz = A.b.uz * cos(w) + A.b.ux * sin(w); let a = -1, e = -1; if (hit(x0, h, z0) !== A) continue; for (let d = 4; d < 460; d += 4) { const o = hit(x0 + ux * d, h, z0 + uz * d); if (a < 0) { if (!o) a = d - 4; } else if (o) { if (o !== A) e = d; break; } } if (e < 0 || e - a < 54 || e - a > 260) continue; const m = (a + e) / 2, x = x0 + ux * m, z = z0 + uz * m, k = r(); if (out.some(p => hypot(p.x - x, p.z - z) < 110 && abs(p.y! - h) < 90)) continue; out.push({ ...one(x, z, Math.atan2(uz, ux), (e - a) / 2 + 3, 13, 40, 'd_span', r() * 65535, k < .56 ? 0 : k < .8 ? 1 : 2, 0), y: h, wear: .9, green: .5, hive: A.b.hive }); }
  return out;
}
/** 断口上找一对差不多高的平台，中间塌下去一段：营地扎在左边，索桥搭到右边。返回两台中点、左台高、半跨 */
function perch(b: Bld) {
  const q = flowLeft(b), n = q.N, T0 = Array.from({ length: n }, (_, i) => q.left((i + .5) / n * 2 - 1)), W = 2 * q.A / n; for (let i = 1; i < n - 4; i++) { const h = T0[i]; if (h < 55 || h > 260) continue; for (let j = i + 3; j < min(n - 1, i + 9); j++) { if (abs(T0[j] - h) > 7 || T0.slice(i + 1, j).some(v => v > h - 9)) continue; const s0 = -q.A + (i + 1) * W, s1 = -q.A + j * W; if (abs(q.line(s0 / q.A) - q.line(s1 / q.A)) > 9) continue; return { s: (s0 + s1) / 2, h, w: (s1 - s0) / 2 + W, gap: s1 - s0 }; } } return undefined;
}

/** 一节磁悬浮客车：圆角的车身、通长的窗、门。dir：0 中间车，1 车头朝前，2 车头朝后 */
function car(m: Mesh, b: Bld, L: number) {
  if (isCoarse()) return; const r = rng(b.seed), t = r(), roll = t < .62 ? (r() - .5) * .12 : t < .84 ? (r() < .5 ? -1 : 1) * (.25 + r() * .3) : (r() < .5 ? -1 : 1) * 1.45, sunk = .5 + r() * .5, X = CAR / 2 - .2, nose = b.dir === 1 ? 1 : b.dir === 2 ? -1 : 0, n = L > 1 ? 14 : L ? 8 : 6, xs = nose ? [-X, X - 9, X - 6, X - 3.4, X - 1.4, X] : [-X, X], c = cos(roll), s = sin(roll);
  const pt = (i: number, j: number, k = 1): V => { const x = xs[i], q = nose ? max(0, (x - X + 9) / 9) : 0, w = 1.72 * (1 - .62 * q ** 2.4), h = 3.9 * (1 - .66 * q ** 2), a = j / n * TAU, e = (v: number) => Math.sign(v) * abs(v) ** .42, z = e(cos(a)) * w * k, y = h / 2 + e(sin(a)) * h / 2 * k; return [x * (nose || 1), y * c - z * s - sunk + (abs(roll) > 1 ? 1.5 : 0), y * s + z * c]; };
  m.mat('plain', 'rust', PAINT, { seed: b.seed & 255, wear: .75, green: .35 }); sheet(m, xs.length - 1, n, (i, j) => pt(i, j), { loopV: true, flip: nose >= 0, uv: (i, j) => [xs[i], j * .8], ao: p => .55 + .45 * min(1, max(0, p[1]) / 2) });
  for (const e of !L ? [] : nose ? [0] : [0, 1]) { const o = m.v(xs[e] * (nose || 1), 1.6 * c - sunk + (abs(roll) > 1 ? 1.5 : 0), 1.6 * s, e ? 1 : -1, 0, 0, 0, 0); m.mat('plain', 'concrete', BAND, { wear: .6 }); const f = m.v(xs[e] * (nose || 1), 1.9 * c - sunk + (abs(roll) > 1 ? 1.5 : 0), 1.9 * s, e ? 1 : -1, 0, 0, 0, 0); void o; const ring = Array.from({ length: n + 1 }, (_, j) => { const p = pt(e, j); return m.v(p[0], p[1], p[2], e ? 1 : -1, 0, 0, p[2], p[1]); }); for (let j = 0; j < n; j++) { m.tri(f, ring[j], ring[j + 1]); m.tri(f, ring[j + 1], ring[j]); } }
  const strip = (y0: number, y1: number, x0: number, x1: number, col: RGB, lift: number) => { m.mat('plain', 'concrete', col, { seed: 4, wear: .6 }); for (const e of [-1, 1]) { const q = (x: number, y: number): V => { const z = e * (1.72 + lift); return [x * (nose || 1), y * c - z * s - sunk + (abs(roll) > 1 ? 1.5 : 0), y * s + z * c]; }; const v = [q(x0, y0), q(x1, y0), q(x1, y1), q(x0, y1)], nn: V = [0, -e * s, e * c]; m.quad(v, nn, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); } };
  const x1 = nose ? X - 9 : X - .6; if (L < 2) { strip(1.75, 2.75, -X + .6, x1, BAND, .02); return; } for (let x = -X + 1; x < x1 - 1.6; x += 2.3) strip(1.75, 2.75, x, x + 1.75, BAND, .02); strip(1.1, 1.28, -X + .1, x1, STRIPE, .02); for (const x of [-X + .35, x1 - .3]) strip(.35, 2.7, x - .3, x + .3, mx(BAND, PAINT, .4), .03);
}

/** 一段旧桥面：长满草的面、发灰的船形底。从 s0 到 s1，高度由 y(s) 给 */
function slab(m: Mesh, b: Bld, L: number, s0: number, s1: number, y: (s: number) => number, rag: [boolean, boolean]) {
  const A = b.a, J = max(2, Math.round((s1 - s0) / [40, 22, 11, 7][L])), M = [2, 4, 7, 9][L], r = rng(b.seed + Math.round(s0)), jag = Array.from({ length: M + 1 }, () => r() * 7), w = (s: number) => b.b * (.7 + .3 * (s / A) ** 2), S = (j: number, q: number) => { const s = s0 + (s1 - s0) * j / J; return j === 0 && rag[0] ? s + jag[q] : j === J && rag[1] ? s - jag[q] : s; };
  m.mat('plain', 'grass', mx(MC.olive, MC.soil, .3, .8), { seed: 5, wear: .6, green: .6, hive: b.hive }); sheet(m, J, M, (j, q) => { const s = S(j, q); return [s, y(s), (q / M * 2 - 1) * w(s)]; }, { flip: true, uv: (_j, _q, p) => [p[0], p[2]], ao: () => 1 });
  m.mat('plain', 'concrete_worn', mx(MC.concrete, MC.ceramic, .35), { seed: b.seed & 255, wear: .9, green: .3, hive: b.hive }); sheet(m, J, M, (j, q) => { const s = S(j, q), f = q / M * PI; return [s, y(s) - .05 - (2.4 + 4.6 * (s / A) ** 2) * sin(f) ** .8, -cos(f) * w(s) * 1.03]; }, { ao: () => .8 });
  m.mat('metal', 'rust', MC.rust, { seed: 4, wear: 1 }); if (L > 1) for (const [e, on] of [[0, rag[0]], [J, rag[1]]] as const) if (on) for (let q = 0; q <= M; q++) { const s = S(e, q), k = e ? 1 : -1, z = (q / M * 2 - 1) * w(s) * .9; m.bar([s, y(s) - 1, z], [s + k * (1.5 + r() * 4), y(s) - 1.5 - r() * 3, z + r() - .5], .22); }
}
function span(m: Mesh, b: Bld, L: number) {
  if (isCoarse()) return; const A = b.a, r = rng(b.seed * 5 + 3), sag = (s: number) => -3.5 * (1 - (s / A) ** 2); let top: [number, number, (s: number) => number][];
  if (b.dir === 0) top = [[-A, A, sag]]; else if (b.dir === 1) { const c = (r() - .5) * A * .5, g = A * (.22 + .2 * r()); top = [[-A, c - g, s => -.0016 * (s + A) ** 2], [c + g, A, s => -.0016 * (s - A) ** 2]]; } else { const k = r() < .5 ? 1 : -1, d = .85 + .5 * r(), n = A * (.9 + .5 * r()); top = [k > 0 ? [-A, -A + n, s => -(s + A) * d] : [A - n, A, s => -(A - s) * d]]; }
  for (const [p, q, y] of top) { slab(m, b, L, p, q, y, [p > -A + 1, q < A - 1]); if (b.dir < 2) grove(m, b, L, Math.round((q - p) / 9), r, () => { const s = p + 8 + (q - p - 16) * r(); return [s, y(s), (r() * 2 - 1) * b.b * .5]; }, 4, 6); }
}
const pen = (m: Mesh, b: Bld, L: number) => new Pen(m, undefined, L, () => b.y!, b.x, b.z, Math.atan2(b.uz, b.ux), b.y);
/** 路过的商队：几辆卡车排成一列，边上支着帐篷、生着火 */
function convoy(m: Mesh, b: Bld, L: number) {
  if (isCoarse()) return; const p = pen(m, b, L), r = rng(b.seed), n = 5 + floor(r() * 3); for (let i = 0; i < n; i++) truck(p.at(-38 + i * 11.5 + r() * 1.5, -4 + (r() - .5) * 1.2, (r() - .5) * .08), { load: (['canvas', 'crates', 'logs'] as const)[floor(r() * 3)], seed: floor(r() * 99) });
  for (let i = 0; i < 4; i++) tent(p.at(-26 + i * 14 + r() * 4, 5 + r() * 2, r() * 6), { w: 2.8, seed: i, c: i % 2 ? T.khaki : mx(MC.canvas, MC.soil, .3) }); if (L < 2) return; fire(p.at(-8, 3), true, true, b.seed & 63); fire(p.at(20, 4), true, false, b.seed & 31); flag(p.at(-40, 2), 7, MC.hazard); laundry(p.at(30, 7), 7, 3); { const f = p.f(); for (let i = 0; i < 4; i++) oil(f, 8 + i * .8, 2 + (i % 2) * .7, T.rust, i + 1); }
  p.f(); if (L > 2) crowd(m, 16, r, () => [-34 + r() * 66, 0, -1 + r() * 7]);
}
/** 二十层上下的营地：断楼板上的棚子、火、集雨桶、橙旗，和一座搭到对面断口的索桥。原点在索桥正中，+s 朝对面 */
function camp(m: Mesh, b: Bld, L: number) {
  const g = b.dir / 2, w = 1.1; if (isCoarse()) return; const n = L > 1 ? max(8, Math.round(g / 2)) : 6, sag = min(7, g * .16), Yy = (s: number) => .4 - sag * (1 - (s / g) ** 2); m.mat('plain', 'bark', mx(MC.soil, MC.canvas, .3), { seed: 5, wear: .9 });
  for (let i = 0; i < n; i++) { const a = -g + 2 * g * i / n, c = a + 2 * g / n * (L > 1 ? .8 : 1); for (const f of [1, -1]) m.quad([[a, Yy(a) + f * .04, -w], [c, Yy(c) + f * .04, -w], [c, Yy(c) + f * .04, w], [a, Yy(a) + f * .04, w]], [0, f, 0], [[a, 0], [c, 0], [c, 2], [a, 2]]); }
  m.mat('metal', 'rust', MC.rust, { seed: 3, wear: 1 }); for (const e of [-1, 1]) { const pts = Array.from({ length: n + 1 }, (_, i): V => { const s = -g + 2 * g * i / n; return [s, Yy(s) + 1.2, e * w]; }); m.limb(pts, pts.map(() => .05), 4); for (const s of [-g, g]) m.bar([s, -1, e * w], [s, 3, e * w], .22); if (L > 1) for (const q of pts) m.bar([q[0], q[1] - 1.2, q[2]], q, .04); }
  const p = up(pen(m, b, L), .3), r = rng(b.seed); for (const e of [-1, 1]) { const k = e < 0 ? 5 : 2; for (let i = 0; i < k; i++) tent(p.at(e * (g + 4 + (i % 2) * 5), -8 + i * 4 + r(), r() * .6 + (e < 0 ? 0 : PI)), { w: 2.2, d: 1.6, h: 2.2, seed: i, c: i % 2 ? T.khaki : mx(MC.canvas, MC.rust, .3) }); flag(p.at(e * (g + 1.5), 2.4), 6, MC.hazard); }
  if (L < 2) { /* 夜里远远看得见的一点火光 */ const f = p.f(); f.mat('lamp', 'concrete', mx(MC.hazard, MC.canvas, .4), { lit: .8 }); f.box(-g - 7, .3, 5, .9, 1.6, .9); return; } fire(p.at(-g - 7, 5), true, true, 5); laundry(p.at(-g - 8, -10.5), 6, 2); { const f = p.f(); for (let i = 0; i < 3; i++) oil(f, -g - 11, -4 + i * .8, mx(MC.vaultBlue, MC.rust, .4), i + 1); } if (L > 2) { crowd(m, 7, r, () => [-g - 3 - r() * 9, .3, -8 + r() * 15]); crowd(m, 2, r, () => { const s = (r() * 1.4 - .7) * g; return [s, Yy(s) + .05, 0]; }); }
}
reg('d_span', span); reg('d_car', car); reg('d_convoy', convoy); reg('d_camp', camp);
