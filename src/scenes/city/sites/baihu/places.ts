// 白虎城单独画的地方。
import type { Fire } from '../../fx.ts';
import type { Place } from '../../kit.ts';
import { ARMY_PLACES } from './army.ts';
import { EDGE_PLACES } from './edge.ts';
import { MARKET_PLACES, MARKET_SMOKE } from './market.ts';
import { MILL_PLACES, MILL_SMOKE } from './mills.ts';
export const places: Place[] = [...MARKET_PLACES, ...MILL_PLACES, ...ARMY_PLACES, ...EDGE_PLACES];
export const smoke: Fire[] = [...MARKET_SMOKE, ...MILL_SMOKE];
