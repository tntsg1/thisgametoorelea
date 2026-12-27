// 猛犸城共用的颜色和小零件。样子是推测。
import { C as MC, mx } from '../../pal.ts';
import { Site, type Era, type P, type RGB } from '../tiandu/kit.ts';
import { PORT, RECTS, plain, pw } from './plan.ts';
import { At } from '../haiya1/lib.ts';

export { At, BRICK, CLOTH, DARK, IRON, LIT, M, MC, PALEWOOD, PI, Pen, Site, TAU, TEAK, TEAK2, TIN, TT, WASH, WOOD, abs, arcade, arch, awning, balustrade, banner, basin, belfryOf, boat, bricks, bushes, cement, column, container, cornice, cos, crate, digger, dome, face, fence, ferry, fire, flag, floor, flowerbed, folk, freighter, goods, hash, hypot, iron, jig, junk, lamp3, lampPost, lattice, laundry, lion, mass, max, min, mix, mx, near2, oval, palm, parapet, person, porridge, rect, rickshaw, rng, round, rubble, sandbags, sin, slim, stall, steps, tiled, tower, trees, truck, wagon, wash, wheel, wood, type Era, type Mesh, type P, type RGB } from '../tiandu/kit.ts';
import { tree as tree0 } from '../tiandu/kit.ts';
/** 一棵树，世界坐标 */ export const tree = (e: Era, x: number, z: number, h: number, seed: number): void => tree0(e as unknown as Parameters<typeof tree0>[0], x, z, h, seed);
export { wreck } from '../xifan/kit.ts';
export { boom, booth, crane, crater, jersey, tent } from '../../north/kit.ts';
/** 教区的墙：大理石的白、灰白、米黄，少数刷淡粉、淡绿 */ export const PWALL: RGB[] = [mx(MC.ceramic, MC.sand, .06, 1), mx(MC.ceramic, MC.concrete, .18, .99), mx(MC.ceramic, MC.sand, .18, 1), mx(MC.ceramic, MC.rust, .09, 1), mx(MC.ceramic, MC.sand, .32, .98), mx(MC.ceramic, MC.olive, .15, .98)];
export const PTILE: RGB[] = [mx(MC.rust, MC.sand, .28, 1.02), mx(MC.rust, MC.canvas, .3, .96), mx(MC.rust, MC.sand, .16, .96), mx(MC.rust, MC.concrete, .2, 1)];
/** 猛犸城的红白漆：红是没用完的防锈漆（953） */ export const PRED: RGB = mx(MC.rust, MC.scarlet, .5, .86), PWHITE: RGB = mx(MC.ceramic, MC.concrete, .12, 1);
/** 水泥 */ export const CEM: RGB = mx(MC.concrete, MC.ceramic, .22, .98), CEM2: RGB = mx(MC.concrete, MC.sand, .2, .9), FLAGS: RGB = mx(mx(MC.concrete, MC.sand, .3), MC.ceramic, .36, .96), BRICKWAY: RGB = mx(mx(MC.rust, MC.concrete, .5, .92), MC.sand, .24, .98), CURB: RGB = mx(MC.concrete, MC.ceramic, .4, .98);
/** 泥地、泥浆、沟里的脏水 */ export const DIRT: RGB = mx(MC.soil, MC.sand, .4, .95), SLOP: RGB = mx(MC.soil, MC.graphite, .3, .62), YARD: RGB = mx(MC.soil, MC.concrete, .45, .9), GRASS: RGB = mx(MC.olive, MC.straw, .3, .95), ASH: RGB = mx(MC.graphite, MC.soil, .3, .6);
/** 窝棚的板壁：树枝、旧木板、塑料布（809） */ export const BOARD: RGB[] = [mx(MC.soil, MC.canvas, .4, .9), mx(MC.soil, MC.concrete, .5, .85), mx(MC.rust, MC.soil, .5, .8), mx(MC.straw, MC.soil, .4, .9)], PLASTIC: RGB[] = [mx(MC.vaultBlue, MC.ceramic, .22, 1.1), mx(MC.vaultBlue, MC.canvas, .3), mx(MC.ceramic, MC.concrete, .3, .95), mx(MC.olive, MC.canvas, .3, .95), mx(MC.graphite, MC.concrete, .3, .9)];
export const THATCH: RGB[] = [mx(MC.straw, MC.soil, .35, .9), mx(MC.straw, MC.graphite, .25, .85), mx(MC.straw, MC.canvas, .3, .95)], MUDW: RGB[] = [mx(MC.sand, MC.soil, .32, 1), mx(MC.soil, MC.sand, .5, 1), mx(MC.sand, MC.canvas, .4, .92), mx(MC.soil, MC.canvas, .42, .98)];
/** 月族的旗：深蓝底，白色的猛犸（推测） */ export const NAVY: RGB = mx(MC.vaultBlue, MC.graphite, .25, .9);
/** 一块地在港口坐标里的场地，原点在地块正中，+t 朝海；y 是地坪 */
export const spot = (e: Era, id: string): { S: Site; a: number; b: number; y: number } => { const [, s0, t0, s1, t1] = RECTS.find(q => q[0] === id)!, c = pw((s0 + s1) / 2, (t0 + t1) / 2); return { S: new Site(e, c, PORT.g), a: (s1 - s0) / 2, b: (t1 - t0) / 2, y: plain(...c) + .06 }; };
/** 整个港口坐标的场地 */ export const port = (e: Era): Site => new Site(e, [PORT.x, PORT.z], PORT.g), portAt = (e: Era, y: (x: number, z: number) => number): At => new At(e, [PORT.x, PORT.z], PORT.g, y);
export const gy = (S: Site, s: number, t: number): number => { const q = S.w(s, t); return plain(q[0], q[1]); };
export const ring = (s: number, t: number, r: number, n = 28): P[] => Array.from({ length: n }, (_, i) => [s + Math.cos(i / n * Math.PI * 2) * r, t + Math.sin(i / n * Math.PI * 2) * r]);
