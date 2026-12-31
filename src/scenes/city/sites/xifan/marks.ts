// 西帆港添的几样东西：银月教堂后院的水窖和井水、打水的水槽和水车、码头上的人力门吊。
// 写到的：教堂挂着月亮、后院有水井、下面有地下室（827、831、833）；西帆港没有电气化的装卸设备（815），所以门吊靠踏轮和绞盘。
// 推测（照设计图）：水窖六十乘三十米、水槽和水车的位置、门吊的样子。教堂本身原文写得寒酸破败（815、827），仍是砖房。
import { person } from '../xizhou/folk.ts';
import { C as MC, mx } from '../../pal.ts';
import type { Mesh } from '../../mesh.ts';
import { DARK, IRON, PI, Pen, TT, WOOD, cos, hash, jig, lampPost, near2, sin, slim, type RGB, type Site } from './kit.ts';

const ROOF: RGB = mx(MC.concrete, MC.graphite, .25, .9), STONE: RGB = mx(MC.concrete, MC.sand, .3, .9), WATER: RGB = mx(MC.vaultBlue, MC.graphite, .35, .9), OCHRE: RGB = mx(MC.rust, MC.hazard, .35, .8);
const marble = (m: Mesh, c: RGB, k = 1) => m.mat('plain', 'concrete_worn', jig(c, k), { seed: 5, wear: .18 });

/** 后院：水窖的石顶（下面六十乘三十米）、通气的小穹顶、一角敞着的取水口 */
export function cistern(S: Site): void {
  S.put(3, -45.75, 0, 33, 1, p => {
    const m = p.f(), L = p.lod; marble(m, STONE, .9); m.box(0, -.4, 0, 30, .35, 14.75);
    for (let i = 0; i < 5; i++) for (const t of [-7, 7]) { const s = -18 + i * 10.5; marble(m, STONE, 1.02); m.tube(s, .35, t, 1.7, 1.4, 1.7, L > 1 ? 12 : 6, false); m.mat('plain', 'concrete_worn', ROOF); m.tube(s, 1.4, t, 1.9, 2.5, .25, L > 1 ? 12 : 6); }
    // 敞着的取水口：井沿、水面、伸下去的石阶
    m.mat('plain', 'concrete', WATER, { wear: .1 }); m.flat(-29, -6, -22, 6, .4); marble(m, STONE, 1.05); for (const f of [-1, 1]) { m.box(-25.5, .35, f * 6.3, 3.8, 1.2, .3); m.box(-25.5 + f * 3.8, .35, 0, .3, 1.2, 6); }
    if (L > 1) for (let i = 0; i < 6; i++) { marble(m, STONE, .8); m.box(-23, .3, -5 + i * .8, .9, 1 - i * .12, .4); }
  });
}

