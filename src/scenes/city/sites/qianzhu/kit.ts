// 千柱之城各文件共用的画法和颜色。
import { MC, mx, type RGB } from '../haiya1/lib.ts';
export { barrow, bushes, fence, flag, junk, laundry, log, poles, stump, tent, tower, trees, truck } from '../../north/kit.ts';
export { awning, shed } from '../baiyue/kit.ts';
export { lean } from '../_small/bits.ts';
export { goods, wagon, hearth, camel } from '../luoye/lib.ts';
export { cow2 } from '../jinjialun/beasts.ts';
export { dugout, gunPit, trench } from '../xizhou/war.ts';
export { people, person } from '../xizhou/folk.ts';
export { nest } from '../haojiao/kit.ts';
export { near2 } from '../yinyue/town.ts';
export { palm } from '../shutiao/flora.ts';
export { Pen, Site, T as TT, WARM, crate, face, jig, lampBox, lampPost, MC, mix, mx, noise2, rng, type Era, type Mesh, type P, type RGB } from '../haiya1/lib.ts';
export const PI = Math.PI, TAU = PI * 2, { cos, sin, abs, min, max, floor, round, hypot } = Math;
/** 红土、红砂石、灰石、大木、石灰 */
export const LATER: RGB = mx(MC.rust, MC.soil, .3, 1.02), REDST: RGB = mx(mx(MC.rust, MC.sand, .42), MC.concrete, .12, .96), GREYST: RGB = mx(MC.concrete, MC.graphite, .3, .86), TIMBER: RGB = mx(MC.soil, MC.graphite, .3, .72), LIMEW: RGB = mx(MC.ceramic, MC.sand, .22, .95);
export const STONES: RGB[] = [REDST, GREYST, TIMBER, LIMEW];
/** 往雕像上涂的颜料：朱红、白、黑、赭黄、靛青 */
export const PAINT: RGB[] = [mx(MC.scarlet, MC.rust, .3, .9), mx(MC.ceramic, MC.sand, .12, .95), mx(MC.graphite, MC.soil, .2, .5), mx(MC.hazard, MC.sand, .4, .9), mx(MC.vaultBlue, MC.graphite, .3, .8)];
export const GILD: RGB = mx(MC.hazard, MC.sand, .3, 1), IRON: RGB = mx(MC.graphite, MC.rust, .28, .62), RUSTY: RGB = mx(MC.rust, MC.graphite, .42, .72), CLOTHS: RGB[] = [mx(MC.scarlet, MC.canvas, .2, .95), mx(MC.hazard, MC.canvas, .25, .98), mx(MC.ceramic, MC.canvas, .2), mx(MC.vaultBlue, MC.canvas, .3, .95), mx(MC.olive, MC.canvas, .25, .95)];
export const MARIGOLD: RGB = mx(MC.hazard, MC.scarlet, .28, 1);
