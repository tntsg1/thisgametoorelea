// 战斗里的烟、火、曳光弹、人和绳子。全部按一个时钟算位置：给出第几秒，着色器就知道每一颗在哪里，所以能暂停、能往回拖。
// 云是主画面之后按深度叠上去的，烟、火、曳光弹写不了深度，所以挂载时用 late，画在云后面那一遍里。
import * as THREE from 'three';
import { LU } from '../../engine/lighting.ts';
import { COMMON } from '../../engine/shared.ts';

const HEAD = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
`, REL = 'eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);', GONE = 'gl_Position=vec4(2.,2.,2.,1.);';
const inst = (g: THREE.InstancedBufferGeometry, n: string, a: Float32Array, k = 4, usage?: THREE.Usage) => { const b = new THREE.InstancedBufferAttribute(a, k); if (usage) b.setUsage(usage); g.setAttribute(n, b); return b; };
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, order: number) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = order; return o; };

// ───────── 烟和火 ─────────
/** 每颗十六个数：出生点 xyz、第几秒出生；速度 xyz、活几秒；起始和最后半径、种类、随机数；浓淡、上升速度、阻力、受风多少 */
export const PUFF = 16;
/** 种类：0 黑烟 1 白烟 2 火 3 闪光 4 红烟 5 尘土 6 灰烟 */
const PVS = HEAD + /* glsl */`
attribute vec4 aP,aV,aR,aD;uniform float uT;varying vec2 vQ;varying vec4 vS;varying float vN,vK;varying highp vec3 eRel;
void main(){
 float a=uT-aP.w,u=a/aV.w;if(a<0.||u>=1.){${GONE}return;}
 float k=aD.z;vec3 p=aP.xyz+(k>0.?aV.xyz*(1.-exp(-k*a))/k:aV.xyz*a)+vec3(5.2,0.,-3.4)*aD.w*(a-(1.-exp(-a*.7))/.7)+vec3(0.,aD.y*a,0.);
 float r=mix(aR.x,aR.y,1.-pow(1.-u,2.4)),d=aD.x;vK=aR.z;if(vK<1.5||vK>3.5)d*=smoothstep(0.,.04,u)*pow(1.-u,1.25);else d*=1.-u*u;
 vec4 mv=modelViewMatrix*vec4(p,1.);float D=-mv.z;vQ=position.xy;vN=aR.w*6.283+a*(aR.w-.5)*.5;vS=vec4(d*smoothstep(r*.1,r*.9,D),u,aR.w,r);mv.xy+=position.xy*r;mv.z+=min(r*.5,D*.4);${REL}gl_Position=projectionMatrix*mv;}`;
const PFS = /* glsl */`
uniform sampler2D uPuff;varying vec2 vQ;varying vec4 vS;varying float vN,vK;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){
 float l=dot(vQ,vQ);if(l>1.)discard;mat2 R=mat2(cos(vN),sin(vN),-sin(vN),cos(vN));vec4 t=texture2D(uPuff,(R*vQ)*.5+.5);vec3 up=normalize(eRel+uCam);Sky s=skyAt(eRel,up);float day=dot(s.sun*max(0.,s.mu)+s.sky,vec3(.33)),u=vS.y;
 if(vK>1.5&&vK<3.5){ /* 火：中间白、往外变橙、最后发暗；闪光只亮一下 */
  float f=vK>2.5?pow(1.-l,2.)*(1.-u):t.a*pow(1.-l,.7),h=sat(f*1.5-u*.85);if(f<.02)discard;vec3 c=vK>2.5?mix(vec3(1.,.55,.2),vec3(1.,.93,.78),f)*f*9.:mix(vec3(.32,.03,.006),mix(vec3(1.,.34,.06),vec3(1.,.82,.42),sat(h*1.5-.5)),sat(h*2.))*(1.2+7.*h*h);
  float a=vK>2.5?f*.35:sat(f*1.7)*(1.-u*u);gl_FragColor=vec4(c*vS.x*a*(.35+1.5*day)*airT(eRel),a*vS.x);return;}
 float a=min(.96,t.a*vS.x*smoothstep(1.,.4,l)*1.25);if(a<.006)discard;vec3 N=normalize(normalize(vec3(vQ*.9+(t.rg-.5)*1.5*R,.75))*mat3(viewMatrix));
 vec3 alb=vK<.5?vec3(.052,.050,.050):vK<1.5?vec3(.62,.63,.64):vK<4.5?vec3(.56,.045,.035):vK<5.5?vec3(.20,.155,.11):vec3(.22,.22,.23);float w=dot(N,uSun)*.42+.5;s.sun*=mix(.10,1.,smoothstep(.10,.5,s.mu));
 vec3 c=alb/PI*(s.sun*w*w*.8+s.sky*(.62+.38*N.y)+s.moon*w)*mix(.7,1.15,t.b);gl_FragColor=vec4(air(c,eRel)*a,a);}`;
const QUAD = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const MOST = 6000;
/** 同一时刻活着的才传给显卡，由远到近排好 */
export class Puffs {
  readonly o = new THREE.Group(); private g = QUAD(); private A: THREE.InstancedBufferAttribute[]; private mat: THREE.ShaderMaterial; private ix = new Int32Array(MOST); private key = new Float32Array(MOST); live = 0; private order: number[] = [];
  constructor(private d: Float32Array, tex: THREE.Texture) {
    this.A = ['aP', 'aV', 'aR', 'aD'].map(n => inst(this.g, n, new Float32Array(MOST * 4), 4, THREE.DynamicDrawUsage)); this.mat = new THREE.ShaderMaterial({ name: '战场烟火', uniforms: { ...LU, uPuff: { value: tex }, uT: { value: 0 } }, vertexShader: PVS, fragmentShader: PFS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true });
    this.o.add(mesh(this.g, this.mat, 12));
  }
  /** eye：镜头在场地里的位置 */
  update(T: number, eye: readonly number[], sort: boolean) {
    this.mat.uniforms.uT.value = T; if (!sort) return; const d = this.d, N = d.length / PUFF; let n = 0; for (let i = 0; i < N && n < MOST; i++) { const k = i * PUFF, b = d[k + 3]; if (b > T + .12 || b + d[k + 7] <= T) continue; const a = Math.max(0, T - b), q = d[k + 14], e = q > 0 ? (1 - Math.exp(-q * a)) / q : a, w = d[k + 15] * (a - (1 - Math.exp(-a * .7)) / .7), x = d[k] + d[k + 4] * e + 5.2 * w - eye[0], y = d[k + 1] + d[k + 5] * e + d[k + 13] * a - eye[1], z = d[k + 2] + d[k + 6] * e - 3.4 * w - eye[2]; this.ix[n] = i; this.key[n++] = x * x + y * y + z * z; }
    const o = this.order; o.length = n; for (let i = 0; i < n; i++) o[i] = i; const K = this.key; o.sort((a, b) => K[b] - K[a]); for (let j = 0; j < n; j++) { const k = this.ix[o[j]] * PUFF; for (let c = 0; c < 4; c++) { const a = this.A[c].array as Float32Array; for (let e = 0; e < 4; e++) a[j * 4 + e] = d[k + c * 4 + e]; } }
    for (const a of this.A) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.g.instanceCount = this.live = n;
  }
  dispose() { this.g.dispose(); this.mat.dispose(); }
}

// ───────── 曳光弹、火箭弹、火星 ─────────
/** 每条十二个数：起点 xyz、第几秒；速度 xyz、活几秒；拖多少秒长、粗（米）、颜色（0 橙 1 白 2 红）、往下掉的加速度 */
export const SHOT = 12;
const TVS = HEAD + /* glsl */`
attribute vec4 aO,aV,aC;uniform float uT,uPx;varying vec3 vQ;varying highp vec3 eRel;
vec3 at(float a){return aO.xyz+aV.xyz*a-vec3(0.,.5*aC.w*a*a,0.);}
void main(){float a=uT-aO.w;if(a<0.||a>aV.w){${GONE}return;}
 vec3 H=(modelViewMatrix*vec4(at(a),1.)).xyz,B=(modelViewMatrix*vec4(at(max(0.,a-aC.x)),1.)).xyz,d=H-B,P=mix(B,H,position.x*.5+.5),s=cross(d,P);float l=length(s);s=l>1e-3?s/l:vec3(1.,0.,0.);float D=max(-P.z,.5),w=clamp(aC.y,uPx*D*1.1,uPx*D*2.6);P+=s*position.y*w+normalize(d+vec3(0.,0.,1e-4))*position.x*w;
 vQ=vec3(position.xy,aC.z+.25*smoothstep(.75,1.,a/aV.w)+.001);vec4 mv=vec4(P,1.);${REL}gl_Position=projectionMatrix*mv;}`;
const TFS = /* glsl */`
varying vec3 vQ;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){float e=1.-abs(vQ.y),u=vQ.x*.5+.5,k=floor(vQ.z),f=1.-fract(vQ.z)*4.;float a=sat(e*1.6)*(.12+.88*u*u)*f;if(a<.06)discard;Sky s=skyAt(vec3(0.),normalize(eRel+uCam));float day=dot(s.sun*max(0.,s.mu)+s.sky,vec3(.33));
 vec3 c=k<.5?vec3(1.,.50,.14):k<1.5?vec3(1.,.86,.62):vec3(1.,.20,.07);gl_FragColor=vec4(mix(c,vec3(1.,.95,.85),.55*u*e)*a*(1.1+11.*day)*airT(eRel),a*.9);}`;
export class Shots {
  readonly o: THREE.Mesh; private m: THREE.ShaderMaterial; private n: number; private born: Float32Array; private A: THREE.InstancedBufferAttribute[];
  constructor(d: Float32Array) { const N = this.n = d.length / SHOT, g = QUAD(); const A = [0, 1, 2].map(c => { const a = new Float32Array(N * 4); for (let i = 0; i < N; i++) for (let e = 0; e < 4; e++) a[i * 4 + e] = d[i * SHOT + c * 4 + e]; return a; }); this.A = ['aO', 'aV', 'aC'].map((n, i) => inst(g, n, A[i])); g.instanceCount = N; this.born = A[0];
    this.m = new THREE.ShaderMaterial({ name: '曳光弹', uniforms: { ...LU, uT: { value: 0 }, uPx: { value: 1e-3 } }, vertexShader: TVS, fragmentShader: TFS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, side: THREE.DoubleSide }); this.o = mesh(g, this.m, 13); }
  update(T: number, px: number) { this.m.uniforms.uT.value = T; this.m.uniforms.uPx.value = px; }
  dispose() { this.o.geometry.dispose(); this.m.dispose(); }
}

// ───────── 偏导护盾 ─────────
/** 护盾面：套住整艘飞艇的椭球，半长、半高、半宽（米）。范围是推测，原文只写它罩住飞艇、罩不到锚链（869） */
export const SHELL = [330, 105, 205] as const;
const HITS = 6, GVS = HEAD + /* glsl */`
varying vec3 vP;varying highp vec3 eRel;
void main(){vP=position;vec4 mv=modelViewMatrix*vec4(position,1.);${REL}gl_Position=projectionMatrix*mv;
#include <logdepthbuf_vertex>
}`, GFS = /* glsl */`
uniform vec4 uHit[${HITS}];uniform float uPow[${HITS}];uniform float uT;varying vec3 vP;varying highp vec3 eRel;
${COMMON}
#include <logdepthbuf_pars_fragment>
#include <lighting>
void main(){
#include <logdepthbuf_fragment>
 float w=0.,g=0.;
 for(int i=0;i<${HITS};i++){float a=uT-uHit[i].w;if(a<0.||a>3.2)continue;float r=distance(vP,uHit[i].xyz),R=a*74.,k=uPow[i]*exp(-a*1.05)*smoothstep(0.,.05,a),q=r-R;
  /* 一串细波纹往外走，前沿陡、后面拖几圈，越外面间隔越宽 */ float e=q>0.?exp(-q*q/10.):exp(-q*q/(500.+R*14.)),c=.5+.5*cos(q*6.2832/(5.5+R*.05));w+=k*e*(.10+.90*c*c*c);g+=k*exp(-r*r/(90.+R*R*.25))*.5;}
 if(w+g<.004)discard;vec3 up=normalize(eRel+uCam),V=normalize(eRel);Sky k=skyAt(eRel,up);float day=dot(k.sun*max(0.,k.mu)+k.sky,vec3(.33)),rim=1.-abs(dot(normalize(cross(dFdx(eRel),dFdy(eRel))),V)),a=min(.46,(w*.42+g*.30)*(.45+.75*rim*rim));
 gl_FragColor=vec4(vec3(.90,.95,1.)*a*(.24+1.15*day)*airT(eRel),a*.30);}`;
/** 东西擦过护盾面时荡开的波纹。平时完全看不见。原文没写它被撞时的样子，只写核心发乳白色的光（432），这里照这个颜色推测 */
export class Shield {
  readonly o: THREE.Mesh; private m: THREE.ShaderMaterial; private hits: THREE.Vector4[];
  /** hits：第几秒、艇上的位置 [艇首方向, 高, 右舷]、强弱 */
  constructor(hits: readonly [number, readonly [number, number, number], number][]) {
    const H = this.hits = Array.from({ length: HITS }, (_, i) => { const q = hits[i]; if (!q) return new THREE.Vector4(0, 0, 0, 1e9); const l = Math.hypot(...q[1].map((v, c) => v / SHELL[c])); return new THREE.Vector4(q[1][0] / l, q[1][1] / l, q[1][2] / l, q[0]); });
    this.m = new THREE.ShaderMaterial({ name: '偏导护盾', uniforms: { ...LU, uT: { value: 0 }, uHit: { value: H }, uPow: { value: Array.from({ length: HITS }, (_, i) => hits[i]?.[2] ?? 0) } }, vertexShader: GVS, fragmentShader: GFS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true }); this.o = mesh(new THREE.SphereGeometry(1, 96, 56).scale(...SHELL), this.m, 12.5);
  }
  update(T: number, ship: THREE.Matrix4) { this.o.visible = this.hits.some(h => T >= h.w && T < h.w + 3.2); this.m.uniforms.uT.value = T; this.o.matrixAutoUpdate = false; this.o.matrix.copy(ship); this.o.matrixWorldNeedsUpdate = true; }
  dispose() { this.o.geometry.dispose(); this.m.dispose(); }
}

// ───────── 人 ─────────
/** 每人二十个数：aA 起点 xyz、第几秒开始；aB 终点 xyz、第几秒到；aC 之后跑到哪（s、t）、几秒到、到了以后的姿势；aD 被吹开多少 xyz、随机数；aE 方式、最后朝向、哪一边、身高倍数。
 * 方式：0 跳伞落到艇顶 1 在艇上跑，aA.w 起跑，aB.w 离开 2 被绞盘拉着往上，aD.x 从几秒起看得见 3 在地上跑 4 跳伞，被吹走
 * 哪一边：0 联盟的伞兵 1 军团 2 联盟的丛林兵团 */
export const MAN = 20;
const PATH = /* glsl */`
attribute vec4 aA,aB,aC,aD,aE;uniform float uT,uBlow;uniform mat4 uShip;
float bl(float t){return smoothstep(uBlow,uBlow+2.6,t)*(1.-smoothstep(uBlow+6.,uBlow+17.,t));}
/* P 脚下的位置，M 站在什么上面，pose 姿势，yaw 朝向，age 离开飞机几秒，cut 割断伞绳几秒 */
bool path(out vec3 P,out mat3 M,out float pose,out float yaw,out float age,out float cut){
 float T=uT,k=aE.x;M=mat3(1.);yaw=aD.w*6.283;age=T-aA.w;cut=-1.;pose=0.;mat3 S=mat3(uShip);
 if(k<.5||k>3.5){if(age<0.)return false;float tc=aB.w-(k<.5?1.7:0.);vec3 B=k<.5?(uShip*vec4(aB.xyz,1.)).xyz:aB.xyz;cut=T-tc;float top=k<.5?30.:0.;
  if(T<tc){float w=age/(tc-aA.w);P=mix(aA.xyz,B+vec3(0.,top,0.),w)-vec3(0.,24.*(1.-exp(-age*.9))*(1.-w),0.)+vec3(sin(T*.9+aD.w*40.),0.,cos(T*.7+aD.w*60.))*3.*(1.-w)+aD.xyz*bl(T)*(1.-w*w);return true;}
  if(k>3.5)return false;if(T<aB.w){float s=cut/1.7;P=B+vec3(0.,30.*(1.-s*s),0.);pose=5.;return true;}}
 if(k<1.5){if(k>.5&&T>aB.w)return false;float tr=k<.5?aB.w+.6:aA.w;vec3 a=aB.xyz,b=vec3(aC.x,aB.y,aC.y);vec2 d=b.xz-a.xz;float u=clamp((T-tr)/max(.1,aC.z-tr),0.,1.);M=S;P=(uShip*vec4(mix(a,b,u),1.)).xyz;yaw=atan(d.y,d.x);pose=T<tr?(k<.5?6.:aA.x):u<1.?1.:aC.w;if(u>=1.||T<tr&&k>.5)yaw=aE.y;return true;}
 float u=(T-aA.w)/(aB.w-aA.w);if(k<2.5){if(T<aD.x||u>=1.)return false;vec3 B=(uShip*vec4(aB.xyz,1.)).xyz;P=mix(aA.xyz,B,clamp(u,0.,1.));pose=4.;yaw=aD.w*6.283+.5*sin(T*.8+aD.w*30.);return true;}
 if(u<0.||u>1.)return false;P=mix(aA.xyz,aB.xyz,u);vec2 d=aB.xz-aA.xz;yaw=atan(d.y,d.x);pose=1.;return true;}
