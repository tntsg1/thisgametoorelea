// 坐标系和范围。和瑞谷市共用一套坐标（原点是瑞谷市中心，x 向东、z 向南，米），在 x = −5320 处接上。脚本 tools/luoye/dem.ts 按这份名单取真实高程。
export { SITE } from '../ruigu/lobes.ts';
export const BOX: [number, number, number, number] = [-13000, -8200, -5320, 700];
export interface Lobe { id: string; name: string; x: number; z: number; /** 半径（米） */ r: number; /** 高程表的格子 */ step: number }
/** 城区范围以外的小块：落叶岭山顶、城北的水塘、支线尽头的采石场 */
export const LOBES: Lobe[] = [
  { id: 'hill', name: '落叶岭', x: -7640, z: -5160, r: 150, step: 20 },
  { id: 'pond', name: '城北水塘', x: -6570, z: -7120, r: 330, step: 30 },
  { id: 'quarry', name: '采石场', x: -12640, z: -3240, r: 170, step: 25 },
];
