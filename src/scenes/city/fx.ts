// 烟、雾、孢子云：每一处一个实例化网格，一次绘制。粒子位置在着色器里算，主线程只改时间，偶尔重排前后顺序。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { LU } from '../../engine/lighting.ts';
import { COMMON } from '../../engine/shared.ts';
import { rng, noise2, smooth } from '../../shared/noise.ts';
import { EMIT } from '../../shared/style.ts';
import { CENTER, SITE } from './plan.ts';
import { HEART } from './sites/qingquan/roots.ts';
import { PIT, craterR } from './terrain.ts';

/** 一团：中心 xyz（相对挂载点）、半径、密度、颜色、自转、随风摆动幅度 */
export interface Puff { x: number; y: number; z: number; r: number; d: number; c: number; s: number; sway: number }
const TAU = Math.PI * 2;

/** 母巢上空的孢子云：形状像一棵巨树（第 636 章），根部是贴地的灰雾（第 635 章）。树干从肉球顶上的大口喷出来，另一股从坑里偏西的井里冒出来，贴着肉球往上并进树干。高度和冠幅原文没有数字，按“数十公里外看得见、罩住市中心”推测。
 * 树冠被风吹向东北，从高处往下还看得见底下的母巢 */
export const TREE = { trunk: 4600, crown: 6100 };
export function sporeTree(): Puff[] {
  const r = rng(0x5e0e), o: Puff[] = [], add = (x: number, y: number, z: number, R: number, d: number, c: number, sway = 1) => o.push({ x, y, z, r: R, d, c, s: r(), sway }), bx = HEART.x - CENTER[0] + 70, bz = HEART.z - CENTER[1] - 90, y0 = HEART.y + HEART.h - 160, H = TREE.trunk, axis = (t: number): [number, number] => [bx + 260 * Math.sin(t * 2.6) + 1500 * t * t, bz + 220 * Math.sin(t * 3.4 + 1) - 185 - 1900 * t * t], Y = (t: number) => y0 + t * (H - y0);
  // 树干：下细上粗，几股拧在一起
  for (let i = 0; i < 96; i++) { const t = (i + r()) / 96, w = 105 + 420 * t ** 1.5, [ax, az] = axis(t), k = i % 3 / 3 * TAU + t * 6; add(ax + Math.cos(k) * w * .62, Y(t), az + Math.sin(k) * w * .62, w * (1.2 + r() * .6) + 40, .42, .5 + .3 * t + .2 * r()); }
  // 井里冒出来的一股
  for (let i = 0; i < 34; i++) { const t = (i + r()) / 34, e = smooth(.2, 1, t), [ax, az] = axis(.18), wx = PIT.x - CENTER[0], wz = PIT.z - CENTER[1], w = 26 + 90 * t; add(wx + (ax - wx) * e ** 1.6 - 120 * Math.sin(t * 3), 14 + t * (Y(.18) - 14), wz + (az - wz) * e ** 1.6, w * (1.2 + r() * .6), .5, .15 + .15 * t); }
  // 枝：从树干上半段斜着伸向冠底，粗细不等，方向不均匀
  for (let b = 0; b < 12; b++) { const a = b / 12 * TAU + (r() - .5) * .8, t0 = .52 + r() * .36, L = 2500 + r() * 2700, up = .34 + r() * .36, [ax, az] = axis(t0); for (let i = 0; i < 9; i++) { const q = (i + .5) / 9, e = q ** .85; add(ax + Math.cos(a + q * .5) * L * e, Y(t0) + L * up * q ** 1.35, az + Math.sin(a + q * .5) * L * e, 330 + 420 * q + r() * 150, .38, .25 + .25 * q); } }
  // 冠：大小不一的团块堆成几瓣的伞盖，底面较平，顶部隆起
  const [tx, tz] = axis(1); for (let i = 0; i < 330; i++) { const a = r() * TAU, q = Math.sqrt(.05 + .95 * r()), lobe = 1 + .3 * Math.sin(a * 2 + .6) + .2 * Math.sin(a * 3 + 2) + .2 * Math.sin(a * 5 + 1), R = TREE.crown * lobe, d = q * R, dome = Math.sqrt(Math.max(0, 1 - q * q)), v = r(), gap = noise2(Math.cos(a) * q * 2.6, Math.sin(a) * q * 2.6, 93); if (gap < -.4) continue; add(tx + Math.cos(a) * d, H + 650 + 420 * q * q + (2300 * dome + 260) * v ** .8 + 340 * noise2(a * 1.3, q * 4, 91), tz + Math.sin(a) * d, (780 + 760 * r()) * (1 - .3 * q), .42 * (1 - .55 * q * q), .3 + .6 * v * (1 - .3 * q)); }
  // 根部的灰雾：贴着坑底和内环街道，一团一团，中间留出空档看得到肉球和地上的组织
  for (let i = 0; i < 130; i++) { const a = r() * TAU, q = r() ** .7, R = craterR(a) * (.55 + 1.9 * q), n = noise2(Math.cos(a) * R / 700, Math.sin(a) * R / 700, 92); if (n < -.05) continue; add(Math.cos(a) * R, 14 + 60 * r(), Math.sin(a) * R, 150 + 170 * r(), .15 * smooth(-.05, .35, n) * (1 - .5 * q), .1 + .15 * r(), .5); }
  return o;
}
/** 场地里冒烟的地方：每处 [x, z, 烟柱高, 浓淡, 从离地多高冒出来（烟囱口，不写是地面）]，第 from 章起、第 to 章以前。同一条里的几处共用一次绘制，彼此别超过 R 米 */
export interface Fire { at: [number, number, number, number?, number?][]; from: number; to: number; /** 烧油的黑烟，不写是灰烟 */ black?: boolean; /** 冷却塔的白汽 */ steam?: boolean; R?: number }
/** 楼外墙上滚动的字幕屏：中心 [x, z]，中心离地多高，朝向 a（0 朝 +z），宽、高（米），每秒走几米 */
export interface Ticker { at: [number, number]; up: number; a?: number; w: number; h: number; text: string; from: number; to: number; speed?: number; c?: [number, number, number] }
/** 烟柱：粒子沿风向上升、变大、变淡，循环不断 */
export interface Plume { x: number; y: number; z: number; r: number; h: number; c: [number, number, number]; k: number }

