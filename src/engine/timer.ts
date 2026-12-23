// 显卡分段计时。结果晚几帧到，取平滑值。
import type * as THREE from 'three';
export class GpuTimer {
  readonly ms: Record<string, number> = {}; private gl: WebGL2RenderingContext; private x: any; private q: { n: string; q: WebGLQuery; t: number; l: number; end?: boolean }[] = []; private on = false; private f = 0;
  constructor(r: THREE.WebGLRenderer) { this.gl = r.getContext() as WebGL2RenderingContext; this.x = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); }
  /** 查询显卡要和驱动同步，平时不开；有人读性能数字后开几秒 */ until = 0;
  /** 设成数组后，逐个记下未平滑的样本；ms 里是平滑值，不能用来取百分位 */ log?: { n: string; v: number; t: number }[]; /** 记在样本上的标记，对比测试用 */ tag = 0; /** 画这一帧用的分辨率档 */ level = 0;
  /** 每量完一整帧调用一次：各段耗时，以及画那一帧时的分辨率档 */ onFrame?: (s: Record<string, number>, level: number) => void; private cur: Record<string, number> = {}; get timed() { return !!this.x; }
  begin(n: string) { if (!this.x || performance.now() > this.until) return; this.poll(); if (this.q.length > 40 || this.f++ % 2) return; const q = this.gl.createQuery()!; this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, q); this.q.push({ n: 'gpu_' + n, q, t: this.tag, l: this.level }); this.on = true; }
  next(n: string) { if (!this.on) return; this.gl.endQuery(this.x.TIME_ELAPSED_EXT); const q = this.gl.createQuery()!; this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, q); this.q.push({ n: 'gpu_' + n, q, t: this.tag, l: this.level }); }
  end() { if (!this.on) return; this.gl.endQuery(this.x.TIME_ELAPSED_EXT); this.on = false; this.q[this.q.length - 1].end = true; }
  private poll() { const g = this.gl, bad = g.getParameter(this.x.GPU_DISJOINT_EXT); while (this.q.length && g.getQueryParameter(this.q[0].q, g.QUERY_RESULT_AVAILABLE)) { const { n, q, t, l, end } = this.q.shift()!; if (bad) this.cur = {}; else { const v = g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; this.log?.push({ n, v, t }); this.cur[n] = v; if (end) { this.onFrame?.(this.cur, l); this.cur = {}; } this.ms[n] = this.ms[n] === undefined ? v : this.ms[n] + (v - this.ms[n]) * .1; } g.deleteQuery(q); } }
  get total() { let s = 0; for (const k in this.ms) s += this.ms[k]; return s; }
}
