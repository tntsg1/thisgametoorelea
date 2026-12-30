// 镜头在水下。海面以下的雾、阳光和海床的颜色都由 lighting.ts 里的 air()、skyAt() 接过去，所有材质自动生效；这里管开关和共用参数。
// 水下的灯（SeaLamps）和画完场景以后叠上去的一层（SeaFx：光柱、亮纹、灯的光晕、悬浮的颗粒）也在这里。能下潜的范围和海床的高度在 src/shared/abyss.ts。
import * as THREE from 'three';
import type { CameraState, SeaGroup, SeaLamp } from '../../contracts/world.ts';
import { barren, DIVE, dive, POCKET, pocket } from '../shared/abyss.ts';
import { D2R, llToDir, site, type V3 } from '../shared/geo.ts';
import { cross, dot, len, norm, scale } from '../shared/vec.ts';
import { Paint, Pass } from './gl.ts';
import { COMMON } from './shared.ts';

/** 同时算的水下灯最多几盏 */ export const SEA_N = 12;
const vec4s = () => Array.from({ length: SEA_N }, () => new THREE.Vector4());
/** uDive.x：1 镜头在水下；y：镜头离海面多深（米）；z：深处白天也像夜里一样要开灯的程度；w：1 是海底火山带，−1 是镜头在海底岩洞的空气里（见 abyss.ts 的 POCKET），水不再吸光。uSeaP：灯的位置（相对镜头）和半径；uSeaI：光强和光束半角的余弦（负数为四面发光）；uSeaV：光束方向和边缘的软硬 */
export const DU = { uDive: { value: new THREE.Vector4() }, uSeaN: { value: 0 }, /** 剖面打开时海水变清的程度，见 Dive.clear */ uSeaC: { value: 0 }, uSeaP: { value: vec4s() }, uSeaI: { value: vec4s() }, uSeaV: { value: vec4s() } };
/** 光在水里：SEA_C 每米被吸收和散开的比例（决定能看多远），SEA_K 日光每往下一米减弱的比例，SEA_A 从海面往深水里看的颜色（和 water.ts 里深海的 wc 是同一个数，穿过海面前后才接得上） */
export const DIVE_GLSL = /* glsl */`
uniform vec4 uDive;uniform float uSeaC;const vec3 SEA_C0=vec3(.0300,.0042,.0027),SEA_K=vec3(.100,.0195,.0145),SEA_A=vec3(.0016,.0058,.0135);
#define SEA_C (SEA_C0*(1.-.985*max(0.,-uDive.w))*(1.-.85*uSeaC))
/** 离海面多深（米），水上为负 */
float seaD(vec3 rel){float a=dot(rel,uCU);return uDive.y-a-(dot(rel,rel)-a*a)/(2.*RE);}
/** 从深 y 米处沿 d 走 s 米，沿途水体散射进来的光。g 每走一米深多少，E 海面下的照度，Lw 水里太阳的方向 */
vec3 seaL(vec3 d,float y,float s,float g,vec3 E,vec3 Lw){vec3 k=SEA_C+SEA_K*g,a=exp(-SEA_K*y),b=exp(-min(SEA_K*max(0.,y+g*s)+SEA_C*s,vec3(80.))),q=mix((a-b)/mix(vec3(1e-6),k,step(vec3(1e-6),abs(k))),a*s,step(abs(k*s),vec3(1e-3)));
 return SEA_A*(SEA_C+SEA_K)*(1.-.55*uSeaC)*E*q*(1.+2.4*pow(max(0.,dot(d,Lw)),7.)*exp(-y/45.));}
uniform int uSeaN;uniform vec4 uSeaP[${SEA_N}],uSeaI[${SEA_N}],uSeaV[${SEA_N}];
/** 第 i 盏灯照到 rel 处的光（垂直受光）。L 指向灯，r 离灯多远 */
vec3 seaRay(int i,vec3 rel,out vec3 L,out float r){vec3 v=uSeaP[i].xyz-rel;r=max(.05,length(v));L=v/r;float a=uSeaP[i].w,k=1./(r*r+a*a*.5+.02);if(uSeaI[i].w>-1.)k*=smoothstep(0.,1.,(dot(-L,uSeaV[i].xyz)-uSeaI[i].w)*uSeaV[i].w);/* 水变清时灯照到的范围不变，不然附近的大灯会把剖面照得发白 */return uSeaI[i].rgb*exp(-SEA_C/(1.-.85*uSeaC)*.8*max(0.,r-a))*k;}
/** 水下的灯照亮的表面。大的发光体从侧面也照得到 */
vec3 seaLit(vec3 rel,vec3 N){vec3 E=vec3(0),L;float r;for(int i=0;i<${SEA_N};i++){if(i>=uSeaN)break;vec3 k=seaRay(i,rel,L,r);float w=clamp(uSeaP[i].w/r,0.,1.)*.6;E+=k*max(0.,(dot(N,L)+w)/(1.+w));}return E;}
/** 从水上看：水下的灯透到海面的光。rel 在海面上 */
vec3 seaUp(vec3 rel,vec3 up){vec3 E=vec3(0);for(int i=0;i<${SEA_N};i++){if(i>=uSeaN)break;if(uSeaI[i].w>-1.)continue;vec3 v=uSeaP[i].xyz-rel;float r2=dot(v,v),r=sqrt(r2),a=uSeaP[i].w;E+=uSeaI[i].rgb*exp(-SEA_K*max(0.,r-a))*max(0.,-dot(v,up))/(r*(r2+a*a*.5));}return E*.07;}`;

