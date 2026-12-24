// 云上市、云下市、永东市的内部：几何清单，由 Worker 调用。键是规格的 id。
import type { Baked } from '../bake.ts';
import type { Chunk } from '../kit.ts';
import { build as hub } from './hub.ts';
export const YBUILD: Record<string, (level: number) => { chunks: Chunk[]; baked: Baked[] }> = { yxhive: hub };
