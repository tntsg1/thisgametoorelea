// 地铁线四处剖面的装配：两座车站在 metro.ts，区间和部落营地在 mcamp.ts，坡道口在 mramp.ts。
import { bake, type Baked } from './bake.ts';
import { Kit, type Chunk } from './kit.ts';
import { camp } from './mcamp.ts';
import { station } from './metro.ts';
import { mouth } from './mramp.ts';
import { M1, M2, M3, M4 } from './smetro.ts';
import { lits, type Spec } from './spec.ts';
const S: Record<string, Spec> = { m1: M1, m2: M2, m3: M3, m4: M4 }, DRAW: Record<string, (k: Kit, level: number) => void> = { m1: (k, l) => station(k, 'm1', l), m2: camp, m3: (k, l) => station(k, 'm3', l), m4: k => mouth(k) };
export function plan(id: string, level: number, state = 630): Kit { const k = new Kit(id + level, 547 + +id[1] * 101 + level * 17); k.state = state; k.apart = [...S[id].hidden, ...S[id].tall, ...S[id].apron, ...S[id].core]; DRAW[id](k, level); return k; }
export const build = (id: string) => (level: number): { chunks: Chunk[]; baked: Baked[] } => { const rs = S[id].regions.filter(r => r.level === level), ks = lits(S[id].levels[level - 1]).map(s => plan(id, level, s[1])); return { chunks: ks[0].finish(rs), baked: ks.flatMap(k => rs.map(r => bake(r, k.lights, k.occ, k.glow))) }; };
