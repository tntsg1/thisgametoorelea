// 在 Worker 里生成钢铁之心号的一块。
import type { Tasks } from '../../../contracts/world.ts';
import { hulk, type ShipPart } from '../city/hulk.ts';
import { Mesh, buffers } from '../city/mesh.ts';
export const shipTasks: Tasks = { 'scenes:ship': ([k, q]: [ShipPart, 0 | 1 | 2 | 3]) => { const t = performance.now(), m = new Mesh(0, 0, 0); m.frame(0, 0, 0, 1, 0); hulk(m, k, q); const r = Math.sqrt(m.reach().r) + 1, geo = m.done(); m.free(); return [{ x: 0, y: 0, z: 0, r, geo, ms: performance.now() - t }, buffers(geo)]; } };
