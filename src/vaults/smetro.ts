// 巨石城到北郊的地铁线：四处剖面的楼层、取景和说明。模型在 metro.ts（车站、隧道、列车）、mcamp.ts（区间和部落营地）、mramp.ts（坡道口）。花园街站在 117 号里。
// 原文写到的：地铁网早就断了，里面住着异种（184）；打算翻修巨石城到北郊的隧道，封掉岔路，铺电缆、跑电车（361）；从菱湖到巨石城附近挑一条线清理修复（547）；
// 初步清理完成，清掉孵化巢和藏在里面的食人部落，接着规划和曙光城对接的坡道（550）；大批劳动力在巨石城外的隧道工地上（551）；子实体从地下通道涌出，北郊各支路被切断（634）；
// 母巢没了以后恢复通车，城外的地铁站在 1061 的一年前翻修过（1061）。
// 推测的：线路拐弯、站的形式和深度、部落营地在哪一段、区间风井、防淹门和泵房、各处的设备和布置。
import { NA, NLINE, NMETRO, PA, PODAO } from '../scenes/city/home/cut_n.ts';
import type { Level, Room, Spec } from './spec.ts';

export type Era = [number, number];
/** 断掉的旧隧道；清理施工；通电车；子实体涌出、北段封住；翻修以后。明挖口从 547 一直开到 1009（和地面一致） */
export const OLD: Era = [-1e9, 546], WORK: Era = [547, 599], RUN: Era = [600, 1e9], RUSH: Era = [634, 640], EASY: Era = [641, 1e9], EARLY: Era = [600, 633], PIT: Era = [547, 1009], NEW: Era = [1010, 1e9], LIVE: Era = [547, 1e9];
/** 部落：人在到 549，营地的东西到 551，552 起清空 */
export const TRIBE: Era = [-1e9, 549], CAMP: Era = [-1e9, 551], TAKEN: Era = [550, 551], CLEAR: Era = [552, 599], WILD: Era = [-1e9, 551];
/** 两条轨道离中线多远、站台面高、站的半长和半宽、站厅和站台层的标高 */
export const TZ = 4.2, PF = 1.15, SL = 60, SW = 7.2, YH = -7.2, YP = -12.6, HP = 5.2, END = 118;
/** 区间风井：半长、半宽，底层和风机房的标高 */
export const VX = 17, VZ = 11, YT = -16, YF = -9.6;
/** 坡道口：坐标原点在坡道 s=-170 处，隧道口在 x=70；单洞在 x<0，防淹门在 x=24 */
export const YR = -8.2, GX = 24, MX = 70, RZ = 2.72;
const turnOf = (i: number, j: number) => Math.atan2(NLINE[j][1] - NLINE[i][1], NLINE[j][0] - NLINE[i][0]);
const amb = [.03, .031, .032] as [number, number, number], LIT: [number, number][] = [[-1e9, 500], [547, 575], [600, 630]];
const frame = (d: number, tilt: number, heading: number, y: number, x = 0, z = 0) => ({ x, y, z, d, tilt, heading });
const base = { auto: [3, 4.5] as [number, number], open: [], hidden: ['ceil', 'ceilS', 'ceilW', 'ceilE', 'ceilX', 'ceilY', 'ceilSW', 'ceilSE', 'ceilTW', 'ceilTE', 'ceilP', 'ceilN'], tall: [], apron: [], core: [], axis: true } satisfies Partial<Spec>;
/** 车站的公共部分 */
function stop(o: { id: string; anchor: string; at: Spec['at']; turn: number; title: string; name: string; west: string; east: string; rooms: Room[]; about: Record<number, string>; note: string; lit: [number, number][]; say: string }): Spec {
  const levels: Level[] = [
    { k: 1, y: YH, h: 3.5, r: 64, tag: '站厅', name: `${o.name} 站厅`, open: 547, on: [1, 1], dado: [.3, .42, .42, 1.1], lit: o.lit, say: o.say },
    { k: 2, y: YP, h: HP, r: 124, tag: '站台', name: `${o.name} 站台与隧道`, open: 547, on: [1, 1], dado: [0, 0, 0, 0], lit: o.lit, say: o.say },
  ];
  return {
    ...base, id: o.id, anchor: o.anchor, at: o.at, turn: o.turn, title: o.title, sub: '巨石城—北郊地铁线', entry: [0, 0], levels, step: [TZ, TZ], up: { 1: 1e4, 2: TZ },
    regions: [{ level: 1, x0: -SL - .5, z0: -SW - .5, w: SL - 25, d: SW * 2 + 1, h: 3.5, amb }, { level: 1, x0: 25.5, z0: -SW - .5, w: SL - 25, d: SW * 2 + 1, h: 3.5, amb }, { level: 1, x0: -53, z0: SW, w: 20, d: 22, h: 9, amb }, { level: 1, x0: 33, z0: -SW - 22, w: 20, d: 22, h: 9, amb },
      { level: 2, x0: -SL - .5, z0: -SW - .5, w: SL * 2 + 1, d: SW * 2 + 1, h: 9, amb }, { level: 2, x0: -END, z0: -SW, w: END - SL, d: SW * 2, h: 5, amb }, { level: 2, x0: SL, z0: -SW, w: END - SL, d: SW * 2, h: 5, amb }],
    within(k, x, y, z) { if (k === 1) return Math.abs(x) > 26 && Math.abs(x) < SL && Math.abs(z) < SW || Math.abs(Math.abs(x) - 37.2) < 2.6 && z * -Math.sign(x) > 0 && z * -Math.sign(x) < 27; void y; return Math.abs(x) < SL && Math.abs(z) < SW || Math.abs(x) < END - 2 && Math.abs(Math.abs(z) - TZ) < 2.6; },
    view(k) { return k === 1 ? frame(112, 48, 14, YH) : k === 2 ? frame(150, 50, 12, YP) : frame(172, 54, 12, YP + 3); },
    hole(k) { return k === 1 ? [-SL - 5, -31, SL + 5, 31, YP - 1.3] : [-END - 2, -15, END + 2, 15, YP - 1.3]; }, reach: 30, dig: { h: END + 3, east: END + 3, extra: 32, deep: 30, bed: YP - 1.3 }, see: { 1: [2], 2: [1] }, under: { 1: [2] },
    label: { 1: [-52, 0], 2: [0, 0] }, solids: [{ lv: 1, y0: YH - .3, y1: YH + 3.6, b: [-SL, -SW, -26, SW] }, { lv: 1, y0: YH - .3, y1: YH + 3.6, b: [26, -SW, SL, SW] }, { lv: 2, y0: YP - .5, y1: YH - .3, b: [-SL, -SW, SL, SW] }],
    rooms: { 1: [['售检票', -46, 0], ['售检票', 46, 0], ['出入口', -37, 17], ['塌掉的出入口', 37, -17, -9, 1009], ['出入口', 37, -17, 1010], ['观景栏杆', -26.5, 0]], 2: [['岛式站台', 0, 0], [o.west, -98, 0], [o.east, 98, 0], ...o.rooms] }, about: o.about, note: o.note,
  };
}

