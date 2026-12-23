// 废城里写到名字的废墟：编号、范围、会变样的章节、怎么建。
import type { Era } from '../north/kit.ts';
import type { P } from '../poly.ts';
import { cinema } from './cinema.ts';
import { hospital } from './hospital.ts';
import { plaza } from './plaza.ts';
import { RUINS } from './polys.ts';
import { ring2 } from './ring2.ts';
import { theatre } from './theatre.ts';
import { thruster } from './thruster.ts';

const at = (id: string): P[] => RUINS.find(s => s.id === id)!.p;
export const ruins: [id: string, poly: P[], changesAt: number[], make: (ch: number, e: Era) => void][] = [
  ['dongqu_theatre', at('dongqu_theatre'), [], theatre], ['dongqu_thruster', at('dongqu_thruster'), [], thruster], ['dongqu_plaza', at('dongqu_plaza'), [290], plaza],
  ['zone5_cinema', at('zone5_cinema'), [], cinema], ['ring2_hospital', at('ring2_hospital'), [642, 643, 660], hospital], ['qq_ring2', at('qq_ring2'), [633, 640, 660], ring2],
];
