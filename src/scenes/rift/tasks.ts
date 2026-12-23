// 大裂谷的 Worker 任务：按编号生成一个区块。
import type { Tasks } from '../../../contracts/world.ts';
import { find, make } from './tree.ts';
export const riftTasks: Tasks = {
  'scenes:rift': ({ id }: { id: string }) => {
    const n = find(id); if (!n) throw new Error('没有这个区块：' + id); const m = make(n, true), t = new Set<ArrayBuffer>(); for (const g of [m.geo, m.rock, m.sh, m.rs]) if (g) for (const a of Object.values(g)) if (ArrayBuffer.isView(a)) t.add(a.buffer as ArrayBuffer); for (const a of [m.lamps, m.pools]) if (a) t.add(a.buffer as ArrayBuffer); return [m, [...t]];
  },
};