const VS = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aP;attribute vec4 aQ;uniform float uTime2,uGrow,uPlume,uSq;varying vec3 vG;varying float vY;varying vec2 vQ;varying vec4 vS;varying highp vec3 eRel;varying float vN;
void main(){
 vec3 p=aP.xyz;float r=aP.w,d=aQ.x,t=uTime2;vQ=position.xy;
 if(uPlume>.5){float a=fract(t*aQ.w+aQ.z);float H=aP.w;vec3 w=vec3(.82,0.,.34);p+=vec3(0.,1.,0.)*H*(1.-exp(-a*2.2))+w*H*1.5*a*a+vec3(sin(aQ.z*40.+a*7.),0.,cos(aQ.z*57.+a*6.))*H*.05*a;r=H*(.045+.34*pow(a,.8));d=aQ.x*smoothstep(0.,.05,a)*pow(1.-a,1.6);}
 else{float s=aQ.w*r;p+=vec3(sin(t*.021+aQ.z*31.),.5*sin(t*.017+aQ.z*53.),cos(t*.019+aQ.z*47.))*s*.16;}
 r*=uGrow;vec4 mv=modelViewMatrix*vec4(p,1.);float D=-mv.z;float an=aQ.z*6.283+t*.006*(aQ.z-.5);vec2 q=position.xy;vY=p.y;float cr=smoothstep(4000.,5600.,p.y);vG=mat3(modelMatrix)*normalize(vec3(p.x*mix(3.,.55,cr),mix(120.,p.y-4700.,cr),p.z*mix(3.,.55,cr)));
 vS=vec4(d*smoothstep(r*.15,r*1.1,D),aQ.y,aQ.z,r);vN=an;if(uSq<1.){vec3 U=normalize((modelViewMatrix*vec4(0.,1.,0.,0.)).xyz);float e=abs(dot(normalize(mv.xyz),U));vG=mat3(modelMatrix)*vec3(0.,1.,0.);q.y*=mix(uSq,1.,e);vec2 w=normalize(U.xy+vec2(0.,1e-4));q=q.x*vec2(w.y,-w.x)+q.y*w;}mv.xy+=q*r;mv.z+=min(r*.35,D*.4);eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_Position=projectionMatrix*mv;}`;
const FS = /* glsl */`
uniform sampler2D uPuff;uniform vec3 uColA,uColB;uniform float uTime2,uPlume;varying vec3 vG;varying float vY;varying vec2 vQ;varying vec4 vS;varying float vN;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){
 float l=dot(vQ,vQ);if(l>1.)discard;mat2 R=mat2(cos(vN),sin(vN),-sin(vN),cos(vN));vec4 t=texture2D(uPuff,(R*vQ)*.5+.5);float a=uPlume>.5?t.a*vS.x*smoothstep(1.,.45,l):mix(.55,1.,t.a)*(.45+.55*t.b)*vS.x*pow(max(1.-l,0.),1.35);if(a<.004)discard;a=min(a,.97);/* 不封顶的话，浓烟叠在一起会混出负的颜色，成了青色的碎块 */
 vec3 nv=normalize(vec3(vQ*.9+(t.rg-.5)*1.5*R,.75));vec3 N=normalize(nv*mat3(viewMatrix));if(uPlume<.5)N=normalize(mix(N,normalize(vG),.68));vec3 alb=mix(uColA,uColB,vS.y);
 vec3 up=normalize(eRel+uCam),V=-normalize(eRel);Sky s=skyAt(eRel,up);float w=dot(N,uSun)*.42+.5,back=pow(max(0.,dot(-V,uSun)),6.);
 if(uPlume>.5)s.sun*=mix(.10,1.,smoothstep(.10,.5,s.mu));vec3 c=alb/PI*(s.sun*(w*w*(.35+.75*vS.y)+back*.7*(1.-a))+s.sky*(.45+.4*vS.y+.25*N.y)+s.moon*w)*mix(.72,1.12,t.b);if(uPlume<.5){c*=.62+.38*smoothstep(-.75,.6,dot(normalize(vG),up));}c=air(c,eRel);
 gl_FragColor=vec4(c,a);}`;

/** 只写深度的那一遍：和上面同样的透明度，太淡的像素不写 */
const FD = /* glsl */`
uniform sampler2D uPuff;varying vec2 vQ;varying vec4 vS;varying float vN;varying highp vec3 eRel;varying vec3 vG;varying float vY;
void main(){float l=dot(vQ,vQ);if(l>1.)discard;mat2 R=mat2(cos(vN),sin(vN),-sin(vN),cos(vN));if(texture2D(uPuff,(R*vQ)*.5+.5).a*vS.x*smoothstep(1.,.45,l)<.16)discard;gl_FragColor=vec4(0.);}`;

/** 灰度噪声团：rg 法线、b 明暗、a 密度。128 见方，生成约 6 毫秒，放在空闲时做 */
export function puffTex(): THREE.DataTexture { const N = 128, h = new Float32Array(N * N), px = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + .5) / N * 2 - 1, y = (j + .5) / N * 2 - 1, l = Math.hypot(x, y); let n = 0, a = .55, f = 2.1; for (let o = 0; o < 4; o++) { n += a * (1 - Math.abs(noise2(x * f + 7 * o, y * f - 3 * o, 95 + o)) * 1.7); a *= .52; f *= 2.05; } h[j * N + i] = Math.max(0, n * .8 + .35 - l * l * 1.35 + .1); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, v = h[k], dx = h[j * N + Math.min(N - 1, i + 1)] - h[j * N + Math.max(0, i - 1)], dy = h[Math.min(N - 1, j + 1) * N + i] - h[Math.max(0, j - 1) * N + i]; px[k * 4] = 128 - Math.max(-1, Math.min(1, dx * 5)) * 127; px[k * 4 + 1] = 128 - Math.max(-1, Math.min(1, dy * 5)) * 127; px[k * 4 + 2] = Math.min(1, v) * 255; px[k * 4 + 3] = smooth(.02, .75, v) * 255; }
  const t = new THREE.DataTexture(px, N, N); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }

/** 远处矮楼的窗光点：最远一级区块不画矮楼，夜里用一个点代表一栋楼的亮窗。亮度按像素覆盖的面积折算，远近切换时总亮度不变；颜色加深一点，抵消大气和调色的冲淡 */
export function lampMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ uniforms: { ...LU, uPx: { value: 1e-3 }, uOn: { value: 0 }, uTint: { value: new THREE.Vector3(...EMIT.life.map(v => v ** 1.6)) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aI;uniform float uPx;varying float vI;varying highp vec3 eRel;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float D=max(-mv.z,1.),p=uPx*D;vI=min(aI/(p*p),6.);mv.z+=min(D*.02,60.);eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_PointSize=2.2;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: /* glsl */`
uniform vec3 uTint;uniform float uOn;varying float vI;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){if(cutAway(eRel))discard;vec2 q=gl_PointCoord*2.-1.;gl_FragColor=vec4(uTint*vI*uOn*nightF(normalize(eRel+uCam))*exp(-dot(q,q)*1.6)*airT(eRel),1.);}` });
}
/** 点阵屏：字先画在一张长条贴图上，着色器按灯珠取样，一颗一颗往左走 */
const BVS = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vU;varying highp vec3 eRel;
void main(){vU=uv;vec4 mv=modelViewMatrix*vec4(position,1.);eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_Position=projectionMatrix*mv;}`, BFS = /* glsl */`
uniform sampler2D uText;uniform vec3 uTint;uniform vec4 uBoard;uniform float uRun;varying vec2 vU;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){if(cutAway(eRel))discard;
 vec2 g=vec2(uBoard.x,uBoard.y)*vU,c=floor(g),f=fract(g)-.5;float fw=max(fwidth(g.x),fwidth(g.y)),far=smoothstep(.35,1.1,fw),n=uBoard.z,s=floor(uRun);
 vec2 q=vec2((mix(c.x+.5,g.x,far)+s)/n,mix(c.y+.5,g.y,far)/uBoard.y);float ink=textureGrad(uText,q,dFdx(g)/vec2(n,uBoard.y),dFdy(g)/vec2(n,uBoard.y)).r;ink=mix(smoothstep(.45,.65,ink),smoothstep(.3,.75,ink),far);
 float bead=mix(smoothstep(.46,.3,length(f)),.55,far),night=nightF(normalize(eRel+uCam));vec3 col=vec3(.012,.013,.015)*(1.-.985*night)+uTint*ink*bead*mix(6.5,.16,night)+uTint*.012*bead*(1.-.9*night);gl_FragColor=vec4(air(col,eRel),1.);}`;
