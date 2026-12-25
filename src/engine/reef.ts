// 海床上的珊瑚、海绵、海扇、礁石块和巨藻。分级和植被一样：位置来自植被图（veg.ts 从正上方画的那几张），海床上林地一项记的是海藻林，草地一项记的是珊瑚；
// 去留、大小、颜色由顶点着色器按植被图和散布表决定，主线程只列出视野里有哪些格子。形状在 corals.ts。镜头在水上时整套不画，水下时陆上的植被不画。
// 珊瑚五十米内有实体，再远换成粗的一丛，更远只剩海床着色器里的颜色；巨藻七十米内一片一片叶子，两百米内两片长条，六百多米内一片，水里再远也看不见了。
import * as THREE from 'three';
import { R, type V3 } from '../shared/geo.ts';
import type { GroundX } from '../shared/terrain.ts';
import { coralOf, corals, kelp, type Coral } from './corals.ts';
import { MATS } from './ground.glsl.ts';
import type { Ground } from './ground.ts';
import { LU } from './lighting.ts';
import { COMMON } from './shared.ts';
import { COLS, ROWS, rng, type TreeMesh } from './trees.ts';
import { HEAD, LEAF, VU, type Veg } from './veg.ts';

/** 近处珊瑚、远处珊瑚丛、石块、大礁石、巨藻的格子边长（米） */
const CW = .8, FW = 2.1, SW = 4.6, BW = 15, KW = 6; /** 巨藻三级的交接距离 */ const K0 = 70, K1 = 210, K2 = 640;
const VS = HEAD + /* glsl */`in vec4 uvw;in vec3 iC;uniform vec4 uPr,uOn;uniform vec2 uBand;uniform float uTilt,uSway;uniform vec3 uPal[4];uniform vec4 uDive;out vec4 vU;out vec3 vR,vN,vC,vQ,vL;out float vF;flat out float vH,vI;
#ifdef FARMAP
#define MH tVH
#define MT tVT
#define MG tVG
#define MM uFM
const int MN=1024;
#else
#define MH tNH
#define MT tNT
#define MG tNG
#define MM uNM
const int MN=1024;
#endif
#ifdef KELP
in vec2 sub;
#endif
void main(){gl_Position=GONE;ivec2 c=ivec2(iC.xy);
#ifdef KELP
 c=c*uSub+ivec2(sub);
#endif
 vec4 q=texelFetch(tSc,(c+uSeed)&255,0),q2=texelFetch(tSc,(c.yx+uSeed.yx+ivec2(23,131))&255,0);vec2 x=(vec2(c)+.5+(q.rg-.5)*.95)*iC.z,u=(x-MM.xy)/MM.z+.5;if(min(u.x,u.y)<.004||max(u.x,u.y)>.996)return;
 float T=cov(MT,u,MN),G=cov(MG,u,MN),S=texelFetch(MH,ivec2(u*float(MN)),0).g;if(max(max(G*uOn.x,T*uOn.y),max(S*uOn.z,uOn.w))<=q2.a)return;
 vec3 P=uE*(x.x-uCL.x)+uN*(x.y-uCL.z)+uA*(bil(MH,u,MN)-uCL.y);float d=length(P);
 float a=q.b*40.,far=uBand.y*(.8+.2*q2.r);vF=1.-smoothstep(far*.85,far,d);vI=uBand.x>0.?smoothstep(uBand.x*.9,uBand.x*1.1,d):1.;
#ifdef KELP
 vF=1.-smoothstep(uBand.y*.9,uBand.y*1.1,d);
#endif
 if(vF<=0.||vI<=0.)return;
#ifdef KELP
 float dep=uDive.y-dot(P,uA),H=min(mix(9.,30.,q2.g*q2.g*.6+.4*T*q2.r),dep*(.5+.42*q2.r));if(H<3.)return;float t=position.y,ca=cos(a),sa=sin(a);vec3 p=vec3(position.x*ca+position.z*sa,t*H,position.z*ca-position.x*sa)*vec3(1.+.25*q.r,1.,1.+.25*q.r);
 // 整片一起顺着水流倒，再各自慢慢地晃
 float g=sin(uTime*.23+x.x*.021+x.y*.017),k=t*t*H;vec2 w=vec2(.30,.12)*(.75+.35*g)*k*.55+vec2(sin(uTime*.55+x.x*.13+t*3.+q.r*6.),cos(uTime*.47+x.y*.11+t*2.6+q.g*6.))*.05*k;p.xz+=w;p.y-=dot(w,w)*.5/max(1.,H);
 if(uvw.x<.25&&uvw.y<.5){float b=1.-uvw.y*2.,o=.35*sin(uTime*.9+t*21.+q.r*9.);p.xz+=vec2(.95,.38+o)*(.55+.25*g)*b;p.y-=(.35+.25*sin(uTime*.7+t*13.))*b*b;}
 vR=P+uE*p.x+uA*(p.y-.15)+uN*p.z;vec3 n=vec3(normal.x*ca+normal.z*sa,normal.y,normal.z*ca-normal.x*sa);vN=uE*n.x+uA*n.y+uN*n.z;vQ=position;vL=normal;
#else
 float e=1.5/float(MN),kk=MM.z*2.*e;vec2 sl=vec2(bil(MH,u+vec2(e,0),MN)-bil(MH,u-vec2(e,0),MN),bil(MH,u+vec2(0,e),MN)-bil(MH,u-vec2(0,e),MN))/kk;vec3 n=normalize(uA-(uE*sl.x+uN*sl.y)*uTilt);
 float s=mix(uPr.x,uPr.y,q2.g*q2.g*q2.g)*mix(.75,1.,smoothstep(.2,.7,G+S))*smoothstep(0.,.12,vF);vec3 X=normalize(cross(uN*cos(a)+uE*sin(a),n)),Z=cross(X,n);mat3 M=mat3(X,n,Z);vec3 p=position;if(uSway>0.){float k=max(0.,p.y)*max(0.,p.y)*uSway*.16;p.xz+=k*vec2(sin(uTime*.8+x.x+p.y*2.),cos(uTime*.66+x.y+p.y*2.));}
 vR=P+M*p*s-n*uPr.w*s;vN=M*normal;vQ=position*s+q.rgb*40.;vL=normal;
#endif
 vU=uvw;
#ifndef KELP
 vU.w*=mix(.38,1.,smoothstep(-.04,.30,position.y));/* 根部挤在一起，照不到光 */
#endif
 int pi=int(q2.b*3.999);vec3 pc=uPal[pi];float pl=dot(pc,vec3(.21,.72,.07));/* 多数是灰扑扑的褐色，艳的只有几丛 */pc=mix(vec3(pl)*vec3(1.12,1.,.74),pc,q2.a<.22?.9:.42);vC=pc*(.55+.5*q.a)*mix(vec3(1.),vec3(.8+.4*q.r,.8+.4*q.g,.8+.4*q2.r),.5);vH=q.r;gl_Position=projectionMatrix*viewMatrix*vec4(vR,1.);}`;
