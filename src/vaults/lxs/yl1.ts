// 洋流管道的主管：管片、环肋、灯带、检修道、净化环、水面、检修车和人。只画几节，沿管子重复摆；水面、管壁的纹理和反光在 tube.ts。
// 这一层的坐标：y = 0 是管底，管心在 y = R。角度 a 从正上方起，往 +x（靠城的一侧）为正。
import { M, type Kit, type RGB } from '../kit.ts';
import type { Level } from '../spec.ts';
import { quiet, rng, shade } from '../hy/frame.ts';
import { person } from '../people.ts';
import * as T from '../tech.ts';
import { ground } from './yl.ground.ts';
import { intake } from './yl2.ts';
import { AFTER, BAY, BED, BEFORE, DK0, DK1, LA, LW, PI, PX, R, RD, RH, RO, RR, SALT, TAU, WL, Y3, YC, YD, Z0, Z1, alive, abs, cos, floor, max, min, mix, rings, round, sin, sqrt } from './yl.plan.ts';
/** 管壁、环肋、深色机件、栏杆 */ export const ALLOY: RGB = [.6, .62, .635], RIB: RGB = [.4, .42, .435], DARK: RGB = [.24, .255, .27], DECK: RGB = [.36, .375, .385], SAFE: RGB = [.93, .52, .12], COOL: RGB = [.93, .98, 1], WARM: RGB = [1, .84, .6], RING: RGB = [.6, .91, 1], INK: RGB = [.9, .92, .93];
/** 相对管底的高度 */ const W = WL - Y3, D = YD - Y3;
/** 管壁在离管心多高处的半宽 */ export const half = (y: number, r = R): number => sqrt(max(0, r * r - (y - R) ** 2));
export const at = (r: number, a: number, z: number): number[] => [sin(a) * r, R + cos(a) * r, z];
/** 绕管子一段弧的面：prof 是 [半径, z]，先从 -z 一侧往里，再沿 +z，最后回到外面 */
export const arc = (k: Kit, prof: number[][], a0: number, a1: number, n: number, crease = 30): void => k.grid(prof.map(([r, z]) => Array.from({ length: n + 1 }, (_, i) => at(r, mix(a0, a1, i / n), z))), { crease });
/** 贴着管壁转过去画：局部 y 朝管心反方向，原点在半径 r 处 */
export const hang = (k: Kit, r: number, a: number, z: number, fn: () => void): void => k.pose(at(r, a, z), [0, 0, -a], fn);
/** 沿 z 的长条：只有朝管心的一面和两侧 */
const beam = (k: Kit, r: number, a: number, z0: number, z1: number, w: number, h: number): void => hang(k, r, a, 0, () => { k.quad([-w / 2, -h, z0], [w, 0, 0], [0, 0, z1 - z0]); k.quad([-w / 2, -h, z1], [0, 0, z0 - z1], [0, h, 0]); k.quad([w / 2, -h, z0], [0, 0, z1 - z0], [0, h, 0]); });
const boxz = (k: Kit, x: number, y: number, z0: number, z1: number, w: number, h: number): void => k.box(x, y, (z0 + z1) / 2, w, h, abs(z1 - z0), { bottom: true, b: 0 });

