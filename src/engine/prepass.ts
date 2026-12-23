// 深度预绘：先把不透明建筑的深度画一遍，正式着色时被挡住的像素直接跳过。
// 楼群层层遮挡，立面着色又贵，不这样做同一个像素要算好几次。
import * as THREE from 'three';
import { CUT_GLSL, customised, LU } from './lighting.ts';

const VS = `out highp vec3 vR;
void main(){
#include <begin_vertex>
#include <project_vertex>
 vR=(mvPosition.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);
 // 往远处推万分之一，正式着色时同一个面不会因为舍入误差被自己挡掉
 gl_Position.z*=.9999;
}`;
const mk = (cut: boolean) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: cut ? `in highp vec3 vR;\n${CUT_GLSL}\nvoid main(){if(cutAway(vR))discard;}` : 'void main(){}', uniforms: LU, colorWrite: false });

/** 某个只写深度的材质会遇到的各种网格：带法线、只有位置、实例化 */
export const probes = (m: THREE.Material): THREE.Object3D[] => { const b = new THREE.BoxGeometry(), p = new THREE.BufferGeometry(); p.setAttribute('position', b.getAttribute('position')); p.setIndex(b.index); return [new THREE.Mesh(b, m), new THREE.Mesh(p, m), new THREE.InstancedMesh(b, m, 1), new THREE.InstancedMesh(p, m, 1)]; };

export class Prepass {
  on = true; /** 上一帧预绘的物体数 */ drawn = 0; readonly mat = mk(false); readonly matCut = mk(true);
  private scene = new THREE.Scene(); private list: THREE.Object3D[] = [];
  constructor() { this.scene.matrixWorldAutoUpdate = false; }
  /** 顶点没有被改动、像素不会镂空的材质才能预绘。改过着色器的材质引擎判断不了，由它自己用 userData.solid 声明 */
  static fits(m: THREE.Material | THREE.Material[], cut: boolean): boolean {
    if (Array.isArray(m) || m.transparent || !m.visible || !m.depthWrite || !m.depthTest || !m.colorWrite || m.alphaTest > 0 || m.alphaHash || m.allowOverride === false || m.polygonOffset || m.side === THREE.BackSide) return false;
    if (cut && m.userData.noCut) return false; return m.userData.solid === true || !customised(m);
  }
  add(o: THREE.Object3D, cam: THREE.Camera, cut: boolean, gate: { ready(m: THREE.Material): boolean }) { if (!o.visible) return; const q = o as THREE.Mesh; if (q.isMesh && !o.children.length && o.layers.test(cam.layers) && !(o as any).isSkinnedMesh && !(o as any).isBatchedMesh && !q.morphTargetInfluences && !o.renderOrder && Prepass.fits(q.material, cut) && gate.ready(q.material as THREE.Material)) this.list.push(o); for (const c of o.children) this.add(c, cam, cut, gate); }
  /** 画完返回 true，此时颜色和深度都已清过，正式绘制不能再清 */
  render(r: THREE.WebGLRenderer, cam: THREE.Camera, cut: boolean): boolean {
    const n = this.drawn = this.list.length; if (!n || !this.on) { this.list.length = 0; return false; }
    this.scene.children = this.list; this.scene.overrideMaterial = cut ? this.matCut : this.mat; r.render(this.scene, cam); this.scene.children = []; this.list.length = 0; return true;
  }
  /** 预编译用。几何体有没有法线，Three.js 会编译成两个程序，所以两种都要；提前上传也用这个材质 */
  probe(): THREE.Object3D[] { return probes(this.mat); }
}
