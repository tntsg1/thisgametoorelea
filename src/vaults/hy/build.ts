// 海涯行省地下剖面的几何清单，由 Worker 调用。键是规格的 id。规格见 index.ts。
import { layers } from '../lx/layer.ts';
import { raise, type Draw } from '../raise.ts';
import { b1 } from './b20.ts';
import { b2 } from './h20.ts';
import { b3 } from './e20.ts';
import { b4 } from './t20.ts';
import { b5 } from './n20.ts';
import { pharma } from './pharma.ts';
import { b1 as g1 } from './gate182.ts';
import { b2 as w2 } from './ward182.ts';
import { b3 as l3 } from './lab182.ts';
import { b4 as m4 } from './mach182.ts';
import { b5 as v5 } from './vats182.ts';
import { S20 } from './s20.ts';
import { S182 } from './s182.ts';
type Parts = Record<string, Draw>;
const up = (s: Parameters<typeof raise>[0], parts: Parts, seed: number) => raise(s, parts, seed, { tidy: layers });
export const HBUILD: Record<string, ReturnType<typeof raise>> = { 20: up(S20, { B1: b1, B2: b2, B3: b3, B4: b4, B5: b5 }, 20), pharma, 182: up(S182, { B1: g1, B2: w2, B3: l3, B4: m4, B5: v5 }, 182) };
