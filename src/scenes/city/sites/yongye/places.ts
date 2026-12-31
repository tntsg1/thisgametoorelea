import type { Place } from '../../kit.ts';
import { ICE_PLACES } from './ice.ts';
import { NORTH_PLACES } from './north.ts';
import { PORT_PLACES } from './port.ts';
import { TOWN_PLACES } from './town.ts';
import { WORK_PLACES } from './works.ts';
export const places: Place[] = [...PORT_PLACES, ...TOWN_PLACES, ...NORTH_PLACES, ...WORK_PLACES, ...ICE_PLACES];
export { smoke } from './works.ts';