const FS = COMMON + /* glsl */`in vec4 vU;in vec3 vR,vN,vC,vQ,vL;in float vF;flat in float vH,vI;out vec4 oC;uniform sampler2D tSea;uniform vec3 uA;uniform mediump sampler2DArray tMA;uniform vec4 uAvg[${MATS.length}];uniform float uMatOn;
#include <lighting>
${LEAF}
vec3 rk(int id,vec3 q,vec3 w){float k=1./max(.6,uAvg[id].w*.6);return (texture(tMA,vec3(q.zy*k,id)).rgb*w.x+texture(tMA,vec3(q.xz*k,id)).rgb*w.y+texture(tMA,vec3(q.xy*k,id)).rgb*w.z)/uAvg[id].rgb;}
float blob(vec3 q){return sin(q.x+1.9*sin(q.y*.63+1.3))*sin(q.y*1.1+1.7*sin(q.z*.71))*sin(q.z*.93+1.5*sin(q.x*.57));}
void main(){float jj=jitN();if(cutAway(vR)||vF<=jj||vI<1.-jj)discard;/* 相邻两级用互补的像素，交替时合起来正好盖满 */vec3 N=normalize(vN),a=vC;float ty=vU.z,tr=0.,ao=vU.w;
 if(ty>.5&&ty<1.5){vec4 t=texture(tSea,vU.xy);vec2 px=fwidth(vU.xy)*vec2(${COLS * 384}.,${ROWS * 384}.);if(leafOff(t.a,log2(max(1e-3,max(min(px.x,px.y),max(px.x,px.y)*.35)))-.5))discard;a*=t.rgb*2.;tr=.75;N=normalize(N+uA*.35);}
 else{if(!gl_FrontFacing)N=-N;
  if(ty<.5){vec4 t=texture(tSea,vU.xy);a*=mix(.62,1.25,t.r);a=mix(a,mix(vec3(lum(a)),vec3(1.),.25),smoothstep(.90,1.,ao)*.35);}/* 枝梢正在长的那一截发白 */
  else if(ty<2.5){vec3 w=pow(abs(normalize(vL)),vec3(4));w/=w.x+w.y+w.z;vec3 t=mix(vec3(1),rk(${MATS.indexOf('rock')},vQ,w),uMatOn);float g=blob(vQ*2.9)*.65+blob(vQ.yzx*7.3+3.)*.35,h=blob(vQ.zxy*4.1+7.),up=dot(N,uA);a*=min(t,vec3(2.2));/* 礁石上一块一块的壳状珊瑚藻、海绵和绿藻 */a=mix(a,vec3(.150,.075,.080)*min(t,vec3(1.8)),smoothstep(.10,.28,g)*.6);a=mix(a,vec3(.19,.125,.05)*min(t,vec3(1.5)),smoothstep(.32,.46,h)*.55);a=mix(a,vec3(.075,.10,.045)*min(t,vec3(1.8)),smoothstep(.05,.30,-g+h*.4)*smoothstep(.1,.7,up)*.75);}
  else{vec3 w=pow(abs(normalize(vL)),vec3(4));/* 贴图跟着物体自己的坐标走，面也按物体自己的朝向挑 */w/=w.x+w.y+w.z;vec3 dt=mix(vec3(1),rk(${MATS.indexOf('gravel')},vQ*1.7,w),uMatOn);a*=min(mix(vec3(1.),vec3(lum(dt)),.85),vec3(1.9));vec3 q=vQ*210.;float f=length(fwidth(q)),m=sin(q.x+1.7*sin(q.z*.8+q.y*.5)+.9*sin(q.y*1.3+q.z*.4)),k=1.-smoothstep(1.,3.2,f);a*=mix(1.,.82+.26*m,k);float g=blob(vQ*4.);a*=1.+.25*g;ao*=mix(1.,.80+.20*m,k);}}
 oC=vec4(air(leaf(a,N,vR,ao,1.,tr),vR),1.);}`;

