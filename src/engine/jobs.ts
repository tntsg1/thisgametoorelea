// Worker 池与分帧上传队列
import type { Jobs } from '../../contracts/world.ts';
import workerText from 'virtual:worker';
interface Item { id: number; task: string; payload: unknown; pri: number; signal?: AbortSignal; transfer: Transferable[]; ok: (v: any) => void; no: (e: unknown) => void }
export class JobPool implements Jobs {
  private workers: { w: Worker; busy?: Item }[] = []; private queue: Item[] = []; private ups: { fn: () => void; pri: number }[] = []; private n = 0;
  constructor(count: number) {
    const url = URL.createObjectURL(new Blob([workerText], { type: 'text/javascript' }));
    for (let i = 0; i < count; i++) {
      const s: { w: Worker; busy?: Item } = { w: new Worker(url) };
      s.w.onmessage = e => { const it = s.busy!; s.busy = undefined; if (!it.signal?.aborted) e.data.error ? it.no(new Error(e.data.error)) : it.ok(e.data.r); else it.no(new DOMException('已取消', 'AbortError')); this.pump(); };
      s.w.onerror = e => { console.error('Worker 出错', e.message); s.busy?.no(e); s.busy = undefined; this.pump(); }; this.workers.push(s);
    }
  }
  get size() { return this.workers.length; }
  get pending() { return this.queue.length + this.ups.length + this.workers.filter(w => w.busy).length; }
  run<T>(task: string, payload: unknown, o: { priority?: number; signal?: AbortSignal; transfer?: Transferable[] } = {}): Promise<T> {
    return new Promise<T>((ok, no) => { this.queue.push({ id: ++this.n, task, payload, pri: o.priority ?? 0, signal: o.signal, transfer: o.transfer ?? [], ok, no }); this.pump(); });
  }
  /** 在每个 Worker 上各跑一次，用于初始化 */
  all(task: string, payload: unknown): Promise<unknown[]> { return Promise.all(this.workers.map(s => new Promise((ok, no) => { s.busy = { id: ++this.n, task, payload, pri: 1e9, transfer: [], ok, no }; s.w.postMessage({ id: s.busy.id, task, payload }); }))); }
  private pump() {
    for (const s of this.workers) { if (s.busy) continue; let best = -1; for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; if (q.signal?.aborted) { this.queue.splice(i, 1); q.no(new DOMException('已取消', 'AbortError')); if (best > i) best--; continue; } if (best < 0 || q.pri >= this.queue[best].pri) best = i; }
      if (best < 0) return; const it = this.queue.splice(best, 1)[0]; s.busy = it; s.w.postMessage({ id: it.id, task: it.task, payload: it.payload }, it.transfer); }
  }
  upload(fn: () => void, pri = 0) { this.ups.push({ fn, pri }); }
  flush(ms: number) { if (!this.ups.length) return; this.ups.sort((a, b) => b.pri - a.pri); const t = performance.now(); do { try { this.ups.shift()!.fn(); } catch (e) { console.error(e); } } while (this.ups.length && performance.now() - t < ms); }
}
