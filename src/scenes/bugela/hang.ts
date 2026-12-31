// 布格拉底层人的住处和生意：挂在钢铁高楼外面的住舱、天桥上的摊位。都是推测；书里写的是科技很高、日子很苦（768）。
import type { Item } from '../city/kit.ts';

/** 一栋钢铁高楼：中心、高、半长、半宽、种子、朝向（1 或 -1，和 tower() 的 ux 一样） */
export interface Host { x: number; z: number; h: number; a: number; b: number; seed: number; turn: number }
/** 挂在这栋楼外面的住舱 */
export function pods(_q: Host): Item[] { return []; }
/** 天桥上的摊位。参数和 bridge() 完全一样：两端、桥面高、半宽、种子 */
export function stalls(_x0: number, _z0: number, _x1: number, _z1: number, _h: number, _w: number, _seed: number): Item[] { return []; }
