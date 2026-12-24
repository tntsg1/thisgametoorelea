// 图纸的画法：把剖面系统里的真实模型用正投影画一遍，记下每个像素的深度、朝向和材料，再从这些数据里找出轮廓、折角和接缝，画成细线。被切开的实体填成实心。
import * as THREE from 'three';
import type { World } from '../../contracts/world.ts';
import type { Spec } from '../vaults/spec.ts';

export interface Part { zone: string; lod: number; glass: boolean; pos: Float32Array; nor: Int8Array; col: Uint8Array; idx: Uint32Array; inst?: Float32Array; centre: [number, number, number]; radius: number; size: number; same?: string }
/** 一张图怎么画 */
export interface View { /** 画面右方、上方、朝里的方向 */ X: V3; Y: V3; Z: V3; /** 画面中心对准的点 */ c: V3; /** 要装进画面的宽和高（米） */ w: number; h: number; /** 沿视线方向的范围，用来定远近的深浅 */ d0: number; d1: number; /** 只画这几层，不给就全画 */ only?: number[]; /** 剖切面：n·p 大于 d 的部分去掉。levels 用每层自己的剖切位置 */ cut?: { n: V3; d: number | ((level: number) => number) }; glass?: boolean; roof?: boolean }
export type V3 = [number, number, number];

const VERT = `attribute vec4 nor;attribute vec4 col;varying vec3 vP;varying vec3 vN;varying float vD;flat varying float vI;uniform vec3 uZ;
void main(){vec4 p=vec4(position,1.);vec3 n=nor.xyz;float k=0.;
#ifdef USE_INSTANCING
p=instanceMatrix*p;n=mat3(instanceMatrix)*n;k=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9,78.2,37.7)))*4375.5);
#endif
vP=p.xyz;vN=n;vD=dot(p.xyz,uZ);vec3 c=floor(col.rgb*11.+.5);vI=nor.w*2000.+c.r*144.+c.g*12.+c.b+floor(k*97.)*40000.+1.;gl_Position=projectionMatrix*viewMatrix*p;}`;
const FRAG = `varying vec3 vP;varying vec3 vN;varying float vD;flat varying float vI;uniform vec4 uCut;uniform mat3 uV;uniform float uSolid;
void main(){if(dot(vP,uCut.xyz)>uCut.w)discard;if(!gl_FrontFacing&&uSolid>.5){gl_FragColor=vec4(vD,0.,0.,2.);return;}vec3 n=normalize(uV*vN);n.z=abs(n.z);gl_FragColor=vec4(vD,floor((n.x*.5+.5)*2047.)*2048.+floor((n.y*.5+.5)*2047.),vI,1.);}`;
const EDGE = `precision highp float;uniform sampler2D tG;uniform vec2 uPx;uniform float uM,uRev;uniform vec2 uFade;uniform vec3 uInk,uLine;uniform vec2 uOff;varying vec2 vU;
vec2 un(float g){float a=floor(g/2048.);return vec2(a,g-a*2048.)/2047.*2.-1.;}
/* 两个相邻的子像素之间有没有线，有多重 */
float cmp(vec4 a,vec4 b,float want){if(a.w!=b.w)return 1.;if(a.w<.5||a.w>1.5)return 0.;float d=abs(b.x-a.x-want),t=uM*2.2;float e=smoothstep(t,t*2.4,d)*(.52+.48*smoothstep(uM*6.,uM*60.,d));vec2 n=un(a.y)-un(b.y);e=max(e,smoothstep(.18,.5,length(n))*.56);if(abs(a.z-b.z)>.5)e=max(e,.26);return e;}
void main(){vec2 u=vU+uOff*uPx*2.;if(vU.y>uRev||u.x<0.||u.y<0.||u.x>1.||u.y>1.){gl_FragColor=vec4(uInk,1.);return;}
 float s=0.,fill=0.,far=0.,cnt=0.;ivec2 b=ivec2(floor(u/uPx/2.))*2;ivec2 mx=textureSize(tG,0)-1;
 for(int j=0;j<2;j++)for(int i=0;i<2;i++){ivec2 q=b+ivec2(i,j);vec4 c=texelFetch(tG,q,0),r=texelFetch(tG,min(q+ivec2(1,0),mx),0),l=texelFetch(tG,max(q-ivec2(1,0),ivec2(0)),0),t=texelFetch(tG,min(q+ivec2(0,1),mx),0),d=texelFetch(tG,max(q-ivec2(0,1),ivec2(0)),0);
  float gx=l.w==1.&&c.w==1.?c.x-l.x:0.,gy=d.w==1.&&c.w==1.?c.x-d.x:0.;float lim=uM*24.;gx=clamp(gx,-lim,lim);gy=clamp(gy,-lim,lim);
  float e=max(cmp(c,r,gx),cmp(c,t,gy));if(c.w!=l.w||c.w!=d.w)e=1.;float z=c.w>.5?c.x:min(min(r.w>.5?r.x:1e9,l.w>.5?l.x:1e9),min(t.w>.5?t.x:1e9,d.w>.5?d.x:1e9));
  float k=mix(1.,.26,smoothstep(uFade.x,uFade.y,z));if(c.w>1.5){fill+=1.;k=1.;}s+=e*k;}
 float a=clamp(s*.31,0.,1.);a=max(a,fill*.25*.86);gl_FragColor=vec4(pow(mix(pow(uInk,vec3(2.2)),pow(uLine,vec3(2.2)),a),vec3(1./2.2)),1.);}`;

