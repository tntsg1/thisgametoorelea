// 南部海域动态部分的 Worker 任务：海豚号、对接管会伸缩的一节、洋流发电站的叶轮和滚筒。构件和地图场地、图鉴剖面是同一套。
import type { Tasks } from '../../../contracts/world.ts';
import { Mesh, buffers } from '../city/mesh.ts';
import { Pen } from '../city/north/kit.ts';
import { boat } from '../city/sites/haiya1/lib.ts';
import { armTip } from '../city/sites/shanhu/halls.ts';
import { dolphin } from '../city/sites/shanhu/shell.ts';
import { C as Y, buoy, drum, rotor } from '../city/sites/yangliu/parts.ts';
import { FIELD } from '../city/sites/yangliu/plan.ts';
import type { Made } from '../rift/tree.ts';
export const shanhuTasks: Tasks = {
  'scenes:shanhu': ({ kind, lod }: { kind: 'sub' | 'arm' | 'rotor' | 'row' | 'buoy' | 'ship'; lod: number }): [Made, Transferable[]] => { const t = performance.now(), m = new Mesh(0, 0), p = new Pen(m, undefined, lod, () => 0, 0, 0, 0, 0); if (kind === 'sub') dolphin(p); else if (kind === 'arm') armTip(p); else if (kind === 'ship') boat(p, 778, { L: 44, salvage: true, lit: 1 }); else { m.frame(0, 0, 0); if (kind === 'rotor') rotor(m, lod, 31, 0, Y.blade, { wear: .45, green: .2, seed: 5 }); else if (kind === 'buoy') buoy(m, lod); else for (let i = 0; i < FIELD.n; i++) drum(m, lod, Y.drum, { seed: i * 7, wear: .35 + (i * 5 % 7) * .04, green: .1 }, (i - (FIELD.n - 1) / 2) * FIELD.pitch); } m.close(); const r = Math.sqrt(m.reach().r) + 1, geo = m.done(); m.free(); return [{ x: 0, y: 0, z: 0, r, geo, ms: performance.now() - t }, buffers(geo)]; },
};