/** 滚动屏竖着有多少行灯珠。少于四十行，笔画多的汉字会糊成一团 */
const BEADS = 48;
function strip(text: string, rows: number): { t: THREE.CanvasTexture; n: number } {
  const c = document.createElement('canvas'), k = 3, H = rows * k, g = c.getContext('2d')!, font = `700 ${Math.round(H * .74)}px "Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif`; g.font = font; const n = Math.ceil((g.measureText(text).width + H * 1.6) / k); c.width = n * k; c.height = H; g.font = font; g.fillStyle = 'black'; g.fillRect(0, 0, c.width, H); g.fillStyle = 'white'; g.textBaseline = 'middle'; g.fillText(text, H * .8, H * .53);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return { t, n };
}
interface Cloud { mount: Mount; mesh: THREE.Mesh; mat: THREE.ShaderMaterial; base?: Float32Array; from: number; to: number; dir: number[]; ox: number; oy: number; oz: number; f: number }
export class Fx {
  private list: Cloud[] = []; private tex = puffTex(); private tick = 0;
  constructor(private w: World) {}
  private make(n: number, P: Float32Array, Q: Float32Array, plume: boolean, a: number[], b: number[], x: number, y: number, z: number, R: number, from: number, to: number, sq = 1, site = SITE, late = false) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(Q, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R);
    const u: Record<string, THREE.IUniform> = { ...LU, uPuff: { value: this.tex }, uColA: { value: new THREE.Vector3(...a) }, uColB: { value: new THREE.Vector3(...b) }, uTime2: { value: 0 }, uGrow: { value: 1 }, uPlume: { value: plume ? 1 : 0 }, uSq: { value: sq } };
    const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, premultipliedAlpha: false }), mesh = new THREE.Mesh(g, mat); mesh.renderOrder = plume ? 12 : 11; mesh.castShadow = mesh.receiveShadow = false; if (plume && !late) { /* 云是主画面之后按深度叠上去的，烟不写深度就会被云盖住：同一批粒子再画一遍，只在浓的地方写深度 */ const dm = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FD, transparent: true, depthWrite: true, colorWrite: false }), mask = new THREE.Mesh(g, dm); mask.renderOrder = 12.5; mask.castShadow = mask.receiveShadow = false; mask.userData.noShadow = true; mesh.add(mask); mat.addEventListener('dispose', () => dm.dispose()); } const mount = this.w.mount(mesh, site, x, y, z, { radius: R, castShadow: false, minPx: 6, late }); this.list.push({ mount, mesh, mat, base: plume ? undefined : P.slice(), from, to, dir: [0, 0, 0], ox: x, oy: y, oz: z, f: this.w.chapter >= from && this.w.chapter < to ? 1 : 0 });
  }
  cloud(ps: Puff[], x: number, y: number, z: number, R: number, a: number[], b: number[], from = 1, to = 1e9, sq = 1) { const n = ps.length, P = new Float32Array(n * 4), Q = new Float32Array(n * 4); ps.forEach((p, i) => { P.set([p.x, p.y, p.z, p.r], i * 4); Q.set([p.d, p.c, p.s, p.sway], i * 4); }); this.make(n, P, Q, false, a, b, x, y, z, R, from, to, sq); }
  plumes(ps: Plume[], x: number, y: number, z: number, R: number, from = 1, to = 1e9, site = SITE, /** 画在云后面那一遍：背后就是云的高处的烟用，云不会被烟挖出洞 */ late = false) { const K = 26, P = new Float32Array(ps.length * K * 4), Q = new Float32Array(ps.length * K * 4), r = rng(77); ps.forEach((p, i) => { const s = r(); for (let k = 0; k < K; k++) { P.set([p.x - x, p.y - y, p.z - z, p.h], (i * K + k) * 4); Q.set([p.k, .3 + r() * .5, (k + s) / K, 1 / 46], (i * K + k) * 4); } }); this.make(ps.length * K, P, Q, true, ps[0].c.map(v => v * .7), ps[0].c, x, y, z, R, from, to, 1, site, late); }
  /** 各场地自己写的烟（SiteDef.smoke）。到了那几章才建，别的章没有开销 */
  private lit = new Set<object>(); private boards: { q: Ticker; mount: Mount; mesh: THREE.Mesh; mat: THREE.ShaderMaterial; v: number }[] = [];
  private board(q: Ticker, key: string) {
    const cell = q.h / BEADS, cols = Math.round(q.w / cell), { t, n } = strip(q.text, BEADS), mat = new THREE.ShaderMaterial({ uniforms: { ...LU, uText: { value: t }, uTint: { value: new THREE.Vector3(...q.c ?? [1, .42, .06]) }, uBoard: { value: new THREE.Vector4(cols, BEADS, n, 0) }, uRun: { value: 0 } }, vertexShader: BVS, fragmentShader: BFS }), mesh = new THREE.Mesh(new THREE.PlaneGeometry(q.w, q.h), mat); mesh.castShadow = mesh.receiveShadow = false; const root = new THREE.Group(); mesh.rotation.y = q.a ?? 0; root.add(mesh);
    const mount = this.w.mount(root, key, q.at[0], this.w.groundAt(key, q.at[0], q.at[1]) + q.up, q.at[1], { radius: q.w, castShadow: false, minPx: 4 }); this.boards.push({ q, mount, mesh, mat, v: (q.speed ?? 2.4) / cell });
  }
  burn(defs: readonly { siteKey: string; smoke?: readonly Fire[]; tickers?: readonly Ticker[] }[], ch: number, c: [number, number, number][]) { for (const d of defs) for (const q of d.tickers ?? []) if (!this.lit.has(q) && ch >= q.from && ch < q.to) { this.lit.add(q); this.board(q, d.siteKey); }
    for (const d of defs) for (const q of d.smoke ?? []) { if (this.lit.has(q) || ch < q.from || ch >= q.to) continue; this.lit.add(q); const y = this.w.groundAt(d.siteKey, q.at[0][0], q.at[0][1]), [x, z] = q.at[0]; this.plumes(q.at.map(([a, b, h, k = .55, up = .5]) => ({ x: a, y: this.w.groundAt(d.siteKey, a, b) + up, z: b, r: 1, h, c: q.steam ? [.93, .95, .97] : c[q.black ? 1 : 0], k })), x, y, z, q.R ?? 400, q.from, q.to, d.siteKey); } }
  update(dt: number) {
    const w = this.w, p = w.site(SITE).toLocal(w.camera.pos); this.tick++;
    for (const b of this.boards) { b.mount.visible = w.chapter >= b.q.from && w.chapter < b.q.to; const n = b.mat.uniforms.uBoard.value.z; b.mat.uniforms.uRun.value = w.time * b.v % n; }
    for (const q of this.list) { const on = w.chapter >= q.from && w.chapter < q.to; q.f = Math.max(0, Math.min(1, q.f + dt / 1.6 * (on ? 1 : -1))); q.mount.visible = q.f > 0; if (q.f <= 0) continue; q.mat.uniforms.uTime2.value = w.time; q.mat.uniforms.uGrow.value = .4 + .6 * q.f;
      if (q.base && this.tick % 12 === 0 && q.mesh.visible) { // 镜头方向变了才重排，由远到近
        const d = [p[0] - q.ox, p[1] - q.oy, p[2] - q.oz], l = Math.hypot(d[0], d[1], d[2]) || 1; if ((d[0] * q.dir[0] + d[1] * q.dir[1] + d[2] * q.dir[2]) / l > .996 && l > 9000) continue; q.dir = d.map(v => v / l); const B = q.base, n = B.length / 4, A = q.mesh.geometry.getAttribute('aP') as THREE.InstancedBufferAttribute, C = q.mesh.geometry.getAttribute('aQ') as THREE.InstancedBufferAttribute; (q as any).q0 ??= (C.array as Float32Array).slice(); const Q0: Float32Array = (q as any).q0, key = new Float32Array(n), ix = Array.from({ length: n }, (_, i) => i); for (let i = 0; i < n; i++) key[i] = (B[i * 4] - d[0]) ** 2 + (B[i * 4 + 1] - d[1]) ** 2 + (B[i * 4 + 2] - d[2]) ** 2; ix.sort((a, b) => key[b] - key[a]);
        for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { (A.array as Float32Array)[i * 4 + k] = B[ix[i] * 4 + k]; (C.array as Float32Array)[i * 4 + k] = Q0[ix[i] * 4 + k]; } A.needsUpdate = C.needsUpdate = true; } }
  }
  dispose() { for (const b of this.boards) { b.mount.dispose(); b.mesh.geometry.dispose(); b.mat.uniforms.uText.value.dispose(); b.mat.dispose(); } this.boards = []; for (const q of this.list) { q.mount.dispose(); q.mesh.geometry.dispose(); q.mat.dispose(); } this.list = []; this.tex.dispose(); }
}
