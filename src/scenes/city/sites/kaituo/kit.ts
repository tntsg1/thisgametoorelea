// 开拓城一带共用的颜色和小零件。色调：沙子盖过的灰白混凝土、发红的铁锈、褪色的彩钢板；联盟自己盖的是米白的泡沫金属板和橙色的编号。样子都是推测。
import { hash3 } from '../../../../shared/noise.ts';
import { opt, type Cx } from '../../../waste/kit.ts';
import { hall } from '../../../waste/works.ts';
import { ruin as oldBlock, rubble as heap } from '../../north/kit.ts';
import { MC, Site, TAU, cos, face, hypot, jig, max, min, mix, mx, rng, sin, type Era, type Mesh, type P, type Pen, type RGB } from '../tiandu/kit.ts';
import { LOTS, TURN, type PlotId } from './plan.ts';

export { At, CLOTH, DARK, IRON, M, MC, PI, Pen, Site, TAU, abs, awning, bricks, bushes, cos, crate, crater, digger, face, fence, fire, flag, folk, goods, hash, hypot, iron, jig, junk, lattice, laundry, max, min, mix, mx, near2, person, rect, rng, round, rubble, sandbags, sin, slim, stall, steps, tent, tower, tree, trees, truck, wheel, type Era, type Mesh, type P, type RGB } from '../tiandu/kit.ts';
export { barrow, boom, booth, container, drum, hides, jersey, lampPost, oil, pile, razor, rebar, walk, well } from '../../north/kit.ts';
export { convoy, floodMast, powerLine, prefab, rail, stacks } from '../xizhou/lib.ts';
export { place, type Place } from '../../kit.ts';
export { flagOf } from '../shizhou/kit.ts';

