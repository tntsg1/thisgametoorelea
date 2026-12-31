// 夜里的灯光照明：把镜头附近的灯俯视着画进一张贴图，所有材质按这张图算自己受到多少灯光（lighting.ts 的 lampE）。
// 灯再多，每个像素也只取两次样。每盏灯自带 32 个方向上被楼挡住的距离，光不会穿墙。
// 贴图三列两行。列：近处（每边 HN 米）、远处（HF 米）、更远（HW 米，用 nightlights.ts 那份灯，一点一盏，不算遮挡）；行：下面存颜色和灯高，上面存灯的方位和距离。都是按强度加权的和，取样时再除回来。
import * as THREE from 'three';
import type { LampSet, LightGroup } from '../../contracts/world.ts';
import { site, type V3 } from '../shared/geo.ts';
import { LMU, LAMP_FAR as HF, LAMP_NEAR as HN, LAMP_S2, LAMP_WIDE as HW } from './lighting.ts';

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const N = 1024, QUAD = new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3);
const VS = /* glsl */`
in vec4 iP,iC;in uvec4 iO0,iO1;uniform float uHalf;/* 只画这一层高度的灯：中心、半高 */uniform vec2 uBand;out vec2 vL,vO;flat out vec4 vI;flat out vec3 vC;flat out uvec4 vA,vB;
void main(){float R=clamp(sqrt(iP.w/.012),6.,60.);vec4 c=modelMatrix*vec4(iP.xyz,1.),p=modelMatrix*vec4(iP.xyz+vec3(position.x*R,0.,position.y*R),1.);vL=position.xy*R;vO=c.xy-p.xy;vI=vec4(iP.w,R,c.z,0.);vC=iC.rgb;vA=iO0;vB=iO1;
 gl_Position=vec4(p.xy/uHalf,0.,1.);if(max(abs(c.x),abs(c.y))>uHalf+R||abs(c.z-uBand.x)>uBand.y)gl_Position=vec4(2.,2.,2.,1.);}`;
const FS = /* glsl */`
precision highp float;precision highp int;uniform float uKind,uW;in vec2 vL,vO;flat in vec4 vI;flat in vec3 vC;flat in uvec4 vA,vB;out vec4 oC;
float wallAt(int i){i&=31;uvec4 q=i<16?vA:vB;return float((q[(i>>2)&3]>>uint((i&3)*8))&255u)*.25;}
void main(){float r2=dot(vL,vL),r=sqrt(r2),x=r/vI.y;if(x>=1.)discard;float a=atan(vL.y,vL.x)*5.09295818+32.,i=floor(a),d=mix(wallAt(int(i)),wallAt(int(i)+1),a-i);
 float w=uW*vI.x*(1.-x*x*x*x)*(1.-x*x*x*x)/(r2+36.)*(1.-smoothstep(d+.35,d+.9+.05*r,r));if(w<1e-5)discard;oC=uKind<.5?vec4(vC*w,w*vI.z):vec4(vO*w,r2*w,w);}`;

