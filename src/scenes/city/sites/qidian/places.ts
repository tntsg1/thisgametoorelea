import type { Place } from '../../kit.ts';
import { fields } from './fields.ts';
import { manor } from './manor.ts';
import { olds } from './old.ts';
import { outside } from './slum.ts';
import { towns } from './town.ts';
import { outs } from './works.ts';
export const places: Place[] = [...fields, ...outside, manor, ...olds, ...towns, ...outs];
