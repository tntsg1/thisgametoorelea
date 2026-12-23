// 垃圾城的手工场地。
import type { Place } from '../../kit.ts';
import { gates } from './gates.ts';
import { lab } from './lab.ts';
import { ring } from './ring.ts';
import { tips, ways } from './tips.ts';
import { town } from './town.ts';
import { wall } from './wall.ts';
import { works } from './works.ts';
export const places: Place[] = [ring, ...gates, ...wall, ...works, ...town, ...tips, ...ways, lab];
