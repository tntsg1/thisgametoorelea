// 珊瑚城动态部分的 Worker 任务：海豚号和对接管会伸缩的一节。构件和地图场地、图鉴剖面是同一套。
import type { Tasks } from '../../../contracts/world.ts';
import { Mesh, buffers } from '../city/mesh.ts';
import { Pen } from '../city/north/kit.ts';
import { armTip } from '../city/sites/shanhu/halls.ts';
import { dolphin } from '../city/sites/shanhu/shell.ts';
import type { Made } from '../rift/tree.ts';
export const shanhuTasks: Tasks = {
  'scenes:shanhu': ({ kind, lod }: { kind: 'sub' | 'arm'; lod: number }): [Made, Transferable[]] => { const t = performance.now(), m = new Mesh(0, 0), p = new Pen(m, undefined, lod, () => 0, 0, 0, 0, 0); if (kind === 'sub') dolphin(p); else armTip(p); m.close(); const r = Math.sqrt(m.reach().r) + 1, geo = m.done(); m.free(); return [{ x: 0, y: 0, z: 0, r, geo, ms: performance.now() - t }, buffers(geo)]; },
};
