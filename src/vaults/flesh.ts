// 菌体和岩土的画法，母巢剖面专用：实心的菌壁和岩体（剖开后能看到断面）、菌毯、菌索、触须、孢囊、黏液、建筑废料、战斗机残骸。
// 原文：猩红色菌块、消化袋内壁上一根根触须（636）、黑色黏液、塞满沙土的猩红色菌室（637）、铺满通道的菌毯和子实体（262、265、633）。孢囊、褶皱、断面里的纤维是推测。
import { HULL_JET, CANOPY, tendril, type V3 } from '../shared/maw.ts';
import { clamp, mix, noise2, noise3, rng, smooth } from '../shared/noise.ts';
import { lin, MAT } from '../shared/style.ts';
import { M, type Kit, type RGB } from './kit.ts';
const { sin, cos, PI, hypot, max, min, sqrt, abs } = Math, TAU = PI * 2;
/** 材质色换成建模工具的顶点色（开方编码），g 是明暗倍数 */
export const tone = (k: keyof typeof MAT, g = 1): RGB => lin(MAT[k]).map(v => min(1, sqrt(v * g))) as RGB;
export const mx = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map(i => sqrt(mix(a[i] ** 2, b[i] ** 2, clamp(t)))) as RGB;
export const SCAR = tone('scarlet', .9), RED = tone('flesh', 1.15), DARK = tone('fleshDark'), PALE = tone('fleshPale', .8), ICHOR = tone('ichor', .8), SAND = tone('sand', .3), SOIL = tone('soil', .6), CONC = tone('concrete', .26), STEEL = tone('alloy', .75), RUST = tone('rust', .8);

/** 绕竖轴的闭合实心体：prof 是一圈轮廓上的 [半径, 高度]，从空腔底部往上、过顶面往外、沿外侧往下。at 可以把每个点挪开；首尾自动接上 */
export function solid(k: Kit, prof: number[][], n: number, at: (a: number, r: number, y: number, j: number) => V3, dye?: (p: V3, j: number, i: number) => number[], crease = 60) {
  const P = [...prof, prof[0]].map(([r, y], j) => Array.from({ length: n }, (_, i): V3 => at(i / n * TAU, r, y, j === prof.length ? 0 : j))); k.grid(P, { close: true, crease, dye: dye && ((j, i) => dye(P[j][i], j === prof.length ? 0 : j, i)) });
}
/** 沿折线按间距重新取点；curve 为真时取光滑曲线 */
export function fine(p: number[][], step: number, curve = false): number[][] {
  const o: number[][] = [p[0]]; for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], m = max(1, Math.round(hypot(...a.map((v, q) => b[q] - v)) / step)), z = p[max(0, i - 1)], c = p[min(p.length - 1, i + 2)]; for (let j = 1; j <= m; j++) { const t = j / m; o.push(a.map((v, q) => curve ? .5 * (2 * v + (b[q] - z[q]) * t + (2 * z[q] - 5 * v + 4 * b[q] - c[q]) * t * t + (3 * v - z[q] - 3 * b[q] + c[q]) * t * t * t) : v + (b[q] - v) * t)); } } return o;
}
/** 岩土的颜色按深度走：细沙、表土、风化层、基岩。断面的层理在着色器里画，这里只管露在外面的面 */
export const earth = (p: V3): number[] => { const d = -p[1] + noise2(p[0] / 17, p[2] / 17, 81) * 2.5, n = .5 + .5 * noise3(p[0] / 4, p[1] / 3, p[2] / 4), c = d < 1.4 ? SAND : d < 12 ? SOIL : mx(SOIL, CONC, smooth(12, 34, d)), g = .8 + .34 * n; return [c[0] * g, c[1] * g, c[2] * g, .7 + .3 * n]; };
/** 岩体表面的凹凸：按法向大致往外挪 */
export const chip = (a: number, r: number, y: number, k: number): V3 => { const c = cos(a), s = sin(a), q = k * (noise3(c * r / 7, y / 5, s * r / 7) + .5 * noise3(c * r / 2.6, y / 2.2, s * r / 2.6 + 9)); return [c * (r + q), y + q * .5, s * (r + q)]; };

