// 永东市啃食者的 Worker 任务。
import type { Tasks } from '../../../contracts/world.ts';
import { herd } from './herd.ts';
export const yongdongTasks: Tasks = { 'scenes:yongdongherd': () => { const h = herd(); return [h, [h.path.buffer, h.runs.buffer, h.seats.buffer, ...[h.near, h.far].flatMap(s => [s.p.buffer, s.n.buffer, s.c.buffer, s.i.buffer])] as ArrayBuffer[]]; } };
