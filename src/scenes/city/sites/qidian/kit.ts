// 奇点城自己的小件：路灯、单元门、区号、食堂、球场、公告栏、长椅、晾衣架、铺面招牌。样子和颜色全城统一，因为是仿生人管的。
import { hanzi } from '../../hanzi.ts';
import { M } from '../../city.ts';
import { digits } from '../../north/kit.ts';
import { HUE, MC, Pen, Site, jig, lampBox, mx, rng, type Mesh, type P, type RGB } from '../haiya1/lib.ts';
import { ANG, at } from './plan.ts';

export const LAWN: RGB = mx(MC.olive, MC.straw, .16, .93), PAVE: RGB = mx(MC.concrete, MC.ceramic, .16, .93), PATH: RGB = mx(MC.concrete, MC.sand, .3, .95), TAR: RGB = mx(MC.asphalt, MC.concrete, .28), DIRT: RGB = mx(MC.soil, MC.sand, .42, .9), STEEL: RGB = mx(MC.alloy, MC.concrete, .3), COURT: RGB = mx(MC.rust, MC.concrete, .42, .92), COURT2: RGB = mx(MC.olive, MC.concrete, .4, .92);
/** 四种色带，一片（五格见方）一种 */ export const BAND: RGB[] = [mx(HUE.union, MC.ceramic, .16), mx(MC.rust, MC.ceramic, .2, .95), mx(MC.olive, MC.ceramic, .24, .95), mx(MC.hazard, MC.canvas, .5, .9)];
export const WALLS: RGB[] = [mx(MC.concrete, MC.ceramic, .5), mx(MC.ceramic, MC.sand, .34, .96), mx(MC.concrete, MC.ceramic, .3, .98), mx(MC.ceramic, MC.canvas, .3, .94)], ROOFS: RGB[] = [mx(MC.concrete, MC.graphite, .3), mx(MC.graphite, MC.concrete, .5), mx(MC.concrete, MC.alloy, .5, .86), mx(MC.concrete, MC.graphite, .18)];
/** 以城的坐标为准的场地：原点 (s, t)，方向和街一致 */
export const site = (e: ConstructorParameters<typeof Site>[0], s = 0, t = 0, da = 0): Site => new Site(e, at(s, t), ANG + da);

