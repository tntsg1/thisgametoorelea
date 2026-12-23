// 节肢动物：一节一节的步足、背甲片、复眼、触角，剖开是背血管、消化管、腹神经索和贴着壳的肌肉。蚂蚁、蜘蛛、蝎、虾、蟹、蛾共用。
import { TAU, add, clamp, lerp, mul, noise3, norm, sub, type B, type V3 } from './geo.ts';
import { Field, eye, fbm, fur, spike, type Shape, type Spot } from './sdf.ts';
import { blob, flesh } from './anatomy.ts';
import { limb } from './bones.ts';
import type { Model } from './skin.ts';

export const BUG: Model['mats'] = { bug: ['ceramic', { color: '#0d0f13', rough: .10, chip: 0, dust: 0, hide: [.010, .5, .35, 0] }], memb: ['skin', { color: '#8a6a50', rough: .42, chip: 0, dust: .1, sheen: '' }], bristle: ['cloth', { color: '#5b4632', double: true, dust: 0 }], hemo: ['skin', { color: '#8d5b86', rough: .26, whole: true, dust: 0 }], nerve: ['skin', { color: '#d9c9a0', rough: .36, whole: true, dust: 0 }], fatb: ['skin', { color: '#cfae62', rough: .34, whole: true, dust: 0 }] };
const ss = (a: number, c: number, x: number) => { const t = clamp((x - a) / (c - a)); return t * t * (3 - 2 * t); };

