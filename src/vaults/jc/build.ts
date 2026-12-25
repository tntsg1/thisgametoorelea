// 锦川行省地下剖面的几何清单，由 Worker 调用。键是规格的 id。规格见 index.ts。
import { layers } from '../lx/layer.ts';
import { raise, type Draw } from '../raise.ts';
import { b1 as m1 } from './a1.ts';
import { b2 as m2 } from './a2.ts';
import { b1 as c1, b2 as c2 } from './c1.ts';
import { b1 } from './g1.ts';
import { b2 } from './g2.ts';
import { b3 } from './g3.ts';
import { b4 } from './g4.ts';
import { S1 } from './s1.ts';
import { S2 } from './s2.ts';
import { S3 } from './s3.ts';
import { S4 } from './s4.ts';
import { b1 as q1 } from './q1.ts';
import { b2 as q2 } from './q2.ts';
import { b3 as q3 } from './q3.ts';
const up = (s: Parameters<typeof raise>[0], parts: Record<string, Draw>, seed: number) => raise(s, parts, seed, { tidy: layers });
export const JBUILD: Record<string, ReturnType<typeof raise>> = { guanjun: up(S1, { B1: b1, B2: b2, B3: b3, B4: b4 }, 561), bieguan: up(S2, { B1: m1, B2: m2 }, 578), jiaotang: up(S3, { B1: c1, B2: c2 }, 583), qichao: up(S4, { B1: q1, B2: q2, B3: q3 }, 604) };
