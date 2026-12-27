// 17 号街地下的下两层：圆形大殿和两翼的冬眠厅、底下一层冬眠大厅。依据和推测见 s17.ts。
import { crowd } from '../hy/folk.ts';
import { escal } from '../jc/qkit.ts';
import { M, type Kit, type RGB } from '../kit.ts';
import { bed as folding, crate, STEEL } from '../props.ts';
import type { Draw } from '../raise.ts';
import * as T from '../tech.ts';
import { atan2, bed, cell, cos, genset, H2, pass, PI, quiet, round, side, sin, TAU, type R4 } from '../lxs/kit.ts';
import { C, DEEP, EWING, H, HOLE, POWER, R, RACKS, STAIR, TIERS, WWING } from './s17.ts';
import { annulus, awake, COOL, debris, edge, FLR, litter, OLDR, OPEN, POLY, RUSTY, strip } from './s17a.ts';
const SH = { c: POLY, mat: M.Panel, dado: false as const, floor: [M.Floor, FLR] as [M, RGB], pipes: false }, PIT = .96, DEP = 2.2, WALK = 1.8;

// ───────── 冬眠舱 ─────────
/** 舱架的位置 [x, z, 朝向]：背靠背两排一组，组和组之间是过道；中间一条横向的过道，每隔十四架留一根柱子 */
const places = ([x0, z0, x1, z1]: R4, skip: (x: number, z: number) => boolean): { racks: [number, number, number][]; posts: [number, number][] } => {
  const racks: [number, number, number][] = [], posts: [number, number][] = [], n = Math.floor((x1 - x0 - 1.2) / PIT), mid = (x0 + x1) / 2, a = mid - (n - 1) * PIT / 2; for (let z = z0; z + DEP * 2 <= z1 + .01; z += DEP * 2 + WALK) for (let i = 0; i < n; i++) { const x = a + i * PIT; if (Math.abs(x - mid) < 1.6 || skip(x, z)) continue; if (i % 14 === 7) { posts.push([x, z + DEP]); continue; } racks.push([x, z + DEP, PI], [x, z + DEP, 0]); } return { racks, posts };
};
export const WEST = places([WWING[0], WWING[1] + 5.2, WWING[2], WWING[3] - .8], () => false), EAST = places([EWING[0], EWING[1] + 1, EWING[2], EWING[3] - .6], () => false), LOW4 = places([DEEP[0], DEEP[1] + .8, DEEP[2], DEEP[3] - .6], (x, z) => x < STAIR[2] + 1 && z < STAIR[3] + 1 && z > STAIR[1] - 5);
/** 底层摆多少架：总数正好 2722 */ const left = RACKS - WEST.racks.length - EAST.racks.length; if (LOW4.racks.length < left) throw new Error(`冬眠舱摆不下：底层要 ${left} 架，只有 ${LOW4.racks.length} 个位置`);
/** 一架八层的休眠舱，舱门朝 +z，背靠 z = 0 */
const rack = (k: Kit, x: number, z: number, r: number, v: number): void => {
  k.at('room'); k.inst('冬眠舱架', x, 0, z, r, () => { k.m(M.Metal, [.36, .39, .4]); k.box(0, 0, DEP / 2, PIT - .04, TIERS * .8 + .14, DEP - .12, { b: 0 }); });
  k.at('room', 1); k.inst(`冬眠舱门${v % 3}`, x, 0, z, r, () => { for (let i = 0; i < TIERS; i++) { const y = .1 + i * .8; k.m(M.Panel, i % 3 === v % 3 ? [.5, .54, .55] : [.56, .6, .61]); k.box(0, y, DEP - .04, PIT - .16, .66, .08, { b: 0, bottom: true }); k.m(M.Plain, [.06, .1, .11]); k.box(0, y + .3, DEP + .005, .42, .24, .02, { b: 0, bottom: true }); } k.m(M.Metal, [.4, .42, .42]); k.box(0, TIERS * .8 + .14, DEP / 2, .22, .16, DEP - .3, { b: 0 }); });
  /* 状态灯：全亮着；决定苏醒以后，一部分舱打开 */ const lamp = (n: string, f: (i: number) => RGB | undefined): void => quiet(k, () => k.inst(n, x, 0, z, r, () => { for (let i = 0; i < TIERS; i++) { const c = f(i); if (!c) continue; k.m(M.Plain, c, .9); k.box(.33, .16 + i * .8, DEP + .005, .07, .05, .02, { b: 0, bottom: true }); } }));
  k.at('room', 1, OLDR); lamp('舱灯', () => [.35, .9, .74]); k.at('room', 1, OPEN); if (v % 5 < 2) { lamp(`醒舱灯${v % 5}`, i => (i * 3 + v) % 4 < 2 ? [1, .72, .32] : [.35, .9, .74]); k.inst(`打开的舱${v % 5}`, x, 0, z, r, () => { for (let i = 0; i < TIERS; i++) if ((i * 3 + v % 5) % 4 < 2 && i < 5) { const y = .1 + i * .8; k.m(M.Fabric, [.52, .55, .54]); k.box(0, y + .06, DEP + .36, PIT - .3, .1, .76, { b: 0, bottom: true }); k.m(M.Panel, [.56, .6, .61]); k.pose([0, y + .66, DEP + .02], [-1.2, 0, 0], () => k.box(0, -.62, 0, PIT - .18, .62, .05, { b: 0, bottom: true })); } }); } else lamp('舱灯', () => [.35, .9, .74]);
  k.at('room');
};
const hall = (k: Kit, P: { racks: [number, number, number][]; posts: [number, number][] }, h: number, n = P.racks.length): void => { P.racks.slice(0, n).forEach(([x, z, r], i) => rack(k, x, z, r, (i * 7 + round(z)) % 15 + (i % 2))); k.at('core'); for (const [x, z] of P.posts) k.inst(`冬眠厅的柱${h}`, x, 0, z, 0, () => { k.m(M.Concrete, [.46, .465, .45]); k.box(0, 0, 0, .7, h, .9, { b: .02, step: 3 }); }); };

