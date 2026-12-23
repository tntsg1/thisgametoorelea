// 成像：时间抗锯齿（可从较低分辨率放大）、屏幕空间遮蔽、泛光、自动曝光、色调映射、锐化。
import { GRADE_GLSL } from '../shared/style.ts';
import * as THREE from 'three';
import { LEVELS } from './scaler.ts';
import type { V3 } from '../shared/geo.ts';
import { sub } from '../shared/vec.ts';
import { Pass, target } from './gl.ts';
import { EU } from './lighting.ts';
const NEAR = .15, halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = i / b | 0; } return r; };
const AO_FS = /* glsl */`uniform highp sampler2D tD;uniform vec2 uRes,uTan;uniform float uFrame;out vec4 o;
// 位置和深度都取同一个像素的中心。半分辨率的像素中心正好落在四个深度像素之间，直接取样会忽上忽下，平地上出现横纹
vec3 T(ivec2 i){float d=texelFetch(tD,clamp(i,ivec2(0),ivec2(uRes)-1),0).r;return vec3(((vec2(i)+.5)/uRes*2.-1.)*uTan,1.)*(d<=0.?1e12:${NEAR}/d);}
vec3 P(vec2 u){return T(ivec2(u*uRes));}
void main(){vec2 px=1./uRes;ivec2 I=ivec2(gl_FragCoord.xy)*2;vec3 p=T(I);float z=p.z;if(z>4e6){o=vec4(1.,40.,0.,1.);return;}vec3 a=T(I+ivec2(1,0)),b=T(I-ivec2(1,0)),c=T(I+ivec2(0,1)),d=T(I-ivec2(0,1));vec2 v0=(vec2(I)+.5)*px;
 vec3 X=abs(a.z-p.z)<abs(p.z-b.z)?a-p:p-b,Y=abs(c.z-p.z)<abs(p.z-d.z)?c-p:p-d,N=normalize(cross(Y,X));if(dot(N,p)>0.)N=-N;
 vec2 g=gl_FragCoord.xy;float n1=fract(52.9829189*fract(dot(g,vec2(.06711056,.00583715)))+uFrame*.61803399),n2=fract(n1*7.13+.37*mod(g.x+2.*g.y,4.)),occ=0.;float R=min(.055*z,60.+.012*z);float rs=R/z/uTan.y*.5;rs=clamp(rs,4.*px.y,.09);
 const int D=3,S=4;for(int i=0;i<D;i++){float an=(float(i)+n1)*3.14159265/float(D);vec2 dir=vec2(cos(an)*uRes.y/uRes.x,sin(an))*rs;
  for(int s=0;s<2;s++){float h=0.;for(int k=0;k<S;k++){float t=(float(k)+n2)/float(S);t=t*t+.03;vec2 u=v0+(s==0?dir:-dir)*t;if(min(u.x,u.y)<0.||max(u.x,u.y)>1.)break;vec3 q=P(u)-p;float l=length(q);float w=clamp(1.-l*l/(R*R*2.2),0.,1.);h=max(h,(dot(q,N)/max(l,1e-6)-.06)*w);}occ+=h;}}
 o=vec4(clamp(1.-occ/float(D*2)*1.55,0.,1.),log2(z),0.,1.);}`;
