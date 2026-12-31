// 曙光城的预制板厂，还有工地上堆着的板。设计见“09 曙光城”那张图。
// 写到的：东郊的公寓用混凝土预制板拼起来，像搭积木（535、550）；一千栋、四万多户（618）。巨石城那边的板由巨石城自己的工厂做（550）。
// 推测：曙光城也有一座板厂，在火车站东边、主干道旁；300 米长、60 米宽、25 米高，八条蒸养窑，板子每块 6 米长、3 米宽、20 厘米厚。
import { rng } from '../../../shared/noise.ts';
import type { RGB } from '../city.ts';
import { folk } from '../folk.ts';
import { Site, T, jig, lampPost, type Pen } from '../north/kit.ts';
import { C as MC, mx as blend } from '../pal.ts';
import type { P } from '../poly.ts';
import { sign } from './jushi_kit.ts';

type R4 = [number, number, number, number];
/** 板厂占地：x0, z0, x1, z1 */ export const PLANT: R4 = [1202, -11946, 1546, -11744];
export const CORN: RGB = blend(MC.ceramic, MC.sand, .4, .96);
const RAW: RGB = blend(MC.concrete, MC.ceramic, .35, 1), WALLC: RGB = blend(MC.concrete, MC.sand, .3, .98), YEL: RGB = blend(MC.hazard, MC.sand, .3, .95), DARK: RGB = blend(MC.graphite, MC.concrete, .12, .7);
/** 一摞平放的板：n 块，每块 6×3×0.2 米，中间垫木条 */
export function flatStack(p: Pen, n: number, seed: number): void { const m = p.f(); if (p.lod < 2) { m.mat('plain', 'concrete', RAW, { seed, wear: .2 }); return m.box(0, 0, 0, 3, n * .32, 1.5); } for (let i = 0; i < n; i++) { m.mat('plain', 'concrete', jig(RAW, .9 + (i * 7 + seed) % 5 * .03), { seed: seed + i, wear: .2 }); m.box((i % 3 - 1) * .06, .14 + i * .32, 0, 3, .34 + i * .32, 1.5, { bottom: true }); } if (p.lod < 2) return; m.mat('plain', 'bark', T.old); for (let i = 0; i < n; i++) for (const s of [-2, 2]) m.box(s, i * .32, 0, .08, .14 + i * .32, 1.5); }
/** 立着放的墙板：架子上斜靠两排，板上留着窗洞 */
export function rackStack(p: Pen, n: number, seed: number): void { const m = p.f(), win = p.lod > 1; if (p.lod < 2) { m.mat('plain', 'concrete', jig(RAW, .92), { seed, wear: .2 }); return m.box(0, 0, 0, 3, 3.2, n * .32); } m.mat('metal', 'rust', YEL, { wear: .4 }); m.box(0, 0, 0, 3.1, .25, n * .3 + .6); for (const s of [-2.8, 2.8]) m.bar([s, .2, 0], [s, 3.3, 0], .2); for (let i = 0; i < n; i++) for (const g of [-1, 1]) { const z = g * (.3 + i * .32); m.mat('plain', 'concrete', jig(RAW, .9 + (i * 5 + seed) % 6 * .025), { seed: seed + i, wear: .15 }); if (win) { m.box(-2.25, .25, z, .75, 3.2, .1); m.box(2.25, .25, z, .75, 3.2, .1); m.box(0, .25, z, 1.5, 1.15, .1); m.box(0, 2.65, z, 1.5, 3.2, .1, { bottom: true }); } else m.box(0, .25, z, 3, 3.2, .1); } }
/** 拉板的平板车：车头加一节板架 */
export function slabTruck(p: Pen, seed: number): void { const m = p.f(), n = p.lod > 1 ? 12 : 6; m.mat('metal', 'concrete', [T.blue, T.red, T.olive][seed % 3], { wear: .25, seed }); m.box(-6.2, .9, 0, 1.2, 3.1, 1.2, { bottom: true }); m.mat('plain', 'concrete', T.glass); m.box(-7.42, 1.9, 0, .03, 2.8, 1.05); m.mat('metal', 'rust', DARK, { wear: .5 }); m.box(.4, .95, 0, 5.8, 1.25, 1.2, { bottom: true }); for (const s of [-6, -3.9, 2.6, 3.8, 5]) for (const g of [-1, 1]) m.limb([[s, .52, g * 1.12], [s, .52, g * .78]], [.52, .52], n, true); for (let i = 0; i < 3; i++) { m.mat('plain', 'concrete', jig(RAW, .92 + i * .04), { seed: seed + i, wear: .15 }); m.box(1.2, 1.28, (i - 1) * .42, 3, 4.2, .1, { bottom: true }); } m.mat('metal', 'rust', YEL); for (const s of [-1.6, 4]) for (const g of [-1, 1]) m.bar([s, 1.25, g * 1.05], [s, 3.9, 0], .1); }
/** 吊在半空的一块板：y 是吊钩高度 */
export function hung(p: Pen, y: number, s: number): void { const m = p.f(); m.mat('plain', 'concrete', RAW, { wear: .1 }); m.box(s, y - 6.4, 0, 3, y - 3.4, .1, { bottom: true }); m.mat('metal', 'rust', DARK); for (const g of [-2.4, 2.4]) m.bar([s, y, 0], [s + g, y - 3.4, 0], .07); }

