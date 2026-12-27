// 3 号避难所 B2：实验室底下的低温和供电。整层是推测，见 v3.ts。
import { cryoTank } from '../detail.ts';
import { M } from '../kit.ts';
import { labBench, locker, STEEL } from '../props.ts';
import type { Draw } from '../raise.ts';
import * as T from '../tech.ts';
import { bed, cell, cos, H2, parts, PI, quiet, sin, TAU } from '../lxs/kit.ts';
import { H, LAB, WELL, Y } from './v3.ts';
import { panel, SHELL } from './v3a.ts';
export const b2: Draw = k => {
  const h = H.B2, [X0, Z0, X1, Z1] = LAB; bed(k, [-5, -26, 55, 26]); cell(k, LAB, h, { ...SHELL, c: [.6, .62, .62], mat: M.Concrete, dado: [.3, .36, .4], floor: [M.Concrete, [.42, .43, .43]], hat: [WELL], pipes: false });
  parts(k, h, [[27.4, Z0, 27.4, Z1, 7, 21, 33], [27.4, -1, X1, -1, 5], [X0, -7, 27.4, -7, 5, 21], [X0, 7, 27.4, 7, 5, 21]], { w: 2, dh: 2.6, c: [.62, .64, .64] });
  // 楼梯：从这一层上到实验室
  k.at('core'); T.stair(k, WELL[0] + .4, (WELL[1] + WELL[3]) / 2, -H2, Y.B1 - Y.B2, 1.5);
  // 制冷机、板式换热器、水泵
  k.at('room', 1); for (let i = 0; i < 4; i++) T.chiller(k, 4.4 + i * 5.6, -17.6, 0); for (let i = 0; i < 4; i++) { T.plateHx(k, 4 + i * 5.6, -12.4, 0); T.pump(k, 6.6 + i * 5.6, -11.8, 0); } for (let i = 0; i < 3; i++) T.drum(k, 6 + i * 7.4, -19.9, 0, .5, 3);
  // 液氮：给上面的罐子送冷
  for (let i = 0; i < 5; i++) for (const z of [-3.2, 3.2]) T.vessel(k, 4 + i * 4.8, z, 1, 4, [.74, .77, .78]); for (let i = 0; i < 9; i++) cryoTank(k, 3 + i * 2.6, 5.9);
  // 小型反应堆：圆柱形的罐，一圈栏杆
  k.put(38.6, 0, -11, 0, () => { k.at('room'); k.m(M.Concrete, [.58, .58, .56]); k.lathe([[4.2, 0], [4.2, .5], [4, .56], [.001, .56]], 36, { foot: false }); k.m(M.Metal, [.6, .63, .64]); k.lathe([[2.4, .56], [2.4, 3.4], [2.1, 3.9], [1, 4.2], [.001, 4.2]], 36, { foot: false }); k.m(M.Metal, [.36, .4, .43]); for (const y of [1, 2, 3]) k.put(0, y, 0, 0, () => k.lathe([[2.4, 0], [2.52, .03], [2.52, .17], [2.4, .2]], 36, { foot: false })); k.m(M.Plain, [.45, .8, 1], .9); k.put(0, 2.52, 0, 0, () => k.lathe([[2.44, 0], [2.44, .1]], 36, { foot: false })); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.m(M.Metal, i % 2 ? T.PIPE.warm : T.PIPE.cold); k.sweep([[cos(a) * 2.4, 1.6, sin(a) * 2.4], [cos(a) * 3.2, 1.6, sin(a) * 3.2], [cos(a) * 3.4, .6, sin(a) * 3.4]], .13, 8, { smooth: 3 }); } k.shine(0, 2.6, 3.4, [.45, .8, 1], 10, 7); k.shine(0, 2.6, -3.4, [.45, .8, 1], 10, 7); k.at('room', 1); T.rail(k, Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU * .9 + .3; return [cos(a) * 5.4, 0, sin(a) * 5.4]; }), 1.05); }); T.consoleDesk(k, 46.6, -8, -H2, { n: 3, seat: true }); for (let i = 0; i < 6; i++) T.cabinet(k, 49.5, -19 + i * 1.3, -H2, i % 3);
  // 配电和电池
  for (let i = 0; i < 3; i++) T.transformer(k, 31 + i * 3.4, 2.6, 0); for (let i = 0; i < 12; i++) T.battery(k, 30 + i * 1.5, Z1 - 1, PI); for (let i = 0; i < 12; i++) T.battery(k, 30 + i * 1.5, 14.6, 0); for (let i = 0; i < 10; i++) T.cabinet(k, 49.5, 2 + i * 1.3, -H2, i % 3);
  // 空气处理、工具
  T.ahu(k, 20.4, 10, 0); T.ahu(k, 20.4, 13.4, 0); for (let i = 0; i < 3; i++) T.scrubber(k, 18.6 + i * 2.6, 19); locker(k, 1.2, 10, H2, 6, 1.9, [.36, .4, .44]); labBench(k, 5.4, 7.7, 0, 2.6);
  k.at('ceil', 1); quiet(k, () => { for (const z of [-3.2, 3.2]) T.line(k, [[2, h - .6, z], [26, h - .6, z]], .14, T.PIPE.cryo); T.duct(k, [2, h - .7, 12], [26, h - .7, 12], .8, .5); }); k.at('room', 1); k.m(M.Metal, STEEL);
  for (const x of [4, 10, 16, 23]) for (const z of [-17, -11, -3, 3, 10.5, 15]) panel(k, x, h - .36, z, 2.6, { i: 24, R: 14 }); for (const x of [31, 38, 46]) for (const z of [-17, -11, -4.6, 3, 9, 17]) panel(k, x, h - .36, z, 2.6, { i: 24, R: 14 });
};
