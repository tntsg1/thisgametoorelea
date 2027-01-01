// 薯条港的手工场地，按先后登记。
import type { Place } from '../../kit.ts';
import { abu } from './abu.ts';
import { bases } from './base.ts';
import { early } from './camp.ts';
import { energy } from './energy.ts';
import { fields } from './fields.ts';
import { resort } from './resort.ts';
import { shade } from './shade.ts';
import { subs } from './subs.ts';
import { root } from './root.ts';
import { shores } from './shore.ts';
import { towns } from './town.ts';
import { works } from './works.ts';
/** 只留范围、不留外轮廓：从很远处看，引擎会把外轮廓涂成一整块水泥色 */
export const places: Place[] = [...early, ...shores, works, ...energy, ...shade, ...subs, ...abu, ...resort, ...bases, ...fields, root, ...towns].map(p => ({ ...p, poly: [] }));
