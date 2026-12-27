// 3 号绿洲前线三处工事共用的构件：成段的战壕、防炮洞外的大锅、煤气罐弹的发射管、焊了钢板的卡车、野战医院的帐篷、散兵坑。
import type { Era } from '../../kit.ts';
import type { P } from '../../poly.ts';
import { DUG, GUN, MC, OLD, PI, Pen, STEEL, Site, T as TT, cos, crater, dark, hash3, iron, jig, max, mx, nest, paint, razor, round, sandbags, sin, truck } from '../bisite/kit.ts';
import { dugout, trench } from '../xizhou/war.ts';

export const LEGION = mx(MC.graphite, MC.olive, .4, .82), ALLY = mx(MC.olive, MC.sand, .3, .95), ROYAL = mx(MC.sand, MC.rust, .3, .95);
/** 南北走向的折线战壕，敌人在东边 */
export const zig = (x: number, z0: number, z1: number, amp = 5, seed = 1): P[] => { const n = max(2, round((z1 - z0) / 11)); return Array.from({ length: n + 1 }, (_, i): P => [x + (i & 1 ? amp : 0) + 9 * sin(i * .23 + seed), z0 + (z1 - z0) * i / n]); };
/** 一段防线：主壕、铁丝网、机枪位、防炮洞。gap 是大路通过的缺口 */
export function section(S: Site, o: { x: number; z0: number; z1: number; seed: number; old: number; live: boolean; wire?: number; guns?: number[]; holes?: number[]; gap?: [number, number]; lost?(z: number): boolean }): void {
  const { x, z0, z1, seed, old, live } = o, cut = o.gap ? [[z0, o.gap[0]], [o.gap[1], z1]] : [[z0, z1]]; for (const [i, [a, b]] of cut.entries()) if (b - a > 14) trench(S, zig(x, a, b, 5, seed + i), -1, seed + i, old);
  for (const [i, z] of (o.guns ?? []).entries()) S.put(x + 10, z, 0, 3.4, 1, p => nest(p, seed + i, !live || !!o.lost?.(z))); for (const [i, z] of (o.holes ?? []).entries()) dugout(S, x - 15, z, PI / 2 + (hash3(i, seed, 3) - .5) * .3, seed + i, live);
  if (o.wire) for (const d of [o.wire, o.wire + 12]) for (let z = z0; z < z1; z += 11) { if (o.gap && z > o.gap[0] - 6 && z < o.gap[1] + 6 || o.lost?.(z) && hash3(z | 0, d, seed) < .75 || !live && hash3(z | 0, d, 5) < .45) continue; S.put(x + d + 5 * sin(z * .021), z, PI / 2, 6, 1, p => razor(p, 11, (z | 0) + d)); }
}
/** 防炮洞门口的一口大锅、铁架子和分面包的木桌；broken 是被炮弹掀翻以后 */
export function pot(p: Pen, broken: boolean): void {
  const m = p.f(), n = p.lod > 2 ? 18 : 9; iron(m, mx(MC.graphite, MC.rust, .3, .6), .8); if (broken) { m.limb([[.4, .3, .2], [.9, .42, .5]], [.55, .3], n, true); m.bar([-.6, .05, -.4], [.5, .3, -.9], .05); m.bar([-.9, .04, .7], [.2, .1, 1.2], .05); return; }
  for (let i = 0; i < 3; i++) m.bar([cos(i * 2.09) * .85, 0, sin(i * 2.09) * .85], [0, 2.1, 0], .05); m.bar([0, 2.05, 0], [0, 1.25, 0], .03); m.limb([[0, .5, 0], [0, .72, 0], [0, 1.2, 0]], [.3, .52, .56], n); m.mat('plain', 'plaster', mx(MC.rust, MC.soil, .5, .7), { wear: .2 }); m.tube(0, 1.1, 0, .52, 1.13, .52, n); m.mat('lamp', 'concrete', [1, .42, .12], { lit: .35 }); m.box(0, .04, 0, .3, .16, .3);
  m.mat('plain', 'bark', jig(TT.plank, .85), { wear: .7 }); m.box(2.6, .78, 0, .5, .86, 1.3, { bottom: true }); for (const e of [-1.1, 1.1]) m.box(2.6, 0, e, .4, .78, .06); if (p.lod > 1) { m.mat('plain', 'plaster', mx(MC.canvas, MC.soil, .35, .9), { wear: .4 }); for (let i = 0; i < 12; i++) m.box(2.35 + (i & 1) * .42, .86, -1.05 + (i >> 1) * .4, .14, 1.0, .1); }
}
/** 煤气罐弹的发射管：一截粗钢管架在三角架上，朝西斜着 */
export function tube(p: Pen, seed: number): void {
  const m = p.f(), n = p.lod > 2 ? 16 : 8; iron(m, mx(STEEL, MC.rust, .3 + (seed % 3) * .12), .7); m.limb([[-.55, .35, 0], [.75, 1.75, 0]], [.27, .27], n); m.limb([[-.62, .28, 0], [-.55, .35, 0]], [.2, .29], n, true); dark(m); m.limb([[.752, 1.752, 0], [.76, 1.76, 0]], [.24, .24], n, true); iron(m, GUN, .6); for (const e of [-1, 1]) m.bar([.4, 1.35, e * .22], [.9, 0, e * .85], .045); m.box(-.62, 0, 0, .4, .1, .4); if (p.lod < 2) return;
  for (let i = 0; i < 1 + seed % 3; i++) { paint(m, i & 1 ? mx(MC.rust, MC.graphite, .3) : mx(MC.vaultBlue, MC.graphite, .3), .8, seed + i); const z = 1.5 + i * .5; m.tube(-.6 + (i & 1) * .3, 0, z, .19, .82, .19, 10); m.tube(-.6 + (i & 1) * .3, .82, z, .08, .95, .08, 6); }
}
/** 车头和车厢焊了钢板的运兵卡车 */
export function plated(p: Pen, seed: number, c = ALLY): void { truck(p, { c, load: seed % 3 ? 'canvas' : 'none', seed }); if (p.lod < 1) return; const m = p.f(); iron(m, jig(mx(MC.graphite, MC.rust, .25), .9 + seed % 5 * .06), .8); for (const e of [-1, 1]) { m.box(-1.6, .75, e * 1.32, 2, 2, .05); m.box(1.7, 1.1, e * 1.3, .8, 2.05, .05); } m.box(3.86, .55, 0, .06, 1.75, 1.2); m.box(2.55, 2.35, 0, .08, 2.9, 1.0); }
/** 野战医院的长帐篷：两头开门，侧面一排小窗，门口挂白底绿十字的牌子 */
export function ward(p: Pen, seed: number, lit: boolean, a = 8): void {
  const m = p.f(), c = jig(mx(MC.olive, MC.sand, .6, .95), .92 + seed % 4 * .05), b = 3.2; m.mat('plain', 'plaster', c, { seed, wear: .55 }); m.loft([[-a, -b], [a, -b], [a, b], [-a, b]], [[-a, -b * .96], [a, -b * .96], [a, b * .96], [-a, b * .96]], -.2, 1.7); m.loft([[-a - .3, -b - .25], [a + .3, -b - .25], [a + .3, b + .25], [-a - .3, b + .25]], [[-a - .1, -.08], [a + .1, -.08], [a + .1, .08], [-a - .1, .08]], 1.68, 3.5); m.box(0, 3.42, 0, a + .12, 3.54, .14, { bottom: true }); if (p.lod < 1) return;
  for (let i = 0; i < 5; i++) for (const e of [-1, 1]) { m.mat(lit && (i + seed) % 3 ? 'lamp' : 'plain', 'concrete', lit && (i + seed) % 3 ? TT.warm : TT.dark, { lit: .2 }); m.box(-a + a * (i + .5) * .4, .85, e * (b * .985 + .02), .42, 1.35, .02); } dark(m); m.box(a + .02, 0, 0, .02, 2.1, .8);
  paint(m, TT.white, .4, 2); m.box(a + .3, 2.2, 1.7, .03, 3.1, .45); paint(m, mx(MC.olive, MC.vaultBlue, .35, .9), .3, 3); m.box(a + .34, 2.56, 1.7, .02, 2.74, .32); m.box(a + .34, 2.33, 1.7, .02, 2.97, .09); if (p.lod > 1) { iron(m, STEEL, .6); for (const e of [-1, 1]) for (let i = 0; i < 5; i++) m.bar([-a + i * a * .5, 1.7, e * (b + .2)], [-a + i * a * .5, 0, e * (b + 1.7)], .02); }
}
/** 担架：两根木杆一块帆布 */
export const stretcher = (p: Pen, seed: number): void => { const m = p.f(); m.mat('plain', 'bark', TT.plank, { wear: .6 }); for (const e of [-.28, .28]) m.bar([-1.1, .34, e], [1.1, .34, e], .04); for (const x of [-.8, .8]) m.box(x, 0, 0, .04, .34, .3); m.mat('plain', 'plaster', jig(mx(MC.canvas, MC.olive, .3), .9 + seed % 3 * .06), { wear: .5 }); m.box(0, .33, 0, .9, .37, .27, { bottom: true }); };
/** 趴着就能刨出来的散兵坑：浅坑，朝敌人那面堆一道土 */
export function foxhole(S: Site, s: number, t: number, a: number, seed: number, old: number): void { S.spot(s, t, 1.9, jig(DUG, .8), .75 * (1 - old * .5), .3, seed); S.put(s, t, a, 1.8, 1, p => { const m = p.f(); m.mat('plain', 'dirt', jig(DUG, 1.05), { seed, wear: .4 }); const h = (.42 + hash3(seed, 1, 6) * .2) * (1 - old * .6); m.loft([[.5, -1.25], [1.7, -.9], [1.7, .9], [.5, 1.25]], [[.85, -.7], [1.15, -.6], [1.15, .6], [.85, .7]], -.15, h, { flat: false }); m.mat('plain', 'dirt', jig(DUG, .5), { seed }); m.box(-.35, -.3, 0, .8, .035, .42); }); }
/** 一片弹坑 */
export function pocks(S: Site, n: number, seed: number, at: (i: number) => [number, number, number], fresh: number): void { for (let i = 0; i < n; i++) { const [x, z, R] = at(i); crater(S, x, z, R, seed + i, fresh); } }
/** 码在托盘上的弹药箱，苫着帆布 */
export function ammo(p: Pen, seed: number): void { const m = p.f(); m.mat('plain', 'bark', jig(TT.plank, .8), { seed, wear: .7 }); m.box(0, 0, 0, 1.5, .14, 1); for (let i = 0; i < (p.lod > 1 ? 12 : 3); i++) { const k = p.lod > 1 ? [-.95 + (i % 3) * .95, (i / 6 | 0) * .42, (i % 6 < 3 ? -.46 : .46), .44, .42] : [-.95 + i * .95, 0, 0, .46, .88]; m.mat('plain', 'bark', jig(mx(MC.olive, MC.graphite, .25), .85 + hash3(seed, i, 2) * .3), { seed: i, wear: .5 }); m.box(k[0], .14 + k[1], k[2], k[3], .13 + k[1] + k[4], p.lod > 1 ? .42 : .88); } if (seed % 3 === 0) { m.mat('plain', 'plaster', jig(TT.khaki, .8), { seed, wear: .7 }); m.loft([[-1.6, -1.1], [1.6, -1.1], [1.6, 1.1], [-1.6, 1.1]], [[-1.2, -.8], [1.2, -.8], [1.2, .8], [-1.2, .8]], .98, 1.2); } }
export const bags = (S: Site, s: number, t: number, a: number, r: number, k: number, seed: number): void => S.put(s, t, a, r + 1, 1, p => sandbags(p, Array.from({ length: 11 }, (_, i): P => [cos(-2.3 + i * .46) * r, sin(-2.3 + i * .46) * r]), k, seed));
export { OLD, type Era };
