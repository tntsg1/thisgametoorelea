// 烈马城单独画的地方。
import type { Fire } from '../../fx.ts';
import type { Place } from '../../kit.ts';
import { EDGE_PLACES, EDGE_SMOKE } from './edge.ts';
import { HORSE_PLACES } from './horses.ts';
import { TOWN_PLACES, TOWN_SMOKE } from './town.ts';
export const places: Place[] = [...HORSE_PLACES, ...TOWN_PLACES, ...EDGE_PLACES];
export const smoke: Fire[] = [...TOWN_SMOKE, ...EDGE_SMOKE];
