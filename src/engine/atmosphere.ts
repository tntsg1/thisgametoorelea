// 大气散射（Hillaire 2020 的做法）。透过率、多次散射、天光辐照度是小表；天空视图和空气透视每帧重算。
// 太空和地面共用同一个积分函数 march，所以蓝边、天空、远山的雾色是同一套，过渡高度没有跳变。着色器里长度单位是公里。
import * as THREE from 'three';
import { R, type V3 } from '../shared/geo.ts';
import { dot, eastNorth, len, norm } from '../shared/vec.ts';
import { Pass, target } from './gl.ts';
import { COMMON, U } from './shared.ts';

const v3 = (a: number, b: number, c: number) => ({ value: new THREE.Vector3(a, b, c) });
/** 大气参数。雾、沙尘由 uHazeS/uHazeE（每公里散射、消光）和 uHazeH（厚度，公里）控制，可以逐帧连续变化。 */
export const AU = {
  uRay: v3(5.802e-3, 13.558e-3, 33.1e-3), uMieS: v3(3.996e-3, 3.996e-3, 3.996e-3), uMieE: v3(4.44e-3, 4.44e-3, 4.44e-3), uOzo: v3(.65e-3, 1.881e-3, .085e-3), uHazeS: v3(0, 0, 0), uHazeE: v3(1e-9, 1e-9, 1e-9), uHazeH: { value: .8 },
  uMoon: v3(0, -1, 0), uMoonE: v3(0, 0, 0), uCE: v3(1, 0, 0), uCN: v3(0, 1, 0), uCU: v3(0, 0, 1), uCR: { value: 6372 }, uAPm: { value: 200 }, uSpace: { value: 0 }, /** 高空俯拍时压低薄雾的比例，相当于航拍照片的去雾 */ uClear: { value: 1 },
  tTr: { value: null as THREE.Texture | null }, tMs: { value: null as THREE.Texture | null }, tIrr: { value: null as THREE.Texture | null }, tSky: { value: null as THREE.Texture | null }, tApL: { value: null as THREE.Texture | null }, tApT: { value: null as THREE.Texture | null }, tAtm: { value: null as THREE.Texture | null }, uSid: { value: new THREE.Vector2(1, 0) },
};
/** 场景材质要用的那部分：六张表拼成一张图集，只占一个贴图单元 */
export const AUM = Object.fromEntries(Object.entries(AU).filter(([k]) => !['tTr', 'tMs', 'tIrr', 'tSky', 'tApL', 'tApT'].includes(k))) as Record<string, THREE.IUniform>;
const SW = 256, SH = 160, AW = 40, AH = 64, AZ = 32, AC = 8, AR = AZ / AC, TW = AW * AC * 2, TH = AH * AR + SH;