/** 一节节错开的环：沿 a→a+d·L 分 n 节，每节后缘翘起 h。给 Field.skin 用 */
export const bands = (a: V3, d: V3, L: number, n: number, h: number) => { const w = norm(d); return (x: number, y: number, z: number) => { const u = ((x - a[0]) * w[0] + (y - a[1]) * w[1] + (z - a[2]) * w[2]) / L * n; if (u < 0 || u > n) return 0; const s = u - Math.floor(u); return h * (s < .9 ? s * 1.1 - .5 : (1 - s) * 10 * .99 - .5); }; };
/** 椭球面上的一片甲：u 沿 z 轴 0–1，v 绕一圈（0 为正上方，正数往 +x） */
export const shieldAt = (c: V3, r: V3, d: V3 = [0, 0, 1]) => { const w = norm(d), v0 = norm([0 - w[1] * w[0], 1 - w[1] * w[1], 0 - w[1] * w[2]]), u0: V3 = [v0[1] * w[2] - v0[2] * w[1], v0[2] * w[0] - v0[0] * w[2], v0[0] * w[1] - v0[1] * w[0]]; return (u: number, v: number): V3 => { const p = (u - .5) * Math.PI, a = v * TAU, x = Math.sin(a) * Math.cos(p) * r[0], y = Math.cos(a) * Math.cos(p) * r[1], z = Math.sin(p) * r[2]; return [0, 1, 2].map(i => c[i]! + u0[i]! * x + v0[i]! * y + w[i]! * z) as V3; }; };
export interface LegO { /** 关节膜材质 */ memb?: string; /** 胫节上的刺 */ spines?: number; sl?: number; /** 末端爪 */ claw?: number; seg?: number; /** 压扁 */ flat?: number }
/** 一条步足：P 是各关节，r 是各节粗细。每节中段鼓、两端收，关节处露出软膜 */
export const bugleg = (b: B, P: V3[], r: number[], mat: string, o: LegO = {}) => {
  for (let i = 0; i < P.length - 1; i++) { const a = P[i]!, c = P[i + 1]!, k = r[i]!, e = r[i + 1] ?? k * .4, d = sub(c, a), L = Math.hypot(...d); b.m(mat).tube([a, lerp(a, c, .22), lerp(a, c, .62), c], t => k * (.56 + .46 * Math.sin(Math.PI * Math.min(1, t * 1.25 + .10)) ** .8) * (1 - t * .30) + (t > .90 ? e * .30 * (t - .90) * 10 : 0), { n: 14, seg: o.seg ?? 14 }); if (i) b.m(o.memb ?? 'memb').ball(a, k * .70, 12);
    if (o.spines && i >= P.length - 3) { const U = limb(a, c, [0, 1, .2]), n = o.spines; b.m(mat); for (let j = 0; j < n; j++) for (const s of [1, -1]) { const t = .22 + .68 * j / n, l = (o.sl ?? 1.2) * k, q = U(t, s * k * .55, -k * .35); spike(b, [q, add(add(q, norm(d), l * .45), sub(U(t, s * k * 2, -k), U(t, 0, 0)), .25 * l / k), add(add(q, norm(d), l * 1.0), sub(U(t, s * k * 2, -k), U(t, 0, 0)), .34 * l / k)], k * .13, { n: 5, seg: 6 }); } } void L; }
  const e = P[P.length - 1]!, d = norm(sub(e, P[P.length - 2]!)), q = r[r.length - 1]! * (o.claw ?? 1); if (o.claw !== 0) for (const s of [1, -1]) spike(b.m(mat), [e, add(add(e, d, q * .9), [s * q * .7, q * .25, 0]), add(add(e, d, q * 1.7), [s * q * 1.0, -q * .35, 0])], q * .34, { n: 7, seg: 7 });
};
/** 丝状触角：n 节小珠 */
export const antenna = (b: B, P: V3[], r: number, n: number, mat: string) => { b.m(mat).tube(P, t => r * (1 - t * .55) * (.80 + .24 * Math.abs(Math.sin(t * n * Math.PI))), { n: n * 4, seg: 9 }); };
/** 复眼 */
export const compound = (b: B, c: V3, r: V3 | number, d: V3 = [0, 0, 1], mat = 'bug') => { b.m(mat); blob(b, c, r, { d, seg: 28 }); };
export interface Inside { /** 身体中线，头 → 尾 */ axis: V3[]; /** 各处半径 */ R: number[]; h: number; n?: number; skin: number; cav: [V3, V3][]; brain: V3; br: number; tone?: V3; fat?: number; /** 消化管粗细 */ gut?: number; glands?: [V3, V3][]; lo?: V3; hi?: V3 }
/** 剖开的样子：壳里贴着肌肉，背血管、消化管、腹神经索各走一条 */
export const bugInside = (b: B, f: Field, o: Inside) => {
  const n = o.axis.length, at = (t: number) => { const q = t * (n - 1), i = Math.min(n - 2, Math.floor(q)); return { p: lerp(o.axis[i]!, o.axis[i + 1]!, q - i), r: o.R[i]! + (o.R[i + 1]! - o.R[i]!) * (q - i) }; }, line = (t0: number, t1: number, y: number, x = 0) => Array.from({ length: 11 }, (_, i) => { const { p, r } = at(t0 + (t1 - t0) * i / 10); return add(p, [x * r, y * r, 0]); }), M = Math.max(...o.R);
  b.m('hemo').tube(line(.16, .97, .60), t => M * (.085 + .030 * Math.sin(t * 46)) * (1 - t * .2), { n: 70, seg: 12 }); b.m('stom').tube(line(.04, .98, .04), t => M * (o.gut ?? .20) * (.42 + .75 * Math.exp(-(((t - .66) / .16) ** 2)) + .35 * Math.exp(-(((t - .40) / .08) ** 2))), { n: 60, seg: 16 }); b.m('nerve').tube(line(.03, .95, -.52), t => M * (.030 + .034 * Math.max(0, Math.sin(t * 44)) ** 3), { n: 90, seg: 10 }); blob(b.m('nerve'), o.brain, [o.br * 1.3, o.br * .8, o.br], { seg: 24, disp: q => 1 - .22 * Math.exp(-q[0] * q[0] * 40) * Math.max(0, q[1]) });
  b.m('gut').tube(Array.from({ length: 26 }, (_, i) => { const t = .70 + i / 25 * .18, { p, r } = at(t); return add(p, [Math.sin(i * 1.7) * r * .34, Math.cos(i * 1.7) * r * .26 - r * .10, 0]); }), M * .036, { n: 130, seg: 8 }); for (const [c, r] of o.glands ?? []) blob(b.m('fatb'), c, r, { seg: 20, disp: q => 1 + .12 * noise3(q[0] * 5, q[1] * 5, q[2] * 5) });
  flesh(b, f, { h: o.h, n: o.n ?? 22000, skin: o.skin, fat: o.fat ?? o.skin * .6, tone: o.tone ?? [.62, .40, .30], cav: g => { for (const [c, r] of o.cav) g.e(c, r, M * .10, [0, 0, 1], [0, 1, 0], true); g.e(o.brain, [o.br * 1.6, o.br * 1.1, o.br * 1.3], .004, [0, 0, 1], [0, 1, 0], true); }, grain: .22 / M, lo: o.lo, hi: o.hi });
};
/** 甲壳的明暗：缝里暗，斑驳 */
export const chitin = (o: { k?: number; mott?: number; f?: number; tint?: (p: V3) => V3 } = {}) => (s: Spot): V3 => { const F = o.f ?? 6, v = (o.k ?? 1) * (.26 + .86 * s.open) * (1 - (o.mott ?? .3) + (o.mott ?? .3) * 2 * (.5 + fbm(s.p[0] * F, s.p[1] * F, s.p[2] * F, 3))), t = o.tint?.(s.p) ?? [1, 1, 1]; return [v * t[0], v * t[1], v * t[2]]; };

