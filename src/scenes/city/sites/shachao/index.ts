// 沙虫巢穴上面的沙漠：一个漏斗形的沙坑，底下通到断开的洋流管道；沿着管子的走向，每隔几百米露出一座战前的检修井。写到的只有“巢穴长在一处破损的管道上”（529），地面的样子全是推测。
import { Surf } from '../../../../../contracts/world.ts';
import type { SiteDef } from '../../site.ts';
import { small } from '../_small/frame.ts';
import { up } from '../../north/kit.ts';
import { SITE, SX, SZ } from '../../../../vaults/lxs/dk.plan.ts';
import { MC, Site, TAU, cos, dark, hypot, metal, mx, place, polar, rng, sin, slim, snag, type P } from '../wudi/base.ts';
import { E, bare, height, since } from './land.ts';

const circle = (x: number, z: number, r: number, n = 24): P[] => Array.from({ length: n }, (_, i) => { const q = polar(i / n * TAU, r); return [q[0] + x, q[1] + z] as P; });
/** 检修井：八角的混凝土井塔，歪着，埋掉一大半 */
const shaft = (S: Site, x: number, z: number, rot: number, sink: number, seed: number): void => S.put(x, z, rot, 9, 0, p => { const m = up(p, -sink).f(), n = 8; m.mat('plain', 'concrete_worn', mx(MC.concrete, MC.sand, .3, .95), { seed, wear: 1 }); m.tube(0, -2, 0, 5.4, 13, 5.4, n, true); m.tube(0, 13, 0, 6.1, 13.9, 6.1, n, true); if (p.lod > 0) { m.mat('plain', 'concrete', mx(MC.vaultBlue, MC.sand, .45, .8), { seed, wear: .9 }); m.tube(0, 9.4, 0, 5.46, 10.9, 5.46, n, false); } if (p.lod > 1) { dark(m); m.box(0, 6.4, -5.02, 2.2, 8.9, .14); metal(m, mx(MC.rust, MC.concrete, .3), .9); for (let i = 0; i < 9; i++) m.bar([4.2, i * 1.5 + .4, 3.9], [4.9, i * 1.5 + .4, 3.2], .05); for (const s of [0, 1]) m.bar([4.2 + s * .7, 0, 3.9 - s * .7], [4.2 + s * .7, 14.4, 3.9 - s * .7], .06); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; m.bar([cos(a) * 5.7, 13.9, sin(a) * 5.7], [cos(a) * 5.7, 15, sin(a) * 5.7], .05); } } });
const pit = place('shachao:pit', circle(SX, SZ, 300), [since], (ch, e) => { const S = new Site(e, [0, 0], 0), r = rng(529);
  shaft(S, -3, -196, .4, 6.2, 3); shaft(S, 3, 262, 1.1, 8.8, 5);
  if (ch < since) return;
  /* 竖洞底下是黑的 */ S.put(SX, SZ, 0, 10, 0, p => { const m = p.f(); m.mat('plain', 'concrete', [.004, .004, .005], { seed: 1, wear: 0 }); m.tube(0, 13, 0, 8.6, 13.1, 8.6, 20, true); });
  /* 坑沿上翻出来的管片和岩块 */ for (let i = 0; i < 26; i++) { const q = polar(r() * TAU, 62 + r() * 78), k = .7 + r() * r() * 3.6; S.put(q[0] + SX, q[1] + SZ, r() * 6, 3, k > 2 ? 0 : 1, p => { const m = up(p, -k * .35).f(); m.mat('plain', 'concrete_worn', i % 3 ? mx(MC.sand, MC.soil, .35, .8) : mx(MC.concrete, MC.sand, .3, .8), { seed: i, wear: 1 }); const B = [[-k, 0, -k * .6], [k * .8, 0, -k * .7], [k, 0, k * .5], [-k * .7, 0, k * .7]], A = [[-k * .6, k * .8, -k * .3], [k * .5, k * .9, -k * .4], [k * .6, k * .6, k * .3], [-k * .5, k * .7, k * .4]]; m.poly([A[3], A[2], A[1], A[0]]); for (let j = 0; j < 4; j++) { const q = (j + 1) % 4; m.poly([B[q], B[j], A[j], A[q]]); } }); }
  slim(e, () => { for (let i = 0; i < 44; i++) { const q = polar(r() * TAU, 130 + r() * 170); S.put(q[0] + SX, q[1] + SZ, r() * 6, 2, 1, p => snag(p, 1.1 + r() * 1.7, i)); } }); });
const far = place('shachao:far', circle(0, -640, 40), [], (_c, e) => shaft(new Site(e, [0, 0], 0), 2, -640, 2, 7.4, 7));

export const shachao: SiteDef = small({ id: 'shachao', siteKey: SITE, E, top: 20, base: 500, at: [since], height, paint: () => Surf.Sand, lit: () => false, town: () => false, places: [pit, far],
  tune: (x, z, ch, g) => { /* 权重不满的地方会露出天然的草地，所以不是沙就是岩石 */ if (ch >= since && bare(x, z) > .5) { g.surf = Surf.Rock; g.surfW = 1; } g.veg = hypot(x - SX, z - SZ) < 360 ? 0 : .5; } });
