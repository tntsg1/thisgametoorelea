// 两座体育场的平面表。云上市的是椭圆碗，云下市的是圆角矩形碗，看台剖面和外观用同一组数。几何见 stad.ts。
import { lotOf } from '../../scenes/city/sites/yunxia/plan.ts';
import { oldSpec, place, type Old } from './plan.ts';
import { spotOf } from './sup.ts';
import type { Kind } from './house.ts';
const { cos, sin, PI, abs, sign } = Math, TAU = PI * 2, GUESS = '书里没有写里面的样子，分层、房间和陈设是按同类体育场推测的。';
/** 环上的一间：名字、陈设、从第几格到第几格（一圈四十八格，0 在 +x，往 +z 转） */ export type Slot = [string, Kind, number, number];
export interface Tier { r0: number; y0: number; r1: number; y1: number; rows: number }
export interface Bowl {
  /** 方位角和进深 → 平面坐标 */ E: (a: number, r: number) => [number, number]; low: Tier; up: Tier; /** 外墙和场地边 */ out: number; pitch: number;
  /** 塌掉的一段 */ miss: (a: number) => boolean; seat: [number, number, number][];
  /** 看台下面靠里、靠外两圈屋子的进深 */ inn: [number, number]; mid: [number, number]; slots: { inn: Slot[]; mid: Slot[]; hall: Slot[]; box?: Slot[] };
}
const at = (B: Bowl, i: number, r: number) => B.E(i / 48 * TAU, r), marks = (B: Bowl, L: Slot[] | undefined, r: number): [string, number, number][] => (L ?? []).map(([n, , a, b]) => { const [x, z] = at(B, (a + b) / 2, r); return [n, Math.round(x), Math.round(z)]; });
const spot = (B: Bowl, n: string, i: number, r: number): [string, number, number] => { const [x, z] = at(B, i, r); return [n, Math.round(x), Math.round(z)]; };

const INN: Slot[] = [['主队更衣室', '更衣室', 25, 27], ['主队浴室', '浴室', 27, 28], ['客队更衣室', '更衣室', 28, 30], ['客队浴室', '浴室', 30, 31], ['医务室', '诊室', 31, 33], ['裁判室', '值班', 33, 34], ['教练办公室', '办公', 34, 36], ['器材库', '仓库', 37, 39], ['草坪机具间', '工具间', 39, 41], ['水泵房', '水泵', 42, 44], ['配电房', '配电', 44, 46], ['保安值班室', '值班', 46, 47], ['热身室', '更衣室', 20, 22], ['新闻发布厅', '教室', 16, 18], ['混合采访区', '候车', 13, 15]];
const MID: Slot[] = [['球迷商店', '铺面', 26, 28], ['售票厅', '门厅', 28, 30], ['票务办公室', '办公', 30, 32], ['后厨', '灶间', 33, 35], ['员工食堂', '食堂', 35, 37], ['保洁仓库', '仓库', 38, 40], ['志愿者休息室', '休息', 41, 43], ['失物招领', '仓库', 43, 44], ['场馆办公室', '办公', 13, 15], ['展板仓库', '仓库', 16, 18], ['空调机房', '空调机房', 19, 21]];
const HALL: Slot[] = [['小卖部', '铺面', 24, 25], ['卫生间', '卫生间', 26, 27], ['炸串铺', '灶间', 27, 28], ['卫生间', '卫生间', 29, 30], ['小卖部', '铺面', 30, 31], ['母婴室', '休息', 32, 33], ['啤酒摊', '铺面', 33, 34], ['卫生间', '卫生间', 35, 36], ['小卖部', '铺面', 36, 37], ['卫生间', '卫生间', 38, 39], ['急救点', '诊室', 39, 40], ['小卖部', '铺面', 41, 42], ['卫生间', '卫生间', 42, 43], ['炸串铺', '灶间', 44, 45], ['卫生间', '卫生间', 45, 46], ['小卖部', '铺面', 47, 48], ['卫生间', '卫生间', 11, 12], ['小卖部', '铺面', 12, 13], ['卫生间', '卫生间', 14, 15], ['小卖部', '铺面', 17, 18], ['卫生间', '卫生间', 20, 21], ['小卖部', '铺面', 21, 22]];
const BOX: Slot[] = Array.from({ length: 36 }, (_, i): Slot => [`${i < 9 ? 1 : i < 18 ? 2 : i < 27 ? 3 : 4}区包厢`, i % 5 === 4 ? '会议' : '休息', 12 + i, 13 + i]);