export class Dive {
  /** 镜头在水下 */ on = false; /** 离海面多深（米） */ depth = 0; /** 火山带：不长海藻，沙子发黑 */ bare = false; /** 剖面打开时海水变清的程度 0–1：剖面里的东西离镜头三四百米，照真实的海水会蓝成一片 */ clear = 0; /** 白天也要开灯的程度 0–1：二十五米以下渐渐暗下来，一百二十米以下和夜里一样 */ dark = 0;
  /** 每帧在放好镜头以后调用。dry：镜头在挖开的剖面里，那里没有水 */
  update(c: CameraState, dry: boolean, cut = false, dt = 0): boolean {
    this.clear += ((cut ? 1 : 0) - this.clear) * Math.min(1, dt * 3); if (this.clear < .002) this.clear = 0;
    const was = this.on; this.on = !dry && c.alt < 0 && c.alt > -4000 && dive(scale(c.pos, 1 / len(c.pos))) > 0; this.depth = this.on ? -c.alt : 0; const t = Math.min(1, Math.max(0, (this.depth - 25) / 95)); this.dark = t * t * (3 - 2 * t); this.bare = this.on && barren(scale(c.pos, 1 / len(c.pos))); DU.uDive.value.set(this.on ? 1 : 0, this.depth, this.dark, this.bare ? 1 : this.depth > 280 ? -pocket(site(POCKET.site).toLocal(c.pos)) : 0); DU.uSeaC.value = this.on ? this.clear : 0; return was !== this.on;
  }
}

