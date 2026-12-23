// 夜里的灯光照明：把镜头附近的灯俯视着画进一张贴图，所有材质按这张图算自己受到多少灯光（lighting.ts 的 lampE）。
// 灯再多，每个像素也只取两次样。每盏灯自带 32 个方向上被楼挡住的距离，光不会穿墙。
// 贴图分四格：左半近处（每边 HN 米），右半远处（每边 HF 米）；下半存颜色和灯高，上半存灯的方位和距离。都是按强度加权的和，取样时再除回来。
import * as THREE from 'three';
import type { LampSet, LightGroup } from '../../contracts/world.ts';
import { site, type V3 } from '../shared/geo.ts';
import { LMU, LAMP_FAR as HF, LAMP_NEAR as HN } from './lighting.ts';

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const N = 1024, QUAD = new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3);
const VS = /* glsl */`
in vec4 iP,iC;in uvec4 iO0,iO1;uniform float uHalf;out vec2 vL,vO;flat out vec4 vI;flat out vec3 vC;flat out uvec4 vA,vB;
void main(){float R=clamp(sqrt(iP.w/.012),6.,60.);vec4 c=modelMatrix*vec4(iP.xyz,1.),p=modelMatrix*vec4(iP.xyz+vec3(position.x*R,0.,position.y*R),1.);vL=position.xy*R;vO=c.xy-p.xy;vI=vec4(iP.w,R,c.z,0.);vC=iC.rgb;vA=iO0;vB=iO1;
 gl_Position=vec4(p.xy/uHalf,0.,1.);if(max(abs(c.x),abs(c.y))>uHalf+R)gl_Position=vec4(2.,2.,2.,1.);}`;
const FS = /* glsl */`
precision highp float;precision highp int;uniform float uKind,uW;in vec2 vL,vO;flat in vec4 vI;flat in vec3 vC;flat in uvec4 vA,vB;out vec4 oC;
float wallAt(int i){i&=31;uvec4 q=i<16?vA:vB;return float((q[(i>>2)&3]>>uint((i&3)*8))&255u)*.25;}
void main(){float r2=dot(vL,vL),r=sqrt(r2),x=r/vI.y;if(x>=1.)discard;float a=atan(vL.y,vL.x)*5.09295818+32.,i=floor(a),d=mix(wallAt(int(i)),wallAt(int(i)+1),a-i);
 float w=uW*vI.x*(1.-x*x*x*x)*(1.-x*x*x*x)/(r2+36.)*(1.-smoothstep(d+.35,d+.9+.05*r,r));if(w<1e-5)discard;oC=uKind<.5?vec4(vC*w,w*vI.z):vec4(vO*w,r2*w,w);}`;

