// 两座跨江大桥：各剖一座桥塔，连同塔下的一段桥。高度、收分、拉索的位置和地面上的模型（sites/yunshang/bridge.ts、sites/yunxia/marks.ts）用同一套数，几何在 span.ts。
// 书里都没有写到这两座桥，样子、用途和里面有什么全是推测。
import { hash3, noise2 } from '../../shared/noise.ts';
import { BRIDGE as UP } from '../../scenes/city/sites/yunshang/plan.ts';
import { BRIDGE as DOWN, T } from '../../scenes/city/sites/yunxia/plan.ts';
import { oldSpec, type Old, type Storey } from './plan.ts';
const mix = (a: number, b: number, t: number) => a + (b - a) * t, { max, cos, sin, atan2 } = Math;
/** 一座桥塔。高度都是海拔；x 横着桥，z 顺着桥（+z 朝江心） */
export interface Pylon { /** 剖面的 0 米是海拔多少 */ base: number; water: number; /** 桥面、梁高、桥面半宽、梁底半宽、梁边最宽处和它在桥面下多少 */ deck: number; D: number; W: number; U: number; E: [number, number]; /** 承台：半长（顺桥）、半宽（横桥）、底、顶 */ caps: [number, number, number, number][]; /** 腿中心离桥中线多远、横桥半厚、顺桥半宽 */ leg: (y: number) => [number, number, number]; /** 两腿并成一根的高度和塔顶 */ join: number; top: number; col: (y: number) => [number, number, number]; /** 横梁：底、顶、顺桥半宽、横桥半长 */ beams: [number, number, number, number][]; /** 岸侧的拉索：塔上高度、塔上离中线、桥面上离塔多远、横桥半距、断没断 */ cables: { y: number; x: number; u: number; w: number; gone: [boolean, boolean] }[]; mast: number; wall: number }
const upLeg = (y: number) => y < 25 ? 20 + 7.4 * (y - 4) / 21 : 27.4 - 20.6 * max(0, (y - 32) / 100), dnLeg = (y: number) => y < 24 ? mix(22, 19, (y - 5.5) / 18.5) : mix(19, 3.1, (y - 24) / 100);
export const SHANG: Pylon = { base: -10.95, water: .05, deck: 28.9, D: 3.6, W: 20, U: 12.5, E: [22.2, 1.1], caps: [[17, 34, -11.3, 3.4], [12.5, 29, 3.4, 6]], leg: y => [upLeg(y), 3.5 - .9 * y / 132, 5.2 - 1.6 * y / 132], join: 132, top: 206, col: y => [0, 6.6 - 3.4 * (y - 132) / 74, 4.2 - .9 * (y - 132) / 74], beams: [[18.4, 24.6, 3.4, 25], [101, 105.5, 2.7, 13.2]], mast: 15, wall: .7,
  cables: Array.from({ length: 13 }, (_, i) => ({ y: 137 + 58 * i / 12, x: 4.6 - 1.6 * i / 12, u: 22 + i * 13.4, w: 20.9, gone: [-1, 1].map(g => hash3(i, g * 3 + 1, 10) < .1) as [boolean, boolean] })) };
export const XIA: Pylon = { base: -7, water: 2, deck: 30.9, D: 3.1, W: 14.6, U: 6.13, E: [14.6, .9], caps: [[10, 29.5, -7.3, 5.5]], leg: y => y < 24 ? [dnLeg(y), mix(3.6, 2.8, (y - 5.5) / 18.5), mix(4.4, 3.6, (y - 5.5) / 18.5)] : [dnLeg(y), mix(2.8, 2.4, (y - 24) / 100), mix(3.6, 3, (y - 24) / 100)], join: 124, top: 174, col: y => [0, mix(5.4, 3, (y - 124) / 50), mix(3, 2.2, (y - 124) / 50)], beams: [[20.6, 24.4, 3.4, 20]], mast: 9, wall: .55,
  cables: Array.from({ length: 18 }, (_, k) => ({ y: 126 + (k + 1) / 18 * 44, x: .9, u: 24 + (k + 1) / 18 * 184, w: 14, gone: [1, -1].map(t => noise2(k * 1.7, t * 3 - 1, 11) > .52) as [boolean, boolean] })) };