interface Lamp { /** 世界坐标 */ w: V3; d?: V3; q: SeaLamp; g: Group; /** 占着第几格，-1 没有 */ slot: number; /** 渐入渐出 0–1 */ k: number; score: number }
interface Group { on: boolean; gain: number; r: number; w: V3 }
/** 水下的灯：场景登记，每帧挑对镜头最要紧的几盏交给着色器。换灯时渐入渐出，不会跳 */
export class SeaLamps {
  private all = new Set<Lamp>(); private slots: (Lamp | undefined)[] = Array(SEA_N).fill(undefined);
  add(q: SeaLamp[], siteKey: string, x: number, y: number, z: number): SeaGroup {
    const f = site(siteKey), g: Group = { on: true, gain: 1, r: 0, w: [0, 0, 0] }, list = q.map((q): Lamp => ({ w: [0, 0, 0], q, g, slot: -1, k: 0, score: 0 }));
    const place = (x: number, y: number, z: number, yaw = 0) => { const o = f.toWorld(x, y, z), b = f.basis(x, z), c = Math.cos(yaw), s = Math.sin(yaw), to = (a: number, h: number, e: number): V3 => { const X = a * c + e * s, Z = e * c - a * s; return [0, 1, 2].map(i => b[i] * X + b[i + 3] * h + b[i + 6] * Z) as V3; }; g.w = o; for (const l of list) { const p = to(l.q.x, l.q.y, l.q.z); l.w = [o[0] + p[0], o[1] + p[1], o[2] + p[2]]; l.d = l.q.dir ? norm(to(...l.q.dir)) : undefined; } };
    place(x, y, z); for (const l of list) this.all.add(l);
    return { get on() { return g.on; }, set on(v) { g.on = v; }, get gain() { return g.gain; }, set gain(v) { g.gain = v; }, move: place, dispose: () => { for (const l of list) { this.all.delete(l); if (l.slot >= 0) this.slots[l.slot] = undefined; } } };
  }
  /** 每帧在放好镜头以后调用。镜头离这片海还远时什么都不做 */
  update(cam: V3, dt: number, near: boolean) {
    if (!near || !this.all.size) { if (DU.uSeaN.value) { DU.uSeaN.value = 0; for (const l of this.slots) if (l) { l.slot = -1; l.k = 0; } this.slots.fill(undefined); } return; }
    const pick: Lamp[] = []; for (const l of this.all) { const D = Math.hypot(l.w[0] - cam[0], l.w[1] - cam[1], l.w[2] - cam[2]), r = l.q.r, d = Math.max(0, D - r); l.score = l.g.on && l.g.gain > 0 ? l.q.I * l.g.gain * Math.exp(-.0026 * d) / (d * d + r * r * .5 + 400) * (l.slot >= 0 ? 1.25 : 1) : 0; if (l.score > 2e-4) pick.push(l); }
    pick.sort((a, b) => b.score - a.score); const want = new Set(pick.slice(0, SEA_N)); let n = 0;
    for (let i = 0; i < SEA_N; i++) { const l = this.slots[i]; if (!l) continue; const t = want.has(l) ? 1 : 0; l.k += Math.sign(t - l.k) * Math.min(Math.abs(t - l.k), dt * 2); if (l.k <= 0 && !t) { l.slot = -1; this.slots[i] = undefined; } }
    for (const l of want) if (l.slot < 0) { const i = this.slots.indexOf(undefined); if (i < 0) break; this.slots[i] = l; l.slot = i; }
    for (const l of this.slots) { if (!l) continue; const { q } = l, I = q.I * l.g.gain * l.k * l.k; DU.uSeaP.value[n].set(l.w[0] - cam[0], l.w[1] - cam[1], l.w[2] - cam[2], q.r); const h = (q.half ?? 0) * D2R, co = Math.cos(h); DU.uSeaI.value[n].set(q.c[0] * I, q.c[1] * I, q.c[2] * I, l.d ? co : -2); if (l.d) DU.uSeaV.value[n].set(...l.d, 1 / Math.max(1e-4, Math.cos(h * .72) - co)); n++; }
    DU.uSeaN.value = n;
  }
}