// ───────── 云上市体育场 ─────────
const st = spotOf('stadium');
export const OVAL: Bowl = { E: (a, r) => [cos(a) * r, sin(a) * r * .8], low: { r0: 70, y0: 1.4, r1: 98, y1: 13.6, rows: 28 }, up: { r0: 100, y0: 18, r1: 141, y1: 42, rows: 41 }, out: 132, pitch: 70, miss: a => { const t = ((a / TAU) % 1 + 1) % 1; return t > .06 && t < .2; }, seat: [[.34, .42, .5], [.5, .52, .5], [.3, .36, .44]], inn: [83, 94], mid: [103, 114], slots: { inn: INN, mid: MID, hall: HALL, box: [['转播间', '控制室', 23, 25], ['解说席', '控制室', 25, 26], ['主席台休息厅', '休息', 26, 28], ['贵宾餐厅', '食堂', 20, 22]] } };
export const STADO: Old = {
  id: 'ysstad', anchor: 'ysh_stadium', at: place(st, 0, 0), ground: place(st, -178, 0), turn: st.r, seed: 191, wreck: .85, title: '云上市体育场', sub: '椭圆碗，西看台的罩棚还在', A: 150, B: 122, a: 154, b: 126, cut: 0, top: 58, foot: .2, far: 2, front: 90, look: { y: 14, d: 240, tilt: 64, heading: 14 }, note: GUESS, sees: { 场地: ['罩棚', '环廊'], 环廊: ['场地', '罩棚'], 平台: ['罩棚', '环廊', '场地'], 罩棚: ['场地', '环廊', '平台'] }, below: { 环廊: ['场地'], 平台: ['场地', '环廊'], 罩棚: ['场地', '环廊', '平台'] },
  floors: [
    { tag: '场地', name: '球场和更衣室', y: .15, h: 5.9, own: true, about: '草皮早就没了，球场积成一个长满芦苇的水塘。看台底下一圈是更衣室、浴室和商店，柜门都开着。', marks: [['球场', 0, 0], spot(OVAL, '球员通道', 24, 80), spot(OVAL, '环形车道', 36, 98.5), ...marks(OVAL, INN, 88.5), ...marks(OVAL, MID, 108.5), spot(OVAL, '地面停车', 45, 123), spot(OVAL, '塌掉的看台', 6, 100)], o: { sky: 4000, amb: .5, d: 300, tilt: 42, n: 800, cv: 2 } },
    { tag: '环廊', name: '下层看台和环廊', y: 6.4, h: 8.3, own: true, about: '检票进来先到这一圈。小卖部和卫生间隔着出入口排开，穿过短短的通道就是看台。', marks: [...marks(OVAL, HALL, 95.5), spot(OVAL, '下层看台', 34, 78), spot(OVAL, '环廊', 33, 108), spot(OVAL, '看台出入口', 31.5, 90), spot(OVAL, '上看台的楼梯', 43, 126)], o: { sky: 4000, amb: .5, d: 300, tilt: 42, n: 800, cv: 2 } },
    { tag: '平台', name: '露天平台', y: 15, h: 6.6, own: true, about: '上层看台悬在头顶，四面透风。西边有一排转播间和贵宾室，别处只有斜柱和栏杆。', marks: [...marks(OVAL, OVAL.slots.box, 113), spot(OVAL, '露天平台', 36, 118), spot(OVAL, '斜柱', 40, 134)], o: { sky: 4000, amb: .5, d: 300, tilt: 42, n: 800, cv: 2 } },
    { tag: '罩棚', name: '上层看台和罩棚', y: 22, h: 34, own: true, about: '站在最高一排能看见江。西边的钢罩棚还挂着，东边的砸在看台上，东南角整段塌了，瓦砾一直铺到场边。', marks: [spot(OVAL, '西看台', 24, 120), spot(OVAL, '北看台', 36, 120), spot(OVAL, '东看台', 47, 120), spot(OVAL, '钢罩棚', 27, 104), spot(OVAL, '塌掉的东南角', 6, 120)], o: { sky: 4000, amb: .5, d: 300, tilt: 42, n: 800, cv: 2 } },
  ],
};