export function bay(k: Kit): void {
  // 管片内面
  k.lod(0); k.live(20, () => { k.m(M.Panel, ALLOY); k.grid([0, BAY].map(z => Array.from({ length: 96 }, (_, i) => at(R, i / 96 * TAU, z))), { close: true, crease: 60 }); }, 0);
}
/** 每节两道环肋。近看是工字形，里面有加劲板 */
export function ribs(k: Kit): void {
  const A = 1.98; k.lod(0); for (const z of [0, 12]) { k.m(M.Metal, RIB); arc(k, [[R, z - .34], [49.15, z - .34], [49.15, z - .82], [48.72, z - .82], [48.72, z + .82], [49.15, z + .82], [49.15, z + .34], [R, z + .34]], -A, A, 84); }
  k.far(() => { for (const z of [0, 12]) { k.m(M.Metal, RIB); arc(k, [[R, z - .8], [48.75, z - .8], [48.75, z + .8], [R, z + .8]], -A, A, 40); } });
}
export function ribsNear(k: Kit): void {
  k.lod(2); for (const z of [0, 12]) for (let i = -54; i <= 54; i++) { const a = i * .036; k.m(M.Metal, shade(RIB, .86)); for (const s of [-1, 1]) hang(k, R, a, z + s * .56, () => k.box(0, -.86, 0, .07, .86, .42, { bottom: true, b: 0 })); if (i % 3 === 0) { k.m(M.Metal, [.62, .63, .63]); for (const s of [-.55, .55]) for (const e of [-.3, .3]) hang(k, 48.72, a, z + s, () => k.pose([e, 0, 0], [PI, 0, 0], () => k.cyl(0, 0, 0, .085, .07, { n: 6 }))); } }
}
/** 管顶：两条灯带、检修吊车的两根轨道、两侧的管线 */
export function crown(k: Kit): void {
  k.lod(0); for (const s of [-1, 1]) for (const [z0, z1] of [[1, 11], [13, 23]]) {
    k.m(M.Metal, DARK); beam(k, R - .1, s * LA, z0, z1, LW * 2 + .5, .62); k.live(27, () => { k.m(M.Plain, COOL, 1); hang(k, R - .74, s * LA, 0, () => k.quad([-LW, 0, z0 + .2], [LW * 2, 0, 0], [0, 0, z1 - z0 - .4])); }, s > 0 ? 1 : 0);
  }
  k.m(M.Metal, shade(RIB, 1.15)); for (const s of [-1, 1]) beam(k, 48.7, s * .105, 0, BAY, .55, .7);
  /* 三根冷却水管和一层电缆架，挂在环肋上 */ for (const s of [-1, 1]) { for (const [a, r, c] of [[.78, .62, [.5, .53, .55]], [.815, .4, [.42, .5, .54]], [.842, .4, [.55, .42, .34]]] as [number, number, RGB][]) { k.m(M.Metal, c); const p = at(48.72 - r, s * a, 0); k.pipe([[p[0], p[1], 0], [p[0], p[1], BAY]], r, 10); } k.m(M.Metal, DARK); beam(k, 48.7, s * .66, 0, BAY, 1.7, .3); }
  k.far(() => { for (const s of [-1, 1]) { k.live(27, () => { k.m(M.Plain, COOL, .92); hang(k, R - .74, s * LA, 0, () => k.quad([-LW, 0, 1], [LW * 2, 0, 0], [0, 0, 22])); }, s > 0 ? 1 : 0); k.m(M.Metal, DARK); beam(k, 48.7, s * .8, 0, BAY, 3.4, .9); } });
}
export function crownNear(k: Kit): void {
  k.lod(2); for (const s of [-1, 1]) for (const z of [0, 12]) { k.m(M.Metal, SAFE); for (const a of [.78, .815, .842]) hang(k, 48.72, s * a, z, () => { for (const x of [-.7, .7]) k.box(x * (a === .78 ? 1 : .66), -1.3 * (a === .78 ? 1 : .66), 0, .08, 1.3 * (a === .78 ? 1 : .66), .3, { bottom: true, b: 0 }); }); k.m(M.Metal, [.5, .51, .52]); for (const q of [3, 6, 9]) for (const a of [.78, .815, .842]) { const r = a === .78 ? .62 : .4, p = at(48.72 - r, s * a, z + q); k.pose(p, [PI / 2, 0, 0], () => k.cyl(0, -.08, 0, r * 1.12, .16, { n: 14, bottom: true })); }
    /* 电缆 */ for (let i = 0; i < 7; i++) { k.m(M.Plain, [[.1, .1, .11], [.16, .14, .1], [.4, .22, .1]][i % 3] as RGB); const p = at(48.2, s * .66 + (i - 3) * .0046, z); k.pipe([[p[0], p[1], z], [p[0], p[1] - .04, z + 6], [p[0], p[1], z + 12]], .06, 5); } }
}
/** 两侧的检修道：左边走人，右边走检修车 */
export function decks(k: Kit, sides = [-1, 1]): void {
  const w = DK1 - DK0; k.lod(0); for (const s of sides) {
    k.m(M.Metal, DECK); boxz(k, s * (DK0 + w / 2), D - .32, 0, BAY, w, .32); k.m(M.Metal, RIB); boxz(k, s * (DK0 + .16), D - .86, 0, BAY, .3, .56); boxz(k, s * 46.8, D - .74, 0, BAY, .26, .44);
    /* 牛腿：每道环肋上一个 */ for (const z of [0, 12]) { k.m(M.Metal, RIB); for (const e of [-.22, .22]) { const p = [[s * (DK0 + .2), D - .86], [s * 49.6, D - .86], [s * half(D - 6.5), D - 6.5]]; const q = p.map(([x, y]) => [x, y, z + e]); (s * e > 0) ? k.tri(q[0], q[2], q[1]) : k.tri(q[0], q[1], q[2]); } k.quad([s * (DK0 + .2), D - .88, z + s * .3], [0, 0, -s * .6], [s * (half(D - 6.5) - DK0 - .2), -5.62, 0]); }
    /* 外沿往水面打的一条细灯 */ k.live(27, () => { k.m(M.Plain, COOL, .9); k.quad([s * (DK0 + .1) - .09, D - .87, .5], [.18, 0, 0], [0, 0, BAY - 1]); k.quad([s * DK0, D - .8, s > 0 ? .5 : BAY - .5], [0, 0, s * (BAY - 1)], [0, .12, 0]); }, s > 0 ? 1 : 0);
  }
  /* 车道的两根钢轨 */ k.m(M.Metal, [.7, .71, .71]); if (sides.includes(1)) for (const x of [45.5, 47.1]) boxz(k, x, D, 0, BAY, .12, .16);
  k.lod(1); for (const s of sides) { const x = s * (DK0 + .12); k.m(M.Metal, SAFE); for (const h of [.38, .74, 1.12]) boxz(k, x, D + h, 0, BAY, .055, .055); for (let i = 0; i < 12; i++) k.box(x, D, i * 2 + 1, .07, 1.12, .07, { b: 0 }); k.m(M.Metal, DARK); boxz(k, x, D, 0, BAY, .03, .16);
    /* 壁灯 */ k.m(M.Metal, DARK); const wx = half(D + 4.2) - .1; k.box(s * (wx - .55), D + 4.4, 12, 1.1, .12, .3, { bottom: true, b: 0 }); k.box(s * (wx - 1.15), D + 4.28, 12, .5, .2, 1.9, { bottom: true, b: .02 }); k.live(27, () => { k.m(M.Plain, WARM, 1); k.quad([s * (wx - 1.15) - .2, D + 4.27, 11.15], [.4, 0, 0], [0, 0, 1.7]); }, s > 0 ? 1 : 0); }
  k.far(() => { k.m(M.Metal, shade(SAFE, .8)); for (const s of sides) boxz(k, s * (DK0 + .12), D + .98, 0, BAY, .14, .14); });
}
export function decksNear(k: Kit): void {
  const r = rng(5); k.lod(2); for (const s of [-1, 1]) {
    /* 走道面是一块块格栅，接缝、压条 */ k.m(M.Metal, shade(DECK, .72)); for (let i = 0; i < 12; i++) for (let j = 0; j < 13; j++) k.quad([s * (DK0 + .5 + j * .5) - .02, D + .012, i * 2 + 1.94], [.04, 0, 0], [0, 0, -1.88]); k.m(M.Metal, shade(DECK, 1.3)); for (let i = 0; i <= 12; i++) k.box(s * 46.9, D, i * 2, 6.6, .03, .1, { b: 0 });
    /* 沿墙的水管、阀门、线盒 */ k.m(M.Metal, [.45, .53, .57]); const x = s * (half(D + 1.4) - .42); for (const [y, q] of [[.7, .2], [1.4, .14], [1.8, .1]]) k.pipe([[x, D + y, 0], [x, D + y, BAY]], q, 10); k.m(M.Metal, DARK); for (const z of [2, 6, 10, 14, 18, 22]) k.box(x + s * .15, D, z, .5, 2.05, .1, { b: 0 }); k.m(M.Metal, [.5, .52, .5]); k.box(x - s * .05, D + 2.3, 17, .4, 1.1, .8, { bottom: true, b: .02 }); k.live(2, () => { k.m(M.Plain, [.45, 1, .62], .8); k.box(x - s * .26, D + 3.05, 17.2, .02, .06, .16, { bottom: true, b: 0 }); }, r());
    k.m(M.Metal, [.55, .2, .16]); k.pose([x - s * .3, D + 1.4, 8], [0, 0, s * PI / 2], () => { k.cyl(0, 0, 0, .04, .3, { n: 6 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU; k.pipe([[cos(a) * .28, .3, sin(a) * .28], [cos(b) * .28, .3, sin(b) * .28]], .025, 5); } });
  }
  k.m(M.Metal, [.3, .3, .31]); for (let i = 0; i < 24; i++) k.box(46.3, D, i + .5, 2.3, .06, .2, { b: 0 }); k.m(M.Plain, SAFE); k.quad([DK0 + 1, D + .02, BAY], [.12, 0, 0], [0, 0, -BAY]);
}
/** 墙上的门，每隔两百四十米一处，通往上面的竖井 */
const door = (k: Kit, s: number, z: number, no: string): void => { k.lod(1); k.put(s * (half(D + 2) - .1), D, z, -s * PI / 2, () => quiet(k, () => { k.m(M.Metal, DARK); k.box(0, 0, 0, 5.4, 5.6, .7, { b: .05 }); k.m(M.Metal, SAFE); k.box(0, 0, .36, 3.5, 4.4, .06, { b: .01 }); k.m(M.Metal, [.52, .54, .55]); for (const e of [-.83, .83]) k.box(e, .05, .42, 1.6, 4.2, .08, { bottom: true, b: .02 }); k.live(27, () => { k.m(M.Plain, [.45, 1, .62], .9); k.box(0, 4.75, .38, 2.2, .3, .06, { bottom: true, b: 0 }); }, 1); k.near(() => { k.m(M.Metal, [.2, .21, .22]); for (const e of [-.3, .3]) k.box(e, 1.7, .5, .07, .9, .07, { bottom: true, b: 0 }); }); })); k.lod(1); k.put(s * (half(D + 7.6) - .12), D + 7.4, z, -s * PI / 2, () => k.text(no, 0, 0, 0, 1.5, INK)); };
const sheet = (k: Kit, x: number, y: number, z: number, w: number, h: number, e: number, tilt = 0): void => k.clear(() => k.live(25, () => { k.m(M.Plain, [.8, .9, .95], e); const q = [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]].map(([a, b]) => k.v(x + a * w, y + b * h, z + b * tilt, 0, 0, 1, a + .5, b)); k.tris(q[0], q[1], q[2], q[0], q[2], q[3]); }, 0));

