// 天都各文件共用的画法和颜色。样子都是推测。
import { M } from '../../city.ts';
import { awning } from '../baiyue/kit.ts';
import { junk, laundry, rubble, tent, truck } from '../../north/kit.ts';
import { goods, slim, wagon } from '../luoye/lib.ts';
import { person } from '../xizhou/folk.ts';
import { DARK, IRON, MC, PI, Pen, Site, T as TT, WOOD, abs, arch, balustrade, column, cornice, cos, dome, face, floor, hypot, jig, max, min, mix, mx, parapet, rng, round, sin, type Era, type Mesh, type P, type RGB } from '../yinyue/kit.ts';
import { near2 } from '../yinyue/town.ts';
import { plain } from './plan.ts';

export { arcade } from '../yinyue/kit.ts';
export { At, freighter, boat, ferry } from '../haiya1/lib.ts';
export { banner, folk, lamp3 } from '../xifan/kit.ts';
export { basin, flowerbed, lion, steps } from '../xiongshi/kit.ts';
export { bricks, bushes, cement, container, crate, crater, digger, fence, fire, flag, lampPost, lattice, razor, sandbags, tower, trees, wheel } from '../../north/kit.ts';
export { cow2 } from '../jinjialun/beasts.ts';
export { mass } from '../yinyue/marks.ts';
export { tree } from '../yinyue/rural.ts';
export { palm } from '../shutiao/flora.ts';
export { M, DARK, IRON, MC, PI, Pen, Site, TT, WOOD, abs, arch, awning, balustrade, column, cornice, cos, dome, face, floor, goods, hypot, jig, junk, laundry, max, min, mix, mx, near2, parapet, person, rng, round, rubble, sin, slim, tent, truck, wagon, type Era, type Mesh, type P, type RGB };
export const LIT = .7, TAU = PI * 2;

