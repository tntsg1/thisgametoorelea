// 仿生人的身体：用人体外形的距离场提网格，关节是深色软胶，外壳上有拼缝。各型号在上面加甲片、头盔和武器。
import { TAU, add, clamp, dot, lerp, mul, norm, sub, type B, type V3 } from './geo.ts';
import type { Model } from './skin.ts';
import { Field, type Spot } from './sdf.ts';
import { arm, eyes, head, leg, mould, torso, type Build, type Face, type Pose } from './body.ts';

export type Surf = (u: number, v: number) => V3;
/** 仿生人的材质：外壳、软胶（外壳的第二色）、眼睛 */
export const DROID: Model['mats'] = {
  shellw: ['ceramic', { color: '#8f8f8a', rough: .46, chip: .05, dust: .06, alt: '#1c1f21', size: .2 }], face: ['plastic', { color: '#8d8078', rough: .52, chip: 0, dust: 0, wear: 0, alt: '#1c1f21', bump: .02 }], greys: ['plastic', { color: '#4f5659', rough: .55, chip: 0, dust: .05, alt: '#23282b', size: .2 }],
  eye: ['ceramic', { color: '#ffffff', rough: .08, chip: 0, dust: 0, wear: 0 }], joint: ['rubber', { color: '#1c1f21', rough: .7, dust: .05 }],
};
const ss = (a: number, c: number, x: number) => { const t = clamp((x - a) / (c - a)); return t * t * (3 - 2 * t); };
export interface Seam { /** 圆心和平面法线 */ o: V3; n: V3; /** 只在这个半径内有效 */ r: number; /** 软胶的半宽；0 表示只是一道缝 */ w: number }
export interface DroidOpt { /** 身体、头脸用的材质 */ skin?: string; face?: string; m?: number; thin?: number; k?: number; /** 格距（米） */ h?: number; hf?: number; hh?: number; look?: Face; headS?: number; iris?: V3; /** 没有拼缝，像真人 */ plain?: boolean; seams?: Seam[]; eyes?: boolean; /** 只要身体，不画头 */ bare?: boolean; /** 脸填平：颧骨、眉骨、法令处不起伏，像做出来的脸 */ calm?: number; tone?: (t: Spot) => number; foot?: boolean; /** 身子外面有衣服，只画头颈和手 */ veil?: boolean }
/** 画一具仿生人。返回距离场、头和手的局部坐标，供贴甲片 */
export const droid = (b: B, J: Pose, o: DroidOpt = {}) => {
  const s = J.s, f = new Field(), B0: Build = { m: o.m ?? .90, k: o.k ?? .022, thin: o.thin ?? 0, hand: .94, foot: o.foot ?? true }; f.tag = 'torso'; torso(f, J, B0); const hands = J.arms.map((a, i) => { f.tag = 'arm' + i; return arm(f, a, i ? -1 : 1, s, B0); }); J.legs.forEach((l, i) => { f.tag = 'leg' + i; leg(f, l, i ? -1 : 1, s, B0); }); f.tag = 'head'; const h = o.bare ? undefined : head(f, J.hd, J.face, (o.headS ?? 1) * s, { ear: 1, brow: .8, lid: .4, lipc: [1.04, .90, .87], ...o.look }); if (h && o.calm) { const c = o.calm, e = h.s; for (const q of [1, -1]) f.t([h.P(.019 * q, -.043, .078), h.P(.029 * q, -.054, .075), h.P(.036 * q, -.068, .066)], [.005 * c * e, .006 * c * e, .004 * c * e], .012 * e, { n: 10 }); } f.tag = '';
  const up = norm(sub(J.che, J.pel)), S: Seam[] = o.plain ? [] : [...o.seams ?? [], ...J.arms.flatMap((a): Seam[] => { const u = norm(sub(a.e, a.h)), l = norm(sub(a.w, a.e)), m = norm(add(u, l)); return [{ o: a.e, n: m, r: .075 * s, w: .026 * s }, { o: a.w, n: l, r: .05 * s, w: .012 * s }, { o: lerp(a.h, a.e, .30), n: u, r: .085 * s, w: 0 }, { o: lerp(a.h, a.e, .74), n: u, r: .07 * s, w: 0 }, { o: lerp(a.e, a.w, .30), n: l, r: .065 * s, w: 0 }, { o: add(a.h, [Math.sign(a.h[0]) * -.045 * s, 0, 0]), n: norm([1, Math.sign(a.h[0]) * .35, 0]), r: .10 * s, w: .012 * s }]; }), ...J.legs.flatMap((l): Seam[] => { const u = norm(sub(l.k, l.h)), d = norm(sub(l.a, l.k)), m = norm(add(u, d)); return [{ o: l.k, n: m, r: .095 * s, w: .034 * s }, { o: add(l.a, d, -.012 * s), n: d, r: .06 * s, w: .016 * s }, { o: lerp(l.h, l.k, .30), n: u, r: .105 * s, w: 0 }, { o: lerp(l.k, l.a, .55), n: d, r: .07 * s, w: 0 }, { o: add(l.h, [0, .01 * s, 0]), n: norm([Math.sign(l.h[0]) * .75, -.66, 0]), r: .13 * s, w: .014 * s }]; }), { o: lerp(J.pel, J.che, .52), n: up, r: .20 * s, w: .034 * s }, { o: lerp(J.che, J.nk, .30), n: up, r: .15 * s, w: 0 }, { o: J.nk, n: norm(sub(J.hd, J.nk)), r: .072 * s, w: .030 * s }];
  const at = (x: number, y: number, z: number): [number, number] => { let e = 1, j = 0; for (const q of S) { const v = sub([x, y, z], q.o), r2 = dot(v, v); if (r2 > q.r * q.r * 1.3) continue; const d = Math.abs(dot(v, q.n)), k = Math.sqrt(Math.max(0, r2 - d * d)); if (k > q.r) continue; e = Math.min(e, Math.abs(d - q.w)); if (d < q.w) j = 1; } return [e, j]; };
  if (S.length) { f.amp = .004 * s; const g = .0045 * s; f.skin = (x, y, z) => { const [e, j] = at(x, y, z); return j ? -.0024 * s + .0011 * s * Math.sin(y / s * 900) * ss(0, g, e) : -.0030 * s * ss(g, 0, e); }; }
  const paint = (t: Spot): V3 => { const [e, j] = S.length ? at(...t.p) : [1, 0]; const k = (.55 + .47 * t.open) * (o.tone?.(t) ?? 1); if (j) t.alt = ss(0, .0055 * s, e); const v = k * (j ? 1 - .3 * ss(.004 * s, 0, e) : .35 + .65 * ss(.0008 * s, .0042 * s, e)); return [v, v, v]; };
  const hd = h ? [[o.veil ? [h.lo[0], J.nk[1] - .045 * s, h.lo[2]] : h.lo, h.hi, (o.hf ?? .0027) * s] as [V3, V3, number]] : [], hh = J.arms.map((m): [V3, V3, number] => { const p = add(m.w, norm(m.d), .10 * s), k = .125 * s; return [p.map(v => v - k) as V3, p.map(v => v + k) as V3, (o.hh ?? .0050) * s]; });
  b.m(o.skin ?? 'shellw'); const w = (o.h ?? .0095) * s, over = w * .8; if (!o.veil) b.raw(f.mesh(w, { ao: .05 * s, paint, skip: [...hd, ...hh].map(([a, c]) => [a.map(v => v + over) as V3, c.map(v => v - over) as V3] as [V3, V3]) })); hh.forEach(([a, c, g], i) => b.raw((o.veil ? f.only(['arm' + i]) : f).mesh(g, { ao: .03 * s, paint, lo: a, hi: c }))); b.m(o.face ?? o.skin ?? 'face'); for (const [a, c, g] of hd) b.raw(f.mesh(g, { ao: .04 * s, paint, lo: a, hi: c }));
  if (h && o.eyes !== false) { eyes(b, h, o.iris ?? [.30, .36, .40], [.60, .60, .58]); }
  return { f, J, h, hands, s, /** 贴身曲面：沿 a→c，v=0 朝 front */ on: (tags: string[], a: V3, c: V3, front: V3, lift: number, blur = 3): Surf => mould(f.only(tags), a, c, front, lift * s, { blur }) };
};
export type Droid = ReturnType<typeof droid>;
/** 甲片：曲面上的一块，四角倒圆 */
export const plate = (b: B, S: Surf, m: string, u0: number, u1: number, v0: number, v1: number, t = .011, k = 1) => b.m(m, k).tile(S, [u0, u1, v0, v1], { t, b: t * .45, gap: .003, nu: 12, nv: 16 });
/** 关节盘：轴朝外的圆盘，带一圈螺丝 */
export const disc = (b: B, p: V3, d: V3, r: number, m = 'dark', cap = 'steel') => b.aim(p, d, () => { b.m(m).lathe([[0, -r * .3, 0], [r, -r * .3, 0], [r, r * .22, r * .10], [r * .72, r * .34, r * .06], [r * .70, r * .22, 0], [0, r * .22, 0]], { dir: [0, 0, 1], seg: 32 }); b.m(cap).cyl([0, 0, r * .2], [0, 0, r * .36], r * .42, r * .38, r * .04, 24); b.m('steel').spin(6, 'z', () => b.bolt([r * .84, 0, r * .28], [0, 0, 1], r * .075)); });
/** 软胶波纹：沿贴身曲面 u0–u1 绕 n 圈 */
export const ribs = (b: B, S: Surf, u0: number, u1: number, n: number, m = 'joint', t = .009) => { b.m(m); const w = Math.hypot(...sub(S(u1, 0), S(u0, 0))) / n * .86; for (let i = 0; i < n; i++) for (const v of [0, .5]) b.tile(S, [u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + .86) / n, v, v + .5], { t, b: Math.min(t * .7, w * .26), gap: 0, nu: 3, nv: 22 }); };
/** 颈部：软胶波纹管加一道护颈，盖住头和身体的接缝 */
export const collar = (b: B, D: Droid, m = 'pgrey') => { const { J, s, h } = D, hd = add(J.hd, h!.D(0, 0, 1), -.022 * s), a = add(J.nk, [0, -.035 * s, 0]), S = mould(D.f.only(['torso', 'mus', 'head']), a, lerp(J.nk, hd, .62), [0, 0, 1], .0125 * s, { blur: 2, nu: 16 }); ribs(b, S, .26, .68, 4, 'joint', .009 * s); const G = mould(D.f.only(['torso', 'mus', 'head']), a, lerp(J.nk, hd, .62), [0, 0, 1], .012 * s, { blur: 4, nu: 16, flare: u => .012 * s * clamp(.35 - u) }); for (const [p, q] of [[.005, .30], [.31, .495], [.505, .69], [.70, .995]]) b.m(m).tile(G, [.02, .36, p, q], { t: .009 * s, b: .004 * s, gap: .003 * s, nu: 6, nv: 16 }); };
export { TAU, mul };