export const ATM = /* glsl */`
#ifndef PI
#define PI 3.14159265359
#endif
const float RG=6371.,RT=6471.;
uniform vec3 uRay,uMieS,uMieE,uOzo,uHazeS,uHazeE,uMoon,uMoonE,uCE,uCN,uCU;uniform float uHazeH,uCR,uAPm,uSpace,uClear;
#ifdef LUTGEN
uniform sampler2D tTr,tMs,tIrr,tSky,tApL,tApT;
#define A_TR(u) textureLod(tTr,u,0.)
#define A_MS(u) textureLod(tMs,u,0.)
#define A_IR(u) textureLod(tIrr,u,0.)
#define A_SK(u) textureLod(tSky,u,0.)
#define A_PL(u) textureLod(tApL,u,0.)
#define A_PT(u) textureLod(tApT,u,0.)
#else
uniform sampler2D tAtm;
vec4 atl(vec2 u,vec4 b){return textureLod(tAtm,(b.xy+u*b.zw)/vec2(${TW}.,${TH}.),0.);}
#define A_TR(u) atl(u,vec4(260.,${AH * AR}.,256.,64.))
#define A_MS(u) atl(u,vec4(260.,${AH * AR + 66}.,32.,32.))
#define A_IR(u) atl(u,vec4(300.,${AH * AR + 66}.,64.,16.))
#define A_SK(u) atl(u,vec4(1.,${AH * AR}.,${SW}.,${SH}.))
#define A_PL(u) atl(u,vec4(0.,0.,${AW * AC}.,${AH * AR}.))
#define A_PT(u) atl(u,vec4(${AW * AC}.,0.,${AW * AC}.,${AH * AR}.))
#endif
void medium(float h,out vec3 sR,out vec3 sM,out vec3 ext){h=max(h,0.);float r=exp(-h/8.),m=exp(-h/1.2),z=exp(-h/uHazeH),o=max(0.,1.-abs(h-25.)/15.);sR=uRay*r;sM=uMieS*m+uHazeS*z;ext=sR+uMieE*m+uHazeE*z+uOzo*o;}
vec2 trUV(float r,float mu){float H=sqrt(RT*RT-RG*RG),rho=sqrt(max(0.,r*r-RG*RG)),d=max(0.,-r*mu+sqrt(max(0.,r*r*(mu*mu-1.)+RT*RT))),a=RT-r,b=rho+H;return vec2(clamp((d-a)/(b-a),0.,1.)*(255./256.)+.5/256.,clamp(rho/H,0.,1.)*(63./64.)+.5/64.);}
/** 从高度 r 处朝天顶角余弦 mu 看出去到大气顶的透过率，太阳落到地平线以下时平滑归零 */
vec3 sunTr(float r,float mu){r=max(r,RG+.001);vec3 o=vec3(1);if(r>=RT){float c=-sqrt(max(0.,1.-RT*RT/(r*r)));if(mu<=c){float pr=r*sqrt(max(0.,1.-mu*mu));if(pr<RG)o=vec3(0);else{o=A_TR(trUV(pr,0.)).rgb;o*=o;}}}
 else{float c=-sqrt(max(0.,1.-RG*RG/(r*r)));o=A_TR(trUV(r,mu)).rgb*smoothstep(-.006,.006,mu-c);}return o;}
vec3 msL(float r,float mu){return A_MS(vec2(clamp(mu*.5+.5,0.,1.)*(31./32.)+.5/32.,clamp((r-RG)/(RT-RG),0.,1.)*(31./32.)+.5/32.)).rgb;}
float phR(float c){return 3./(16.*PI)*(1.+c*c);}
float phM(float c){const float g=.8;float k=3./(8.*PI)*(1.-g*g)/(2.+g*g);return k*(1.+c*c)/pow(max(1e-4,1.+g*g-2.*g*c),1.5);}
/** 距离 o 最近点的参数和距离平方；用投影向量求，镜头很远时也不丢精度 */
vec2 sph(vec3 o,vec3 d,float R2){float b=-dot(o,d);vec3 q=o+d*b;float s=R2*R2-dot(q,q);if(s<0.)return vec2(1.,-1.);s=sqrt(s);return vec2(b-s,b+s);}
/** 三种按高度指数衰减的密度（空气、气溶胶、雾霾）在一段路上的平均值，按两端高度解析求得，步数少也不出条纹 */
vec3 denA(vec3 e0,vec3 e1,float dh){vec3 H=vec3(8.,1.2,uHazeH);return mix((e0+e1)*.5,H*(e0-e1)/(abs(dh)<1e-5?1e-5:dh),step(vec3(.08),abs(dh)/H));}
/** 沿 o+d*t 从 t0 到 t1 积分。步点向离地最近处加密。L 为散射进来的光（已乘光源辐照度），T 为透过率 */
void march(vec3 o,vec3 d,float t0,float t1,int n,float jit,out vec3 L,out vec3 T){
 L=vec3(0);T=vec3(1);if(t1<=t0)return;float tp=clamp(-dot(o,d),t0,t1);int na=int(float(n)*clamp((tp-t0)/(t1-t0),0.,1.)+.5);if(tp-t0>.001*(t1-t0))na=max(na,3);else na=0;if(t1-tp>.001*(t1-t0))na=min(na,n-3);else na=n;
 float cs=dot(d,uSun),cm=dot(d,uMoon),pr=phR(cs),pm=phM(cs),qr=phR(cm),qm=phM(cm);bool mo=uMoonE.g>0.&&min(dot(normalize(o+d*t0),uSun),dot(normalize(o+d*t1),uSun))<.15;float ha=max(0.,length(o+d*t0)-RG);vec3 e0=exp(-ha/vec3(8.,1.2,uHazeH));
 for(int i=0;i<n;i++){float a,b;if(i<na){float x=float(i)/float(na),y=float(i+1)/float(na);a=tp-(tp-t0)*(1.-x)*(1.-x);b=tp-(tp-t0)*(1.-y)*(1.-y);}else{float x=float(i-na)/float(n-na),y=float(i-na+1)/float(n-na);a=tp+(t1-tp)*x*x;b=tp+(t1-tp)*y*y;}
  float dt=b-a;vec3 p=o+d*(a+dt*jit);float r=length(p),h=r-RG,hb=max(0.,length(o+d*b)-RG);vec3 e1=exp(-hb/vec3(8.,1.2,uHazeH)),e=denA(e0,e1,hb-ha),sR=uRay*e.x,sM=uMieS*e.y+uHazeS*e.z,ex=sR+uMieE*e.y+uHazeE*e.z+uOzo*max(0.,1.-abs(h-25.)/15.);ha=hb;e0=e1;vec3 up=p/r;float mu=dot(up,uSun);vec3 S=(sunTr(r,mu)*(sR*pr+sM*pm)+msL(r,mu)*(sR+sM))*uSunE;
  if(mo){float mm=dot(up,uMoon);S+=(sunTr(r,mm)*(sR*qr+sM*qm)+msL(r,mm)*(sR+sM))*uMoonE;}
  vec3 st=exp(-ex*dt);L+=T*(S-S*st)/max(ex,1e-7);T*=st;}}
vec2 skyUV(vec3 d){float mu=clamp(dot(d,uCU),-1.,1.),vh=sqrt(max(0.,uCR*uCR-RG*RG)),be=acos(clamp(vh/uCR,-1.,1.)),zh=PI-be,a=acos(mu),v;if(a<zh){v=1.-sqrt(max(0.,1.-a/zh));v=v*.5*(1.-1./${SH}.)+.25/${SH}.;}else v=.5+.5/${SH}.+sqrt(clamp((a-zh)/be,0.,1.))*(.5-1./${SH}.);return vec2(atan(dot(d,uCE),dot(d,uCN))/(2.*PI)+.5,v);}
vec3 skyRad(vec3 d){return A_SK(skyUV(d)).rgb;}
/** 空气透视：rel 为相对镜头的位置（米），uv 为屏幕坐标。返回散射光，T 为透过率 */
vec3 airLut(vec2 uv,float km,out vec3 T){float z=log(1.+km/uAPm*402.43)/6.*${AZ}.;z=min(z,${AZ}.-.001);float i=floor(z),f=z-i;vec2 q=(clamp(uv,0.,1.)*vec2(${AW - 1}.,${AH - 1}.)+.5)/vec2(${AW}.,${AH}.);
#define SL(k) (q+vec2(mod((k),${AC}.),floor((k)/${AC}.)))/vec2(${AC}.,${AR}.)
 vec3 b=A_PL(SL(i)).rgb,B=A_PT(SL(i)).rgb,a=vec3(0),A=vec3(1);if(i>0.){a=A_PL(SL(i-1.)).rgb;A=A_PT(SL(i-1.)).rgb;}T=mix(A,B,f);return mix(a,b,f);}
vec3 airMarch(vec3 rel,float jit,out vec3 T){vec3 o=uCam*1e-3;float D=length(rel)*1e-3;vec3 d=rel*1e-3/D;vec2 s=sph(o,d,RT);T=vec3(1);if(s.y<0.)return vec3(0);float t1=min(s.y,D),c=abs(dot(d,normalize(o+d*t1)));vec3 L;march(o,d,max(s.x,0.),t1,int(mix(12.,5.,smoothstep(.08,.45,c))+.5),.5,L,T);return L;}
vec3 airTo(vec3 rel,vec2 uv,float jit,out vec3 T){vec3 L=vec3(0);T=vec3(1);if(uSpace<1.)L=airLut(uv,length(rel)*1e-3,T);if(uSpace>0.){vec3 t2,l2=airMarch(rel,jit,t2);L=mix(L,l2,uSpace);T=mix(T,t2,uSpace);}
 float k=mix(uClear,1.,smoothstep(.2,.9,1.-T.g));T=mix(vec3(1),T,mix(.35,1.,k));return L*k;}
/** 水平面上来自整个天空的辐照度（不含直射） */
vec3 skyIrrH(float r,float mu){return A_IR(vec2(clamp(sqrt(clamp(mu*.8333+.1667,0.,1.)),0.,1.)*(63./64.)+.5/64.,clamp(sqrt(clamp((r-RG)/40.,0.,1.)),0.,1.)*(15./16.)+.5/16.)).rgb;}
`;
const LUT = '#define LUTGEN\n' + COMMON + ATM + 'layout(location=0) out vec4 o;\n';
const TR_FS = LUT + /* glsl */`void main(){vec2 q=(v*vec2(256.,64.)-.5)/vec2(255.,63.);float H=sqrt(RT*RT-RG*RG),rho=H*q.y,r=sqrt(rho*rho+RG*RG),a=RT-r,b=rho+H,d=a+q.x*(b-a),mu=d<1e-4?1.:clamp((H*H-rho*rho-d*d)/(2.*r*d),-1.,1.);vec3 s=vec3(0);const int N=48;float dt=d/float(N);for(int i=0;i<N;i++){float t=(float(i)+.5)*dt,h=sqrt(r*r+t*t+2.*r*mu*t)-RG;vec3 x,y,e;medium(h,x,y,e);s+=e*dt;}o=vec4(exp(-s),1.);}`;
const MS_FS = LUT + /* glsl */`void main(){vec2 q=(v*32.-.5)/31.;float mu=q.x*2.-1.,r=RG+.01+q.y*(RT-RG-.02);vec3 sun=vec3(sqrt(max(0.,1.-mu*mu)),mu,0.),L=vec3(0),F=vec3(0);const int A=8;for(int i=0;i<A*A;i++){float th=acos(1.-2.*(float(i/A)+.5)/float(A)),ph=2.*PI*(float(i%A)+.5)/float(A);vec3 d=vec3(sin(th)*cos(ph),cos(th),sin(th)*sin(ph)),p=vec3(0,r,0);vec2 g=sph(p,d,RG),s=sph(p,d,RT);float t=s.y;bool gr=g.y>0.&&g.x>0.;if(gr)t=g.x;vec3 T=vec3(1);const int N=20;float dt=t/float(N);for(int k=0;k<N;k++){vec3 x=p+d*(float(k)+.3)*dt;float R1=length(x);vec3 sR,sM,e;medium(R1-RG,sR,sM,e);vec3 sc=sR+sM,S=sunTr(R1,dot(x/R1,sun))*sc/(4.*PI),st=exp(-e*dt);L+=T*(S-S*st)/max(e,1e-7);F+=T*(sc-sc*st)/max(e,1e-7);T*=st;}
 if(gr){vec3 x=normalize(p+d*t);float m=dot(x,sun);L+=T*sunTr(RG+.01,m)*max(0.,m)*.3/PI;}}
 L/=float(A*A);F/=float(A*A);o=vec4(L/(1.-min(F,vec3(.98))),1.);}`;