`, MVS = HEAD + PATH + /* glsl */`
attribute vec2 aK;uniform vec4 uQ[24];varying vec3 vN;varying vec2 vK;varying highp vec3 eRel;
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
void main(){
 vec3 P;mat3 M;float pose,yaw,age,cut;vK=vec2(aK.y,aE.z);if(!path(P,M,pose,yaw,age,cut)||aE.z>.5&&aE.z<1.5&&aK.y>2.5&&aK.y<3.5){${GONE}return;}
 int i=int(pose+.5)*3;vec4 a=uQ[i],b=uQ[i+1],c=uQ[i+2];float ph=uT*9.5+aD.w*50.;if(pose>.5&&pose<1.5){float s=sin(ph);a.z=.75*s;a.w=-.75*s;b.x=.35+.75*max(0.,cos(ph));b.y=.35+.75*max(0.,-cos(ph));a.y=.05*abs(cos(ph))-.05;}
 if(pose<.5||pose>3.5&&pose<4.5){float s=sin(uT*2.1+aD.w*50.);a.z+=.16*s;a.w-=.16*s;b.x+=.1*s;}
 vec3 p=position,n=normal;float k=aK.x,sd=p.z<0.?1.:0.;
 if(k>1.5&&k<5.5){float h=sd>.5?a.z:a.w,e=sd>.5?b.x:b.y;if(k>3.5){vec2 q=rot(p.xy-vec2(0.,.5),-e);p.xy=q+vec2(0.,.5);n.xy=rot(n.xy,-e);}p.xy=rot(p.xy-vec2(0.,.92),h)+vec2(0.,.92);n.xy=rot(n.xy,h);}
 else{if(k>5.5&&k<9.5){float h=sd>.5?b.z:b.w,e=sd>.5?c.x:c.y;if(k>7.5){vec2 q=rot(p.xy-vec2(0.,1.12),e);p.xy=q+vec2(0.,1.12);n.xy=rot(n.xy,e);}p.xy=rot(p.xy-vec2(0.,1.42),h)+vec2(0.,1.42);n.xy=rot(n.xy,h);/* 端枪时两手往中间收 */p.z*=mix(1.,.45,smoothstep(1.35,.9,position.y)*step(.5,pose)*step(pose,3.5));}
  else if(k>9.5){p.xy=rot(p.xy,c.w)+vec2(.34,c.z);n.xy=rot(n.xy,c.w);}p.xy=rot(p.xy-vec2(0.,.92),-a.x)+vec2(0.,.92);n.xy=rot(n.xy,-a.x);}
 p.y+=a.y;p*=aE.w;float cy=cos(yaw),sy=sin(yaw);p=vec3(p.x*cy-p.z*sy,p.y,p.x*sy+p.z*cy);n=vec3(n.x*cy-n.z*sy,n.y,n.x*sy+n.z*cy);
 if(pose<.5){float t=.16*sin(uT*1.3+aD.w*50.)+.5*bl(uT)*step(0.,age);vec2 q=rot(vec2(p.x,p.y-8.),t);p.x=q.x;p.y=q.y+8.;}
 vec4 mv=modelViewMatrix*vec4(P+M*p,1.);vN=normalize(mat3(modelMatrix)*(M*n));${REL}gl_Position=projectionMatrix*mv;}`;
const LIT = /* glsl */`
vec3 shade(vec3 alb,vec3 N,float gloss){vec3 up=normalize(eRel+uCam),V=-normalize(eRel);Sky s=skyAt(eRel,up);float d=max(0.,dot(N,uSun)),h=dot(N,up)*.5+.5,f=pow(1.-max(0.,dot(N,V)),4.);return air(alb/PI*(s.sun*d+s.sky*mix(.42,1.,h)+s.moon*max(0.,dot(N,uSun)*-.5+.5))+s.sky/PI*(gloss*(.25+f)*mix(.3,1.,h)),eRel);}`;
const MFS = /* glsl */`
uniform vec3 uCol[18];varying vec3 vN;varying vec2 vK;varying highp vec3 eRel;
${COMMON}
#include <lighting>
${LIT}
void main(){int i=int(vK.y+.5)*6+int(vK.x+.5);vec3 a=uCol[i];gl_FragColor=vec4(shade(a,normalize(vN),vK.x>1.5&&vK.x<4.5?.10:.03),1.);}`;
const CVS = HEAD + PATH + /* glsl */`
attribute float aG;varying vec3 vN;varying vec2 vK;varying highp vec3 eRel;
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
void main(){vec3 P;mat3 M;float pose,yaw,age,cut;if(aE.x>.5&&aE.x<3.5||uT<aA.w){${GONE}return;}bool on=path(P,M,pose,yaw,age,cut);if(aE.x>3.5&&!on||cut>7.){${GONE}return;}
 float op=smoothstep(.7,1.9,age),go=max(cut,0.);if(cut>0.&&aE.x<.5)P=(uShip*vec4(aB.xyz,1.)).xyz+vec3(5.,0.,-3.3)*go*(1.-exp(-go*.6))+vec3(0.,30.+1.5*go,0.);
 vec3 p=position,n=normal;float dome=step(0.,aG);p.xz*=mix(.12,1.,op)*mix(1.,.55,smoothstep(0.,5.,go));if(dome>.5){p.y=mix(4.5,8.,op)+p.y*mix(2.2,1.,op)*mix(1.,.5,smoothstep(1.,6.,go))+.14*sin(uT*5.+aG*2.1+aD.w*40.)*op;}else{if(go>.05){${GONE}return;}p.y=mix(1.5,mix(4.5,8.,op),p.y);}
 float cy=cos(yaw),sy=sin(yaw);p=vec3(p.x*cy-p.z*sy,p.y,p.x*sy+p.z*cy);n=vec3(n.x*cy-n.z*sy,n.y,n.x*sy+n.z*cy);float t=.16*sin(uT*1.3+aD.w*50.)+.5*bl(uT)+.5*smoothstep(0.,3.,go);vec2 q=rot(vec2(dot(p.xz,vec2(cy,sy)),p.y-8.),t),o=p.xz-vec2(cy,sy)*dot(p.xz,vec2(cy,sy));p=vec3(vec2(cy,sy)*q.x+o,q.y+8.).xzy;
 vec4 mv=modelViewMatrix*vec4(P+p,1.);vN=normalize(mat3(modelMatrix)*n);vK=vec2(aG,aD.w);${REL}gl_Position=projectionMatrix*mv;}`;
const CFS = /* glsl */`
uniform vec3 uCloth[2];varying vec3 vN;varying vec2 vK;varying highp vec3 eRel;
${COMMON}
#include <lighting>
${LIT}
void main(){vec3 N=normalize(vN),V=-normalize(eRel);float in_=gl_FrontFacing?0.:1.;if(vK.x<-.5){gl_FragColor=vec4(shade(vec3(.05),N,0.),1.);return;}vec3 a=mix(uCloth[0],uCloth[1],step(.5,fract(floor(vK.x)*.5)*2.-.25)*.85)*(.9+.2*vK.y);vec3 up=normalize(eRel+uCam);Sky s=skyAt(eRel,up);vec3 c=shade(a*mix(1.,.55,in_),in_>.5?-N:N,.02)+air(a*a/PI*(s.sun*.18+s.sky*.35)*in_,eRel)-air(vec3(0.),eRel)*in_;gl_FragColor=vec4(c,1.);}`;

/** 姿势表，每个姿势十二个数：上身前倾、整体升降、左腿、右腿；左膝、右膝、左肩、右肩；左肘、右肘、枪多高、枪口抬多少（弧度，米） */
const POSES = [
  /* 0 吊在伞下 */ [.05, 0, .35, -.05, .5, .25, 2.75, 2.6, .35, .5, 1.05, -1.2], /* 1 跑 */ [.3, 0, 0, 0, 0, 0, .75, .35, 1, 1.35, 1.22, .15],
  /* 2 站着瞄准 */ [.14, -.03, .35, -.28, .3, .12, 1.35, .75, .35, 1.3, 1.47, 0], /* 3 跪着瞄准 */ [.12, -.43, 1.5, -.1, 1.5, 1.55, 1.35, .75, .35, 1.3, 1.45, .02],
  /* 4 吊在绳上 */ [-.05, 0, .55, .1, .9, .4, 2.9, 2.95, .2, .25, 1.05, -1.3], /* 5 往下跳 */ [.1, 0, .7, .5, .9, .8, 1.9, 1.7, .5, .6, 1.1, .5], /* 6 落地蹲住 */ [.6, -.46, 1.5, .9, 2, 1.9, .7, .4, .4, 1.2, 1.1, .1],
  /* 7 趴着 */ [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1.2, 0]];
/** 人体模特：没有五官。position、normal、aK（哪一节，什么材料：0 衣服 1 头和手 2 枪和靴子 3 外骨骼 4 头盔 5 标志） */
function body(): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], K: number[] = [], I: number[] = [], tube = (R: number[][], part: number, mat: number, n = 7) => { const f = P.length / 3; for (let i = 0; i < R.length; i++) { const [x, y, z, a, b] = R[i], [x0, y0, , a0] = R[Math.max(0, i - 1)], [x1, y1, , a1] = R[Math.min(R.length - 1, i + 1)], sl = -(a1 - a0) / (Math.hypot(y1 - y0, x1 - x0) || 1) * Math.sign(y1 - y0 || 1); for (let j = 0; j < n; j++) { const w = j / n * 6.2832, c = Math.cos(w), s = Math.sin(w), l = Math.hypot(1, sl); P.push(x + c * a, y, z + s * b); N.push(c / l, sl / l, s / l); K.push(part, mat); } } for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < n; j++) { const a = f + i * n + j, b = f + i * n + (j + 1) % n; I.push(a, a + n, b + n, a, b + n, b); } };
  const box = (c: number[], h: number[], part: number, mat: number) => { for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const f = P.length / 3, u = (a + 1) % 3, v = (a + 2) % 3; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const o = [0, 0, 0], n = [0, 0, 0]; o[a] = s * h[a]; o[u] = p * h[u]; o[v] = q * h[v]; n[a] = s; P.push(c[0] + o[0], c[1] + o[1], c[2] + o[2]); N.push(...n); K.push(part, mat); } s > 0 ? I.push(f, f + 1, f + 2, f, f + 2, f + 3) : I.push(f, f + 2, f + 1, f, f + 3, f + 2); } };
  tube([[0, .88, 0, .11, .15], [0, 1.02, 0, .115, .145], [.01, 1.22, 0, .135, .19], [0, 1.4, 0, .11, .19], [0, 1.48, 0, .05, .07]], 0, 0, 9); tube([[0, 1.46, 0, .05, .05], [.01, 1.56, 0, .08, .068], [.01, 1.66, 0, .1, .08], [0, 1.74, 0, .075, .06], [0, 1.77, 0, .01, .01]], 1, 1, 8); tube([[-.005, 1.64, 0, .125, .11], [-.005, 1.73, 0, .11, .1], [-.005, 1.79, 0, .06, .055], [-.005, 1.805, 0, .005, .005]], 1, 4, 9);
  for (const e of [-1, 1]) { const o = e > 0 ? 1 : 0; tube([[0, .95, e * .09, .09, .085], [0, .72, e * .1, .085, .08], [0, .48, e * .1, .062, .06]], 2 + o, 0); tube([[0, .52, e * .1, .062, .06], [-.01, .34, e * .1, .062, .056], [0, .1, e * .1, .045, .042]], 4 + o, 0); box([.05, .055, e * .1], [.14, .055, .05], 4 + o, 2); tube([[0, 1.43, e * .2, .06, .055], [0, 1.28, e * .225, .055, .05], [0, 1.1, e * .235, .045, .043]], 6 + o, 0); tube([[0, 1.14, e * .235, .046, .044], [0, .9, e * .235, .034, .032]], 8 + o, 0); box([0, .84, e * .235], [.035, .055, .022], 8 + o, 1);
    box([0, .72, e * .2], [.035, .22, .018], 2 + o, 3); box([0, .3, e * .175], [.03, .2, .016], 4 + o, 3); box([0, .5, e * .195], [.06, .06, .025], 2 + o, 3); box([0, 1.28, e * .3], [.028, .15, .016], 6 + o, 3); box([0, 1.02, e * .295], [.025, .12, .014], 8 + o, 3); box([0, 1.45, e * .24], [.09, .035, .075], 0, 3); }
  box([-.2, 1.2, 0], [.085, .22, .15], 0, 3); box([-.17, .98, 0], [.05, .06, .19], 0, 3); box([.135, 1.2, 0], [.03, .13, .12], 0, 2); box([.01, 1.36, .262], [.05, .05, .006], 6, 5); box([.01, 1.36, -.262], [.05, .05, .006], 6, 5);
  box([.12, 0, 0], [.24, .035, .022], 10, 2); box([.5, .012, 0], [.2, .012, .012], 10, 2); box([-.2, -.03, 0], [.12, .045, .018], 10, 2); box([.1, -.12, 0], [.03, .09, .015], 10, 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(K), 2)); g.setIndex(I); return g;
}
/** 降落伞：十六幅的伞衣和八根伞绳。aG 第几幅，负数是绳子 */
function canopy(): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], G: number[] = [], I: number[] = [], n = 16, m = 5, R = 4.4; for (let j = 0; j < n; j++) for (let i = 0; i <= m; i++) for (const q of [0, .5, 1]) { const a = (j + q) / n * 6.2832, e = i / m * 1.32, k = q === .5 ? 1.045 : 1, r = R * Math.sin(.06 + e) * k, y = (Math.cos(e) - .25) * R * .62; P.push(Math.cos(a) * r, y, Math.sin(a) * r); const b = (q - .5) * .5; N.push(Math.cos(a + b) * Math.sin(e), Math.cos(e), Math.sin(a + b) * Math.sin(e)); G.push(j); }
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) for (let q = 0; q < 2; q++) { const a = (j * (m + 1) + i) * 3 + q, b = a + 3; I.push(a, a + 1, b + 1, a, b + 1, b); }
  for (let j = 0; j < 8; j++) { const a = j / 8 * 6.2832 + .2, c = Math.cos(a), s = Math.sin(a), f = P.length / 3, r = R * .98, w = .02; for (const [x, y, z] of [[c * .2 - s * w, 0, s * .2 + c * w], [c * .2 + s * w, 0, s * .2 - c * w], [c * r + s * w, 1, s * r - c * w], [c * r - s * w, 1, s * r + c * w]]) { P.push(x, y, z); N.push(c, 0, s); G.push(-1); } I.push(f, f + 1, f + 2, f, f + 2, f + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('aG', new THREE.BufferAttribute(new Float32Array(G), 1)); g.setIndex(I); return g;
}
const many = (b: THREE.BufferGeometry, d: Float32Array): THREE.InstancedBufferGeometry => { const g = new THREE.InstancedBufferGeometry(); g.index = b.index; for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); const N = d.length / MAN; ['aA', 'aB', 'aC', 'aD', 'aE'].forEach((n, c) => { const a = new Float32Array(N * 4); for (let i = 0; i < N; i++) for (let e = 0; e < 4; e++) a[i * 4 + e] = d[i * MAN + c * 4 + e]; inst(g, n, a); }); g.instanceCount = N; return g; };
type Rgb = [number, number, number];
export class Troops {
  readonly o = new THREE.Group(); private ms: THREE.ShaderMaterial[];
  constructor(d: Float32Array, blow: number, /** 三边各六种材料 */ col: Rgb[], cloth: [Rgb, Rgb]) {
    const u = { ...LU, uT: { value: 0 }, uBlow: { value: blow }, uShip: { value: new THREE.Matrix4() } }, V = (c: Rgb) => new THREE.Vector3(...c), jump: number[] = []; for (let i = 0; i < d.length; i += MAN) if (d[i + 16] === 0 || d[i + 16] === 4) jump.push(...d.subarray(i, i + MAN));
    const a = new THREE.ShaderMaterial({ name: '战场上的人', uniforms: { ...u, uQ: { value: POSES.flatMap(p => [0, 4, 8].map(k => new THREE.Vector4(p[k], p[k + 1], p[k + 2], p[k + 3]))) }, uCol: { value: col.map(V) } }, vertexShader: MVS, fragmentShader: MFS, side: THREE.DoubleSide }), c = new THREE.ShaderMaterial({ name: '降落伞', uniforms: { ...u, uCloth: { value: cloth.map(V) } }, vertexShader: CVS, fragmentShader: CFS, side: THREE.DoubleSide });
    this.ms = [a, c]; this.o.add(mesh(many(body(), d), a, 1), mesh(many(canopy(), new Float32Array(jump)), c, 1));
  }
  /** ship：艇上坐标到场地坐标 */
  update(T: number, ship: THREE.Matrix4) { this.ms[0].uniforms.uT.value = T; (this.ms[0].uniforms.uShip.value as THREE.Matrix4).copy(ship); }
  dispose() { for (const m of this.o.children as THREE.Mesh[]) m.geometry.dispose(); for (const m of this.ms) m.dispose(); }
}

// ───────── 绳子 ─────────
/** 每根八个数：地上的一头 xyz、第几秒射出；艇上的一头 s、y、t、几秒到 */
export const ROPE = 8;
const RVS = HEAD + /* glsl */`
attribute vec4 aA,aB;uniform float uT,uPx;uniform mat4 uShip;varying float vE,vA;varying highp vec3 eRel;
void main(){float g=(uT-aA.w)/aB.w;if(g<=0.){${GONE}return;}g=min(g,1.);vec3 B=mix(aA.xyz,(uShip*vec4(aB.xyz,1.)).xyz,g);float u=position.x*.5+.5;vec3 p=mix(aA.xyz,B,u);p.y-=sin(u*3.1416)*6.*(1.-g*.6);vec4 mv=modelViewMatrix*vec4(p,1.);vec3 d=(modelViewMatrix*vec4(B-aA.xyz,0.)).xyz,s=normalize(cross(d,mv.xyz));vE=position.y;float hw=max(.045,uPx*-mv.z*.8);vA=sqrt(.045/hw);mv.xyz+=s*position.y*hw;${REL}gl_Position=projectionMatrix*mv;}`;
const RFS = /* glsl */`
varying float vE,vA;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){vec3 up=normalize(eRel+uCam);Sky s=skyAt(eRel,up);gl_FragColor=vec4(air(vec3(.10,.10,.105)/PI*(s.sun*.4+s.sky*(.8-.3*abs(vE))),eRel),vA);}`;
export class Ropes {
  readonly o: THREE.Mesh; private m: THREE.ShaderMaterial;
  constructor(d: Float32Array) { const g = new THREE.InstancedBufferGeometry(), P: number[] = [], I: number[] = [], S = 12, N = d.length / ROPE; for (let i = 0; i <= S; i++) P.push(i / S * 2 - 1, -1, 0, i / S * 2 - 1, 1, 0); for (let i = 0; i < S; i++) { const k = i * 2; I.push(k, k + 2, k + 3, k, k + 3, k + 1); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); ['aA', 'aB'].forEach((n, c) => { const a = new Float32Array(N * 4); for (let i = 0; i < N; i++) for (let e = 0; e < 4; e++) a[i * 4 + e] = d[i * ROPE + c * 4 + e]; inst(g, n, a); }); g.instanceCount = N;
    this.m = new THREE.ShaderMaterial({ name: '钩锁', uniforms: { ...LU, uT: { value: 0 }, uPx: { value: 1e-3 }, uShip: { value: new THREE.Matrix4() } }, vertexShader: RVS, fragmentShader: RFS, side: THREE.DoubleSide, transparent: true, depthWrite: false }); this.o = mesh(g, this.m, 1); }
  update(T: number, px: number, ship: THREE.Matrix4) { const u = this.m.uniforms; u.uT.value = T; u.uPx.value = px; u.uShip.value.copy(ship); }
  dispose() { this.o.geometry.dispose(); this.m.dispose(); }
}

// ───────── 旗 ─────────
const FVS = HEAD + /* glsl */`
uniform float uT;varying vec2 vU;varying vec3 vN;varying highp vec3 eRel;
void main(){vU=uv;float x=uv.x,w=x*x,a=x*9.-uT*5.5,b=x*5.+uv.y*3.-uT*3.7;vec3 p=position;p.z+=w*(.55*sin(a)+.35*sin(b));p.x-=.25*w;p.y-=.35*w+.12*w*sin(b);float dz=w*(.55*9.*cos(a)+.35*5.*cos(b))/5.+2.*x*(.55*sin(a)+.35*sin(b))/5.,dy=w*.35*3.*cos(b)/3.2;vN=normalize(mat3(modelMatrix)*vec3(-dz,-dy,1.));vec4 mv=modelViewMatrix*vec4(p,1.);${REL}gl_Position=projectionMatrix*mv;}`;
const FFS = /* glsl */`
uniform sampler2D uTex;varying vec2 vU;varying vec3 vN;varying highp vec3 eRel;
${COMMON}
#include <lighting>
${LIT}
void main(){vec3 a=texture2D(uTex,gl_FrontFacing?vU:vec2(1.-vU.x,vU.y)).rgb;gl_FragColor=vec4(shade(a*(.94+.06*sin(vU.x*900.)*sin(vU.y*600.)),normalize(vN)*(gl_FrontFacing?1.:-1.),.02),1.);}`;
/** 近五米长的旗，旗杆那一边在原点，往 +x 飘 */
export function banner(tex: THREE.Texture): { o: THREE.Mesh; set(T: number): void; dispose(): void } { const g = new THREE.PlaneGeometry(4.9, 3.1, 36, 12).translate(2.45, 0, 0), m = new THREE.ShaderMaterial({ name: '联盟旗', uniforms: { ...LU, uTex: { value: tex }, uT: { value: 0 } }, vertexShader: FVS, fragmentShader: FFS, side: THREE.DoubleSide }), o = mesh(g, m, 1); return { o, set(T) { m.uniforms.uT.value = T; }, dispose() { g.dispose(); m.dispose(); tex.dispose(); } }; }
