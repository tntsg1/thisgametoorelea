// 401 号避难所的装配。入口层在 e401.ts，B1、B2 在 l401.ts，B3 在 r401.ts，B4 在 g401.ts。由 Worker 调用。
import { bake, type Baked } from './bake.ts';
import { entrance } from './e401.ts';
import { Kit, type Chunk } from './kit.ts';
import { b1, b2 } from './l401.ts';
import { b4 } from './g401.ts';
import { b3 } from './r401.ts';
import { LEVELS, S401 } from './s401.ts';
import { lits } from './spec.ts';
const DRAW: ((k: Kit) => void)[] = [entrance, b1, b2, b3, b4];
export function plan(level: number, state = 630): Kit { const k = new Kit('W' + level, 4010 + level * 17); k.state = state; k.apart = [...S401.hidden, ...S401.tall, ...S401.apron, ...S401.core]; DRAW[level - 1](k); return k; }
export function build(level: number): { chunks: Chunk[]; baked: Baked[] } { const rs = S401.regions.filter(r => r.level === level), ks = lits(LEVELS[level - 1]).map(s => plan(level, s[1])); return { chunks: ks[0].finish(rs), baked: ks.flatMap(k => rs.map(r => bake(r, k.lights, k.occ, k.glow))) }; }
