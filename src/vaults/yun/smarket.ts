// 云下老城水街的平面表：石拱桥两头的十间临水老房。房子的位置和外观用同一张表（sites/yunxia/plan.ts 的 waterHomes），几何见 market.ts。
import { lotOf } from '../../scenes/city/sites/yunxia/plan.ts';
import { oldSpec, place, type Old } from './plan.ts';
const q = lotOf('market');
/** 局部 x 顺着河，z 横着过河，原点在桥下的河底（海拔 0.5 米）。s、t 是桥在场地里的位置，turn 是河的方向 */
export const STREET = { s: 60, t: 45, turn: -.0948, wl: 1.5, quay: 4.42, base: 5.35, floor: 5.6, up: 8.7, third: 11.75, bank: 9.3, X: 40, Z: 27 };
/** 每间铺子：外观表里的编号、店名、中心、转角、半宽、层数、塌了没有 */
export interface Shop { k: number; name: string; x: number; z: number; r: number; w: number; fl: number; dead?: boolean }
export const SHOPS: Shop[] = [
  { k: 305, name: '客栈', x: -16.5, z: 21.5, r: 0, w: 5.65, fl: 3 }, { k: 313, name: '茶馆', x: 5.2, z: 21.6, r: 0, w: 5.1, fl: 2 }, { k: 323, name: '酒楼', x: 17.3, z: 20.7, r: .02, w: 7.3, fl: 2 }, { k: 333, name: '药铺', x: 29.4, z: 20.9, r: .07, w: 5.65, fl: 2 },
  { k: 291, name: '酒坊', x: -31.8, z: -21.1, r: Math.PI, w: 5.65, fl: 2 }, { k: 301, name: '裁缝铺', x: -19.7, z: -21, r: Math.PI, w: 4, fl: 2 }, { k: 306, name: '杂货铺', x: -10.1, z: -21, r: Math.PI, w: 5.1, fl: 2 }, { k: 312, name: '面馆', x: 9.2, z: -21.2, r: Math.PI, w: 5.65, fl: 2, dead: true }, { k: 322, name: '照相馆', x: 21.3, z: -21.1, r: Math.PI + .07, w: 4, fl: 2 }, { k: 332, name: '船具店', x: 33.4, z: -21.9, r: Math.PI + .07, w: 6.2, fl: 1, dead: true },
];
const at = (f: (s: Shop) => string | undefined): [string, number, number][] => SHOPS.flatMap(s => { const n = f(s); return n ? [[n, s.x, s.z] as [string, number, number]] : []; });
const UP: Record<string, string> = { 客栈: '客房', 茶馆: '楼上雅座', 酒楼: '包间', 药铺: '掌柜的住处', 酒坊: '伙计住处', 裁缝铺: '裁缝的卧房', 杂货铺: '一家人的住处', 照相馆: '摄影棚' };
export const STREETO: Old = {
  id: 'yxmarket', anchor: 'yxs_market', at: place(q, STREET.s, STREET.t), ground: place(q, STREET.s, STREET.t), turn: q.r + STREET.turn, seed: 251, wreck: .6, title: '云下老城水街', sub: '石拱桥两头的十间老铺', A: 40, B: 27, a: 40, b: 27, cut: 20.6, top: 19.5, foot: -.35, side: 1, front: 18, pit: [6, 1.5], look: { y: 6, d: 74, tilt: 52, heading: -12 }, note: '书里没写这条街，铺子、住处和陈设都是推测。只剖开桥头的十间，另外几百间没有做内部。', sees: { 一层: ['河道'], 二层: ['一层', '河道'], 屋顶: ['二层', '一层', '河道'] }, below: { 一层: ['河道'], 二层: ['一层', '河道'], 屋顶: ['二层', '一层', '河道'] },
  floors: [
    { tag: '河道', name: '河道、驳岸和石桥', y: 0, h: 8.5, own: true, about: '河底是淤泥和碎瓦，两条乌篷船半沉在桥边。石桥没有塌，桥缝里长出了树苗。', marks: [['石拱桥', 0, 0], ['乌篷船', -14, 2], ['沉船', 22, -3], ['河埠头', -26, 9], ['驳岸', 30, 9.4], ['临河石板路', -5, 13]], o: { d: 96, tilt: 48, n: 900, cv: .9, sky: 4000, amb: .45 } },
    { tag: '一层', name: '临街铺面', y: 5.6, h: 3.05, own: true, about: '前面是铺子，后面是灶间和天井边的楼梯。门板有的卸了靠在墙边，有的还上着闩。', marks: at(s => s.dead ? `${s.name}（塌了）` : s.name), o: { d: 82, tilt: 40, n: 1000, cv: .7, sky: 9, amb: .66 } },
    { tag: '二层', name: '楼上的住处', y: 8.7, h: 3.0, own: true, about: '住家都在楼上，临河的一面挑出外廊，衣裳晾在栏杆外面。', marks: at(s => s.dead ? undefined : UP[s.name]), o: { d: 82, tilt: 40, n: 1000, cv: .7, sky: 9, amb: .66 } },
    { tag: '屋顶', name: '瓦顶和阁楼', y: 11.75, h: 7.6, own: true, about: '小青瓦铺在椽子上，掉了瓦的地方看得见阁楼里的旧箱子。客栈多一层。', marks: at(s => s.dead ? undefined : s.fl > 2 ? '客栈三楼' : `${s.name}的阁楼`), o: { d: 86, tilt: 46, n: 900, cv: .9, sky: 4000, amb: .5 } },
  ],
};
export const STREETS = [STREETO].map(oldSpec);
