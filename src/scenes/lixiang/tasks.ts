// 理想城空中部分的 Worker 任务。
import type { Tasks } from '../../../contracts/world.ts';
import { CRAFTS } from './craft.ts';
import { holo } from './holo.ts';
import { blocks, fleet, routes } from './routes.ts';
import { sheet } from './type.ts';
export const lixiangTasks: Tasks = {
  'scenes:lixiangholo': () => { const q = holo(); return [q, [q.d.buffer as ArrayBuffer]]; },
  /** 航线、车辆和三种飞行器的模型。路线点补成四个数，直接当贴图用 */
  'scenes:lixiangfleet': () => { const F = fleet(routes(blocks())), n = F.path.length / 3, tex = new Float32Array(512 * Math.ceil(n / 512) * 4); for (let i = 0; i < n; i++) { tex[i * 4] = F.path[i * 3]; tex[i * 4 + 1] = F.path[i * 3 + 1]; tex[i * 4 + 2] = F.path[i * 3 + 2]; } const crafts = CRAFTS(); return [{ F: { ...F, tex }, crafts }, [F.path.buffer, F.seats.buffer, tex.buffer, ...crafts.flatMap(c => [c.p.buffer, c.n.buffer, c.c.buffer, c.k.buffer, c.i.buffer])] as ArrayBuffer[]]; },
  'scenes:lixiangtype': () => { const q = sheet(); return [q, [q.buffer as ArrayBuffer]]; },
};
