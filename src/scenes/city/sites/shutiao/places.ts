// 薯条港的手工场地，按先后登记。
import type { Place } from '../../kit.ts';
import { bases } from './base.ts';
import { early } from './camp.ts';
import { fields } from './fields.ts';
import { shores } from './shore.ts';
import { towns } from './town.ts';
import { works } from './works.ts';
export const places: Place[] = [...early, ...shores, works, ...bases, ...fields, ...towns];
