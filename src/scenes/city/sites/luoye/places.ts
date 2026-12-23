// 落叶城的手工场地。每处按章节生成。
import type { Place } from '../../kit.ts';
import { bases } from './base.ts';
import { camps } from './camp.ts';
import { towns } from './town.ts';
export const places: Place[] = [...camps, ...bases, ...towns];
