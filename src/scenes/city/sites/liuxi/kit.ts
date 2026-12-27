// 柳溪镇共用的颜色和小零件：条石、蚵壳墙、红砖、红瓦、晒鱼架、水缸、木麻黄。样子照这片海岸的老渔镇，是推测。
import { C as MC, mx } from '../../pal.ts';
import { face, jig, lampBox, rng, type Mesh, type Pen, type RGB } from '../haiya1/lib.ts';

export { MC, mx };
export { barrow, bushes, fence, flag, junk, laundry, log, ruin, stump, trees, well, woodpile } from '../../north/kit.ts';
export { awning, canoe, netRack, pier, plot, shed } from '../baiyue/kit.ts';
export { goods } from '../luoye/lib.ts';
export { roof } from '../jcvillage/kit.ts';
export { people } from '../xizhou/folk.ts';
export { near2 } from '../yinyue/town.ts';
export { hanzi } from '../../hanzi.ts';
export { At, Pen, Site, T as TT, boat, crate, face, jig, lampBox, oil, rng, sea, type Era, type Mesh, type P, type RGB } from '../haiya1/lib.ts';
export { person, stall } from '../tiandu/kit.ts';
export const PI = Math.PI;

/** 花岗岩：灰白、发黄、发青 */ export const STONE: RGB[] = [mx(MC.concrete, MC.ceramic, .3, .94), mx(MC.concrete, MC.sand, .34, .94), mx(MC.concrete, MC.graphite, .16, .94), mx(mx(MC.concrete, MC.rust, .12), MC.ceramic, .22, .95)];
export const SLAB: RGB = mx(MC.concrete, MC.sand, .22, .84), REDB: RGB[] = [mx(MC.rust, MC.scarlet, .16, .98), mx(MC.rust, MC.sand, .2, .98), mx(MC.rust, MC.soil, .24, .98)], TILES: RGB[] = [mx(MC.rust, MC.sand, .16, .95), mx(MC.rust, MC.soil, .3, .9), mx(MC.rust, MC.graphite, .2, .86), mx(MC.rust, MC.concrete, .34, .88)];
export const SHELL: RGB = mx(MC.ceramic, MC.concrete, .5, .92), WOODC: RGB = mx(MC.soil, MC.sand, .32, .72), OLDW: RGB = mx(MC.soil, MC.concrete, .5, .86), DOORS: RGB[] = [mx(MC.rust, MC.graphite, .3, .7), mx(MC.vaultBlue, MC.graphite, .25, .82), mx(MC.olive, MC.graphite, .25, .8), mx(MC.soil, MC.rust, .3, .66)], DARK: RGB = mx(MC.graphite, MC.soil, .2, .34), JARC: RGB = mx(MC.rust, MC.graphite, .42, .72), FISH: RGB = mx(MC.alloy, MC.canvas, .45, 1.02), MAT: RGB = mx(MC.straw, MC.canvas, .4, .92), PAPER: RGB = mx(MC.scarlet, MC.canvas, .22, .9);

