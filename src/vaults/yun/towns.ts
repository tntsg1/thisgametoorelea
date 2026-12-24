// 永东市空掉的聚居地：平面表在 stowns.ts，这里补上楼里特别的东西：没吃完的饭、墙上的字、从地漏里爬出来的菌丝、屋顶的哨位。
import { bags } from '../h117.ts';
import { M, type Kit } from '../kit.ts';
import { raiseOld } from './old.ts';
import { barrel, rng, tank, washing } from './house.ts';
import { TOWNS, TOWN_SPEC } from './stowns.ts';
/** 一片刚长出来的菌丝：从 (x, z) 往外爬 */
const creep = (k: Kit, x: number, z: number, s: number, seed: number) => { const r = rng(seed); k.at('room', 1); k.m(M.Flesh, [.62, .5, .4]); for (let i = 0; i < 9; i++) { let a = i / 9 * 6.28 + r(), px = x, pz = z, w = .05 * s; const P: number[][] = [[px, .02, pz]]; for (let j = 0; j < 6; j++) { a += (r() - .5) * 1.1; px += Math.cos(a) * .34 * s; pz += Math.sin(a) * .34 * s; P.push([px, .02 + r() * .02, pz]); } k.pipe(P, w * .6, 5); } for (let i = 0; i < 7; i++) k.dome(x + (r() - .5) * s, -.04, z + (r() - .5) * s, .1 + r() * .16, .08 + r() * .1, .1 + r() * .16, 9, 4); };
export const build = raiseOld(TOWNS, TOWN_SPEC, {
  底层: k => { creep(k, 21.5, -3.2, 1.3, 3); creep(k, 7.6, -3.4, 1.6, 5); creep(k, 2, 0, .8, 9); k.at('room', 1); for (const [t, x, z, r] of [['食堂', 17, .92, Math.PI], ['诊所', -29, .92, Math.PI], ['仓库', -20, -.92, 0], ['灶间', 14, -.92, 0]] as const) k.text(t, x, 2.3, z, .26, [.32, .2, .14], r); },
  二层: k => { creep(k, 23, -4, 1, 21); k.at('room', 1); k.text('学堂', 21, 2.2, .92, .24, [.3, .2, .16], Math.PI); },
  三层: k => { creep(k, -16, 3.4, .9, 31); },
  屋顶: k => {
    k.at('room'); tank(k, 12, -2, 1.3, 1.8); tank(k, 16, -2, 1.3, 1.8); for (let i = 0; i < 6; i++) barrel(k, 20 + i * .8, -4 + i % 2 * .8, i % 3 ? [.3, .36, .3] : [.46, .28, .18]);
    k.m(M.Worn, [.56, .55, .5]); for (const [x, z, w, d] of [[2.6, -5.9, 2.4, .2], [1.5, -3.4, .2, 5], [3.7, -3.4, .2, 5]] as const) k.box(x, 0, z, w, 2.6, d, { b: 0, bottom: true }); k.box(2.6, 2.6, -3.4, 2.8, .2, 5.6, { b: .02, bottom: true });
    for (let i = 0; i < 4; i++) { const x = -20 + i * 5; k.at('room'); k.m(M.Metal, [.4, .36, .32]); for (const e of [0, 4.4]) k.pipe([[x + e, 0, -2.6], [x + e, 2.2, -2.6]], .03, 5); washing(k, [x, 2.15, -2.6], [x + 4.4, 2.15, -2.6], 6, i); }
    k.at('room'); bags(k, -30, 3.6, 0); bags(k, -27.6, 3.6, 0); k.m(M.Wood, [.42, .33, .24]); k.box(-28.6, 2.3, 2, 4, .06, 3.2, { b: 0, bottom: true }); for (const x of [-30.5, -26.7]) for (const z of [.6, 3.4]) k.box(x, 0, z, .1, 2.3, .1, { b: 0 }); k.m(M.Plain, [.12, .12, .12]); k.pipe([[-28, 2.4, 1], [-8, 1.8, .6], [12, 2.4, -2]], .02, 4);
  },
}); 
