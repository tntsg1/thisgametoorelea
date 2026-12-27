// 3 号避难所 B1：电梯厅、齿轮门、合金门、拐弯的走廊、附属房间、基因源码实验室。依据和推测见 v3.ts。
import { autoclave, cryoTank, gearFrame, glovebox, gunRack, hood, instTable, spinner } from '../detail.ts';
import { crowd } from '../hy/folk.ts';
import { M, type Kit, type RGB } from '../kit.ts';
import { bed as cot, chair, desk, gearDoor, labBench, locker, server, shelf, shower, STEEL, stool, WHITE } from '../props.ts';
import type { Draw } from '../raise.ts';
import * as T from '../tech.ts';
import { bed, BINDER, cell, cos, crest, CUTC, flag, H2, hoist, hypot, IRON, max, min, PI, quiet, round, side, sin, TAU, type Era, type R4 } from '../lxs/kit.ts';
import { BUF, COLD, DUTY, FILES, H, HALL, LAB, LIFT, MAIN, TANKS, WASH, WAY, WELL, WW, Y } from './v3.ts';
/** 战前的白墙板、浅灰地面、蓝灰的门框 */ const PANEL: RGB = [.74, .76, .76], LOWER: RGB = [.42, .48, .53], TILE: RGB = [.52, .54, .55], FRAME: RGB = [.4, .43, .46], COOLW: RGB = [.9, .96, 1], CYAN: RGB = [.42, .82, 1];
export const EVER: Era = [-1e9, 1e9], SHELL = { c: PANEL, mat: M.Panel, dado: LOWER, floor: [M.Floor, TILE] as [M, RGB] };
/** 吊顶上的灯盘：长条，跟着顶一起揭开；光一直在 */
export const panel = (k: Kit, x: number, y: number, z: number, w: number, o: { r?: number; i?: number; R?: number; c?: RGB } = {}): void => { k.at('ceil', 1); quiet(k, () => k.inst(`灯盘${w}`, x, y, z, o.r ?? 0, () => { k.m(M.Metal, FRAME); k.box(0, -.07, 0, w, .07, .42, { b: 0, bottom: true }); k.m(M.Plain, COOLW, 1); k.floor(0, 0, w - .1, .32, -.075, false); })); k.at('room', 1); k.shine(x, y - .5, z, o.c ?? COOLW, o.i ?? 13, o.R ?? 11); };
/** 直角拐弯的走廊：地面、两边的墙、顶。open 是墙上的口子 [第几段, 哪一边（1 右）, 离这一段起点多远, 宽, 高] */
export function way(k: Kit, P: [number, number][], w: number, h: number, open: [number, 1 | -1, number, number, number][], o: { c?: RGB; mat?: M; floor?: [M, RGB]; dado?: RGB | false } = {}): void {
  const n = P.length - 1, d = P.slice(1).map((p, i) => { const q = P[i], l = hypot(p[0] - q[0], p[1] - q[1]); return [(p[0] - q[0]) / l, (p[1] - q[1]) / l, l] as const; });
  /* 拐角处往里外各偏半个宽 */ const off = (i: number, e: number): [number, number] => { const a = d[max(0, i - 1)], b = d[min(n - 1, i)], s = i > 0 && i < n ? 1 : 0; return [P[i][0] + e * w / 2 * (-a[1] - s * b[1]), P[i][1] + e * w / 2 * (a[0] + s * b[0])]; };
  for (let i = 0; i < n; i++) { const [dx, dz, l] = d[i], a = i ? w / 2 : 0, b = i < n - 1 ? w / 2 : 0, c = (l - a + b) / 2 + a, L = l - a + b, X = P[i][0] + dx * c, Z = P[i][1] + dz * c, W = dx ? L : w, D = dx ? w : L; k.at('room'); k.m(...(o.floor ?? [M.Floor, TILE] as [M, RGB])); k.floor(X, Z, W, D, 0); k.shell(() => { k.m(M.Concrete, [.4, .37, .32]); k.floor(X, Z, W + 2, D + 2, -.5, false, 8); }); k.at('ceil'); k.m(o.mat ?? M.Panel, o.c ?? PANEL); k.floor(X, Z, W, D, h, false);
    for (const e of [-1, 1] as const) { const p = off(i, e), q = off(i + 1, e), lead = (P[i][0] - p[0]) * dx + (P[i][1] - p[1]) * dz; side(k, p[0], p[1], q[0], q[1], e, h, open.filter(o => o[0] === i && o[1] === e).map(o => [o[2] + lead, o[3], o[4]]), { c: o.c ?? PANEL, mat: o.mat ?? M.Panel, dado: o.dado ?? LOWER, ext: false }); }
    /* 外拐角的墙厚补一块 */ if (i < n - 1) { const t = d[i][0] * d[i + 1][1] - d[i][1] * d[i + 1][0], e = t > 0 ? -1 : 1, p = off(i + 1, e), v = d[i + 1], sx = dx - v[0], sz = dz - v[1]; k.at('room'); k.m(M.Concrete, CUTC); k.box(p[0] + sx * .5, -.5, p[1] + sz * .5, 1, (dz > 0 || v[1] > 0 && e < 0 ? .9 : h) + .512, 1, { b: 0 }); } }
  k.at('room');
}
/** 存基因源码的圆柱形金属罐：底座、金属罐身、一圈观察窗、顶上的管子。r 是半径，h 是高，big 是主罐 */
function gene(k: Kit, x: number, z: number, r: number, h: number, big = false): void {
  k.inst(`源码罐${r}`, x, 0, z, 0, () => { k.count('源码罐'); const n = big ? 40 : 28; k.m(M.Metal, [.3, .33, .36]); k.lathe([[r * 1.35, 0], [r * 1.35, .16], [r * 1.24, .24], [r * 1.08, .26], [r * 1.08, .5], [r, .56]], n, { foot: false }); k.m(M.Metal, [.7, .73, .74]); k.lathe([[r, .56], [r, h * .3], [r * .95, h * .3 + .08]], n, { foot: false }); k.lathe([[r * .95, h * .68 - .08], [r, h * .68], [r, h * .86], [r * .82, h * .95], [r * .34, h], [.001, h]], n, { foot: false });
    /* 观察窗里是冷白的光，里面一根盘着样品的芯子 */ k.m(M.Metal, [.52, .56, .58]); k.lathe([[r * .3, h * .3], [r * .3, h * .68]], 14, { foot: false }); for (let i = 0; i < (big ? 9 : 6); i++) { const y = h * (.32 + i * .36 / (big ? 9 : 6)); k.m(M.Plain, CYAN, .5); k.put(0, y, 0, 0, () => k.lathe([[r * .3, 0], [r * .62, .02], [r * .62, .06], [r * .3, .08]], 18, { foot: false })); } k.m(M.Metal, [.42, .46, .49]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; k.box(cos(a) * r * .97, h * .3, sin(a) * r * .97, .12, h * .38, .12, { rot: -a, b: 0 }); }
    k.clear(() => { k.m(M.Plain, [.7, .88, .96]); k.lathe([[r * .94, h * .3], [r * .94, h * .68]], n, { foot: false }); });
    k.m(M.Metal, [.46, .5, .53]); for (const y of [.8, h * .3 - .16, h * .68 + .06, h * .84]) k.put(0, y, 0, 0, () => k.lathe([[r, 0], [r + .05, .02], [r + .05, .1], [r, .12]], n, { foot: false }));
    k.near(() => { k.m(M.Metal, STEEL); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; k.cyl(cos(a) * r * 1.2, .24, sin(a) * r * 1.2, .035, .05, { n: 6 }); } }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; k.m(M.Metal, i ? T.PIPE.cryo : T.PIPE.cold); k.sweep([[cos(a) * r * .5, h * .97, sin(a) * r * .5], [cos(a) * r * .5, h + .5, sin(a) * r * .5], [cos(a) * r * .9, h + .9, sin(a) * r * .9], [cos(a) * r * .9, H.lab - .4, sin(a) * r * .9]], .07, 8, { smooth: 3 }); } });
  k.at('room', 1); k.shine(x, h * .5, z + r + .5, CYAN, big ? 16 : 6, big ? 9 : 5); k.shine(x, h * .5, z - r - .5, CYAN, big ? 16 : 6, big ? 9 : 5);
}
/** 悬空的全息屏：半透的底，几行调取记录。朝 +z */
function holo(k: Kit, x: number, y: number, z: number, r: number, w: number, h: number, rows: number): void {
  k.put(x, y, z, r, () => { k.at('room', 1); k.clear(() => { k.m(M.Plain, [.3, .62, .8], .35); k.quad([-w / 2, 0, 0], [w, 0, 0], [0, h, 0]); }); quiet(k, () => { k.m(M.Plain, CYAN, .9); for (const [a, b, c, d] of [[-w / 2, 0, w, .012], [-w / 2, h - .012, w, .012], [-w / 2, 0, .012, h], [w / 2 - .012, 0, .012, h], [-w / 2 + .08, h - .26, w - .16, .014]]) k.quad([a, b, .012], [c, 0, 0], [0, d, 0]); for (let i = 0; i < rows; i++) { const q = h - .4 - i * (h - .5) / rows; k.m(M.Plain, i === 0 ? [1, .72, .3] : CYAN, .8); for (const [a, l] of [[.08, .16], [.3, .3 + (i * 7 % 5) * .05], [.62, .14 + (i * 3 % 4) * .04]]) k.quad([-w / 2 + a * w, q, .012], [l * w * .8, 0, 0], [0, .045, 0]); } }); k.shine(0, h / 2, .5, CYAN, 3, 4); });
}
/** 玻璃隔间：两面玻璃墙，矮墙裙 */
const booth = (k: Kit, x0: number, z0: number, x1: number, z1: number, door: number): void => { const L = hypot(x1 - x0, z1 - z0), r = -Math.atan2(z1 - z0, x1 - x0), a = door - .65, b = door + .65; k.at('core', 1); k.put(x0, 0, z0, r, () => { for (const [u, v] of [[0, a], [b, L]]) { if (v - u < .1) continue; k.m(M.Panel, LOWER); k.box((u + v) / 2, 0, 0, v - u, .9, .1, { b: .01 }); k.m(M.Metal, FRAME); const n = max(1, round((v - u) / 1.5)); for (let i = 0; i <= n; i++) k.box(u + .03 + (v - u - .06) * i / n, .9, 0, .06, 2.2, .08, { b: 0 }); k.clear(() => { k.m(M.Plain, [.75, .88, .94]); k.quad([u, .92, 0], [v - u, 0, 0], [0, 2.16, 0]); }); } k.m(M.Metal, FRAME); k.box(L / 2, 3.08, 0, L, .12, .12, { b: 0, bottom: true }); for (const u of [a, b]) k.box(u, 0, 0, .09, 3.1, .14, { b: 0 }); k.box((a + b) / 2, 2.3, 0, 1.3, .08, .1, { b: 0, bottom: true }); }); k.at('room'); };
export const b1: Draw = k => {
  bed(k, [-68, -32, 55, 26]); const G = -Y.B1;
  // ── 电梯井和电梯厅
  hoist(k, LIFT, 0, G - 2.4, { cars: [0], on: EVER, lamp: 13, skirt: H.hall }); cell(k, HALL, H.hall, { ...SHELL, c: [.62, .63, .62], mat: M.Concrete, doors: [['n', 8, 4.2, 3], ['e', 8, 9.4, 6]], beam: 4, th: { e: 1 } }); k.at('room'); k.m(M.Floor, TILE); k.floor(-56, -8.25, 4.2, .5, .004);
  k.at('room', 1); T.hazard(k, -56, -7.6, 4.2, 0, .24); T.hazard(k, -49, 0, 8, H2, .3); T.fireBox(k, -52.4, -7.86, 0); for (const x of [-62.2, -50.2]) flag(k, x, 5.4, -7.84, 0, 1.5, 3.2); crest(k, -56, 4.6, -7.86, 0, .8); T.consoleDesk(k, -50.4, 5.6, H2, { n: 3, c: [.5, .85, 1] }); T.cabinet(k, -63.4, 2, H2, 0); T.cabinet(k, -63.4, 3.4, H2, 1); gunRack(k, -63.6, -3.4, H2); for (const [x, z] of [[-60, -2], [-52, -2], [-60, 4], [-52, 4]]) panel(k, x, H.hall - .36, z, 3, { i: 40, R: 17 });
  // ── 齿轮门：门洞、滚到北边的门扇
  k.at('room'); k.m(M.Metal, [.3, .32, .34]); k.floor(-47, 0, 2, 6, .006); k.at('core'); gearFrame(k, -47, 0, H2, 9.3, 5.9, 3, 2.35, 1.7); gearDoor(k, -45.1, 0, H2, 2.9, 1); k.at('core', 1); for (const [x, r] of [[-44.72, H2], [-45.48, -H2]]) k.text('3', x, 2.9, -6.09, 1.5, [.9, .84, .6], r); k.at('room', 1); T.strip(k, -48.02, 1, -4.9, 3.6, { r: -H2, vert: true, c: T.LED.warn, i: 1.6 }); T.strip(k, -48.02, 1, 4.9, 3.6, { r: -H2, vert: true, c: T.LED.warn, i: 1.6 });
  // ── 缓冲室、合金门
  cell(k, BUF, H.hall, { ...SHELL, doors: [['w', 11, 9.4, 6], ['e', 11, 3.2, 3.2]], beam: 4 }); k.at('room'); k.m(M.Metal, [.3, .32, .34]); k.floor(-31, 0, 2, 3.2, .006); T.bulkhead(k, -31.6, 0, -H2, 2.8, 2.9, .96, { led: T.LED.ok }); k.at('room', 1); T.consoleDesk(k, -33.2, 3.6, -H2, { n: 1, c: [.45, 1, .62] }); for (let i = 0; i < 3; i++) locker(k, -42.6 + i * 3, 7.7, PI, 6, 1.9, [.5, .55, .6]); for (let i = 0; i < 4; i++) shower(k, -41.5 + i * 2, -9.8); for (const [x, z] of [[-42, -2], [-36, -2], [-42, 4], [-36, 4], [-38, -8]]) panel(k, x, H.hall - .36, z, 3, { i: 34, R: 16 });
  // ── 走廊
  way(k, WAY, WW, H.side, [[0, 1, 5, 1.6, 2.4], [1, -1, 5, 1.6, 2.4], [2, 1, 6, 1.6, 2.4], [2, -1, 8, 1.6, 2.4]]); for (const [x, z, r] of [[-26, 0, 0], [-20, -6, H2], [-16, -14, 0], [-9.5, -14, 0], [-6, -7, H2], [-4, 0, 0]] as const) panel(k, x, H.side, z, 2.4, { r, i: 10, R: 9 }); k.at('ceil', 1); T.tray(k, [-29.6, 3.5, -1.1], [-21, 3.5, -1.1], .3);
  const sill = (x: number, z: number, w: number, d: number): void => { k.at('room'); k.m(M.Floor, TILE); k.floor(x, z, w, d, .004); }; sill(-25, 2.5, 1.6, 2); sill(-22.5, -6.5, 2, 1.6); sill(-14, -11.5, 1.6, 2); sill(-12, -16.5, 1.6, 2);
  // ── 值班室
  cell(k, DUTY, H.side, { ...SHELL, doors: [['n', 5, 1.6, 2.4]], beam: 3 }); k.at('room', 1); T.consoleDesk(k, -28.8, 7, H2, { n: 4, seat: true, c: [.5, .85, 1] }); gunRack(k, -19.5, 4.02, 0); locker(k, -18.4, 8.6, -H2, 6, 1.9, [.34, .36, .38]); desk(k, -23.6, 9, 0, { w: 1.8, screen: true, chair: true }); cot(k, -20, 11.6, H2); for (const [x, z] of [[-27, 8], [-21, 8]]) panel(k, x, H.side, z, 2.4, { i: 11, R: 9 });
  // ── 更衣和消毒
  cell(k, WASH, H.side, { ...SHELL, doors: [['n', 2.5, 1.6, 2.4]], beam: 3 }); locker(k, -16.2, -5, H2, 10, 1.9, [.62, .66, .68]); locker(k, -9.8, -7, -H2, 6, 1.9, [.62, .66, .68]); for (let i = 0; i < 3; i++) shower(k, -10.5, -2.4 + i * 1.9); k.at('room', 1); k.m(M.Plain, [.62, .5, .36]); k.box(-13.2, .4, -4.8, .4, .05, 4, { b: .01, bottom: true }); k.m(M.Metal, STEEL); for (const z of [-6.4, -3.2]) k.box(-13.2, 0, z, .34, .4, .06, { b: 0 }); panel(k, -13, H.side, -7, 2.4, { i: 10, R: 8 }); panel(k, -13, H.side, -1, 2.4, { i: 10, R: 8 });
  // ── 样品冷库
  cell(k, COLD, H.side, { ...SHELL, c: [.8, .83, .85], doors: [['s', 6, 1.6, 2.4]], beam: 3 }); for (let i = 0; i < 8; i++) for (const z of [-25.8, -24.2]) cryoTank(k, -16.6 + i * 1.6, z, 0); for (const x of [-16.6, -15.2, -6.8, -5.4]) shelf(k, x, -18.1, PI, { w: 1.3, h: 2.1, d: .5, tiers: 5, c: [WHITE, [.6, .72, .8]], post: STEEL }); T.vessel(k, -17, -20.6, .6, 2.6); for (const x of [-15, -11, -7]) panel(k, x, H.side, -22, 2.4, { i: 10, R: 8, c: [.8, .92, 1] });
  // ── 档案和机房：历次调取的记录存在这里
  cell(k, FILES, H.side, { ...SHELL, doors: [['e', 20.5, 1.6, 2.4]], beam: 3, pipes: false }); for (let i = 0; i < 8; i++) for (const x of [-28.6, -25.6]) server(k, x, -26 + i * 1.7, x < -27 ? H2 : -H2); shelf(k, -29.6, -8, H2, { w: 5, h: 2.2, d: .5, tiers: 5, c: BINDER, post: IRON }); desk(k, -26, -5.2, PI, { w: 1.8, screen: true, chair: true }); for (const z of [-24, -18, -12, -6]) panel(k, -26.8, H.side, z, 2.4, { i: 9, R: 8 });
  lab(k); crowd(k, EVER, [[-50, 1.8, -H2, 'stand', 40], [-50, -1.8, -H2, 'stand', 41], [-34, 2.4, -H2, 'stand', 42]]);
};
/** 基因源码实验室 */
function lab(k: Kit): void {
  const h = H.lab, [X0, Z0, X1, Z1] = LAB; cell(k, LAB, h, { ...SHELL, doors: [['w', 21, 3, 3.6]], holes: [WELL], beam: 6, pipes: false }); k.at('room');
  /* 中间的过道：浅色地面，两边两条灯带 */ k.m(M.Floor, [.68, .71, .72]); k.floor(18, 0, 35.4, 5, .006); k.at('room', 1); for (const s of [-1, 1]) { k.m(M.Plain, CYAN, .8); k.floor(18, s * 2.62, 35.4, .08, .012); }
  k.at('core'); for (const x of [11, 23, 35]) for (const s of [-1, 1]) { k.m(M.Panel, PANEL); k.box(x, 0, s * 12, 1, h - .36, 1, { b: .05, step: 3 }); k.m(M.Metal, FRAME); k.box(x, 0, s * 12, 1.12, .4, 1.12, { b: .02 }); }
  for (const [x, z] of TANKS) { gene(k, x, z, 1.2, 5.4); k.at('room', 1); const f = z < 0 ? 1 : -1; T.consoleDesk(k, x + 2.4, z + f * 2.5, z < 0 ? 0 : PI, { n: 1, c: [.5, .85, 1] }); }
  // 主罐、操作面板、全息屏
  k.at('room'); k.m(M.Metal, [.34, .37, .4]); k.put(MAIN[0], 0, MAIN[1], 0, () => { k.lathe([[4.4, 0], [4.4, .16], [4.3, .2], [.001, .2]], 48, { foot: false }); k.m(M.Plain, CYAN, .8); k.lathe([[4.12, .206], [4.02, .206]], 48, { foot: false }); }); k.put(0, .2, 0, 0, () => gene(k, MAIN[0], MAIN[1], 2.1, 7.4, true)); k.at('room', 1); for (const [z, r] of [[-2.2, .3], [0, 0], [2.2, -.3]]) T.consoleDesk(k, 36 + Math.abs(z) * .2, z, -H2 + r, { n: 2, c: [.5, .85, 1] }); for (const [z, r, w] of [[-3.1, .42, 2.2], [0, 0, 3], [3.1, -.42, 2.2]]) holo(k, 37 + Math.abs(z) * .24, 1.75, z, -H2 + r, w, 1.7, w > 2.5 ? 8 : 6); T.rail(k, [[41.5, .2, -4.2], [44, .2, -3.4], [45.6, .2, 0], [44, .2, 3.4], [41.5, .2, 4.2]], 1, STEEL);
  // 北墙：实验台、通风橱、手套箱
  for (let i = 0; i < 9; i++) { const x = 3 + i * 3.7; if (i % 3 === 1) hood(k, x, Z0 + .55); else if (i % 3 === 2) glovebox(k, x, Z0 + .6); else labBench(k, x, Z0 + .45, 0, 2.6); } for (let i = 0; i < 5; i++) { const x = 5 + i * 6; labBench(k, x, -15.7, 0, 3.2); labBench(k, x, -14.95, PI, 3.2); stool(k, x - .7, -16.9); stool(k, x + .8, -13.8); } for (let i = 0; i < 4; i++) instTable(k, 8 + i * 6, -17.6, .3 * i);
  // 南墙：离心机、灭菌柜、液氮罐、更多实验台
  for (let i = 0; i < 5; i++) spinner(k, 18.4 + i * 1.3, Z1 - .8, PI); for (let i = 0; i < 2; i++) autoclave(k, 27 + i * 2, Z1 - 1, PI); for (let i = 0; i < 4; i++) cryoTank(k, 31.6 + i * 1.3, Z1 - .9); for (let i = 0; i < 4; i++) { const x = 19 + i * 5; labBench(k, x, 14.9, 0, 3.2); labBench(k, x, 15.65, PI, 3.2); stool(k, x, 13.8); }
  // 通下层的楼梯口
  const [a, b, c, d] = WELL; k.at('core'); k.m(M.Metal, FRAME); for (const [x, z, w, e] of [[(a + c) / 2, b - .06, c - a + .24, .12], [(a + c) / 2, d + .06, c - a + .24, .12], [a - .06, (b + d) / 2, .12, d - b]]) k.box(x, -.4, z, w, .46, e, { b: 0, bottom: true }); k.at('room', 1); T.rail(k, [[c, 0, b - .06], [a - .06, 0, b - .06], [a - .06, 0, d + .06], [c, 0, d + .06]], 1.05, STEEL);
  // 东头两间玻璃房：培养间、测序机房
  booth(k, 38, -11, X1, -11, 3); booth(k, 38, Z0, 38, -11, 7); booth(k, 38, 11, X1, 11, 3); booth(k, 38, 11, 38, Z1, 3); for (let i = 0; i < 5; i++) T.vessel(k, 40.4 + i * 2.1, Z0 + 1.4, .7, 2.6); for (let i = 0; i < 3; i++) labBench(k, 41 + i * 3.2, -14, 0, 2.6); for (let i = 0; i < 9; i++) server(k, 40 + i * 1.1, Z1 - .8, PI); for (let i = 0; i < 4; i++) T.rack(k, 48.6, 12.4 + i * 1.3, -H2); T.consoleDesk(k, 43, 15, PI, { n: 3, seat: true, c: [.5, .85, 1] }); chair(k, 41, -12.4, PI);
  // 西墙：军团的旗和徽，墙上的字
  k.at('room', 1); for (const z of [-8, 8]) flag(k, .06, 7.4, z, H2, 1.8, 4.2); crest(k, .04, 6, 0, H2, 1); k.at('room', 1); k.text('实验室', X1 - .06, 7.2, 0, 1.2, [.24, .3, .34], -H2);
  // 顶上的管线和灯
  k.at('ceil', 1); for (const z of [-7, 7]) { T.line(k, [[2, h - .5, z], [45, h - .5, z]], .16, T.PIPE.cryo); T.line(k, [[2, h - .5, z + .5], [45, h - .5, z + .5]], .1, T.PIPE.cold); } for (const z of [-17, 17]) T.duct(k, [2, h - .9, z], [48, h - .9, z], .9, .6); for (let i = 0; i < 6; i++) for (const z of [-17, -11, -3, 3, 11, 17]) panel(k, 5 + i * 8, h - .36, z, 4, { i: 74, R: 24 });
}