/** 打水的地方：从水窖接出来的管子、长水槽、排队的人、一排水车和几根路灯 */
export function waterline(S: Site, on: boolean, crowd: boolean): void {
  S.put(-40, 8, 0, 40, 1, p => { const m = p.f(); m.mat('metal', 'rust', IRON, { wear: .5 }); m.bar([10, .6, -46], [0, .6, -46], .45); m.bar([0, .6, -46], [0, .6, 38], .45); m.bar([0, .6, 38], [-7, .9, 38], .45); });
  S.put(-48, 47, 0, 8, 1, p => { const m = p.f(); marble(m, STONE, .9); m.box(0, -.3, 0, 7, .9, 1.1); m.mat('plain', 'concrete', WATER); m.flat(-6.6, -.75, 6.6, .75, .92); m.mat('metal', 'rust', IRON); for (let i = -2; i <= 2; i++) { m.box(i * 2.8, .9, -.9, .09, 1.9, .09); m.box(i * 2.8, 1.75, -.55, .07, 1.9, .42, { bottom: true }); } m.mat('plain', 'bark', WOOD, { wear: .6 }); for (const f of [-1, 1]) for (const g of [-1, 1]) m.box(f * 7.4, -.2, g * 2.2, .14, 3.2, .14); m.mat('plain', 'roof_tile', mx(MC.rust, MC.concrete, .3, .85)); for (const g of [-1, 1]) m.quad([[-8, 2.9, g * 2.8], [8, 2.9, g * 2.8], [8, 4, 0], [-8, 4, 0]], [0, .92, g * .37], [[0, 0], [16, 0], [16, 3], [0, 3]]); });
  near2(S.e, () => {
    if (crowd) for (let i = 0; i < 13; i++) { const s = i < 11 ? -44 + i * 1.9 : -44 + 10 * 1.9 + (hash(i, 2) - .5), t = i < 11 ? 50.4 + (hash(i, 1) - .5) * .7 : 50.4 + (i - 10) * 2.2; S.put(s, t, i < 11 ? -PI / 2 : PI, .7, 2, p => person(p, { seed: 8650 + i, kit: 'civ', pose: i % 3 ? 'carry' : 'walk' } as never)); }
    for (let k = 0; k < 6; k++) S.put(26 + k % 3 * 11, 52 + (k / 3 | 0) * 6, 0, 3, 1, p => watercart(p, k));
  }, 1);
  slim(S.e, () => { for (const f of [-1, 1]) { for (let i = 0; i < 3; i++) S.put(f * 17, 47 + i * 7, 0, 1.4, 1, p => lampPost(p, 4.8, on)); for (let i = 0; i < 3; i++) S.put(f * (30 + i * 14), 59, 0, 1.4, 1, p => lampPost(p, 4.8, on)); } });
}
/** 水车：两个大轮子上架一只横放的木桶，前面两根车辕 */
function watercart(p: Pen, seed: number): void {
  const m = p.f(), L = p.lod, n = L > 1 ? 12 : 7; m.mat('plain', 'bark', mx(WOOD, MC.soil, (seed % 3) * .2), { seed, wear: .7 }); m.limb([[-1.5, 1.55, 0], [1.5, 1.55, 0]], [.75, .75], n, true); m.box(0, .7, 0, 1.7, .9, .7, { bottom: true });
  for (const f of [-1, 1]) m.bar([1.6, .85, f * .5], [3.8, .55, f * .5], .09);
  m.mat('metal', 'rust', DARK, { wear: .5 }); if (L > 1) for (const s of [-.9, .9]) m.limb([[s - .06, 1.55, 0], [s + .06, 1.55, 0]], [.79, .79], n, true); for (const f of [-1, 1]) { let a: number[] | undefined; for (let i = 0; i <= n; i++) { const g = i / n * PI * 2, q = [cos(g) * .72, .72 + sin(g) * .72, f * .95]; if (a) m.bar(a, q, .1); a = q; } m.bar([-.72, .72, f * .95], [.72, .72, f * .95], .06); m.bar([0, 0, f * .95], [0, 1.44, f * .95], .06); }
}

/** 码头门吊：铁脚木臂，跨在码头面上，吊臂伸到舷外；动力是脚下的踏轮和绞盘（815：没有电动装卸设备） */
export function gantry(p: Pen, hw: number, seed: number): void {
  const m = p.f(4), L = p.lod, w = hw - 1.4, H = 22, out = hw + 17, c = jig(OCHRE, .92 + hash(seed, 3) * .16);
  m.mat('metal', 'rust', c, { seed, wear: .5 }); for (const s of [-w, w]) for (const t of [-4.5, 4.5]) m.bar([s, 0, t], [s, H, t * .7], .7);
  for (const t of [-3.2, 3.2]) { m.bar([-w, H, t], [out, H, t], .7, 1.1); if (L > 0) m.bar([w, 9, t * 1.4], [out * .8, H, t], .35); }
  m.box(-w * .2, H - .2, 0, w * .9, H + .4, 3.4, { bottom: true }); for (const t of [-2.6, 2.6]) m.bar([0, H, t], [0, H + 10, 0], .45);
  m.mat('metal', 'rust', IRON); m.bar([0, H + 10, 0], [out - 1, H + .6, 0], .14); m.bar([0, H + 10, 0], [-w, H + .6, 0], .14); const hy = 6 + seed % 5 * 1.6; m.bar([out - 3, H, 0], [out - 3, hy, 0], .1);
  m.mat('plain', 'plaster', mx(MC.canvas, MC.sand, .4), { seed }); m.box(out - 3, hy - 2.2, 0, 1.7, hy, 1.3, { bottom: true });
  if (L < 1) return; m.mat('plain', 'bark', WOOD, { seed, wear: .7 }); for (const t of [-.9, .9]) { let a: number[] | undefined; for (let i = 0; i <= 12; i++) { const g = i / 12 * PI * 2, q = [-w + 3.4 + cos(g) * 2.6, 2.7 + sin(g) * 2.6, t]; if (a) m.bar(a, q, .22); a = q; if (i < 6) m.bar(q, [-w + 3.4 - cos(g) * 2.6, 2.7 - sin(g) * 2.6, t], .1); } } m.bar([-w + 3.4, 2.7, -1.2], [-w + 3.4, 2.7, 1.2], .4);
}
