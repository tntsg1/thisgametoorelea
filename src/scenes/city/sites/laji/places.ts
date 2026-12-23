// 垃圾城的手工场地。
import type { Place } from '../../kit.ts';
import { gates } from './gates.ts';
import { ring } from './ring.ts';
import { wall } from './wall.ts';
export const places: Place[] = [ring, ...gates, ...wall];
