// 水坝城单独画的地方。
import type { Fire } from '../../fx.ts';
import type { Place } from '../../kit.ts';
import { DAM_PLACES } from './dam.ts';
import { EDGE_PLACES, EDGE_SMOKE } from './edge.ts';
import { TOWN_PLACES, TOWN_SMOKE } from './town.ts';
import { WALL_PLACES } from './wall.ts';
export const places: Place[] = [...DAM_PLACES, ...WALL_PLACES, ...TOWN_PLACES, ...EDGE_PLACES];
export const smoke: Fire[] = [...TOWN_SMOKE, ...EDGE_SMOKE];
