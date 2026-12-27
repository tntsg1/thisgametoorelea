// 佩特拉要塞的城堡、监狱、仙人掌旅馆：每一层由哪个函数画。规格见 pt.spec.ts。
import type { Draw } from '../raise.ts';
import { dungeon, gatehall, throne } from './pt1.ts';
import { feasthall, keeptower, lodging } from './pt2.ts';
import { cells, lobby, rooftop, rooms, wardens } from './pt3.ts';
export const petra: Record<string, Draw> = { 主塔: keeptower, 起居: lodging, 宴会厅: feasthall, 宫廷: throne, 底层: gatehall, 地牢: dungeon }, jail: Record<string, Draw> = { 看守: wardens, 牢房: cells }, hotel: Record<string, Draw> = { 屋顶: rooftop, 客房: rooms, 大堂: lobby };