/** 图案平铺的边长（米）、整个区域对齐用的周期 */ const TILE = 8, PER = 96, SIZE = 256;
/** 海面波纹把阳光聚成的亮纹：一格一格的光子按水面坡度偏开，落到水底数一数。平均亮度 1，四边接得上 */
export function caustics(size = SIZE): Float32Array {
  const N = size * 2, out = new Float32Array(size * size), sn = new Float32Array(N), gx = new Float32Array(N * N), gz = new Float32Array(N * N); for (let i = 0; i < N; i++) sn[i] = Math.sin(i / N * Math.PI * 2);
  let a = 11; const rnd = () => (a = a * 16807 % 2147483647) / 2147483647;
  for (let n = 0; n < 26; n++) { const k = 2 + 8 * rnd(), t = rnd() * Math.PI * 2, kx = Math.round(Math.cos(t) * k), kz = Math.round(Math.sin(t) * k), l = Math.hypot(kx, kz); if (l < 1.5) continue; const p = Math.floor(rnd() * N), A = .036 * l ** -1.25; for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) { const s = sn[((kx * i + kz * j + p) % N + N) % N] * A; gx[o] += s * kx; gz[o] += s * kz; } }
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) { const x = (i / 2 + gx[o] * size / 4 + size * 4) % size, z = (j / 2 + gz[o] * size / 4 + size * 4) % size, X = x | 0, Z = z | 0, u = x - X, v = z - Z, X1 = (X + 1) % size, Z1 = (Z + 1) % size; out[Z * size + X] += (1 - u) * (1 - v) / 4; out[Z * size + X1] += u * (1 - v) / 4; out[Z1 * size + X] += (1 - u) * v / 4; out[Z1 * size + X1] += u * v / 4; }
  return out;
}

const FX = COMMON + /* glsl */`
#include <lighting>
uniform sampler2D tCau;uniform vec3 uSE,uSN;uniform vec2 uSO;uniform float uPix2;
/** 区域里的水平坐标（米），按 ${PER} 米一周期对齐 */
vec2 plan(vec3 rel){return vec2(dot(rel,uSE),dot(rel,uSN))+uSO;}
float cau(vec2 p,float lod){float a=textureLod(tCau,p/${TILE}.+vec2(.021,.013)*uTime,lod).r,b=textureLod(tCau,mat2(2.,1.,-1.,2.)*p/${TILE * 2}.-vec2(.017,-.011)*uTime,lod).r;return min(a,b)*4.*1.35;}
float shaft(vec2 p){float a=textureLod(tCau,p/24.+vec2(.009,.005)*uTime,2.6).r,b=textureLod(tCau,mat2(1.,1.,-1.,1.)*p/32.-vec2(.006,-.008)*uTime,2.6).r;return a*b*16.;}`;
const SEA_FS = /* glsl */`${FX}
uniform highp sampler2D tD;uniform vec2 uTan;uniform mat4 uCamM;out vec4 oC;
void main(){vec3 f=mat3(uCamM)*vec3((v*2.-1.)*uTan,-1.);float ln=length(f),z=textureLod(tD,v,0.).r,D=z>0.?min(4e3,.15/z*ln):4e3,Y=uDive.y,J=jitN();vec3 d=f/ln,rel=d*D;float y=seaD(rel),s=y<0.?D*Y/(Y-y):D;
 vec3 Lw,E=seaE(Lw),A=vec3(0);Sky S=skyAt0(vec3(0),uCU);float key=max(lum(S.sun)*max(0.,S.mu),lum(S.moon)*max(0.,S.mm)),di=key/(key+lum(S.sky))*(1.-uCOv)*cloudSh(vec3(0)),M=1.;vec2 sl=vec2(dot(Lw,uSE),dot(Lw,uSN))/max(.3,dot(Lw,uCU));
 // 亮纹：阳光穿过起伏的海面，在浅处的水底聚成晃动的网
 vec3 N=cross(dFdx(rel),dFdy(rel));if(y>.2&&y<48.&&D<240.&&di>.02){N=normalize(N);if(dot(N,d)>0.)N=-N;float c=cau(plan(rel)+sl*y,max(0.,log2(D*uPix2*${SIZE / TILE}.))+y*.045);M=1.+(c-1.)*di*smoothstep(.1,.75,dot(N,uCU))*exp(-y/17.-D*.006)*smoothstep(.2,1.6,y)*(1.-smoothstep(170.,240.,D));}
 // 光柱：海面的起伏把阳光分成一束一束，浅处看得见
 if(Y<110.&&di>.02){float e=min(s,75.),k=0.;for(int i=0;i<9;i++){float t=e*(float(i)+J)/9.;vec3 q=d*t;float a=max(0.,seaD(q));k+=(shaft(plan(q)+sl*a)-1.)*exp(-a/26.)*exp(-.012*t)*smoothstep(0.,5.,t);}float cs=max(0.,dot(d,Lw));A+=SEA_A*(SEA_C+SEA_K)*E*di*k*e/9.*exp(-SEA_K*Y*.6)*(.9+3.*cs*cs*cs);}
 // 灯的光晕和光束：沿视线取几个点，按离灯的远近分配
 for(int i=0;i<${SEA_N};i++){if(i>=uSeaN)break;vec3 C=uSeaP[i].xyz;float R=uSeaP[i].w,tc=dot(C,d),h=sqrt(max(0.,dot(C,C)-tc*tc)+R*R*.35+.03),a=atan(-tc/h),b=atan((s-tc)/h);vec3 q=vec3(0),L;float r;
  /* 四面发光的灯沿视线变化平缓，取固定的点；只有光束要抖动 */float j=uSeaI[i].w>-1.?J:.5;for(int k=0;k<5;k++){float t=tc+h*tan(mix(a,b,(float(k)+j)/5.));vec3 g=seaRay(i,d*t,L,r)*smoothstep(0.,R+.02,r);/* 穹顶里面没有水 */float cs=max(0.,dot(L,d));q+=g*((t-tc)*(t-tc)+h*h)*exp(-SEA_C*max(0.,t))*(1.+1.6*cs*cs*cs);}A+=q*(b-a)/(5.*h)*vec3(.00055,.00068,.00064)*(1.-.93*abs(uDive.w))/* 岩洞的空气里、火山带的水里，光晕都很淡 */*(1.-.97*uSeaC);}
 oC=vec4(max(A,vec3(-.5)),M);}`;