/** 图集：藻叶、巨藻的一段、海扇、柳珊瑚、海草、叶片珊瑚、枝状珊瑚的表面。存亮度，颜色由每株自己定 */
function atlas(): THREE.DataTexture {
  const S = 384, W = COLS * S, H = ROWS * S, cv = new OffscreenCanvas(W, H), x = cv.getContext('2d', { willReadFrequently: true })!, r = rng(77), gray = (v: number) => { const c = Math.max(0, Math.min(255, Math.round(v * 255))); return `rgb(${c},${c},${c})`; };
  const cell = (c: number, f: () => void) => { x.save(); x.beginPath(); x.rect(c % COLS * S, (c / COLS | 0) * S, S, S); x.clip(); x.translate(c % COLS * S + S / 2, (c / COLS | 0) * S + S); f(); x.restore(); };
  /** 一片藻叶：中间宽、边上起皱，带纵向的皱纹和基部的气囊 */
  const leaf = (X: number, Y: number, a: number, L: number, w: number, k: number) => { x.save(); x.translate(X, Y); x.rotate(a); const n = 18, e = (s: number) => { for (let i = 0; i <= n; i++) { const j = s > 0 ? i : n - i, t = j / n, q = w * Math.sin(Math.PI * Math.min(1, .06 + t * .94)) ** .55 * (1 - .35 * t) * (1 + .13 * Math.sin(j * 2.3 + X)); x.lineTo(s * q, -t * L); } }; x.beginPath(); e(1); e(-1); x.closePath(); const g = x.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, gray(.62 * k)); g.addColorStop(.46, gray(.86 * k)); g.addColorStop(.5, gray(.5 * k)); g.addColorStop(.54, gray(.9 * k)); g.addColorStop(1, gray(.66 * k)); x.fillStyle = g; x.fill(); x.lineWidth = Math.max(.6, w * .035); for (let i = 0; i < 9; i++) { x.strokeStyle = gray((.45 + .5 * r()) * k); x.beginPath(); for (let j = 0; j <= 10; j++) { const t = j / 10, q = (i / 8 - .5) * 1.5 * w * Math.sin(Math.PI * (.08 + t * .9)) ** .6; x.lineTo(q + Math.sin(j * 1.9 + i) * w * .05, -t * L); } x.stroke(); } x.fillStyle = gray(.75 * k); x.beginPath(); x.ellipse(0, -L * .02, w * .20, L * .045, 0, 0, 7); x.fill(); x.restore(); };
  cell(0, () => leaf(0, -4, 0, S - 14, S * .30, 1));
  cell(1, () => { x.strokeStyle = gray(.5); x.lineWidth = 5; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(9, -S / 2, 0, -S); x.stroke(); for (let i = 0; i < 20; i++) { const y = -((i + .5) / 20) * S, s = i & 1 ? 1 : -1, L = 80 + 95 * r(); for (const o of [0, S, -S]) leaf(3 * s, y + o, s * (.55 + 1.05 * r()), L, 8 + 6 * r(), .55 + .5 * ((i * 7) % 20) / 20); } });
  const twig = (X: number, Y: number, a: number, L: number, w: number, d: number, spread: number, k: number) => { const X2 = X + Math.sin(a) * L, Y2 = Y - Math.cos(a) * L; x.strokeStyle = gray(k * (.65 + .35 * r())); x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo((X + X2) / 2 + (r() - .5) * L * .15, (Y + Y2) / 2, X2, Y2); x.stroke(); if (d) for (const s of [-1, 0, 1]) if (s || r() < .75) twig(X2, Y2, a * .92 + s * spread * (.6 + .6 * r()), L * (.70 + .20 * r()), Math.max(1.6, w * .66), d - 1, spread, k); };
  cell(2, () => { for (let k = 0; k < 7; k++) twig(0, -2, (k / 6 - .5) * 2.0, 72, 8, 5, .34, .85); });
  cell(3, () => { for (let k = 0; k < 7; k++) twig((k - 3) * 6, 0, (k / 6 - .5) * 1.0, 92 + 30 * r(), 8, 3, .30, .9); });
  cell(4, () => { for (let k = 0; k < 34; k++) { const X = (r() - .5) * 130, L = 130 + 235 * r(), dx = X * .7 + (r() - .5) * 110, w = 4 + 4 * r(); x.fillStyle = gray(.45 + .5 * r()); x.beginPath(); x.moveTo(X - w, 0); x.quadraticCurveTo(X + dx * .2 - w, -L * .6, X + dx, -L); x.quadraticCurveTo(X + dx * .2 + w, -L * .6, X + w, 0); x.fill(); } });
  cell(5, () => { const n = 40, P: [number, number][] = [[-26, 0]]; for (let i = 0; i <= n; i++) { const a = (i / n - .5) * 2.5, R = S * .86 * (1 + .045 * Math.sin(i * 1.9) + .05 * (r() - .5)); P.push([Math.sin(a) * R * .56, -Math.max(8, Math.cos(a) * R)]); } P.push([26, 0]); const g = x.createRadialGradient(0, 0, 10, 0, 0, S * .86); g.addColorStop(0, gray(.42)); g.addColorStop(.85, gray(.78)); g.addColorStop(1, gray(1)); x.fillStyle = g; x.beginPath(); for (const p of P) x.lineTo(...p); x.closePath(); x.fill(); x.lineWidth = 2; for (let i = 0; i < 44; i++) { const a = (i / 43 - .5) * 2.3; x.strokeStyle = gray(.4 + .5 * r()); x.beginPath(); x.moveTo(Math.sin(a) * 30, -20); x.lineTo(Math.sin(a) * S * .46, -Math.cos(a) * S * .80); x.stroke(); } for (let k = 1; k < 7; k++) { x.strokeStyle = 'rgba(40,40,40,.35)'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= 20; i++) { const a = (i / 20 - .5) * 2.3, R = S * .13 * k; x.lineTo(Math.sin(a) * R * .56, -Math.cos(a) * R); } x.stroke(); } });
  cell(7, () => { x.fillStyle = gray(.52); x.fillRect(-S / 2, -S, S, S); for (let i = 0; i < 1500; i++) { const X = (r() - .5) * S, Y = -r() * S, R = 3 + 4 * r(); x.fillStyle = gray(.72 + .25 * r()); x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); x.fillStyle = gray(.18); x.beginPath(); x.arc(X, Y, R * .42, 0, 7); x.fill(); } });
  const d = x.getImageData(0, 0, W, H).data; for (let i = 0; i < d.length; i += 4) { const v = d[i + 3] ? (d[i] / 255) ** 2.2 * 255 : 100; d[i] = d[i + 1] = d[i + 2] = v; if (i / 4 % W >= S * 3 && i / 4 / W >= S) d[i + 3] = 255; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), W, H, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { (t.image as any).data = null; t.onUpdate = null; }; return t;
}

