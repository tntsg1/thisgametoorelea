// Worker 入口：汇总各模块的任务表。每个任务都是纯计算，不碰 DOM。
import type { Tasks } from '../../contracts/world.ts';
import { tasks as engine } from '../engine/tasks.ts';
import { tasks as scenes } from '../scenes/tasks.ts';
import { tasks as gallery } from '../gallery/models/tasks.ts';
import { tasks as vaults } from '../vaults/tasks.ts';
const tasks: Tasks = { ...engine, ...scenes, ...vaults, ...gallery };
self.onmessage = async (e: MessageEvent) => {
  const { id, task, payload } = e.data, t0 = performance.now();
  try { const f = tasks[task]; if (!f) throw new Error('没有登记的 Worker 任务 ' + task); const [r, t] = await f(payload); (self as any).postMessage({ id, r, ms: performance.now() - t0 }, t ?? []); }
  catch (err: any) { (self as any).postMessage({ id, error: String(err?.stack ?? err) }); }
};