export const M1: Spec = stop({
  id: 'm1', anchor: 'qingquan_metro_north', at: { x: NMETRO[0], z: NMETRO[1], ground: [NMETRO[0] + 30 * Math.sin(-NA), NMETRO[1] + 30 * Math.cos(-NA)] }, turn: NA, title: '巨石城外站', name: '巨石城外站', west: '往巨石城地下', east: '往花园街站', lit: [...LIT, [1010, 1061]], say: '第 547 章起清理施工',
  rooms: [['异种的巢', 34, 4.2, -9, 546], ['明挖口', 0, -6, 547, 1009], ['拼装管片', 84, -4.2, 547, 599], ['铺轨', -20, 4.2, 547, 599], ['电车', -8, 4.2, 600, 633], ['电车', -8, 4.2, 641], ['封锁线', 52, 0, 634, 640]],
  about: {
    1: '两头各有一小段站厅，中间敞着，从栏杆能直接看到站台。西南头的出入口还能走，东北头的塌了半边。站厅的形式是推测。',
    2: '第 547 章以前，这里是断掉的旧隧道，住着异种。之后从菱湖到巨石城附近挑了一条线清理修复，巨石城招来的大批劳动力就在这处明挖口下面干活（第 547、551 章）。第 600 章起跑电车。第 634 章子实体从地下通道涌出来，往北的线路封住。母巢没了以后恢复通车，第 1060 章前后整座站翻修过（第 1061 章）。',
  },
  note: '清理、施工、停运和翻修的先后按第 361、547–551、634、1061 章；站的形式、深度、设备和工地布置是推测。',
});
export const M3: Spec = stop({
  id: 'm3', anchor: 'linghu_park', at: { x: NLINE[15][0], z: NLINE[15][1], ground: [NLINE[15][0], NLINE[15][1]] }, turn: turnOf(15, 14), title: '菱湖湿地公园站', name: '菱湖湿地公园站', west: '往曙光城坡道', east: '往花园街站', lit: LIT, say: '第 547 章起抽水清理',
  rooms: [['湖水漫进来', 0, 4.2, -9, 546], ['抽水', -14, 0, 547, 599], ['电车', 10, -4.2, 600, 633], ['电车', 10, -4.2, 641], ['封死的北段', -62, 0, 634, 640]],
  about: {
    1: '两头各有一小段站厅，中间敞着。出入口通到湿地公园边上。站厅的形式和出入口的位置是推测。',
    2: '挑选线路时，菱湖湿地公园是北边的起点（第 547 章）。湖水渗进来泡了两百年，修复的第一件事是抽水。第 600 章起停电车。第 634 章北郊各条支路被切断，往北的两个隧道口焊上了钢板。',
  },
  note: '起点和封锁按第 547、634 章；站的形式、深度、积水和各处布置是推测。',
});