const N0 = '书里没有写到这座桥，是按战前沿海大都市该有的设施补上的。', F = (P: Pylon, tag: string, name: string, y: number, h: number, about: string, marks: Storey['marks'], o: Storey['o']): Storey => ({ tag, name, y: y - P.base, h, own: true, about, marks, o });
const LEG = { A: 31, B: 7, d: 128, tilt: 74, eye: 30, cv: 1.1, n: 420, amb: .42 }, SKY = { sky: 4000, amb: .4 };
const ALL = ['桥面', '塔腿', '上横梁', '合拢段', '锚固区', '机房'], pick = (f: Storey[], m: Record<string, string[]>) => Object.fromEntries(Object.entries(m).filter(([k]) => f.some(q => q.tag === k)).map(([k, v]) => [k, v.filter(t => f.some(q => q.tag === t))]));
const SEES = { 墩底: ['下横梁', '箱梁', '桥面', '塔腿'], 桥面: ALL.slice(1), 塔腿: ['桥面', '上横梁', '合拢段', '锚固区'], 锚固区: ['合拢段', '机房', '桥面'], 塔顶: ['机房', '锚固区', '合拢段', '上横梁', '塔腿', '桥面'] };
const upF: Storey[] = [
  F(SHANG, '墩底', '承台和塔腿根部', 6, 12.1, '承台四周的水面上漂着木头和油桶。南岸的人把船拴在防撞的铁环上，从腿根的检修门爬上去。左腿底下是排水泵，早停了；右腿底下是配电间。', [['泵坑', -21, -1.6], ['电梯井底', 21, -1.6], ['拴船的铁环', -12, 11], ['浮木', 8, -9]], { A: 34, B: 18, d: 104, tilt: 54, cv: .8, n: 900, ...SKY }),
  F(SHANG, '下横梁', '桥面底下的横梁', 18.85, 5.3, '一根空心的大梁，两头通着两条塔腿。断桥以后有人在这里住过好些年，铺位和灶台都还在。', [['水箱', -16, -1.4], ['铺位', -3, -1.4], ['灶台', 8, -1.4], ['渔网和木桨', 17, -1.4]], { A: 31, B: 5, d: 70, tilt: 46, amb: .4 }),
  F(SHANG, '箱梁', '箱梁里面', 25.55, 3.1, '六车道的桥面底下是空的，能一直走到南岸。一侧是过江的水管，另一侧是电缆。检修车停在轨道上，电瓶早空了。', [['过江水管', -10, -20], ['电缆桥架', 9.6, -20], ['检修车', 0, -12], ['加劲肋', 0, 14]], { A: 23, B: 44, d: 104, tilt: 46, cv: .7, n: 900, amb: .42 }),
  F(SHANG, '桥面', '塔下的桥面', 28.9, 9.1, '往江心再走两百米桥就断了。塔下堆着水泥墩和沙袋，当年有人在这里拦过车，后来的人翻过去，把车里能用的都拆走了。', [['路障', 0, 8], ['丢下的车', -9, -20], ['检修门', 25, 0], ['拉索的锚头', -21, -22]], { A: 32, B: 44, d: 112, tilt: 50, cv: .9, n: 1000, ...SKY }),
  F(SHANG, '塔腿', '两条塔腿', 38, 62.8, '左腿里是折返的铁楼梯，一共两百多级；右腿里是检修电梯，轿厢卡在半空。', [['检修楼梯', -18, -2], ['电梯井', 18, -2], ['卡住的轿厢', 15, -2]], LEG),
  F(SHANG, '上横梁', '上横梁里的瞭望哨', 101.45, 3.7, '战争里有人把这一层改成了瞭望哨，墙上凿了射孔，正对着江口。电台搬走了，只剩架子。', [['射孔', -6, -2.2], ['铺位', 5, -1.2], ['电台架', -1, -1.6]], { A: 14.5, B: 4, d: 40, tilt: 46, amb: .42 }),
  F(SHANG, '合拢段', '两腿合拢的地方', 125.5, 6.3, '楼梯和电梯在这里换到塔柱中间。张拉拉索用的油泵和千斤顶还放在原处。', [['张拉油泵', -4.6, -1.8], ['卷扬机', 4.4, -1.8], ['换乘平台', 0, -1.6]], { A: 10, B: 5, d: 32, tilt: 46, amb: .42 }),
  F(SHANG, '锚固区', '拉索的锚固区', 132.3, 63.6, '两面墙上各有十三个锚头，拉索从这里穿出去。塔身完好，南半边的桥就靠它们吊着。', [['锚头', -4.4, -2], ['检修平台', 0, -2], ['锚头', 4.4, -2]], { A: 7.6, B: 5, d: 128, tilt: 74, eye: 31, cv: .8, n: 360, amb: .42 }),
  F(SHANG, '机房', '塔顶机房', 196.3, 9.3, '电梯的曳引机和航标灯的配电箱。窗户朝江口。', [['曳引机', -.6, -1.4], ['配电箱', 2, -2], ['爬梯', -2.2, -1.2]], { A: 4.2, B: 4.4, d: 24, tilt: 50, amb: .45 }),
  F(SHANG, '塔顶', '塔顶', 206, 18, '避雷针和一盏灭了的航标灯。整条江口都看得见。', [['航标灯', 0, 0], ['避雷针', -.8, -.6], ['人孔', 1.8, -1.6]], { A: 5, B: 5, d: 40, tilt: 56, ...SKY }),
];
const dnF: Storey[] = [
  F(XIA, '墩底', '承台和塔腿根部', 5.5, 14.8, '承台一半在水里，一半埋在岸边的泥里。定居点的人在腿根装了新门，门后是抽水泵和配电间。', [['水泵', -22, -1.6], ['电梯井底', 22, -1.6], ['小码头', -10, 7]], { A: 30, B: 12, d: 92, tilt: 54, cv: .8, n: 800, ...SKY }),
  F(XIA, '下横梁', '桥面底下的横梁', 21, 3.05, '空心梁里原来只有水箱和电缆。第 709 章以后，守桥的人在这里放了铺位和武器柜。', [['水箱', -14, -1.4], ['守桥人的铺位', 0, -1.4], ['武器柜', 13, -1.4]], { A: 23, B: 5, d: 56, tilt: 46, amb: .4 }),
  F(XIA, '箱梁', '箱梁里面', 28.05, 2.65, '低矮的一条通道，水管和电缆从头通到尾。东边引桥塌掉的两跨，管线是从便桥上接过去的。', [['水管', -4.6, -20], ['电缆', 4.6, -20], ['检修车', 0, -12]], { A: 15.6, B: 44, d: 96, tilt: 46, cv: .7, n: 900, amb: .42 }),
  F(XIA, '桥面', '塔下的桥面', 30.9, 9.1, '战争以后丢满了车。第 730 章起清出中间两条道，塔下设了岗，过江的车在这里停下登记。', [['岗亭', 7, 9], ['丢下的车', -9, -20], ['检修门', 18, 0], ['拉索的锚头', -14, -34]], { A: 23, B: 44, d: 108, tilt: 50, cv: .9, n: 1000, ...SKY }),
  F(XIA, '塔腿', '两条塔腿', 40, 84, '两条腿一路往里收，到顶并成一根。左腿里是铁楼梯，右腿里是检修电梯。', [['检修楼梯', -13.6, -1.6], ['电梯井', 13.6, -1.6], ['轿厢', 9, -1.6]], { ...LEG, A: 21, d: 156, eye: 41 }),
  F(XIA, '锚固区', '拉索的锚固区', 124.35, 41.8, '两面墙上各有十八个锚头，有几个是空的，索已经断了。', [['锚头', -2, -1.6], ['检修平台', 0, -1.6], ['空了的锚头', 2, -1.6]], { A: 6.4, B: 4, d: 92, tilt: 74, eye: 20, cv: .7, n: 360, amb: .42 }),
  F(XIA, '机房', '塔顶机房', 166.5, 7.2, '曳引机和航标灯的配电箱。第 855 章起航标灯重新亮了。', [['曳引机', -.4, -1.1], ['配电箱', 1.6, -1.2], ['爬梯', -1.8, -.8]], { A: 4, B: 3.4, d: 22, tilt: 50, amb: .45 }),
  F(XIA, '塔顶', '塔顶', 174, 12, '一根桅杆、一盏红灯。', [['航标灯', 0, 0], ['桅杆', -.6, -.5], ['人孔', 1.2, -1]], { A: 4, B: 4, d: 32, tilt: 56, ...SKY }),
];
const ra = atan2(UP.uz, UP.ux), rb = atan2(DOWN.b[1] - DOWN.a[1], DOWN.b[0] - DOWN.a[0]), on = (x: number, z: number, r: number, s: number): [number, number] => [x + s * cos(r), z + s * sin(r)];
export const SPANU: Old = { id: 'ysbridge', anchor: 'ysh_bridge', at: on(UP.x, UP.z, ra, 250), ground: on(UP.x, UP.z, ra, 250), turn: ra + Math.PI / 2, seed: 331, wreck: .8, title: '跨江大桥', sub: '南塔和塔下的一段桥', A: 34, B: 44, a: 35, b: 45, cut: 0, top: 232, foot: -.35, far: 2.4, side: 4, front: 60, pit: [11, 11], look: { y: 108, d: 330, tilt: 79, heading: 12 }, note: N0 + '南北两塔样子一样，这里剖的是还立得正的南塔。', sees: pick(upF, SEES), floors: upF };
export const SPAND: Old = { id: 'yxbridge', anchor: 'yxs_bridge', at: on(DOWN.a[0], DOWN.a[1], rb, 1104), ground: on(DOWN.a[0], DOWN.a[1], rb, 1200), turn: rb - Math.PI / 2, seed: 337, wreck: .6, live: [T.zone, 1e9], title: '云下跨江大桥', sub: '西塔和塔下的一段桥', A: 30, B: 44, a: 31, b: 45, cut: 0, top: 192, foot: -.35, far: 2.4, side: 4, front: 60, pit: [9, 9], look: { y: 90, d: 275, tilt: 79, heading: -12 }, note: N0 + '第 730 章起通车、第 855 章起亮灯，是按定居点的进度推的。', sees: pick(dnF, SEES), floors: dnF };
export const SPANS = [SPANU, SPAND].map(oldSpec);
