// 深度预绘：先把不透明建筑的深度画一遍，正式着色时被挡住的像素直接跳过。
// 楼群层层遮挡，立面着色又贵，不这样做同一个像素要算好几次。
import * as THREE from 'three';
import { CUT_GLSL, customised, LU } from './lighting.ts';

/** 城市网格里镂空的那种材质（招牌上的字）的编号：预绘时缩成一点，不挡后面的墙。别的网格没有 aA，读出来是 0 */
export const SKIP = { value: -1 };
const VS = `out highp vec3 vR;in vec4 aA;uniform float uSkip;
void main(){
#include <begin_vertex>
#include <project_vertex>
 vR=(mvPosition.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);
 // 往远处推万分之一，正式着色时同一个面不会因为舍入误差被自己挡掉
 gl_Position.z*=.9999;if(abs(aA.y*255.-uSkip)<.5)gl_Position=vec4(2.,2.,2.,1.);
}`;
/** 区块淡入淡出时按像素抖动镂空。各处着色器用的是同一个图案，f 为正是淡入，为负是与之互补的淡出 */
const DITHER = 'uniform float uFadeP;void dither(){float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(uFadeP>0.?ig>=uFadeP:ig<-uFadeP)discard;}';
const mk = (cut: boolean, fade = false) => {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: `${cut ? `in highp vec3 vR;\n${CUT_GLSL}\n` : ''}${fade ? DITHER : ''}void main(){${fade ? 'dither();' : ''}${cut ? 'if(cutAway(vR)||seeAway(vR))discard;' : ''}}`, colorWrite: false }); m.uniforms = { ...LU, uSkip: SKIP, ...(fade ? { uFadeP: { value: 1 } } : {}) };
  if (fade) m.onBeforeRender = (_r, _s, _c, _g, o) => { m.uniforms.uFadeP.value = ((o as THREE.Mesh).material as THREE.Material).userData.fade; m.uniformsNeedUpdate = true; }; return m;
};

/** 某个只写深度的材质会遇到的各种网格：带法线、只有位置、实例化 */
export const probes = (m: THREE.Material): THREE.Object3D[] => { const b = new THREE.BoxGeometry(), p = new THREE.BufferGeometry(); p.setAttribute('position', b.getAttribute('position')); p.setIndex(b.index); return [new THREE.Mesh(b, m), new THREE.Mesh(p, m), new THREE.InstancedMesh(b, m, 1), new THREE.InstancedMesh(p, m, 1)]; };

export class Prepass {
  on = true; /** 上一帧预绘的物体数 */ drawn = 0; readonly mat = mk(false); readonly matCut = mk(true); private matFade = mk(false, true); private matCutFade = mk(true, true);
  private scene = new THREE.Scene(); private list: THREE.Object3D[] = []; private fading: THREE.Object3D[] = [];
  constructor() { this.scene.matrixWorldAutoUpdate = false; }
  /** 顶点没有被改动、像素不会镂空的材质才能预绘。改过着色器的材质引擎判断不了，由它自己用 userData.solid 声明；正在淡入淡出的用 userData.fade 给出程度 */
  static fits(m: THREE.Material | THREE.Material[], cut: boolean): boolean {
    if (Array.isArray(m) || m.transparent || !m.visible || !m.depthWrite || !m.depthTest || !m.colorWrite || m.alphaTest > 0 || m.alphaHash || m.allowOverride === false || m.polygonOffset || m.side === THREE.BackSide) return false;
    if (cut && m.userData.noCut) return false; return m.userData.solid === true || m.userData.fade !== undefined || !customised(m);
  }
  add(o: THREE.Object3D, cam: THREE.Camera, cut: boolean, gate: { ready(m: THREE.Material): boolean }) { if (!o.visible) return; const q = o as THREE.Mesh; if (q.isMesh && !o.children.length && o.layers.test(cam.layers) && !(o as any).isSkinnedMesh && !(o as any).isBatchedMesh && !q.morphTargetInfluences && !o.renderOrder && Prepass.fits(q.material, cut) && gate.ready(q.material as THREE.Material)) ((q.material as THREE.Material).userData.fade === undefined ? this.list : this.fading).push(o); for (const c of o.children) this.add(c, cam, cut, gate); }
  /** 画完返回 true，此时颜色和深度都已清过，正式绘制不能再清 */
  render(r: THREE.WebGLRenderer, cam: THREE.Camera, cut: boolean): boolean {
    const { list, fading } = this, n = this.drawn = list.length + fading.length; if (!n || !this.on) { list.length = fading.length = 0; return false; }
    this.scene.children = list; this.scene.overrideMaterial = cut ? this.matCut : this.mat; r.render(this.scene, cam); // 没有完整的区块时也要走一遍，由它清屏
    if (fading.length) { const ac = r.autoClear; r.autoClear = false; this.scene.children = fading; this.scene.overrideMaterial = cut ? this.matCutFade : this.matFade; r.render(this.scene, cam); r.autoClear = ac; } this.scene.children = []; list.length = fading.length = 0; return true;
  }
  /** 预编译用。几何体有没有法线，Three.js 会编译成两个程序，所以两种都要；提前上传也用这个材质 */
  probe(): THREE.Object3D[] { return [...probes(this.mat), ...probes(this.matFade)]; }
}
