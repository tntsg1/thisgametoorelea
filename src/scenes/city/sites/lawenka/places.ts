import type { Place } from '../../kit.ts';
import { WORK_PLACES } from './works.ts';
import { PORT_PLACES } from './port.ts';
import { TOWN_PLACES } from './town.ts';
export const places: Place[] = [...WORK_PLACES, ...PORT_PLACES, ...TOWN_PLACES];
export { smoke } from './works.ts';
