// 理想城空中部分的 Worker 任务。
import type { Tasks } from '../../../contracts/world.ts';
import { CRAFTS } from './craft.ts';
import { holo } from './holo.ts';
import { LAYERS, PARTS, blocks, fleet, routes, type Route } from './routes.ts';
import { sheet } from './type.ts';
export const lixiangTasks: Tasks = {
  'scenes:lixiangholo': () => { const q = holo(); return [q, [q.d.buffer as ArrayBuffer]]; },
  /** 第 k 份航线 */
  'scenes:lixiangroutes': k => { const q = routes(blocks(), k as number); return [q, q.map(r => r.p.buffer as ArrayBuffer)]; },
  /** 各份航线按 k 排好交进来，配上车辆和三种飞行器的模型 */
  'scenes:lixiangfleet': q => { const g = q as Route[][], F = fleet(LAYERS.map((_, k) => g[k % PARTS][Math.floor(k / PARTS)])), crafts = CRAFTS(); return [{ F, crafts }, [F.path.buffer, F.seats.buffer, ...crafts.flatMap(c => [c.p.buffer, c.n.buffer, c.c.buffer, c.k.buffer, c.i.buffer])] as ArrayBuffer[]]; },
  'scenes:lixiangtype': () => { const q = sheet(); return [q, [q.buffer as ArrayBuffer]]; },
};
