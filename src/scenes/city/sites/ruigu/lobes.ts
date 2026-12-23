// 坐标系、范围，和东边山里、西北山头各处手工场地的位置。单位米，原点是瑞谷市中心，x 向东、z 向南。脚本 tools/ruigu/dem.ts 按这份名单取真实高程。
export const SITE = 'll:108.02,32.87';
/** 城区一侧和东边山里一侧各是一个场地，范围不重叠 */
export const CITY_BOX: [number, number, number, number] = [-5320, -6200, 7400, 9600], EAST_BOX: [number, number, number, number] = [7400, -9200, 19400, 7600];
/** 找炮位的范围：以 (14400, 3200) 为中心，在飞艇东南偏东二十多公里（402、407） */
export const GUN_BOX: [number, number, number, number] = [11300, 700, 18300, 6000];
export interface Lobe { id: string; name: string; x: number; z: number; /** 半径（米） */ r: number }
export const LOBES: Lobe[] = [
  { id: 'valley', name: '东部山谷', x: 13500, z: -1000, r: 520 },
  { id: 'blast', name: '爆炸点', x: 13900, z: -5700, r: 420 },
  { id: 'storm', name: '风暴兵团营地', x: 11900, z: -1300, r: 260 },
  { id: 'grave', name: '山顶小坟', x: 13160, z: -1840, r: 120 },
  { id: 'post', name: '决战指挥所', x: 11000, z: 500, r: 160 },
  { id: 'balloon', name: '通讯气球山头', x: -4600, z: -8880, r: 100 },
];
