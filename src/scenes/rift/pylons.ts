// 圣盾的发射塔：两侧塬边各一排，平时就立在那里。数目和样子是推测。
import { COL, Pen, blend, type Out } from './kit.ts';
import { RIM, WALL } from './plan.ts';
/** 发射塔：沿两侧塬边，每六百多米一座 */
export const PYLONS: [number, number][] = [1, -1].flatMap(s => Array.from({ length: 8 }, (_, i): [number, number] => [300 + i * 640, s * (WALL + 175)]).filter(([x, z]) => !(z < 0 && x > 1700 && x < 2900)));
export function pylons(o: Out) {
  const p = new Pen(o), m = p.m, lod = o.lod, con = blend(COL.concrete, COL.sand, .25, .85), sil = blend(COL.alloy, COL.concrete, .25, .88), dark = blend(COL.graphite, COL.alloy, .3);
  for (const [i, [x, z]] of PYLONS.entries()) { p.at(x, RIM, z); p.mat('bigwall', 'concrete_worn', con, { seed: i * 3, wear: .7 }); m.tube(0, -4, 0, 24, 5, 21, lod ? 24 : 10); m.tube(0, 5, 0, 13, 17, 10, lod ? 20 : 8); p.mat('armor', 'concrete', sil, { seed: i, wear: .4 }); m.tube(0, 17, 0, 7.5, 58, 4, lod ? 18 : 8); p.mat('metal', 'concrete', dark, { seed: 5, wear: .5 }); if (lod) for (let k = 0; k < 5; k++) m.tube(0, 24 + k * 7, 0, 9.6 - k * .9, 26 + k * 7, 9.6 - k * .9, 20); m.tube(0, 58, 0, 6.2, 61, 6.2, lod ? 18 : 8); m.tube(0, 61, 0, 2.2, 74, .5, 10);
    if (lod) for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283 + .4, c = Math.cos(a), s = Math.sin(a); p.mat('metal', 'concrete', sil, { wear: .4, seed: 9 }); m.bar([c * 22, 4, s * 22], [c * 6.5, 42, s * 6.5], 2.2); p.mat('plant', 'concrete_panel', con, { seed: k + i, wear: .5, lit: .7 }); m.box(c * 32, 0, s * 32, 5, 5, 5); } p.lamp(0, 75, 0, 2); }
}
