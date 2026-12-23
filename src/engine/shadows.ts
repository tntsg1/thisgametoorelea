// 级联阴影：六级放进一张深度图集，近级每帧更新，远级分帧更新。覆盖范围随镜头高度变化，从几十米到上千公里都有影子。
import * as THREE from 'three';
import type { V3 } from '../shared/geo.ts';
import { cross, dot, len, norm, sub } from '../shared/vec.ts';
export const CASC = 6;
export const SU = { tShadow: { value: null as THREE.Texture | null }, uShM: { value: Array.from({ length: CASC }, () => new THREE.Matrix4()) }, uShR: { value: Array.from({ length: CASC }, () => new THREE.Vector4()) }, uShOn: { value: 0 }, uShT: { value: new THREE.Vector3(1, 1, 0) } };
export const SHADOW_GLSL = /* glsl */`
uniform highp sampler2DShadow tShadow;uniform mat4 uShM[${CASC}];uniform vec4 uShR[${CASC}];uniform float uShOn;uniform vec3 uShT;
float shTap(vec3 c,int i){vec2 q=vec2(float(i%3),float(i/3));c.xy=(clamp(c.xy,uShT.x*2.,1.-uShT.x*2.)+q)/vec2(3.,2.);return texture(tShadow,c);}
float shCasc(int i,vec3 rel,vec3 N,float nl,float rot){vec4 R=uShR[i];vec3 p=rel+N*R.y*(1.2+2.2*(1.-nl));vec3 c=(uShM[i]*vec4(p,1.)).xyz;float s=0.,t=uShT.x*R.z;mat2 m=mat2(cos(rot),sin(rot),-sin(rot),cos(rot));
 const vec2 K[4]=vec2[4](vec2(-.30,.22),vec2(.62,.38),vec2(.18,-.78),vec2(-.82,-.36));for(int k=0;k<4;k++)s+=shTap(vec3(c.xy+m*K[k]*t,c.z),i);return s*.25;}
/** 主光源可见度。rel：相对镜头的位置（米） */
float shadow(vec3 rel,vec3 N,float nl,float noise){if(uShOn<.5||nl<=0.)return 1.;float d=length(rel);int i=0;for(;i<${CASC};i++){if(d>=uShR[i].x)continue;vec3 c=(uShM[i]*vec4(rel,1.)).xyz;vec2 e=abs(c.xy-.5);if(max(e.x,e.y)<.485)break;}if(i==${CASC})return 1.;
 float f=smoothstep(.8,.98,d/uShR[i].x),s;if(f>noise&&i<${CASC - 1})i++;s=shCasc(i,rel,N,nl,noise*6.2832);return i==${CASC - 1}?mix(s,1.,f):s;}
`;
interface C { r: number; origin: V3; dir: V3; age: number; X: V3; Y: V3; m: THREE.Matrix4; every: number; ready: boolean; ver: number }
export class Shadows {
  readonly rt: THREE.WebGLRenderTarget; private depth: THREE.DepthTexture; private dummy = new THREE.DepthTexture(1, 1, THREE.FloatType); private c: C[]; private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private frame = 0; private tmp = new THREE.Matrix4(); drawn = 0;
  readonly mat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, depthPacking: THREE.BasicDepthPacking }); /** 剖面打开时用 */ readonly matCut = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, depthPacking: THREE.BasicDepthPacking }); enabled = true;
  constructor(private r: THREE.WebGLRenderer, readonly size = 2048) {
    const rev = (r.state.buffers.depth as any).getReversed?.() ?? false, d = new THREE.DepthTexture(size * 3, size * 2, THREE.FloatType); d.compareFunction = rev ? THREE.GreaterEqualCompare : THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(size * 3, size * 2, { depthTexture: d, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.rt.scissorTest = true; this.depth = d; this.bare(d); this.dummy.compareFunction = d.compareFunction; this.dummy.minFilter = this.dummy.magFilter = THREE.LinearFilter; this.dummy.needsUpdate = true; SU.tShadow.value = this.dummy; SU.uShT.value.set(1 / size, 0, 0); this.cam.matrixAutoUpdate = false; this.mat.colorWrite = this.matCut.colorWrite = false; this.matCut.userData.cutOn = true;
    this.c = Array.from({ length: CASC }, (_, i) => ({ r: 0, origin: [0, 0, 0], dir: [0, 0, 0], age: 1e9, X: [1, 0, 0], Y: [0, 1, 0], m: new THREE.Matrix4(), every: [2, 5, 14, 30, 50, 80][i], ver: -1, ready: false }));
  }
  /** Three.js 的离屏目标必带颜色附件，阴影用不到（2048 级要 24MB）。这里自己建只有深度的帧缓冲交给它。 */
  private bare(d: THREE.DepthTexture) {
    const { r, rt } = this, gl = r.getContext() as WebGL2RenderingContext, t = gl.createTexture()!, T = gl.TEXTURE_2D, fb = gl.createFramebuffer()!, p = r.properties.get(d) as any; r.state.bindTexture(T, t as any); gl.texStorage2D(T, 1, gl.DEPTH_COMPONENT32F, rt.width, rt.height);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, d.compareFunction === THREE.GreaterEqualCompare ? gl.GEQUAL : gl.LEQUAL]]) gl.texParameteri(T, k, v);
    p.__webglTexture = t; p.__webglInit = true; const old = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, T, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, old); (r as any).setRenderTargetFramebuffer(rt, fb);
  }
  /**
   * draw(cam, 半径, 视投影矩阵) 由引擎提供：把该级范围内的地面和投影物画进当前目标。
   * 每一级以镜头为中心固定半径，中心对齐到纹素，镜头移动时影子边缘不会爬动。
   */
  update(pos: V3, fwd: V3, agl: number, light: V3, on: boolean, version: number, draw: (cam: THREE.OrthographicCamera, i: number, r: number, center: V3) => void) {
    this.drawn = 0; const max = Math.min(1.2e6, Math.max(4.5e4, agl * 7)), use = on && this.enabled && agl < 9e5; SU.uShOn.value = use ? 1 : 0; if (!use) { SU.tShadow.value = this.dummy; return; } if (this.gone) { this.gone = false; this.bare(this.depth); } this.frame++; SU.tShadow.value = this.dummy; // 画阴影图时不能同时读它
    const r0 = Math.min(max / 8, Math.max(22, agl * .45)), q = Math.pow(max / r0, 1 / (CASC - 1)), r = this.r; let budget = 2;
    for (let i = 0; i < CASC; i++) { const c = this.c[i], want = r0 * q ** i, fit = c.r > 0 && want < c.r * 1.25 && want > c.r * .55 ? c.r : want, moved = len(sub(pos, c.origin)), turn = 1 - dot(light, c.dir);
      c.age++; const stale = !c.ready || fit !== c.r || moved > c.r * .22 || turn > 2e-5 || (c.ver !== version && c.age > 3 + i * 3); if (!(stale || c.age >= c.every) || (budget <= 0 && c.ready && fit === c.r && moved < c.r * .4)) { continue; } if (i > 0) budget--; c.ver = version;
      c.r = fit; c.dir = [...light]; c.age = 0; c.ready = true; const Z = light, X = norm(cross(Math.abs(Z[1]) > .95 ? [1, 0, 0] : [0, 1, 0], Z)), Y = cross(Z, X), R = c.r * 1.12, tx = R * 2 / this.size; c.X = X; c.Y = Y;
      // 以世界坐标对齐纹素：把镜头位置投到光源平面，取整后换回
      const fx = dot(pos, X), fy = dot(pos, Y), ox = Math.round(fx / tx) * tx - fx, oy = Math.round(fy / tx) * tx - fy; c.origin = [...pos]; const deep = Math.max(R * 1.5, 1.2e4) + R * R / 6.4e6, C: V3 = [X[0] * ox + Y[0] * oy, X[1] * ox + Y[1] * oy, X[2] * ox + Y[2] * oy];
      const k = this.cam; k.left = k.bottom = -R; k.right = k.top = R; k.near = 0; k.far = deep * 2; k.matrix.set(X[0], Y[0], Z[0], C[0] + Z[0] * deep, X[1], Y[1], Z[1], C[1] + Z[1] * deep, X[2], Y[2], Z[2], C[2] + Z[2] * deep, 0, 0, 0, 1); k.matrixWorld.copy(k.matrix); k.matrixWorldInverse.copy(k.matrix).invert(); k.updateProjectionMatrix();
      const S = this.size, x = i % 3 * S, y = (i / 3 | 0) * S; this.rt.viewport.set(x, y, S, S); this.rt.scissor.set(x, y, S, S); r.setRenderTarget(this.rt); r.clear(false, true, false); draw(k, i, R, C); this.drawn++;
      const rev = (k as any).reversedDepth === true; c.m.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse); this.tmp.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, rev ? 1 : .5, rev ? 0 : .5, 0, 0, 0, 1); c.m.premultiply(this.tmp);
    }
    for (let i = 0; i < CASC; i++) { const c = this.c[i], d = sub(pos, c.origin); SU.uShM.value[i].copy(c.m).multiply(this.tmp.makeTranslation(d[0], d[1], d[2])); SU.uShR.value[i].set(c.r * (1 - .0) - len(d) * .5, c.r * 2.24 / this.size, 1.25, 0); }
    SU.tShadow.value = this.depth; void fwd;
  }
  invalidate() { for (const c of this.c) c.ready = false; }
  private gone = false;
  /** 把阴影贴图还给显卡（2048 级是 126 MB），下次画阴影时再建 */
  free() { if (this.gone) return; this.gone = true; const { r, rt, depth } = this, gl = r.getContext() as WebGL2RenderingContext, p = r.properties.get(depth) as any, q = r.properties.get(rt) as any; SU.tShadow.value = this.dummy; r.setRenderTarget(null); gl.deleteTexture(p.__webglTexture); gl.deleteFramebuffer(q.__webglFramebuffer); this.invalidate(); }
}
