// 永东市母巢：体育场、塌开的地铁站厅、站台、球场底下的菌室。模型在 arena.ts，看台和坑的外形和地面共用 scenes/city/sites/yongdong/{bowl,plan}.ts。
// 原文写到的：巴奇路过时整座城像死城，聚居地空了（260）；这里的黏菌装成幸存者设埋伏，企业远行队突围时死了四个人、二十个人感染（363、364）；攻击性强，进化策略和别处不一样（363、632）。
// 推测的：母巢在体育中心、车站的分层、菌室、那些假扮的人长什么样、远行队留下的东西。
import type { Level, Room, Spec } from '../spec.ts';
import { BOWL, HALL, HIVE, T, sinkAt } from '../../scenes/city/sites/yongdong/plan.ts';
import { C, IN, OUT } from '../../scenes/city/sites/yongdong/bowl.ts';
/** 剖面的中心在地块里的位置；x 沿地块的 s，z 沿 t */
export const O = [-160, 105] as const, HX = 184, HZ = 120, ST: [number, number] = [C[0] - O[0], C[1] - O[1]], PIT: [number, number] = [BOWL.s - O[0], BOWL.t - O[1]], HA = { x: HALL.s - O[0], z: HALL.t - O[1], a: HALL.a, b: HALL.b };
/** 站厅、站台、菌室的地面；站台层东西两头 */
export const YH = -HALL.dep, YP = -17.7, YD = -45, PL = { x0: 44, x1: 176, b: 11 }, BASE = -64, CR = 36;
export const sink = (x: number, z: number) => sinkAt(x + O[0], z + O[1]);
export const AFTER: [number, number] = [T.ambush, 1e9];
const on: Level['on'] = [1, 1], say = '一直没有清理';
export const LEVELS: Level[] = [
  { k: 1, y: 0, h: 38, r: 186, tag: '体育场', name: '体育场和塌陷的球场', open: 1, on, sky: { y: 40, r: 260, ri: 1e4 }, say },
  { k: 2, y: YH, h: 8.4, r: 66, tag: '站厅', name: '体育中心站厅', open: 1, on, sky: { y: 0, r: 60, ri: 1e4 }, say },
  { k: 3, y: YP, h: 7.5, r: 80, tag: '站台', name: '站台层', open: 1, on, say },
  { k: 4, y: YD, h: 25, r: 46, tag: '菌室', name: '球场下面的菌室', open: 1, on, sky: { y: 25, r: 60, ri: 1e4, c: [.5, .52, .54] }, side: true, say },
];
const rooms: Record<number, Room[]> = {
  1: [['塌陷的球场', PIT[0], PIT[1] + 14], ['下层看台', -98, 40], ['上层看台', -140, 0], ['包厢', -30, -78], ['更衣室', -86, 62], ['看台下的环廊', -30, 96], ['塌进坑里的看台', 78, 6], ['记分牌', -150, -14], ['爬上屋盖的菌柱', 6, 40]],
  2: [['闸机', 122, -9], ['自动扶梯', 150, -9], ['售票机', 104, -20], ['塌开的顶板', 92, 4], ['通向球场的豁口', 60, -8], ['站着的“人”', 134, -2]],
  3: [['塌下来的顶板', 78, -9], ['岛式站台', 104, -9], ['停在站里的列车', 128, -16], ['装出来的营地', 84, -9], ['积水的轨道', 160, -2], ['设备房', 168, -9], ['通往菌室的菌道', 48, -9], ['远行队丢下的东西', 116, -7, T.ambush]],
  4: [['倒挂的菌团', -12, -3], ['没长成的“人”', 12, 16], ['黑色黏液', -24, 6], ['菌道', 20, -9], ['岩层', -62, -10]],
};
const about: Record<number, string> = {
  1: '永东市体育中心的主体育场，两层看台夹着一圈包厢。球场中间塌成一个碗形的大坑，菌体从坑底往上长，顺着看台爬上屋盖，朝东的一段看台整个塌进旁边的地铁站。远处看，看台上零零落落坐着、站着一些人，走近才看得出脚下连着菌丝。母巢在这里是推测。',
  2: '体育中心站的站厅，顶板全塌了，抬头就是天。闸机、自动扶梯和售票机还在原处，西边的墙被坑里长出来的菌体撑破，和球场连成一片。这里站着的“幸存者”最多，全都朝着地面的方向。',
  3: '站厅下面的岛式站台。一列车停在北侧没有开走，南侧轨道泡在水里。西头的顶板塌了一块，天光正好照在一小片营地上：帐篷、熄了的火堆和围坐的人，像一处有人住的营地，其实全是黏菌装出来的。第 363 章企业的远行队在永东市中了埋伏，突围时死了四个人、二十个人感染；在哪里中的埋伏没有写，放在这里是推测。',
  4: '球场坑底下面的空腔。菌团倒挂在顶上，粗大的菌道一头通进站台。四壁和地上长着一具具还没长成的“人”，有的只有轮廓，有的已经分得出手脚和衣服的颜色。书里没有写过这里，是按“黏菌会装成幸存者”推测的。',
};
const field = (x: number, z: number, k: number) => Math.hypot((x - ST[0]) / (IN[0] + (OUT[0] - IN[0]) * k), (z - ST[1]) / (IN[1] + (OUT[1] - IN[1]) * k));
export const ARENA: Spec = {
  id: 'ydhive', anchor: 'yongdong_hive', at: { x: HIVE.x + O[0] * Math.cos(HIVE.r) - O[1] * Math.sin(HIVE.r), z: HIVE.z + O[0] * Math.sin(HIVE.r) + O[1] * Math.cos(HIVE.r), ground: [HIVE.x + 60 * Math.cos(HIVE.r) - 30 * Math.sin(HIVE.r), HIVE.z + 60 * Math.sin(HIVE.r) + 30 * Math.cos(HIVE.r)] }, turn: HIVE.r, title: '永东市母巢', sub: '体育场和它下面的地铁站', noun: '分层', entry: [0, 0], levels: LEVELS, step: [0, 0, 0, 0], up: { 1: 0, 2: 0, 3: 0, 4: 0 }, dim: .42, ruin: .9, big: 1.6, auto: [90, 260],
  see: { 1: [2], 2: [1, 3], 3: [2, 4], 4: [3] }, under: { 1: [2, 3], 2: [3], 3: [], 4: [] },
  regions: [{ level: 1, x0: -HX, z0: -HZ, w: HX * 2, d: HZ * 2, y: -20, h: 58, n: 300, cv: 6, vy: 6, amb: [.03, .03, .03] }, { level: 2, x0: HA.x - 52, z0: HA.z - 21, w: 104, d: 42, h: 8.4, n: 300, cv: 2.4, vy: 5, amb: [.12, .12, .12] }, { level: 3, x0: PL.x0 - 2, z0: HA.z - PL.b - 2, w: PL.x1 - PL.x0 + 4, d: PL.b * 2 + 4, h: 7.5, n: 360, cv: 2, vy: 5, amb: [.13, .135, .14] }, { level: 4, x0: PIT[0] - 60, z0: PIT[1] - 56, w: 124, d: 112, h: 25, n: 200, cv: 4, vy: 5, amb: [.16, .15, .15] }],
  open: [], hidden: ['ceil'], tall: ['土', '高'], apron: ['岩壳'], core: [], bio: () => [0, 0],
  within(k, x, y, z) { if (k === 1) return field(x, z, 1) < 1 && y > .4 - sink(x, z); if (k === 2) return Math.abs(x - HA.x) < HA.a - .8 && Math.abs(z - HA.z) < HA.b - .8 && y > .4; if (k === 3) return x > PL.x0 + 1 && x < PL.x1 - 1 && Math.abs(z - HA.z) < PL.b - .6 && y > .4; return Math.hypot(x - PIT[0], z - PIT[1]) < 30 - Math.max(0, y - 9) && y > .8; },
  view(k) { switch (k) { case 0: return { x: 14, y: -12, z: -34, d: 292, tilt: 58, heading: 16 }; case 1: return { x: 4, y: 0, z: -4, d: 340, tilt: 44, heading: 24 }; case 2: return { x: HA.x, y: YH, z: HA.z, d: 92, tilt: 42, heading: 20 }; case 3: return { x: 110, y: YP, z: HA.z, d: 104, tilt: 42, heading: 16 }; default: return { x: PIT[0], y: YD + 11, z: PIT[1], d: 92, tilt: 64, heading: 12 }; } },
  hole() { return [-HX, -HZ, HX, HZ, BASE - 4]; }, dig: { h: HZ + 4, east: HX + 4, extra: 190, deep: 84, bed: BASE - 4 }, reach: 176,
  label: { 1: [-150, 60], 2: [172, 8], 3: [180, 8], 4: [-62, 24] }, solids: [{ lv: 0, y0: BASE, y1: -2, b: [-HX, -HZ, HX, 0] }, { lv: 1, y0: 0, y1: 12, b: [-160, -100, 60, -60] }, { lv: 2, y0: YH - 1, y1: YH, b: [HA.x - HA.a, HA.z - HA.b, HA.x + HA.a, HA.z + HA.b] }, { lv: 3, y0: YP - 1, y1: YP, b: [PL.x0, HA.z - PL.b, PL.x1, HA.z + PL.b] }, { lv: 4, y0: BASE, y1: -22, b: [PIT[0] - 56, PIT[1] - 50, PIT[0] + 56, PIT[1]] }],
  rooms, about, note: '永东市有母巢，黏菌装成幸存者设埋伏，远行队死四人、感染二十人，按第 363、364、632 章；母巢的位置、体育场和车站的样子、菌室和那些假扮的人都是推测。',
};