const AOB_FS = /* glsl */`uniform highp sampler2D t;uniform vec2 uPx;out vec4 o;void main(){vec2 c=textureLod(t,v,0.).rg;float s=c.x*1e-3,w=1e-3;for(int y=-1;y<3;y++)for(int x=-1;x<3;x++){vec2 a=textureLod(t,v+(vec2(x,y)-.5)*uPx,0.).rg;float k=exp(-abs(a.y-c.y)*30.);s+=a.x*k;w+=k;}o=vec4(s/w,c.y,0.,1.);}`;
/** 按位判断非数和无穷大。写成 !(x<1e9) 会被编译器改写而失效 */
const BAD = 'bool bad(vec3 c){return any(equal(floatBitsToUint(c)&0x7f800000u,uvec3(0x7f800000u)));}';
const TAA_FS = /* glsl */`${BAD}
uniform sampler2D tC,tH;uniform highp sampler2D tD;uniform vec2 uRes,uOut,uJit,uTan;uniform mat4 uPrev,uCamM;uniform float uReset,uStill,uFresh;uniform sampler2D tX;out vec4 o;float uExp=1.;
vec3 Y(vec3 c){return vec3(.25*c.r+.5*c.g+.25*c.b,.5*c.r-.5*c.b,-.25*c.r+.5*c.g-.25*c.b);}vec3 C(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
vec3 enc(vec3 c){c*=uExp;return c/(1.+max(c.r,max(c.g,c.b)));}vec3 dec(vec3 c){return c/max(1e-4,1.-max(c.r,max(c.g,c.b)))/uExp;}
vec4 hist(vec2 u){vec2 p=u*uOut,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,a=(c-1.)/uOut,b=(c+w2/w12)/uOut,d=(c+2.)/uOut;
 vec4 r=textureLod(tH,vec2(b.x,a.y),0.)*w12.x*w0.y+textureLod(tH,vec2(a.x,b.y),0.)*w0.x*w12.y+textureLod(tH,b,0.)*w12.x*w12.y+textureLod(tH,vec2(d.x,b.y),0.)*w3.x*w12.y+textureLod(tH,vec2(b.x,d.y),0.)*w12.x*w3.y;float k=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;return max(r/k,0.);}
void main(){uExp=max(1e-4,texelFetch(tX,ivec2(0),0).r);vec2 q=v*uRes,pc=floor(q+uJit);ivec2 m=ivec2(uRes)-1;float sc=uOut.x/uRes.x;vec3 s=vec3(0),m1=vec3(0),m2=vec3(0),mn=vec3(9),mx=vec3(-9);float w=0.,wn=0.,wm=0.,al=0.,dm=0.;
 for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ivec2 i=clamp(ivec2(pc)+ivec2(x,y),ivec2(0),m);vec4 c4=texelFetch(tC,i,0);if(bad(c4.rgb))c4=vec4(0,0,0,1);vec3 c=Y(enc(c4.rgb));vec2 e=(pc+vec2(x,y)+.5-uJit-q);float d2=dot(e,e),k=exp(-2.3*d2*mix(1.,sc*sc,.6)),g=exp(-.9*d2);s+=c*k;w+=k;al+=c4.a*k;m1+=c*g;m2+=c*c*g;wm+=g;wn=max(wn,exp(-2.*d2*sc*sc));if(x==0||y==0){dm=max(dm,texelFetch(tD,i,0).r);mn=min(mn,c);mx=max(mx,c);}}
 s/=w;al/=w;m1/=wm;m2/=wm;vec3 dir=mat3(uCamM)*vec3((v*2.-1.)*uTan,-1.);vec4 pp=uPrev*vec4(dir,dm/${NEAR});vec2 u=pp.xy/pp.w*.5+.5;
 if(uReset>.5||pp.w<=0.||min(u.x,u.y)<0.||max(u.x,u.y)>1.){o=vec4(dec(C(clamp(s,mn,mx))),al);return;}
 float mv=length((u-v)*uOut);vec3 sd=sqrt(max(vec3(0),m2-m1*m1));float gm=mix(1.75,1.05,clamp(mv*.12,0.,1.))+uStill*1.2;vec4 h4=hist(u);vec3 h=Y(enc(h4.rgb)),lo=m1-gm*sd,hi=m1+gm*sd,ce=.5*(lo+hi),ex=max(.5*(hi-lo),vec3(1e-4)),d=h-ce,r=abs(d/ex);float mm=max(r.x,max(r.y,r.z));if(mm>1.)h=ce+d/mm;
 float a=mix(.11,.05,uStill)*wn+.012;a=max(clamp(a*(1.+min(mv*.03,1.)),.01,.35),uFresh*(.4+.6*wn));if(mm>1.)a=min(.3,a+.03*min(mm-1.,3.));vec3 c=mix(h,clamp(s,mn,mx),a);o=vec4(dec(C(c)),mix(h4.a,al,a));}`;
