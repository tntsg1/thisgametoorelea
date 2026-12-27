// 石头村和州界单独画的地方。
import type { Fire } from '../../fx.ts';
import type { Place } from '../../kit.ts';
import { LINE_PLACES, LINE_SMOKE } from './line.ts';
import { VILLAGE_PLACES, VILLAGE_SMOKE } from './village.ts';
export const places: Place[] = [...VILLAGE_PLACES, ...LINE_PLACES];
export const smoke: Fire[] = [...VILLAGE_SMOKE, ...LINE_SMOKE];
