// 聚落的夜间灯光：几百米到几千公里外，每盏路灯、每栋亮着窗的楼画一个光点。近处的灯杆和窗户由场景自己画，这里在 1.4 公里内淡出。
// 每个点按“照亮地面的一小片”来算：离得近时是地上的一团光，离得远时缩成一两个像素，总光量不变，所以缩放时亮度连续。
import * as THREE from 'three';
import type { Mount, World } from '../../contracts/world.ts';
import { EMIT } from '../shared/style.ts';
import type { Lamps } from './lamps.ts';
import { Pass, target } from './gl.ts';
import { LU } from './lighting.ts';
import { COMMON } from './shared.ts';

/** 高过这个海拔（米）整片城镇也不到一个像素，不画 */
const TOP = 3e6;
const VS = /* glsl */`
#include <common>
attribute vec2 aL;uniform vec2 uVp;varying vec4 vS;varying vec2 vA;varying highp vec3 eRel;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float D=max(length(mv.xyz),1.),p=2.*uVp.y/projectionMatrix[1][1]*D;vec3 V=mv.xyz/D;float el=max(.12,abs(dot(V,normalize(normalMatrix*vec3(0.,1.,0.))))),I=abs(aL.x);
 float r=abs(aL.y)*(aL.x<0.?.5:1.)/p /* 路灯的亮斑：离灯脚一个灯高就只剩四分之一 */,sx=max(r,.75),sy=max(r*el,.75);vS=vec4(clamp(3.6*sx,2.6,200.),sx,sy,aL.y<0.?1.:0.);
 /* 路灯照亮的是地面，从上往下看最亮；窗户在墙上，从上往下几乎看不到 */
 vA=vec2(min(I*(aL.x<0.?.3+.7*el:1.-.85*el)/(PI*sx*sy*p*p),4.),aL.x<0.?min(I*.10/(PI*.6*p*p),2.5):0.)*smoothstep(450.,1400.,D);
 /* 朝镜头挪一点，免得被粗一级的地面盖住 */ mv.xyz*=1.-min(D*.015,50.)/D;eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_PointSize=vS.x;gl_Position=projectionMatrix*mv;}`;
const FS = /* glsl */`
uniform vec3 uTint,uCool;uniform float uOn;varying vec4 vS;varying vec2 vA;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){vec2 d=(gl_PointCoord-.5)*vS.x,e=d/vS.yz;float g=vA.x*exp(-dot(e,e))+vA.y*exp(-dot(d,d)/.6);if(vS.x>9.)g*=1.-smoothstep(.3,.5,length(gl_PointCoord-.5));/* 大光斑到图块边缘收干净 */if(g<1e-6)discard;gl_FragColor=vec4(mix(uTint,uCool,vS.w)*g*uOn*nightF(normalize(eRel+uCam))*airT(eRel),1.);}`;

/** 近处：路灯和作业灯真正照亮周围的东西。主画面画完以后，每盏灯画一个盒子，按深度图还原表面的位置和朝向；
 *  表面颜色由已经画好的夜色除以天光和月光得到，所以树是绿的、墙是墙的颜色。和远处的光点交替淡入淡出。灯离地高度是半径的一半，半径记成负数的是冷白灯 */
const VP = /* glsl */`
#include <common>
attribute vec3 aP;attribute vec2 aL;flat varying highp vec3 vL;flat varying vec3 vUp,vI;flat varying highp vec4 vJ;
void main(){vec4 c=modelViewMatrix*vec4(aP,1.);float H=abs(aL.y)*.5,f=aL.x<0.?1.-smoothstep(450.,1400.,length(c.xyz)):0.;if(f<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 vL=c.xyz;vUp=normalize(normalMatrix*vec3(0.,1.,0.));vI=vec3(H,-aL.x/PI*f,aL.y<0.?1.:0.);vJ=vec4(1./projectionMatrix[0][0],1./projectionMatrix[1][1],projectionMatrix[2].xy);
 gl_Position=projectionMatrix*(modelViewMatrix*vec4(aP+vec3(position.x*H*3.,position.y>0.?H*.6:-H*1.5-3.,position.z*H*3.),1.));}`;