const IRR_FS = LUT + /* glsl */`void main(){vec2 q=(v*vec2(64.,16.)-.5)/vec2(63.,15.);float x=q.x*q.x,mu=clamp((x-.1667)/.8333,-1.,1.),r=RG+.02+q.y*q.y*40.;vec3 sun=vec3(sqrt(max(0.,1.-mu*mu)),mu,0.),E=vec3(0);for(int i=0;i<48;i++){float u=(float(i/8)+.5)/6.,ph=2.*PI*(float(i%8)+.5)/8.,ct=sqrt(1.-u),st=sqrt(u);vec3 d=vec3(st*cos(ph),ct,st*sin(ph)),p=vec3(0,r,0);float t=sph(p,d,RT).y;vec3 T=vec3(1);float c=dot(d,sun),a=phR(c),b=phM(c);const int N=14;for(int k=0;k<N;k++){float a0=float(k)/float(N),a1=float(k+1)/float(N);a0*=a0;a1*=a1;float dt=(a1-a0)*t;vec3 y=p+d*(a0*t+dt*.5);float R1=length(y);vec3 sR,sM,e;medium(R1-RG,sR,sM,e);float m=dot(y/R1,sun);vec3 S=sunTr(R1,m)*(sR*a+sM*b)+msL(R1,m)*(sR+sM),s=exp(-e*dt);E+=T*(S-S*s)/max(e,1e-7);T*=s;}}o=vec4(E*PI/48.,1.);}`;
const SKY_FS = LUT + /* glsl */`void main(){float vh=sqrt(max(0.,uCR*uCR-RG*RG)),be=acos(clamp(vh/uCR,-1.,1.)),zh=PI-be,a;if(v.y<.5){float c=clamp((v.y-.25/${SH}.)/(.5*(1.-1./${SH}.)),0.,1.);c=1.-c;a=zh*(1.-c*c);}else{float c=clamp((v.y-.5-.5/${SH}.)/(.5-1./${SH}.),0.,1.);a=zh+be*c*c;}float ph=(v.x-.5)*2.*PI;vec3 d=normalize(uCU*cos(a)+(uCE*sin(ph)+uCN*cos(ph))*sin(a)),p=uCU*uCR;vec2 s=sph(p,d,RT),g=sph(p,d,RG-.5);float t0=max(0.,s.x),t1=s.y;if(g.y>0.&&g.x>0.)t1=g.x;vec3 L,T;march(p,d,t0,t1,30,.5,L,T);o=vec4(L,1.);}`;
const AP_FS = LUT + /* glsl */`layout(location=1) out vec4 o1;uniform mat4 uIPV;void main(){vec2 px=floor(v*vec2(${AW * AC}.,${AH * AR}.)),c=floor(px/vec2(${AW}.,${AH}.)),q=(px-c*vec2(${AW}.,${AH}.))/vec2(${AW - 1}.,${AH - 1}.);float k=c.x+c.y*${AC}.+1.;vec4 w=uIPV*vec4(q*2.-1.,.5,1.);vec3 d=normalize(w.xyz/w.w);float D=(exp(6.*k/${AZ}.)-1.)/402.43*uAPm;vec3 p=uCU*uCR;vec2 s=sph(p,d,RT);vec3 L=vec3(0),T=vec3(1);if(s.y>0.)march(p,d,max(0.,s.x),min(s.y,D),6+int(k*.55),.5,L,T);o=vec4(L,1.);o1=vec4(T,1.);}`;
const PACK_FS = /* glsl */`layout(location=0) out vec4 o;uniform sampler2D a,b,c,d,e,f;void main(){ivec2 p=ivec2(gl_FragCoord.xy),q=p-ivec2(0,${AH * AR});o=vec4(0,0,0,1);if(q.y<0){o=p.x<${AW * AC}?texelFetch(a,p,0):texelFetch(b,p-ivec2(${AW * AC},0),0);}else if(q.x<258)o=texelFetch(c,ivec2((q.x+${SW - 1})%${SW},q.y),0);else if(q.x>=260&&q.x<516&&q.y<64)o=texelFetch(d,q-ivec2(260,0),0);else if(q.y>=66&&q.y<98&&q.x>=260&&q.x<292)o=texelFetch(e,q-ivec2(260,66),0);else if(q.y>=66&&q.y<82&&q.x>=300&&q.x<364)o=texelFetch(f,q-ivec2(300,66),0);}`;
/** 天空背景：散射光、日轮、月亮、星星。画在最远处，只填没有几何体的像素 */
export const SKY_DRAW = /* glsl */`
uniform vec2 uSid;
float starf(vec3 d,float n,float th){vec3 a=abs(d),q;float f;if(a.x>a.y&&a.x>a.z){q=vec3(d.y,d.z,a.x);f=d.x>0.?0.:1.;}else if(a.y>a.z){q=vec3(d.x,d.z,a.y);f=d.y>0.?2.:3.;}else{q=vec3(d.x,d.y,a.z);f=d.z>0.?4.:5.;}vec2 p=q.xy/q.z*n,i=floor(p);float s=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=i+vec2(x,y);float h=h21(c+f*71.3+n);if(h>th){vec2 o=h22(c+f*13.7)-.5;float m=pow((h-th)/(1.-th),9.)*1.8+.05,e=length(p-c-.5-o*.8)/n;s+=m*exp(-pow(e/max(uPix*.62,.00025),2.));}}return s;}
float vn2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
vec4 skyBg(vec3 d,float jit){vec3 o=uCam*1e-3,L=vec3(0),T=vec3(1);vec2 s=sph(o,d,RT),g=sph(o,d,RG);bool hit=g.y>0.&&g.x>0.;
 if(uSpace<1.)L=skyRad(d);if(uSpace>0.&&s.y>0.){vec3 l;float te=hit?g.x:s.y;march(o,d,max(0.,s.x),te,20,jit,l,T);L=mix(L,l,uSpace);T=mix(vec3(1),T,uSpace);}
 if(!hit){float r=uCR,mu=dot(d,uCU);vec3 Tv=uSpace<1.?mix(A_TR(trUV(clamp(r,RG,RT-.01),mu)).rgb,T,uSpace):T;
  float cs=dot(d,uSun),an=acos(clamp(cs,-1.,1.));const float SR=.00465;if(an<SR*1.6){float x=an/SR,e=1.-smoothstep(1.-uPix/SR,1.+uPix/SR,x),l=1.-.6*(1.-sqrt(max(0.,1.-x*x)));L+=uSunE*Tv*e*l*2600.;}
  float cm=dot(d,uMoon);if(cm>.9998){vec3 mx=normalize(cross(uMoon,vec3(0,1,0))),my=cross(mx,uMoon);vec2 q=vec2(dot(d,mx),dot(d,my))/.0048;float r2=dot(q,q);if(r2<1.1){float z=sqrt(max(0.,1.-r2));vec3 n=mx*q.x+my*q.y-uMoon*z;float li=smoothstep(-.02,.25,dot(n,uSun))*(.75+.25*smoothstep(.3,.7,fract(sin(dot(floor(q*7.),vec2(12.9,78.2)))*437.5)));L+=Tv*vec3(1.,.96,.88)*(li*.55+.004)*smoothstep(1.02,.94,sqrt(r2));}}
  vec3 sd=vec3(d.x*uSid.x-d.z*uSid.y,d.y,d.x*uSid.y+d.z*uSid.x);float st=starf(sd,48.,.90)+starf(sd,150.,.93)*.3;vec3 gn=normalize(vec3(.35,.55,-.75));float mw=exp(-pow(dot(sd,gn)*3.2,2.));L+=Tv*(vec3(.85,.92,1.)*st*.020+vec3(.55,.6,.75)*mw*.00035*(.35+.75*vn2(sd.xy*9.+sd.z*5.)+.45*vn2(sd.yx*23.-sd.z*11.)));}
 return vec4(L,mix(.3,s.y>0.?1.-smoothstep(.97,.995,T.g):0.,uSpace));}`;