export function plant(S: Site): void {
  const [x0, z0, x1, z1] = PLANT, cx = (x0 + x1) / 2, hz = z0 + 52, q = (a: number, b: number, c: number, d: number): P[] => [[a, b], [c, b], [c, d], [a, d]]; S.area(q(x0, z0, x1, z1), blend(MC.concrete, MC.asphalt, .3, .9), 1); for (let i = 0; i < 6; i++) S.area(q(x0 + 8 + i * 55, hz + 38, x0 + 60 + i * 55, z1 - 26), jig(WALLC, .86 + i % 2 * .07), 1);
  // 主厂房：八条窑，一条占 37.5 米
  for (let i = 0; i < 8; i++) S.put(cx - 131.25 + i * 37.5, hz, 0, 36, 0, p => { const m = p.f(), L = p.lod, a = 18.75; m.mat('panelwall', 'concrete_panel', jig(WALLC, .97 + i % 2 * .04), { seed: 6100 + i, wear: .2, soot: .05 }); m.box(0, 0, 0, a, 25, 30); m.mat('plain', 'concrete', blend(MC.concrete, MC.graphite, .2), { wear: .2 }); for (const s of [-a + .8, a - .8]) m.box(s, 0, 30.6, .8, 26, .8); m.box(0, 19.4, 30.8, a, 20.4, .9, { bottom: true });
    // 朝料场的一面：窑门，开着的里面透出热气和暖光
    const open = i % 3 !== 1; for (const s of [-9, 9]) { m.mat('plain', 'concrete', DARK); m.box(s, 0, 30.1, 7, 9, .1); if (open || s < 0) { m.mat('lamp', 'concrete', [1, .72, .42], { lit: .35 }); m.box(s, 8.1, 30.3, 5, 8.5, .12, { bottom: true }); m.mat('plain', 'concrete', jig(RAW, .85)); if (L > 0) for (let k = 0; k < 5; k++) m.box(s - 4 + k * 2, .3, 30.4, .1, 3.2, .3); } else { m.mat('metal', 'corrugated', T.blue, { wear: .25 }); m.box(s, 0, 30.3, 6.9, 8.9, .1); } }
    m.mat('plain', 'concrete', T.glass, { wear: .1 }); m.box(0, 12.4, 30.05, a - 2, 17.6, .08); m.box(0, 12.4, -30.05, a - 2, 17.6, .08); if (L > 0) { m.mat('metal', 'concrete', T.white); for (let k = -4; k <= 4; k++) m.box(k * 3.7, 12.4, 30.16, .14, 17.6, .06); }
    // 屋顶：天窗、排汽管
    m.mat('plain', 'corrugated', blend(MC.vaultBlue, MC.alloy, .5), { wear: .2, seed: i }); m.box(0, 25, 0, a - 4, 28.4, 7); m.mat('metal', 'concrete', T.white, { wear: .2 }); for (const s of [-10, 10]) m.tube(s, 25, 18, 1.1, 33, 1, L > 1 ? 14 : 7, true); if (L > 1) { m.mat('metal', 'rust', DARK); m.bar([-a, 26, 25], [a, 26, 25], .5); m.bar([-a, 26.2, -24], [a, 26.2, -24], .7); } });
  S.put(cx, hz, 0, 40, 0, p => sign(p, '预制板厂', { y: 20.8, t: 31.8, h: 4, c: T.red, ink: T.white, step: 5.4 }));
  // 西头：四座水泥罐、砂石斗、上料斜廊
  for (let i = 0; i < 4; i++) S.put(x0 + 12, z0 + 28 + i * 13, 0, 8, 0, p => { const m = p.f(), n = p.lod > 1 ? 20 : 10; m.mat('metal', 'concrete', i % 2 ? T.white : blend(MC.alloy, MC.ceramic, .5), { wear: .25, seed: i }); m.tube(0, 7, 0, 5, 34, 5, n, false); m.tube(0, 34, 0, 5, 37, 1.2, n); m.tube(0, 3, 0, 1, 7, 5, n, false); m.mat('metal', 'rust', DARK); for (const [s, t] of [[-3.6, -3.6], [3.6, -3.6], [3.6, 3.6], [-3.6, 3.6]]) m.box(s, 0, t, .35, 8, .35); });
  S.put(x0 + 12, z0 + 48, 0, 34, 0, p => { const m = p.f(); m.mat('metal', 'concrete', T.red, { wear: .3 }); m.bar([0, 38, -22], [0, 38, 22], 2.2, 2); m.bar([0, 38, 0], [16, 26, 0], 2, 1.8); });
  // 料场：两台 60 米跨的龙门吊，吊着板；立板架和平放的板一排一排
  const yz = hz + 82; for (const s of [x0 + 96, x1 - 88]) S.put(s, yz, 0, 40, 0, p => { const m = p.f(), H = 17; m.mat('metal', 'concrete', YEL, { wear: .3 }); for (const t of [-34, 34]) { for (const g of [-1, 1]) m.bar([g * 5, .8, t], [g * 1.4, H, t], .8, .9); m.box(0, .2, t, 6, 1.2, .5, { bottom: true }); } for (const g of [-1.6, 1.6]) m.bar([g, H + .9, -40], [g, H + .9, 40], .8, 1.9); m.mat('metal', 'concrete', T.white, { wear: .2 }); m.box(0, H + 1.8, 9, 2.6, H + 3.8, 2.2, { bottom: true }); hung(p.at(0, 9), H, 0); p.f(); });
  for (const t of [-34, 34]) S.put(cx, yz + t, 0, 160, 0, p => { const m = p.f(); m.mat('metal', 'rust', T.steel, { wear: .7 }); m.box(0, 0, 0, 162, .16, .07); });
  const r = rng(6150); for (let i = 0; i < 15; i++) for (let j = 0; j < 5; j++) { if (r() < .12) continue; const s = x0 + 18 + i * 22, t = yz - 25 + j * 12.5, k = (i + j) % 3; S.put(s, t, k ? 0 : 1.5708, 5, 0, p => k === 1 ? flatStack(p, 6 + (i * j) % 5, i * 9 + j) : rackStack(p, 5 + (i + j) % 4, i * 9 + j)); }
  for (let i = 0; i < 7; i++) S.put(x0 + 40 + i * 46, z1 - 13, i % 2 ? Math.PI : 0, 8, 1, p => slabTruck(p, i)); for (let i = 0; i < 8; i++) S.put(x0 + 22 + i * 43, z1 - 4, 0, 1.4, 1, p => lampPost(p, 9, true)); for (let i = 0; i < 30; i++) S.put(x0 + 14 + r() * 316, hz + 36 + r() * (z1 - hz - 42), r() * 6, 1, 2, p => folk(p.f(), 0, 0, 0, 0, 6160 + i, p.lod > 2, { hat: true, step: i % 2 ? .3 : 0 } as never));
}
