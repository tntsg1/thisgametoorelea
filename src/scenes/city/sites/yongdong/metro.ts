// 两条地铁的出入口（推测）：站在大路边上。母巢沿隧道往外长，离体育中心越近的口菌丝越多（363、632）。
import { METRO } from './plan.ts';
import { COL, MC, T, bushes, cars, dives, jig, manhole, mimic, mx, rect, rng, site } from './lib.ts';
import { board } from '../../north/kit.ts';

const hub: [number, number] = [-282, -942];
export const metro = METRO.map((q, i) => site(q.id, [], S => {
  const d = Math.hypot(q.x - hub[0], q.z - hub[1]), out = Math.max(.15, Math.min(.95, 1.05 - d / 3600)), r = rng(i * 7 + 21); S.area(rect(-11, -15, 11, 15), mx(COL.pave, MC.concrete, .4), .95); dives(S, q.id, [q.name], out);
  for (let k = 0; k < 2 + out * 5; k++) S.put((r() - .5) * 16, -8 - r() * 5, r() * 6.28, 2, 2, p => mimic(p, i * 13 + k, { show: .3 + out * .6 })); S.put(7, -10, 0, 3, 2, p => manhole(p, i + 3, out)); S.put(-7, -11, Math.PI, 3, 2, p => board(p, { w: 1.3, h: 1.6, y: .5, c: jig(COL.blue, .7), ink: COL.white, seed: i, lines: 9 }));
  S.put(7.4, 6, .1, 3, 2, p => { const m = p.f(), g = rng(i + 5); m.mat('metal', 'rust', mx(T.steel, MC.rust, .3), { wear: 1 }); m.bar([-1.6, .7, 0], [1.6, .7, 0], .05); for (const s of [-1.6, 0, 1.6]) m.bar([s, 0, 0], [s, .7, 0], .05); if (p.lod > 2) for (let k = 0; k < 4; k++) { const s = -1.4 + k * .8 + g() * .3, l = g() < .3, y = l ? .1 : .33; m.mat('metal', 'rust', jig([COL.red, COL.blue, T.steel, COL.green][k], .75), { wear: 1 }); for (const e of [-.52, .52]) for (let j = 0; j < 12; j++) { const a = j / 12 * 6.283, b = (j + 1) / 12 * 6.283, w = (c: number) => l ? [s + Math.cos(c) * .32, y, .5 + e + Math.sin(c) * .32] : [s, y + Math.sin(c) * .32, .5 + e + Math.cos(c) * .32]; m.bar(w(a), w(b), .028); } const u = (a: number, h: number) => l ? [s + h, y, .5 + a] : [s, y + h, .5 + a]; m.bar(u(-.52, 0), u(-.15, .4), .03); m.bar(u(-.15, .4), u(.4, .4), .03); m.bar(u(-.15, .4), u(-.05, -.05), .03); m.bar(u(-.05, -.05), u(.4, .4), .03); m.bar(u(.52, 0), u(.4, .55), .03); m.bar(u(-.15, .4), u(-.18, .58), .03); } });
  cars(S, [-9, 13], [9, 13], 6, 0, i + 60, .3, .6); for (let k = 0; k < 4; k++) bushes(S, (r() - .5) * 19, 9 + r() * 6, 2, 9, i * 5 + k, .8, .8);
}));
