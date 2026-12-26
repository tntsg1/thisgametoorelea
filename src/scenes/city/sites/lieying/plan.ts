// 猎鹰城：猎鹰王国的王都（406–501）。坐标 oasis:lieying，米，x 向东、z 向南，原点是王宫，也是河堤的圆心（491）。
// 写到的：二三十万人（490）；一座巍峨的城堡，有前庭、门楼、主楼、塔楼、后院（492）；城堡前是广场，王国大道从城堡直通河堤（495），河堤有南门（493）；附近有钟楼（492）；广场边有贵族的宅子（494），税务局是一栋大房子（501）；房子是砖石的，除了通往王宫和军营的几条大路，其余大街小巷都堆了障碍和拒马（489）。
// 推测：城堡的形状、老城墙、窄巷的走向、大道两边的石砌大楼、几座小广场和水井。这片绿洲离大荒漠最近，水最紧（389、439），所以护城沟是干的，城边的空地是枣园。
import { hash3 } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';
import { polar } from '../oasis/dam.ts';
import { smooth, wn, type Oasis } from '../oasis/plan.ts';
import { dem } from './dem.ts';

const { PI, abs, atan2, cos, floor, hypot, max, min, round, sin } = Math;
export const SITE = 'oasis:lieying', TAU = PI * 2;
/** 备战、夜袭、攻下城堡、国王投降、公审、停火谈判、停战、清干净（推测） */ export const T = { ready: 489, raid: 491, fall: 492, ally: 493, trial: 494, talks: 495, peace: 501, calm: 506 } as const;
export const HUB = 1900, GATE = { s: 60, w: 120, n: 180, e: 0 } as const;
const PLANE: [number, number, number] = [898.05, -.00023, -.00002];
export const level = (x: number, z: number): number => PLANE[0] + PLANE[1] * x + PLANE[2] * z;
export const O: Oasis = { id: 'ly', seed: 492, plane: PLANE, nat: dem, dam: { plane: level, gates: Object.values(GATE) }, hub: HUB, roads: [{ k: GATE.s, hw: 13, out: 7000, palms: true }, { k: GATE.w, hw: 9, out: 7000, palms: true }, { k: GATE.n, hw: 7, out: 4200, palms: true }, { k: GATE.e, hw: 9, out: 6000, palms: true }] };

// ───────── 城堡的台基 ─────────
/** 台基：圆角方块，中心、半宽、圆角；高出城里多少；干沟的宽和深 */ export const CB = { z: -12, a: 128, b: 146, r: 42 } as const, RISE = 8, DITCH = 33, DEEP = 6.5;
/** 离台基边多远，里头是负的 */
export const castleD = (x: number, z: number): number => { const dx = abs(x) - CB.a + CB.r, dz = abs(z - CB.z) - CB.b + CB.r; return hypot(max(dx, 0), max(dz, 0)) + min(max(dx, dz), 0) - CB.r; };
/** 沿台基边走一圈，往外挪 off：给出点和朝外的角度 */
export function rim(off: number, n: number): { p: P; a: number }[] { const o: { p: P; a: number }[] = []; for (let i = 0; i < n; i++) { const g = (i + .5) / n * TAU; let lo = 0, hi = 400; for (let k = 0; k < 24; k++) { const r = (lo + hi) / 2, q = castleD(cos(g) * r, CB.z + sin(g) * r); if (q < off) lo = r; else hi = r; } const x = cos(g) * lo, z = CB.z + sin(g) * lo, e = .4, a = atan2(castleD(x, z + e) - castleD(x, z - e), castleD(x + e, z) - castleD(x - e, z)); o.push({ p: [x, z], a }); } return o; }
export const SQ = { x: 128, z0: 184, z1: 404 } as const, CLOCK: P = [-150, 330], TAX: P = [150, 300];

