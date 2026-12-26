// 猎鹰城堡内部：每一层由哪个函数画。规格见 ying.spec.ts。
import type { Draw } from '../raise.ts';
import { ground, hall } from './ying1.ts';
import { loft, spireTower } from './ying2.ts';
import { chapel, gatehouse, guests, royal } from './ying3.ts';
export const castle: Record<string, Draw> = { 主塔楼: spireTower, 阁楼: loft, 宫廷: hall, 底层: ground, 王室: royal, 客房: guests, 礼拜堂: chapel, 门楼: gatehouse };