// ───────── 云下市江东体育场 ─────────
const sx = lotOf('stadium'), EL = (a: number, r: number): [number, number] => { const c = cos(a), s = sin(a), k = 1 / Math.pow(abs(c) ** 2.7 + abs(s) ** 2.7, 1 / 2.7); void sign; return [c * k * r, s * k * (r - 20)]; };
export const RECT: Bowl = { E: EL, low: { r0: 70, y0: .8, r1: 100, y1: 13.8, rows: 30 }, up: { r0: 99, y0: 18, r1: 127, y1: 39, rows: 30 }, out: 131, pitch: 70, miss: () => false, seat: [[.3, .4, .5], [.42, .5, .54], [.5, .49, .44]], inn: [84, 95], mid: [104, 116], slots: { inn: INN, mid: MID, hall: HALL, box: BOX } };
export const STADR: Old = {
  id: 'yxstad', anchor: 'yxs_stadium', at: place(sx, 0, 0), ground: place(sx, -170, 0), turn: sx.r, seed: 193, wreck: .7, title: '云下市江东体育场', sub: '两层看台夹一圈包厢', A: 136, B: 116, a: 140, b: 120, cut: 0, top: 56, foot: .2, far: 2, front: 90, look: { y: 14, d: 225, tilt: 64, heading: 14 }, note: GUESS, sees: { 场地: ['罩棚', '环廊', '包厢'], 环廊: ['场地', '罩棚', '包厢'], 包厢: ['罩棚', '环廊', '场地'], 上环廊: ['罩棚', '环廊', '场地'], 罩棚: ['场地', '环廊', '包厢', '上环廊'] }, below: { 环廊: ['场地'], 包厢: ['场地', '环廊'], 上环廊: ['场地', '环廊', '包厢'], 罩棚: ['场地', '环廊', '包厢', '上环廊'] },
  floors: [
    { tag: '场地', name: '球场和更衣室', y: .15, h: 5.9, own: true, about: '草地长到齐腰高，几棵树把根扎进了禁区。看台底下是更衣室、发布厅和后勤用房。', marks: [['球场', 0, 0], spot(RECT, '跑道', 36, 66), spot(RECT, '球员通道', 24, 80), spot(RECT, '环形车道', 36, 99.5), ...marks(RECT, INN, 89.5), ...marks(RECT, MID, 110), spot(RECT, '地面停车', 45, 124)], o: { sky: 4000, amb: .5, d: 285, tilt: 42, n: 800, cv: 2 } },
    { tag: '环廊', name: '下层看台和环廊', y: 6.4, h: 5.6, own: true, about: '小卖部的卷帘门卡在半腰。通道尽头忽然亮起来，那就是看台。', marks: [...marks(RECT, HALL, 96.5), spot(RECT, '下层看台', 34, 78), spot(RECT, '环廊', 33, 112), spot(RECT, '看台出入口', 31.5, 90)], o: { sky: 4000, amb: .5, d: 285, tilt: 42, n: 800, cv: 2 } },
    { tag: '包厢', name: '包厢层', y: 12.4, h: 5.2, own: true, about: '一圈三十多间包厢，落地玻璃对着球场。沙发还面朝场内摆着，酒柜早就空了。', marks: [...marks(RECT, BOX, 104).filter((_, i) => i % 3 === 1), spot(RECT, '包厢走廊', 36, 112), spot(RECT, '备餐间', 30, 124)], o: { sky: 4000, amb: .5, d: 285, tilt: 42, n: 800, cv: 2 } },
    { tag: '上环廊', name: '上层环廊', y: 18.4, h: 6.2, own: true, about: '头顶就是上层看台的斜底。这一圈没有外墙，风一直吹着。', marks: [spot(RECT, '上层环廊', 36, 122), spot(RECT, '卫生间', 30, 113), spot(RECT, '小卖部', 40, 113)], o: { sky: 4000, amb: .5, d: 285, tilt: 42, n: 800, cv: 2 } },
    { tag: '罩棚', name: '上层看台和罩棚', y: 25.2, h: 29, own: true, about: '膜结构的罩棚破了一大半，剩下的骨架在风里响。靠江那一侧的上层看台缺了一块。', marks: [spot(RECT, '西看台', 24, 114), spot(RECT, '北看台', 36, 114), spot(RECT, '东看台', 47, 114), spot(RECT, '膜顶', 33, 104)], o: { sky: 4000, amb: .5, d: 285, tilt: 42, n: 800, cv: 2 } },
  ],
};
export const STADS = [oldSpec(STADO), oldSpec(STADR)] as const;
