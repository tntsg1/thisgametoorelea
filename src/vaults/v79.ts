// 79 号避难所：六层的装配。城市在 c79.ts，入口层和空中街区在 e79.ts，研究区、装备库和底层在 f79.ts。
import { bake, type Baked } from './bake.ts';
import { city } from './c79.ts';
import { entry, street } from './e79.ts';
import { armory, basement, research } from './f79.ts';
import { Kit, type Chunk } from './kit.ts';
import { lits } from './spec.ts';
import { LEVELS, S79 } from './s79.ts';
const DRAW: ((k: Kit) => void)[] = [entry, city, street, research, armory, basement];
export function plan(level: number, state = 630): Kit { const k = new Kit('V' + level, 790 + level * 17); k.state = state; k.apart = [...S79.hidden, ...S79.tall, ...S79.apron, ...S79.core]; DRAW[level - 1](k); return k; }
export function build(level: number): { chunks: Chunk[]; baked: Baked[] } { const l = LEVELS[level - 1], rs = S79.regions.filter(r => r.level === level), ks = lits(l).map(s => plan(level, s[1])); return { chunks: ks[0].finish(rs, l.h > 100), baked: ks.flatMap(k => rs.map(r => bake(r, k.lights, k.occ, k.glow))) }; }
