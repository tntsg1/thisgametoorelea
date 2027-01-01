// 瑞谷市和东边山里的手工场地。每处按章节生成，通用街坊由 plan.ts 里的 LOTS 让开。
import type { Place } from '../../kit.ts';
import { east } from './east.ts';
import { kat } from './kating.ts';
import { library } from './library.ts';
import { mall } from './mall.ts';
import { rail } from './rail.ts';
import { screen } from './screen.ts';
import { ship } from './ship.ts';
import { town } from './town.ts';
import { war } from './war.ts';
export const places: Place[] = [library, mall, ...war, ...ship, ...town, ...kat, ...east, ...rail, ...screen];
