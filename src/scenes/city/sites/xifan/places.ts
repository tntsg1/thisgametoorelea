import type { Place } from '../../kit.ts';
import { PORT_PLACES } from './port.ts';
import { TOWN_PLACES } from './town.ts';
import { WORK_PLACES } from './works.ts';
export { SMOKE as smoke } from './works.ts';
/** 街最后画：它们的地面要压在各处场地上面，所以排在前面的先铺 */
export const places: Place[] = [...TOWN_PLACES, ...PORT_PLACES, ...WORK_PLACES];