/** 一根菌索：粗的一头在前。沿途粗细不匀，颜色往梢头变深 */
export function cord(k: Kit, pts: number[][], r0: number, r1: number, seed: number, o: { n?: number; step?: number; c?: RGB; t?: RGB; cap?: boolean } = {}) {
  const P = fine(pts, o.step ?? 1.5, true), a = o.c ?? RED, b = o.t ?? DARK, m = P.length - 1; k.m(M.Flesh); k.sweep(P, t => mix(r0, r1, t) * (1 + .22 * noise2(t * m * .5, seed, 82) + .1 * noise2(t * m * 1.7, seed, 83)), o.n ?? 9, { cap: o.cap ?? true, dye: j => { const t = j / (m + 2), c = mx(a, b, t * .8 + .3 * noise2(t * m * .4, seed, 84)); return [...c, .9]; } });
}
/** 触须的几种样子，长在原点，朝 +x 伸出，长约 1 米乘以 s。droop 为真是枯死后垂下来的 */
export const KINDS = 6;
export const feeler = (k: Kit, v: number, p: V3, d: V3, s: number, pale = false, limp = false) => k.pose(p, [0, -Math.atan2(d[2], d[0]), 0], () => k.pose([0, 0, 0], [0, 0, Math.atan2(d[1], hypot(d[0], d[2]))], () => k.inst(`触须${v % KINDS}${pale ? '淡' : ''}${limp ? '垂' : ''}`, 0, 0, 0, 0, () => {
  const { pts, rad } = tendril([0, 0, 0], 0, 0, limp ? 7 : 9.5, .46, 40 + v % KINDS, 20, limp ? .22 : .62, limp ? 1.9 : 0), m = pts.length - 1; k.m(M.Flesh); k.live(limp ? 0 : 14, () => k.sweep(pts, t => rad[Math.round(t * m)] * (1 + 1.3 * Math.exp(-t * 16)) * (limp ? .72 : 1), 9, { cap: true, dye: j => { const t = j / (m + 2), c = pale ? mx(PALE, SCAR, .25 + .4 * (1 - t)) : mx(SCAR, DARK, t * .75); return [...c, .55 + .45 * smooth(0, .12, t)]; } }));
}, s)));
/** 一簇孢囊：半透明的薄壁鼓包，原文只说有子实体，外形是推测 */
export const pods = (k: Kit, v: number, x: number, y: number, z: number, s: number) => k.inst(`孢囊${v % 4}`, x, y, z, v * 2.4, () => { const r = k.rnd; k.lod(0); k.m(M.Flesh); for (let i = 0; i < 7; i++) { const a = r() * TAU, q = i ? .35 + r() * .8 : 0, R = (i ? .2 + r() * .32 : .62), h = R * (1.2 + r() * .7), c = mx(SCAR, i % 3 ? RED : PALE, .3 + r() * .4), P: V3[][] = []; for (let j = 0; j <= 7; j++) { const t = j / 7 * PI * .5, w = R * (cos(t) ** .7) * (1 + .1 * sin(j * 2)) * (j ? 1 : .72); P.push(Array.from({ length: 10 }, (_, e): V3 => { const b = -e / 10 * TAU; return [cos(a) * q + cos(b) * w, -.1 + sin(t) * h * 1.25, sin(a) * q + sin(b) * w]; })); } k.grid(P, { close: true, crease: 80, dye: j => [...mx(c, DARK, j > 5 ? .55 : .1), .55 + .06 * j] }); } }, s);
/** 贴着隧道内壁的一层菌毯。ring 是断面上的点（u 横向、v 向上，从左上绕过底部到右上），路线沿 x。菌毯厚的地方盖住墙，薄的地方缩到墙里面去 */
export function blanket(k: Kit, x0: number, x1: number, ring: (t: number) => [number, number, number, number], seed: number, cover: number, step = 1, m = 20) {
  const n = max(2, Math.round((x1 - x0) / step)), P: V3[][] = [], T: number[][] = []; for (let j = 0; j <= n; j++) { const x = x0 + (x1 - x0) * j / n, row: V3[] = [], th: number[] = []; for (let i = 0; i <= m; i++) { const t = i / m, [u, v, nu, nv] = ring(t), low = 1 - abs(t - .5) * 2, h = clamp((cover + .55 * low - .62 + .62 * noise3(x / 5.2, t * 5 + seed, seed * 3.1) + .24 * noise3(x / 1.5, t * 14, seed)) * .85, -.16, .85); th.push(h); row.push([x, v + nv * h, u + nu * h]); } P.push(row); T.push(th); }
  k.m(M.Flesh); k.grid(P, { crease: 70, dye: (j, i) => { const h = T[j][min(i, m)]; return [...mx(mx(DARK, RED, .5), h > .45 ? SCAR : RED, smooth(0, .55, h)), .75 + .25 * smooth(-.05, .4, h)]; } });
}
/** 黑色黏液的水面：不规则的一滩，边缘薄 */
export const pool = (k: Kit, x: number, y: number, z: number, rx: number, rz: number, seed: number) => { const n = 40, P = [0, .5, .85, 1].map((q, j) => Array.from({ length: n }, (_, i): V3 => { const a = -i / n * TAU, w = q * (1 + .26 * noise2(cos(a) * 1.6 + seed, sin(a) * 1.6, 85) + .1 * noise2(cos(a) * 5, sin(a) * 5 + seed, 86)); return [x + cos(a) * rx * w, y - (j === 3 ? .12 : 0), z + sin(a) * rz * w]; })).reverse(); k.m(M.Plain, ICHOR); k.live(8, () => k.grid(P, { close: true, crease: 80 }), .3); };
/** 建筑废料：碎混凝土带钢筋、断梁、砖、土块。v 0–7 */
export const waste = (k: Kit, v: number, x: number, y: number, z: number, s: number, tilt = 0) => k.pose([x, y, z], [tilt, v * 1.7 + x, tilt * .7], () => k.inst(`废料${v % 8}`, 0, 0, 0, 0, () => {
  const r = k.rnd, w = 1 + r() * 1.1, h = .28 + r() * .5, d = .7 + r() * .8, V = Array.from({ length: 3 }, (_, j) => Array.from({ length: 9 }, (_, i): V3 => { const a = i / 9 * TAU, q = .62 + r() * .38, e = j === 1 ? 1.06 : .92; return [cos(a) * w * q * e, (j - 1) * h * .5 + (r() - .5) * .08, -sin(a) * d * q * e]; }));
  if (v % 8 === 6) { k.m(M.Rust, RUST); k.pose([0, 0, 0], [0, 0, .08], () => { k.box(0, -.14, 0, 5.4, .03, .3, { bottom: true, b: 0 }); k.box(0, .12, 0, 5.4, .03, .3, { bottom: true, b: 0 }); k.box(0, -.12, 0, 5.4, .24, .03, { b: 0 }); }); return; }
  if (v % 8 === 7) { k.m(M.Dirt, SOIL); k.dome(0, -.3, 0, w * 1.3, .9, d * 1.3, 12, 5); return; }
  k.m(v % 3 ? M.Concrete : M.Worn, mx(CONC, SOIL, .15 + r() * .55)); const mid = (y: number): V3[] => Array.from({ length: 9 }, () => [0, y, 0]); k.grid([mid(-h * .5), V[0], V[1], V[2], mid(h * .5)], { close: true, crease: 26 });
  k.m(M.Rust, RUST); for (let i = 0; i < 5; i++) { const a = r() * TAU, e = .5 + r() * .5; k.sweep([[cos(a) * w * .5, 0, -sin(a) * d * .5], [cos(a) * w, .05 * i, -sin(a) * d], [cos(a) * (w + e * .7), .1 + r() * .3, -sin(a) * (d + e * .6)], [cos(a) * (w + e), r() * .7 - .2, -sin(a) * (d + e)]], .016, 5, { smooth: 2 }); }
}, s));

