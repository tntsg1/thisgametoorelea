// 锦川行省地下剖面的几何清单，由 Worker 调用。键是规格的 id。规格见 index.ts。
import { layers } from '../lx/layer.ts';
import { raise, type Draw } from '../raise.ts';
import { b1 } from './g1.ts';
import { b2 } from './g2.ts';
import { b3 } from './g3.ts';
import { b4 } from './g4.ts';
import { S1 } from './s1.ts';
const up = (s: Parameters<typeof raise>[0], parts: Record<string, Draw>, seed: number) => raise(s, parts, seed, { tidy: layers });
export const JBUILD: Record<string, ReturnType<typeof raise>> = { guanjun: up(S1, { B1: b1, B2: b2, B3: b3, B4: b4 }, 561) };
