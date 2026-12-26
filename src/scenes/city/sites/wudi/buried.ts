// 1 号绿洲的旧河堤：绿洲已经被沙海埋掉了（431）。沙从西北方向压过来，那半圈堤整个埋在沙山底下，东南半圈还露着；圈里的镇子只剩屋顶。样子和位置是推测。
import { Surf } from '../../../../../contracts/world.ts';
import type { SiteDef } from '../../site.ts';
import { small } from '../_small/frame.ts';
import { dam, H, R, STEP, type Dam } from '../oasis/dam.ts';
import { hash3, mix, smooth, wn } from '../oasis/plan.ts';
import { hearth, truck } from '../luoye/lib.ts';
import { up } from '../../north/kit.ts';
import { MC, PI, Site, T, TAU, WOOD, abs, camel, clay, cos, dark, fit, floor, hypot, max, metal, mudHouse, mx, nomad, place, polar, rng, sin, slim, snag, wood, type P } from './base.ts';
import { dem } from './dem/d1.ts';

const PL = fit(dem), flat = (x: number, z: number): number => PL[0] + PL[1] * x + PL[2] * z, WX = -.74, WZ = -.673, D: Dam = { plane: flat, gates: [60, 180] }, circle = (r: number, n = 48): P[] => Array.from({ length: n }, (_, i) => polar(i / n * TAU, r));
/** 这个方向上的沙埋到堤的多高 */
const cover = (x: number, z: number): number => { const r = hypot(x, z) || 1, u = (x * WX + z * WZ) / r; return mix(16, 116, smooth(-.62, .42, u + .34 * wn(x / r * 3000, z / r * 3000, 1500, 3))); };
/** 一道道沙丘：迎风面缓，背风面陡 */
const dune = (x: number, z: number, L: number, k: number): number => { const f = ((x * WX + z * WZ + L * .55 * wn(x, z, L * 2.2, k)) / L % 1 + 1) % 1, s = f < .24 ? f / .24 : 1 - (f - .24) / .76; return s * s * (3 - 2 * s) * (.35 + .65 * smooth(-.6, .7, wn(x, z, L * 3, k + 1))); };
export function sand(x: number, z: number): number {
  const r = hypot(x, z), d = r - R, c = cover(x, z), g = max(0, abs(d) - 34), out = d > 0, w = out ? mix(520, 1250, c / 116) : mix(300, 760, c / 116), wall = c * Math.exp(-((g / w) ** 1.25)), bed = (out ? 5 : 15 + 7 * wn(x, z, 1700, 9)) * smooth(13400, 11200, r), town = r < 900 ? smooth(900, 420, r) : 0;
  return max(wall, 0) * .92 + bed * (1 - .72 * town) + (22 * dune(x, z, 520, 11) + 7 * dune(x, z, 150, 21)) * (1 - .8 * smooth(140, 30, g)) * (1 - .86 * town);
}
const height = (x: number, z: number): number => { const r = hypot(x, z), k = smooth(13200, 10500, r); return mix(dem(x, z), flat(x, z), k) + sand(x, z); };
const near = (id: string, r: number, f: (S: Site) => void) => place(id, circle(r), [], (_c, e) => f(new Site(e, [0, 0], 0)));

