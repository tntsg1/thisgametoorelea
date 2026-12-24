// 6 号避难所：把各层拼起来并烘焙灯光。
import { bake, type Baked } from './bake.ts';
import { Kit, type Chunk } from './kit.ts';
import { control, council, gate, vote } from './a6.ts';
import { air, food, water } from './c6.ts';
import { archive, works } from './e6.ts';
import { fusion, reservoir } from './n6.ts';
import { S6 } from './s6.ts';
const MAKE: Record<number, (k: Kit) => void> = { 1: gate, 2: vote, 3: council, 4: control, 5: water, 6: air, 7: food, 8: works, 9: archive, 10: fusion, 11: reservoir };
export function plan(level: number): Kit { const k = new Kit('V' + level, 600 + level * 13); k.cell = 80; k.apart = [...S6.hidden, ...S6.core]; MAKE[level]?.(k); return k; }
export function build(level: number, bare = false): { chunks: Chunk[]; baked: Baked[] } { const rs = S6.regions.filter(r => r.level === level), k = plan(level); return { chunks: k.finish(rs), baked: bare ? [] : rs.map(r => bake(r, k.lights, k.occ, k.glow)) }; }
