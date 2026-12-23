import type { Tasks } from '../../../contracts/world.ts';
import { B } from './geo.ts';
import { MODELS } from './list.ts';
export const tasks: Tasks = {
  'gallery:make': async ({ id }: { id: string }) => { const b = new B(id); await MODELS[id].make(b); const r = b.out(); return [r, r.chunks.flatMap(c => [c.pos.buffer, c.nor.buffer, c.col.buffer, c.aux.buffer, c.idx.buffer]) as ArrayBuffer[]]; },
};