// ───────── 圆形大殿 ─────────
export const b3: Draw = k => {
  bed(k, [-67, -33, 67, 45]); const F: [M, RGB] = [M.Floor, FLR], h = H.B3, W = 7.4; k.at('room'); k.m(...F); annulus(k, .01, .002, true); k.shell(() => { k.m(M.Concrete, [.4, .37, .32]); annulus(k, .01, -.5, false); });
  for (let i = 0; i < 16; i++) { const e = edge(i), D: [number, number, number][] = i === 0 || i === 8 ? [[R * Math.tan(PI / 16), 5, 3.4]] : i === 12 ? [[R * Math.tan(PI / 16), 4, 3]] : [], near = i > 1 && i < 7, r = atan2(-cos(e.t), -sin(e.t)); side(k, ...e.a, ...e.b, -1, h, D, { c: POLY, mat: M.Panel, dado: false }); k.at(near ? 'face' : 'room', 1); if (!D.length) front(k, C[0] + cos(e.t) * (R - .02), C[1] + sin(e.t) * (R - .02), r, i); k.put(C[0] + cos(e.t) * (R - .02), 0, C[1] + sin(e.t) * (R - .02), r, () => { k.m(M.Metal, [.36, .38, .38]); k.box(0, 4.6, .12, 8.5, .34, .24, { b: .01, bottom: true }); k.box(0, 8.7, .1, 8.5, .3, .2, { b: .01, bottom: true }); for (const s of [-1, 1]) k.box(s * 4.28, 0, .14, .3, h, .28, { b: 0 }); }); }
  /* 托着环廊的柱子、环廊的底 */ k.at('core'); for (let i = 0; i < 16; i++) { const a = (i + .5) * PI / 8; k.inst('大殿的柱', C[0] + cos(a) * (HOLE + 1.1), 0, C[1] + sin(a) * (HOLE + 1.1), -a, () => { k.m(M.Panel, [.52, .55, .53]); k.lathe([[.5, 0], [.5, .3], [.4, .4], [.4, h - .7], [.75, h]], 20, { foot: false }); }); } k.at('ceil'); k.m(M.Panel, [.5, .52, .51]); annulus(k, HOLE, h - .04, false);
  k.at('room'); escal(k, -HOLE + 9.1, 5, 3.5, 0, C[1], 2, [false, true]); k.at('room', 1);
  /* 干掉的水池 */ k.put(0, 0, 4, 0, () => { k.m(M.Concrete, [.5, .5, .47]); k.lathe([[3.2, 0], [3.2, .5], [2.9, .5], [2.9, .12], [.7, .12], [.6, 1.1], [.9, 1.3], [.001, 1.3]], 32, { foot: false }); }); litter(k, 0, 4, 2.4, 14, 41);
  /* 问讯台和立牌，灯早就灭了 */ k.put(11, 0, 9, .5, () => { k.m(M.Panel, [.44, .47, .47]); k.lathe([[1.9, 0], [1.9, 1.05], [1.4, 1.05], [1.4, .02]], 28, { foot: false }); k.m(M.Metal, STEEL); k.cyl(0, 0, 0, .14, 3, { n: 12 }); k.m(M.Plain, [.05, .06, .065]); k.box(0, 2.2, 0, 1.9, 1, .16, { b: .01, bottom: true }); });
  /* 半塌的钢筋支架 */ truss(k, 12, 24, .5); debris(k, 12, 24, 3.4, 30, 981, POLY); litter(k, 13, 21, 3, 16, 42); litter(k, -12, 24, 5, 22, 43); litter(k, 8, 2, 4, 16, 44); litter(k, -14, 6, 4, 14, 45);
  // ── 两翼
  for (const s of [-1, 1]) { pass(k, [s * 23, C[1]], [s * 24, C[1]], 5, 3.4, { earth: false, c: POLY, mat: M.Panel, ground: F }); k.at('room'); k.m(...F); for (const x of [22.5, 24.5]) k.floor(s * x, C[1], 1.1, 5, .004); }
  cell(k, WWING, W, { ...SH, doors: [['e', 22, 5, 3.4]], holes: [STAIR], beam: 6 }); cell(k, EWING, W, { ...SH, doors: [['w', 22, 5, 3.4]], beam: 6 }); hall(k, WEST, W); hall(k, EAST, W); k.at('core', 1); T.rail(k, [[STAIR[2], 0, STAIR[1]], [STAIR[2], 0, STAIR[3]], [STAIR[0] + .4, 0, STAIR[3]]], 1.1, [.4, .42, .42]);
  for (const x of [-52, -42.5, -33, 33, 42.5, 52]) for (const z of [-3, 9, 21, 32]) strip(k, x, W, z, 0, 3, 34, 44, 17);
  // ── 动力间：商业用的核电池、几台备用发电机
  pass(k, [0, -10], [0, -9], 4, 3, { c: POLY, mat: M.Panel, ground: F }); k.at('room'); k.m(...F); for (const z of [-8.5, -10.5]) k.floor(0, z, 4, 1.1, .004); cell(k, POWER, 4.6, { ...SH, c: [.5, .515, .5], doors: [['s', 15, 4, 3]], beam: 5 }); k.at('room', 1);
  for (let i = 0; i < 6; i++) k.inst('核电池', -12.6 + i * 2.5, 0, -24.6, 0, () => { k.count('核电池'); k.m(M.Metal, [.3, .32, .33]); k.box(0, 0, 0, 1.9, .18, 1.9, { b: .02 }); k.m(M.Metal, [.58, .6, .58]); k.lathe([[.8, .18], [.8, 1.9], [.66, 2.1], [.001, 2.1]], 28, { foot: false }); k.m(M.Plain, [.72, .55, .1]); k.lathe([[.806, 1.3], [.806, 1.46]], 28, { foot: false }); k.m(M.Metal, [.26, .28, .29]); for (let j = 0; j < 10; j++) { const a = j / 10 * TAU; k.box(cos(a) * .86, .3, sin(a) * .86, .14, .9, .05, { rot: -a, b: 0 }); } k.m(M.Plain, [.4, 1, .7], .9); k.box(0, 1.62, .8, .16, .06, .03, { b: 0, bottom: true }); k.m(M.Metal, T.PIPE.cold); k.pipe([[0, 2.1, 0], [0, 3.6, 0], [0, 3.6, -1.9]], .09, 8); });
  for (let i = 0; i < 3; i++) genset(k, 6.4, -21.2 + i * 3.6, 0, 3.2); for (let i = 0; i < 5; i++) T.cabinet(k, -14.5, -21 + i * 1.5, H2, i % 3); for (let i = 0; i < 4; i++) T.battery(k, -11 + i * 1.3, -11.5, PI); T.consoleDesk(k, -8, -17, 0, { n: 2, seat: true, c: [.45, .9, .7] }); T.tray(k, [-14, 4, -20], [14, 4, -20], .5); for (const [x, z] of [[-9, -22], [0, -22], [9, -22], [-9, -14], [6, -13]]) strip(k, x, 4.6, z, 0, 3, 17, 22, 12);
  // ── 灯
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = 18.3; strip(k, C[0] + cos(a) * r, h - .06, C[1] + sin(a) * r, -a + H2, 3, i % 2 ? 18 : 30, 46, 17); } if (awake(k)) for (const [x, z] of [[-6, 22], [7, 6]]) k.shine(x, 4.6, z, [.95, .97, 1], 60, 20); else k.shine(0, 7, C[1], COOL, 24, 20);
  k.at('room', 1, OPEN); for (const [x, z, r] of [[-6, 23.4, .4], [8, 5, 2.2]]) k.inst('工作灯', x, 0, z, r, () => { k.m(M.Metal, STEEL); for (const a of [0, 2.1, 4.2]) k.pipe([[0, 1.1, 0], [cos(a) * .7, 0, sin(a) * .7]], .025, 6); k.cyl(0, 1, 0, .03, 3.2, { n: 8 }); k.m(M.Plain, [1, .97, .9], 1); k.box(0, 4.1, .06, .9, .5, .12, { b: 0, bottom: true }); }); for (let i = 0; i < 5; i++) folding(k, -13 + i * 1.8, 28.4, 0, [.4, .42, .4]); for (let i = 0; i < 6; i++) crate(k, -9 + (i % 3) * 1.2, 25 + (i / 3 | 0) * 1.2, 1, i * .1);
  crowd(k, [981, 981], [[9.4, 20.6, 2.6, 'stand', 2], [5.4, 15.4, -.6, 'stand', 30], [5.6, 12.6, .2, 'stand', 31]]); crowd(k, OPEN, [[-9, 22, 1, 'stand', 0], [-7.8, 21.4, -1.4, 'stand', 3], [-11, 26.6, 0, 'stand', 1], [-15, 14.6, H2, 'walk', 2], [-17.6, 13, H2, 'walk', 4], [-28, 14.4, H2, 'walk', 0], [-31, 13.4, H2, 'walk', 1], [16, 14.8, -H2, 'walk', 3], [19, 13.2, -H2, 'walk', 0], [28, 14, -H2, 'walk', 2], [32, 14.8, -H2, 'walk', 4], [2.6, 20, 3, 'stand', 1], [-4, 17.4, 2, 'stand', 2], [6, 25.6, -.4, 'stand', 4], [-3, 9.4, .6, 'stand', 32], [14, 5, -.8, 'stand', 0], [15.2, 4.6, 1, 'stand', 1]]);
};
/** 大殿的铺面：两扇落灰的玻璃、一道门楣，有的拉着铁帘。朝 +z */
const front = (k: Kit, x: number, z: number, r: number, v: number): void => { const iron = v % 3 === 1; k.inst(`大殿铺面${iron}`, x, 0, z, r, () => { k.m(M.Metal, [.3, .32, .33]); for (const a of [-3.8, -1.3, 1.3, 3.8]) k.box(a, 0, .1, .14, 3.6, .2, { b: 0 }); k.box(0, 3.6, .14, 7.9, .7, .28, { b: .01, bottom: true }); k.m(M.Plain, [.4, .41, .39]); k.box(0, 3.7, .3, 6.4, .5, .05, { b: 0, bottom: true }); if (iron) { k.m(M.Rust, RUSTY); quiet(k, () => k.grid(Array.from({ length: 33 }, (_, i) => [[-3.72, i * .1125, .06 + (i % 2) * .05], [3.72, i * .1125, .06 + (i % 2) * .05]]), { crease: 10 })); } else { k.m(M.Panel, [.09, .11, .115]); for (const a of [-2.55, 0, 2.55]) k.box(a, .1, .07, 2.36, 3.46, .04, { b: 0, bottom: true }); } }); };
/** 塌了一半的钢架：两根桁架一头着地，斜撑扭弯 */
const truss = (k: Kit, x: number, z: number, r: number): void => k.put(x, 0, z, r, () => { const beam = (L: number): void => { k.m(M.Rust, RUSTY); for (const [a, b] of [[-.28, 0], [.28, 0], [0, .48]]) k.box(a, b, 0, .09, .09, L, { b: 0, bottom: true }); const n = round(L / .7); quiet(k, () => { for (let i = 0; i < n; i++) { const p = -L / 2 + L * i / n, q = p + L / n; k.pipe([[-.28, .05, p], [0, .52, (p + q) / 2], [.28, .05, q]], .025, 5); k.pipe([[.28, .05, p], [-.28, .05, q]], .02, 5); } }); };
  k.pose([-1.6, 1.7, 0], [.42, .3, .1], () => beam(8.4)); k.pose([1.7, 1.3, .6], [-.3, -.5, .3], () => beam(7.6)); k.pose([.2, 2.5, -.6], [.05, H2 + .2, .1], () => beam(6)); k.m(M.Rust, [.28, .2, .15]); for (const [a, b, t] of [[-3, -2, .2], [2.8, -2.4, -.3], [-2.4, 2.6, -.15]]) k.pose([a, 0, b], [t, 0, t * .7], () => k.box(0, -.05, 0, .22, 3.6, .22, { b: 0, bottom: true })); k.m(M.Panel, [.44, .46, .44]); k.pose([-.4, 2.9, .4], [.3, .2, .16], () => k.box(0, 0, 0, 3.8, .06, 2.6, { b: 0, bottom: true })); k.pose([2.6, .5, 2.2], [-.5, .7, .2], () => k.box(0, 0, 0, 2.6, .06, 1.8, { b: 0, bottom: true })); });