// ───────── 老城 ─────────
/** 老城墙的半径 */ export const RW = 905;
/** 四条大路的半宽，正东起；南边是王国大道 */ export const MAIN = [7, 13, 7, 7] as const;
export const mainD = (x: number, z: number): number => min(z > 0 ? abs(x) - MAIN[1] : 1e9, z < 0 ? abs(x) - MAIN[3] : 1e9, x > 0 ? abs(z) - MAIN[0] : 1e9, x < 0 ? abs(z) - MAIN[2] : 1e9);
/** 让环巷弯起来：城堡边上和大路边上不动 */
export function warp(x: number, z: number): P { const r = hypot(x, z), A = 46 * smooth(215, 430, r) * smooth(16, 170, mainD(x, z)); return A ? [x + A * wn(x, z, 560, 71), z + A * wn(x, z, 560, 72)] : [x, z]; }
export const wpolar = (a: number, r: number): P => warp(...polar(a, r));
/** 盖了多密：城墙里全满，城墙外顺着大路长出去 */
export const dens = (x: number, z: number): number => { const r = hypot(x, z); if (r < RW) return .985; const m = mainD(x, z); return max(0, min(.97, 1.15 * smooth(560, 60, m) * smooth(1960, 1500, r) + .75 * smooth(1420, 960, r) - .35 * max(0, wn(x, z, 260, 73)))); };
/** 手工做的几处：中心、半径 */
export const LOT = { barracks: [-620, -505, 150], temple: [520, 420, 74], market: [-500, 455, 66], market2: [470, -520, 58], school: [180, -640, 62], granary: [-1180, 330, 120], cattle: [1220, -330, 110], hospital: [700, 60 + 120, 60] } as const;
export type Own = keyof typeof LOT; const OWN = Object.values(LOT); const LOTS = OWN;
export const taken = (x: number, z: number, m: number): boolean => abs(x) < SQ.x + 42 + m && z > 0 && z < SQ.z1 + 8 + m || z > 0 && z < 1530 && abs(x) < 46 + m || mainD(x, z) < 3 + m || OWN.some(q => hypot(x - q[0], z - q[1]) < q[2] + m);
export interface House { x: number; z: number; g: number; a: number; b: number; fl: number; k: 'row' | 'back'; seed: number }
export interface Street { p: P[]; hw: number; k: number }
/** 老城由七十来个街区拼成：先撒点，每个点管一片（最近的归它），片和片之间是弯的大街，片里头各有各的朝向 */
export interface Ward { i: number; c: P; g: number; dr: number; poly: P[]; seed: number }
const seeds: P[] = [[320, 7, .3], [600, 11, .1], [980, 15, .7], [1370, 19, .2], [1760, 23, .5]].flatMap(([r, n, o], k) => Array.from({ length: n }, (_, i): P => polar((i + o + (hash3(i, k, 11) - .5) * .5) / n * TAU, r + (hash3(i, k, 12) - .5) * 130)));
/** 凸多边形切掉离 b 更近的那半 */ const clip = (p: P[], a: P, b: P): P[] => { const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, dx = b[0] - a[0], dz = b[1] - a[1], f = (q: P) => (q[0] - mx) * dx + (q[1] - mz) * dz, o: P[] = []; for (let i = 0; i < p.length; i++) { const q = p[i], w = p[(i + 1) % p.length], u = f(q), v = f(w); if (u <= 0) o.push(q); if (u < 0 !== v < 0 && u !== v) { const t = u / (u - v); o.push([q[0] + (w[0] - q[0]) * t, q[1] + (w[1] - q[1]) * t]); } } return o; };
export const wards: Ward[] = seeds.map((c, i) => { let poly: P[] = [[-2300, -2300], [2300, -2300], [2300, 2300], [-2300, 2300]]; for (const [j, d] of seeds.entries()) if (j !== i) poly = clip(poly, c, d); const h = hash3(i, 3, 13); /* 多数街区顺着城堡的方向，少数斜着 */ return { i, c, g: atan2(c[1], c[0]) + PI / 2 + (h - .5) * (h * 7 % 1 > .35 ? .7 : 2.4), dr: 50 + hash3(i, 4, 13) * 9, poly, seed: floor(hash3(i, 5, 13) * 65535) }; });
/** 到街区边界的距离，里头是正的 */ const inset = (w: Ward, x: number, z: number): number => { let d = 1e9; for (let i = 0; i < w.poly.length; i++) { const a = w.poly[i], b = w.poly[(i + 1) % w.poly.length], L = hypot(b[0] - a[0], b[1] - a[1]) || 1; d = min(d, abs((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / L); } for (let i = 0; i < w.poly.length; i++) { const a = w.poly[i], b = w.poly[(i + 1) % w.poly.length], s = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]), q = (b[0] - a[0]) * (w.c[1] - a[1]) - (b[1] - a[1]) * (w.c[0] - a[0]); if (s * q < 0) return -d; } return d; };
/** 一排房子：两条巷子之间背靠背两行 */ export interface Row { q: number; h: House[]; b: { x0: number; x1: number; z0: number; z1: number } }
export function rows(w: Ward): Row[] {
  const o: Row[] = [], C = cos(w.g), S = sin(w.g), at = (u: number, v: number): P => [w.c[0] + u * C - v * S, w.c[1] + u * S + v * C]; for (let j = -8; j <= 8; j++) for (const f of [-1, 1]) {
    const v0 = j * w.dr, b = 5.3 + hash3(j, f, w.seed) * .9, v = f < 0 ? v0 + 3.9 + b : v0 + w.dr - 3.9 - b, hs: House[] = []; let u = -340 + hash3(j, f + 2, w.seed) * 20, i = 0, run = 0; while (u < 340) {
      const h = hash3(i, j * 2 + (f + 1) / 2, w.seed + 3), a = 4.5 + h * 3.9, um = u + a; u += a * 2; i++; run += a * 2; if (run > 74 + h * 34) { u += 3.6; run = 0; } const c0 = at(um, v); if (inset(w, ...c0) < 5.2 + b * .55 || hash3(i, j, w.seed + 4 + f) > dens(...c0)) continue; const c = warp(...c0), p1 = warp(...at(um + .5, v)), p2 = warp(...at(um - .5, v)), g = atan2(p1[1] - p2[1], p1[0] - p2[0]); if (taken(c[0], c[1], hypot(a, b) * .72) || castleD(c[0], c[1]) < 48 || abs(hypot(...c0) - RW) < 21) continue;
      const far = hypot(...c0), t = hash3(i, j + 40, w.seed + 5 + f), fl = far < 520 ? 3 + floor(t * 1.7) : far < RW ? 2 + floor(t * 1.8) : 1 + floor(t * 1.75), sd = floor(h * 40000 + t * 25000) & 65535, ang = f < 0 ? g : g + PI; hs.push({ x: c[0], z: c[1], g: ang, a: a - .06, b, fl, k: 'row', seed: sd });
      if (t > .42) { const cb = warp(...at(um, v - f * (b + (t > .8 ? 5.2 : 4)))); hs.push({ x: cb[0], z: cb[1], g: ang + (t > .8 ? PI / 2 : 0), a: t > .8 ? 4 : a * .72, b: t > .8 ? a * .5 : 2.7, fl: 1, k: 'back', seed: floor(t * 65535) }); } }
    for (let k = 0; k < hs.length; k += 24) { const q = hs.slice(k, k + 24); o.push({ q: w.i, h: q, b: boxAt(q.map(v => [v.x, v.z] as P), 12) }); } }
  return o;
}
export const boxAt = (p: P[], m = 0) => ({ x0: min(...p.map(v => v[0])) - m, x1: max(...p.map(v => v[0])) + m, z0: min(...p.map(v => v[1])) - m, z1: max(...p.map(v => v[1])) + m });
/** 街区之间的大街、街区里的巷子，都切成百米以内的小段；城墙里外各有一条环路 */
export function streets(): Street[] {
  const o: Street[] = [], add = (a: P, b: P, hw: number, k: number) => { const L = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(L / 90)); for (let i = 0; i < n; i++) { const q = (t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], m = q((i + .5) / n); if (dens(...m) < .14 || hypot(...m) > HUB || castleD(...m) < 38 || abs(m[0]) < SQ.x + 40 && m[1] > 0 && m[1] < SQ.z1 + 6 || LOTS.some(v => hypot(m[0] - v[0], m[1] - v[1]) < v[2] - 6)) continue; const pt = Array.from({ length: 13 }, (_, j) => q((i + j / 12) / n)), on = (v: P) => mainD(...v) > 1.5; /* 碰到大路就在路边断开 */ if (pt.every(on)) { o.push({ p: [0, 3, 6, 9, 12].map(j => warp(...pt[j])), hw, k: k + i }); continue; } let run: P[] = []; for (const v of [...pt, undefined]) if (v && on(v)) run.push(v); else { if (run.length > 1) o.push({ p: run.map(w => warp(...w)), hw, k: k + i }); run = []; } } };
  for (const w of wards) { for (let i = 0; i < w.poly.length; i++) { const a = w.poly[i], b = w.poly[(i + 1) % w.poly.length], m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; /* 每条边两家共用，只画一次 */ let j = -1, best = 1e9; for (const v of wards) if (v !== w) { const d = hypot(v.c[0] - m[0], v.c[1] - m[1]); if (d < best) { best = d; j = v.i; } } if (j > w.i || hypot(...m) > 2200) add(a, b, 4.2, 100000 + w.i * 200 + i * 12); }
    const C = cos(w.g), S = sin(w.g); for (let j = -8; j <= 8; j++) { const v = j * w.dr, ox = w.c[0] - v * S, oz = w.c[1] + v * C; let u0 = 1e9, u1 = -1e9; for (let u = -360; u <= 360; u += 6) if (inset(w, ox + u * C, oz + u * S) > 0) { u0 = min(u0, u); u1 = max(u1, u); } if (u1 - u0 > 24) add([ox + u0 * C, oz + u0 * S], [ox + u1 * C, oz + u1 * S], 2.8, w.i * 400 + (j + 8) * 12); } }
  for (const [r, k] of [[RW - 15, 200000], [RW + 15, 201000]]) for (let i = 0; i < 60; i++) { const p = Array.from({ length: 5 }, (_, j) => wpolar((i + j / 4) / 60 * TAU, r)).filter(v => mainD(...v) > 1); if (p.length > 1) o.push({ p, hw: 4, k: k + i }); } return o;
}
/** 城墙：弯的一圈，返回点 */ export const wallAt = (a: number): P => wpolar(a, RW);
/** 夜袭里烧掉的地方（491–492）：城堡以南的几片，圆心和半径 */ export const HIT: [number, number, number][] = [[-250, 520, 75], [230, 610, 90], [-330, 830, 60], [120 + 210, 250, 48], [-420, 120, 55], [560, 900, 70]];
export const hit = (x: number, z: number): number => { let d = 0; for (const [a, b, r] of HIT) d = max(d, smooth(r, r * .45, hypot(x - a, z - b))); return d; };
