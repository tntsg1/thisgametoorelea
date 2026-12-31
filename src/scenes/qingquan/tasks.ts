// 清泉市市中心样板的 Worker 任务。
import type { Tasks } from '../../../contracts/world.ts';
import { fleet } from '../city/sites/qingquan/core/lanes.ts';
import { skyfleet } from '../city/sites/qingquan/new/traffic.ts';
import type { Fleet } from '../lixiang/routes.ts';
import { CRAFTS } from '../lixiang/craft.ts';
const pack = (F: Fleet) => { const crafts = CRAFTS(); return [{ F, crafts }, [F.path.buffer, F.seats.buffer, ...crafts.flatMap(c => [c.p.buffer, c.n.buffer, c.c.buffer, c.k.buffer, c.i.buffer])] as ArrayBuffer[]] as [unknown, ArrayBuffer[]]; };
export const coreTasks: Tasks = {
  /** 新城全城的车流，q 是章节 */
  'scenes:skyfleet': ch => pack(skyfleet(ch as number)),
  /** 外墙车道上的车流，q 是街面海拔 */
  'scenes:corefleet': y => pack(fleet(y as number)),
};
