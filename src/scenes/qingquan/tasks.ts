// 清泉市市中心样板的 Worker 任务。
import type { Tasks } from '../../../contracts/world.ts';
import { fleet } from '../city/sites/qingquan/core/lanes.ts';
import { CRAFTS } from '../lixiang/craft.ts';
export const coreTasks: Tasks = {
  /** 外墙车道上的车流，q 是街面海拔 */
  'scenes:corefleet': y => { const F = fleet(y as number), crafts = CRAFTS(); return [{ F, crafts }, [F.path.buffer, F.seats.buffer, ...crafts.flatMap(c => [c.p.buffer, c.n.buffer, c.c.buffer, c.k.buffer, c.i.buffer])] as ArrayBuffer[]]; },
};
