// 北郊手工场地的登记处：编号、范围、会变样的章节、怎么建。
import type { P } from '../poly.ts';
import { camp } from './camp.ts';
import type { Era } from './kit.ts';
import { NORTH } from './polys.ts';

const at = (id: string): P[] => NORTH.find(s => s.id === id)!.p;
export const north: [id: string, poly: P[], changesAt: number[], make: (ch: number, e: Era) => void][] = [
  ['dongliu', at('dongliu'), [206, 228], camp],
];
