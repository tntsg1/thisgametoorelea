import type { Place } from '../../kit.ts';
import { camp } from './camp.ts';
import { civics } from './civic.ts';
import { easts } from './east.ts';
import { port } from './port.ts';
import { rack } from './rack.ts';
import { towns } from './town.ts';
import { pit, rocks, war } from './war.ts';
export const places: Place[] = [war, pit, rocks, camp, port, rack, ...civics, ...easts, ...towns];
