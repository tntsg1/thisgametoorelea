// 大荒漠的 Worker 任务：废城的一块，或者主缆的一段。
import type { Tasks } from '../../../contracts/world.ts';
import { buffers } from '../city/mesh.ts';
import type { Made } from '../rift/tree.ts';
import { wasteMesh, type WasteReq } from './build.ts';
export const wasteTasks: Tasks = {
  'scenes:waste': (q: WasteReq): [Made | undefined, Transferable[]] => { const t = performance.now(), { m, x, y, z } = wasteMesh(q); if (!m.ni) { m.free(); return [undefined, []]; } const r = Math.sqrt(m.reach().r) + 1, geo = m.done(); m.free(); return [{ x, y, z, r, geo, ms: performance.now() - t }, buffers(geo)]; },
};