// ───────── 底层：冬眠大厅 ─────────
export const b4: Draw = k => {
  bed(k, [-68, -24, 68, 50]); cell(k, DEEP, H.B4, { ...SH, hat: [[STAIR[0], STAIR[1], STAIR[2], STAIR[3]]], beam: 99 }); hall(k, LOW4, H.B4, left);
  k.at('core', 1); T.stair(k, STAIR[2] - .4, (STAIR[1] + STAIR[3]) / 2, H2, 8.4, 2.1); for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) strip(k, -52 + i * 13, H.B4, -10 + j * 15, 0, 3, 36, 46, 18); k.at('ceil', 1); for (const z of [-8, 14, 36]) T.tray(k, [-59, H.B4 - .5, z], [59, H.B4 - .5, z], .5);
  /* 楼梯边上的看守台 */ k.at('room', 1); T.consoleDesk(k, -55.4, -9.4, 0, { off: true, n: 3 }); for (let i = 0; i < 3; i++) T.cabinet(k, -51.6 + i * .95, -10.2, 0, i);
  crowd(k, OLDR, [[1, 30, .4, 'stand', 1]]); crowd(k, OPEN, [[.6, 31, .4, 'stand', 1], [-.8, 24, 0, 'walk', 0], [.6, 21, PI, 'walk', 2], [-.4, 12, 0, 'walk', 3], [.5, 6, PI, 'walk', 4], [-.7, -2, 0, 'walk', 0]]);
};
void sin;
