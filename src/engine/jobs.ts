// Worker 池与分帧上传队列
import type { Jobs } from '../../contracts/world.ts';
import workerText from 'virtual:worker';
interface Item { /** 只能交给前几个 Worker */ few: boolean; id: number; task: string; payload: unknown; pri: number; signal?: AbortSignal; transfer: Transferable[]; ok: (v: any) => void; no: (e: unknown) => void }
/** 城市规划（十几万条建筑记录）在每个用到它的 Worker 里各占约 130 MB，所以只让前几个 Worker 碰它 */
const FEW = 3, HEAVY = /^(scenes|vault):|^earth:lamps$/;
/** 前几个 Worker 里有几个优先做楼房和楼层，不让地块占满：否则地面早就铺好了，楼迟迟不出来 */
const BUILD = 2;
const rank = (q: Item, w: number) => q.pri + (w < BUILD && HEAVY.test(q.task) ? 1000 : 0);
export class JobPool implements Jobs {
  /** 每种任务的次数和 Worker 里的实际耗时，供调试 */ readonly cost: Record<string, { n: number; ms: number }> = {};
  private workers: { w: Worker; busy?: Item }[] = []; private queue: Item[] = []; private ups: { fn: () => void; pri: number }[] = []; private n = 0;
  constructor(count: number) {
    const url = URL.createObjectURL(new Blob([workerText], { type: 'text/javascript' }));
    for (let i = 0; i < count; i++) {
      const s: { w: Worker; busy?: Item } = { w: new Worker(url) };
      s.w.onmessage = e => { const it = s.busy!; s.busy = undefined; const c = this.cost[it.task] ??= { n: 0, ms: 0 }; c.n++; c.ms += e.data.ms ?? 0; if (!it.signal?.aborted) e.data.error ? it.no(new Error(e.data.error)) : it.ok(e.data.r); else it.no(new DOMException('已取消', 'AbortError')); this.pump(); };
      s.w.onerror = e => { console.error('Worker 出错', e.message); s.busy?.no(e); s.busy = undefined; this.pump(); }; this.workers.push(s);
    }
  }
  get size() { return this.workers.length; }
  get pending() { return this.queue.length + this.ups.length + this.workers.filter(w => w.busy).length; }
  run<T>(task: string, payload: unknown, o: { priority?: number; signal?: AbortSignal; transfer?: Transferable[]; few?: boolean } = {}): Promise<T> {
    return new Promise<T>((ok, no) => { this.queue.push({ few: o.few ?? HEAVY.test(task), id: ++this.n, task, payload, pri: o.priority ?? 0, signal: o.signal, transfer: o.transfer ?? [], ok, no }); this.pump(); });
  }
  /** 在每个 Worker 上各跑一次，用于初始化 */
  all(task: string, payload: unknown): Promise<unknown[]> { return Promise.all(this.workers.map(s => new Promise((ok, no) => { s.busy = { few: false, id: ++this.n, task, payload, pri: 1e9, transfer: [], ok, no }; s.w.postMessage({ id: s.busy.id, task, payload }); }))); }
  private pump() {
    // 后面的 Worker 先挑，它们只能做轻活；城市任务留给前几个
    for (let w = this.workers.length - 1; w >= 0; w--) { const s = this.workers[w]; if (s.busy) continue; let best = -1, top = 0;
      for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; if (q.signal?.aborted) { this.queue.splice(i, 1); q.no(new DOMException('已取消', 'AbortError')); if (best > i) best--; continue; } if (q.few && w >= FEW) continue; const p = rank(q, w); if (best < 0 || p >= top) { best = i; top = p; } }
      if (best < 0) continue; const it = this.queue.splice(best, 1)[0]; s.busy = it; s.w.postMessage({ id: it.id, task: it.task, payload: it.payload }, it.transfer); }
  }
  upload(fn: () => void, pri = 0) { this.ups.push({ fn, pri }); }
  /** 执行排队的上传，最多 ms 毫秒；full 返回 true 时提前停下，剩下的留到下一帧 */
  flush(ms: number, full?: () => boolean) { if (!this.ups.length) return; this.ups.sort((a, b) => b.pri - a.pri); const t = performance.now(); do { try { this.ups.shift()!.fn(); } catch (e) { console.error(e); } } while (this.ups.length && performance.now() - t < ms && !full?.()); }
}
