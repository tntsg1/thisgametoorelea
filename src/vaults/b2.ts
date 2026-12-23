// 404 号 B2。四个扇区（第 97 章）；C、D 区四百台培养舱（第 98 章）；诊所（第 173 章）；饮水（第 100 章）；尽头仓库（第 98 章）。主路尽头的设备、人物是推测。
import { COOL, H, GREY, NEUT, hall, mural, polar, shell, tower } from './c404.ts';
import { Kit, M, type RGB } from './kit.ts';
import { DARK, STEEL, crate, labBench, locker, shelf, surgery } from './props.ts';
import { areaA, bay, cells, life } from './sector.ts';
import * as T from './tech.ts';
/** 东侧通道尽头的仓库（第 98、100 章） */
function store(k: Kit, R: number) {
  k.at('x'); k.m(M.Worn, .85); k.floor(R + 9, 0, 20, 20); k.m(M.Panel, GREY); k.floor(R + 9, 0, 20, 20, H, false); k.m(M.Concrete, .85); k.wall(R - .4, -10, R + 19, -10, { h: H, t: .5 }); k.wall(R + 19, -10, R + 19, 10, { h: H, t: .5 }); k.wall(R + 19, 10, R - .4, 10, { h: H, t: .5 }); k.wall(R - .4, 10, R - .4, 2, { h: H, t: .4 }); k.wall(R - .4, -2, R - .4, -10, { h: H, t: .4 }); k.m(M.Concrete, .7); k.floor(R + 9, 0, 20, 20, -.5, false, 9); k.shell(() => { k.m(M.Concrete, .82); for (const [x0, z0, x1, z1] of [[R + 19.3, -10.3, R, -10.3], [R + 19.3, 10.3, R + 19.3, -10.3], [R, 10.3, R + 19.3, 10.3]]) k.quad([x0, -.5, z0], [x1 - x0, 0, z1 - z0], [0, H + .7, 0]); });
  for (const x of [4, 10, 16]) for (const z of [-6, 0, 6]) k.lamp(R + x, H - .1, z, { i: 5.5, w: .2, d: 2, c: NEUT }); k.at('x', 1); T.bulkhead(k, R - .3, 0, Math.PI / 2, 3.2, 3, 1, { led: T.LED.ok }); for (let i = 0; i < 5; i++) for (const z of [-6, 6]) shelf(k, R + 3 + i * 3.4, z, Math.PI / 2, { w: 6, h: 3.4, d: 1, tiers: 5 }); for (let i = 0; i < 9; i++) crate(k, R + 4 + k.rnd() * 13, (k.rnd() - .5) * 2.6, .8 + k.rnd() * .3, k.rnd() * 3); T.person(k, R + 5, .4, 1.5, 'work', 1); T.person(k, R + 13, -1.4, 0, 'walk', 0); T.hazard(k, R + 9, -2.6, 18); T.hazard(k, R + 9, 2.6, 18); T.duct(k, [R + .4, 4.2, 9.2], [R + 18.6, 4.2, 9.2], .7, .45, { grill: true }); T.fireBox(k, R + 18.7, 0, -Math.PI / 2);
}
export function b2(k: Kit) {
  const R = 58, ink: RGB = [.36, .38, .4], pods: [number, number] = [98, 1074]; shell(k, R, { gaps: [[88, 92]] }); tower(k, H); hall(k, R, [0, 90, 180, 270]); areaA(k, R); cells(k, 1, R, 'bed'); cells(k, 2, R, 'pod', pods); cells(k, 3, R, 'pod', pods); store(k, R); bay(k, 0, R, 0); bay(k, 180, R, 1); bay(k, 270, R, 2); life(k, 2);
  for (const a of [135, 225, 315]) mural(k, a === 225 ? '404' : 'B2', R - .5, a, 3.35, 1.35, ink); for (const [t, a] of [['食堂', 24], ['淋浴', 66]] as const) mural(k, t, 27.12, a, 2.75, .5, [.3, .33, .34], false);
  // 诊所：B 区靠大厅的一角，用帘子和矮墙围出来
  k.at('se', 1, [173, 1074]); polar(k, 12.2, 135, () => { surgery(k, -1.8, -.4, 1); k.shine(-1.8, 1.98, -.45, [1, .97, .9], 7, 4.5, 4); labBench(k, 1.2, -1.2, 0, 2.6); T.gurney(k, 3.4, -.3); locker(k, -3.7, -1, 0, 3, 2, [.76, .78, .78]); T.person(k, -1, -.1, -1.4, 'work', 3); T.person(k, 1.2, -.3, Math.PI, 'work', 3); T.mon(k, 0, 1.4, -1.3, .6, .42); k.m(M.Metal, STEEL); for (const y of [2.1]) k.pipe([[-4.4, y, 1.1], [4.4, y, 1.1]], .02, 6); for (const e of [-4.4, 0, 4.4]) k.box(e, 0, 1.1, .05, 2.1, .05); k.m(M.Fabric, [.62, .72, .72]); for (let i = 0; i < 9; i++) if (i !== 4) k.box(-4 + i, .25, 1.1 + (i % 2) * .05, .98, 1.82, .03, { bottom: true, b: 0 }); k.lamp(0, 3.5, -.2, { i: 4, w: 2.4, d: .2, c: COOL }); });
  void DARK;
}