const cx = -3650, cz = 5149;
export const M2: Spec = {
  ...base, id: 'm2', anchor: 'tunnel_cannibals', at: { x: cx, z: cz, ground: [cx, cz] }, turn: turnOf(4, 5), title: '隧道部落营地', sub: '巨石城—北郊地铁线的区间', entry: [0, 0], step: [TZ, TZ], up: { 1: 1e4, 2: TZ },
  levels: [
    { k: 1, y: YF, h: 4.4, r: 24, tag: '风机房', name: '区间风井 风机房', open: 550, on: [1, 1], dado: [.36, .4, .4, 1.2], lit: [[-1e9, 500], [550, 551], [552, 575], [600, 630]], say: '第 550 章清剿以后可以进入' },
    { k: 2, y: YT, h: 6, r: 92, tag: '隧道', name: '区间风井 底层与隧道', open: 550, on: [1, 1], dado: [0, 0, 0, 0], lit: [[-1e9, 500], [550, 551], [552, 575], [600, 630]], say: '第 550 章清剿以后可以进入' },
  ],
  regions: [{ level: 1, x0: -VX - .5, z0: -VZ - .5, w: VX * 2 + 1, d: VZ * 2 + 1, h: 4.4, amb: [.055, .052, .046] }, { level: 2, x0: -VX - .5, z0: -VZ - .5, w: VX * 2 + 1, d: VZ * 2 + 1, h: 6, amb: [.055, .052, .046] }, { level: 2, x0: -86, z0: -SW, w: 86 - VX, d: SW * 2, h: 5, amb: [.055, .052, .046] }, { level: 2, x0: VX, z0: -SW, w: 86 - VX, d: SW * 2, h: 5, amb: [.055, .052, .046] }],
  within(k, x, _y, z) { return Math.abs(x) < VX && Math.abs(z) < VZ || k === 2 && Math.abs(x) < 84 && Math.abs(Math.abs(z) - TZ) < 2.6; },
  view(k) { return k === 1 ? frame(54, 46, 16, YF) : k === 2 ? frame(96, 48, 14, YT) : frame(124, 52, 14, YT + 4); },
  hole(k) { return k === 1 ? [-VX - 8, -VZ - 6, VX + 8, VZ + 6, YF - 1.3] : [-88, -19, 88, 19, YT - 1.3]; }, reach: 32, dig: { h: 90, east: 90, extra: 34, deep: 34, bed: YT - 1.3 }, under: {}, see: { 1: [2], 2: [1] },
  label: { 1: [0, -4], 2: [-40, 0] }, solids: [{ lv: 1, y0: YF - .3, y1: YF + 4.6, b: [-VX, -VZ, VX, VZ] }, { lv: 2, y0: YT - .5, y1: YF - .3, b: [-VX, -VZ, VX, VZ] }],
  rooms: {
    1: [['头人的住处', -10, -5, -9, 549], ['风机', 9, 0], ['通地面的风道', 9, -8], ['检修楼梯', -14, 8], ['配电', -9, -8, 552]],
    2: [['窝棚', -9, -7.6, -9, 551], ['火堆', 0, 0, -9, 551], ['关人的笼子', 9.6, -9, -9, 551], ['垃圾堆成的路障', -22, 4.2, -9, 551], ['塌方', -70, -4.2, -9, 551], ['孵化巢', 62, 4.2, -9, 549], ['搜查的士兵', 4, 4, 550, 551], ['清理', 0, 0, 552, 599], ['电车', 34, 4.2, 600, 633], ['电车', 34, 4.2, 641], ['长过来的菌毯', 60, 0, 634, 640]],
  },
  about: {
    1: '两条隧道中间的通风竖井，上面是风机房。部落的头人住在这里，第 552 章起换上新风机。风井和这一层的样子是推测。',
    2: '巨石城到北郊的隧道里住过食人的部落，第 550 章初步清理时和孵化巢一起被清掉，第 552 章这里已经空了。营地用垃圾和布搭成。之后补衬砌、铺轨、拉电缆，第 600 章起通车；第 634 章菌毯从北边长过来，战后再清理一次。',
  },
  note: '有过部落和孵化巢、第 550 章被清掉按原文；在哪一段、风井和营地的布置是推测。',
};