const FP = /* glsl */`
uniform vec3 uTint,uCool;uniform float uOn;uniform highp sampler2D tD;uniform highp sampler2D tC;flat varying highp vec3 vL;flat varying vec3 vUp,vI;flat varying highp vec4 vJ;
${COMMON}
#include <lighting>
highp vec3 at(ivec2 i){highp float d=texelFetch(tD,i,0).r;return vec3(((vec2(i)+.5)*uVp*2.-1.+vJ.zw)*vJ.xy,-1.)*(d<=0.?1e7:.15/d);}
void main(){ivec2 I=ivec2(gl_FragCoord.xy);highp vec3 p=at(I),l=vL-p;float H=vI.x,h=dot(l,vUp),d2=dot(l,l),q=(d2-h*h)/(H*H);if(q>9.||h<-.6*H)discard;
 highp vec3 a=at(I+ivec2(1,0)),b=at(I-ivec2(1,0)),c=at(I+ivec2(0,1)),d=at(I-ivec2(0,1));vec3 X=abs(a.z-p.z)<abs(p.z-b.z)?a-p:p-b,Y=abs(c.z-p.z)<abs(p.z-d.z)?c-p:p-d,N=normalize(cross(X,Y));if(dot(N,p)>0.)N=-N;
 /* 直射，加上被照亮的地面反上来的一点光：背着灯的面和树冠内侧不会全黑 */
 vec3 L=l/sqrt(d2);float dn=max(0.,dot(L,vUp)),nl=max(0.,(dot(N,L)+.12)/1.12),g=vI.y/max(d2,.6)*((dn+.05)*nl+.07*(1.-dot(N,vUp)*.5))*(1.-smoothstep(4.,9.,q))*smoothstep(-.6*H,-.1*H,h)*(1.-smoothstep(H*1.1+.5,H*1.5+2.5,h)) /* 灯脚以下（坝面、陡坡）慢慢暗下去 */;if(g<1e-6)discard;
 vec3 rel=p*mat3(viewMatrix);gl_FragColor=vec4(mix(uTint,uCool,vI.z)*g*texelFetch(tC,I,0).rgb*5.*uOn*nightF(normalize(rel+uCam))*airT(rel),0.);}`;
/** 表面颜色：主画面除以那里收到的天光、月光（含月影）。比白纸还亮的是自己发光的窗户和灯头，不再受照 */
const ALB = /* glsl */`
uniform highp sampler2D tD;uniform highp sampler2D tC;uniform mat4 uCamM;uniform vec4 uJ;out vec4 o;
${COMMON}
#include <lighting>
highp vec3 at(ivec2 i){highp float d=texelFetch(tD,i,0).r;return vec3(((vec2(i)+.5)*uVp*2.-1.+uJ.zw)*uJ.xy,-1.)*(d<=0.?1e7:.15/d);}
void main(){ivec2 I=ivec2(gl_FragCoord.xy);highp vec3 p=at(I);if(p.z<-1600.){o=vec4(0.);return;}
 highp vec3 a=at(I+ivec2(1,0)),b=at(I-ivec2(1,0)),c=at(I+ivec2(0,1)),d=at(I-ivec2(0,1));vec3 X=abs(a.z-p.z)<abs(p.z-b.z)?a-p:p-b,Y=abs(c.z-p.z)<abs(p.z-d.z)?c-p:p-d,N=normalize(cross(X,Y));if(dot(N,p)>0.)N=-N;
 vec3 rel=mat3(uCamM)*p,up=normalize(rel+uCam);N=mat3(uCamM)*N;Sky s=skyAt(rel,up);float ns=max(0.,dot(N,uSun)),nm=max(0.,dot(N,uMoon));vec3 E=skyDif(N,up,s,vec3(.16,.15,.13))*aoS(rel);
 if(uKeyMoon>.5)E+=s.moon*nm*keySh(rel,nm)+s.sun*ns;else E+=s.moon*nm+(s.sun.g>0.?s.sun*ns*keySh(rel,ns):vec3(0.));
 vec3 k=texelFetch(tC,I,0).rgb*PI/max(E,vec3(1e-6));float l=lum(k),e=max(0.,l-.5)*2.2;o=vec4(max(k,vec3(.025))*min(1.,.5/max(1e-4,l))/(1.+e*e),1.);}`;
const CUBE = new Float32Array([-1, -1, -1, 1, -1, -1, 1, 1, -1, -1, 1, -1, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1]), FACE = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 6, 2, 3, 7, 6, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5];

