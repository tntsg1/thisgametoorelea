// 礼仪装饰：贴着曲面走的浮雕卷草、滚边、叠羽、放射光芒、宝石座。黄金动力装甲用，别的礼器也能用。
import { B, TAU, add, clamp, cross, curve, lerp, mul, norm, sub, type P2, type V3 } from './geo.ts';
import type { Shell } from './suit.ts';

type Map2 = (u: number, v: number) => V3;
export type UV = [number, number];
/** 曲面在 (u, v) 处朝外的法线 */
export const nrm = (S: Shell, u: number, v: number): V3 => { const e = 2e-3; return mul(norm(cross(sub(S(u, v + e), S(u, v - e)), sub(S(u + e, v), S(u - e, v)))), S.sd); };
/** 任意曲面加上朝向，out 是内侧的一个点 */
export const shellOf = (f: Map2, inside: V3): Shell => { const S = ((u: number, v: number) => f(u, v)) as Shell; S.sd = 1; S.axis = [0, -1, 0]; const n = nrm(S, .5, .5), d = sub(S(.5, .5), inside); S.sd = n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 0 ? 1 : -1; return S; };
/** 以 (u0, v0) 为原点、单位为米的局部平面：x 沿 v 增大方向，y 沿 u 减小方向（向上） */
export const flat = (S: Shell, u0: number, v0: number): ((x: number, y: number, h?: number) => V3) => { const e = 4e-3, L = (a: V3, c: V3) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) / (2 * e), ku = L(S(u0 + e, v0), S(u0 - e, v0)), kv = L(S(u0, v0 + e), S(u0, v0 - e)); return (x, y, h = 0) => { const u = u0 - y / ku, v = v0 + x / kv; return h ? add(S(u, v), nrm(S, u, v), h) : S(u, v); }; };
/** 浮雕线：贴着曲面的扁圆条 */
const strip = (b: B, p: V3[], r: number | ((t: number) => number), n: number) => b.tube(p, r, { n, seg: 4, smooth: false, round: false });
/** 卷涡：从 (0, 0) 沿 +y 起，向一侧卷起来。w 是卷涡直径，side 决定卷向哪侧 */
const volute = (w: number, side: number, turns = 1.35): P2[] => { const n = Math.ceil(turns * 11), R = w / 2; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = Math.PI - t * turns * TAU, r = R * (1 - .80 * t); return [side * (R + Math.cos(a) * r), Math.sin(a) * r * 1.02 * (t < .02 ? 1 : 1)] as P2; }); };
/** 卷草带：主茎左右摆动，每个弯里填一个卷涡、两片叶、一颗珠。从 (u0,v) 到 (u1,v)，w 是带宽（米） */
export const arab = (b: B, S: Shell, a: UV, c: UV, w: number, n: number, r: number, o: { lift?: number; flip?: number } = {}) => {
  const P = (t: number): UV => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], M = n * 9, h = o.lift ?? 0, L = (p: UV, q: UV) => { const x = S(...p), y = S(...q); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }; let len = 0; for (let i = 0; i < 20; i++) len += L(P(i / 20), P((i + 1) / 20)); const cell = len / n, sg = o.flip ?? 1;
  // 带的局部坐标：s 沿带、x 横向，单位米
  const at = (s: number, x: number, k = 0): V3 => { const t = clamp(s / len, -.02, 1.02), [u, v] = P(t), e = 3e-3, p = S(u, v), q = P(t + e), d = norm(sub(S(...q), p)), m = nrm(S, u, v), side = norm(cross(d, m)), du = (S(u + e, v)), dv = S(u, v + e), g = (z: V3) => [z[0] - p[0], z[1] - p[1], z[2] - p[2]] as V3, dot3 = (i: V3, j: V3) => i[0] * j[0] + i[1] * j[1] + i[2] * j[2], U = g(du), V = g(dv), uu = dot3(U, U), vv = dot3(V, V), uv = dot3(U, V), su = dot3(side, U) * x, sv = dot3(side, V) * x, D = uu * vv - uv * uv || 1e-12, uu2 = (su * vv - sv * uv) / D * e, vv2 = (sv * uu - su * uv) / D * e, z = S(u + uu2, v + vv2); return add(z, nrm(S, u + uu2, v + vv2), h + k); };
  const amp = w * .30; strip(b, Array.from({ length: M + 1 }, (_, i) => { const s = i / M * len; return at(s, sg * amp * Math.sin(s / cell * Math.PI)); }), t => r * (.75 + .35 * Math.sin(t * Math.PI)), M);
  for (let i = 0; i < n; i++) { const s0 = (i + .5) * cell, sd = sg * (i % 2 ? 1 : -1), D = Math.min(cell * .80, w * .66); const q = volute(D, 1), base = s0 - D * .5; strip(b, q.map(([x, y]) => at(base + x, -sd * amp * .55 + sd * (y + D * .12), 0)), t => r * (.95 - .35 * t), q.length); const e = q[q.length - 1]; b.ball(at(base + e[0], -sd * amp * .55 + sd * (e[1] + D * .12), r * .3), r * 1.7, 6);
    for (const k of [-.30, .34]) { const x0 = s0 + k * cell, y0 = sg * amp * Math.sin(x0 / cell * Math.PI), z = sd * -1; leaf(b, at(x0, y0), at(x0 + cell * .10, y0 + z * w * .20), at(x0 + cell * .30, y0 + z * w * .26), r * 2.1); } }
};
/** 一片小叶：中间粗两头尖 */
export const leaf = (b: B, a: V3, m: V3, c: V3, r: number) => { b.tube([a, m, c], t => Math.max(1e-4, r * Math.sin(Math.PI * clamp(t * .92 + .05)) ** .8), { n: 5, seg: 4 }); };
/** 滚边：沿曲面等 u 线（或等 v 线）的圆条 */
export const bead = (b: B, S: Shell, p: UV[], r: number, o: { lift?: number; n?: number; rope?: number } = {}) => { const N = o.n ?? 28, Q: V3[] = []; for (let i = 0; i <= N; i++) { const t = i / N * (p.length - 1), j = Math.min(p.length - 2, Math.floor(t)), u = p[j][0] + (p[j + 1][0] - p[j][0]) * (t - j), v = p[j][1] + (p[j + 1][1] - p[j][1]) * (t - j); Q.push(add(S(u, v), nrm(S, u, v), o.lift ?? 0)); } b.tube(Q, r, { n: N, seg: 6, smooth: false }); if (o.rope) { for (let i = 0; i < o.rope; i++) { const k = (i + .5) / o.rope * N, j = Math.min(N - 1, Math.floor(k)); { const c = lerp(Q[j], Q[j + 1], k - j), d = norm(sub(Q[j + 1], Q[j])), w = Math.abs(d[1]) > .9 ? [1, 0, 0] as V3 : [0, 1, 0] as V3, x = norm(cross(d, w)), y = cross(x, d), R = r * 1.55; b.hull([add(c, d, R), add(c, d, -R), add(c, x, R), add(c, x, -R), add(c, y, R), add(c, y, -R)]); }; } } };
/** 一片羽：根部宽、尖端收，中间有羽轴，两侧微微翘起。从 (u0,v) 指向 (u1,v1) */
export const feather = (b: B, S: Shell, u0: number, u1: number, v: number, w: number, o: { lift: number; h: number; sway?: number; quill?: string; mat?: string }) => {
  const s = [-1, -.96, -.5, 0, .5, .96, 1], hh = [0, .55, .80, 1, .80, .55, 0], N = 9, P: V3[][] = []; for (let i = 0; i <= N; i++) { const t = i / N, k = t < .62 ? .90 + .10 * Math.sin(t / .62 * Math.PI) : Math.sqrt(Math.max(0, 1 - ((t - .62) / .38) ** 2.2)), u = u0 + (u1 - u0) * t, c = v + (o.sway ?? 0) * t * t, lf = o.lift * (.25 + .75 * t); P.push(s.map((q, j) => { const x = c + q * w * Math.max(k, .02); return add(S(u, x), nrm(S, u, x), (lf + o.h * hh[j]) * (j === 0 || j === 6 ? 0 : 1) + (j === 0 || j === 6 ? -.002 : 0)); })); }
  const a = P[4], n = nrm(S, (u0 + u1) / 2, v), x = sub(P[5][3], a[3]), y = sub(a[4], a[3]), f = cross(x, y); b.grid(P, { flip: f[0] * n[0] + f[1] * n[1] + f[2] * n[2] > 0, crease: 35 }); if (o.quill) { b.m(o.quill); b.tube(Array.from({ length: 5 }, (_, i) => { const t = .04 + i / 4 * .82, u = u0 + (u1 - u0) * t, c = v + (o.sway ?? 0) * t * t; return add(S(u, c), nrm(S, u, c), o.lift * (.25 + .75 * t) + o.h * 1.05); }), t => .0022 * (1 - t * .6), { n: 5, seg: 4 }); b.m(o.mat ?? 'au'); }
};
/** 宝石座：金圈、爪、打磨成弧面的宝石。朝 +z */
export const gem = (b: B, r: number, mat: string, set: string) => { b.m(set).lathe([[r * .94, -r * .2], [r * 1.34, -r * .2, r * .06], [r * 1.30, r * .22, r * .08], [r * 1.04, r * .34, r * .05], [r * .94, r * .22]], { dir: [0, 0, 1], loop: true, seg: r > .02 ? 30 : 16 }); if (r > .010) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.ball([Math.cos(a) * r * 1.20, Math.sin(a) * r * 1.20, r * .24], r * .13, 6); } b.m(mat).lathe([[0, r * .74], [r * .45, r * .64], [r * .78, r * .40], [r * .97, r * .04], [r * .97, -r * .1]], { dir: [0, 0, 1], seg: r > .02 ? 30 : 14 }); };
/** 光芒：以原点为心的一圈尖芒，长短相间，朝 +z 鼓。a0–a1 从正上方顺时针量 */
export const rays = (b: B, r0: number, r1: number, r2: number, n: number, w: number, h: number, a0 = 0, a1 = TAU) => { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (a1 - a0 > 6.28 ? i / n : i / (n - 1)), R = i % 2 ? r2 : r1, k = w * (i % 2 ? .72 : 1), d = [Math.sin(a), Math.cos(a)], e = [d[1], -d[0]], p = (l: number, x: number, z: number): V3 => [d[0] * l + e[0] * x, d[1] * l + e[1] * x, z]; b.hull([p(r0, -k * .55, 0), p(r0, k * .55, 0), p(r0, 0, h), p(r0 + (R - r0) * .30, -k, 0), p(r0 + (R - r0) * .30, k, 0), p(r0 + (R - r0) * .30, 0, h * 1.25), p(R, 0, 0), p(r0 + (R - r0) * .3, 0, -h * .5), p(r0, 0, -h * .5)], .0006); } };
/** 把一条平面图案贴到曲面上 */
export const onto = (b: B, S: Shell, u0: number, v0: number, pts: P2[], r: number | ((t: number) => number), o: { lift?: number; n?: number; smooth?: boolean } = {}) => { const F = flat(S, u0, v0), C = o.smooth === false ? pts.map(p => [p[0], p[1], 0] as V3) : curve(pts.map(p => [p[0], p[1], 0] as V3), o.n ?? pts.length * 4); strip(b, C.map(p => F(p[0], p[1], o.lift ?? 0)), r, C.length - 1); };
export { volute };
