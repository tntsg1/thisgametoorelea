// 猛犸城单独画的地方。
import type { Place } from '../../kit.ts';
import type { Fire } from '../../fx.ts';
import { CIVIC_PLACES } from './civic.ts';
import { EDGE_PLACES } from './edge.ts';
import { PARISH_PLACES } from './parish.ts';
import { PORT_PLACES } from './port.ts';
import { SLAB_PLACES } from './slabs.ts';
import { SMOKE, WORK_PLACES } from './works.ts';
export const places: Place[] = [...PORT_PLACES, ...PARISH_PLACES, ...CIVIC_PLACES, ...WORK_PLACES, ...EDGE_PLACES, ...SLAB_PLACES];
export const smoke: Fire[] = [...SMOKE];
