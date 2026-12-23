// 圣盾：平时关着，打仗才展开（447 章，转述）。展开时从谷顶的发射塔往上长出一层半透明的六角格穹顶，罩住整座起源城；关闭时顺着原路退回去。
// 穹顶的形状、高度和发射塔的数目是推测。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { LU } from '../../engine/lighting.ts';
import { COMMON } from '../../engine/shared.ts';
import { EMIT } from '../../shared/style.ts';
import { RIM, SITE } from './plan.ts';

/** 穹顶：中心、三个半径 */
export const DOME = { x: 2560, y: RIM - 60, z: 0, a: 3250, h: 1250, b: 1900 };
const VS = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vD;varying highp vec3 eRel;uniform vec3 uSz;
void main(){vD=position;vec4 mv=modelViewMatrix*vec4(position*uSz,1.);eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_Position=projectionMatrix*mv;}`;
const FS = /* glsl */`
uniform float uOpen,uT;uniform vec3 uTint,uSz,uUpW;varying vec3 vD;varying highp vec3 eRel;
${COMMON}
#include <lighting>
// 六角格：返回到格边的距离和格心编号
vec3 hexa(vec2 p){const vec2 s=vec2(1.,1.7320508);vec4 c=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5;vec4 h=vec4(p-c.xy*s,p-(c.zw+.5)*s);vec4 q=dot(h.xy,h.xy)<dot(h.zw,h.zw)?vec4(h.xy,c.xy):vec4(h.zw,c.zw+9.5);vec2 a=abs(q.xy);return vec3(.5-max(dot(a,s*.5),a.x),q.zw);}
void main(){
 vec3 P=vD*uSz;float y=vD.y;if(y<0.||uOpen<=0.)discard;
 // 展开的前沿：从底边往顶上推进
 float edge=uOpen*1.12-.06,front=edge-y+.012*sin(atan(vD.z,vD.x)*18.);if(front<0.)discard;
 vec2 g=vec2(atan(vD.z,vD.x)*14.,asin(clamp(y,0.,1.))*13.);float px=max(length(dFdx(P)),length(dFdy(P)));vec3 h=hexa(g);float w=max(fwidth(g.x),fwidth(g.y));w=min(w,.5);
 float line=(1.-smoothstep(.012,.022+w,h.x))*mix(1.,.25,smoothstep(.15,.5,w)),cell=h21(h.yz+3.1),pulse=.5+.5*sin(uT*.7+cell*6.283),near=exp(-max(front,0.)*26.);
 vec3 V=-normalize(eRel);vec3 a=dFdx(eRel),b=dFdy(eRel);vec3 N=normalize(cross(a,b));float fr=pow(1.-abs(dot(N,V)),2.6);
 float sweep=smoothstep(.06,.0,abs(fract(y*1.5-uT*.06)-.5)-.0);
 float day=1.-nightF(normalize(eRel+uCam));float k=line*(.10+.16*pulse)+fr*.42+.012+sweep*.05+near*1.3+smoothstep(.05,.0,y)*.5;
 vec3 c=pow(uTint,vec3(1.7))*k*mix(.0021,.62,day); /* 夜里曝光高，亮度按夜空的量级给，否则整片发白 */gl_FragColor=vec4(c*airT(eRel),1.);}`;
export class Shield {
  open = 0; want = false; private mount?: Mount; private mesh?: THREE.Mesh; private mat?: THREE.ShaderMaterial;
  constructor(private w: World) {}
  private make() {
    const g = new THREE.SphereGeometry(1, 96, 28, 0, Math.PI * 2, 0, Math.PI / 2), D = DOME; this.mat = new THREE.ShaderMaterial({ uniforms: { ...LU, uOpen: { value: 0 }, uT: { value: 0 }, uTint: { value: new THREE.Vector3(...EMIT.tech) }, uSz: { value: new THREE.Vector3(D.a, D.h, D.b) }, uUpW: { value: new THREE.Vector3(0, 1, 0) } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 14; this.mesh.castShadow = this.mesh.receiveShadow = false; this.mesh.userData.noShadow = true; this.mount = this.w.mount(this.mesh, SITE, D.x, D.y, D.z, { radius: D.a, castShadow: false, cut: false, minPx: 4 });
  }
  update(dt: number, near: boolean) { const v = this.want && near ? 1 : 0; this.open = Math.max(0, Math.min(1, this.open + dt / 5 * (v ? 1 : -1.6))); if (this.open <= 0) { if (this.mount) this.dispose(); return; } if (!this.mount) this.make(); const e = this.open; this.mat!.uniforms.uOpen.value = e * e * (3 - 2 * e); this.mat!.uniforms.uT.value = this.w.time; }
  dispose() { this.mount?.dispose(); this.mesh?.geometry.dispose(); this.mat?.dispose(); this.mount = this.mesh = this.mat = undefined; this.open = 0; }
}
