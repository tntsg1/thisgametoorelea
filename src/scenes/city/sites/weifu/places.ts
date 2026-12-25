import type { Place } from '../../kit.ts';
import { bases } from './base.ts';
import { civics } from './civic.ts';
import { fields } from './fields.ts';
import { kun } from './kun.ts';
import { towns } from './town.ts';
export const places: Place[] = [kun, ...bases, ...fields, ...civics, ...towns];
