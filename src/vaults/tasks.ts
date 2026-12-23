import type { Tasks } from '../../contracts/world.ts';
import { tasks as atlas } from '../atlas/tasks.ts';
import { buffers } from './kit.ts';
import { layers, LAYER_SIZE } from './layers.ts';
import { build } from './v404.ts';
export const tasks: Tasks = {
  ...atlas,
  'vault:404': ({ level }: { level: number }) => { const c = build(level); return [c, buffers(c)]; },
  'vault:tex': async (q: { files: Record<string, ArrayBuffer> }) => { const r = await layers(q.files); return [{ ...r, size: LAYER_SIZE }, [r.colour.buffer, r.detail.buffer]]; },
};
