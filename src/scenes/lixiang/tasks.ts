// 理想城空中部分的 Worker 任务。
import type { Tasks } from '../../../contracts/world.ts';
import { CRAFTS } from './craft.ts';
import { holo } from './holo.ts';
import { cityLines, outline } from './lines.ts';
import { orca, pads } from './orca.ts';
import { LAYERS, PARTS, blocks, fleet, rail, routes, type Rail, type Route } from './routes.ts';
import { sheet } from './type.ts';
export const lixiangTasks: Tasks = {
  'scenes:lixiangholo': () => { const q = holo(); return [q, [q.d.buffer as ArrayBuffer]]; },
  /** 第 k 份航线；k 等于 PARTS 时是列车的轨道 */
  'scenes:lixiangroutes': k => { if (k === PARTS) { const q = rail(blocks()); return [q, [q.p.buffer, q.clock.buffer, q.feet.buffer] as ArrayBuffer[]]; } const q = routes(blocks(), k as number); return [q, q.map(r => r.p.buffer as ArrayBuffer)]; },
  /** 各份航线按 k 排好交进来，最后一份是轨道。配上车辆和模型 */
  'scenes:lixiangfleet': q => { const g = q as Route[][], F = fleet(LAYERS.map((_, k) => g[k % PARTS][Math.floor(k / PARTS)]), g[PARTS] as unknown as Rail), crafts = CRAFTS(); return [{ F, crafts }, [F.path.buffer, F.seats.buffer, ...crafts.flatMap(c => [c.p.buffer, c.n.buffer, c.c.buffer, c.k.buffer, c.i.buffer])] as ArrayBuffer[]]; },
  /** 虎鲸运输机和它能落的停机坪 */
  'scenes:lixiangorca': () => { const c = orca(); return [{ pads: pads(blocks()), craft: c }, [c.p.buffer, c.n.buffer, c.c.buffer, c.k.buffer, c.i.buffer] as ArrayBuffer[]]; },
  /** 端点云里用线画的理想城 */
  'scenes:lixianglines': () => { const q = cityLines(); return [q, [q.t.buffer, q.g.buffer, q.s.buffer, q.h.buffer] as ArrayBuffer[]]; },
  'scenes:lixiangoutline': id => { const q = outline(id as string); return q ? [q, [q.l.buffer, q.h.buffer] as ArrayBuffer[]] : [undefined, []]; },
  'scenes:lixiangtype': () => { const q = sheet(); return [q, [q.buffer as ArrayBuffer]]; },
};