/** 毛蜘蛛：头胸部、腹部、八条腿、螯肢和触肢，八只眼 */
export const spider = (b: B, o: { s: number; body: string; hair: string; eye: string; n: number }) => {
  const s = o.s, P = (x: number, y: number, z: number): V3 => [x * s, y * s, z * s], f = new Field(), Y = .46; f.e(P(0, Y, .18), P(.20, .125, .25), .04 * s).e(P(0, Y + .07, .30), P(.11, .09, .13), .05 * s).e(P(0, Y + .08, -.40), P(.29, .25, .38), .05 * s, [0, -.12, 1]).c(P(0, Y, -.04), P(0, Y + .02, -.12), .055 * s, .05 * s, .03 * s);
  f.both(() => { f.t([P(.060, Y + .03, .40), P(.075, Y - .02, .52), P(.070, Y - .13, .54)], [.062, .070, .045].map(v => v * s), .012 * s).t([P(.10, Y - .04, .34), P(.19, Y + .03, .50), P(.20, Y - .02, .64), P(.17, Y - .16, .70)], [.034, .038, .032, .030].map(v => v * s), .015 * s).e(P(.05, Y - .10, -.74), P(.03, .03, .06), .02 * s); });
  for (const q of [1, -1]) for (let i = 0; i < 4; i++) { const a = [.55, 1.15, 1.85, 2.50][i]! + q * .06 * (i % 2 ? 1 : -1), dx = Math.sin(a) * q, dz = Math.cos(a), L = [1.12, 1.0, .98, 1.16][i]!, u = (r: number, y: number) => P(dx * r * L, y, .16 + dz * r * L), J = [u(.13, Y - .03), u(.28, Y + .02), u(.52, Y + .34 - i % 2 * .03), u(.66, Y + .26), u(.92, .20), u(1.12, .02)]; f.t([J[0]!, J[1]!], [.050 * s, .046 * s], .02 * s).t([J[1]!, lerp(J[1]!, J[2]!, .5), J[2]!], [.044, .052, .040].map(v => v * s), .010 * s).t([J[2]!, J[3]!], [.040 * s, .038 * s], .010 * s).t([J[3]!, lerp(J[3]!, J[4]!, .4), J[4]!], [.036, .040, .026].map(v => v * s), .010 * s).t([J[4]!, J[5]!], [.026 * s, .016 * s], .010 * s); }
  f.amp = .010 * s; f.skin = (x, y, z) => (z / s < .02 ? 0 : -.006 * s * Math.exp(-((Math.abs(Math.sin(Math.atan2(x, z / s * s - .16 * s) * 4)) / .16) ** 2)) * ss(.24, .1, Math.hypot(x / s, z / s - .16))) + fbm(x * 14 / s, y * 14 / s, z * 14 / s, 2) * .006 * s;
  const mark = (p: V3) => { const x = Math.abs(p[0] / s), z = p[2] / s; return z < -.08 ? ss(.035, .02, Math.abs(x - .06 - .05 * Math.abs(Math.sin(z * 17)))) : 0; }, g: Shape = f.mesh(.0150 * s, { ao: .10 * s, paint: q => { const c = chitin({ f: 6 / s, mott: .25 })(q), m = mark(q.p); q.alt = m * .9; return mul(c, 1 + m * .6); } }); b.m(o.body).raw(g);
  b.m(o.hair); fur(b, g, o.n, { dir: (p, n) => [n[0] * .5, -.25, n[2] * .4 - .5], len: p => p[1] < .04 * s ? 0 : (p[2] < -.10 * s ? .055 : .034) * s, w: .0050 * s, lift: .85, col: p => 1 + 1.4 * mark(p) }); b.m(o.eye); for (const [x, y, z, r] of [[.030, .150, .385, .023], [.075, .135, .362, .017], [.040, .180, .325, .015], [.088, .165, .300, .014]] as const) b.both(() => b.ball(P(x, Y + y - .02, z), r * s, 14)); b.m('claw').both(() => spike(b, [P(.068, Y - .15, .545), P(.060, Y - .22, .55), P(.035, Y - .28, .50)], .022 * s, { n: 12, seg: 10 }));
};
export { eye, ss };