export const buried: SiteDef = small({ id: 'wd1', siteKey: 'll:88.2,39.56', E: 14000, top: 170, base: 400, height, paint: () => Surf.Sand, lit: () => false, town: () => false, places: [
  place('wd1:dam', circle(R + 90, 96), [], (_c, e) => dam(e, D, k => { const [x, z] = polar(k * STEP, R); return sand(x, z) < H + 3; })),
  near('wd1:town', 760, S => { const r = rng(431); /* 只剩屋顶和半截墙的镇子 */ for (let i = 0; i < 210; i++) { const a = i * 2.39996, d = 26 + 34 * Math.sqrt(i) * 1.02 * .8, q = polar(a, d); if (abs(q[0]) < 6 || abs(q[1]) < 6) continue; const k = 1.1 + 1.9 * hash3(i, 1, 4) + d / 420, seed = floor(r() * 9999), two = hash3(i, 3, 4) < .4; S.put(q[0], q[1], floor(hash3(i, 2, 4) * 4) * PI / 2 + .1 * sin(i), 8, 0, p => mudHouse(up(p, -k), { w: 3.6 + hash3(i, 5, 4) * 2.6, d: 3.2 + hash3(i, 6, 4) * 1.6, fl: two ? 2 : 1, seed, bare: true, lit: 0 })); }
    /* 露出沙面的水塔和祠堂圆顶 */ S.put(-120, 60, 0, 8, 0, p => { const m = up(p, -4).f(), n = p.lod > 1 ? 20 : 9; m.mat('metal', 'rust', mx(MC.rust, MC.concrete, .25, .8), { wear: 1, seed: 4 }); for (let i = 0; i < 4; i++) { const c = cos(i * PI / 2 + .6), s = sin(i * PI / 2 + .6); m.bar([c * 5, -2, s * 5], [c * 3.7 + .9, 13, s * 3.7], .4); } m.tube(.9, 12.6, 0, 2, 14, 4.2, n, false); m.tube(.9, 14, 0, 4.2, 18.5, 4.2, n, false); m.tube(.9, 18.5, 0, 4.3, 20, .4, n, false); }); S.put(40, -30, 0, 9, 0, p => { const m = up(p, -5).f(), n = p.lod > 1 ? 24 : 10; clay(m, mx(MC.ceramic, MC.sand, .35, .95), 2, .6); m.box(0, 0, 0, 7, 7.4, 7); for (let i = 0; i < 6; i++) m.tube(0, 7.2 + sin(i / 6 * PI / 2) * 6, 0, cos(i / 6 * PI / 2) * 6, 7.2 + sin((i + 1) / 6 * PI / 2) * 6, cos((i + 1) / 6 * PI / 2) * 6 + .05, n, false); if (p.lod > 1) { dark(m); m.box(0, 5.2, -7.02, 1.2, 7, .04); } });
    slim(S.e, () => { for (let i = 0; i < 90; i++) { const q = polar(r() * TAU, 130 + r() * 560); S.put(q[0], q[1], r() * 6, 2, 1, p => snag(p, 2.4 + hash3(i, 9, 4) * 4, i)); } }); for (let i = 0; i < 7; i++) S.put(190 + i * 13, -90 + 9 * sin(i), .5 + i * .1, 5, 1, p => truck(up(p, -.9), { burn: true, seed: i })); }),
  /* 东南面堤脚下：避风的牧民营地，守着一口还出水的老出水口 */ near('wd1:camp', 10500, S => { const c = polar(45.5 * STEP, R - 175), Q = new Site(S.e, c, 45.5 * STEP); Q.spot(0, 0, 34, mx(MC.sand, MC.soil, .2, 1), .6, .2, 3); for (let i = 0; i < 7; i++) Q.put(sin(i * 1.7) * 26, -34 + i * 11, i, 5, 0, p => { const m = p.f(), c2 = mx(MC.graphite, MC.soil, .3 + i % 3 * .1, .8), W = 4.6, L = 3.4; m.mat('plain', 'plaster', c2, { seed: i, wear: .5 }); for (const f of [-1, 1]) for (const g of [-1, 1]) m.quad([[0, 2.7, 0], [f * W * .5, 2.4, 0], [f * W, 1, g * L], [0, 1.3, g * L]], [0, 1, g * .4], [[0, 0], [2, 0], [2, 3], [0, 3]]); wood(m, WOOD, i); for (const s of [-W * .5, 0, W * .5]) m.bar([s, 0, 0], [s, 2.75, 0], .1); for (const f of [-1, 1]) for (const g of [-1, 1]) m.bar([f * W, 1, g * L], [f * (W + 2), 0, g * (L + 1.6)], .03); }); for (let i = 0; i < 12; i++) { Q.put(16 + i % 4 * 5, 20 + floor(i / 4) * 6, i * 1.3, 3, 1, p => camel(p, { seed: i, lie: i % 3 !== 0, load: false })); if (i < 9) Q.put(cos(i) * 8, sin(i) * 8, i, 1, 2, p => nomad(p, i)); } hearth(Q, 0, 0, true, 3); Q.put(62, -6, 0, 6, 1, p => { const m = p.f(); m.mat('plain', 'concrete_worn', mx(MC.concrete, MC.sand, .35), { wear: .8 }); m.box(0, -.4, 0, 5, .7, 3); m.mat('plain', 'concrete', mx(MC.vaultBlue, MC.olive, .3, .6), { wear: .1 }); m.box(0, .5, 0, 4.5, .74, 2.5); metal(m, mx(MC.rust, MC.concrete, .4), .9); m.limb([[60, 2, 0], [8, 1.7, 0], [4.8, 1.5, 0]], [.3, .3, .3], 10); }); }),
] });
void T;
