// 重力井开机那十天（1020 起）：近地轨道的垃圾沿着看不见的井壁坠进南部海域（1020）。几百道火流同时往下掉，隔很远也看得见，像从天上垂下来的一圈帘子。
// 推测：井壁是一只上宽下窄的漏斗，海面上半径十几公里、往上越来越宽；垃圾在七八十公里高处开始发亮，到二十来公里烧光或者暗下去，大块的一直亮到海面，落水处腾起水汽。
import * as THREE from 'three';
import type { Mount, World } from '../../contracts/world.ts';
import { LU } from '../engine/lighting.ts';
import { COMMON } from '../engine/shared.ts';
import { rng } from '../shared/noise.ts';

const N = 640, SPLASH = 26, VS = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aA;attribute vec4 aB;uniform float uT,uPx,uK;varying vec2 vQ;varying vec4 vC;varying highp vec3 eRel;
/* 沿漏斗壁往下：a 0 在最高处，1 到海面 */
vec3 at(float a){float h=98e3*pow(1.-a,1.25),R=aA.y*(1.+1.9*pow(h/98e3,.75)),w=aA.x+aB.z*(1.-a);vec2 p=vec2(cos(w),sin(w))*R;return vec3(p.x,h-dot(p,p)/12742e3,p.y);}
void main(){
 float t=uT*aA.w+aA.z,a=fract(t),big=aB.x;vQ=position.xy;float L=mix(.035,.085,big),b=clamp(a-L*(.5-.5*position.x),0.,1.);
 vec3 P=(modelViewMatrix*vec4(at(b),1.)).xyz,H=(modelViewMatrix*vec4(at(a),1.)).xyz,T0=(modelViewMatrix*vec4(at(max(0.,a-L)),1.)).xyz;
 vec3 d=H-T0,s=cross(d,P);float l=length(s);s=l>1e-3?s/l:vec3(1.,0.,0.);float D=max(-P.z,1.),h=98e3*pow(1.-a,1.25),w=max(mix(20.,60.,big),uPx*D*(1.25+1.1*big));P+=s*position.y*w;
 float burn=smoothstep(92e3,64e3,h)*mix(smoothstep(14e3,34e3,h),1.,step(.72,big));vC=vec4(burn*uK*(2.2+1.2*big)*(1.+.5*sin(uT*(7.+9.*aB.y)+aB.y*40.)*aB.y),big,smoothstep(24e3,70e3,h),aB.y);
 eRel=(P-viewMatrix[3].xyz)*mat3(viewMatrix);gl_Position=burn<=0.?vec4(2.,2.,2.,1.):projectionMatrix*vec4(P,1.);
}`, FS = /* glsl */`
varying vec2 vQ;varying vec4 vC;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){
 float u=vQ.x*.5+.5,e=1.-abs(vQ.y),tail=pow(u,3.2),head=smoothstep(.965,.99,u)*smoothstep(1.,.985,u);float I=(tail*.55+head*5.)*e*e*vC.x;if(I<.0004)discard;
 vec3 up=normalize(eRel+uCam);Sky s=skyAt(vec3(0.),uCU);float day=dot(s.sun*max(0.,s.mu)+s.sky,vec3(.33));
 vec3 hot=mix(vec3(1.,.48,.16),vec3(.72,.95,.85),step(.82,vC.w)*vC.z),c=mix(hot,vec3(1.,.93,.82),clamp(head+tail*tail*.5,0.,1.));
 gl_FragColor=vec4(c*I*(.5+.9*day)*airT(eRel),1.);
}`;

export class Starfall {
  private mesh: THREE.Mesh; private mat: THREE.ShaderMaterial; private mount: Mount; private k = 0;
  constructor(private w: World, site: string, readonly from: number, readonly to: number) {
    const r = rng(1020), A = new Float32Array(N * 4), B = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const a = r() * 6.283, g = r(); A.set([a, 9500 + 9000 * r() ** .7 * (1 + .25 * Math.sin(a * 2 + 1)), r(), 1 / (26 + 30 * r())], i * 4); B.set([g ** 4, r(), (r() - .5) * .5, 0], i * 4); }
    const g = new THREE.InstancedBufferGeometry(), S = 10, P: number[] = [], I: number[] = []; for (let i = 0; i <= S; i++) P.push(i / S * 2 - 1, -1, 0, i / S * 2 - 1, 1, 0); for (let i = 0; i < S; i++) { const k = i * 2; I.push(k, k + 2, k + 3, k, k + 3, k + 1); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = N; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5e4, 0), 9e4);
    this.mat = new THREE.ShaderMaterial({ name: '重力井引下来的垃圾', uniforms: { ...LU, uT: { value: 0 }, uPx: { value: 1e-3 }, uK: { value: 0 } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 13; this.mesh.castShadow = this.mesh.receiveShadow = false; this.k = this.on ? 1 : 0; this.mount = w.mount(this.mesh, site, 0, 0, 0, { radius: 1.1e5, castShadow: false, minPx: 4 }); this.mount.visible = this.k > 0;
  }
  private get on() { return this.w.chapter >= this.from && this.w.chapter < this.to; }
  update(dt: number) { this.k = Math.max(0, Math.min(1, this.k + dt / 2 * (this.on ? 1 : -1))); const v = this.k > 0; this.mount.visible = v; if (!v) return; const u = this.mat.uniforms, c = this.w.camera; u.uT.value = this.w.time % 4096; u.uK.value = this.k; u.uPx.value = 2 * Math.tan(c.fovY / 2) / c.viewH; }
  dispose() { this.mount.dispose(); this.mesh.geometry.dispose(); this.mat.dispose(); }
}
/** 大块落水以后腾起的水汽柱：离井口多远（东、南，米）、高、浓淡 */
export const SPLASHES: [number, number, number, number][] = (() => { const r = rng(1021); return Array.from({ length: SPLASH }, (_, i): [number, number, number, number] => { const a = i / SPLASH * 6.283 + r() * .3, d = 9500 + 9000 * r() ** .7 * (1 + .25 * Math.sin(a * 2 + 1)); return [Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d), Math.round(240 + 420 * r() * r()), .8 + .5 * r()]; }); })();