/** 净化环：一圈深色的壳，内沿两道冷光，两脚立在水里，检修道从脚边的门洞穿过去 */
export function ring(k: Kit): void {
  const A = 1.29, H = RH; k.lod(0); k.m(M.Metal, DARK); arc(k, [[R, -H], [RR + 1.1, -H], [RR, -H + 1.1], [RR, -5.3], [RR + .5, -5.1], [RR + .5, -3.9], [RR, -3.7], [RR, 3.7], [RR + .5, 3.9], [RR + .5, 5.1], [RR, 5.3], [RR, H - 1.1], [RR + 1.1, H], [R, H]], -A, A, 90, 24);
  k.live(28, () => { k.m(M.Plain, RING, 1); for (const z of [-4.5, 4.5]) arc(k, [[RR + .46, z - .55], [RR + .46, z + .55]], -A, A, 90); }, 0);
  /* 内沿的喷口和传感器，一格一格 */ k.lod(1); for (let i = -34; i <= 34; i++) { const a = i * .037; k.m(M.Metal, i % 4 ? [.33, .35, .365] : [.5, .52, .53]); hang(k, RR, a, 0, () => { k.box(0, -.28, 0, 1.18, .28, 6.6, { bottom: true, b: .04 }); if (i % 4 === 0) k.box(0, -.7, 0, .5, .5, 4.6, { bottom: true, b: .04 }); }); if (i % 2 === 0) k.live(28, () => { k.m(M.Plain, RING, .8); hang(k, RR - .29, a, 0, () => k.quad([-.2, 0, -2.6], [.4, 0, 0], [0, 0, 5.2])); }, 0); }
  /* 前后两面的加劲板和绕环的粗管 */ for (const s of [-1, 1]) { k.m(M.Metal, RIB); for (let i = -20; i <= 20; i++) hang(k, R, i * .0635, s * (H + .3), () => k.box(0, -5.2, 0, .3, 5.2, .6, { bottom: true, b: 0 })); k.m(M.Metal, [.52, .55, .57]); for (const [r, q] of [[48.6, .55], [47.1, .42]]) k.pipe(Array.from({ length: 41 }, (_, i) => at(r, mix(-A + .06, A - .06, i / 40), s * (H + 1))), q, 9); }
  /* 两脚 */ for (const s of [-1, 1]) { const y1 = R + cos(A) * R + .6, x0 = 40.4; k.lod(0); k.m(M.Metal, DARK); k.box(s * (x0 + 1.5), W - 4, 0, 3, y1 - W + 4, H * 2, { bottom: true, b: 0 }); k.box(s * ((x0 + 49.6) / 2), D + 6.6, 0, 49.6 - x0, y1 - D - 6.6, H * 2, { bottom: true, b: 0 });
    k.live(28, () => { k.m(M.Plain, RING, 1); for (const z of [-4.5, 4.5]) { k.quad([s * (x0 - .02), W - 1.5, z - s * -.55], [0, 0, -s * 1.1], [0, y1 - W + 1, 0]); k.quad([s * x0 + (s > 0 ? 0 : -9.2), D + 6.58, z - .3], [9.2, 0, 0], [0, 0, .6]); } }, 0);
    k.lod(1); k.m(M.Metal, SAFE); for (const z of [-H - .02, H + .02]) for (let i = 0; i < 5; i++) if (i % 2 === 0) k.quad(z > 0 ? [s * (x0 + 1.5) - 1.5, W + 1.2 + i * .7, z] : [s * (x0 + 1.5) + 1.5, W + 1.2 + i * .7, z], [z > 0 ? 3 : -3, 0, 0], [0, .7, 0]); k.m(M.Metal, RIB); for (const z of [-6.4, -2.1, 2.1, 6.4]) k.box(s * (x0 - .25), W - 3, z, .5, y1 - W + 3, .5, { bottom: true, b: 0 });
    /* 控制室：挂在环上，亮着窗 */ hang(k, RR + .4, s * .62, H + 2.6, () => { k.pose([0, 0, 0], [0, 0, s * .62], () => { k.m(M.Metal, [.42, .44, .455]); k.box(0, -4.6, 0, 9, 4.6, 5.2, { bottom: true, b: .06 }); k.live(28, () => { k.m(M.Plain, WARM, .72); k.quad([-4, -3.3, 2.63], [8, 0, 0], [0, 1.9, 0]); }, 0); k.m(M.Metal, DARK); for (let i = 0; i < 6; i++) k.box(-4 + i * 1.6, -3.4, 2.64, .12, 2.1, .08, { bottom: true, b: 0 }); }); }); }
  /* 管顶横过去的检修桥和字牌的架子：字牌一直画，不然远处会透出背面那行字的底 */ k.lod(0); const yb = R + 30.5; k.m(M.Metal, DARK); k.box(0, yb, H + 2.4, 33, 7.4, .5, { bottom: true, b: 0 }); k.box(0, yb, -H - 2.4, 33, 7.4, .5, { bottom: true, b: 0 }); k.lod(1); k.m(M.Metal, RIB); for (const x of [-14, -5, 5, 14]) k.box(x, yb + 7.4, H + 2.2, .4, R + sqrt(RR * RR - x * x) - yb - 7, .4, { bottom: true, b: 0 }); k.live(28, () => { k.m(M.Plain, RING, .9); for (const y of [-.2, 7.4]) k.box(0, yb + y, H + 2.5, 33, .2, .3, { bottom: true, b: 0 }); }, 0);
  k.lod(2); k.m(M.Metal, [.6, .61, .61]); for (const s of [-1, 1]) for (let i = -40; i <= 40; i++) hang(k, 45.6, i * .0318, s * (H + .02), () => k.pose([0, 0, 0], [s * PI / 2, 0, 0], () => k.cyl(0, 0, 0, .12, .12, { n: 6 })));
}
/** 检修车的车身。on 为 false 是没电的 */
export function carBody(k: Kit, v: number, on = true): void {
  const L = 7.4, body: number[][] = [[-1.15, .5], [1.15, .5], [1.28, 1.2], [1.2, 2.5], [.85, 3.05], [-.85, 3.05], [-1.2, 2.5], [-1.28, 1.2]]; k.lod(0); k.m(M.Panel, v ? [.82, .84, .84] : [.9, .55, .16]); k.extrude(body, -L, L, { b: .1, crease: 50 }); k.m(M.Metal, DARK); k.box(0, .1, 0, 1.9, .42, L * 2 - 1, { bottom: true, b: 0 }); for (const e of [-L + 1.4, -L + 2.6, L - 2.6, L - 1.4]) for (const s of [-.8, .8]) k.pose([s, .3, e], [0, 0, PI / 2], () => k.cyl(0, -.07, 0, .3, .14, { n: 12, bottom: true }));
  on ? k.m(M.Plain, WARM, .55) : k.m(M.Plain, [.05, .06, .07]); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const e = -L + 1.5 + i * 2.05; k.quad([s * 1.262, 1.55, s > 0 ? e + 1.6 : e], [0, 0, s > 0 ? -1.6 : 1.6], [-s * .045, .85, 0]); } k.m(M.Plain, COOL, +on); for (const s of [-.75, .75]) { k.quad([s + .22, .95, -L - .02], [-.44, 0, 0], [0, .22, 0]); } k.m(M.Plain, [1, .16, .1], on ? .8 : 0); for (const s of [-.75, .75]) k.quad([s - .2, .95, L + .02], [.4, 0, 0], [0, .16, 0]); k.m(M.Plain, [.05, .06, .07]); k.quad([1, 1.6, -L - .03], [-2, 0, 0], [0, 1, 0]); k.quad([-1, 1.6, L + .03], [2, 0, 0], [0, 1, 0]);
}
/** 检修车：在右侧检修道的轨道上来回跑 */
const car = (k: Kit, z: number, v: number): void => { k.lod(1); quiet(k, () => k.inst(`行检修车${v}`, 46.3, D + .16, z, 0, () => k.live(24, () => carBody(k, v), 0))); };

