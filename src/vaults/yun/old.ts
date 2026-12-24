// 照平面表画旧楼：楼板、外墙、隔墙、楼梯、陈设和灯。每座楼特别的东西由 extra 里同名的函数接着画。
import { M, type Kit } from '../kit.ts';
import { raise, type Draw } from '../raise.ts';
import type { Spec } from '../spec.ts';
import { bright, dead, flight, room, roof, shell, walls } from './house.ts';
import type { Old } from './plan.ts';
import { mix, noise2, noise3 } from './ruin.ts';
export function raiseOld(o: Old, spec: Spec, extra: Record<string, Draw> = {}) {
  const parts = Object.fromEntries(o.floors.map((f, n): [string, Draw] => [f.tag, (k, l, i, full) => {
    const seed = o.seed + n * 13, h = l.h; if (f.roof) roof(k, o.A, o.B, { seed, wreck: o.wreck, out: o.out }); else if (!f.own) k.put(f.o?.x ?? 0, 0, f.o?.z ?? 0, 0, () => shell(k, { A: f.o?.A ?? o.A, B: f.o?.B ?? o.B, h, seed, wreck: o.wreck, out: f.out ?? o.out, inn: f.inn, floor: f.floor, mat: f.mat, bay: f.bay, sill: f.sill, head: f.head, open: f.open, holes: f.holes, top: f.up ?? o.floors[n + 1]?.holes, blank: f.blank, doors: f.doors, bare: f.bare, board: f.board, slab: Math.max(.12, Math.min(.6, n ? f.y - o.floors[n - 1].y - o.floors[n - 1].h : .3)) }));
    const wh = f.wh ?? h; if (f.walls) walls(k, wh, f.walls, { wreck: o.wreck, dw: o.doorW }); const up = (o.floors[n + 1]?.y ?? f.y + h) - f.y; for (const [x, z, r, H, w, l] of f.stairs ?? []) { k.at('room'); flight(k, x, z, r, H ?? up, w, l); }
    for (const [j, [, kind, x0, z0, x1, z1, q]] of (f.cells ?? []).entries()) {
      const R: [number, number, number, number] = [x0 + .12, z0 + .12, x1 - .12, z1 - .12], F = q?.from ?? -1e9, T = q?.to ?? 1e9, L = q?.live === false ? undefined : o.live, all = q?.from === undefined && q?.to === undefined;
      const put = (live: boolean, a?: number, b?: number) => { if (a !== undefined && a > b!) return; const go = () => { room(k, kind, R, { wreck: q?.wreck ?? (live ? Math.min(.12, o.wreck) : o.wreck), live, seed: seed + j * 5 }, { green: q?.green, mess: o.mess }); if (!q?.dark) live ? bright(k, R, wh) : dead(k, R, wh); }; a === undefined ? go() : k.during([a, b!], go); };
      if (!L) put(false, all ? undefined : F, T); else { put(false, F, Math.min(T, L[0] - 1)); put(true, Math.max(F, L[0]), Math.min(T, L[1])); put(false, Math.max(F, L[1] + 1), T); }
    }
    extra[f.tag]?.(k, l, i, full); if (spec.tower && f.y < -1) basin(k, f.y, h, spec.tower.a + spec.tower.side, spec.tower.b + spec.tower.side, seed);
  }])); return raise(spec, parts, o.seed);
}
/** 单看地上楼的地下层时，周围的地面让开了：垫一片挖出来的土坑，四边放坡到地面 */
const basin = (k: Kit, y0: number, h: number, a: number, b: number, seed: number) => { const top = Math.min(-y0 - .2, h - .3), run = top * 1.1, N = 28, cut = (L: number) => { const o = [-L - 150, -L - 50, -L, -L + run]; const e = Array.from({ length: N }, (_, i) => (-L + run) + (L - run) * 2 * (i + 1) / N); return [...o, ...e, L, L + 50, L + 150]; }, X = cut(a), Z = cut(b); k.at('土', 0); k.m(M.Dirt, [.36, .38, .36]); k.shell(() => k.grid(Z.map(z => X.map(x => { const t = Math.min(1, Math.max(0, (Math.abs(x) - a + run) / run, (Math.abs(z) - b + run) / run)); return [x + noise2(x / 9, z / 9, seed) * 1.4 * (t < 1 ? 1 : 0), mix(-.4 + noise2(x / 7, z / 7, seed + 1) * .12, top, t), z + noise2(x / 9, z / 9, seed + 2) * 1.4 * (t < 1 ? 1 : 0)]; })), { flip: true, plan: true, dye: (j, i) => { const v = .82 + .3 * noise3(j * .7, i * .7, seed); return [.36 * v, .38 * v, .36 * v]; } })); k.at('room'); };
export type { Kit };