export class Atmosphere {
  private tr = target(256, 64); private ms = target(32, 32); private irr = target(64, 16); private sky = target(SW, SH, { wrapS: THREE.RepeatWrapping }); private ap = target(AW * AC, AH * AR, { count: 2 } as any);
  private pTr: Pass; private pMs: Pass; private pIrr: Pass; private pSky: Pass; private pAp: Pass; private pack = target(TW, TH); private pPack: Pass; private key = ''; private ipv = { value: new THREE.Matrix4() };
  constructor(private r: THREE.WebGLRenderer) {
    const u = { ...U, ...AU }, no = (k: keyof typeof AU) => ({ ...u, [k]: { value: null } }); // 不能一边写一张表一边把它绑成输入
    this.pTr = new Pass(TR_FS, no('tTr')); this.pMs = new Pass(MS_FS, no('tMs')); this.pIrr = new Pass(IRR_FS, no('tIrr')); this.pSky = new Pass(SKY_FS, no('tSky')); this.pAp = new Pass(AP_FS, { ...u, tApL: { value: null }, tApT: { value: null }, uIPV: this.ipv });
    this.pPack = new Pass(PACK_FS, { a: { value: this.ap.textures[0] }, b: { value: this.ap.textures[1] }, c: { value: this.sky.texture }, d: { value: this.tr.texture }, e: { value: this.ms.texture }, f: { value: this.irr.texture } }); AU.tAtm.value = this.pack.texture;
    AU.tTr.value = this.tr.texture; AU.tMs.value = this.ms.texture; AU.tIrr.value = this.irr.texture; AU.tSky.value = this.sky.texture; AU.tApL.value = this.ap.textures[0]; AU.tApT.value = this.ap.textures[1];
  }
  /** pv：相机相对坐标的投影 × 视图。每帧在画场景前调用。 */
  update(pos: V3, ipv: THREE.Matrix4) {
    const r = this.r, L = len(pos), u = norm(pos), [e, n] = eastNorth(u), alt = (L - R) / 1e3; AU.uCU.value.set(...u); AU.uCE.value.set(...e); AU.uCN.value.set(...n); AU.uCR.value = Math.max(6371.002, L / 1e3); this.ipv.value.copy(ipv);
    const q = Math.min(1, Math.max(0, Math.log(Math.max(.2, alt) / .3) / Math.log(40))); AU.uClear.value = 1 - .84 * q * q * (3 - 2 * q); AU.uSpace.value = Math.min(1, Math.max(0, (alt - 45) / 30)); AU.uAPm.value = Math.min(1600, Math.max(60, Math.sqrt(Math.max(0, L * L - R * R)) / 1e3 + 340));
    const k = [AU.uHazeS, AU.uHazeE, AU.uMieS, AU.uMieE].map(x => x.value.toArray().map(v => v.toPrecision(3))).join() + AU.uHazeH.value.toPrecision(3); const fresh = k !== this.key; /* 首次也把天空和空气透视各画一遍：驱动第一次真正绘制时还会再编译，留到下降途中会卡一下 */ if (fresh) { this.key = k; this.pTr.run(r, this.tr); this.pMs.run(r, this.ms); this.pIrr.run(r, this.irr); }
    if (AU.uSpace.value < 1 || fresh) { this.pSky.run(r, this.sky); this.pAp.run(r, this.ap); } if (fresh || AU.uSpace.value < 1) this.pPack.run(r, this.pack);
  }
  /** 太阳在地平线上的余弦（镜头所在处） */
  static sunMu(pos: V3) { return dot(norm(pos), U.uSun.value.toArray()); }
}
