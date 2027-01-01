// 落叶城的手工场地。每处按章节生成。
import type { Place } from '../../kit.ts';
import { bases } from './base.ts';
import { flyways } from './hub.ts';
import { camps } from './camp.ts';
import { rails } from './lines.ts';
import { farms } from './fields.ts';
import { outers } from './outer.ts';
import { stations } from './station.ts';
import { towns } from './town.ts';
import { wrecks } from './wrecks.ts';
export const places: Place[] = [...camps, ...bases, ...towns, ...stations, ...flyways, ...rails, ...outers, ...farms, ...wrecks];
