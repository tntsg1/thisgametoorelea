import type { Place } from '../../kit.ts';
import { builds } from './build.ts';
import { fields } from './fields.ts';
import { manor } from './manor.ts';
import { olds } from './old.ts';
import { outside } from './slum.ts';
import { towns } from './town.ts';
import { outs } from './works.ts';
/** 后面的画在上面：赵府的草坪要盖住旧城的铺地 */
export const places: Place[] = [...fields, ...outside, ...olds, manor, builds, ...towns, ...outs];
