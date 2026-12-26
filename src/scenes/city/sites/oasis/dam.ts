// 河堤：战前人联造的环形合金大坝，落霞的绿洲全靠它（431、432、450、491）。半径十公里，高约一百米，堤顶能走人、架炮；墙根有牛腰粗的水管，出水口接着水渠；有能开坦克的门。
// 原文没写的都是推测：堤顶宽五十七米，外面的肋板、里面半腰的检修廊、梯子、龙门吊、门洞的大小。
// 坐标：每段一个构件，s 沿堤（角度增加的方向），t 朝圈里；半径方向的偏移 o 往外为正，高度 h 从堤脚的地面算起。地面是一个很缓的斜面，堤顶跟着它走。
import type { Era } from '../../kit.ts';
import { MC, T, mx } from '../honghe/lib.ts';
import { Pen, Site as Lay } from '../../north/kit.ts';
import type { P } from '../../poly.ts';

const { PI, cos, sin, hypot, round } = Math;
export const R = 10000, H = 100, /** 一圈几段 */ N = 240, STEP = PI * 2 / N, /** 门洞半宽、高 */ GW = 15, GH = 24;
export interface Dam { /** 堤脚的地面海拔：一个平缓的斜面 */ plane(x: number, z: number): number; /** 城门在第几段 */ gates: number[]; /** 每隔几段一处出水口，默认 10 */ spouts?: number }
/** 方位角（弧度，正东起，往南为正）落在第几段，段的中心正对 k·STEP */ export const segOf = (a: number) => (round(a / STEP) % N + N) % N;
export const angOf = (k: number) => k * STEP;
export const polar = (a: number, r: number): P => [cos(a) * r, sin(a) * r];
/** 第 k 段是不是出水口 */ export const isSpout = (d: Dam, k: number) => k % (d.spouts ?? 10) === 5 && !d.gates.some(g => Math.min(Math.abs(g - k), N - Math.abs(g - k)) < 2);

// 断面：从外堤脚往上，过堤顶，下到里堤脚。[o, h]
export const FULL: P[] = [[46, -16], [41, 5], [32, 62], [28.5, 63.5], [27.5, 90], [31, 94], [31, 101.5], [29.4, 101.5], [29.4, H], [-29.4, H], [-29.4, 101.5], [-31, 101.5], [-31, 94], [-27.5, 90], [-28.5, 57], [-38, 55.6], [-38, 53.4], [-31, 50], [-41, 5], [-46, -16]];
const FAR: P[] = [[46, -16], [31, 64], [30, 101], [-30, 101], [-30, 56], [-37, 55], [-46, -16]];
export const ALLOY = mx(MC.alloy, MC.graphite, .16, .96), DARK = mx(MC.alloy, MC.graphite, .55, .9), DECK = mx(MC.concrete, MC.sand, .3, .95), PIPE = mx(MC.alloy, MC.rust, .32, .85), SEAM = mx(MC.graphite, MC.alloy, .25, .8), DUST = mx(MC.alloy, MC.sand, .55, 1.02);

/** 把断面裁到 h0 以上（门洞顶上那一块） */
function above(p: P[], h0: number): P[] { const o: P[] = []; p.forEach((q, i) => { const a = p[i - 1]; if (a && (a[1] < h0) !== (q[1] < h0)) { const k = (h0 - a[1]) / (q[1] - a[1]); o.push([a[0] + (q[0] - a[0]) * k, h0]); } if (q[1] >= h0) o.push(q); }); return o; }
/** 断面在高度 h 处的里外两个偏移 */
const sides = (h: number): [number, number] => { const p = above(FULL, h); return [p[0][0], p[p.length - 1][0]]; };