/** 条石墙：贴图放大，一块砖就是一块一米来长的条石。(s0,t0)→(s1,t1) 沿外轮廓走，外侧在右手边 */
export function ashlar(m: Mesh, s0: number, t0: number, s1: number, t1: number, y0: number, y1: number, c: RGB, seed: number, k = 3.6, layer: 'brick' | 'rubble' = 'brick'): void { const L = Math.hypot(s1 - s0, t1 - t0); if (L < .02 || y1 - y0 < .02) return; m.mat('plain', layer, c, { seed, wear: .4, green: .04 }); m.quad([[s0, y0, t0], [s1, y0, t1], [s1, y1, t1], [s0, y1, t0]], [(t1 - t0) / L, 0, -(s1 - s0) / L], [[L / k, y0 / k], [0, y0 / k], [0, y1 / k], [L / k, y1 / k]], [.8, .8, 1, 1]); }
export const ring4 = (m: Mesh, a: number, b: number, y0: number, y1: number, c: RGB, seed: number, k = 3.6, layer: 'brick' | 'rubble' = 'brick'): void => { ashlar(m, -a, -b, a, -b, y0, y1, c, seed, k, layer); ashlar(m, a, -b, a, b, y0, y1, c, seed, k, layer); ashlar(m, a, b, -a, b, y0, y1, c, seed, k, layer); ashlar(m, -a, b, -a, -b, y0, y1, c, seed, k, layer); };
/** 水缸 */ export const jar = (m: Mesh, s: number, t: number, R = .34, h = .72, n = 10): void => { m.mat('metal', 'concrete', JARC, { wear: .3 }); m.tube(s, 0, t, R * .62, h * .55, R, n, false); m.tube(s, h * .55, t, R, h, R * .74, n, false); m.mat('plain', 'concrete', DARK); m.tube(s, h * .9, t, R * .76, h * .91, R * .76, n); };
/** 地上晒的鱼：竹席一张，一排排剖开的鱼 */
export function fishMat(m: Mesh, s: number, y: number, t: number, a: number, b: number, seed: number, near: boolean): void { m.mat('plain', 'bark', MAT, { seed, wear: .6 }); m.box(s, y, t, a, y + .035, b); if (!near) return; const r = rng(seed * 3 + 1), nx = Math.floor(a * 2 / .3), nz = Math.floor(b * 2 / .5); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (r() < .16) continue; m.mat('plain', 'plaster', jig(FISH, .8 + r() * .3), { wear: .3 }); const x = s - a + (i + .5) * 2 * a / nx, z = t - b + (j + .5) * 2 * b / nz; m.box(x, y + .035, z, .055, y + .06, .17); } }
/** 晒鱼架：竹竿搭的高架，一层层挂着鱼 */
export function fishRack(p: Pen, L: number, seed: number, empty = false): void {
  const m = p.f(), r = rng(seed * 11 + 5), n = Math.max(1, Math.round(L / 2.2)), H = 2.1; m.mat('plain', 'bark', OLDW, { seed, wear: .7 }); for (let i = 0; i <= n; i++) { const s = -L / 2 + i * L / n; for (const e of [-1, 1]) m.bar([s, p.h(s, e * .8) - .3, e * .8], [s, H, e * .16], .07); } for (const y of [.95, 1.5, H - .05]) for (const e of y > 2 ? [0] : [-1, 1]) m.bar([-L / 2 - .2, y, e * (.8 - (y + .3) * .265)], [L / 2 + .2, y, e * (.8 - (y + .3) * .265)], .045);
  if (empty || p.lod < 2) return; const k = p.lod > 2 ? .17 : .5; for (const y of [.95, 1.5, H - .05]) for (const e of y > 2 ? [0] : [-1, 1]) for (let s = -L / 2 + .2; s < L / 2; s += k * (.8 + r() * .5)) { if (r() < .12) continue; m.mat('plain', 'plaster', jig(FISH, .78 + r() * .34), { seed, wear: .3 }); const t = e * (.8 - (y + .3) * .265); m.box(s, y - .3 - r() * .08, t, k > .3 ? .16 : .05, y - .02, .018, { bottom: true }); }
}
/** 鱼篓、鱼筐 */ export const creel = (m: Mesh, s: number, t: number, R: number, full: boolean, seed: number): void => { m.mat('plain', 'bark', jig(MAT, .8), { seed, wear: .6 }); m.tube(s, 0, t, R * .8, R * 1.1, R, 9, false); m.mat('plain', 'plaster', full ? FISH : DARK, { wear: .4 }); m.tube(s, R * .7, t, R * .9, full ? R * 1.05 : R * .72, R * .9, 9); };
/** 木杆灯：一根旧电线杆，挂一盏带罩的灯 */
export function poleLamp(p: Pen, on: boolean): void { const m = p.f(); m.mat('plain', 'bark', OLDW, { wear: .7 }); m.limb([[0, -.4, 0], [.06, 5.4, 0]], [.1, .07], 7); m.bar([.05, 5, 0], [1.1, 5.25, 0], .06); m.mat('metal', 'rust', mx(MC.graphite, MC.vaultBlue, .3, .8), { wear: .5 }); m.tube(1.1, 4.92, 0, .3, 5.16, .07, 9); lampBox(m, 1.1, 4.8, 0, .08, .12, on ? 1 : 0); }
/** 木麻黄：海边挡风的树，干细，枝条一蓬一蓬往上斜，被海风吹得朝内陆歪 */
export function casuarina(p: Pen, H: number, seed: number): void {
  const m = p.f(), r = rng(seed * 7 + 3), L = p.lod, g = p.lf ?? m, lean = -.06 - r() * .1, C = Math.cos(p.a), S = Math.sin(p.a), bx = lean * C, bz = -lean * S, at = (u: number): number[] => [bx * H * u * u, H * u, bz * H * u * u]; m.mat('plain', 'bark', mx(MC.soil, MC.concrete, .45, .72), { seed, wear: .7 }); m.limb([[0, -.4, 0], at(.5), at(.97)], [.05 + H * .012, .03 + H * .009, .02], L > 2 ? 7 : 4);
  if (g !== m) g.frame(p.x, p.y, p.z, Math.cos(p.a), Math.sin(p.a)); const col = mx(MC.olive, MC.graphite, .22, 1.02), N = L > 2 ? 12 : L > 1 ? 9 : 5; for (let i = 0; i < N; i++) { const u = .3 + .66 * (i + .4) / N, o = at(u), a = i * 2.4 + r(), R = H * .19 * (1.12 - u) * (1.1 + r() * .5) + .35, tip = [o[0] + Math.cos(a) * R + bx * 1.4, o[1] + R * .85, o[2] + Math.sin(a) * R + bz * 1.4], k = L > 2 ? 5 : L > 1 ? 3 : 1; if (L > 1) { m.mat('plain', 'bark', mx(MC.soil, MC.concrete, .45, .7)); m.limb([o, tip], [.045, .015], 3); }
    for (let j = 0; j < k; j++) { const q = .55 + .45 * (j + 1) / k, w = R * (k > 1 ? .4 : .75), e = r() * 6.28, d = R * .3 * (k > 1 ? 1 : 0), c = [o[0] + (tip[0] - o[0]) * q + Math.cos(e) * d, o[1] + (tip[1] - o[1]) * q - R * .08, o[2] + (tip[2] - o[2]) * q + Math.sin(e) * d]; g.mat('plain', 'foliage', jig(col, .8 + r() * .34), { seed: seed + i, green: .35 }); g.limb([[c[0], c[1] - w * .55, c[2]], [c[0], c[1] + w * .1, c[2]], [c[0] + bx, c[1] + w * 1.15, c[2] + bz]], [w * .3, w * .85, w * .08], L > 2 ? 6 : 4, true); } }
}
/** 柳树：粗短的主干，几根大枝往上斜，细长的枝条从冠心弯出来再垂下去，外圈垂得最低 */
export function willow(p: Pen, H: number, seed: number): void {
  const m = p.f(), r = rng(seed * 9 + 1), L = p.lod, g = p.lf ?? m, R = H * .44, y0 = H * .4, bark = mx(MC.soil, MC.graphite, .42, .72); m.mat('plain', 'bark', bark, { seed, wear: .7 }); m.limb([[0, -.4, 0], [.12, H * .24, .05], [.05, y0, 0]], [H * .055, H * .042, H * .034], L > 2 ? 10 : 5);
  if (L > 1) for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * .5, q = R * (.3 + r() * .3); m.limb([[.05, y0 * .94, 0], [Math.cos(a) * q * .5, mixn(y0, H, .4), Math.sin(a) * q * .5], [Math.cos(a) * q, H * (.8 + r() * .1), Math.sin(a) * q]], [H * .024, H * .014, .03], 5); }
  if (g !== m) g.frame(p.x, p.y, p.z, Math.cos(p.a), Math.sin(p.a)); const leaf = mx(mx(MC.olive, MC.straw, .34, 1.1), MC.canvas, .05), N = L > 2 ? 140 : L > 1 ? 56 : 18, w = L > 2 ? .115 : L > 1 ? .23 : .58;
  for (let i = 0; i < N; i++) { const u = (i + .5) / N, a = i * 2.39996 + r() * .5, q = Math.sqrt(u) * R * (.9 + r() * .2), top = y0 + (H - y0) * Math.sqrt(Math.max(.04, 1 - (q / R / 1.12) ** 2)) * (.92 + r() * .12), C = Math.cos(a), S = Math.sin(a), k = Math.max(0, q - R * .3), end = u > .42 ? 1 + r() * 1.6 : top - H * (.14 + r() * .2), z = q + R * (.03 + r() * .06), b = w * (.8 + r() * .5); g.mat('plain', 'foliage', jig(leaf, .74 + r() * .42), { seed: seed + i, green: .15 }); g.limb([[C * k * .5, top - (q - k * .5) * .12 + .05, S * k * .5], [C * q, top, S * q], [C * z, mixn(top, end, .35), S * z], [C * (z + .1), end, S * (z + .1)]], [b * .9, b * 1.5, b * 1.25, b * .15], L > 2 ? 4 : 3); }
}
const mixn = (a: number, b: number, k: number): number => a + (b - a) * k;
/** 翘起来的屋脊：中间低、两头高，燕尾分叉 */
export function swallow(m: Mesh, a: number, y: number, t: number, up: number, c: RGB, n = 8): void { const P = Array.from({ length: n + 1 }, (_, i) => { const u = i / n * 2 - 1; return [u * (a + .5), y + up * u ** 4, t]; }); m.mat('plain', 'plaster', c, { wear: .4 }); for (let i = 0; i < n; i++) m.bar(P[i], P[i + 1], .2, .34); m.mat('plain', 'roof_tile', TILES[1], { wear: .4 }); for (let i = 0; i < n; i++) m.bar([P[i][0], P[i][1] + .2, t], [P[i + 1][0], P[i + 1][1] + .2, t], .26, .07); m.mat('plain', 'plaster', c); for (const e of [-1, 1]) for (const f of [-1, 1]) m.bar([e * (a + .45), y + up, t], [e * (a + 1.15), y + up + .5, t + f * .16], .07, .14); }
void face;
