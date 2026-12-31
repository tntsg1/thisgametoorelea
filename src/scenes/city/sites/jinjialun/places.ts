import type { Place } from '../../kit.ts';
import { places as camp } from './camp.ts';
import { places as gov } from './gov.ts';
import { places as klappa } from './klappa.ts';
import { places as marks } from './marks.ts';
import { places as outer } from './outer.ts';
import { places as port } from './port.ts';
import { places as tulip } from './tulip.ts';
export const places: Place[] = [...port, ...tulip, ...gov, ...camp, ...klappa, ...outer, ...marks];
