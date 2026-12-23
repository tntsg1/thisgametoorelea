// 把网格上传分摊到多帧。Three.js 在网格第一次被画时才上传，镜头一转或者材质刚编译好，几十个区块会挤在同一帧，实测一次 68 MB、花 40–80 毫秒。
// 这里在网格挂上后按每帧限量提前传，不管当前看不看得见。
import * as THREE from 'three';

/** 每帧提前上传的上限（字节），约每兆 1 毫秒 */
export const PER_FRAME = 6 * 1048576;
interface Entry { g: THREE.BufferGeometry; bytes: number; dead: boolean; off: () => void }

export const bytesOf = (g: THREE.BufferGeometry): number => { const seen = new Set<object>(); let n = 0; for (const a of [...Object.values(g.attributes), g.index]) { const s = (a as any)?.isInterleavedBufferAttribute ? (a as THREE.InterleavedBufferAttribute).data : a as THREE.BufferAttribute | null; if (s?.array && !seen.has(s)) { seen.add(s); n += s.array.byteLength; } } return n; };

export class Uploader {
  private queue: Entry[] = []; private seen = new WeakSet<THREE.BufferGeometry>(); /** 本帧新挂上的字节数，由主循环每帧清零 */ fresh = 0; /** 累计提前上传的字节数 */ sent = 0;
  private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(); private rt = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }); private proxies: THREE.Mesh[] = [];
  constructor(private mat: THREE.Material) { this.scene.matrixWorldAutoUpdate = false; }
  /** 还在排队的字节数 */ get waiting() { let n = 0; for (const e of this.queue) n += e.bytes; return n; }
  /** 登记一个物体下面所有还没见过的网格 */
  add(o: THREE.Object3D) {
    o.traverse(c => {
      const g = (c as THREE.Mesh).isMesh ? (c as THREE.Mesh).geometry : undefined; if (!g || this.seen.has(g) || !g.attributes.position) return; this.seen.add(g);
      // 区块可能还没传就被丢弃，这时不能再传，否则显存收不回来
      const e: Entry = { g, bytes: bytesOf(g), dead: false, off: () => g.removeEventListener('dispose', gone) }, gone = () => { e.dead = true; e.off(); this.seen.delete(g); }; g.addEventListener('dispose', gone); this.queue.push(e); this.fresh += e.bytes;
    });
  }
  /** 取出本帧要传的：后挂上的先传，它们下一帧就要显示。至少取一个，否则超过上限的大网格永远传不了 */
  take(budget: number): THREE.BufferGeometry[] { const out: THREE.BufferGeometry[] = []; let n = 0; while (this.queue.length) { const e = this.queue[this.queue.length - 1]; if (e.dead) { this.queue.pop(); continue; } if (out.length && n + e.bytes > budget) break; this.queue.pop(); e.off(); n += e.bytes; out.push(e.g); if (n >= budget) break; } this.sent += n; return out; }
  /** 每帧调用一次：各画三个顶点到 1×1 的目标上，让 Three.js 完成上传 */
  run(r: THREE.WebGLRenderer, budget = PER_FRAME) {
    const gs = this.take(budget); if (!gs.length) return; const old = gs.map(g => ({ ...g.drawRange }));
    while (this.proxies.length < gs.length) { const m = new THREE.Mesh(undefined, this.mat); m.frustumCulled = false; this.proxies.push(m); }
    this.scene.children = gs.map((g, i) => { g.setDrawRange(0, 3); this.proxies[i].geometry = g; return this.proxies[i]; }); const t = r.getRenderTarget(); r.setRenderTarget(this.rt); r.render(this.scene, this.cam); r.setRenderTarget(t);
    gs.forEach((g, i) => { g.setDrawRange(old[i].start, old[i].count); this.proxies[i].geometry = EMPTY; }); this.scene.children = [];
  }
}
const EMPTY = new THREE.BufferGeometry();

/**
 * 着色器预热。程序编译完后第一次使用要和显卡进程同步，每次 6–78 毫秒，所以编译一好就先同步掉，不留到镜头移动时。
 * add 用来提前后台编译模块挂上的自定义着色器，否则要等第一次进入视野。未完成：没有在页面里验证过，index.ts 还没有调用它。
 * 两件事每帧各最多做一个。
 */
export class Warm {
  private done = new WeakSet<object>(); private mats = new WeakSet<THREE.Material>(); private queue: THREE.Mesh[] = [];
  /** 登记物体下面没见过的自定义着色器。内置材质由模块自己安排编译时机，不管 */
  add(o: THREE.Object3D) { o.traverse(c => { const m = c as THREE.Mesh; if (!m.isMesh || !(m.material as THREE.ShaderMaterial).isShaderMaterial || this.mats.has(m.material as THREE.Material)) return; this.mats.add(m.material as THREE.Material); this.queue.push(m); }); }
  step(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, rt: THREE.WebGLRenderTarget) {
    const m = this.queue.shift(); if (m) { const t = r.getRenderTarget(); r.setRenderTarget(rt); const v = m.visible; m.visible = true; r.compile(m, cam, scene); m.visible = v; r.setRenderTarget(t); }
    for (const p of (r.info.programs ?? []) as any[]) if (!this.done.has(p) && p.isReady()) { this.done.add(p); p.getUniforms(); p.getAttributes(); return; }
  }
}
