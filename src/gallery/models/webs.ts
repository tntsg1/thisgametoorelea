// 膜翼：臂骨、指骨之间绷着皮膜。噩梦装甲、蝠翼人、爆破者、狗蝠共用。
import { B, add, clamp, cross, curve, frame, lerp, mul, noise3, norm, sub, type V3 } from './geo.ts';
import type { Field } from './sdf.ts';

/** 翼骨：根、肘、腕、各指末端（从前缘到后缘）、后缘在身上的固定点。单位米 */
export interface WingBones { root: V3; elbow: V3; wrist: V3; tips: V3[]; anchor: V3; /** 指骨向外鼓的方向和量 */ bow?: V3 }
const bend = (a: V3, c: V3, w: V3, n: number): V3[] => { const m = add(lerp(a, c, .5), w, 1); return curve([a, add(lerp(a, c, .25), w, .72), m, add(lerp(a, c, .75), w, .70), c], n); };
/** 皮膜。返回膜的参数曲面，方便画血管和破口。mat 是正反两面的材质 */
export const web = (b: B, W: WingBones, o: { mat: string; t?: number; scallop?: number; sag?: number; /** 指骨之间一道道皱褶的深浅 */ fold?: number; nu?: number; nv?: number; tone?: V3; torn?: number; seed?: number; vein?: string; hole?: (s: number, t: number, k: number) => boolean }) => {
  const nu = o.nu ?? 20, nv = o.nv ?? 12, bow = W.bow ?? [0, 0, 0], ribs = W.tips.map(p => bend(W.wrist, p, bow, nu)), last = [...curve([W.wrist, lerp(W.wrist, W.elbow, .55), W.elbow, lerp(W.elbow, W.root, .6), W.anchor], nu)]; const L = [...ribs, last], sc = o.scallop ?? .18, sag = o.sag ?? .07, T = o.tone ?? [1, 1, 1], sd = o.seed ?? 0;
  const S = (k: number) => (s: number, t: number): V3 => { const A = L[k]!, C = L[k + 1]!, w = Math.sin(Math.PI * s), tt = clamp(t * (1 - sc * w * (.6 + .4 * t))) * nu, i = Math.min(nu - 1, Math.floor(tt)), f = tt - i, a = lerp(A[i]!, A[i + 1]!, f), c = lerp(C[i]!, C[i + 1]!, f), p = lerp(a, c, s), d = norm(cross(sub(A[nu]!, A[0]!), sub(C[nu]!, C[0]!))); return add(p, d, sag * w * Math.sin(Math.PI * Math.min(1, t * .82 + .06)) * (1 + .3 * noise3(s * 3, t * 4, k + sd)) + (o.fold ?? 0) * w * Math.sin(s * Math.PI * 7 + .8 * Math.sin(t * 5 + k)) * Math.sin(Math.PI * Math.min(1, t * .9 + .05))); };
  for (let k = 0; k < L.length - 1; k++) { const F = S(k), P: V3[][] = [], Q: V3[][] = [], th = o.t ?? .0022; for (let i = 0; i <= nu; i++) { const r: V3[] = [], q: V3[] = []; for (let j = 0; j <= nv; j++) { const s = j / nv, t = .02 + .98 * i / nu, e = .004, n = norm(cross(sub(F(s, Math.min(1, t + e)), F(s, t - e)), sub(F(Math.min(1, s + e), t), F(Math.max(0, s - e), t)))), p = F(s, t), rag = i === nu && o.torn ? o.torn * (noise3(s * 22, k * 3.1, sd) + .5 * noise3(s * 60, k, sd)) : 0, z = rag ? lerp(p, F(s, .9), clamp(rag)) : p; r.push(add(z, n, th / 2)); q.push(add(z, n, -th / 2)); } P.push(r); Q.push(q); }
    const col = (p: V3): V3 => { const g = .74 + .34 * noise3(p[0] * 9, p[1] * 9, p[2] * 9 + sd) + .16 * noise3(p[0] * 40, p[1] * 40, p[2] * 40); return mul(T, g); }; b.m(o.mat); b.grid(P, { crease: 80, flip: true, c: p => col(p) }); b.grid(Q, { crease: 80, c: p => col(p) }); b.grid([P[nu]!, Q[nu]!], { crease: 20, flip: true });
    if (o.vein) { b.m(o.vein); for (let v = 0; v < 4; v++) { const s0 = (v + .7) / 4.4, w = (t: number) => clamp(s0 + .10 * Math.sin(t * 5 + v * 2 + sd) * t + (v - 1.5) * .02, .04, .96); for (const e of [1, -1]) b.tube(Array.from({ length: 9 }, (_, i) => { const t = .06 + i / 8 * .84, p = F(w(t), t), n = norm(cross(sub(F(w(t), t + .01), p), sub(F(w(t) + .01, t), p))); return add(p, n, e * th * .6); }), t => .0034 * (1.1 - t), { n: 12, seg: 4 }); } } }
  return { S, L };
};
/** 翼的臂骨和指节肌肉放进距离场 */
export const wingFlesh = (f: Field, W: WingBones, r: [number, number, number, number], k = .03) => { f.t([W.root, lerp(W.root, W.elbow, .4), W.elbow], [r[0], r[1], r[2]], k).t([W.elbow, lerp(W.elbow, W.wrist, .35), W.wrist], [r[2] * 1.05, r[1] * .82, r[2] * .72], k); for (const p of W.tips) f.t(bend(W.wrist, p, W.bow ?? [0, 0, 0], 8), [r[2] * .62, r[3] * 1.5, r[3], r[3] * 1.05, r[3] * .4], k * .5, { n: 14 }); return f; };
export { frame };
