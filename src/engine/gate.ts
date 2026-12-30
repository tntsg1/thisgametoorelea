// 着色器闸门：第一次用到某个着色器时，显卡可能还要编译几秒。Three.js 会让整个页面停下来等，镜头就会顿住。
// 这里改成先不画那个物体（或者用替代材质画），编译好以后再出现，画面从不停下。
import type * as THREE from 'three';
/** 同时编译的上限。一个大着色器编译时要占几百兆内存，全部一起来会把显卡进程撑爆 */
const MAX = 2;
const DONE = 0x91B1, UNIFORMS = 0x8B86, WAIT = Symbol('着色器还没编译好');
/** 还没编译好时用哪个材质顶替，例如剖面版本没好就先画普通版本 */
export const fallback = new WeakMap<THREE.Material, THREE.Material>();
export class Gate {
  /** 只在画主场景时打开；一次性的全屏计算必须等结果，不能跳过 */ on = false; frame = 0; /** 跳过的绘制次数 */ skipped = 0; /** 每个着色器从提交到编译好用了多少毫秒 */ readonly log: { name: string; ms: number }[] = [];
  private ok = new WeakSet<WebGLProgram>(); private gone = new WeakSet<WebGLProgram>(); private asked = new Map<WebGLProgram, { frame: number; t: number; name: string }>(); private now = '';
  constructor(r: THREE.WebGLRenderer) {
    const gl = r.getContext() as WebGL2RenderingContext; if (!gl.getExtension('KHR_parallel_shader_compile')) return; const get = gl.getProgramParameter.bind(gl), info = gl.getProgramInfoLog.bind(gl);
    // 还在等的程序可能先被释放（进图鉴时地图的材质全部丢掉）。不从名单里去掉的话，每帧都会查询一个已删除的程序而报错，还一直占着编译名额
    const del = gl.deleteProgram.bind(gl); gl.deleteProgram = p => { if (p) { this.asked.delete(p); this.gone.add(p); } del(p); };
    const check = (p: WebGLProgram) => { if (!this.on || this.ok.has(p)) return; const a = this.asked.get(p); if (a?.frame === this.frame) throw WAIT; if (get(p, DONE)) { this.ok.add(p); if (a) { this.asked.delete(p); this.log.push({ name: a.name, ms: Math.round(performance.now() - a.t) }); } return; } if (a) a.frame = this.frame; else this.asked.set(p, { frame: this.frame, t: performance.now(), name: this.now }); throw WAIT; };
    // Three.js 取着色器信息之前必定先调用这两个函数之一，此时还没有改动任何绘制状态，中断是安全的
    gl.getProgramParameter = (p: WebGLProgram, k: number) => { if (k === UNIFORMS) check(p); return get(p, k); }; gl.getProgramInfoLog = (p: WebGLProgram) => { check(p); return info(p); };
    const draw = r.renderBufferDirect.bind(r), one = (c: THREE.Camera, s: any, g: THREE.BufferGeometry, m: THREE.Material, o: any, q: any) => { this.now = m.name || o.name || m.type; try { draw(c, s, g, m, o, q); return true; } catch (e) { if (e !== WAIT) throw e; return false; } };
    this.get = get; const props = this.props = (r as any).properties, fresh = (m: THREE.Material) => { const p = props.get(m); return !p.currentProgram || p.__version !== m.version; };
    r.renderBufferDirect = (c, s, g, m, o, q) => { if (!this.on) return draw(c, s, g, m, o, q); this.poll(get); if (!(this.asked.size >= MAX && fresh(m)) && one(c, s, g, m, o, q)) return; /* 只画一次的图（设计图纸）靠它知道这次画漏了，要再画 */ (r as { skips?: number }).skips = ++this.skipped; const f = fallback.get(m); if (f) one(c, s, g, f, o, q); };
  }
  /** 每帧问一次排队的着色器好了没有。物体可能已经不在画面里，不能只等它被画到时才问 */
  private polled = -1; private poll(get: (p: WebGLProgram, k: number) => unknown) { if (this.polled === this.frame) return; this.polled = this.frame; for (const [p, a] of this.asked) if (get(p, DONE)) { this.asked.delete(p); this.ok.add(p); this.log.push({ name: a.name, ms: Math.round(performance.now() - a.t) }); } }
  /** 这个材质现在能直接画。深度预绘用：深度先画了而颜色还不能画，画面上会留下空洞 */
  ready(m: THREE.Material) { if (!this.props) return true; const p = this.props.get(m); return !!p.currentProgram && p.__version === m.version && this.ok.has(p.currentProgram.program); }
  /** 材质现在用的着色器程序；从没画过的没有 */ program(m: THREE.Material): WebGLProgram | undefined { return this.props?.get(m).currentProgram?.program; }
  /** 程序编译好了没有。不支持后台编译的浏览器一律算好了 */ done(p: WebGLProgram): boolean { return !this.props || this.ok.has(p) || this.gone.has(p) || !!this.get!(p, DONE); }
  private get?: (p: WebGLProgram, k: number) => unknown; private props?: { get(m: THREE.Material): any };
  get waiting() { return this.asked.size; }
}