export const DUST: RGB = mx(mx(MC.concrete, MC.sand, .4), MC.rust, .12, .84), SANDY: RGB = mx(mx(MC.sand, MC.rust, .3), MC.soil, .3, .88), SCALE: RGB = mx(MC.rust, MC.graphite, .38, .95), CHAR: RGB = [.055, .052, .05], FOAM: RGB = mx(MC.ceramic, MC.sand, .22, .96), ORANGE: RGB = mx(MC.hazard, MC.rust, .2, .92), TRACK: RGB = mx(mx(MC.asphalt, MC.sand, .5), MC.rust, .14, .86), PAD: RGB = mx(mx(MC.concrete, MC.sand, .34), MC.rust, .06, .86);
/** 褪色的彩钢板 */ export const TINS: RGB[] = [mx(MC.ceramic, MC.sand, .45, .86), mx(MC.vaultBlue, MC.concrete, .62, .9), mx(MC.sand, MC.concrete, .4, .84), mx(MC.rust, MC.concrete, .4, .86), mx(MC.alloy, MC.concrete, .5, .84), mx(MC.rust, MC.soil, .42, 1)];
/** 一处的场地：原点在正中，s 顺着街往东，t 往南 */
export const spotOf = (e: Era, id: PlotId): { S: Site; a: number; b: number } => { const q = LOTS[id]; return { S: new Site(e, [q.x, q.z], TURN), a: q.a, b: q.b }; };
/** 借大荒漠基座那套画法：格构柱、大厂房 */
export const cx = (p: Pen, seed: number, W: boolean, keep: number): Cx => ({ m: p.f(), p: { s: seed, keep } as unknown as Cx['p'], Y: 0, lod: p.lod, W, k: keep, H: (i, j, k) => hash3(i, j, k + seed * 7) });
export { opt };
/** 一件东西自己的随机数：由位置定，走远再回来、换一级细节，都是同一个样子 */ export const own = (p: Pen): (() => number) => rng(Math.abs(Math.round(p.x * 7.3 + p.z * 13.1)) & 65535);
/** 单面的片，正反各来一张 */
export const both = (m: Mesh, q: number[][], n: number[], uv: number[][], ao = .95): void => { m.quad(q, n, uv, ao); m.quad(q, n.map(v => -v), uv, ao * .7); };
/** 一块按 a×b 摆开的旧街区：断楼、瓦砾堆、半埋的厂房骨架，中间是沙。no 里的地方不摆 */
export function relics(S: Site, a: number, b: number, seed: number, o: { cell?: number; dens?: number; tall?: number; no?: (s: number, t: number) => boolean } = {}): void {
  const r = rng(seed * 97 + 13), d = o.cell ?? 58, nx = max(1, Math.floor(a * 2 / d)), nz = max(1, Math.floor(b * 2 / d)), tall = o.tall ?? 1;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const s = -a + (i + .5) * a * 2 / nx + (r() - .5) * d * .24, t = -b + (j + .5) * b * 2 / nz + (r() - .5) * d * .24, k = r(), q = r(), sd = seed * 100 + i * 17 + j & 32767; if (k > (o.dens ?? .78) || o.no?.(s, t)) continue; const u = d * (.24 + .16 * r()), v = d * (.2 + .16 * r()), da = (r() - .5) * .1;
    if (q < .28) heap(S, s, t, u, v, 2 + 6 * r(), sd, da);
    else if (q < .44) { const h = 9 + 8 * r(), kp = .2 + .5 * r(); S.put(s, t, da, hypot(u, v) * 1.3, 0, p => hall(p.f(-1.5), u * 1.25, v * 1.2, h, kp, sd, p.lod)); }
    else if (q < .56) S.put(s, t, da, hypot(u, v), 1, p => skeleton(p, u, v, 3 + Math.floor(q * 90) % 6, sd));
    else { oldBlock(S, s, t, u, v, Math.round((3 + 13 * r() * r()) * tall), q < .8 ? 'office' : 'flat', sd, da, { green: .03, tint: jig(mx(DUST, [MC.ceramic, MC.rust, MC.concrete][sd % 3], .28), .82 + .24 * r()), keep: .28 + .62 * r(), lean: r() < .16 ? .04 + .1 * r() : 0, dir: r() * TAU }); if (r() < .6) heap(S, s + (r() - .5) * u * 2.6, t + v * 1.35, u * .7, v * .5, 1.5 + 2 * r(), sd + 7); }
  }
}
/** 只剩梁柱和楼板的框架 */
export function skeleton(p: Pen, a: number, b: number, fl: number, seed: number): void {
  const m = p.f(-.6), r = rng(seed * 5 + 1), nx = max(2, Math.round(a * 2 / 8)), nz = max(2, Math.round(b * 2 / 8)), fh = 3.9, top = (i: number, j: number): number => fl * (.35 + .65 * hash3(i >> 1, j >> 1, seed)); m.mat('plain', 'concrete_worn', jig(DUST, .8 + .2 * r()), { seed, wear: 1, soot: .2 });
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { if (p.lod < 2 && (i + j) % 2) continue; m.box(-a + i * a * 2 / nx, -1, -b + j * b * 2 / nz, .34, max(1, Math.round(top(i, j))) * fh - (hash3(i, j, seed + 3) < .2 ? 1.6 : 0), .34); }
  for (let f = 1; f <= fl; f++) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (f > min(top(i, j), top(i + 1, j + 1)) + .2 || hash3(i * 7 + f, j, seed + 5) < .24) continue; m.box(-a + (i + .5) * a * 2 / nx, f * fh - .3, -b + (j + .5) * b * 2 / nz, a / nx + .18, f * fh, b / nz + .18, { bottom: true }); }
}
/** 一格一格的钢架：两点之间的格构梁，近处才有斜撑 */
export function beam(m: Mesh, lod: number, p: number[], q: number[], w: number, n: number, th: number): void {
  if (!lod) { m.bar(p, q, w * .8); return; } const e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = hypot(hypot(e[0], e[1]), e[2]) || 1, d = e.map(v => v / L), u = Math.abs(d[1]) > .8 ? [1, 0, 0] : [0, 1, 0], s0 = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], l = hypot(hypot(s0[0], s0[1]), s0[2]), s = s0.map(v => v / l), t = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]], at = (k: number, i: number, j: number) => [0, 1, 2].map(c => p[c] + e[c] * k + s[c] * i * w / 2 + t[c] * j * w / 2);
  for (const i of [-1, 1]) for (const j of [-1, 1]) m.bar(at(0, i, j), at(1, i, j), th); if (lod < 2) return; for (let k = 0; k < n; k++) { const a = k / n, b = (k + 1) / n, f = k & 1; for (const i of [-1, 1]) { m.bar(at(f ? b : a, i, -1), at(f ? a : b, i, 1), th * .7); m.bar(at(f ? b : a, -1, i), at(f ? a : b, 1, i), th * .7); } }
}
/** 圆边的平台：给定点数的多边形 */ export const disc = (n: number, r: number, o = 0): P[] => Array.from({ length: n }, (_, i): P => [cos(i / n * TAU + o) * r, sin(i / n * TAU + o) * r]);
/** 切角的长方形 */ export const oct = (a: number, b: number, c: number, s = 0, t = 0): P[] => [[s - a + c, t - b], [s + a - c, t - b], [s + a, t - b + c], [s + a, t + b - c], [s + a - c, t + b], [s - a + c, t + b], [s - a, t + b - c], [s - a, t - b + c]];
void [face, mix];
export const HULLW: RGB = mx(MC.ceramic, MC.alloy, .16, 1.02);