/** 凌云战斗机：只剩机身、机炮、发动机和半截尾翼，机头朝 +x，原点在机身中段。外形是推测 */
export function jet(k: Kit) {
  const C = 5.4, ring = (d: number, r: number, y: number, n = 20): V3[] => Array.from({ length: n }, (_, i): V3 => { const a = i / n * TAU, w = r * (1 + .16 * cos(a) ** 2 - .1 * max(0, -sin(a)) ** 2); return [C - d, y + sin(a) * w * .94, cos(a) * w * 1.06]; }), steel = tone('alloy', 1.15), soot = tone('graphite', .5);
  k.m(M.Metal, steel); const H = fine(HULL_JET, .35, true); k.grid(H.map(([d, r, y]) => ring(d, r, y)), { close: true, crease: 40, dye: (j, i) => { const g = 1 - .5 * smooth(.5, 1, noise3(j * .3, i * .5, 3)) * smooth(6, 14, j); return [...mx(steel, soot, 1 - g), 1]; } });
  k.m(M.Metal, soot); k.grid([ring(9.7, .52, .04), ring(9.2, .4, .04), ring(8.4, .34, .04), ring(8.4, .01, .04)], { close: true, crease: 40 }); k.m(M.Metal, STEEL); k.grid([ring(9.68, .52, .04), ring(9.95, .47, .04), ring(9.95, .43, .04), ring(9.6, .42, .04)], { close: true, crease: 20 });
  k.m(M.Plain, tone('glass', .7)); k.grid(CANOPY.map(([d, w, t]) => Array.from({ length: 9 }, (_, i): V3 => { const a = i / 8 * PI; return [C - d, .42 + (t - .42) * sin(a) ** .8, cos(a) * w]; })), { crease: 60 });
  k.m(M.Metal, STEEL); for (const s of [-1, 1]) { k.extrude([[-1.6, -.05], [1, -.05], [1.25, .02], [.8, .05], [-1.5, .05]], s > 0 ? .7 : -1.15 - .2, s > 0 ? 1.1 : -.7, { b: 0 }); k.pose([.9, -.15, s * .78], [0, 0, 0], () => k.box(0, -.2, 0, 1.5, .46, .2, { bottom: true, b: .05 })); }
  k.m(M.Metal, steel); k.put(0, 0, 0, 0, () => { k.extrude([[-4.4, .55], [-2.6, .62], [-3.3, 1.55], [-3.9, 1.42], [-4.1, 1.2]], -.05, .05, { b: 0 }); for (const s of [-1, 1]) k.pose([-3.7, .05, s * .55], [s * PI / 2, 0, 0], () => k.extrude([[-.7, 0], [.8, 0], [.1, s > 0 ? 1.5 : .8], [-.6, s > 0 ? 1.55 : .6]], -.035, .035, { b: 0 })); });
  k.m(M.Metal, soot); k.pose([4.4, -.24, .28], [0, 0, PI / 2], () => k.cyl(0, -1.2, 0, .045, 1.3, { n: 8 }));
}
export { rng, noise2, noise3, smooth, mix, clamp };
