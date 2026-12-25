// 落霞行省地下剖面的几何清单，由 Worker 调用。键是规格的 id。规格见 index.ts。
import { layers } from '../lx/layer.ts';
import { raise, type Draw } from '../raise.ts';
import { b1 } from './h1.ts';
import { b2 } from './h2.ts';
import { b3 } from './h3.ts';
import { S1 } from './s1.ts';
const up = (s: Parameters<typeof raise>[0], parts: Record<string, Draw>, seed: number) => raise(s, parts, seed, { tidy: layers });
export const LBUILD: Record<string, ReturnType<typeof raise>> = { haojiaobao: up(S1, { B1: b1, B2: b2, B3: b3 }, 495) };
