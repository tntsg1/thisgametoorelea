// 理想城的几处设施：嵌在河床里的取水管道（420）、氦三聚变电站（415）、机场里停着的飞行器（420、518）。
// 写到的只有“取水管道嵌在河床里”“用氦三聚变堆”“虎鲸能悬停、垂直起降”；泵站、电站的位置和样子是推测
import { rng } from '../../../../shared/noise.ts';
import { M, pick } from '../../city.ts';
import { bx, lampRow, place, street, type Item } from '../../kit.ts';
import type { Mesh } from '../../mesh.ts';
import { C as MC, mx } from '../../pal.ts';
import type { P } from '../../poly.ts';
import { FUSION, INTAKE, V } from './plan.ts';
import { BLACK, CLEAN, GREY, SILVER, WHITE } from './towers.ts';

const frameOf = (p: P[]) => { const [A, B, , D] = p, L = Math.hypot(B[0] - A[0], B[1] - A[1]), W = Math.hypot(D[0] - A[0], D[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, vx = (D[0] - A[0]) / W, vz = (D[1] - A[1]) / W; return { L, W, ux, uz, vx, vz, ang: Math.atan2(uz, ux), at: (s: number, t: number): P => [A[0] + ux * s + vx * t, A[1] + uz * s + vz * t] }; };
const N = V(0, 1).map(v => v / 1000) as P;

/** 一根取水管：从泵站出来，贴着河滩往下走，半截埋进河床，头上是带格栅的取水口 */
const pipe = (x: number, z: number, L: number, seed: number): Item => ({ x: x + N[0] * L / 2, z: z + N[1] * L / 2, r: L * .56, min: 1, wet: true, build(m, _y, lod, gy) {
  const R = 7.5, n = lod > 1 ? 22 : 8, p: number[][] = [], at = (d: number): number[] => { const X = x + N[0] * d, Z = z + N[1] * d; return [X, Math.max(gy(X, Z) + (d < 60 ? R + 2 : 1.6), -14), Z]; }; for (let i = 0; i <= n; i++) p.push(at(L * i / n)); m.frame(0, 0, 0); m.mat('panelwall', 'concrete', SILVER[1], { seed, wear: .3, green: .12 }); m.limb(p, p.map(() => R), lod > 2 ? 18 : lod > 1 ? 12 : 7, true); if (lod < 2) return;
  m.mat('metal', 'concrete', GREY[1], { seed, wear: .35 }); for (let d = 24; d < L; d += 46) { const a = at(d), b = at(d + 3); m.limb([a, b], [R + .9, R + .9], 14, true); } const e = at(L); m.frame(e[0], e[1], e[2], N[0], N[1]); m.mat('metal', 'concrete', BLACK[1], { seed, wear: .3 }); m.box(6, -R - 4, 0, 11, R + 5, 13); m.mat('metal', 'rust', mx(MC.rust, MC.graphite, .5), { wear: .5 }); for (let k = -11; k <= 11; k += 2.2) m.box(17.3, -R, k, .3, R + 3, .3);
} });
export const intake = place('lx:intake', INTAKE, [], (_ch, e) => {
  const f = frameOf(INTAKE), conc = mx(MC.concrete, MC.alloy, .3, .96); e.areas.push({ p: [f.at(0, 0), f.at(f.L, 0), f.at(f.L, 150), f.at(0, 150)], c: conc }); for (let i = 0; i < 6; i++) { const s = 90 + i * (f.L - 180) / 5, p = f.at(s, 118); e.items.push(pipe(p[0], p[1], 620 + (i % 3) * 90, i)); const q = f.at(s, 78); e.blds.push(bx(q[0], q[1], 34, 27, 26, 'plant', 'concrete_panel', WHITE[i % 3], { ...CLEAN, lit: .7, seed: 40 + i }, f.ang)); const w = f.at(s, 30); e.items.push(valve(w[0], w[1], f.ux, f.uz, i)); }
  e.streets.push(street([f.at(10, 134), f.at(f.L - 10, 134)], 6)); lampRow(e.items, [f.at(10, 143), f.at(f.L - 10, 143)], 40);
});
/** 泵站背后上到城里的竖管和阀组 */
const valve = (x: number, z: number, ux: number, uz: number, seed: number): Item => ({ x, z, r: 40, min: 1, build(m, y, lod) { m.frame(x, y, z, ux, uz); m.mat('metal', 'concrete', SILVER[1], { seed, wear: .15 }); for (const s of [-16, 0, 16]) { m.limb([[s, 0, 30], [s, 11, 24], [s, 13, 8], [s, 24, -14], [s, 52, -22]], [4, 4, 4, 4, 4], lod > 1 ? 12 : 6); if (lod > 1) { m.mat('metal', 'concrete', GREY[1], { seed, wear: .15 }); m.tube(s, 0, 30, 6, 5, 6, 12); m.box(s, 13, 8, 5.4, 19, 2.6); m.limb([[s - 3.6, 21, 8], [s + 3.6, 21, 8]], [.5, .5], 6); m.mat('metal', 'concrete', SILVER[1], { seed, wear: .15 }); } } } });

/** 聚变堆厂房：厚壁圆厅，外面一圈磁体冷却管 */
export function torus(m: Mesh, R: number, lod: number, seed: number) {
  const n = lod > 1 ? 28 : 12; m.mat('panelwall', 'concrete', WHITE[1], { seed, wear: .1 }); m.tube(0, -3, 0, R, 34, R, n); m.tube(0, 34, 0, R * .97, 52, R * .74, n); m.tube(0, 52, 0, R * .74, 60, R * .4, n); m.mat('metal', 'concrete', GREY[0], { seed, wear: .1 }); m.tube(0, 60, 0, R * .22, 74, R * .2, n); if (!lod) return;
  m.mat('armor', 'concrete_panel', SILVER[0], { seed, wear: .1 }); const k = 18; for (let i = 0; i < k; i++) { const a = i / k * 6.28318, c = Math.cos(a), s = Math.sin(a); m.frameBox(c * (R + 3), 0, s * (R + 3), c, s, 4.5, 38, 2.2); if (lod > 1) m.limb([[c * (R + 6), 34, s * (R + 6)], [c * R * .86, 52, s * R * .86], [c * R * .3, 64, s * R * .3]], [1.7, 1.7, 1.7], 7); } if (lod < 2) return; m.mat('metal', 'concrete', mx(MC.vaultBlue, MC.alloy, .5), { seed, wear: .15 }); for (const y of [9, 15, 21]) { const p: number[][] = []; for (let i = 0; i <= n; i++) { const a = i / n * 6.28318; p.push([Math.cos(a) * (R + 9), y, Math.sin(a) * (R + 9)]); } m.limb(p, p.map(() => 1.5), 6); }
  m.mat('lamp', 'concrete', [.74, .87, 1], { lit: 1 }); for (let i = 0; i < k; i += 2) { const a = (i + .5) / k * 6.28318; m.frameBox(Math.cos(a) * (R + .3), 28, Math.sin(a) * (R + .3), Math.cos(a), Math.sin(a), .3, .7, 2); }
}
export const fusion = place('lx:fusion', FUSION, [], (_ch, e) => {
  const f = frameOf(FUSION), r = rng(415); e.areas.push({ p: FUSION, c: mx(MC.concrete, MC.alloy, .35, .9) }); e.streets.push(street([f.at(20, 40), f.at(f.L - 20, 40), f.at(f.L - 20, f.W - 30), f.at(20, f.W - 30), f.at(20, 40)], 6)); lampRow(e.items, [f.at(30, 52), f.at(f.L - 30, 52)], 40); lampRow(e.items, [f.at(30, f.W - 42), f.at(f.L - 30, f.W - 42)], 40);
  for (let i = 0; i < 3; i++) { const p = f.at(140 + i * 190, 170), q = f.at(140 + i * 190, 330); e.items.push({ x: p[0], z: p[1], r: 88, min: 0, build(m, y, lod) { m.frame(p[0], y, p[1], f.ux, f.uz); torus(m, 66, lod, i); } }); e.blds.push(bx(q[0], q[1], 72, 38, 42, 'plant', 'concrete_panel', pick(r, SILVER), { ...CLEAN, m: M.Shed, rtint: WHITE[1], lit: .7, seed: 60 + i }, f.ang)); // 汽机厂房、散热塔、变压器
    const c = f.at(140 + i * 190, 440); e.items.push({ x: c[0], z: c[1], r: 60, min: 0, build(m, y, lod) { m.frame(c[0], y, c[1], f.ux, f.uz); for (const s of [-44, 44]) { m.mat('panelwall', 'concrete', WHITE[0], { seed: i, wear: .1 }); const n = lod > 1 ? 24 : 10; m.tube(s, 6, 0, 30, 40, 22, n, false); m.tube(s, 40, 0, 22, 70, 24, n, false); m.mat('metal', 'concrete', BLACK[1], { wear: .1 }); m.tube(s, -1, 0, 27, 7, 27, n); if (lod > 1) { m.mat('panelwall', 'concrete', GREY[0], { wear: .1 }); for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, b = a + .2; m.bar([s + Math.cos(a) * 31, -1, Math.sin(a) * 31], [s + Math.cos(b) * 29.6, 8, Math.sin(b) * 29.6], 1.3); } } } } }); }
  for (let i = 0; i < 9; i++) { const p = f.at(70 + i * 58, f.W - 70); e.items.push({ x: p[0], z: p[1], r: 16, min: 2, build(m, y) { m.frame(p[0], y, p[1], f.ux, f.uz); m.mat('metal', 'concrete', GREY[0], { seed: i, wear: .2 }); m.box(0, 0, 0, 9, 7.5, 5); for (const s of [-6, -3.6, 3.6, 6]) m.box(s, .6, 5.8, .8, 6.6, .9); m.mat('plain', 'concrete', mx(MC.rust, MC.ceramic, .35), { wear: .1 }); for (const s of [-5, 0, 5]) { m.tube(s, 7.5, 0, .7, 12, .4, 8); } } }); }
});

/** 停着的垂直起降飞行器（420 的虎鲸一类）：宽机身、四具涵道、短翼、尾门。大约二十四米长 */
export function craft(x: number, y: number, z: number, ux: number, uz: number, seed: number): Item {
  return { x, z, r: 20, min: 1, build(m, _y, lod) {
    const c = [BLACK[1], GREY[0], WHITE[1], GREY[1]][seed % 4], sec = (s: number, a: number, h0: number, h1: number): number[][] => [[s, h0, -a * .7], [s, h0 + (h1 - h0) * .35, -a], [s, h0 + (h1 - h0) * .75, -a * .86], [s, h1, -a * .4], [s, h1, a * .4], [s, h0 + (h1 - h0) * .75, a * .86], [s, h0 + (h1 - h0) * .35, a], [s, h0, a * .7]], S = [sec(12, .7, 2.3, 3.2), sec(9.6, 1.9, 1.6, 4.4), sec(5, 2.6, 1.3, 5.3), sec(-5, 2.6, 1.3, 5.3), sec(-10, 1.9, 2.6, 5.1), sec(-12.4, 1.1, 3.8, 4.8)]; m.frame(x, y, z, ux, uz);
    m.mat('metal', 'concrete', c, { seed, wear: .15 }); for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < 8; k++) { const l = (k + 1) % 8, q = [S[i][k], S[i][l], S[i + 1][l], S[i + 1][k]]; m.poly(q); } m.poly(S[0]); m.poly([...S[5]].reverse()); m.box(-10.6, 4.9, 0, 1.5, 8, .22); m.box(-11.2, 7.6, 0, 1.2, 7.9, 3.2, { bottom: true }); for (const e of [-1, 1]) { m.box(5.6, 4.3, e * 4.4, 1.2, 4.7, 2.2, { bottom: true }); m.box(-5.6, 4.3, e * 4.4, 1.4, 4.7, 2.2, { bottom: true }); }
    m.mat('metal', 'concrete', BLACK[0], { seed, wear: .15 }); for (const s of [5.6, -5.6]) for (const e of [-1, 1]) { m.tube(s, 3.5, e * 7.6, 2.1, 5.4, 2.25, lod > 1 ? 16 : 8); if (lod > 1) { m.mat('metal', 'concrete', GREY[0], { wear: .1 }); m.tube(s, 5.42, e * 7.6, .5, 5.9, .2, 8); for (let k = 0; k < 5; k++) { const a = k * 1.2566 + seed; m.bar([s, 5.5, e * 7.6], [s + Math.cos(a) * 1.9, 5.5, e * 7.6 + Math.sin(a) * 1.9], .34, .06); } m.mat('metal', 'concrete', BLACK[0], { wear: .15 }); } }
    if (lod < 2) return; m.mat('curtain', 'concrete', [.05, .06, .075], { seed, wear: .05 }); m.poly([[11.4, 3.0, -.95], [9.7, 4.35, -1.3], [9.7, 4.35, 1.3], [11.4, 3.0, .95]]); for (const e of [-1, 1]) m.box(7.6, 3.6, e * 2.2, 1.2, 4.3, .06); m.mat('metal', 'concrete', BLACK[1], { wear: .2 }); for (const [s, e] of [[8, 0], [-4, 1.9], [-4, -1.9]]) { m.bar([s, 1.5, e], [s, .5, e], .3); m.box(s, 0, e, .5, .8, .24); } m.mat('glow', 'concrete', [1, .12, .02], { lit: .9 }); m.box(-10.6, 8, 0, .2, 8.2, .12); m.mat('glow', 'concrete', [.8, .92, 1], { lit: .8 }); for (const e of [-1, 1]) m.box(-5.6, 4.45, e * 9.9, .15, 4.6, .06);
  } };
}