/** 大道上的路灯：白色方柱，两边挑头，全城一个样 */
export function lamp2(p: Pen, h = 9.4, two = false): void {
  const m = p.f(); m.mat('metal', 'concrete', HUE.white, { wear: .08 }); if (p.lod < 2) { m.box(0, -.2, 0, .11, h, .11); m.mat('lamp', 'concrete', [1, .93, .8], { lit: .95 }); m.box(0, h - .1, 1, .3, h + .12, .7, { bottom: true }); if (two) m.box(0, h - .1, -1, .3, h + .12, .7, { bottom: true }); return; }
  m.box(0, -.3, 0, .2, .7, .2); m.limb([[0, .7, 0], [0, h - .6, 0], [0, h, 0]], [.11, .085, .07], p.lod > 2 ? 8 : 5); for (const f of two ? [1, -1] : [1]) { m.mat('metal', 'concrete', HUE.white, { wear: .08 }); m.bar([0, h - .3, 0], [0, h + .1, f * 1.5], .09); m.box(0, h + .06, f * 1.75, .17, h + .19, .5, { bottom: true }); m.mat('lamp', 'concrete', [1, .93, .8], { lit: .95 }); m.box(0, h + .02, f * 1.75, .13, h + .06, .44, { bottom: true }); }
  if (p.lod > 2) { m.mat('plain', 'plaster', BAND[0], { wear: .1 }); m.box(0, 3.1, 0, .13, 3.5, .13, { bottom: true }); }
}
/** 单元门：雨篷、门、两级台阶、门灯、单元号。朝 +t，画在墙面 t=0 外面 */
export function porch(p: Pen, no: number, c: RGB, lit: number): void {
  const m = p.f(); m.mat('plain', 'concrete', PAVE, { wear: .3 }); m.box(0, -.3, .9, 1.7, .14, 1); m.box(0, 2.75, .9, 1.75, 2.95, 1, { bottom: true }); m.mat('plain', 'plaster', c, { wear: .15 }); m.box(0, 2.95, 1.86, 1.75, 3.35, .06, { bottom: true }); for (const s of [-1.6, 1.6]) m.box(s, .14, 1.7, .08, 2.75, .08); m.mat('plain', 'concrete', mx(MC.graphite, c, .3), { wear: .2 }); m.box(0, .14, .03, .85, 2.35, .05); lampBox(m, 0, 2.66, .8, .3, .16, lit); if (p.lod < 3) return;
  m.mat('plain', 'concrete', HUE.glass); for (const s of [-.42, .42]) m.box(s, .9, .1, .28, 2.1, .02); m.mat('metal', 'concrete', STEEL); for (const s of [-.08, .08]) m.box(s, 1, .12, .02, 1.4, .03); digits(m, String(no), 0, 2.98, 1.95, .32, HUE.white, -1); m.mat('plain', 'corrugated', STEEL, { wear: .3 }); m.box(-2.6, .7, .12, .55, 1.6, .12, { bottom: true }); m.mat('plain', 'plaster', HUE.white); for (let i = 0; i < 12; i++) m.box(-3 + (i % 6) * .16, .8 + (i > 5 ? .4 : 0), .25, .06, 1.12 + (i > 5 ? .4 : 0), .01);
}
/** 山墙上的区号：一条竖色带，上头三位数字。朝 +t */
export function gable(p: Pen, no: number, b: number, h: number, c: RGB): void {
  const m = p.f(), n = String(no).padStart(3, '0'); m.mat('plain', 'plaster', c, { wear: .15 }); m.box(-b * .55, 0, .04, b * .16, h, .05); m.box(b * .28, h * .52, .04, b * .52, h * .52 + 4.2, .05); if (p.lod > .5) digits(m, n, b * .28, h * .52 + .7, .11, 2.8, HUE.white, -1);
}
/** 食堂兼公共活动室：一层大厅、大玻璃、门廊、排烟管。朝 +t */
export function canteen(S: Site, s: number, t: number, a: number, b: number, c: RGB, wall: RGB, roof: RGB, seed: number, lit: number, txt = '食堂'): void {
  S.bld(s, t, a, b, 5.4, M.Box, 'suite', 'plaster', wall, { roof: 'concrete', rtint: roof, lit, wear: .08, green: 0, seed }); S.put(s, t + b, 0, a, 1, p => {
    const m = p.f(); m.mat('plain', 'plaster', c, { wear: .12 }); m.box(0, 5.4, -b, a + .5, 6, b + .5, { bottom: true }); m.mat('plain', 'concrete', PAVE, { wear: .2 }); m.box(0, 3.5, 1.7, a * .5, 3.8, 1.8, { bottom: true }); for (const e of [-1, 1]) m.box(e * a * .46, -.2, 3.1, .16, 3.5, .16); m.box(0, -.3, 1.7, a * .52, .15, 2); m.mat('metal', 'concrete', STEEL, { wear: .3 }); for (const e of [-1, 1]) m.tube(e * a * .6, 6, -b * 1.4, .55, 8.6, .45, p.lod > 1 ? 10 : 5); m.box(a * .2, 6, -b, 2.4, 7.4, 1.2); lampBox(m, 0, 3.38, 1.7, a * .3, .2, lit);
    if (txt) { const h = 1.35, w = [...txt].length * 1.18 * h; m.mat('plain', 'plaster', HUE.white); m.box(0, 3.84, 3.42, w / 2 + .4, 5.44, .08, { bottom: true }); m.mat('metal', 'concrete', c, { wear: .05 }); hanzi(m, txt, -w / 2 + .1, 3.96, 3.56, h, { flat: p.lod < 3 }); }
  });
}
/** 球场的篮球架 */
export const hoop = (p: Pen): void => { const m = p.f(); m.mat('metal', 'concrete', HUE.union, { wear: .3 }); m.bar([0, -.3, 0], [0, 3.4, 0], .16); m.bar([0, 3.3, 0], [0, 3.5, 1.2], .12); m.mat('plain', 'plaster', HUE.white, { wear: .3 }); m.box(0, 2.9, 1.25, .9, 4, .04, { bottom: true }); m.mat('metal', 'concrete', MC.rust); if (p.lod > 2) for (let i = 0; i < 10; i++) { const a = i * .6283, b = a + .6283; m.bar([Math.cos(a) * .23, 3.05, 1.55 + Math.sin(a) * .23], [Math.cos(b) * .23, 3.05, 1.55 + Math.sin(b) * .23], .03); } };
/** 公告栏：两根柱子一块板，上面贴着表格 */
export function notice(p: Pen, seed: number, c: RGB): void { const m = p.f(), r = rng(seed); m.mat('metal', 'concrete', STEEL); for (const s of [-1.6, 1.6]) m.box(s, -.3, 0, .06, 2.4, .06); m.mat('plain', 'plaster', c, { wear: .2 }); m.box(0, 1, 0, 1.6, 2.2, .05, { bottom: true }); m.box(0, 2.3, 0, 1.8, 2.42, .3, { bottom: true }); if (p.lod < 3) return; m.mat('plain', 'plaster', HUE.white); for (let i = 0; i < 6; i++) { const s = -1.3 + (i % 3) * 1.02 + r() * .1, y = 1.08 + (i > 2 ? .56 : 0); m.box(s + .25, y, .06, .3, y + .46, .012); m.mat('plain', 'concrete', MC.graphite); for (let k = 0; k < 4; k++) m.box(s + .25 - r() * .06, y + .08 + k * .09, .075, .18 + r() * .06, y + .11 + k * .09, .004); m.mat('plain', 'plaster', HUE.white); } }
/** 长椅 */
export const seat = (p: Pen): void => { const m = p.f(); m.mat('plain', 'concrete', PAVE, { wear: .3 }); for (const s of [-.7, .7]) m.box(s, -.1, 0, .09, .4, .2); m.mat('plain', 'bark', mx(MC.rust, MC.sand, .5), { wear: .3 }); for (const t of [-.14, 0, .14]) m.box(0, .4, t, .95, .45, .055, { bottom: true }); };
const CLOTH: RGB[] = [mx(MC.vaultBlue, MC.ceramic, .35), mx(MC.rust, MC.ceramic, .4), HUE.white, mx(MC.olive, MC.ceramic, .4), mx(MC.hazard, MC.canvas, .6), mx(MC.graphite, MC.ceramic, .3)];
/** 晾衣架：一排排钢管，挂着衣服床单 */
export function dryers(p: Pen, n: number, L: number, seed: number): void { const m = p.f(), r = rng(seed * 7 + 1); m.mat('metal', 'concrete', STEEL, { wear: .2 }); for (let k = 0; k < n; k++) { const t = (k - (n - 1) / 2) * 1.7; for (const s of [-L, 0, L]) m.box(s, -.2, t, .04, 2, .04); m.box(0, 1.96, t, L, 2, .025, { bottom: true }); } for (let k = 0; k < n; k++) { const t = (k - (n - 1) / 2) * 1.7; for (let s = -L + .3; s < L - .6;) { const w = r() < .3 ? .8 : .3; s += w; if (r() < .3) { s += .3; continue; } m.mat('plain', 'plaster', jig(CLOTH[Math.floor(r() * 6)], .85 + r() * .2), { wear: .2 }); const h = w > .5 ? 1.3 : .75 + r() * .3; if (p.lod > 2) m.box(s, 1.95 - h, t, w - .04, 1.96, .02, { bottom: true }); else m.box(s, 1.95 - h, t, w, 1.96, .02); s += w; } } }
/** 自行车棚 */
export function bikeShed(p: Pen, L: number, c: RGB, seed: number): void { const m = p.f(), r = rng(seed), n = Math.round(L / .6); m.mat('metal', 'concrete', STEEL, { wear: .2 }); for (const s of [-L, 0, L]) { m.box(s, -.2, -.9, .05, 2.3, .05); m.bar([s, 2.3, -.9], [s, 2.1, 1.1], .06); } m.mat('metal', 'corrugated', c, { wear: .2 }); m.quad([[-L - .2, 2.42, -1.1], [L + .2, 2.42, -1.1], [L + .2, 2.14, 1.3], [-L - .2, 2.14, 1.3]], [0, 1, .1], [[0, 0], [L * 2, 0], [L * 2, 2], [0, 2]]); m.quad([[-L - .2, 2.36, -1.1], [L + .2, 2.36, -1.1], [L + .2, 2.08, 1.3], [-L - .2, 2.08, 1.3]], [0, -1, -.1], [[0, 0], [L * 2, 0], [L * 2, 2], [0, 2]], .6); if (p.lod < 3) { m.mat('metal', 'rust', mx(MC.graphite, MC.vaultBlue, .3)); m.box(0, .2, 0, L * .9, .75, .4); return; }
  for (let i = 0; i < n * 2; i++) { if (r() < .2) continue; const s = -L + .3 + i * .6 / 1.02, q = jig(CLOTH[Math.floor(r() * 6)], .7); m.mat('metal', 'concrete', MC.graphite); for (const t of [-.5, .5]) m.limb(Array.from({ length: 9 }, (_, k) => [s, .33 + Math.sin(k * .785) * .31, t + Math.cos(k * .785) * .31]), Array.from({ length: 9 }, () => .022), 3); m.mat('metal', 'concrete', q, { wear: .3 }); m.bar([s, .33, -.5], [s, .85, -.3], .035); m.bar([s, .85, -.3], [s, .8, .35], .035); m.bar([s, .8, .35], [s, .33, .5], .035); m.bar([s, .35, .02], [s, .85, .32], .035); m.bar([s - .22, .98, -.32], [s + .22, .98, -.32], .03); m.box(s, .88, .36, .06, .94, .14, { bottom: true }); } }
export const word = (m: Mesh, txt: string, y: number, t: number, h: number, lod: number): void => hanzi(m, txt, -([...txt].length * 1.18 - .18) * h / 2, y, t, h, { flat: lod < 3 });
export type { P, RGB };