const DOWN_FS = /* glsl */`${BAD}
uniform sampler2D t;uniform vec2 uPx;uniform float uFirst;uniform sampler2D tX;out vec4 o;float uExp=1.;vec4 S(float x,float y){vec4 c=textureLod(t,v+vec2(x,y)*uPx,0.);if(uFirst>.5)c.rgb=bad(c.rgb)?vec3(0):clamp(c.rgb,vec3(0),vec3(60./uExp));return c;}float K(vec4 c){return uFirst>.5?1./(1.+max(c.r,max(c.g,c.b))*uExp*.5):1.;}
void main(){uExp=max(1e-4,texelFetch(tX,ivec2(0),0).r);vec4 a=S(-1.,-1.),b=S(1.,-1.),c=S(-1.,1.),d=S(1.,1.),e=S(-2.,-2.),f=S(0.,-2.),g=S(2.,-2.),h=S(-2.,0.),i=S(0.,0.),j=S(2.,0.),k=S(-2.,2.),l=S(0.,2.),m=S(2.,2.);vec4 q0=(a+b+c+d)*.25,q1=(e+f+h+i)*.25,q2=(f+g+i+j)*.25,q3=(h+i+k+l)*.25,q4=(i+j+l+m)*.25;float w0=.5*K(q0),w1=.125*K(q1),w2=.125*K(q2),w3=.125*K(q3),w4=.125*K(q4);o=(q0*w0+q1*w1+q2*w2+q3*w3+q4*w4)/(w0+w1+w2+w3+w4);}`;
const UP_FS = /* glsl */`uniform sampler2D t,u;uniform vec2 uPx;uniform float uK;out vec4 o;void main(){vec3 s=vec3(0);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)s+=textureLod(t,v+vec2(x,y)*uPx,0.).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(mix(textureLod(u,v,0.).rgb,s/16.,uK),1.);}`;
/** 测光：取画面亮度的幂平均，偏向亮部，太空的黑底不计入；单点亮度有上限，亮窗和灯不会把四周压成全黑；夜里目标亮度更低，看起来仍是夜晚 */
const EXP_FS = /* glsl */`uniform sampler2D t,p;uniform float uDt,uReset,uBias;uniform vec2 uRef;uniform float uCap;out vec4 o;void main(){float s=0.,w=0.;for(int y=0;y<9;y++)for(int x=0;x<16;x++){vec2 u=(vec2(x,y)+.5)/vec2(16.,9.);vec4 c=textureLod(t,u,0.);vec2 q=u-.5;float k=clamp(c.a,0.,1.)*exp(-dot(q,q)*2.2),l=clamp(dot(c.rgb,vec3(.2126,.7152,.0722)),1e-7,uCap);s+=k*pow(l,.4);w+=k;}float old=texelFetch(p,ivec2(0),0).r,L=w>1.?pow(s/w,2.5):.18;L=exp2(mix(log2(L),log2(max(uRef.x,1e-7)),uRef.y));float ev=clamp((log2(L)+11.)/9.,0.,1.),key=mix(.030,.235,smoothstep(0.,1.,ev)),e=clamp(key/L*uBias,.12,110.);if(!(old>0.)||uReset>.5)o=vec4(e,L,0.,1.);else{float r=e<old?3.2:1.6;o=vec4(exp2(mix(log2(old),log2(e),1.-exp(-uDt*r))),L,0.,1.);}}`;
const OUT_FS = /* glsl */`uniform sampler2D t,b,x;uniform vec2 uPx;uniform float uBloom,uSharp,uLook,uFrame;out vec4 o;
vec3 agx(vec3 c){const mat3 I=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859),O=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
 const mat3 A=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956),Z=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187);c=I*(A*c);c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 q=c*c,r=q*q;c=15.5*r*q-40.14*r*c+31.96*r-6.868*q*c+.4298*q+.1191*c-.00232;
 // 略加反差和饱和度
 vec3 p=clamp(c,0.,1.);p=mix(p,p*p*(3.-2.*p),.68);float l=dot(p,vec3(.2126,.7152,.0722));p=l+(p-l)*1.30;
 c=O*p;c=pow(max(c,0.),vec3(2.2));return clamp(Z*c,0.,1.);}
vec3 col(vec2 u,float e){return textureLod(t,u,0.).rgb*e;}
void main(){float e=texelFetch(x,ivec2(0),0).r;vec3 c=col(v,e);if(uSharp>0.){vec3 a=col(v+vec2(uPx.x,0.),e),q=col(v-vec2(uPx.x,0.),e),r=col(v+vec2(0.,uPx.y),e),d=col(v-vec2(0.,uPx.y),e),mn=min(c,min(min(a,q),min(r,d))),mx=max(c,max(max(a,q),max(r,d)));vec3 k=(a+q+r+d)*.25;c=clamp(c+(c-k)*uSharp,mn*.8,mx*1.15);}
 vec3 gl=textureLod(b,v,0.).rgb*e;
 // 局部曝光：按周围平均亮度轻微提暗部、压亮部；夜里去饱和并偏冷；过亮的颜色按最大分量压缩，灯和窗户保留色相
 float la=clamp(lum(gl)/.17,.06,12.),gn=pow(la,-.24+.13*(1.-smoothstep(4.,30.,e)));c=mix(c,gl,uBloom)*gn;{float q0=lum(c);c=mix(mix(vec3(q0),c,.62),c,smoothstep(0.,.10,q0));}float nt=smoothstep(12.,90.,e),cl=lum(c);c=mix(c,mix(vec3(cl),c,.45)*vec3(.80,.93,1.22),nt*(1.-smoothstep(.15,.9,cl))*(1.-smoothstep(.4,.7,(c.r-c.b)/max(1e-5,max(c.r,max(c.g,c.b))))));/* 暖色的灯不去色：远处的城镇灯光虽暗，仍是橙黄的 */vec2 q=v-.5;c*=1.-dot(q,q)*.12;{float q=max(c.r,max(c.g,c.b));if(q>1.2)c*=(1.2+.45*log(q/1.2))/q;}vec3 s=agx(c);s=mix(s*12.92,1.055*pow(max(s,1e-6),vec3(1./2.4))-.055,step(.0031308,s));s=grade(clamp(s,0.,1.),uLook);
 float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+uFrame*5.588238,vec2(.06711056,.00583715)))),n2=fract(52.9829189*fract(dot(gl_FragCoord.yx+uFrame*3.137,vec2(.06711056,.00583715))));s+=(n+n2-1.)*(1./255.);o=vec4(s,1.);}
`.replace('vec3 agx(', 'float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}\n' + GRADE_GLSL + '\nvec3 agx(');
const PICK_FS = 'uniform highp sampler2D tD;uniform vec2 uP;out vec4 o;void main(){o=vec4(textureLod(tD,uP,0.).r);}';
const LV = 6;
export class Post {
  /** 主画面目标，每档一套。启动时都分配好，换档只切换引用：换档时重新分配会让那一帧多花约 100 毫秒 */
  private sets = LEVELS.map(() => ({ rt: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), ao: [0, 1].map(() => target(4, 4, { format: THREE.RGFormat })) }));
  /** 当前档 */ level = 0; get rt() { return this.sets[this.level].rt; } /** 正常档的尺寸，云的缓存按它分配 */ get base() { return this.sets[0].rt; } private get ao() { return this.sets[this.level].ao; } private aoTex: THREE.Texture | null = null; private ready = 1; private sized = 0; private h = [0, 1].map(() => target(4, 4)); private bl = Array.from({ length: LV }, () => target(4, 4)); private up = Array.from({ length: LV - 1 }, () => target(4, 4)); private ex = [0, 1].map(() => target(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })); private pk = target(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private u: Record<string, THREE.IUniform>; private p: Record<string, Pass>; private n = 0; private fresh = 0; private reset = 3; private prev = { pos: [0, 0, 0] as V3, pv: new THREE.Matrix4(), ok: false }; private still = 0; private tmp = new THREE.Matrix4();
  /** 测光时单点亮度的上限 */ readonly cap = { value: 1e9 };
  readonly jitter = new THREE.Vector2(); /** x：按太阳高度估出的中等地面亮度；y：测光时它占的比重，让雪地保持白、森林保持暗 */ readonly ref = new THREE.Vector2(.1, 0); scale = .8; look = 1; lookT = 1; aoOn = true; exposure = 1; w = 0; hh = 0; bias = 1;
  constructor(private r: THREE.WebGLRenderer) {
    const u = this.u = { tD: { value: this.rt.depthTexture }, tC: { value: this.rt.texture }, tH: { value: null }, uRes: { value: new THREE.Vector2() }, uOut: { value: new THREE.Vector2() }, uJit: { value: this.jitter }, uTan: { value: new THREE.Vector2() }, uPrev: { value: new THREE.Matrix4() }, uCamM: { value: new THREE.Matrix4() }, uReset: { value: 1 }, tX: { value: null }, uStill: { value: 0 }, /** 切镜头后第几帧的倒数：头几十帧按平均值累积，第一帧的抖动图案不会拖一两秒才褪掉 */ uFresh: { value: 0 }, uFrame: EU.uFrame }, f = (v: unknown) => ({ value: v }), t = () => f(null) as THREE.IUniform, V = () => f(new THREE.Vector2());
    this.p = { ao: new Pass(AO_FS, u), aob: new Pass(AOB_FS, { t: t(), uPx: V() }), taa: new Pass(TAA_FS, u), down: new Pass(DOWN_FS, { t: t(), uPx: V(), uFirst: f(0), tX: u.tX }), up: new Pass(UP_FS, { t: t(), u: t(), uPx: V(), uK: f(.6) }), exp: new Pass(EXP_FS, { t: t(), p: t(), uDt: f(.016), uReset: f(1), uBias: f(1), uRef: { value: this.ref }, uCap: this.cap }), out: new Pass(OUT_FS, { t: t(), b: t(), x: t(), uPx: V(), uBloom: f(.05), uSharp: f(.35), uLook: f(0), uFrame: EU.uFrame }), pick: new Pass(PICK_FS, { tD: u.tD, uP: V() }) };
  }
  /** 输出分辨率（像素）。渲染分辨率 = 输出 × scale */
  size(w: number, h: number) {
    const rw = Math.max(4, Math.round(w * this.scale)), rh = Math.max(4, Math.round(h * this.scale)), now = performance.now();
    if (this.w !== w || this.hh !== h || this.base.width !== rw || this.base.height !== rh) {
      const out = this.w !== w || this.hh !== h; this.w = w; this.hh = h; this.alloc(0); this.ready = 1; this.sized = now; this.level = 0; this.prev.ok = false; this.bindSet();
      if (out) { for (const a of this.h) a.setSize(w, h); this.bl.forEach((b, i) => b.setSize(Math.max(1, w >> i + 1), Math.max(1, h >> i + 1))); this.up.forEach((b, i) => b.setSize(Math.max(1, w >> i + 1), Math.max(1, h >> i + 1))); this.reset = 2; }
    } else if (this.ready < LEVELS.length && now - this.sized > 400) { this.alloc(this.ready++); this.sized = now - 300; } // 拖动窗口时尺寸一直在变，停下来再分配其余各档
  }
  private alloc(l: number) { const { rt, ao } = this.sets[l], k = this.scale * LEVELS[l], w = Math.max(4, Math.round(this.w * k)), h = Math.max(4, Math.round(this.hh * k)); rt.setSize(w, h); for (const a of ao) a.setSize(w >> 1, h >> 1); if (l) for (const t of [rt, ...ao]) { this.r.setRenderTarget(t); this.r.clear(); } }
  /** 换到某一档；还没分配好就用已有的最低档 */
  use(l: number) { l = Math.min(l, this.ready - 1); if (l === this.level) return; this.level = l; this.bindSet(); }
  private bindSet() { const { width: w, height: h } = this.rt; this.u.tC.value = this.rt.texture; this.u.tD.value = this.rt.depthTexture; this.u.uRes.value.set(w, h); this.u.uOut.value.set(this.w, this.hh); EU.uVp.value.set(1 / w, 1 / h); }
  cut() { this.reset = 2; }
  /** 把画面缓存还给显卡；尺寸还记着，下次画到时 Three.js 会照原样重建 */
  free() { for (const { rt, ao } of this.sets) for (const t of [rt, ...ao]) t.dispose(); for (const t of [...this.h, ...this.bl, ...this.up]) t.dispose(); this.prev.ok = false; this.reset = 2; }
  /** 画场景之前：给投影矩阵加亚像素抖动，并算好取上一帧遮蔽用的矩阵 */
  begin(cam: THREE.PerspectiveCamera, pos: V3) {
    this.n++; EU.uFrame.value = this.n % 1024; const N = Math.max(8, Math.round(8 / (this.scale * LEVELS[this.level]) ** 2)), i = this.n % N + 1, { width: W, height: H } = this.rt; this.jitter.set(halton(i, 2) - .5, halton(i, 3) - .5); cam.projectionMatrix.elements[8] = -2 * this.jitter.x / W; cam.projectionMatrix.elements[9] = -2 * this.jitter.y / H;
    const d = sub(pos, this.prev.pos); EU.uAoOn.value = this.aoOn && this.prev.ok ? 1 : 0; EU.tAO.value = this.aoTex ?? this.ao[1].texture; EU.tPrev.value = this.h[1 - (this.n & 1)].texture; EU.uAoM.value.copy(this.prev.pv).multiply(this.tmp.makeTranslation(d[0], d[1], d[2])); this.u.uPrev.value.copy(EU.uAoM.value);
  }
  /** 画场景之后：出图。pv 为不带抖动的相机相对投影视图矩阵 */
  end(cam: THREE.PerspectiveCamera, pos: V3, pv: THREE.Matrix4, dt: number, moving: boolean, canvas: THREE.WebGLRenderTarget | null = null) {
    const { r, u, p } = this, i = this.n & 1, H = this.h[i], X = this.ex[i], ty = Math.tan(cam.fov * Math.PI / 360); cam.projectionMatrix.elements[8] = cam.projectionMatrix.elements[9] = 0; u.uTan.value.set(ty * cam.aspect, ty); u.uCamM.value.copy(cam.matrixWorld); this.still = moving ? 0 : Math.min(1, this.still + dt * 2); u.uStill.value = this.still; u.uReset.value = this.reset > 0 ? 1 : 0; this.fresh = this.reset > 0 ? 1 : this.fresh + 1; u.uFresh.value = 1 / this.fresh;
    if (this.aoOn) { p.ao.run(r, this.ao[0]); const a = p.aob.u; a.t.value = this.ao[0].texture; a.uPx.value.set(1 / this.ao[0].width, 1 / this.ao[0].height); p.aob.run(r, this.ao[1]); this.aoTex = this.ao[1].texture; }
    u.tH.value = this.h[1 - i].texture; u.tX.value = this.ex[1 - i].texture; p.taa.run(r, H); let src = H; const D = p.down.u; this.bl.forEach((b, k) => { D.t.value = src.texture; D.uPx.value.set(1 / src.width, 1 / src.height); D.uFirst.value = k ? 0 : 1; p.down.run(r, b); src = b; });
    const E = p.exp.u; E.t.value = this.bl[4].texture; E.p.value = this.ex[1 - i].texture; E.uDt.value = dt; E.uReset.value = this.reset > 0 ? 1 : 0; E.uBias.value = this.bias; p.exp.run(r, X);
    let s = this.bl[LV - 1].texture; for (let k = LV - 2; k >= 0; k--) { const a = p.up.u; a.t.value = s; a.u.value = this.bl[k].texture; const b = this.bl[k + 1]; a.uPx.value.set(1 / b.width, 1 / b.height); p.up.run(r, this.up[k]); s = this.up[k].texture; }
    this.look += Math.sign(this.lookT - this.look) * Math.min(Math.abs(this.lookT - this.look), dt * 2); const o = p.out.u; o.t.value = H.texture; o.b.value = s; o.x.value = X.texture; o.uPx.value.set(1 / this.w, 1 / this.hh); o.uLook.value = this.look; p.out.run(r, canvas);
    if (this.reset > 0) this.reset--; this.prev.pos = [...pos]; this.prev.pv.copy(pv); this.prev.ok = true;
  }
  /** 读回当前曝光，只供调试 */
  async meter() { const b = new Float32Array(4); await this.r.readRenderTargetPixelsAsync(this.ex[this.n & 1], 0, 0, 1, 1, b); return this.exposure = b[0]; }
  /** 读屏幕某点的视深（米），读回要等一两帧；天空返回 Infinity */
  async depth(x: number, y: number) { (this.p.pick.u.uP.value as THREE.Vector2).set(x, 1 - y); this.p.pick.run(this.r, this.pk); const b = new Float32Array(4); await this.r.readRenderTargetPixelsAsync(this.pk, 0, 0, 1, 1, b); return b[0] > 0 ? NEAR / b[0] : Infinity; }
}
