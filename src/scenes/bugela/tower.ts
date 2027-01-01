// 布格拉的钢铁高楼（1062 章，转述：成排的钢铁森林）。每一栋由几段来历不同的体量错开叠起来：裙房、塔身、后来加上去的盒子，
// 外面露着桁架、成捆的立管、外挂电梯，低处被居民贴满了小屋。样子是推测，形体按画风标准里布格拉的一栏。
import { rng } from '../../shared/noise.ts';
import { jit, pick, type RGB } from '../city/city.ts';
import type { Item } from '../city/kit.ts';
import { AD_UV } from '../city/posters.ts';
import type { Mesh } from '../city/mesh.ts';
import { C as MC, mx, PAL } from '../city/pal.ts';
import type { Layer, StyName } from '../city/styles.ts';
import { BEACON, GLOW, WORDS, blade, icon, lin3, row, type Neon, image } from './signs.ts';

type R = () => number;
/** 全城墙面上的油烟 */
export const GRIME: RGB = mx(MC.graphite, MC.soil, .28);
/** 广告屏的颜色：冷白、青、蓝紫、品红、琥珀 */
const AD: RGB[] = [mx(MC.ceramic, MC.vaultBlue, .12), GLOW[1], GLOW[4], mx(GLOW[0], GLOW[1], .42), mx(GLOW[0], GLOW[1], .2), GLOW[5], GLOW[0]];
/** 贴在楼身上的大广告屏：一张 3:4 的图，九张轮换（着色器里换）。中心 (s, y)，朝 +t */
export function screen(m: Mesh, s: number, y: number, t: number, w: number, h: number, seed: number, lod: number): void {
  m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .1), { seed, wear: .5 }); m.box(s, y - h / 2 - .5, t, w / 2 + .5, y + h / 2 + .5, .4, { bottom: true }); image(m, AD_UV, s, y, t + .46, w, h, AD[seed % 5], .62, seed); if (lod < 2) return;
  m.mat('metal', 'rust', mx(MC.alloy, MC.graphite, .5), { wear: .7 }); for (const e of [-.36, .36]) for (const v of [-.3, .3]) m.bar([s + w * e, y + h * v, t - .4], [s + w * e, y + h * v - 1.2, t - 2], .22);
}
export interface Seg { s: number; t: number; a: number; b: number; y0: number; y1: number; sty: StyName; mat: Layer; tint: RGB; lit: number; seed: number }
const STEEL: [StyName, Layer, RGB[]][] = [['megaB', 'concrete', PAL.dark], ['mega', 'concrete_panel', PAL.mega], ['curtain', 'concrete', PAL.glass], ['curtainG', 'concrete', PAL.glass], ['grid', 'concrete', PAL.dark], ['ribbon', 'concrete', PAL.off], ['armor', 'concrete', [mx(MC.graphite, MC.alloy, .4), mx(MC.alloy, MC.graphite, .3)]], ['plant', 'concrete_worn', PAL.off], ['office', 'concrete_worn', PAL.off], ['slumflat', 'concrete_worn', PAL.old]];
/** 一栋楼由哪几段组成。同一个编号各级用同一份 */
export function segments(seed: number, a: number, b: number, h: number): Seg[] {
  const r = rng(seed), o: Seg[] = [], seg = (s: number, t: number, A: number, B: number, y0: number, y1: number, k = -1): void => { const q = k < 0 ? pick(r, STEEL) : STEEL[k]; o.push({ s, t, a: A, b: B, y0, y1, sty: q[0], mat: q[1], tint: mx(jit(r, pick(r, q[2]), .05), GRIME, .46), lit: .2 + r() * .62, seed: r() * 255 }); };
  const base = 14 + r() * 16; seg(0, 0, a, b, -3, base, r() < .5 ? 8 : 9); let y = base, s = (r() - .5) * a * .2, t = (r() - .5) * b * .2, A = a * (.66 + r() * .16), B = b * (.66 + r() * .16); const n = 3 + Math.floor(r() * 3), main = Math.floor(r() * 6);
  for (let i = 0; i < n; i++) { const e = i === n - 1 ? h : y + (h - y) / (n - i) * (.7 + r() * .6); seg(s, t, A, B, y, e, r() < .55 ? main : -1); // 旁边再贴一条，高低和主体错开
    if (r() < .75) { const d = r() < .5 ? -1 : 1, w = A * (.22 + r() * .3), u = r() < .5, y0 = Math.max(base * .4, y - (e - y) * r() * .5), y1 = y0 + (e - y0) * (.45 + r() * .75); if (u) seg(s + d * (A + w * .8), t + (r() - .5) * B * .6, w, B * (.4 + r() * .4), y0, Math.min(y1, h * 1.04)); else seg(s + (r() - .5) * A * .6, t + d * (B + w * .6), A * (.35 + r() * .4), w * .8, y0, Math.min(y1, h * 1.04)); }
    y = e; const k = .74 + r() * .34; const nA = Math.min(A * k, a * .95), nB = Math.min(B * (.74 + r() * .34), b * .95); s += (r() - .5) * (A - nA + 7); t += (r() - .5) * (B - nB + 7); A = Math.max(8, nA); B = Math.max(8, nB); }
  return o;
}
const wallBox = (m: Mesh, q: Seg, far: boolean) => { m.mat(q.sty, q.mat, q.tint, { seed: q.seed, wear: .5, soot: .15, lit: q.lit }); m.box(q.s, q.y0, q.t, q.a, q.y1, q.b, { top: false, ao: q.y0 < 1 ? .6 : .85, bottom: q.y0 > 1 && !far }); m.mat('roof', 'concrete_worn', PAL.roof[Math.floor(q.seed) % 5], { seed: q.seed, wear: .6 }); m.flat(q.s - q.a, q.t - q.b, q.s + q.a, q.t + q.b, q.y1); };
/** 斜撑：从墙面撑到悬挑体量底下 */
const brace = (m: Mesh, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w: number) => m.bar([x0, y0, z0], [x1, y1, z1], w);
export const steel = (m: Mesh, r: R, w = .55) => m.mat('plain', 'rust', mx(MC.graphite, r() < .3 ? MC.rust : MC.alloy, .15 + r() * .3), { wear: w, seed: r() * 255 });
/** 楼上的招牌：k 0 竖排、1 横排、2–4 店招图标；坐标在楼的局部系里，f 为 -1 时转到背面 */
interface Neon1 { k: number; f: number; s: number; y: number; t: number; w: number; word: string; col: RGB; seed: number }
function neon(S: Seg[], h: number, seed: number): Neon1[] {
  const r = rng(seed ^ 0x9e37), o: Neon1[] = [], low = S[0], add = (k: number, f: number, s: number, y: number, t: number, w: number): void => { o.push({ k, f, s, y, t, w, word: pick(r, WORDS), col: pick(r, GLOW), seed: Math.floor(r() * 255) }); };
  for (let i = 0; i < 3; i++) if (r() < .75) { const f = r() < .5 ? 1 : -1, w = 2.2 + r() * 1.6; add(0, f, f * low.s + (r() - .5) * 1.8 * low.a, 6 + r() * 4, f * low.t + low.b + 3.2, w); }
  for (let i = 0; i < 2; i++) if (r() < .7) { const f = r() < .5 ? 1 : -1; add(2 + Math.floor(r() * 3), f, f * low.s + (r() - .5) * low.a, low.y1 * .6, f * low.t + low.b + .5, 5 + r() * 4); }
  // 塔身上的巨幅招牌：竖着贴在转角外侧，三四十米到七八十米高，隔着半个城也看得见
  for (const q of S) { if (q.y1 - q.y0 < 48 || q.y0 < 10 || q.a < 9 || r() < .35) continue; const f = r() < .5 ? 1 : -1; if (r() < .7) { const w = Math.min(10, (q.y1 - q.y0 - 8) / 8.8) * (.7 + r() * .3), d = r() < .5 ? 1 : -1; add(0, f, f * q.s + d * (q.a + w * .7 + 1.4), q.y0 + 5 + r() * 6, f * q.t + q.b * (r() - .5), w); } else if (r() < .5) add(1, f, f * q.s, q.y1 - 6 - r() * 20, f * q.t + q.b + .9, Math.min(9, q.a * .26)); else add(2 + Math.floor(r() * 3), f, f * q.s, q.y1 - 14 - r() * 16, f * q.t + q.b + .9, Math.min(17, q.a * 1.2)); }
  return o.filter(q => q.y < h);
}
/** 一栋楼上有哪几块广告屏：挂在较大的几段上，前后或左右成对，偏上半截 */
interface Scr { side: number; s: number; t: number; d: number; y: number; w: number; h: number }
const turn4 = (ux: number, uz: number, k: number): number[] => [[ux, uz], [-uz, ux], [-ux, -uz], [uz, -ux]][k];
function screens(S: Seg[], seed: number): Scr[] {
  const r = rng(seed ^ 0x77e), o: Scr[] = []; for (const q of S.filter(q => q.y1 - q.y0 > 26 && q.y0 > 8 && q.a > 8 && q.b > 7).slice(0, 3)) { const k = r() < .5 ? 0 : 1; for (const side of [k, k + 2]) { if (r() < .22) continue; const wide = side & 1 ? q.b : q.a, w = wide * (1.3 + r() * .6), h = Math.min(q.y1 - q.y0 - 6, w * 1.333); o.push({ side, s: q.s, t: q.t, d: (side & 1 ? q.a : q.b) + .6, y: q.y0 + 3 + h / 2 + (.35 + .65 * r()) * (q.y1 - q.y0 - 6 - h), w: h * .75, h }); } }
  return o;
}
export function tower(x: number, z: number, a: number, b: number, h: number, seed: number, ux = 1, uz = 0, lit = 1): Neon {
  const N0 = lit ? neon(segments(seed, a, b, h), h, seed) : [], glow = N0.flatMap(q => { const s = q.s * q.f, t = q.t * q.f, L = q.k < 2 ? q.word.length : 2.2, up = q.k === 0 ? L * q.w * .67 : q.k === 1 ? q.w * .7 : 0; return [x + ux * s - uz * t, q.y + up, z + uz * s + ux * t, L * q.w * q.w * .42, ...lin3(q.col)]; });
  if (lit) for (const q of screens(segments(seed, a, b, h), seed)) { const [cx, cz] = turn4(ux, uz, q.side), c = lin3(AD[(seed + q.side) % 5]); glow.push(x + ux * q.s - uz * q.t - cz * (q.d + 2), q.y, z + uz * q.s + ux * q.t + cx * (q.d + 2), Math.min(420, q.w * q.h * .5), c[0], c[1], c[2]); }
  return { glow, x, z, r: Math.hypot(a, b) * 1.7, min: 0, build(m, y, lod) {
    const S = segments(seed, a, b, h), r = rng(seed ^ 0x51f); m.frame(x, y, z, ux, uz); m.aoLo = .8; for (const q of S) wallBox(m, { ...q, lit: q.lit * lit }, lod < 1); const top = S.reduce((p, q) => q.y1 > p.y1 ? q : p);
    // 楼顶：水箱、冷却机组、天线、停机坪或吊机
    steel(m, r); const M = 14 + r() * 26; m.box(top.s + top.a * .3, top.y1, top.t, .5, top.y1 + M, .5); m.box(top.s - top.a * .35, top.y1, top.t + top.b * .2, top.a * .28, top.y1 + 5 + r() * 5, top.b * .4); if (h > 150) { m.mat('glow', 'concrete', BEACON, { lit: .8, green: 1, seed }); m.box(top.s + top.a * .3, top.y1 + M, top.t, .4, top.y1 + M + .9, .4); }
    // 大广告屏：朝哪一面、多高由楼的编号定
    if (lit) { for (const q of screens(S, seed)) { const [cx, cz] = turn4(ux, uz, q.side); m.frame(x + ux * q.s - uz * q.t, y, z + uz * q.s + ux * q.t, cx, cz); screen(m, 0, q.y, q.d, q.w, q.h, seed + q.side, lod); } m.frame(x, y, z, ux, uz); }
    if (lod < 1) return;
    // 环绕的设备层、转角立柱
    for (const q of S) { if (q.y1 - q.y0 < 24) continue; steel(m, r); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.box(q.s + i * q.a, q.y0, q.t + j * q.b, .7, q.y1 + 1.2, .7); const n = Math.floor((q.y1 - q.y0) / 34); for (let k = 1; k <= n; k++) { const Y = q.y0 + (q.y1 - q.y0) * k / (n + .6); m.box(q.s, Y, q.t, q.a + .8, Y + 1.1, q.b + .8, { bottom: true }); if (lod > 1) for (let e = 0; e < 4; e++) if (r() < .5) { const u = (r() - .5) * 1.5 * q.a; m.box(q.s + u, Y + 1.1, q.t + (e & 1 ? 1 : -1) * (q.b + 1), 1.6 + r() * 2, Y + 3.4, 1.1, { bottom: true }); } } if (q.y0 > 20) { m.box(q.s, q.y0 - 1.6, q.t, q.a + .3, q.y0, q.b + .3, { bottom: true }); for (const e of [-.8, 0, .8]) for (const f of [-1, 1]) brace(m, q.s + e * q.a, q.y0 - 1, q.t + f * q.b, q.s + e * q.a * .8, q.y0 - 13, q.t + f * q.b * .55, .7); } }
    // 成捆的立管沿一面墙爬上去
    const q0 = S[1], f = r() < .5 ? 1 : -1, np = (lod > 1 ? 3 : 1) + Math.floor(r() * (lod > 1 ? 5 : 2)), px = q0.s + (r() - .5) * q0.a; for (let i = 0; i < np; i++) { m.mat('metal', r() < .5 ? 'rust' : 'concrete_worn', mx(pick(r, [MC.rust, MC.alloy, MC.concrete, MC.vaultBlue]), MC.graphite, .2 + r() * .3), { wear: .7, seed: i * 31 }); const R0 = .35 + r() * .8, Z = q0.t + f * (q0.b + 1.6 + R0), e = q0.y1 * (.7 + r() * .3); m.tube(px + i * 2.2, 0, Z, R0, e, R0, lod > 1 ? 10 : 6, false); m.limb([[px + i * 2.2, e, Z], [px + i * 2.2, e + 1.4, Z], [px + i * 2.2, e + 1.4, q0.t]], [R0, R0, R0], lod > 1 ? 8 : 5); }
    // 外挂电梯井
    { const q = S[1], d = r() < .5 ? 1 : -1; m.mat('curtain', 'concrete', mx(MC.alloy, MC.graphite, .4), { lit: .9 * lit, seed: 3 }); m.box(q.s + d * (q.a + 2.6), 0, q.t + q.b * .3, 2.4, q.y1 + 4, 2.4); steel(m, r); for (let Y = 8; Y < q.y1; Y += 14) m.box(q.s + d * (q.a + 2.6), Y, q.t + q.b * .3, 2.8, Y + .7, 2.8); }
    // 低处贴满的小屋：铁皮盒子，出挑一两米，高低乱排
    const low = S[0], N = lod > 1 ? 34 : 0; for (let i = 0; i < N; i++) { const side = Math.floor(r() * 4), long = side & 1, d = side < 2 ? 1 : -1, w = 1.6 + r() * 2.2, D = .9 + r() * 1.1, H = 2.5 + r() * .5, Y = low.y0 + 7 + Math.floor(r() * (low.y1 - 7) / 3) * 3, u = (r() - .5) * 1.8 * (long ? low.b : low.a), X = long ? low.s + d * (low.a + D) : low.s + u, Z = long ? low.t + u : low.t + d * (low.b + D); if (Y + H > low.y1 + 5) continue; m.mat('shack', pick(r, ['corrugated', 'rust', 'plaster'] as Layer[]), jit(r, pick(r, [mx(MC.alloy, MC.rust, .4), mx(MC.canvas, MC.concrete, .5), mx(MC.vaultBlue, MC.concrete, .6), mx(MC.concrete, MC.graphite, .3)]), .1), { seed: r() * 255, wear: .8, lit: .8 * lit }); m.box(X, Y, Z, long ? D : w, Y + H, long ? w : D, { bottom: true }); }
    for (const q of N0) { const f = q.f; m.frame(x, y, z, ux * f, uz * f); if (q.k === 0) blade(m, q.s, q.y, q.t, q.word, q.w, q.col, .8, q.seed, lod); else if (q.k === 1) row(m, q.s, q.y, q.t, q.word, q.w, q.col, .8, q.seed, lod); else icon(m, q.k - 2, q.s, q.y, q.t, q.w, q.col, .8, q.seed, lod); } m.frame(x, y, z, ux, uz);
    if (lod < 2) return;
    // 近景：屋顶栏杆、碟形天线、晾着的布、散热扇、底层雨棚
    for (const q of S) { if (q.a < 9) continue; steel(m, r); for (const [s0, t0, s1, t1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) for (const e of [.55, 1.1]) m.bar([q.s + s0 * q.a, q.y1 + e, q.t + t0 * q.b], [q.s + s1 * q.a, q.y1 + e, q.t + t1 * q.b], .06); for (let i = 0; i < 6; i++) { const X = q.s + (r() - .5) * 1.6 * q.a, Z = q.t + (r() - .5) * 1.6 * q.b, t = r(); if (t < .5) { m.mat('plant', 'concrete_panel', mx(MC.alloy, MC.concrete, r()), { seed: i, wear: .5, lit: 0 }); m.box(X, q.y1, Z, 1.2 + r() * 2, q.y1 + 1.4 + r() * 1.6, 1 + r() * 1.4); } else if (t < .75) { m.mat('metal', 'rust', mx(MC.concrete, MC.alloy, .5), { wear: .6 }); m.tube(X, q.y1 + .8, Z, 1.3, q.y1 + 3.6, 1.3, 12); } else { steel(m, r); m.bar([X, q.y1, Z], [X, q.y1 + 4 + r() * 6, Z], .1); } } }
    m.mat('plain', 'corrugated', mx(MC.canvas, MC.rust, .3), { wear: .8, seed: 9 }); for (let i = 0; i < 16; i++) { const d = i & 1 ? 1 : -1, u = low.s + ((i >> 1) / 7 - .5) * 1.85 * low.a, Z = low.t + d * low.b; m.mat('plain', pick(r, ['corrugated', 'rust'] as Layer[]), mx(pick(r, [MC.canvas, MC.vaultBlue, MC.rust, MC.olive]), MC.concrete, .3), { wear: .8, seed: i }); const w = low.a * .11, Y = 3.4 + r() * .8; m.quad([[u - w, Y, Z], [u + w, Y, Z], [u + w, Y - .7, Z + d * 2.6], [u - w, Y - .7, Z + d * 2.6]], [0, 1, 0], [[0, 0], [w * 2, 0], [w * 2, 2.7], [0, 2.7]]); m.quad([[u - w, Y - .06, Z], [u + w, Y - .06, Z], [u + w, Y - .76, Z + d * 2.6], [u - w, Y - .76, Z + d * 2.6]], [0, -1, 0], [[0, 0], [w * 2, 0], [w * 2, 2.7], [0, 2.7]]); if (lit && r() < .6) { m.mat('lamp', 'concrete', MC.ceramic, { lit: 1 }); m.box(u, Y - .5, Z + d * .8, .5, Y - .42, .08, { bottom: true }); } }
  } };
}
/** 两栋楼之间的钢桥：封闭的走廊挂在桁架里 */
export function bridge(x0: number, z0: number, x1: number, z1: number, h: number, w: number, seed: number): Item {
  const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L; return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: L / 2 + 3, min: 0, build(m, y, lod) {
    const r = rng(seed); m.frame((x0 + x1) / 2, y, (z0 + z1) / 2, ux, uz); m.mat('ribbon', 'concrete', mx(MC.alloy, MC.graphite, .3 + r() * .3), { seed, wear: .5, lit: .7 }); m.box(0, h, 0, L / 2, h + 4.2, w, { bottom: true }); if (lod < 1) return; steel(m, r); const n = Math.max(2, Math.round(L / 9)); for (const d of [-1, 1]) { for (const e of [-.4, 5.4]) m.bar([-L / 2, h + e, d * (w + .5)], [L / 2, h + e, d * (w + .5)], .55); for (let i = 0; i < n; i++) { const a = -L / 2 + L * i / n, b = a + L / n; m.bar([a, h + (i & 1 ? 5.4 : -.4), d * (w + .5)], [b, h + (i & 1 ? -.4 : 5.4), d * (w + .5)], .32); } }
    if (lod > 1) { m.mat('metal', 'rust', mx(MC.rust, MC.alloy, .4), { wear: .7, seed: 5 }); for (const e of [-1, 1]) m.limb([[-L / 2, h - 1.4, e], [L / 2, h - 1.4, e]], [.45, .45], 8); }
  } };
}