export class LampMap {
  private rt?: THREE.WebGLRenderTarget; private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private at?: V3; private dirty = true; private free0 = 0; /** 上一次重画花的时间和灯数 */ stat = { lamps: 0, draws: 0 };
  private mat = new THREE.ShaderMaterial({ name: '灯光照明', glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { uHalf: { value: HN }, uKind: { value: 0 }, /** 只在夜里亮的灯：有常亮的灯同时在场时，按夜色深浅画淡 */ uW: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  private day = this.mat.clone();
  constructor() { this.scene.matrixWorldAutoUpdate = false; const U = this.mat.uniforms; this.day.uniforms = { uHalf: U.uHalf, uKind: U.uKind, uW: { value: 1 } }; }
  /** 编译用的空网格 */
  probe() { return this.mesh({ p: new Float32Array(4), c: new Uint8Array(4), o: new Uint32Array(8) }); }
  private mesh(q: LampSet) {
    const g = new THREE.InstancedBufferGeometry(), o = new THREE.InstancedInterleavedBuffer(q.o, 8); g.setAttribute('position', QUAD); g.setAttribute('iP', new THREE.InstancedBufferAttribute(q.p, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(q.c, 4, true));
    g.setAttribute('iO0', new THREE.InterleavedBufferAttribute(o, 4, 0)); g.setAttribute('iO1', new THREE.InterleavedBufferAttribute(o, 4, 4)); g.instanceCount = q.p.length / 4; const m = new THREE.Mesh(g, q.always ? this.day : this.mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; return m;
  }
  add(q: LampSet, siteKey: string, x: number, y: number, z: number): LightGroup {
    const f = site(siteKey), m = this.mesh(q), self = this; let r = 0; for (let i = 0; i < q.p.length; i += 4) r = Math.max(r, Math.hypot(q.p[i], q.p[i + 1], q.p[i + 2])); m.userData = { w: f.toWorld(x, y, z), b: f.basis(x, z), r: r + 60, on: false, always: !!q.always }; this.scene.add(m);
    return { get on() { return m.userData.on; }, set on(v) { if (m.userData.on !== v) { m.userData.on = v; self.dirty = true; } }, move(x, y, z, yaw = 0) { const b = f.basis(x, z), c = Math.cos(yaw), s = Math.sin(yaw), u = m.userData; u.w = f.toWorld(x, y, z); u.b = b.map((v, i) => i < 3 ? v * c - b[i + 6] * s : i > 5 ? b[i - 6] * s + v * c : v); if (u.on) self.dirty = true; }, dispose() { if (m.userData.on) self.dirty = true; self.scene.remove(m); m.geometry.dispose(); } };
  }
  trim() { this.rt?.dispose(); this.rt = undefined; this.at = undefined; LMU.tLmp.value = null; LMU.uLmp.value = 0; }
  update(r: THREE.WebGLRenderer, cam: V3, agl: number, night: number) {
    let some = false, always = false; if (agl < 1500) for (const o of this.scene.children) if (o.userData.on) { if (o.userData.always) always = true; else if (night > .01) some = true; } const on = some || always, W = always ? Math.round(night * 32) / 32 : 1; LMU.uLmp.value = !on ? 0 : always ? 1 : night; if (this.mat.uniforms.uW.value !== W) { this.mat.uniforms.uW.value = W; this.dirty = true; } if (!on) { if (this.rt && !this.free0) this.free0 = performance.now(); if (this.rt && performance.now() - this.free0 > 2e4) this.trim(); return; } this.free0 = 0;
    const A = this.at, u = norm(cam); let far = !A; if (A) { const d: V3 = [cam[0] - A[0], cam[1] - A[1], cam[2] - A[2]], h = dot(d, u); far = Math.hypot(d[0] - u[0] * h, d[1] - u[1] * h, d[2] - u[2] * h) > Math.min(110, 14 + agl * .12); }
    if (far) { this.at = [...cam]; const e = norm(cross(Math.abs(u[1]) > .999 ? [1, 0, 0] : [0, 1, 0], u)), s = cross(e, u); LMU.uLmpM.value.set(e[0], e[1], e[2], s[0], s[1], s[2], u[0], u[1], u[2]); }
    const B = this.at!, M = LMU.uLmpM.value.elements, to = (v: V3): V3 => [0, 1, 2].map(i => M[i] * v[0] + M[i + 3] * v[1] + M[i + 6] * v[2]) as V3; LMU.uLmpO.value.set(...to([cam[0] - B[0], cam[1] - B[1], cam[2] - B[2]])); if (!far && !this.dirty) return; this.dirty = false;
    if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(N * 2, N * 2, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); LMU.tLmp.value = this.rt.texture; }
    this.stat = { lamps: 0, draws: 0 };
    for (const o of this.scene.children as THREE.Mesh[]) {
      const { w, b, on: v, r: R } = o.userData as { w: V3; b: number[]; on: boolean; r: number }, t = to([w[0] - B[0], w[1] - B[1], w[2] - B[2]]); if (!(o.visible = v && Math.max(Math.abs(t[0]), Math.abs(t[1])) < HF + R)) continue;
      const X = to([b[0], b[1], b[2]]), Y = to([b[3], b[4], b[5]]), Z = to([b[6], b[7], b[8]]); o.matrixWorld.set(X[0], Y[0], Z[0], t[0], X[1], Y[1], Z[1], t[1], X[2], Y[2], Z[2], t[2], 0, 0, 0, 1); this.stat.lamps += (o.geometry as THREE.InstancedBufferGeometry).instanceCount;
    }
    const ac = r.autoClear, U = this.mat.uniforms, T = this.rt; r.autoClear = false; T.scissorTest = false; T.viewport.set(0, 0, N * 2, N * 2); r.setRenderTarget(T); r.setClearColor(0, 0); r.clear(true, false, false); T.scissorTest = true;
    for (let k = 0; k < 4; k++) { const i = k & 1, j = k >> 1; T.viewport.set(i * N, j * N, N, N); T.scissor.set(i * N, j * N, N, N); r.setRenderTarget(T); U.uHalf.value = i ? HF : HN; U.uKind.value = j; this.mat.uniformsNeedUpdate = this.day.uniformsNeedUpdate = true; r.render(this.scene, this.cam); this.stat.draws++; }
    r.autoClear = ac;
  }
}