/** 更远的一列：聚落的灯，每盏五个数，见 lamps.ts。强度换算成近处的光强；三十米以上的灯照不到地面，不画 */
const WVS = /* glsl */`
in vec2 aL;uniform float uHalf;flat out vec4 vI;flat out vec3 vC;out vec2 vG;
void main(){float J=aL.x<0.?-aL.x*6.:aL.y<5.5?0.:aL.x*2.2,R=clamp(sqrt(J/.012),14.,60.);vec4 c=modelMatrix*vec4(position,1.);vI=vec4(J,R,c.z,0.);vC=aL.y<0.?vec3(.71,.76,.81):vec3(1.,.7,.4);gl_PointSize=R*${N}./uHalf;gl_Position=J>0.?vec4(c.xy/uHalf,0.,1.):vec4(2.,2.,2.,1.);}`;
const WFS = /* glsl */`
precision highp float;uniform float uKind;flat in vec4 vI;flat in vec3 vC;out vec4 oC;
void main(){vec2 d=vec2(gl_PointCoord.x-.5,.5-gl_PointCoord.y)*2.*vI.y;float r2=dot(d,d),x=sqrt(r2)/vI.y;if(x>=1.)discard;float w=vI.x*(1.-x*x*x*x)*(1.-x*x*x*x)/(r2+${LAMP_S2}.);oC=uKind<.5?vec4(vC*w,w*vI.z):vec4(-d*w,r2*w,w);}`;
export interface FarLamps { dispose(): void }
export class LampMap {
  private wide = new THREE.Scene(); private wAt?: V3; private wDirty = true;
  private wMat = new THREE.ShaderMaterial({ name: '灯光照明远', glslVersion: THREE.GLSL3, vertexShader: WVS, fragmentShader: WFS, uniforms: { uHalf: { value: HW }, uKind: { value: 0 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  private rt?: THREE.WebGLRenderTarget; private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private at?: V3; private dirty = true; private free0 = 0; /** 上一次重画花的时间和灯数 */ stat = { lamps: 0, draws: 0 };
  private mat = new THREE.ShaderMaterial({ name: '灯光照明', glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { uHalf: { value: HN }, uKind: { value: 0 }, /** 只在夜里亮的灯：有常亮的灯同时在场时，按夜色深浅画淡 */ uW: { value: 1 }, uBand: { value: new THREE.Vector2(0, 1e9) } }, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  private day = this.mat.clone();
  constructor() { this.scene.matrixWorldAutoUpdate = this.wide.matrixWorldAutoUpdate = false; const U = this.mat.uniforms; this.day.uniforms = { uHalf: U.uHalf, uKind: U.uKind, uBand: U.uBand, uW: { value: 1 } }; }
  /** 编译用的空网格 */
  probe(): THREE.Object3D[] { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(2), 2)); return [this.mesh({ p: new Float32Array(4), c: new Uint8Array(4), o: new Uint32Array(8) }), new THREE.Points(g, this.wMat)]; }
  /** 登记一个聚落的全部灯，几何和 nightlights.ts 的光点共用 */
  far(g: THREE.BufferGeometry, siteKey: string, x: number, y: number, z: number, r: number): FarLamps {
    const f = site(siteKey), o = new THREE.Points(g, this.wMat); o.frustumCulled = false; o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; o.userData = { w: f.toWorld(x, y, z), b: f.basis(x, z), r }; this.wide.add(o); this.wDirty = true; return { dispose: () => { this.wide.remove(o); this.wDirty = true; } };
  }
  private mesh(q: LampSet) {
    const g = new THREE.InstancedBufferGeometry(), o = new THREE.InstancedInterleavedBuffer(q.o, 8); g.setAttribute('position', QUAD); g.setAttribute('iP', new THREE.InstancedBufferAttribute(q.p, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(q.c, 4, true));
    g.setAttribute('iO0', new THREE.InterleavedBufferAttribute(o, 4, 0)); g.setAttribute('iO1', new THREE.InterleavedBufferAttribute(o, 4, 4)); g.instanceCount = q.p.length / 4; const m = new THREE.Mesh(g, q.always ? this.day : this.mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; return m;
  }
  /** 离地 150 米以上的灯按高度分层，每层记 [最低, 最高]。一个位置只存得下一个平均灯高：几百米高的街和地面街道叠在一起时，两边都会算错，所以镜头走到哪一层就只画哪一层 */
  static decks(p: ArrayLike<number>): [number, number][] { const h: number[] = [], o: [number, number][] = []; for (let i = 1; i < p.length; i += 4) if (p[i] > 150) h.push(p[i]); h.sort((a, b) => a - b); for (const y of h) { const e = o[o.length - 1]; if (e && y - e[1] < 30) e[1] = y; else o.push([y, y]); } return o; }
  add(q: LampSet, siteKey: string, x: number, y: number, z: number): LightGroup {
    const f = site(siteKey), m = this.mesh(q), self = this; let r = 0; for (let i = 0; i < q.p.length; i += 4) r = Math.max(r, Math.hypot(q.p[i], q.p[i + 1], q.p[i + 2])); m.userData = { w: f.toWorld(x, y, z), b: f.basis(x, z), r: r + 60, on: false, always: !!q.always, decks: LampMap.decks(q.p) }; this.scene.add(m);
    return { get on() { return m.userData.on; }, set on(v) { if (m.userData.on !== v) { m.userData.on = v; self.dirty = true; } }, move(x, y, z, yaw = 0) { const b = f.basis(x, z), c = Math.cos(yaw), s = Math.sin(yaw), u = m.userData; u.w = f.toWorld(x, y, z); u.b = b.map((v, i) => i < 3 ? v * c - b[i + 6] * s : i > 5 ? b[i - 6] * s + v * c : v); if (u.on) self.dirty = true; }, dispose() { if (m.userData.on) self.dirty = true; self.scene.remove(m); m.geometry.dispose(); } };
  }
  trim() { this.rt?.dispose(); this.rt = undefined; this.at = this.wAt = undefined; LMU.tLmp.value = null; LMU.uLmp.value = LMU.uLw.value = 0; }
  update(r: THREE.WebGLRenderer, cam: V3, fwd: ArrayLike<number>, agl: number, night: number) {
    let some = false, always = false; if (agl < 1500) for (const o of this.scene.children) if (o.userData.on) { if (o.userData.always) always = true; else if (night > .01) some = true; } const near = some || always, W = always ? Math.round(night * 32) / 32 : 1; LMU.uLmp.value = !near ? 0 : always ? 1 : night; if (this.mat.uniforms.uW.value !== W) { this.mat.uniforms.uW.value = W; this.dirty = true; }
    if (near) { // 镜头在不在高处的某一层里
      const u = norm(cam), g = Math.max(0, agl); let c = 0, h = 1e9, lo = 1e9, hi = -1e9; if (agl > 120) for (const o of this.scene.children) { const d = o.userData as { w: V3; on: boolean; r: number; decks: [number, number][] }; if (!d.on || !d.decks.length) continue; const v: V3 = [cam[0] - d.w[0], cam[1] - d.w[1], cam[2] - d.w[2]], y = dot(v, u); if (Math.hypot(v[0] - u[0] * y, v[1] - u[1] * y, v[2] - u[2] * y) > d.r + 100) continue; for (const q of d.decks) if (y > q[0] - 30 && y < q[1] + 45) { lo = Math.min(lo, q[0] - y); hi = Math.max(hi, q[1] - y); } }
      if (hi >= lo) { lo = Math.max(lo, -60) - 30; hi = Math.min(hi, 60) + 30; c = Math.round((g + (lo + hi) / 2) / 8) * 8; h = Math.ceil((hi - lo) / 16) * 8 + 4; }
      const B = this.mat.uniforms.uBand.value as THREE.Vector2; if (Math.abs(B.x - c) > 12 || Math.abs(B.y - h) > 12) { B.set(c, h); this.dirty = true; } }
    // 第三列的中心放在镜头前方的地面上：看出去的那一侧要覆盖得远些
    const u = norm(cam), H = (d: V3) => { const h = dot(d, u); return Math.hypot(d[0] - u[0] * h, d[1] - u[1] * h, d[2] - u[2] * h); }, F: V3 = [fwd[0], fwd[1], fwd[2]], fu = dot(F, u), flat = H(F), ahead = Math.min(2600, agl * flat / Math.max(.05, -fu)), k = flat > .02 ? ahead / flat : 0, gnd = Math.max(0, agl), C: V3 = [0, 1, 2].map(i => cam[i] - u[i] * gnd + (F[i] - u[i] * fu) * k) as V3;
    let wide = false; if (night > .01 && agl < 7000) for (const o of this.wide.children) { const w = o.userData.w; if (Math.hypot(w[0] - C[0], w[1] - C[1], w[2] - C[2]) < HW * 1.42 + o.userData.r) { wide = true; break; } } LMU.uLw.value = wide ? night : 0;
    if (!near && !wide) { if (this.rt && !this.free0) this.free0 = performance.now(); if (this.rt && performance.now() - this.free0 > 2e4) this.trim(); return; } this.free0 = 0;
    // 坐标系的原点放在地面，灯高存成半精度时才有小数
    const frame = (p: V3, M: THREE.Matrix3) => { const e = norm(cross(Math.abs(u[1]) > .999 ? [1, 0, 0] : [0, 1, 0], u)), s = cross(e, u); M.set(e[0], e[1], e[2], s[0], s[1], s[2], u[0], u[1], u[2]); return [...p] as V3; }, sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], by = (M: THREE.Matrix3) => { const m = M.elements; return (v: V3): V3 => [0, 1, 2].map(i => m[i] * v[0] + m[i + 3] * v[1] + m[i + 6] * v[2]) as V3; };
    if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(N * 3, N * 2, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); LMU.tLmp.value = this.rt.texture; this.dirty = this.wDirty = true; }
    let a = false, b = false;
    if (near) { if (!this.at || H(sub(cam, this.at)) > Math.min(110, 14 + agl * .12)) { this.at = frame(sub(cam, [u[0] * gnd, u[1] * gnd, u[2] * gnd]), LMU.uLmpM.value); this.dirty = true; } LMU.uLmpO.value.set(...by(LMU.uLmpM.value)(sub(cam, this.at))); a = this.dirty; this.dirty = false; }
    if (wide) { if (!this.wAt || H(sub(C, this.wAt)) > 700) { this.wAt = frame(C, LMU.uLwM.value); this.wDirty = true; } LMU.uLwO.value.set(...by(LMU.uLwM.value)(sub(cam, this.wAt))); b = this.wDirty; this.wDirty = false; }
    if (!a && !b) return;
    /** 把一组灯摆进贴图坐标系，范围外的不画 */
    const place = (s: THREE.Scene, B: V3, M: THREE.Matrix3, half: number) => { const to = by(M); for (const o of s.children) { const { w, b, on, r: R } = o.userData as { w: V3; b: number[]; on?: boolean; r: number }, t = to(sub(w, B)); if (!(o.visible = on !== false && Math.max(Math.abs(t[0]), Math.abs(t[1])) < half + R)) continue; const X = to([b[0], b[1], b[2]]), Y = to([b[3], b[4], b[5]]), Z = to([b[6], b[7], b[8]]); o.matrixWorld.set(X[0], Y[0], Z[0], t[0], X[1], Y[1], Z[1], t[1], X[2], Y[2], Z[2], t[2], 0, 0, 0, 1); const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry; this.stat.lamps += g.isInstancedBufferGeometry ? g.instanceCount : g.attributes.position.count; } };
    this.stat = { lamps: 0, draws: 0 }; const ac = r.autoClear, U = this.mat.uniforms, V = this.wMat.uniforms, T = this.rt; r.autoClear = false; T.scissorTest = true; r.setClearColor(0, 0);
    const paint = (i: number, s: THREE.Scene) => { for (let j = 0; j < 2; j++) { T.viewport.set(i * N, j * N, N, N); T.scissor.set(i * N, j * N, N, N); r.setRenderTarget(T); r.clear(true, false, false); U.uHalf.value = i ? HF : HN; U.uKind.value = V.uKind.value = j; this.mat.uniformsNeedUpdate = this.day.uniformsNeedUpdate = this.wMat.uniformsNeedUpdate = true; r.render(s, this.cam); this.stat.draws++; } };
    if (a) { place(this.scene, this.at!, LMU.uLmpM.value, HF); paint(0, this.scene); paint(1, this.scene); } if (b) { place(this.wide, this.wAt!, LMU.uLwM.value, HW); paint(2, this.wide); }
    r.autoClear = ac;
  }
}
