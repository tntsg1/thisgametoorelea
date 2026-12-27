// 里德布尔县单独画的地方。
import type { Fire } from '../../fx.ts';
import type { Place } from '../../kit.ts';
import { RAIL_PLACES } from './rail.ts';
import { TOWN_PLACES, TOWN_SMOKE } from './town.ts';
import { VILLAGES, VILLAGE_SMOKE } from './village.ts';
import { WAR_PLACES, WAR_SMOKE } from './war.ts';
export const places: Place[] = [...TOWN_PLACES, ...VILLAGES, ...RAIL_PLACES, ...WAR_PLACES];
export const smoke: Fire[] = [...TOWN_SMOKE, ...VILLAGE_SMOKE, ...WAR_SMOKE];
