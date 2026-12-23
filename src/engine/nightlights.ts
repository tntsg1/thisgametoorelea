// 聚落的夜间灯光：几百米到几千公里外，每盏路灯、每栋亮着窗的楼画一个光点。近处的灯杆和窗户由场景自己画，这里在 1.4 公里内淡出。
// 每个点按“照亮地面的一小片”来算：离得近时是地上的一团光，离得远时缩成一两个像素，总光量不变，所以缩放时亮度连续。
import * as THREE from 'three';
import type { Mount, World } from '../../contracts/world.ts';
import { EMIT } from '../shared/style.ts';
import type { Lamps } from './lamps.ts';
import { LU } from './lighting.ts';
import { COMMON } from './shared.ts';

/** 高过这个海拔（米）整片城镇也不到一个像素，不画 */
const TOP = 3e6;
const VS = /* glsl */`
#include <common>
attribute vec2 aL;uniform vec2 uVp;varying vec4 vS;varying vec2 vA;varying highp vec3 eRel;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float D=max(length(mv.xyz),1.),p=2.*uVp.y/projectionMatrix[1][1]*D;vec3 V=mv.xyz/D;float el=max(.12,abs(dot(V,normalize(normalMatrix*vec3(0.,1.,0.))))),I=abs(aL.x);
 float r=aL.y/p,sx=max(r,.75),sy=max(r*el,.75);vS=vec4(clamp(3.6*sx,2.6,110.),sx,sy,0.);
 /* 路灯照亮的是地面，从上往下看最亮；窗户在墙上，从上往下几乎看不到 */
 vA=vec2(min(I*(aL.x<0.?.3+.7*el:1.-.85*el)/(PI*sx*sy*p*p),4.),aL.x<0.?min(I*.10/(PI*.6*p*p),2.5):0.)*smoothstep(450.,1400.,D);
 /* 朝镜头挪一点，免得被粗一级的地面盖住 */ mv.xyz*=1.-min(D*.015,50.)/D;eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_PointSize=vS.x;gl_Position=projectionMatrix*mv;}`;
const FS = /* glsl */`
uniform vec3 uTint;uniform float uOn;varying vec4 vS;varying vec2 vA;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){vec2 d=(gl_PointCoord-.5)*vS.x,e=d/vS.yz;float g=vA.x*exp(-dot(e,e))+vA.y*exp(-dot(d,d)/.6);if(g<1e-6)discard;gl_FragColor=vec4(uTint*g*uOn*nightF(normalize(eRel+uCam))*airT(eRel),1.);}`;

/** 近处：路灯和作业灯在地面上照出的光斑。和远处的光点交替淡入淡出。灯离地高度是半径的一半，光斑按点光源照平地的规律变暗 */
const VP = /* glsl */`
#include <common>
attribute vec3 aP;attribute vec2 aL;varying vec3 vD;varying highp vec3 eRel;
void main(){float D=length((modelViewMatrix*vec4(aP,1.)).xyz),H=aL.y*.5,f=aL.x<0.?1.-smoothstep(450.,1400.,D):0.;if(f<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec4 mv=modelViewMatrix*vec4(aP+vec3(position.x*H*3.,.15-H,position.z*H*3.),1.);vD=vec3(position.xz*3.,-aL.x/(PI*H*H)*f);float d=length(mv.xyz);mv.xyz*=1.-min(d*.012+.08,4.)/d;eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_Position=projectionMatrix*mv;}`;
const FP = /* glsl */`
uniform vec3 uTint;uniform float uOn;varying vec3 vD;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){float q=dot(vD.xy,vD.xy),g=vD.z/((1.+q)*(1.+q))*(1.-smoothstep(4.,9.,q));if(g<1e-6)discard;gl_FragColor=vec4(uTint*g*uOn*nightF(normalize(eRel+uCam))*airT(eRel),1.);}`;
const QUAD = new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]);

export class NightLights {
  /** 灯的总数 */ count = 0; private list: { m: Mount; g: THREE.BufferGeometry; /** 世界坐标，照到云底的亮度 */ glow: THREE.Vector4 }[] = []; private asked = NaN; private busy = false; private dead = false;
  private mat = new THREE.ShaderMaterial({ name: '夜间灯光', uniforms: { ...LU, uOn: { value: 0 }, uTint: { value: new THREE.Vector3(...EMIT.life.map(v => v ** 1.5)) } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  private pool = new THREE.ShaderMaterial({ name: '灯下光斑', uniforms: this.mat.uniforms, vertexShader: VP, fragmentShader: FP, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  constructor(private w: World) {}
  /** 换了时期：重算有人住的地方。旧的画到新的到齐为止；同一时间只算一份，拖动时间轴时不会排成队 */
  private load(ch: number) {
    this.asked = ch; this.busy = true;
    this.w.jobs.run<Lamps[]>('earth:lamps', ch, { priority: 1e4 /* 只有一份，一秒左右；排在楼房后面的话，楼没铺完之前城镇一直是黑的 */ }).then(r => this.w.jobs.upload(() => { this.busy = false; if (this.dead) return; this.clear(); for (const q of r.sort((a, b) => b.data.length - a.data.length)) this.add(q); }, 20)).catch(e => { this.busy = false; console.error('夜间灯光', e); });
  }
  private add(q: Lamps) {
    const g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(q.data, 5), o = new THREE.Points(g, this.mat); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('aL', new THREE.InterleavedBufferAttribute(b, 2, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), q.r); o.frustumCulled = false; o.renderOrder = 9; o.userData.noShadow = true; o.raycast = () => {};
    const pg = new THREE.InstancedBufferGeometry(), ib = new THREE.InstancedInterleavedBuffer(q.data, 5), po = new THREE.Mesh(pg, this.pool); pg.setAttribute('position', new THREE.BufferAttribute(QUAD, 3)); pg.setIndex([0, 1, 2, 0, 2, 3]); pg.setAttribute('aP', new THREE.InterleavedBufferAttribute(ib, 3, 0)); pg.setAttribute('aL', new THREE.InterleavedBufferAttribute(ib, 2, 3)); pg.instanceCount = q.data.length / 5; pg.boundingSphere = g.boundingSphere; po.frustumCulled = false; po.renderOrder = 8; po.userData.noShadow = true; po.raycast = () => {}; g.addEventListener('dispose', () => pg.dispose()); o.add(po);
    let sum = 0; for (let i = 3; i < q.data.length; i += 5) sum += Math.abs(q.data[i]);
    this.list.push({ g, glow: new THREE.Vector4(...this.w.site(q.site).toWorld(q.x, q.y + 1800, q.z), Math.min(2.4e-3, sum * 6e-8)), m: this.w.mount(o, q.site, q.x, q.y, q.z, { radius: q.r, castShadow: false, minPx: 1 }) }); this.count += q.data.length / 5;
  }
  private clear() { for (const { m, g } of this.list) { m.dispose(); g.dispose(); } this.list.length = this.count = 0; }
  /** 每帧调用。白天不算也不画，第一次入夜才生成 */
  update(towns: THREE.Vector4[]) { const { w } = this, on = w.night > .01 && w.camera.alt < TOP; if (on && !this.busy && this.asked !== w.chapter) this.load(w.chapter); this.mat.uniforms.uOn.value = w.night; for (const { m } of this.list) m.visible = on; towns.forEach((t, i) => { const q = this.list[i]; if (q && on) t.copy(q.glow); else t.set(0, 0, 0, 0); }); }
  dispose() { this.dead = true; this.clear(); this.mat.dispose(); this.pool.dispose(); }
}