/** 海床上哪里可能长东西。每 16 米取一个点的礁石程度，主线程据此先筛掉长不出来的格子，不必全交给显卡去判断。还没算到的当作都可能有。只由地点决定，不随镜头变 */
const PB = 16, PN = 128, REEF = 18;
class Patch {
  private v = new Float32Array(PN * PN); private k = new Float64Array(PN * PN).fill(NaN); private g: GroundX = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 }; private due = 0; private key = '';
  constructor(private veg: Veg, private ground: Ground) {}
  begin() { this.due = performance.now() + 1.2; if (this.key !== this.veg.key) { this.key = this.veg.key; this.clear(); } }
  clear() { this.k.fill(NaN); }
  private at(i: number, j: number, ch: number): number {
    const o = (j & PN - 1) * PN + (i & PN - 1), key = (i + 65536) * 262144 + j + 65536; if (this.k[o] === key) return this.v[o]; if (performance.now() > this.due) return 1;
    const { A, E, N } = this.veg, x = i * PB / R, z = j * PB / R, d: V3 = [A[0] + E[0] * x + N[0] * z, A[1] + E[1] * x + N[1] * z, A[2] + E[2] * x + N[2] * z], l = Math.hypot(...d); d[0] /= l; d[1] /= l; d[2] /= l; const T = this.ground.terrain, g = T.sample(d, ch, T.near(d, 0), this.g, 20); this.k[o] = key; return this.v[o] = g.surf === REEF ? g.surfW : 0;
  }
  /** 边长 w 米的一格附近，礁石程度最大有多少 */
  max(x: number, z: number, w: number, ch: number): number { const i0 = Math.floor((x - w / 2 - 6) / PB), i1 = Math.ceil((x + w / 2 + 6) / PB), j0 = Math.floor((z - w / 2 - 6) / PB), j1 = Math.ceil((z + w / 2 + 6) / PB); let m = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) m = Math.max(m, this.at(i, j, ch)); return m; }
}

