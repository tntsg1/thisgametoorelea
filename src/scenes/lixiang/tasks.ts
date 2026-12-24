// 理想城空中部分的 Worker 任务。
import type { Tasks } from '../../../contracts/world.ts';
import { holo } from './holo.ts';
import { sheet } from './type.ts';
export const lixiangTasks: Tasks = {
  'scenes:lixiangholo': () => { const q = holo(); return [q, [q.d.buffer as ArrayBuffer]]; },
  'scenes:lixiangtype': () => { const q = sheet(); return [q, [q.buffer as ArrayBuffer]]; },
};
