// 永东市空掉的聚居地：平面表。这座楼是聚居地里最大的一座，原来是货运站的办公楼，外形见 scenes/city/sites/yongdong/camp.ts 里的 block(S, 62, -62, …)。
// 原文写到的：第 260 章路过时，地图上标着的幸存者聚居地里一个人也没有。推测的：楼的用途、每间屋子、走得匆忙。
import { lotOf } from '../../scenes/city/sites/yongdong/plan.ts';
import { oldSpec, place, type Cell, type Old } from './plan.ts';
const L = lotOf('camp'), A = 33.7, B = 6.2, hall: [number, number, number, number, ...number[]] = [-A, -1, A, -1, 4, 11.4, 18.8, 26, 33.7, 41, 48.4, 55.8, 63], half: [number, number, number, number, ...number[]] = [-A, 1, A, 1, 4, 11.4, 18.8, 26, 33.7, 41, 48.4, 55.8, 63];
const xs = [-A, -26.2, -18.8, -11.4, -4, 4, 11.4, 18.8, 26.2, A], cross = (skip: number[] = []): [number, number, number, number][] => xs.slice(1, -1).flatMap((x, i): [number, number, number, number][] => [...skip.includes(i) ? [] : [[x, -B, x, -1] as [number, number, number, number]], ...skip.includes(i + 10) ? [] : [[x, 1, x, B] as [number, number, number, number]]]);
const dorm = (names: (string | null)[]): Cell[] => names.flatMap((n, i): Cell[] => n === null ? [] : [[n, n.startsWith('住家') || n === '' ? '住家' : '宿舍', xs[i % 9], i < 9 ? -B : 1, xs[i % 9 + 1], i < 9 ? -1 : B, i % 3 === 0 ? { green: 0 } : { green: .1 }]]);
export const TOWNS: Old = {
  id: 'ydtown', anchor: 'yongdong_towns', at: place(L, 62, -62), turn: L.r, seed: 41, wreck: .42, out: [.6, .58, .52], title: '永东市空掉的聚居地', sub: '三层的旧办公楼，一个人也没有', A, B, cut: 3.4, top: 13.5, look: { y: 5, d: 54, tilt: 56, heading: 16 },
  note: '第 260 章：地图上标着这里有幸存者聚居地，路过的时候一个人也没有，整座永东市已经是黏菌的地盘。这座楼是聚居地里最大的一座，原来是货运站的办公楼，被人改成了宿舍。楼里怎么分、人是怎么走的，书里都没有写，是推测。',
  floors: [
    { tag: '底层', o: { d: 58, tilt: 50 }, name: '登记处、伙房和仓库', y: .2, h: 3.1, bay: 3.6, about: '进门是登记处。饭菜还在桌上，铺子里的货没有搬走，粮袋也还堆着：人走得很急，或者根本没有走成。', doors: [['s', 0, 2, 2.6], ['s', 14.3, 1.4, 2.4], ['n', -17.9, 1.4, 2.4]], walls: [hall, half, ...cross([1, 11, 16, 17])], stairs: [[2.6, -6, 0, 3.4, 1.6, 4]],
      cells: [['登记处', '门厅', -4, 1, 4, B], ['', '值班', -11.4, 1, -4, B], ['货摊', '铺面', -26.2, 1, -11.4, B], ['诊所', '诊室', -A, 1, -26.2, B], ['换东西的地方', '铺面', 4, 1, 11.4, B], ['食堂', '食堂', 11.4, 1, A, B], ['粮仓', '粮仓', -A, -B, -26.2, -1], ['仓库', '仓库', -26.2, -B, -11.4, -1], ['工具间', '工具间', -11.4, -B, -4, -1], ['灶间', '灶间', 11.4, -B, 18.8, -1], ['水泵', '水泵', 4, -B, 11.4, -1], ['卫生间', '卫生间', 18.8, -B, 26.2, -1], ['武器库', '武器库', 26.2, -B, A, -1]] },
    { tag: '二层', o: { d: 58, tilt: 50 }, name: '宿舍和学堂', y: 3.6, h: 2.9, bay: 3.6, holes: [[1.7, -6.1, 3.5, -2]], about: '一间屋子住六到八个人，上下铺，绳子上还晾着衣服。东头两间打通了给孩子上课。', walls: [hall, half, ...cross([17])], stairs: [[-2.6, -6, 0, 3.2, 1.6, 4]], cells: [...dorm(['大宿舍', '', '大宿舍', '', null, '', '大宿舍', '', '大宿舍', '', '大宿舍', '', '大宿舍', '住家', '大宿舍', '', null, null]), ['学堂', '教室', 18.8, 1, A, B]] },
    { tag: '三层', o: { d: 58, tilt: 50 }, name: '管事的人住的一层', y: 6.8, h: 2.9, bay: 3.6, holes: [[-3.5, -6.1, -1.7, -2]], about: '议事的屋子、电台和账本都在这一层。电台没有坏，只是再没有人守着。', walls: [hall, half, ...cross([11])], stairs: [[2.6, -6, 0, 3.2, 1.6, 4]], cells: [['电台', '值班', -A, 1, -26.2, B], ['议事厅', '会议', -26.2, 1, -11.4, B], ...dorm([null, '', '大宿舍', '', null, '', '', '大宿舍', '', null, null, null, null, '', '大宿舍', '', '', '大宿舍']), ['账房', '办公', -A, -B, -26.2, -1], ['歇脚的屋子', '休息', -11.4, 1, -4, B]] },
    { tag: '屋顶', o: { d: 58, tilt: 50 }, name: '屋顶和瞭望', y: 10, h: 3, roof: true, about: '晾衣绳、接雨水的桶和一个朝大门望的哨位。', marks: [['瞭望哨', -28, 2], ['水箱', 14, -2], ['楼梯间', 2.6, -3.4], ['晾衣绳', -10, 1]] },
  ],
}; export const TOWN_SPEC = oldSpec(TOWNS);