interface Set1 { m: THREE.Mesh; b: THREE.InstancedBufferAttribute; list: number[] }
/** 散布表的错位：大礁石远近两级要落在同一处，用同一个 */ const seed = (i: number): [number, number] => { const k = Math.min(i, 10); return [41 + k * 13, 67 + k * 29]; };
export class Reef {
  readonly group = new THREE.Group(); readonly stat = { corals: 0, kelp: 0 }; private sets: Set1[] = []; private kinds: Coral[] = []; private kelps: Set1[] = []; private tex = { value: null as THREE.Texture | null };
  private patch: Patch; constructor(private veg: Veg, private ground: Ground) { this.patch = new Patch(veg, ground); this.group.visible = false; this.group.name = '海床'; }
  private geo(m: TreeMesh & { sub?: Float32Array }, max: number) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3)); g.setAttribute('uvw', new THREE.BufferAttribute(m.uv, 4)); if (m.sub) g.setAttribute('sub', new THREE.BufferAttribute(m.sub, 2)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iC', b); g.instanceCount = 0; return { g, b }; }
  /** 第一次靠近这片海时才建：别处用不着，不占显存 */
  build() {
    if (this.sets.length) return; this.tex.value = atlas(); const G = this.ground.uniforms, base = { ...LU, ...VU, tSea: this.tex, tMA: G.tMA, uAvg: G.uAvg, uMatOn: G.uMatOn };
    const mk = (m: TreeMesh & { sub?: Float32Array }, max: number, u: Record<string, THREE.IUniform>, defines: Record<string, unknown>, seed: [number, number], sub = 1): Set1 => { const { g, b } = this.geo(m, max), o = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: '海床生物', glslVersion: THREE.GLSL3, vertexShader: VS.replaceAll('uSeed', `ivec2(${seed})`).replaceAll('uSub', String(sub)), fragmentShader: FS, uniforms: { ...base, ...u }, defines: defines as any, side: THREE.DoubleSide })); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = -2; o.visible = false; this.group.add(o); return { m: o, b, list: [] }; }, pal = (p: V3[]) => ({ value: p.map(c => new THREE.Vector3(...c)) });
    this.kinds = corals(); this.kinds.forEach((q, i) => this.sets.push(mk(q.mesh, i < 8 ? 900 : 2600, { uPr: { value: new THREE.Vector4(...q.size, q.far, q.sink) }, uOn: { value: new THREE.Vector4(...q.on) }, uBand: { value: new THREE.Vector2(q.near, q.far) }, uTilt: { value: q.tilt }, uSway: { value: q.sway }, uPal: pal(q.pal) }, i > 9 ? { FARMAP: 1 } : {}, i < 8 ? [91, 17] : seed(i))));
    const P = pal([[.105, .088, .026], [.130, .092, .030], [.080, .082, .028], [.140, .112, .038]]); ([[0, K0], [K0, K1], [K1, K2]] as const).forEach(([a, z], l) => this.kelps.push(mk(kelp(l as 0 | 1 | 2), [500, 3200, 1500][l], { uPr: { value: new THREE.Vector4() }, uOn: { value: new THREE.Vector4(0, 1, 0, 0) }, uBand: { value: new THREE.Vector2(a, z) }, uTilt: { value: 0 }, uSway: { value: 0 }, uPal: P }, { KELP: 1, FARMAP: 1 }, [57, 143], l === 2 ? 4 : 1)));
  }
  /** 每帧在植被之后调用。on：镜头在水下 */
  update(on: boolean, agl: number, ch: number, /** 太深或者是火山带，没有海藻林 */ bare = false) {
    const v = this.veg, st = this.stat; if (!on || !v.maps || agl > 900) { this.group.visible = false; st.corals = st.kelp = 0; return; } this.build(); this.group.visible = true; const c = v.c, sc = v.sc, all = [...this.sets, ...this.kelps]; for (const s of all) s.list.length = 0; const P = this.patch; P.begin();
    /** 第 k 种东西在这一格会不会有：和顶点着色器用同一张散布表、同样的比例，先在这里筛掉一定没有的 */ const may = (k: number, i: number, j: number, x: number, z: number, w: number) => { const on = this.kinds[k].on, s = seed(k), a = sc[((i + s[0] + 131 & 255) * 256 + (j + s[1] + 23 & 255)) * 4 + 3] / 255; return on[3] > a || Math.max(on[0], on[1], on[2]) > a && P.max(x, z, w, ch) > (on[1] > a ? .055 : .2); };
    /** 列出半径 r 内、视野里的格子。top 这一类东西最高多少米 */
    const grid = (w: number, r0: number, r: number, top: number, f: (i: number, j: number, d: number, x: number, z: number) => Set1 | undefined) => { const e = w * .71; if (agl > r) return; for (let j = Math.floor((c[2] - r) / w); j <= (c[2] + r) / w; j++) for (let i = Math.floor((c[0] - r) / w); i <= (c[0] + r) / w; i++) { const x = (i + .5) * w, z = (j + .5) * w, d = Math.hypot(x - c[0], z - c[2]); if (d > r + e || Math.hypot(d + e, agl + top + d * .8) < r0 || !v.seen(x, z, -agl - 8 - d * .8, -agl + top + d * .8, e + 2)) continue; const s = f(i, j, d, x, z); if (s && s.list.length < s.b.count * 3) s.list.push(i, j, w); } };
    const near = v.nearMap; if (near) { grid(CW, 0, 30, 3, (i, j) => this.sets[coralOf(sc[((j + 17 & 255) * 256 + (i + 91 & 255)) * 4 + 1] ^ sc[((j + 17 & 255) * 256 + (i + 91 & 255)) * 4 + 3])]); grid(FW, 20, 105, 3, (i, j, _d, x, z) => may(8, i, j, x, z, FW) ? this.sets[8] : undefined); grid(SW, 0, 95, 2, (i, j, _d, x, z) => may(9, i, j, x, z, SW) ? this.sets[9] : undefined); }
    const big = (n: number) => (i: number, j: number, _d: number, x: number, z: number) => may(n, i, j, x, z, BW) ? this.sets[n] : undefined, weed = (n: number, w: number) => (_i: number, _j: number, _d: number, x: number, z: number) => P.max(x, z, w, ch) > .055 ? this.kelps[n] : undefined;
    grid(BW, 0, 170, 6, big(10)); grid(BW, 125, 620, 6, big(11)); if (!bare) { grid(KW, 0, K0 * 1.1, 30, weed(0, KW)); grid(KW, K0 * .85, K1 * 1.1, 30, weed(1, KW)); grid(KW * 4, K1 * .85, K2, 30, weed(2, KW * 4)); }
    for (const s of this.kelps[2].list.length ? [this.kelps[2]] : []) for (let k = 2; k < s.list.length; k += 3) s.list[k] = KW; // 远处一次画十六格，格子边长还是六米
    let n = 0; for (const s of all) { const m = s.list.length; (s.b.array as Float32Array).set(s.list); s.b.clearUpdateRanges(); s.b.addUpdateRange(0, m); s.b.needsUpdate = m > 0; (s.m.geometry as THREE.InstancedBufferGeometry).instanceCount = m / 3; s.m.visible = m > 0; n += m / 3; } st.kelp = this.kelps.reduce((a, s) => a + s.list.length / 3, 0); st.corals = n - st.kelp;
  }
  /** 离开这片海以后还掉显存 */
  drop() { if (!this.sets.length) return; this.patch.clear(); for (const s of [...this.sets, ...this.kelps]) { s.m.geometry.dispose(); (s.m.material as THREE.Material).dispose(); } this.sets = []; this.kelps = []; this.group.clear(); this.tex.value?.dispose(); this.tex.value = null; }
}
