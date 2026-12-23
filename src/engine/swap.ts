// 给已经在画的材质换一个着色器版本（例如剖面打开时要能挖空）。新版本在后台编译，编译好之前照旧版本画，画面上的东西不会突然消失。
import type * as THREE from 'three';
import type { Gate } from './gate.ts';
/** 同一族材质一起换：淡入淡出的各档写在 userData.kin 里，共用一份程序 */
export const kin = (m: THREE.Material): THREE.Material[] => m.userData.kin ?? [m];
interface Job { o: THREE.Object3D; m: THREE.Material; p?: WebGLProgram }
export class Swap {
  private jobs = new Map<THREE.Material[] | THREE.Material, Job>(); private group = (m: THREE.Material) => (m.userData.kin as THREE.Material[] | undefined) ?? m;
  /** apply 改材质的标记，revert 改回去；compile 只提交编译，不等结果 */
  constructor(private gate: Pick<Gate, 'program' | 'done'>, private compile: (o: THREE.Object3D) => void, private apply: (m: THREE.Material) => void, private revert: (m: THREE.Material) => void) {}
  /** 登记一个要换的材质。o 是正在用它的物体 */
  add(o: THREE.Object3D, m: THREE.Material) { const k = this.group(m); if (!this.jobs.has(k)) this.jobs.set(k, { o, m }); }
  /** 每帧调用 */
  step() {
    for (const [k, j] of this.jobs) {
      if (!j.p) { const old = this.gate.program(j.m); this.apply(j.m); if (old && (j.o as THREE.Mesh).material === j.m) { this.compile(j.o); const p = this.gate.program(j.m); if (p && p !== old && !this.gate.done(p)) { j.p = p; this.revert(j.m); return; /* 一帧最多提交一个 */ } } }
      else if (!this.gate.done(j.p)) continue; else this.apply(j.m);
      for (const m of kin(j.m)) if (m !== j.m) this.apply(m); this.jobs.delete(k);
    }
  }
  clear() { this.jobs.clear(); }
  get waiting() { return this.jobs.size; }
}