export class NightLights {
  /** 灯的总数 */ count = 0; private list: { m: Mount; g: THREE.BufferGeometry; o: THREE.Object3D; near: THREE.Mesh; r: number; /** 世界坐标，照到云底的亮度 */ glow: THREE.Vector4 }[] = []; private asked = NaN; private busy = false; private dead = false;
  private mat = new THREE.ShaderMaterial({ name: '夜间灯光', uniforms: { ...LU, uOn: { value: 0 }, uTint: { value: new THREE.Vector3(...EMIT.life.map(v => v ** 1.5)) }, uCool: { value: new THREE.Vector3(...EMIT.tech.map(v => v ** 1.5 * .7)) } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  private pool = new THREE.ShaderMaterial({ name: '灯光照亮近处', uniforms: { ...this.mat.uniforms, tD: { value: null }, tC: { value: null } }, vertexShader: VP, fragmentShader: FP, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, /* 只加颜色，不动透明度 */ blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  /** 近处的灯单独一遍画，不进主场景 */ private near = new THREE.Scene(); private src: THREE.WebGLRenderTarget | null = null; private out = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); private fb: WebGLFramebuffer | null = null; private last: WebGLTexture | null = null; private albedo = new Pass(ALB, { ...LU, tD: { value: null }, tC: { value: null }, uCamM: { value: new THREE.Matrix4() }, uJ: { value: new THREE.Vector4() } });
  constructor(private w: World) {}
  /** 换了时期：重算有人住的地方。旧的画到新的到齐为止；同一时间只算一份，拖动时间轴时不会排成队 */
  private load(ch: number) {
    this.asked = ch; this.busy = true;
    this.w.jobs.run<Lamps[]>('earth:lamps', ch, { priority: 1e4 /* 只有一份，一秒左右；排在楼房后面的话，楼没铺完之前城镇一直是黑的 */ }).then(r => this.w.jobs.upload(() => { this.busy = false; if (this.dead) return; this.clear(); for (const q of r.sort((a, b) => b.data.length - a.data.length)) this.add(q); }, 20)).catch(e => { this.busy = false; console.error('夜间灯光', e); });
  }
  private add(q: Lamps) {
    const g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(q.data, 5), o = new THREE.Points(g, this.mat); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('aL', new THREE.InterleavedBufferAttribute(b, 2, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), q.r); o.frustumCulled = false; o.renderOrder = 9; o.userData.noShadow = true; o.raycast = () => {};
    const pg = new THREE.InstancedBufferGeometry(), ib = new THREE.InstancedInterleavedBuffer(q.data, 5), po = new THREE.Mesh(pg, this.pool); pg.setAttribute('position', new THREE.BufferAttribute(CUBE, 3)); pg.setIndex(FACE); pg.setAttribute('aP', new THREE.InterleavedBufferAttribute(ib, 3, 0)); pg.setAttribute('aL', new THREE.InterleavedBufferAttribute(ib, 2, 3)); pg.instanceCount = q.data.length / 5; po.frustumCulled = false; po.matrixAutoUpdate = po.matrixWorldAutoUpdate = false; this.near.add(po);
    let sum = 0; for (let i = 3; i < q.data.length; i += 5) sum += Math.abs(q.data[i]);
    this.list.push({ g, o, near: po, r: q.r, glow: new THREE.Vector4(...this.w.site(q.site).toWorld(q.x, q.y + 1800, q.z), Math.min(2.4e-3, sum * 6e-8)), m: this.w.mount(o, q.site, q.x, q.y, q.z, { radius: q.r, castShadow: false, minPx: 1 }) }); this.count += q.data.length / 5;
  }
  private clear() { for (const { m, g, near } of this.list) { m.dispose(); g.dispose(); near.geometry.dispose(); this.near.remove(near); } this.list.length = this.count = 0; }
  /** 主画面画完、叠云之前调用：近处的灯照亮周围。rt 带深度贴图；base 是最高档的尺寸，动态分辨率换档时不重新分配。附近没有灯时什么也不做 */
  light(r: THREE.WebGLRenderer, rt: THREE.WebGLRenderTarget, base: { width: number; height: number }, cam: THREE.PerspectiveCamera, gate: { on: boolean }) {
    let any = false; for (const { m, o, near, r: R } of this.list) { const e = o.matrixWorld.elements; if (near.visible = m.visible && o.visible /* 没显示的场地矩阵不更新 */ && Math.hypot(e[12], e[13], e[14]) < R + 1400) { near.matrixWorld.copy(o.matrixWorld); any = true; } }
    if (!any) { if (this.src && this.w.night <= .01) { this.src.dispose(); this.src = null; } return; }
    this.src ??= target(4, 4, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); const { src, out, near } = this, w = rt.width, h = rt.height; if (src.width !== base.width || src.height !== base.height) src.setSize(base.width, base.height); src.viewport.set(0, 0, w, h); const A = this.albedo.u, P = cam.projectionMatrix.elements; A.tC.value = rt.texture; A.tD.value = rt.depthTexture; A.uCamM.value.copy(cam.matrixWorld); A.uJ.value.set(1 / P[0], 1 / P[5], P[8], P[9]); this.albedo.run(r, src);
    // 只带颜色的帧缓冲，指向主画面的颜色贴图。这样叠加时可以读主画面的深度
    const gl = r.getContext() as WebGL2RenderingContext, t = (r as any).properties.get(rt.texture).__webglTexture as WebGLTexture; if (t !== this.last || out.width !== w || out.height !== h) { this.last = t; this.fb ??= gl.createFramebuffer()!; const old = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, old); out.width = w; out.height = h; out.viewport.set(0, 0, w, h); out.scissor.set(0, 0, w, h); (r as any).setRenderTargetFramebuffer(out, this.fb); }
    const u = this.pool.uniforms; u.tD.value = rt.depthTexture; u.tC.value = src.texture; near.matrixWorldAutoUpdate = false; const on = gate.on, ac = r.autoClear; r.autoClear = false; r.setRenderTarget(out); gate.on = true; r.render(near, cam); gate.on = on; r.autoClear = ac;
  }
  /** 每帧调用。白天不算也不画，第一次入夜才生成 */
  update(towns: THREE.Vector4[]) { const { w } = this, on = w.night > .01 && w.camera.alt < TOP; if (on && !this.busy && this.asked !== w.chapter) this.load(w.chapter); this.mat.uniforms.uOn.value = w.night; for (const { m } of this.list) m.visible = on; towns.forEach((t, i) => { const q = this.list[i]; if (q && on) t.copy(q.glow); else t.set(0, 0, 0, 0); }); }
  dispose() { this.dead = true; this.clear(); this.mat.dispose(); this.pool.dispose(); this.albedo.dispose(); this.src?.dispose(); }
}
