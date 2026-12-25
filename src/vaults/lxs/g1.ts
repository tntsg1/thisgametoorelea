// 雄狮王宫防空洞 B1：陡梯、警卫室、气闸、洗消间、滤毒风机、发电机、铺位、厨房、总机。依据和推测见 s5.ts，零件见 xkit.ts。
import { gunRack } from '../detail.ts';
import { M, type Kit, type RGB } from '../kit.ts';
import { crate, desk, locker, shelf, shower, sinks, STEEL } from '../props.ts';
import type { Draw } from '../raise.ts';
import * as T from '../tech.ts';
import { crowd } from '../hy/folk.ts';
import { sheeted, steps, trestle } from '../jc/stone.ts';
import { sacks } from './h2.ts';
import { ammo, armor, bed, berth, BINDER, bulk, cell, cos, exchange, genset, H2, hush, pass, PI, quiet, round, sin, TAU, type Cell, type Era, type R4 } from './kit.ts';
import { AFTER, CLOSED, H, LIT, OPEN, P1, RAID, RAMP, SHUT, USED, Y } from './s5.ts';
import { blower, court, fieldset, gasdoor, IRONY, mass, PAINTG, poppet, RAW, standard, STONE, STONE2, wood } from './xkit.ts';
const h = H.B1;
/** 刷了白灰的混凝土，墙裙浅绿 */ export const LIME: RGB = [.62, .605, .55], SKIRT: RGB = [.3, .37, .32], SHELL: Cell = { c: LIME, dado: SKIRT, floor: [M.Concrete, [.42, .41, .38]], beam: 3.2 };
/** 铁网灯：空袭时电压低，发黄发暗；452 章以后正常 */
export const bulb = (k: Kit, x: number, y: number, z: number, o: { i?: number; r?: number; rot?: number; big?: boolean } = {}): void => { const i = o.i ?? 11, w = o.big ? 1.3 : .56, d = o.big ? .34 : .24; bulk(k, RAID, SHUT, x, y, z, { ...o, i: i * .5, c: [1, .72, .42] }); k.at('ceil', 0, LIT); k.lamp(x, y - .02, z, { w, d, rot: o.rot, i, r: o.r ?? 11, c: [1, .87, .66], p: 1.1, shell: [.2, .2, .19] }); k.at('room'); };
/** 屋里的顶灯，按大小摆几盏 */
export const lamps = (k: Kit, [a, b, c, d]: R4, y: number, o: { i?: number; every?: number; big?: boolean } = {}): void => { const e = o.every ?? 4.6, n = Math.max(1, round((c - a) / e)), m = Math.max(1, round((d - b) / e)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) bulb(k, a + (c - a) * (i + .5) / n + (n > 1 ? 0 : .01), y, b + (d - b) * (j + .5) / m, { i: o.i, big: o.big }); };
/** 通风管：吊在顶下的方铁皮管，隔一段一个百叶口 */
export const vent = (k: Kit, a: number[], b: number[], w = .34, hh = .26, top = h): void => { k.at('room', 1); T.duct(k, a, b, w, hh, { grill: true, c: [.5, .5, .46], hang: top }); };
/** 有字的搪瓷牌，朝 +z */
export const sign = (k: Kit, t: string, x: number, y: number, z: number, r = 0, s = .2): void => { k.at('room', 1); k.put(x, y, z, r, () => { k.m(M.Plain, [.62, .6, .53]); k.box(0, -s * .3, 0, t.length * s * 1.06 + s * .7, s * 1.75, .02, { b: .004, bottom: true }); k.text(t, 0, s * .2, .014, s, [.33, .08, .06]); }); };
/** 陡梯：踏步、两侧的墙、斜顶。脚在 (x, z)，往 +x 上到 H0 */
function ramp(k: Kit): void {
  const { x, z, run, w } = RAMP, H0 = -Y.B1, L = run + 1.6, n = 2.5, s = H0 / run; k.at('ramp'); steps(k, x, z, H2, H0, w, run); k.m(M.Concrete, RAW); k.box(x + run + .8, H0 - .25, z, 1.62, .25, w, { b: 0, bottom: true });
  const wall = (zone: string, z0: number, lo: (u: number) => number, hi: (u: number) => number): void => { k.at(zone); k.m(M.Concrete, LIME); k.put(x, 0, z0, 0, () => k.extrude([[0, lo(0)], [run, lo(run)], [L, lo(L)], [L, hi(L)], [run, hi(run)], [0, hi(0)]], -.2, .2, { b: 0 })); }, g = (u: number) => Math.min(H0, u * s), top = (u: number) => g(u) + n + .3;
  wall('ramp', z - w / 2 - .2, u => g(u) - .4, top); wall('ramp', z + w / 2 + .2, u => g(u) - .4, u => g(u) + .9); wall('rampface', z + w / 2 + .2, u => g(u) + .9, top); k.at('rampface'); k.m(M.Concrete, LIME); /* 斜顶的遮挡盒会把整条梯道填满，不登记 */ quiet(k, () => k.put(x, 0, z, 0, () => k.extrude([[0, n], [run * .86, H0 * .86 + n], [run * .86, H0 * .86 + n + .5], [0, n + .5]], -w / 2, w / 2, { b: 0 }))); k.shell(() => { k.at('ramp'); k.m(M.Concrete, [.46, .43, .37]); k.put(x, 0, z - w / 2 - .42, 0, () => k.quad([L, -.4, 0], [-L, 0, 0], [0, H0 + 2, 0], 4)); });
  for (const u of [3, 8, 12.6]) { k.at('ramp', 1); const y = u * s + 1.9; quiet(k, () => { k.m(M.Metal, IRONY); k.box(x + u, y, z - w / 2 + .06, .3, .2, .12, { b: .02, bottom: true }); }); for (const [e, q] of [[RAID, 5], [LIT, 10]] as [Era, number][]) { k.at('ramp', 1, e); k.m(M.Plain, [1, .84, .58], 1); k.box(x + u, y + .03, z - w / 2 + .125, .22, .13, .02, { b: 0, bottom: true }); k.shine(x + u, y - .1, z - .3, [1, .82, .56], q, 9); } }
  /* 452 章起门开着，天光从上头漏下来 */ for (const [e, q] of [[LIT, 60], [CLOSED, 8]] as [Era, number][]) { k.at('ramp', 1, e); k.shine(x + run + .4, H0 + 1.4, z, [.86, .93, 1], q, 13); } k.at('room');
}
/** 地面上的入口小屋：沙色石头、厚顶板、铁门朝北、一圈沙袋。样子和 sites/xiongshi/palace.ts 里的一致。y 是地面 */
export function headhouse(k: Kit, x: number, y: number, z: number): void {
  k.put(x, y, z, 0, () => { k.at('skin'); k.shell(() => { k.m(M.Concrete, STONE); for (const e of [-1, 1]) k.box(e * 3.2, -.4, 0, .6, 3, 3.6, { b: .03 }); k.box(0, -.4, 1.5, 5.8, 3, .6, { b: .03 }); k.box(-1.15, -.4, -1.5, 3.5, 3, .6, { b: .03 }); k.box(2.5, -.4, -1.5, .8, 3, .6, { b: .03 }); k.box(1.35, 2.1, -1.5, 1.5, .5, .6, { b: 0, bottom: true }); k.m(M.Concrete, STONE2); k.box(0, 2.6, 0, 7.6, .7, 4.4, { b: .06, bottom: true }); }); });
}
/** 从顶板伸到地面的风管：弯脖子、铁网 */
export const riser = (k: Kit, x: number, z: number, y0: number, y1: number, r: number, c: RGB): void => { k.at('core'); k.m(M.Metal, c); k.pipe([[x, y0, z], [x, y1 + .9, z]], r, 16); k.sweep([[x, y1 + .7, z], [x, y1 + 1.25, z + .02], [x, y1 + 1.4, z + r * 1.8], [x, y1 + 1.1, z + r * 3], [x, y1 + .8, z + r * 3.05]], r, 14, { smooth: 2 }); k.m(M.Metal, IRONY); for (let y = y0 + 1.2; y < y1; y += 2.2) k.pose([x, y, z], [0, 0, 0], () => k.lathe([[r, -.03], [r + .06, -.03], [r + .06, .03], [r, .03]], 16, { foot: false })); k.at('room'); };
export const g1: Draw = k => {
  bed(k, [-25, -18, 25, 8]);
  // ── 壳：外圈的墙厚一米六，里面的隔墙一米
  const R = (r: R4, o: Cell): void => cell(k, r, h, { ...SHELL, ...o }), E = 1.6, I = .5;
  R(P1.land, { th: .8, doors: [['e', 1.4, 2, 2.4], ['s', 2.1, 1.4, 2.1]], pipes: false });
  R(P1.guard, { th: { n: E, w: E, e: I, s: I }, doors: [['n', 3.7, 1.4, 2.1], ['e', 3.3, 1.1, 2]] }); R(P1.lock, { th: { n: E, w: I, e: I, s: I }, doors: [['w', 3.3, 1.1, 2], ['e', 3.3, 1.1, 2], ['s', 1.8, 1.1, 2]], pipes: false });
  R(P1.wash, { th: { n: E, w: I, e: I, s: I }, mat: M.Tile, c: [.62, .64, .6], dado: false, floor: [M.Tile, [.42, .44, .42]], doors: [['w', 3.3, 1.1, 2], ['s', 4.4, 1.1, 2]], pipes: false }); R(P1.air, { th: { n: E, w: I, e: I, s: I }, doors: [['s', 2.6, 1.2, 2]], pipes: false }); R(P1.gen, { th: { n: E, w: I, e: E, s: I }, doors: [['s', 4.6, 1.7, 2.2]] });
  R(P1.cor, { th: { n: I, s: I, w: E, e: E }, doors: [['n', 9.8, 1.1, 2], ['n', 17, 1.1, 2], ['n', 22, 1.2, 2], ['n', 34, 1.7, 2.2], ['s', 5, 1.2, 2], ['s', 15.5, 1.2, 2], ['s', 23.2, 1.4, 2.1], ['s', 30.4, 1.2, 2], ['s', 39.7, 1.4, 2.1]], beam: 4 });
  R(P1.barr, { th: { n: I, s: E, w: E, e: I }, doors: [['n', 5, 1.2, 2]] }); R(P1.mess, { th: { n: I, s: E, w: I, e: I }, doors: [['n', 4.5, 1.2, 2]] }); R(P1.phone, { th: { n: I, s: E, w: I, e: I }, doors: [['n', 4, 1.2, 2]] }); R(P1.store, { th: { n: I, s: E, w: I, e: E }, doors: [['n', 4.3, 1.4, 2.1]] });
  R(P1.well, { th: { n: I, s: E, w: I, e: I }, doors: [['n', 2.2, 1.4, 2.1]], holes: [[-1, 1.1, 3.4, 6]], pipes: false });
  for (const [a, b, w, q] of [[[-15.4, -14.2], [-16.2, -14.2], 2, 2.4], [[-18.3, -12.9], [-18.3, -11], 1.4, 2.1], [[-15, -7.7], [-14, -7.7], 1.1, 2], [[-10.4, -7.7], [-9.4, -7.7], 1.1, 2], [[-12.2, -4.4], [-12.2, -3.4], 1.1, 2], [[-5, -4.4], [-5, -3.4], 1.1, 2], [[0, -4.4], [0, -3.4], 1.2, 2], [[12, -4.4], [12, -3.4], 1.7, 2.2], [[-17, -1.2], [-17, -.2], 1.2, 2], [[-6.5, -1.2], [-6.5, -.2], 1.2, 2], [[1.2, -1.2], [1.2, -.2], 1.4, 2.1], [[8.4, -1.2], [8.4, -.2], 1.2, 2], [[17.7, -1.2], [17.7, -.2], 1.4, 2.1]] as [[number, number], [number, number], number, number][]) pass(k, a, b, w, q, { c: LIME });
  ramp(k); headhouse(k, -2.2, -Y.B1, RAMP.z);
  // ── 头上的三层：顶板、砂石、遮弹层。只留北边一条断面，西头让开楼梯
  mass(k, 1.9, 23.6, -12.6, -10.7, h, h + 2.4, { bars: 3 }); k.at('skin'); k.shell(() => { k.m(M.Dirt, [.34, .29, .22]); k.box(12.75, h + 2.4, -11.75, 21.7, 1.7, 1.7, { b: 0, step: 2 }); }); mass(k, 1.9, 23.6, -12.6, -11.2, h + 4.1, h + 5.3, { c: [.6, .575, .52] }); k.at('skin'); k.shell(() => { k.m(M.Dirt, [.3, .25, .19]); k.box(12.75, h + 5.3, -11.95, 21.7, 1, 1.3, { b: 0, step: 2 }); }); k.at('skin', 1); k.shell(() => { k.m(M.Rock, [.55, .5, .42]); for (let i = 0; i < 46; i++) { const s = .16 + .16 * sin(i * 7.3) ** 2; k.pose([2.4 + i * .455, h + 2.7 + 1.1 * sin(i * 3.7) ** 2, -10.9], [i, i * 2, 0], () => k.dome(0, -s * .5, 0, s, s, s * .8, 7, 4)); } });
  riser(k, -1.7, -10.3, h, -Y.B1, .26, PAINTG); riser(k, 5.6, -10.3, h, -Y.B1, .2, [.4, .4, .37]); riser(k, 21, -10, h, -Y.B1, .16, [.36, .25, .18]);
  // ── 门：第一道是铆接的装甲门，后面三道是毒气门。空袭时关着
  k.during(CLOSED, () => { armor(k, -18.3, -12.7, PI, 1.4, 2.1, .02); gasdoor(k, -14.2, -7.7, H2, 1.1, 2, 0); }); k.during(LIT, () => { armor(k, -18.3, -12.7, PI, 1.4, 2.1, 1.9); gasdoor(k, -14.2, -7.7, H2, 1.1, 2, 1.5); }); gasdoor(k, -9.6, -7.7, H2, 1.1, 2, 1.35); gasdoor(k, -12.2, -4.2, 0, 1.1, 2, .5); for (const [x, y] of [[-13.3, 2.3], [-11.2, 2.3]]) poppet(k, x, y, -10.98); poppet(k, -21.98, 2.3, -9.6, H2); poppet(k, 3.6, 2.4, -10.98); poppet(k, 4.3, 2.4, -10.98);
  sign(k, '气闸', -14.98, 2.35, -7.7, -H2, .2); sign(k, '去污间', -6.4, 2.45, -10.97, 0, .22); sign(k, '电台', 8.4, 2.3, -1.23, PI, .2); sign(k, '机房', 12, 2.45, -3.37, 0, .2);
  // ── 警卫室：射击孔、枪架、桌子、旗
  k.at('room', 1); k.m(M.Metal, IRONY); k.box(-16.4, 1.15, -10.96, .8, .5, .08, { b: .02, bottom: true }); k.m(M.Plain, [.01, .01, .01]); k.box(-16.4, 1.33, -10.91, .46, .1, .02, { b: 0, bottom: true }); gunRack(k, -21.6, -7.4, H2); locker(k, -21.6, -5.2, H2, 3, 1.9, [.4, .44, .4]); trestle(k, -18.6, -6.6, 0, 2.6); standard(k, -21.3, 2.9, -10.94, 0, .9, 1.8); lamps(k, P1.guard, h - .36); k.at('room', 1, USED); fieldset(k, -20.4, -10.55, 0); k.at('room', 1);
  // ── 气闸：长凳、砂桶；洗消间：喷淋、脏衣桶、漂白粉
  k.at('room', 1); k.m(M.Wood, [.42, .31, .21]); k.box(-13.6, .42, -9.8, .36, .05, 1.8, { b: .01, bottom: true }); k.m(M.Metal, IRONY); for (const z of [-10.5, -9.1]) k.box(-13.6, 0, z, .3, .42, .05, { b: 0 }); bulb(k, -12.2, h - .3, -7.7); pail(k, -10.8, -10.4); pail(k, -10.8, -9.9); for (let i = 0; i < 3; i++) shower(k, -8.6 + i * 1.5, -10.2); sinks(k, -4, -9.6, -H2, 3); k.m(M.Metal, IRONY); for (let i = 0; i < 12; i++) k.box(-9 + i * .42, .004, -8.9, .3, .02, .5, { b: 0 }); T.drum(k, -8.7, -5.2, 0, .42, 1, [.62, .6, .52]); locker(k, -3.95, -6.2, -H2, 3, 1.9, [.6, .62, .58]); lamps(k, P1.wash, h - .2, { every: 5 });
  // ── 滤毒风机：两组，一用一备；总管接到走廊
  blower(k, .3, -9.6, 0, h); blower(k, 4.1, -9.6, 0, h); vent(k, [-2.2, h - .36, -8.2], [6, h - .36, -8.2], .5, .34); T.cabinet(k, 5.9, -6, -H2, 1, [.36, .4, .36]); desk(k, -1.6, -5.3, PI, { w: 1.3, wood: true, screen: false, chair: false }); wood(k, -1.6, -6.1, 0); lamps(k, P1.air, h - .3, { every: 5 }); k.at('room', 1); for (let i = 0; i < 4; i++) k.inst('滤毒罐备', 3 + i * .62, 0, -5.1, 0, () => { k.m(M.Metal, PAINTG); k.lathe([[.001, 0], [.22, 0], [.24, .03], [.24, .94], [.22, 1], [.1, 1.02], [.1, 1.1], [.001, 1.1]], 20, { foot: false }); k.m(M.Metal, IRONY); for (const y of [.33, .65]) k.lathe([[.243, y - .02], [.256, y], [.243, y + .02]], 20, { foot: false }); });
  // ── 发电机：两台，油桶，蓄电池，配电盘
  genset(k, 11.4, -9.2, 0, h); genset(k, 18, -9.2, 0, h); for (let i = 0; i < 4; i++) T.cabinet(k, 14.6 + i * .95, -4.85, PI, i, [.34, .38, .34]); for (let i = 0; i < 2; i++) T.battery(k, 21.4, -6.4 + i * 1.1, -H2); T.drum(k, 8.4, -5.6, H2, .5, 1.6, [.5, .3, .2]); lamps(k, P1.gen, h - .36, { every: 5 }); T.fireBox(k, 10.4, -4.43, PI); k.at('room', 1);
  // ── 走廊：灯、水管、砂桶、岗哨
  for (let i = 0; i < 9; i++) bulb(k, -19.6 + i * 4.9, h - .36, -2.3, { i: 9 }); vent(k, [-21.4, h - .62, -1.55], [21.4, h - .62, -1.55], .3, .24); for (const x of [-9.6, 4, 14.8]) { pail(k, x, -3.1); pail(k, x + .45, -3.1); } T.fireBox(k, -14.4, -3.38, 0);
  // ── 铺位、厨房
  for (let i = 0; i < 3; i++) for (const z of [1.3, 4.9]) if (!(i === 1 && z < 2)) berth(k, -20.6 + i * 3.4, z, 0, i + (z > 2 ? 1 : 0)); locker(k, -12.4, 3, -H2, 4, 1.9, [.4, .44, .4]); lamps(k, P1.barr, h - .36); stove(k, -9.6, .35); sinks(k, -10.6, 3.4, H2, 2); trestle(k, -5.2, 3.9, 0, 3); shelf(k, -2.4, 2, -H2, { w: 2.2, h: 2, d: .45, c: BINDER, post: STEEL }); lamps(k, P1.mess, h - .36); k.during(USED, () => { sacks(k, -9.8, 5.3, 0, 2, 3); crate(k, -2.7, 5.4, .7, .1); });
  // ── 总机和电台
  exchange(k, 5.6, .5, 0); exchange(k, 11, .5, 0); fieldset(k, 6, 5.55, PI); fieldset(k, 8, 5.55, PI); desk(k, 11.8, 3.6, -H2, { w: 1.5, wood: true, screen: false, chair: false }); for (const [x, z, r] of [[5.6, 1.45, PI], [11, 1.45, PI], [6, 4.75, 0], [8, 4.75, 0], [11, 3.6, H2]] as const) wood(k, x, z, r); lamps(k, P1.phone, h - .36);
  // ── 储藏室：粮袋、罐头架、弹药、油灯
  for (let i = 0; i < 2; i++) shelf(k, 14.9 + i * 5.2, .3, 0, { w: 2.2, h: 2.2, d: .55, tiers: 4, c: BINDER, post: STEEL }); k.during(USED, () => { sacks(k, 15.4, 5.1, 0, 4, 5); ammo(k, 20.4, 3, .04, 2, 3); }); sacks(k, 19.6, 5.2, 0, 3, 2); crate(k, 14.2, 2.6, .8, .1); crate(k, 14.2, 3.5, .7, -.1); lamps(k, P1.store, h - .36);
  // ── 封着的时候：盖布；没有灯，只有一点从风管漏下来的光
  k.during(SHUT, () => { sheeted(k, -18.6, -8.8, 0, 0); sheeted(k, 8.2, 2.9, 0, 2); }); hush(k, SHUT, [-22, -11, 22, 6], 2.4, 7, 2.4); hush(k, SHUT, [-20, -15.6, -16, -13], 2.4, 5, 2);
  // ── 人
  court(k, RAID, [[-19.6, -14.4, 2.2, 'stand', 9], [-19.4, -7.6, .4, 'sit', 8], [-17.4, -5.7, PI, 'sit', 8], [-16.4, -10, PI, 'stand', 9], [-13, -2.3, H2, 'walk', 9], [2.4, -2.7, PI, 'stand', 9], [-19, 3.1, 1.2, 'stand', 8], [-15.2, 3, -.8, 'stand', 8], [-6.4, 5, PI, 'sit', 8], [-4.4, 5, PI, 'sit', 2], [16.8, 2.4, .5, 'stand', 2]]);
  court(k, OPEN, [[-19.6, -14.4, H2, 'stand', 9], [-17, -14.9, H2, 'walk', 2], [-19.4, -9.2, .6, 'stand', 8], [-8, -2.3, -H2, 'walk', 1], [-4, -2.4, -H2, 'walk', 2], [6, -2.2, -H2, 'walk', 8]]); court(k, AFTER, [[-19.4, -8.4, 2, 'stand', 9]]);
  crowd(k, RAID, [[-.42, -8, PI, 'work', 1], [14.6, -7.6, -2, 'work', 2], [5.6, 1.45, PI, 'sit', 3], [11, 1.45, PI, 'sit', 1], [11, 3.6, H2, 'sit', 0], [6, 4.75, 0, 'sit', 2], [-9.4, 1.4, PI, 'work', 4]]); crowd(k, OPEN, [[14.6, -7.6, -2, 'work', 2], [5.6, 1.45, PI, 'sit', 3]]); crowd(k, AFTER, [[2.2, -7.4, 2.6, 'work', 2]]); void cos; void TAU;
};
/** 装砂子的铁皮桶 */
export const pail = (k: Kit, x: number, z: number): void => { k.at('room', 1); k.inst('砂桶', x, 0, z, 0, () => { k.m(M.Metal, [.45, .13, .1]); k.lathe([[.001, 0], [.1, 0], [.15, .3], [.158, .3], [.158, .32], [.145, .32], [.135, .26]], 16, { foot: false }); k.m(M.Dirt, [.6, .5, .35]); k.lathe([[.138, .27], [.07, .3], [.001, .31]].reverse(), 14, { foot: false }); quiet(k, () => { k.m(M.Metal, IRONY); k.sweep([[-.15, .31, 0], [-.1, .2, .13], [.1, .2, .13], [.15, .31, 0]], .005, 4, { smooth: 2 }); }); }); };
/** 两眼的铁灶：灶膛、大锅、烟管 */
const stove = (k: Kit, x: number, z: number): void => { k.at('room', 1); k.inst('铁灶宫', x, 0, z, 0, () => { k.m(M.Metal, [.13, .13, .13]); for (const a of [-.8, .8]) for (const b of [-.2, .3]) k.box(a, 0, b, .07, .16, .07, { b: 0 }); k.box(0, .16, .05, 1.8, .62, .76, { b: .02, bottom: true }); k.box(0, .78, .05, 1.9, .05, .84, { b: .01 }); k.m(M.Metal, [.3, .29, .27]); for (const a of [-.55, .1]) { k.box(a, .26, .44, .5, .4, .03, { b: .01, bottom: true }); k.box(a + .17, .46, .47, .1, .025, .03, { b: 0, bottom: true }); } k.m(M.Metal, [.55, .54, .5]); for (const [a, r, q] of [[-.5, .26, .34], [.2, .2, .22]] as const) k.pose([a, .83, .05], [0, 0, 0], () => k.lathe([[.001, 0], [r - .02, 0], [r, .03], [r, q], [r + .02, q + .01], [r - .01, q + .012], [.03, q + .05], [.03, q + .08], [.001, q + .08]], 22, { foot: false })); k.m(M.Metal, [.2, .2, .19]); k.sweep([[.72, .8, -.1], [.72, 2.5, -.1], [.72, 2.9, -.3]], .08, 10, { smooth: 1 }); }); for (const [e, q] of [[RAID, 5], [OPEN, 5]] as [Era, number][]) { k.at('room', 1, e); k.live(5, () => { k.m(M.Plain, [1, .42, .12], 1); k.box(x - .55, .34, z + .458, .3, .05, .012, { b: 0, bottom: true }); }); k.shine(x - .5, .5, z + 1, [1, .5, .2], q, 5); } k.at('room', 1); };