function segment(p: Pen, d: Dam, k: number, gate: boolean) {
  const m = p.f(), lod = p.lod, a0 = angOf(k), half = STEP / 2, base = p.y, pos = (g: number, o: number, h: number): number[] => { const r = R + o, w = polar(a0 + g, r); return [r * sin(g), d.plane(w[0], w[1]) - base + h, R - r * cos(g)]; };
  const strip = (prof: P[], g0: number, g1: number) => {
    let v = 0; const gm = (g0 + g1) / 2, u0 = g0 / STEP * 259.2, u1 = g1 / STEP * 259.2; for (let i = 1; i < prof.length; i++) {
      const [o0, h0] = prof[i - 1], [o1, h1] = prof[i], L = hypot(o1 - o0, h1 - h0), no = (h1 - h0) / L, ny = -(o1 - o0) / L, deck = ny > .7, low = Math.max(h0, h1) < 8;
      m.mat(deck ? 'plain' : 'armor', deck ? 'concrete_worn' : 'concrete_panel', deck ? DECK : low ? DUST : L < 5 ? DARK : ALLOY, { seed: 31, wear: deck ? .75 : low ? .7 : .42, soot: low ? .1 : .04 });
      m.quad([pos(g0, o0, h0), pos(g1, o0, h0), pos(g1, o1, h1), pos(g0, o1, h1)], [no * sin(gm), ny, -no * cos(gm)], [[u0, v], [u1, v], [u1, v + L], [u0, v + L]], [h0 < 0 ? .85 : .95, h0 < 0 ? .85 : .95, 1, 1]); v += L;
    }
  };
  const gw = GW / R, prof = lod < 1 ? FAR : FULL, n = lod < 1 ? 2 : 6;
  if (gate) { const c = [-half, -half * .6, -half * .28, -gw, gw, half * .28, half * .6, half]; for (let i = 1; i < c.length; i++) strip(i === 4 ? above(prof, GH) : prof, c[i - 1], c[i]); portal(p, pos, lod); }
  else for (let i = 0; i < n; i++) strip(prof, -half + STEP * i / n, -half + STEP * (i + 1) / n);
  if (lod < 1) return;
  // 外面的肋板：从堤脚到三分之二高，越往上越薄
  const fin = (g: number, w: number) => { const q = w / R; m.mat('metal', 'concrete_panel', DARK, { seed: 12, wear: .5 }); const A = [pos(g - q, 52, -16), pos(g + q, 52, -16), pos(g + q * .6, 33.5, 66), pos(g - q * .6, 33.5, 66)], B = [pos(g - q, 40, -16), pos(g + q, 40, -16), pos(g + q * .6, 28, 70), pos(g - q * .6, 28, 70)], c = cos(g), s = sin(g); m.quad(A, [s * .97, .23, -c * .97], [[0, 0], [w * 2, 0], [w * 1.6, 84], [w * .4, 84]], [.7, .7, 1, 1]); m.quad([A[0], A[3], B[3], B[0]], [-c, 0, -s], [[0, 0], [0, 84], [6, 84], [12, 0]], .85); m.quad([A[1], A[2], B[2], B[1]], [c, 0, s], [[0, 0], [0, 84], [6, 84], [12, 0]], .85); m.quad([A[3], A[2], B[2], B[3]], [0, 1, 0], [[0, 0], [w, 0], [w, 5], [0, 5]]); };
  for (let i = 0; i < 6; i++) { const g = -half + STEP * (i + .5) / 6; if (!gate || Math.abs(g) * R > 34) fin(g, 3.2); }
  // 里坡：竖肋、每段一组从墙根爬到检修廊底下的大管子，管子中间有箍
  const inner = (g: number, h: number) => { const f = (h - 5) / 45; return pos(g, -41 + 10 * f - 1.5, h); };
  for (let i = 0; i < 6; i++) { const g = -half + STEP * i / 6; if (gate && Math.abs(g) * R < 34) continue; m.mat('metal', 'concrete_panel', DARK, { seed: 12, wear: .5 }); const c = cos(g), s = sin(g), w = 1.1 / R, A = [pos(g - w, -44.5, 0), pos(g + w, -44.5, 0), pos(g + w, -36, 53.2), pos(g - w, -36, 53.2)], B = [pos(g - w, -41, 0), pos(g + w, -41, 0), pos(g + w, -30.5, 53.2), pos(g - w, -30.5, 53.2)]; m.quad(A, [-s * .97, .2, c * .97], [[0, 0], [2.2, 0], [2.2, 53], [0, 53]], [.7, .7, 1, 1]); m.quad([A[0], A[3], B[3], B[0]], [-c, 0, -s], [[0, 0], [0, 53], [4, 53], [4, 0]], .85); m.quad([A[1], A[2], B[2], B[1]], [c, 0, s], [[0, 0], [0, 53], [4, 53], [4, 0]], .85); const u = pos(g, -28.6, 56), v = pos(g, -28, 90); m.bar(u, v, 1.4, 1.2); }
  if (!gate) for (const e of [-1.7, 0, 1.7]) { const g = STEP * .25 + e / R; m.mat('metal', 'concrete', PIPE, { seed: 5, wear: .65 }); m.limb([pos(g, -47.8, 1), inner(g, 5), inner(g, 28), inner(g, 52.6)], [.62, .62, .62, .62], lod > 1 ? 12 : 6); if (lod > 1) { m.mat('metal', 'rust', T.iron, { wear: .8 }); for (let k = 0; k < 6; k++) m.limb([inner(g, 8 + k * 8), inner(g, 8.7 + k * 8)], [.78, .78], 12, true); } }
  // 里面墙根的三根水管，堤脚一路过去；到门口埋进地里
  const run = (o: number, h: number, r: number, g0: number, g1: number) => { const c = Math.max(2, round((g1 - g0) / STEP * 6)); m.mat('metal', 'concrete', PIPE, { seed: 5, wear: .7 }); m.limb(Array.from({ length: c + 1 }, (_, i) => pos(g0 + (g1 - g0) * i / c, o, h)), Array(c + 1).fill(r), lod > 1 ? 12 : 6); };
  for (const [g0, g1] of gate ? [[-half, -gw * 2], [gw * 2, half]] : [[-half, half]]) { run(-47, .75, .6, g0, g1); run(-48.6, .75, .6, g0, g1); run(-47.8, 2, .6, g0, g1); if (gate) for (const o of [-47, -48.6, -47.8]) { const g = Math.abs(g0) < Math.abs(g1) ? g0 : g1; m.limb([pos(g, o, o === -47.8 ? 2 : .75), pos(g * .97, o, .4), pos(g * .96, o, -2)], [.6, .6, .6], 8); } }
  if (lod < 2) return;
  // 近处：管托、检修廊的栏杆和门、上下的梯子、堤顶的护栏和轨道
  for (let i = 0; i < 24; i++) { const g = -half + STEP * (i + .5) / 24, q = pos(g, -47.8, -1), s = sin(g), c = cos(g); if (gate && Math.abs(g) < gw * 2.2) continue; m.mat('plain', 'concrete_worn', T.conc, { seed: 3, wear: .8 }); m.frameBox(q[0], q[1], q[2], c, s, .5, 1.5, 1.7); m.mat('metal', 'rust', T.iron, { wear: .8 }); for (const o of [-46.2, -49.4]) { const e = pos(g, o, .4); m.bar(e, [e[0], e[1] + 2.4, e[2]], .14); } const x = pos(g, -46.2, 2.8), y = pos(g, -49.4, 2.8); m.bar(x, y, .14); }
  const rail = (o: number, h: number, k: number) => { m.mat('metal', 'rust', T.steel, { wear: .6 }); for (const e of lod > 2 ? [.55, 1.1] : [1.1]) for (let i = 0; i < 6; i++) m.bar(pos(-half + STEP * i / 6, o, h + e), pos(-half + STEP * (i + 1) / 6, o, h + e), .07); for (let i = 0; i < k; i++) { const g = -half + STEP * (i + .5) / k, e = pos(g, o, h); m.bar(e, [e[0], e[1] + 1.1, e[2]], .07); } };
  rail(-37.6, 55.9, lod > 2 ? 96 : 48);
  for (let i = 0; i < 6; i++) { const g = -half + STEP * (i + .5) / 6, s = sin(g), c = cos(g), q = pos(g, -28.7, 56.6); /* 检修门：凹进去的钢门、门框、门上的雨檐 */ m.mat('metal', 'concrete_panel', SEAM, { seed: 9, wear: .5 }); m.frameBox(q[0], q[1], q[2], c, s, 1.9, 3.3, .35); m.mat('metal', 'concrete_panel', DARK, { seed: 21, wear: .6 }); const e = pos(g, -29.1, 56.6); m.frameBox(e[0], e[1], e[2], c, s, 1.35, 2.7, .12); const r = pos(g, -29.8, 60.1); m.frameBox(r[0], r[1], r[2], c, s, 2.4, .25, 1); }
  // 一架爬梯从堤脚到检修廊，一架从检修廊到堤顶，都带护圈
  const ladder = (g: number, o0: number, h0: number, o1: number, h1: number) => { const c = cos(g), s = sin(g), at = (f: number, e: number, w: number) => { const q = pos(g, o0 + (o1 - o0) * f + e, h0 + (h1 - h0) * f); return [q[0] + c * w, q[1], q[2] + s * w]; }; m.mat('metal', 'rust', T.steel, { wear: .7 }); for (const w of [-.32, .32]) m.bar(at(0, -.5, w), at(1, -.5, w), .09); if (lod > 2) { const n = round((h1 - h0) / .32); for (let i = 0; i <= n; i++) m.bar(at(i / n, -.5, -.32), at(i / n, -.5, .32), .035); } const n = Math.floor((h1 - h0) / 2.4); for (let i = 1; i <= n; i++) { const f = i / n, r = [[-.42, -.6], [-.42, -1.15], [0, -1.4], [.42, -1.15], [.42, -.6]].map(([w, e]) => at(f, e, w)); for (let j = 1; j < 5; j++) m.bar(r[j - 1], r[j], .05); } for (const [w, e] of [[-.42, -1.15], [0, -1.4], [.42, -1.15]]) m.bar(at(1 / n, e, w), at(1, e, w), .05); };
  ladder(half * .42, -42.6, 0, -31.4, 50); ladder(-half * .42, -28.6, 56, -27.8, 88);
  // 堤顶：龙门吊的两条钢轨、一排带盖的检修口
  m.mat('metal', 'rust', T.iron, { wear: .8 }); for (const o of [-22, 22]) for (let i = 0; i < 6; i++) m.bar(pos(-half + STEP * i / 6, o, H + .08), pos(-half + STEP * (i + 1) / 6, o, H + .08), .12, .16);
  for (let i = 0; i < 3; i++) { const q = pos(-half + STEP * (i + .5) / 3, 12, H); m.mat('metal', 'concrete_panel', DARK, { seed: 7, wear: .7 }); m.tube(q[0], q[1] - .2, q[2], 1.6, q[1] + .5, 1.6, 20); m.tube(q[0], q[1] + .5, q[2], 1.3, q[1] + .72, 1.1, 20); }
}
/** 门洞：墙里打通的方洞，外口一圈厚门框，两扇推拉合金门各收进墙里一半 */
function portal(p: Pen, pos: (g: number, o: number, h: number) => number[], lod: number) {
  const m = p.m, g = GW / R, [o1, i1] = sides(GH), ob = sides(0)[0], ib = sides(0)[1];
  m.mat('armor', 'concrete_panel', SEAM, { seed: 17, wear: .5 }); m.quad([pos(-g, ob, -.5), pos(-g, ib, -.5), pos(-g, i1, GH), pos(-g, o1, GH)], [1, 0, 0], [[0, 0], [82, 0], [78, GH], [4, GH]], [.6, .6, .5, .5]); m.quad([pos(g, ob, -.5), pos(g, ib, -.5), pos(g, i1, GH), pos(g, o1, GH)], [-1, 0, 0], [[0, 0], [82, 0], [78, GH], [4, GH]], [.6, .6, .5, .5]); m.quad([pos(-g, o1, GH), pos(g, o1, GH), pos(g, i1, GH), pos(-g, i1, GH)], [0, -1, 0], [[0, 0], [GW * 2, 0], [GW * 2, 74], [0, 74]], .45);
  m.mat('plain', 'concrete_worn', DECK, { seed: 2, wear: .8 }); m.quad([pos(-g, ob + 14, .06), pos(g, ob + 14, .06), pos(g, ib - 14, .06), pos(-g, ib - 14, .06)], [0, 1, 0], [[0, 0], [GW * 2, 0], [GW * 2, 108], [0, 108]], .9);
  if (lod < 1) return; const box = (s: number, o: number, a: number, b: number, h0: number, h1: number) => { const q = pos(s / R, o, 0); m.box(s, q[1] + h0, q[2], a, q[1] + h1, b, { bottom: true }); };
  for (const [o, q] of [[ob - 1, 1], [ib + 1, -1]] as const) { /* 门框 */ m.mat('metal', 'concrete_panel', DARK, { seed: 12, wear: .5 }); for (const s of [-1, 1]) box(s * (GW + 4), o + q * 2, 4, 7, -6, GH + 9); box(0, o + q * 2, GW, 7, GH, GH + 9); m.mat('metal', 'concrete_panel', ALLOY, { seed: 3, wear: .45 }); box(0, o + q * 6, GW + 10, 4.5, GH + 9, GH + 12); }
  /* 两扇门，开着一大半 */ m.mat('armor', 'concrete_panel', mx(DARK, MC.graphite, .3), { seed: 8, wear: .6 }); for (const s of [-1, 1]) box(s * (GW - 2.2), 6, 2.2, 1.6, 0, GH - .4); if (lod < 2) return; m.mat('metal', 'rust', T.iron, { wear: .8 }); for (const o of [4, 6, 8]) { const a = pos(-g, o, .1), b = pos(g, o, .1); m.bar(a, b, .22, .1); } for (const s of [-1, 1]) for (let i = 0; i < 5; i++) box(s * (GW - 2.2), 7.8, 2, .18, 3 + i * 4.4, 3.5 + i * 4.4);
}
/** 出水口：里外各一座水泥墩，三个大管口往下出水，接着水渠的头 */
function spout(p: Pen, q: number) {
  const m = p.f(), z = q * 6; m.mat('plain', 'concrete_worn', T.conc, { seed: 4, wear: .85, green: .2 }); m.box(0, -4, q * -1, 13, 9, 7); for (const s of [-13, 13]) m.box(s, -4, z + q * 9, 1.2, 3.4, 13); if (p.lod < 1) return; m.mat('metal', 'concrete', PIPE, { seed: 6, wear: .75 }); for (const s of [-7.5, 0, 7.5]) { m.limb([[s, 4.6, q * 2], [s, 4.6, q * 9.5]], [2, 2], p.lod > 1 ? 24 : 12); if (p.lod > 1) { m.limb([[s, 4.6, q * 9], [s, 4.6, q * 9.8]], [2.35, 2.35], 24); } }
  m.mat('plain', 'concrete', [.02, .025, .03]); for (const s of [-7.5, 0, 7.5]) m.poly(Array.from({ length: 20 }, (_, i) => { const a = i / 20 * PI * 2 * -q; return [s + cos(a) * 1.85, 4.6 + sin(a) * 1.85, q * 9.7]; }), [0, 0, q]); if (p.lod < 2) return;
  /* 每根管上一只闸阀、一个手轮，墩顶有栏杆 */ m.mat('metal', 'rust', T.red, { wear: .7 }); for (const s of [-7.5, 0, 7.5]) { m.tube(s, 9, 0, .5, 11, .4, 12); m.limb(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * PI * 2; return [s + cos(a) * 1.1, 11.2, sin(a) * 1.1]; }), Array(17).fill(.07), 6); for (let i = 0; i < 3; i++) m.bar([s + cos(i * 2.09) * 1.1, 11.2, sin(i * 2.09) * 1.1], [s, 11.2, 0], .07); }
  m.mat('metal', 'rust', T.steel, { wear: .7 }); for (const t of [-6.6, 6.6]) { m.bar([-12.6, 10.1, q * -1 + t], [12.6, 10.1, q * -1 + t], .07); for (let i = 0; i < 9; i++) m.bar([-12.6 + i * 3.15, 9, q * -1 + t], [-12.6 + i * 3.15, 10.1, q * -1 + t], .07); }
}
/** 堤顶的龙门吊：检修用，锈在轨道上 */
function gantry(p: Pen) {
  const m = p.f(); m.mat('metal', 'rust', mx(MC.hazard, MC.rust, .62, .8), { seed: 15, wear: .9 }); for (const s of [-7, 7]) for (const t of [-22, 22]) { m.bar([s, .4, t], [s * .5, 21, t * .94], 1.1); } for (const s of [-3.4, 3.4]) m.bar([s, 22, -34], [s, 22, 30], 1.4, 2.4); for (const t of [-22, 22]) { m.bar([-8, .9, t], [8, .9, t], 1.3, 1.1); m.bar([-5.4, 9, t * .97], [5.4, 9, t * .97], .6); } if (p.lod < 1) return; m.box(0, 23.2, 6, 4.2, 26.4, 3.2, { bottom: true }); m.mat('plant', 'corrugated', mx(MC.alloy, MC.rust, .4), { seed: 3, wear: .8 }); m.box(-5.6, 15.4, 18, 1.5, 18.4, 1.8, { bottom: true }); if (p.lod < 2) return; m.mat('metal', 'rust', T.iron, { wear: .9 }); m.bar([0, 23, 6], [0, 9, 6], .12); m.box(0, 7.6, 6, .9, 9, .7, { bottom: true }); for (let i = 0; i < 14; i++) { const t = -32 + i * 4.6; m.bar([-3.4, 21.6, t], [3.4, 21.6, t + 2.3], .25); }
}
/** 把一整圈河堤放进场地 */
export function dam(e: Era, d: Dam, keep: (k: number) => boolean = () => true) {
  const S = new Lay(e, [0, 0]), gate = new Set(d.gates); for (let k = 0; k < N; k++) {
    if (!keep(k)) continue; const a = angOf(k), at = (o: number): P => polar(a, R + o), c = at(0), put = (q: P, da: number, r: number, min: number, h: number, f: (p: Pen) => void) => S.put(q[0], q[1], a + PI / 2 + da, r, min, p => f(new Pen(p.m, p.lf, p.lod, p.gy, p.x, p.z, p.a, d.plane(q[0], q[1]) + h)));
    put(c, 0, 142, 0, 0, p => segment(p, d, k, gate.has(k))); if (isSpout(d, k)) { put(at(-52), 0, 20, 1, 0, p => spout(p, 1)); put(at(52), 0, 20, 1, 0, p => spout(p, -1)); } if (k % 24 === 9) put(c, .02, 38, 1, H, gantry);
  }
}