interface Item { o: THREE.Mesh; size: number; lod: number; level: number; glass: boolean; n: number }
export class Drafter {
  private scene = new THREE.Scene(); private items: Item[] = []; private geos = new Map<string, THREE.BufferGeometry>(); private rt?: THREE.WebGLRenderTarget; private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 10); private mat: THREE.ShaderMaterial; private quad: THREE.Mesh; private qs = new THREE.Scene(); private qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private em: THREE.ShaderMaterial; private got = new Map<number, Promise<void>>(); private dead = false;
  /** 每层几何实际占到的范围：[x0, z0, x1, z1] */ readonly box = new Map<number, [number, number, number, number]>(); /** 连外墙在内的范围：[x0, y0, z0, x1, y1, z1] */ readonly hull = new Map<number, number[]>(); readonly ready = new Set<number>(); dirty = true; reveal = 0; /** 上一次画线稿用了多少毫秒，画了多少万个三角 */ readonly info = { ms: 0, tri: 0, calls: 0 };
  constructor(private w: World, private s: Spec, ink: string, line: string) {
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { uCut: { value: new THREE.Vector4(0, 0, 0, 1) }, uV: { value: new THREE.Matrix3() }, /** 有剖切时，露出来的背面就是切面 */ uSolid: { value: 0 }, uZ: { value: new THREE.Vector3() } } }); this.mat.userData.studio = true; const rgb = (c: string) => { const n = parseInt(c.slice(1), 16); return new THREE.Vector3(n >> 16 & 255, n >> 8 & 255, n & 255).divideScalar(255); };
    this.em = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: EDGE, uniforms: { tG: { value: null }, uPx: { value: new THREE.Vector2() }, uM: { value: 1 }, uRev: { value: 1 }, uFade: { value: new THREE.Vector2() }, uInk: { value: rgb(ink) }, uLine: { value: rgb(line) }, uOff: { value: new THREE.Vector2() } } }); this.em.userData.studio = true; this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.em); this.quad.frustumCulled = false; this.qs.add(this.quad);
  }
  /** 生成一层的几何。同一层只生成一次 */
  load(k: number, priority = 0): Promise<void> {
    const old = this.got.get(k); if (old) return old; const l = this.s.levels[k - 1], p = this.w.jobs.run<Part[]>('vault:lines', { id: this.s.id, level: k }, { priority: 2000 + priority }).then(ps => { if (this.dead) return; const B: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9], Q = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], T = this.s.tower!;
      for (const c of ps) { if (!c.inst) { if (!c.glass && !c.zone.startsWith('skin')) for (let i = 0; i < c.pos.length; i += 3) { const x = c.pos[i], z = c.pos[i + 2]; if (x < B[0]) B[0] = x; if (z < B[1]) B[1] = z; if (x > B[2]) B[2] = x; if (z > B[3]) B[3] = z; } for (let i = 1; i < c.pos.length; i += 3) c.pos[i] += l.y; if (!c.glass) for (let i = 0; i < c.pos.length; i += 3) for (let j = 0; j < 3; j++) { const v = c.pos[i + j]; if (v < Q[j]) Q[j] = v; if (v > Q[j + 3]) Q[j + 3] = v; } } const key = c.same ? '=' + c.same : ''; let g = key ? this.geos.get(key) : undefined; if (!g) { g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(c.pos, 3)); g.setAttribute('nor', new THREE.BufferAttribute(c.nor, 4)); g.setAttribute('col', new THREE.BufferAttribute(c.col, 4, true)); g.setIndex(new THREE.BufferAttribute(c.idx, 1)); for (const a of [...Object.values(g.attributes), g.index!]) (a as THREE.BufferAttribute).onUpload(function (this: THREE.BufferAttribute) { (this as unknown as { array: unknown }).array = new (this.array.constructor as new (n: number) => unknown)(0); }); this.geos.set(key || `${k}|${this.geos.size}`, g); }
        let o: THREE.Mesh; const n = c.inst ? c.inst.length / 16 : 1; if (c.inst) { for (let i = 13; i < c.inst.length; i += 16) c.inst[i] += l.y; const q = new THREE.InstancedMesh(g, this.mat, 0); q.instanceMatrix = new THREE.InstancedBufferAttribute(c.inst, 16); q.count = n; o = q; } else o = new THREE.Mesh(g, this.mat); o.frustumCulled = false; o.matrixAutoUpdate = false; const S = o.userData.s = new THREE.Sphere(new THREE.Vector3(c.centre[0], c.centre[1] + l.y, c.centre[2]), c.radius); g.boundingSphere ??= S; if (c.inst) (o as THREE.InstancedMesh).boundingSphere = S; o.userData.len = c.idx.length; o.onBeforeRender = () => { const v = this.now?.cut; if (!v || typeof v.d === 'number') return; (this.mat.uniforms.uCut.value as THREE.Vector4).w = v.d(k); this.mat.uniformsNeedUpdate = true; }; this.scene.add(o); this.items.push({ o, size: c.size, lod: c.lod, level: k, glass: c.glass, n }); }
      if (B[0] < 1e8) this.box.set(k, B); if (Q[0] < 1e8) this.hull.set(k, [Math.max(Q[0], -T.a), Q[1], Math.max(Q[2], -T.b), Math.min(Q[3], T.a), Math.min(Q[4], T.top), Math.min(Q[5], T.b)]); this.ready.add(k); this.dirty = true; }); this.got.set(k, p); return p;
  }
  private now?: View;
  /** px：一米画多少个像素；ox、oy：画面中心偏离 v.c 多少米；shift：画面中心在屏幕上的偏移（像素） */
  render(r: THREE.WebGLRenderer, W: number, H: number, v: View, px: number, ox: number, oy: number, shift: [number, number]) {
    const rw = Math.max(2, Math.round(W) * 2), rh = Math.max(2, Math.round(H) * 2); if (!this.rt || this.rt.width !== rw || this.rt.height !== rh) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false }); this.em.uniforms.tG.value = this.rt.texture; (this.em.uniforms.uPx.value as THREE.Vector2).set(1 / rw, 1 / rh); this.dirty = true; }
    if (this.dirty) {
      this.dirty = false; this.now = v; const t0 = performance.now(), X = new THREE.Vector3(...v.X), Y = new THREE.Vector3(...v.Y), Z = new THREE.Vector3(...v.Z), D = 6000, a = W / 2 / px, b = H / 2 / px, sx = -shift[0] / px, sy = shift[1] / px, C = new THREE.Vector3(...v.c).addScaledVector(X, ox + sx).addScaledVector(Y, oy + sy), cam = this.cam; cam.left = -a; cam.right = a; cam.top = b; cam.bottom = -b; cam.near = 0; cam.far = D * 2; cam.matrixAutoUpdate = false; cam.matrix.makeBasis(X, Y, Z.clone().negate()).setPosition(C.clone().addScaledVector(Z, -D)); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrix).invert(); cam.matrixWorldNeedsUpdate = false; cam.updateProjectionMatrix();
      const u = this.mat.uniforms, V = u.uV.value as THREE.Matrix3; V.set(X.x, X.y, X.z, Y.x, Y.y, Y.z, -Z.x, -Z.y, -Z.z); (u.uZ.value as THREE.Vector3).copy(Z); const c = v.cut; u.uSolid.value = c ? 1 : 0; (u.uCut.value as THREE.Vector4).set(c?.n[0] ?? 0, c?.n[1] ?? 0, c?.n[2] ?? 0, c ? typeof c.d === 'number' ? c.d : 0 : 1); let tri = 0, calls = 0; const q = new THREE.Vector3();
      for (const it of this.items) { const S = it.o.userData.s as THREE.Sphere; q.copy(S.center).sub(C); const x = q.dot(X), y = q.dot(Y); it.o.visible = (!v.only || v.only.includes(it.level)) && (!it.glass || !!v.glass) && (it.n === 1 && it.size > 12 || it.size * px > (it.lod > 1 ? 4 : 1.5)) && Math.abs(x) < a + S.radius && Math.abs(y) < b + S.radius; if (it.o.visible) { tri += (it.o.userData.len as number) / 3 * it.n; calls++; } }
      const cc = new THREE.Color(), al = r.getClearAlpha(); r.getClearColor(cc); const ac = r.autoClear, sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.autoClear = true; r.setClearColor(0, 0); r.setRenderTarget(this.rt); r.clear(true, true, true); r.render(this.scene, cam); r.setRenderTarget(null); r.setClearColor(cc, al); r.autoClear = ac; r.shadowMap.autoUpdate = sh; Object.assign(this.info, { ms: performance.now() - t0, tri: tri / 1e4, calls }); const e = this.em.uniforms; e.uM.value = .5 / px; (e.uFade.value as THREE.Vector2).set(v.d0, v.d1);
    }
    this.em.uniforms.uRev.value = this.reveal; r.setRenderTarget(null); r.setViewport(0, 0, W, H); r.render(this.qs, this.qc);
  }
  dispose() { this.dead = true; for (const g of this.geos.values()) g.dispose(); for (const it of this.items) (it.o as THREE.InstancedMesh).dispose?.(); this.items = []; this.rt?.dispose(); this.mat.dispose(); this.em.dispose(); this.quad.geometry.dispose(); }
}