/** 刷墙的颜色：石灰白、米黄、赭黄、淡粉、淡蓝、泥黄 */
export const WASH: RGB[] = [mx(MC.ceramic, MC.sand, .2, 1), mx(MC.sand, MC.ceramic, .5, 1.02), mx(MC.hazard, MC.ceramic, .58, .96), mx(mx(MC.rust, MC.sand, .4), MC.ceramic, .52, 1), mx(mx(MC.vaultBlue, MC.olive, .25), MC.ceramic, .66, .98), mx(MC.sand, MC.soil, .24, 1)];
/** 黄泥墙 */ export const MUD: RGB[] = [mx(MC.sand, MC.soil, .3, 1), mx(MC.soil, MC.sand, .52, 1), mx(MC.sand, MC.canvas, .4, .94), mx(MC.rust, MC.sand, .72, .95)];
/** 屋瓦：橙红到褐，旧的发黑 */ export const TILE: RGB[] = [mx(MC.rust, MC.sand, .3, 1.02), mx(MC.rust, MC.canvas, .28, .94), mx(MC.rust, MC.soil, .32, .92), mx(MC.rust, MC.graphite, .24, .92), mx(MC.rust, MC.sand, .46, .98)];
export const BRICK: RGB[] = [mx(MC.rust, MC.sand, .3, .96), mx(MC.rust, MC.concrete, .26, .92), mx(MC.rust, MC.canvas, .3, .9)];
/** 木头：柱子、阳台、窗板 */ export const TEAK: RGB = mx(MC.soil, MC.rust, .26, .74), TEAK2: RGB = mx(MC.soil, MC.graphite, .3, .7), PALEWOOD: RGB = mx(MC.sand, MC.soil, .4, .86);
/** 城墙的石头和土砖 */ export const WALLC: RGB = mx(mx(MC.sand, MC.concrete, .4), MC.rust, .1, .9), WALL2: RGB = mx(MC.concrete, MC.soil, .3, .86);
export const MARBLE: RGB = mx(MC.ceramic, MC.sand, .1, 1.03), MARB2: RGB = mx(MC.ceramic, MC.concrete, .2, .98), PAVE: RGB = mx(MC.sand, MC.concrete, .42, .98), PAVE2: RGB = mx(MC.ceramic, MC.sand, .4, .96), PAVE3: RGB = mx(mx(MC.rust, MC.sand, .4), MC.concrete, .3, .92), EARTH: RGB = mx(MC.soil, MC.sand, .48, .98), GREY: RGB = mx(MC.concrete, MC.graphite, .24, .9);
/** 皇室：朱红和金；婆罗国：深绿、白 */ export const VERM: RGB = mx(MC.scarlet, MC.rust, .25, .92), GILT: RGB = mx(MC.hazard, MC.sand, .3, .98), NATION: RGB = mx(MC.olive, MC.vaultBlue, .22, .82), WHITE: RGB = mx(MC.ceramic, MC.sand, .05, 1.04), UNION: RGB = mx(MC.vaultBlue, MC.ceramic, .12);
export const CLOTH: RGB[] = [mx(MC.scarlet, MC.canvas, .3), mx(MC.hazard, MC.canvas, .3), mx(MC.vaultBlue, MC.canvas, .35), mx(MC.olive, MC.canvas, .3), mx(MC.ceramic, MC.canvas, .2), mx(MC.rust, MC.canvas, .3)];
export const TIN: RGB[] = [mx(MC.alloy, MC.concrete, .35), mx(MC.rust, MC.concrete, .3, .85), mx(MC.rust, MC.soil, .35, .85), mx(MC.alloy, MC.rust, .5, .85)], HULLC: RGB = mx(MC.alloy, MC.graphite, .34, .9);
export const hash = (a: number, b: number): number => { const s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - floor(s); };
export const rect = (s0: number, t0: number, s1: number, t1: number): P[] => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
export const oval = (a: number, b: number, n = 24, s = 0, t = 0): P[] => Array.from({ length: n }, (_, i) => [s + cos(i / n * TAU) * a, t + sin(i / n * TAU) * b]);
/** 场地里一点的地面海拔 */ export const gy = (S: Site, s: number, t: number): number => { const q = S.w(s, t); return plain(q[0], q[1]); };
export const iron = (m: Mesh, c: RGB = IRON, wear = .6): Mesh => m.mat('metal', 'rust', c, { wear });
export const wood = (m: Mesh, c: RGB = TEAK, seed = 1, wear = .4): Mesh => m.mat('plain', 'bark', c, { seed, wear });
export const wash = (m: Mesh, c: RGB, seed = 1, wear = .35): Mesh => m.mat('plain', 'plaster', c, { seed, wear });
export const marble = (m: Mesh, k = 1, seed = 1): Mesh => m.mat('panelwall', 'concrete', jig(MARBLE, k), { seed, wear: .12 });
/** 两坡瓦顶：a 沿屋脊，b 是檐到脊的水平距离 */
export function tiled(m: Mesh, s: number, y: number, t: number, a: number, b: number, rise: number, c: RGB, o: { ev?: number; seed?: number; wear?: number; hip?: number; along?: boolean } = {}): void {
  const e = o.ev ?? .5, A = a + e, B = b + e, dy = rise * e / b, h = min(o.hip ?? 0, A - .1), L = hypot(B, rise + dy), ny = B / L, nz = (rise + dy) / L, q = (u: number, h0: number, v: number): number[] => o.along ? [s + v, h0, t + u] : [s + u, h0, t + v], n = (u: number, k: number, v: number): number[] => o.along ? [v, k, u] : [u, k, v]; m.mat('plain', 'roof_tile', c, { seed: o.seed ?? 1, wear: o.wear ?? .4 });
  for (const f of [-1, 1]) { m.quad([q(-A, y - dy, f * B), q(A, y - dy, f * B), q(A - h, y + rise, 0), q(-A + h, y + rise, 0)], n(0, ny, f * nz), [[0, 0], [A * 2, 0], [A * 2 - h, L], [h, L]]); if (h > .2) { const l = hypot(h, rise + dy); m.quad([q(f * A, y - dy, -B), q(f * A, y - dy, B), q(f * (A - h), y + rise, 0), q(f * (A - h), y + rise, 0)], n(f * (rise + dy) / l, h / l, 0), [[0, 0], [B * 2, 0], [B, l], [B, l]]); } }
  if (h <= .2) for (const f of [-1, 1]) m.quad([q(f * a, y, -b), q(f * a, y, b), q(f * a, y + rise, 0), q(f * a, y + rise, 0)], n(f, 0, 0), [[0, 0], [b * 2, 0], [b, rise], [b, rise]]);
}
/** 国旗杆：皇室是朱红底金日，婆罗国是绿底白条 */
export function banners(p: Pen, h: number, ch: number, coup: number): void { const m = p.f(), n = ch >= coup; iron(m, mx(MC.alloy, MC.graphite, .3), .3); m.limb([[0, -.3, 0], [0, h, 0]], [.11, .06], 7); const y = h - .4, W = h * .24, H = h * .15, N = p.lod > 1 ? 6 : 1; for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, w = (u: number): number => sin(u * 5) * .18 * u * W * .3; m.mat('plain', 'plaster', n ? NATION : VERM, { wear: .2 }); const strip = (y0: number, y1: number): void => { for (const f of [1, -1]) m.quad([[a * W, y0, w(a) + f * .01], [b * W, y0, w(b) + f * .01], [b * W, y1, w(b) + f * .01], [a * W, y1, w(a) + f * .01]], [0, 0, f], [[0, 0], [1, 0], [1, 1], [0, 1]]); }; if (n) { strip(y - H, y - H * .66); m.mat('plain', 'plaster', WHITE, { wear: .2 }); strip(y - H * .66, y - H * .34); m.mat('plain', 'plaster', NATION, { wear: .2 }); strip(y - H * .34, y); } else { strip(y - H, y); if (abs((a + b) / 2 - .4) < .16) { m.mat('metal', 'concrete', GILT, { wear: .1 }); for (const f of [1, -1]) m.quad([[a * W, y - H * .7, w(a) + f * .03], [b * W, y - H * .7, w(b) + f * .03], [b * W, y - H * .3, w(b) + f * .03], [a * W, y - H * .3, w(a) + f * .03]], [0, 0, f], [[0, 0], [1, 0], [1, 1], [0, 1]]); } } } }
/** 人力车：两个大轮子、一张带篷的座椅、两根车把（864） */
export function rickshaw(p: Pen, seed: number): void { const m = p.f(), c = CLOTH[seed % 6]; for (const f of [-1, 1]) { iron(m, DARK, .4); const n = p.lod > 2 ? 14 : 8; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; m.bar([cos(a) * .52, .52 + sin(a) * .52, f * .42], [cos(b) * .52, .52 + sin(b) * .52, f * .42], .05); if (p.lod > 2 && i % 2 === 0) m.bar([0, .52, f * .42], [cos(a) * .52, .52 + sin(a) * .52, f * .42], .025); } } wood(m, TEAK, seed); m.box(0, .62, 0, .34, .74, .36); m.box(-.3, .74, 0, .05, 1.3, .36); for (const f of [-1, 1]) { m.box(0, .74, f * .36, .32, .98, .03); m.bar([.2, .62, f * .32], [1.75, .72, f * .3], .05); } m.mat('plain', 'plaster', c, { wear: .4 }); m.box(.02, .74, 0, .28, .86, .32); for (let i = 0; i < 4; i++) { const a = PI * (.95 - i * .16), b = a - PI * .16; m.quad([[-.02 + cos(a) * .52, 1.12 + sin(a) * .55, -.4], [-.02 + cos(a) * .52, 1.12 + sin(a) * .55, .4], [-.02 + cos(b) * .52, 1.12 + sin(b) * .55, .4], [-.02 + cos(b) * .52, 1.12 + sin(b) * .55, -.4]], [0, 1, 0], [[0, 0], [1, 0], [1, .3], [0, .3]]); } }
/** 路边的摊子：糊糊锅、几条长凳、布棚（836） */
export function porridge(p: Pen, seed: number, on = true): void { const m = p.f(); awning(p.at(0, 0, 0, true, 0), { a: 1.7, b: 1.2, h: 2.3, seed, c: CLOTH[seed % 6] }); m.mat('plain', 'brick', BRICK[1], { wear: .7, soot: .4 }); m.tube(-.6, 0, -.2, .5, .7, .46, 9); iron(m, DARK, .6); m.tube(-.6, .7, -.2, .42, .95, .52, 11, false); m.mat('plain', 'mud', PALEWOOD); m.tube(-.6, .84, -.2, .46, .86, .46, 11); wood(m, PALEWOOD, seed); for (const t of [1.5, 2.3]) { m.box(.1, .38, t, 1.2, .44, .16); for (const f of [-1, 1]) m.box(.1 + f, 0, t, .05, .38, .14); } m.box(.9, .66, -.1, .5, .72, .4); for (const [a, b] of [[.6, -.3], [1.2, .2]]) m.box(.9 + (a - .9), 0, b, .04, .66, .04); m.mat('plain', 'concrete', WASH[0]); if (p.lod > 2) for (let i = 0; i < 6; i++) m.tube(.6 + (i % 3) * .25, .72, -.25 + (i > 2 ? .3 : 0), .07, .8, .1, 7); if (on) { m.mat('lamp', 'concrete', TT.warm, { lit: .3 }); m.box(1.2, 2, -.6, .06, 2.16, .06, { bottom: true }); } }
/** 方塔钟楼：砖身、四面钟、尖瓦顶 */
export function belfryOf(p: Pen, h: number, c: RGB): void { const m = p.f(), L = p.lod; m.mat('plain', 'brick', c, { seed: 4, wear: .3 }); m.box(0, -1, 0, 3.6, h, 3.6); m.mat('plain', 'concrete_worn', MARBLE, { wear: .3 }); for (const y of [h * .4, h - 6.4, h - .5]) m.box(0, y, 0, 3.95, y + .5, 3.95, { bottom: true }); m.mat('plain', 'roof_tile', TILE[0], { wear: .3 }); m.tube(0, h, 0, 5.8, h + 7, .1, 4, false); if (L < 1) return; const n = L > 1 ? 20 : 10; for (let j = 0; j < 4; j++) { const back = m.sub(0, 0, 0, [1, 0, -1, 0][j], [0, 1, 0, -1][j]); m.mat('lamp', 'concrete', TT.warm, { lit: .4 }); face(m, Array.from({ length: n }, (_, i) => [cos(i / n * TAU) * 1.9, h - 3.4 + sin(i / n * TAU) * 1.9, -3.66]), [0, 0, -1]); m.mat('plain', 'concrete', DARK); m.bar([0, h - 3.4, -3.72], [.2, h - 2, -3.72], .16); m.bar([0, h - 3.4, -3.72], [-1, h - 3.6, -3.72], .16); for (let i = 0; i < 3; i++) m.box(0, 4 + i * (h - 14) / 3, -3.62, .6, 6.4 + i * (h - 14) / 3, .04); back(); } }
/** 小摊：布棚、木台、台上一堆堆的货 */
export function stall(p: Pen, seed: number, c: RGB): void { const m = p.f(), L = p.lod, r = rng(seed * 11 + 3), a = 1.7 + r() * .5, b = 1.15, h = 2.1 + r() * .3; wood(m, PALEWOOD, seed); for (const f of [-1, 1]) for (const g of [-1, 1]) m.box(f * a, 0, g * b, .05, h + (g < 0 ? .35 : 0), .05); m.mat('plain', 'plaster', c, { seed, wear: .4 }); for (const e of [1, -1]) m.quad([[-a - .25, h - .08, b + .45], [a + .25, h - .08, b + .45], [a + .25, h + .42, -b - .2], [-a - .25, h + .42, -b - .2]], [0, e, .2 * e], [[0, 0], [a * 2, 0], [a * 2, 3], [0, 3]]); wood(m, TEAK2, seed + 1); m.box(0, 0, .5, a - .1, .78, .5); if (L < 2) return; for (let i = 0; i < 9; i++) { const s = -a + .35 + (i % 5) * (2 * a - .7) / 4, t = i < 5 ? .3 : .75, k = .15 + r() * .13; m.mat('plain', i % 4 === 1 ? 'foliage' : 'plaster', [CLOTH[floor(r() * 6)], mx(MC.hazard, MC.rust, r() * .6), mx(MC.olive, MC.straw, r()), mx(MC.scarlet, MC.sand, r() * .6)][i % 4], { seed: i, wear: .4 }); m.limb([[s, .78, t], [s, .78 + k * 1.4, t]], [k * 1.4, k * .4], 7, true); } }
