// 雨停以后从云缝里照下来的一束光和一道淡虹（404）。画在后期处理之后，不受云和曝光影响；被山、飞艇挡住的地方按深度让开。
// 虹在太阳正对面、张角约四十二度，所以镜头背对太阳时才看得到。
import * as THREE from 'three';
import type { World } from '../../../contracts/world.ts';
import { OVER, OVER_GLSL } from '../../shared/overlay.ts';
import { U } from '../../engine/shared.ts';

const BVS = /* glsl */`uniform vec3 uSun,uU;varying vec3 vA;varying float vZ;
void main(){vec3 s=normalize(uSun),u=normalize(cross(s,uU)),v=cross(u,s);float r=position.y,a=position.x;vec3 d=-s*cos(r)+(u*cos(a)+v*sin(a))*sin(r);vA=vec3((r-.690)/.075,dot(d,uU),a);vec4 p=viewMatrix*vec4(d*9000.,0.);p.w=1.;vZ=-p.z;gl_Position=projectionMatrix*p;}`, BFS = /* glsl */`uniform float uK;varying vec3 vA;varying float vZ;${OVER_GLSL}
void main(){float x=vA.x;if(x<0.||x>1.)discard;vec3 c=clamp(vec3(1.5-abs(x-.95)*3.6,1.35-abs(x-.58)*3.8,1.4-abs(x-.22)*3.9),0.,1.);float e=smoothstep(0.,.18,x)*smoothstep(1.,.82,x)*smoothstep(-.02,.06,vA.y)*smoothstep(.62,.2,vA.y);gl_FragColor=vec4(c*e*uK*.16*seen(vZ),1.);}`;
const SVS = /* glsl */`uniform vec3 uSun,uO,uU;uniform vec2 uSize;varying vec2 vQ;varying float vZ;
void main(){vec3 s=normalize(uSun),c=uO+s*(position.y*.5+.5)*uSize.y-s*uSize.x*2.2,w=normalize(cross(s,c));vec3 p=c+w*position.x*uSize.x*(1.+.25*(.5-.5*position.y));vQ=vec2(position.x,position.y*.5+.5);vec4 q=viewMatrix*vec4(p,1.);vZ=-q.z;gl_Position=projectionMatrix*q;}`, SFS = /* glsl */`uniform float uK,uT;varying vec2 vQ;varying float vZ;${OVER_GLSL}
void main(){float z=uNear/max(texture2D(tDepth,gl_FragCoord.xy*uPx).r,1e-7),f=clamp((z-vZ)/260.+.55,0.,1.),x=vQ.x,e=pow(max(0.,1.-x*x),1.6),n=.72+.28*sin(x*11.+sin(x*5.+uT*.05)*2.)*sin(x*23.+1.7);gl_FragColor=vec4(vec3(1.,.93,.79)*e*n*f*uK*.30*smoothstep(0.,.10,vQ.y)*smoothstep(1.,.55,vQ.y),1.);}`;
export class After {
  private g = new THREE.Group(); private m: THREE.ShaderMaterial[]; private uO = { value: new THREE.Vector3() }; private uU = { value: new THREE.Vector3(0, 1, 0) }; private kb = { value: 0 }; private ks = { value: 0 }; private uT = { value: 0 };
  constructor(private w: World) {
    const arc = new THREE.PlaneGeometry(Math.PI * 2, .075, 120, 1).translate(Math.PI, .7275, 0), ray = new THREE.PlaneGeometry(2, 2, 24, 8), o = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } as const, b = { uSun: U.uSun, uU: this.uU, ...OVER };
    this.m = [new THREE.ShaderMaterial({ name: '虹', uniforms: { ...b, uK: this.kb }, vertexShader: BVS, fragmentShader: BFS, ...o }), new THREE.ShaderMaterial({ name: '云缝里的光', uniforms: { ...b, uK: this.ks, uO: this.uO, uT: this.uT, uSize: { value: new THREE.Vector2(190, 1500) } }, vertexShader: SVS, fragmentShader: SFS, ...o })];
    for (const [i, q] of [arc, ray].entries()) { const e = new THREE.Mesh(q, this.m[i]); e.frustumCulled = false; e.renderOrder = 2; this.g.add(e); } this.g.visible = false; w.overlay.add(this.g);
  }
  /** at：光照着的地方（世界坐标） */
  update(k: number, T: number, at: readonly number[]) { this.g.visible = k > 0; if (k <= 0) return; const c = this.w.camera.pos; this.uO.value.set(at[0] - c[0], at[1] - c[1], at[2] - c[2]); this.uU.value.set(c[0], c[1], c[2]).normalize(); this.kb.value = Math.max(0, k * 1.6 - .6); this.ks.value = k; this.uT.value = T; }
  dispose() { this.w.overlay.remove(this.g); for (const e of this.g.children as THREE.Mesh[]) e.geometry.dispose(); for (const m of this.m) m.dispose(); }
}