export function mainPipe(k: Kit, l: Level): void {
  void l; k.cell = 96; k.long = 384; k.apart.push('c水'); const b0 = round(Z0 / BAY), b1 = round(Z1 / BAY), zone = (z: number): string => z < 0 ? 'c' : 'back';
  quiet(k, () => { for (let b = b0; b < b1; b++) { const z = b * BAY; k.at(zone(z)); k.inst('管壁', 0, 0, z, 0, () => bay(k)); k.inst('管肋', 0, 0, z, 0, () => ribs(k)); k.inst('管肋近', 0, 0, z, 0, () => ribsNear(k)); k.inst('管顶', 0, 0, z, 0, () => crown(k)); k.inst('管顶近', 0, 0, z, 0, () => crownNear(k)); k.inst('检修道', 0, 0, z, 0, () => decks(k)); k.inst('检修道近', 0, 0, z, 0, () => decksNear(k)); }
    /* 水面：九十六米一块 */ for (let z = Z0; z < Z1; z += 96) { k.at(zone(z) + '水'); k.inst(z + 96 > Z1 ? '水面尾' : '水面', 0, W, z, 0, () => { const d = min(96, Z1 - z), n = round(d / 4), h = half(W) + .4; k.lod(0); k.live(19, () => { k.m(M.Plain, [.1, .2, .22]); k.grid(Array.from({ length: n + 1 }, (_, j) => Array.from({ length: 27 }, (_, i) => [mix(-h, h, i / 26), 0, d - j * 4])), { crease: 90, plan: true }); }, 0); }); }
    /* 浪尖上飘起来的水汽 */ { const r = rng(77); for (let z = -50; z > Z0 + 60; z -= 44) { k.at('c'); k.lod(1); sheet(k, (r() - .5) * 30, W - .3, z, 44 + r() * 26, 2.6 + r() * 2.4, .2 + r() * .16, (r() - .5) * 3); } }
    /* 尽头：淡进雾里 */ for (const [z, s] of [[Z0 + .5, 1], [Z1 - .5, -1]]) { k.at(zone(z) + '水'); k.live(29, () => { k.m(M.Plain, .5); arc(k, s > 0 ? [[.01, z], [R, z]] : [[R, z], [.01, z]], 0, TAU, 48); }, 0); }
    rings.forEach((z, i) => { k.at('c'); k.inst('净化环', 0, 0, z, 0, () => ring(k)); k.lod(1); const y = R + 34.3; k.text(`第 ${i + 1} 道净化环`, 0, y + 1.75, z + RH + 2.68, 2.7, INK); k.text(`盐度 ${SALT[i]}% → ${SALT[i + 1]}%`, 0, y - 1.6, z + RH + 2.68, 1.9, RING); k.text(`第 ${i + 1} 道净化环`, 0, y, z - RH - 2.68, 2.9, INK, PI); for (const [dz, w, h, e] of [[-10, 84, 9, .5], [-16, 84, 13, .42], [-25, 80, 15, .3], [-38, 78, 12, .2], [11, 84, 6, .34]]) { k.lod(0); sheet(k, 0, W - .2, z + dz, w, h, e, dz < 0 ? -4 : 2); } });
    for (let z = -60, i = 0; z > Z0 + 40; z -= 240, i++) if (rings.every(r => abs(r - z) > 26)) { k.at('c'); door(k, i % 2 ? 1 : -1, z, `主管 ${String(i + 1).padStart(2, '0')}`); }
    /* 检修车 */ k.at('c'); for (let i = 0; i < 7; i++) car(k, -140 - i * 780, i % 2);
    /* 人：巡检的、在净化环脚下干活的 */ const r = rng(502); k.lod(1); for (const [z, n] of [[-34, 3], [-96, 2], [-168, 5], [-300, 2], [-470, 3], [-768, 5], [-1010, 2], [-1366, 4], [-1520, 3], [-1700, 2], [-1966, 4], [-2300, 3], [-2570, 4]]) for (let i = 0; i < n; i++) { const s = i % 4 === 3 ? 1 : -1; k.at('c', 1, BEFORE), person(k, s * (s < 0 ? 44.6 + r() * 3 : 49 - r() * .5), z + (r() - .5) * 14, r() * TAU, r() < .5 ? 'walk' : 'stand', r() * 5 | 0, D); }
  });
  /* 灯光只烘一节，前后各五节的灯都算进来 */ k.at('c'); for (let b = -5; b <= 5; b++) for (const s of [-1, 1]) { for (const z of [4, 12, 20]) { const p = at(R - 1.4, s * LA, b * BAY + z); k.shine(p[0], p[1], p[2], [.86, .95, 1], 112, 170); if (abs(b) < 3) k.shine(s * (DK0 - .3), D - 1.3, b * BAY + z, [.8, .93, 1], 11, 44); } if (abs(b) < 3) k.shine(s * 47.6, D + 3.9, b * BAY + 12, WARM, 17, 26, 1); }
  k.at('c'); quiet(k, () => intake(k)); section(k);
}
/** 剖面：土层、管片的断口、水的断面 */
function section(k: Kit): void {
  k.at('c水'); quiet(k, () => { const z = -.03, cut = (r0: number, r1: number, c: RGB): void => { k.live(21, () => { k.m(M.Metal, c); arc(k, [[r0, z], [r1, z]], 0, TAU, 96); }, 0); }; cut(R, R + .9, [.86, .88, .89]); cut(R + .9, RO - .7, [.52, .53, .53]); cut(RO - .7, RO, [.34, .36, .38]);
    k.live(26, () => { k.m(M.Plain, .5); const n = 24; k.grid(Array.from({ length: n + 1 }, (_, j) => { const y = W * (1 - cos(j / n * PI / 2)) + .001, h = half(y); return Array.from({ length: 17 }, (_, i) => [mix(-h, h, i / 16), y, z - .02]); }), { crease: 90 }); }, 0);
    k.live(22, () => { k.m(M.Rock, .5); const X = PX + 70, n = round(X * 2 / 5), h = ground(), y0 = BED - 3 - Y3, m = 12, top = Array.from({ length: n + 1 }, (_, i) => h(mix(-X, X, i / n), 0) - Y3); k.grid(Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => [mix(-X, X, i / n), mix(y0, top[i], j / m), -.01])), { crease: 90 }); }, 0); });
}
void AFTER; void alive; void RD; void YC; void floor; void T;
