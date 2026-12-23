// 外围场地的登记处：编号、范围、会变样的章节、怎么建。
import type { Era } from '../north/kit.ts';
import type { P } from '../poly.ts';
import { fun } from './fun.ts';
import { mill } from './mill.ts';
import { ndata } from './ndata.ts';
import { opera } from './opera.ts';
import { OUT } from './polys.ts';
import { gonglu1704 } from './r1704.ts';
import { shibei } from './stele.ts';
import { honghuoche } from './train.ts';
import { chenfeng } from './wind.ts';

const at = (id: string): P[] => OUT.find(s => s.id === id)!.p;
export const out: [id: string, poly: P[], changesAt: number[], make: (ch: number, e: Era) => void][] = [
  ['youleyuan', at('youleyuan'), [201, 213], fun], ['shibei', at('shibei'), [197, 286], shibei], ['chenfeng', at('chenfeng'), [209, 240, 286], chenfeng], ['honghuoche', at('honghuoche'), [209, 286], honghuoche],
  ['gejuyuan', at('gejuyuan'), [200, 300], opera], ['gonglu1704', at('gonglu1704'), [412, 415, 431], gonglu1704], ['famuchang', at('famuchang'), [], mill], ['shuju', at('shuju'), [262, 264, 265, 266], ndata],
];