/** 悬浮在水里的碎屑：镜头四周一个会循环的方块，慢慢往下沉，跟着水轻轻晃 */
const BOX = 14, MOTES = 2600;
const MOTE_VS = /* glsl */`
uniform vec3 uSE,uSN,uCU,uMO;uniform float uTime,uPx;uniform highp sampler2D tD;out vec3 eR;flat out float vA;
void main(){vec3 s=position,q=s*${BOX}.-uMO+vec3(sin(uTime*.21+s.y*40.)*.25,-uTime*.018*(.5+s.x),cos(uTime*.17+s.x*47.)*.25);q=mod(q,${BOX}.)-${BOX / 2}.;vec3 rel=uSE*q.x+uCU*q.y+uSN*q.z;eR=rel;gl_Position=projectionMatrix*viewMatrix*vec4(rel,1.);float D=max(.05,gl_Position.w),z=(.0012+.0042*fract(s.x*91.7)*fract(s.z*57.3))*uPx/D;gl_PointSize=max(1.7,z*1.6);vA=min(1.,z*z/2.6)*smoothstep(.12,.5,D)*(1.-smoothstep(${(BOX * .36).toFixed(2)},${(BOX * .5).toFixed(2)},length(q)));
 vec2 u=gl_Position.xy/gl_Position.w*.5+.5;float d=gl_Position.w>0.&&min(u.x,u.y)>0.&&max(u.x,u.y)<1.?textureLod(tD,u,0.).r:1e9;if(d>.15/D||vA<.004)gl_Position=vec4(2.,2.,2.,1.);}`;
