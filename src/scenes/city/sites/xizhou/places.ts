// 西洲的手工场地，格式同清泉市的 Place。每处按章节生成，通用街坊由 plan.ts 里的 LOTS 让开。
import type { Place } from '../../kit.ts';
import { dam } from './dam.ts';
import { dawn } from './dawn.ts';
export const places: Place[] = [dam, dawn];