export const M4: Spec = {
  ...base, id: 'm4', anchor: 'qingquan_metro_north', at: { x: PODAO[0], z: PODAO[1] + 170, ground: [PODAO[0], PODAO[1] + 170] }, turn: PA, since: 550, title: '曙光城坡道口', sub: '巨石城—北郊地铁线北端', entry: [0, 0], step: [RZ], up: { 1: RZ },
  levels: [{ k: 1, y: YR, h: 5.6, r: 92, tag: '隧道口', name: '隧道口、防淹门和泵房', open: 550, on: [1, 1], dado: [0, 0, 0, 0], lit: [[-1e9, 575], [600, 630], [634, 636], [641, 630]], say: '第 550 章起修建' }],
  regions: [{ level: 1, x0: 0, z0: -16, w: MX, d: 24, h: 5.6, amb }, { level: 1, x0: -88, z0: -SW, w: 88, d: SW * 2, h: 5, amb }],
  within(_k, x, _y, z) { return x > 0 && x < MX && Math.abs(z) < 7 || x > 30 && x < 52 && z > -15 && z < -5 || x > -86 && x <= 0 && Math.abs(Math.abs(z) - TZ) < 2.6; },
  view(k) { return k ? frame(104, 47, 14, YR, 8) : frame(118, 50, 14, YR, 0); },
  hole() { return [-90, -20, MX + 4, 14, YR - 1.3]; }, reach: 26, dig: { h: 92, east: MX + 6, extra: 28, deep: 24, bed: YR - 1.3 }, label: { 1: [10, 0] },
  solids: [{ lv: 1, y0: YR - .5, y1: YR + 5.8, b: [0, -SW, MX, SW] }],
  rooms: { 1: [['往湿地公园站', -60, 0], ['防淹门', GX, 0], ['泵房和配电', 41, -10], ['隧道口', MX - 3, 0], ['掌子面', -80, -4.2, 550, 599], ['浇筑衬砌', 12, 0, 550, 599], ['封锁线', 34, 0, 634, 640], ['电车', 46, 2.72, 600, 633], ['电车', 46, 2.72, 641]] },
  about: { 1: '初步清理完成以后，曙光城市政厅规划了一条坡道，把隧道接上联盟的铁路网（第 550 章）。从这里往北出地面。第 634 章北郊的支路被切断时，防淹门放下来，隧道口架起机枪。母巢没了以后恢复通车（第 1061 章）。' },
  note: '修坡道、切断和恢复通车按第 550、634、1061 章；隧道的断面、防淹门、泵房和各处布置是推测。',
};