const MOTE_FS = 'precision highp float;precision highp int;\n' + COMMON + /* glsl */`
#include <lighting>
in vec3 eR;flat in float vA;out vec4 oC;
void main(){vec2 q=gl_PointCoord*2.-1.;float g=1.-smoothstep(.35,1.,dot(q,q));if(g<=0.||seaD(eR)<=0.)discard;Sky S=skyAt(eR,uCU);vec3 L,E=S.sky+S.sun*.5+S.moon*.5;float r;for(int i=0;i<${SEA_N};i++){if(i>=uSeaN)break;E+=seaRay(i,eR,L,r);}oC=vec4(E*.16*vA*g*(1.-.96*uDive.w),1.);}`;

/** 水下画完场景以后叠上去的一层。镜头在水上时不画 */
export class SeaFx {
  private paint: Paint; private pass: Pass; private motes: THREE.Points; private scene = new THREE.Scene(); private cau?: THREE.DataTexture; private E: V3; private N: V3; private readonly o = llToDir(DIVE.lon, DIVE.lat);
  private u = { tCau: { value: null as THREE.Texture | null }, tD: { value: null as THREE.Texture | null }, uSE: { value: new THREE.Vector3() }, uSN: { value: new THREE.Vector3() }, uSO: { value: new THREE.Vector2() }, uMO: { value: new THREE.Vector3() }, uTan: { value: new THREE.Vector2() }, uCamM: { value: new THREE.Matrix4() }, uPix2: { value: 0 }, uPx: { value: 1 } };
  constructor(private r: THREE.WebGLRenderer, shared: Record<string, THREE.IUniform>) {
    const u = { ...shared, ...this.u }; this.paint = new Paint(r); this.E = norm(cross([0, 1, 0], this.o)); this.N = cross(this.o, this.E); this.u.uSE.value.set(...this.E); this.u.uSN.value.set(...this.N);
    this.pass = new Pass(SEA_FS, u, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    const g = new THREE.BufferGeometry(), p = new Float32Array(MOTES * 3); let a = 7; for (let i = 0; i < p.length; i++) p[i] = (a = a * 16807 % 2147483647) / 2147483647; g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.motes = new THREE.Points(g, new THREE.ShaderMaterial({ name: '水里的颗粒', glslVersion: THREE.GLSL3, vertexShader: MOTE_VS, fragmentShader: MOTE_FS, uniforms: u, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); this.motes.frustumCulled = false; this.scene.add(this.motes);
  }
  /** 提前编译用 */ probe(): THREE.Object3D { return new THREE.Points(this.motes.geometry, this.motes.material); }
  /** 快到这片海时先把亮纹的图案算好，免得下水的那一刻卡一下 */
  ready() { if (this.cau) return; const q = caustics(), b = new Uint8Array(q.length); for (let i = 0; i < q.length; i++) b[i] = Math.min(255, Math.round(q[i] * 63.75)); const t = this.cau = new THREE.DataTexture(b, SIZE, SIZE, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; this.u.tCau.value = t; }
  render(rt: THREE.WebGLRenderTarget, cam: THREE.PerspectiveCamera, pos: V3, pix: number) {
    this.ready(); const { r, u } = this, ty = Math.tan(cam.fov * Math.PI / 360), m = (x: number, p: number) => x - Math.floor(x / p) * p, x = dot(pos, this.E), z = dot(pos, this.N); u.tD.value = rt.depthTexture; u.uTan.value.set(ty * cam.aspect, ty); u.uCamM.value.copy(cam.matrixWorld); u.uSO.value.set(m(x, PER), m(z, PER)); u.uMO.value.set(m(x, BOX), m(len(pos), BOX), m(z, BOX)); u.uPix2.value = pix; u.uPx.value = rt.height / (2 * ty);
    const to = this.paint.bind(rt), ac = r.autoClear; r.autoClear = false; this.pass.run(r, to); r.setRenderTarget(to); r.render(this.scene, cam); r.autoClear = ac;
  }
}
