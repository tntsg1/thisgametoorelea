import type { Tasks } from '../../../contracts/world.ts';
import { B, snap, type Built } from './geo.ts';
import { MODELS } from './list.ts';
/** 建一个模型：几何体，加上喷字贴到表面的位置 */
export const make = async (id: string): Promise<Built> => { const m = MODELS[id], b = new B(id); await m.make(b); const r = b.out(); if (m.marks) r.marks = m.marks.map(q => snap(r, q.at, q.n, q.h)); return r; };
export const tasks: Tasks = {
  'gallery:make': async ({ id }: { id: string }) => { const r = await make(id); return [r, r.chunks.flatMap(c => [c.pos.buffer, c.nor.buffer, c.col.buffer, c.aux.buffer, c.idx.buffer]) as ArrayBuffer[]]; },
};
