// 云、城市低云和薄雾。远处和太空用球壳云图（全分辨率，画在水面之后）；镜头附近在低分辨率里步进体积云。
// 两者读同一张覆盖图和同一组三维噪声，按距离过渡，所以从太空推到地面时云的位置不变。云影由一张随镜头移动的小图提供给所有材质。
import * as THREE from 'three';
import { EDGE } from '../shared/fog.ts';
import { D2R, R, site, type V3 } from '../shared/geo.ts';
import { cross, dot, norm, scale } from '../shared/vec.ts';
import { Paint, Pass, target } from './gl.ts';
import { CSU, EU, LU } from './lighting.ts';
import { COMMON, SHELL_H, U } from './shared.ts';
import type { Cut } from '../../contracts/world.ts';
import type { Sky as Weather } from './weather.ts';

const NEAR = .15, B0 = 1500, T0 = 4700, SM = 512, SPAN = 96e3, /** 三维噪声每边的格数 */ N3 = 128, /** 照亮云底的城镇最多几处 */ TOWNS = 6; // 主云层上下界（海拔，米）；云影图边长和覆盖范围
/** 一处低云和薄雾 */
export interface Low { siteKey: string; x: number; z: number; /** 云底和云顶，相对城市地面 */ base: number; top: number; /** 从一半处开始变稀，到这里散尽 */ radius: number; /** 城市地面海拔。不写就在启动时查询，只有清泉市的高程那时已经载入 */ ground?: number; /** 云顶的轮廓：0 像雾一样慢慢变淡，1 一团一团 */ crisp: number; /** 正中这么多米以内没有低云：清泉市市中心只有母巢的孢子 */ hole?: number; /** 薄雾的倍数；先减去 thin，晴天白天就没有雾，也不花时间算 */ mist: number; thin: number; /** 天气里低云量的倍数 */ much: number; /** 清晨、冬天比平时多几成 */ dawn: number; winter: number; /** 从这一章起才有 */ from?: number }
export const LOWCLOUDS: Low[] = [
  /* 低云只围着市中心的巨楼，到北郊的城镇已经散尽 */ { siteKey: 'qingquan:', x: 0, z: 18000, base: 250, top: 620, radius: 17e3, crisp: 0, mist: 1, thin: 0, much: 1, dawn: 0, winter: 0, from: -1, hole: 5200 },
  /* 理想城在海边：海雾抬起来的低云一直铺到海上，豪宅的窗外能看到云海（652），冬天常有又低又厚的云（514）。云顶压在矮塔的空中花园（749 米）下面；高度和清晨最浓是推测 */ { siteKey: 'lixiang:', x: 0, z: 0, base: 330, top: 690, radius: 32e3, ground: 46, crisp: 1, mist: .8, thin: 3.2e-5, much: .8, dawn: 1.1, winter: .4 },
];
/** 步进低云最远到这么远；镜头离得更远时整段关掉，别处不用为它花时间 */ const REACH = 7e4;
/** 镜头该看哪一处的低云，和按距离算的量（0–1）。c 是各处中心的方向 */
export const lowAt = (pos: V3, c: V3[]): [number, number] => { let k = 0, m = 1e12; const L = Math.hypot(...pos) || 1; c.forEach((d, i) => { const r = R * Math.hypot(pos[0] / L - d[0], pos[1] / L - d[1], pos[2] / L - d[2]) - LOWCLOUDS[i].radius; if (r < m) { m = r; k = i; } }); return [k, 1 - Math.min(1, Math.max(0, (m - REACH + 8e3) / 8e3))]; };
/** 灰雾贴地处每米消光：能见度两三百米 */ const BANK_K = 1.0e-2;
const lonLat = (lon: number, lat: number): V3 => { const a = lon * Math.PI / 180, b = lat * Math.PI / 180, c = Math.cos(b); return [c * Math.sin(a), Math.sin(b), c * Math.cos(a)]; };
/** 某处此刻的低云量 */
export const lowAmount = (L: Low, w: Pick<Weather, 'low' | 'dawn' | 'winter'>) => Math.min(.85, w.low * L.much * (1 + L.dawn * w.dawn + L.winter * w.winter));

const v3 = () => ({ value: new THREE.Vector3() }), v4 = (a = 0, b = 0, c = 0, d = 0) => ({ value: new THREE.Vector4(a, b, c, d) });
/** 荒漠上空云少：落霞、大荒漠各一个椭圆，中心和两个半轴（度），k 是正中间减掉几成。山脉以南不减 */ const ARID = [{ lon: 89, lat: 38.2, a: 16.5, b: 8.6, k: .45 }, { lon: 22, lat: 2, a: 38, b: 34, k: .8 }] as const;
export const CU: Record<string, THREE.IUniform> = {
  tCov: { value: null }, tC3: { value: null }, /** 当地覆盖目标、权重、浓度、积雨云程度 */ uCW: v4(.3, 0, 1, 0), /** 主云层比平原上高多少米 */ uLift: { value: 0 }, /** 自动天气：各地的云量直接用覆盖图。整张图往东移多少圈、云量上限 */ uCov: { value: new THREE.Vector2(0, 9) }, uCL: v3(), uCWind: v3(), /** 低云：云底、云顶（海拔）、半径、量 */ uLow: v4(), uLowC: v3(), /** 镜头在楼里时，低云从多远处开始画：屋里不能起雾 */ uLowN: { value: 0 }, uLowG: { value: .28 }, /** 云顶的轮廓：0 慢慢变淡，1 一团一团 */ uHole: { value: 0 }, uLowS: { value: 0 }, /** 薄雾：每米消光、底面海拔、厚度、是不是固定在地上的一片（圆心 uLowC、半径 uLow.z） */ uFog: v4(), /** 固定的那片雾：雾底往哪边升高，每米升多少 */ uFogN: v3(), uFogC: { value: new THREE.Vector3(1, 1, 1) }, uVol: { value: 1 }, uRain: { value: new THREE.Vector2() },
};
const CLOUD = /* glsl */`
uniform sampler2D tCov;uniform highp sampler3D tC3;uniform vec4 uCW,uLow,uFog;uniform vec2 uCov;uniform vec3 uCL,uCWind,uLowC,uFogC,uFogN;uniform float uVol,uLowS,uHole;
uniform float uLift;/* 云底跟着地面抬高：一千多米高的地方，云也要在头顶上 */
#define CB (${B0}.+uLift)
#define CT (${T0}.+uLift)
vec2 covUV(vec3 d){return vec2(atan(d.x,d.z)/(2.*PI)+.5,asin(clamp(d.y,-1.,1.))/PI+.5);}
float c3(vec3 p,float s,float fp){return textureLod(tC3,p/s,log2(max(1e-3,fp*${N3}./s))).r;}
/** 大尺度覆盖 0–1。fp 为像素对应的米数 */
float macro(vec3 p,float fp,out float ty){
 vec3 d=normalize(p),q=(d-uCL)*RE;vec2 cu=covUV(d);vec4 c=textureLod(tCov,cu-vec2(uCov.x,0.),log2(max(1.,fp/19500.)));${ARID.map(a => `c.r*=1.-${a.k}*(1.-smoothstep(.72,1.12,length((cu-vec2(${(a.lon / 360 + .5).toFixed(5)},${(a.lat / 180 + .5).toFixed(5)}))*vec2(${(360 / a.a).toFixed(3)},${(180 / a.b).toFixed(3)}))));`).join('')}float far=smoothstep(300.,4000.,fp);/* 下雨的地方云要连成一片；从高处往下看，云量有上限，总留得出缝隙看地面 */c.r=min(c.r+.30*smoothstep(.56,.72,c.r)*(1.-far),uCov.y);float cv=mix(c.r,uCW.x,uCW.y*exp(-dot(q,q)/6.4e10));ty=mix(c.g,max(c.g,uCW.w),uCW.y);
 vec3 w=p-uCWind;float n=c3(w,410e3,fp)*.36+c3(w+7e4,103e3,fp)*.29+c3(w,26e3,fp)*.22+c3(w-9e3,8.6e3,fp)*.13;return smoothstep(mix(.50,.40,far),mix(.80,.92,far),cv+(n-.5)*mix(2.3,.45,far));}
/** 主云层密度（0–1）。h 海拔，m 覆盖，fine 是否加细部侵蚀 */
float cumu(vec3 p,float h,float m,float ty,float fp,bool fine){
 if(m<=.001)return 0.;float hn=(h-CB)/(mix(1500.,3200.,ty)*(.45+.55*m));if(hn<=0.||hn>=1.)return 0.;vec3 w=p-uCWind;float pr=smoothstep(0.,.09,hn)*(1.-smoothstep(.38,1.,hn)),k=m*pr,b=min(1.,c3(w,4700.,fp)*1.32),x=sat((b-(1.-k))/max(k,.20));/* 分母有下限：薄处慢慢变淡，不会被放大成硬边 */
 if(fine&&x>0.){float e=textureLod(tC3,w/760.,log2(max(1e-3,fp*${N3}./760.))).g;x=sat((x-e*.42*(1.-x*.5))/(1.-.42*.6));}return x*(.55+.45*hn);}
/** 城市低云在这一处的覆盖（大尺度，几百米内几乎不变） */
float straM(vec3 p,float fp){vec3 q=p-uLowC*length(p),w=p-uCWind*.45;float rd=1.-smoothstep(.45,1.,length(q)/uLow.z);if(uHole>0.)rd*=smoothstep(uHole*.55,uHole,length(q));if(rd<=0.)return 0.;float n=c3(w,14e3,fp)*.5+c3(w+3e3,4100.,fp)*.5;return smoothstep(.42,.80,uLow.w+(n-.5)*1.9)*rd;}
/** 云底高低不平：把这一处的云整体抬高多少 */
float straL(vec3 p,float fp){return max(0.,c3(p-uCWind*.45+5e3,2600.,fp)-.35)*mix(.55,1.15,uLowS);}
/** 城市低云密度。m 覆盖，l 抬高 */
float straD(vec3 p,float h,float m,float l,float fp,bool fine){
 float hn=(h-uLow.x)/(uLow.y-uLow.x);if(hn>=1.)return 0.;hn-=l;if(hn<=0.)return 0.;float k=m*smoothstep(0.,.22,hn),x=uLowS>.5?k*(1.-smoothstep(.36,.60,hn)):sat(k*(1.-smoothstep(.30,1.,hn))*1.25);if(x<=0.)return 0.;
 float e=fine?textureLod(tC3,(p-uCWind*.45)/430.,log2(max(1e-3,fp*${N3}./430.))).g:.45;/* 一团一团的云：细节先啃边缘，再收紧，边上才有小团和絮 */if(uLowS>.5)return smoothstep(.04,.44,x-max(0.,e-.25)*.75*(1.-x*.55));
 return fine?sat((x-e*.45*(1.-x*.6))/.7):x;}
float stra(vec3 p,float h,float fp){if(h<=uLow.x||h>=uLow.y)return 0.;float m=straM(p,fp);return m>0.?straD(p,h,m,straL(p,fp),fp,false):0.;}
/** 入夜后云的亮度：按真实比例，月光下的云比城镇的灯暗得多；自动曝光会把整个夜景提亮，这里先压下来 */
float nightK(float mu){return mix(.26,1.,smoothstep(-.18,-.02,mu));}
float hg(float c,float g){return (1.-g*g)/(4.*PI*pow(max(1e-3,1.+g*g-2.*g*c),1.5));}
`;
const COV_FS = Pass.once(/* glsl */`out vec4 o;uniform vec4 V[16];
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);float a=mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);return a;}
float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+17.1;a*=.52;}return s;}
void main(){float lon=(v.x-.5)*6.2831853,la=(v.y-.5)*3.14159265,L=la*57.2958;vec3 d=vec3(sin(lon)*cos(la),sin(la),cos(lon)*cos(la)),p=d;float arm=0.;
 // 气旋：绕中心按距离旋转取样位置，噪声就被拧成螺旋云带
 for(int i=0;i<16;i++){vec3 c=V[i].xyz;float r=abs(V[i].w),a=acos(clamp(dot(d,c),-1.,1.))/r;if(a<5.){float s=sign(V[i].w)*4.2*exp(-a*.95),C=cos(s),S=sin(s);p=p*C+cross(c,p)*S+c*dot(c,p)*(1.-C);arm+=.24*exp(-a*a*.35)-.20*exp(-pow((a-2.6)/.9,2.));}}
 vec3 q=p*vec3(1.,1.7,1.);vec3 w=vec3(fb(q*2.3+3.),fb(q*2.3+19.),fb(q*2.3+41.))-.5;float f=fb(q*3.1+w*2.2)*.62+fb(q*9.+w*3.)*.38;
 // 云带里的细丝和碎块：用上一层噪声再扭一次取样位置，太空里的云形主要看这一层
 vec3 w2=vec3(fb(q*8.+w*4.+5.),fb(q*8.+w*4.+27.),fb(q*8.+w*4.+53.))-.5;float dt=fb(q*vec3(13.,21.,13.)+w*7.+w2*7.)-.5,rg=1.-abs(fb(q*17.+w*5.+w2*9.+9.)-.5)*4.;
 float cl=.405+.10*exp(-pow((L-6.)/8.,2.))-.15*exp(-pow((abs(L)-24.)/10.,2.))+.10*exp(-pow((abs(L)-55.)/14.,2.));
 float cv=cl+(f-.5)*1.45+arm+dt*.95+(rg-.55)*.10;o=vec4(clamp(cv,0.,1.),clamp(.35+(fb(q*4.+70.)-.5)*1.6+.3*exp(-pow((L-6.)/9.,2.)),0.,1.),0.,1.);}`);
const C3_FS = Pass.once(/* glsl */`uniform float uZ;out vec4 o;
uvec3 pc(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 H(vec3 p,float n){return vec3(pc(uvec3(ivec3(mod(p,n)))+uvec3(uint(n)*7u,3u,11u)))/4294967295.;}
float pn(vec3 p,float n){p*=n;vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);float r=0.;for(int k=0;k<8;k++){vec3 c=vec3(k&1,k>>1&1,k>>2&1),g=normalize(H(i+c,n)-.5);vec3 w=mix(1.-u,u,c);r+=w.x*w.y*w.z*dot(g,f-c);}return r;}
float wo(vec3 p,float n){p*=n;vec3 i=floor(p);float d=9.;for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 c=i+vec3(x,y,z);d=min(d,distance(c+H(c,n),p));}return d;}
void main(){vec3 p=vec3(v,uZ);float f=0.,a=.62;for(float n=4.;n<20.;n*=2.){f+=a*pn(p,n);a*=.5;}/* 最细一层每格至少跨 8 个像素。再细就成了逐格的随机数，放大后是一块块方形台阶 */float w=1.-(wo(p,5.)*.6+wo(p,10.)*.28+wo(p,20.)*.14),e=wo(p,4.)*.55+wo(p,8.)*.3+wo(p,16.)*.2;o=vec4(clamp(.5+f*.75+(w-.42)*.55,0.,1.),clamp(e,0.,1.),0.,1.);}`);

/** 球壳云图：太空和远处 */
const SHELL_FS = COMMON + /* glsl */`in vec3 d;out vec4 oC;
#include <lighting>
${CLOUD}
uniform vec3 uFwd;
void main(){vec3 r=normalize(d);float al=length(uCam)-RE,H=RE+mix(${SHELL_H[0]}.,${SHELL_H[1]}.,smoothstep(5e4,3e5,al));vec3 o=uCam;float b=dot(o,r),c=(length(o)-H)*(length(o)+H),D=b*b-c;if(D<0.)discard;D=sqrt(D);float t=c>0.?-b-D:-b+D;if(t<=0.)discard;
 float w=uVol>.5?smoothstep(40e3,64e3,t):1.;if(w<=0.)discard;gl_FragDepth=${NEAR}/max(1e-3,t*dot(r,uFwd));
 vec3 rel=r*t,p=o+rel,up=normalize(p);float fp=t*uPix/max(.12,abs(dot(r,up)))*.7,ty,ty2;/* 几百公里高：小于两三个像素的起伏先滤掉，否则边缘是锯齿状的碎纸；厚薄另外加一层起伏，大片云里面才不是死白 */ float nr=1.-smoothstep(2500.,7000.,fp);fp*=1.+1.2*nr;float m=macro(p,fp,ty);Sky S=skyAt0(rel,up);float ls=smoothstep(-.10,.22,S.mu)*mix(.715,1.,.38*max(S.mu,0.)),lm=smoothstep(-.10,.22,S.mm)*.8;bool mo=S.sun.g*ls<S.moon.g*lm;vec3 K=mo?uMoon:uSun;float mu=mo?S.mm:S.mu;vec3 kt=K-up*mu;float kl=max(1e-3,length(kt));kt/=kl;
 // 朝太阳方向再取一次：前面更厚就暗，更薄就亮，云因此有体积；背面投到地上的影子用反方向的取样
 float hs=3200.*(.4+.6*ty),ofs=max(hs*min(kl/max(mu,.10),7.),fp*1.5);float m2=macro(p+kt*ofs*.55,fp,ty2),gsh=mu>0.?macro(p+kt*min(ofs+6000.*min(kl/max(mu,.1),4.),6e4),fp,ty2):0.;
 float th=m*(.25+.75*m)*mix(1.,.30+1.15*smoothstep(.30,.70,c3(p-uCWind,19e3,fp)*.6+c3(p-uCWind,47e3,fp)*.4),nr),self=mix(.42,1.,exp(-max(0.,m2-m*.30)*1.9*(1.-.35*max(mu,0.))));
 vec3 c0=((S.sun*ls+S.moon*lm)*self*.86+S.sky*(.62+.25*th))*(.80/PI)*(.60+.50*th)*nightK(S.mu);
 float a=(1.-exp(-th*mix(3.6,2.7,nr)))*w,sh=(1.-exp(-gsh*2.6))*.55*w*smoothstep(0.,.12,S.mu)*(1.-a);oC=vec4(air(c0,rel)*a,1.-(1.-a)*(1.-sh));}`;

/** 云影图：镜头周围 96 公里，值为主光透过率 */
const SHADOW_FS = COMMON + CLOUD + /* glsl */`uniform vec3 uE,uN,uK,uO;uniform float uG;out vec4 o;
void main(){vec3 g=uO+uE*(v.x-.5)*${SPAN}.+uN*(v.y-.5)*${SPAN}.,up=normalize(g);g=up*(RE+uG);float mu=max(.10,dot(uK,up)),s=0.,ty;for(int i=0;i<4;i++){float h=CB+(float(i)+.5)*550.;vec3 p=g+uK*((h-uG)/mu);float m=macro(p,190.,ty);s+=cumu(p,h,m,ty,190.,false)*550.;}
 if(uLow.w>0.)for(int i=0;i<3;i++){float h=mix(uLow.x,uLow.y,(float(i)+.5)/3.);if(h>uG)s+=stra(g+uK*((h-uG)/mu),h,190.)*(uLow.y-uLow.x)/3.*.55;}
 vec2 q=abs(v-.5)*2.;float e=1.-smoothstep(.8,1.,max(q.x,q.y));o=vec4(mix(1.,.10+.90*exp(-s*.0034*uCW.z/pow(mu,.35)),e));}`;

/** 近处体积云、城市低云、薄雾。输出 0：预乘亮度 + 透过率；1：平均距离、场景距离（log2 米） */
const MARCH_FS = COMMON + /* glsl */`layout(location=0)out vec4 oC;layout(location=1)out vec4 oD;
#include <lighting>
${CLOUD}
uniform highp sampler2D tD;uniform vec2 uTan,uJ;uniform mat4 uCamM;uniform float uSteps,uBeam,uLowN,uLowG;uniform vec4 uTown[${TOWNS}];
vec2 sh2(vec3 o,vec3 d,float r){float b=dot(o,d),c=(length(o)-r)*(length(o)+r),D=b*b-c;if(D<0.)return vec2(1e12,-1e12);D=sqrt(D);return vec2(-b-D,-b+D);}
/** 视线穿过两个同心球之间的第一段 */
vec2 slab(vec3 o,vec3 d,float r0,float r1){float r=length(o);vec2 a=sh2(o,d,r0),b=sh2(o,d,r1);if(b.y<=0.)return vec2(1.,-1.);if(r<r0)return vec2(max(0.,a.y),b.y);bool in0=a.x>0.&&a.y>a.x;return vec2(max(0.,b.x),in0?a.x:b.y);}
vec3 L=vec3(0);float T=1.,tm=0.,tw=0.;
void run(int id,vec3 ro,vec3 rd,float t0,float t1,float jit,vec3 K,vec3 E,vec3 am,float cs){
 if(t1<=t0||T<.02)return;float N=uSteps,ds=id==0?100.:36.,cap=(t1-t0)/(id==0?14.:10.),t=t0+min(max(ds,t0*(id==0?.040:.026)),max(ds,cap))*jit;float g0=id==0?.80:.72,p0=mix(hg(cs,g0),hg(cs,-.22),.42),p1=mix(hg(cs,g0*.5),hg(cs,-.1),.4),p2=1./(4.*PI);int mx=int(N*1.8);
 for(int i=0;i<mx;i++){if(t>=t1||T<.02)break;float st=min(max(ds,t*(id==0?.040:.026)),max(ds,cap));vec3 p=ro+rd*t;float h=length(p)-RE,fp=max(t*uPix*2.5,12.),ty=0.,m=1.,l=0.,x=0.;
  if(id==0){m=macro(p,fp,ty);x=cumu(p,h,m,ty,fp,true);}else{m=straM(p,fp);if(m>0.){l=straL(p,fp);x=straD(p,h,m,l,fp,true);}}
  if(x>.004){float sl=mix(.020,.030,uLowS),sg=x*(id==0?.030*uCW.z:sl),tau=0.,q=id==0?70.:35.;for(int k=0;k<4;k++){vec3 s=p+K*q;float hh=length(s)-RE;tau+=(id==0?cumu(s,hh,m,ty,fp*2.,false)*.030*uCW.z:straD(s,hh,m,k<1?l:straL(s,fp*2.),fp*2.,false)*sl)*q*1.1;q*=2.3;}
   float hn=id==0?sat((h-CB)/2600.):sat((h-uLow.x)/(uLow.y-uLow.x)),wt=1.-smoothstep(62e3,88e3,t);
   vec3 J=E*(exp(-tau)*p0+.55*exp(-tau*.36)*p1+.42*exp(-tau*.10)*p2)*1.55+am*mix(.42+.58*hn,.16+1.05*smoothstep(.30,.92,hn),id==0?0.:uLowS);float e=exp(-sg*st*wt);L+=T*J*(1.-e);tm+=T*(1.-e)*t;tw+=T*(1.-e);T*=e;t+=st;}else t+=st+(m<=.001?min(st,id==0?260.:110.):0.);/* 这一带没有云：覆盖图最细的起伏也有几百米，多跨一步不会漏 */}
}
void main(){vec2 n=(v+uJ)*2.-1.;vec3 vd=vec3(n*uTan,-1.),rd=normalize(mat3(uCamM)*vd);float ln=length(vd),z=textureLod(tD,v,0.).r,ts=z>0.?${NEAR}/z*ln:1e9,jit=jitN();vec3 ro=uCam;float al=length(ro)-RE;vec3 up=ro/length(ro);
 vec2 A=slab(ro,rd,RE+CB,RE+CT),W=vec2(1.,-1.);if(uLow.w>0.){W=slab(ro,rd,RE+uLow.x,RE+uLow.y);/* 只在有低云的圆里步进 */vec3 q=ro-uLowC*(RE+uLow.x);float b=dot(q,rd),D=b*b-dot(q,q)+uLow.z*uLow.z;D=D>0.?sqrt(D):-1.;W=vec2(max(max(W.x,-b-D),uLowN),min(W.y,-b+D));if(D<0.||W.y<=W.x)W=vec2(1.,-1.);}A.y=min(A.y,min(ts,9e4));W.y=min(W.y,min(ts,70000.));
 /* 日照按云所在的位置算：高空的太阳落得晚，按镜头附近算的话傍晚的云会亮得发白 */vec3 rc=rd*min(max(A.x,W.x),9e4);Sky S=skyAt0(rc,normalize(ro+rc));bool mo=S.sun.g*smoothstep(-.12,.02,S.mu)<S.moon.g*max(S.mm,0.);vec3 K=mo?uMoon:uSun,E=mo?S.moon:S.sun,am=S.sky*(mix(.52,.36,smoothstep(0.,.3,S.mu))/PI);am=mix(am,vec3(lum(S.sky)*.22+lum(S.sun)*max(0.,S.mu)*.035),uCOv);float cs=dot(rd,K);
 float nk=nightK(S.mu);E=mix(vec3(lum(E)),E,mix(.40,1.,smoothstep(.0,.30,mo?1.:S.mu)))*nk;am*=nk;vec3 E1=E*mix(1.,.16,uCOv);
 if(al>uLow.y){run(0,ro,rd,A.x,A.y,jit,K,E,am,cs);run(1,ro,rd,W.x,W.y,jit,K,E1,am,cs);}else{run(1,ro,rd,W.x,W.y,jit,K,E1,am,cs);run(0,ro,rd,A.x,A.y,jit,K,E,am,cs);}
 float td=tw>1e-3?tm/tw:min(ts,6e4);if(T<.999){vec3 Ta,La=airTo(rd*td,v,jit,Ta);/* 城镇的灯从下面照亮云底，隔着云透上来一点 */ if(uTown[0].w>0.&&nk<1.){vec3 q=ro+rd*td;float g=0.;for(int i=0;i<${TOWNS};i++){vec3 e=(q-uTown[i].xyz)*3.3e-4;g+=uTown[i].w*exp(-dot(e,e));}L+=vec3(1.,.62,.30)*g*(1.-T)*(.35+T);}L=L*Ta+La*(1.-T);if(uLowN>0.)L=L*.93+vec3(.72,.86,.95)*S.sky*uLowG*(1.-T);/* 从楼里看出去：云是画完窗玻璃之后才叠上来的，补上玻璃那层偏蓝的反光，否则云发黄 */}
 // 固定在地上的一片雾：先算视线从哪里进、哪里出，每一段沿高度积分，所以从几十公里高看也不会漏掉薄薄的一层
 if(uFog.w>.5&&uCutOn<.5&&T>.03){float H=uFog.z;vec3 C=uLowC*(RE+uFog.y);vec2 B=slab(ro,rd,RE+uFog.y-260.,RE+uFog.y+260.+H*6.);vec3 q=ro-C;float b=dot(q,rd),D=b*b-dot(q,q)+uLow.z*uLow.z;
  float t0=max(B.x,D>0.?-b-sqrt(D):1e9),t1=min(min(B.y,min(ts,td>0.&&T<.3?td:ts)),D>0.?min(-b+sqrt(D),t0+7e4):-1.);if(t1>t0+1.){
   #define BR(P) (length(P)-RE-uFog.y-dot((P)-C,uFogN))
   /* 很高的时候地面是粗网格，比真的地面低几十米，不截掉的话雾面上会印出网格 */float fa=smoothstep(8e3,3e4,t0);if(fa>0.){float ha=BR(ro+rd*t0),hb=BR(ro+rd*t1);if(hb<0.&&ha>0.)t1=mix(t1,t0+(t1-t0)*ha/(ha-hb),fa);}
   vec3 F=vec3(0);float f=1.,pt=0.,te=t1-t0,tf=0.,g0=mix(hg(cs,.62),hg(cs,-.15),.5),g1=mix(hg(cs,.30),hg(cs,-.05),.4);int M=int(uBeam*1.4);
   #define BH(P) max(0.,BR(P))
   float h0=BH(ro+rd*t0);for(int i=0;i<M;i++){if(f<.01)break;float a1=float(i+1)/float(M),a=(float(i)+jit)/float(M),nt=te*a1*a1,s=nt-pt;vec3 p=ro+rd*(t0+te*a*a);float h1=BH(ro+rd*(t0+nt)),r=length(p-C)/uLow.z*1.25;/* 步进的球比雾大两成半，边缘往外鼓的地方才不会被切成圆弧 */
    /* 大小不同的起伏，尺寸互相除不尽，远看不出重复的花纹；雾顶也跟着高低不平 */float px=(t0+pt)*uPix,fp=max(30.,px*2.),nw=c3(p.zxy,131e3,fp);/* 先把取样的位置扭一下，再把太小的花纹随距离收掉：同一张噪声连着铺，不扭就像砖墙 */vec3 pw=p+(vec3(nw,c3(p,117e3,fp),c3(p.yzx,103e3,fp))-.5)*1.1e4;
    vec3 wt=1.-smoothstep(vec3(14300.,5300.,1700.)*.006,vec3(14300.,5300.,1700.)*.020,vec3(px));
    #define N1(P) mix(.5,c3((P).zxy,14300.,fp),wt.x)
    #define N2(P) mix(.5,c3((P).yzx,5300.,fp),wt.y)
    float n0=c3(pw-uCWind*.25,37e3,fp),n1=N1(pw-uCWind*.4),n2=N2(pw-uCWind*.5),n3=mix(.5,c3(pw-uCWind*.6,1700.,fp),wt.z),n=n0*.27+n1*.31+n2*.24+n3*.18,HH=H*(.30+1.4*n);
    /* 朝太阳一侧的起伏更低，这一面就亮 */vec3 ks=pw+K*600.;float rel=clamp(1.+2.8*(n1*.5+n2*.5-N1(ks-uCWind*.4)*.5-N2(ks-uCWind*.5)*.5),.5,1.5);
    float e0=exp(-h0/HH),e1=exp(-h1/HH),col=abs(h1-h0)>2.?s*HH*abs(e0-e1)/abs(h1-h0):s*e0,k=uFog.x*(1.-smoothstep(${EDGE},1.,r+(nw-.5)*.95+(n0-.5)*.50+(n1-.5)*.16))*(.30+1.4*n)*mix(1.,smoothstep(.30,.42,n0*.6+n1*.4),.92),e=exp(-k*col);
    float h=BH(p),up2=k*HH*exp(-h/HH)/max(.12,dot(K,normalize(p))),vis=(t0+pt<9e3?shadow(rd*(t0+te*a*a),K,1.,jit):1.)*cloudSh(rd*(t0+te*a*a));
    vec3 J=E*vis*rel*(exp(-up2)*g0+.55*exp(-up2*.36)*g1+.42*exp(-up2*.10)/(4.*PI))*1.55+am*(.42+.58*exp(-up2*.5));F+=f*J*(1.-e);tf+=f*(1.-e)*(t0+te*a*a);f*=e;h0=h1;pt=nt;}
   if(f<.999){tf/=1.-f;F*=uFogC;if(tf>4e3){vec3 Ta,La=airTo(rd*tf,v,jit,Ta);F=F*Ta+La*(1.-f);}L=F+f*L;T*=f;}}}
 // 城市薄雾：沿视线取样主光阴影，楼间因此有光束
 else if(uFog.x>0.&&uFog.w<.5&&uCutOn<.5&&T>.04){float te=min(min(ts,td>0.&&T<.3?td:ts),16e3);vec3 q=ro-uLowC*length(ro);if(length(q)<uLow.z+16e3&&te>1.){vec3 F=vec3(0);float f=1.,pt=0.;float ph=mix(hg(cs,.62),hg(cs,-.1),.5);int M=int(uBeam);
   for(int i=0;i<M;i++){float a=(float(i)+jit)/float(M),t=te*a*a,nt=te*(float(i+1)/float(M))*(float(i+1)/float(M)),s=nt-pt;pt=nt;vec3 p=ro+rd*t;float h=length(p)-RE,k=uFog.x*exp(-max(0.,h-uFog.y)/uFog.z)*(1.-smoothstep(.6,1.,length(p-uLowC*length(p))/uLow.z))*(.55+.9*c3(p-uCWind*.4,2300.,40.));
    float vis=shadow(rd*t,K,1.,jit)*cloudSh(rd*t),e=exp(-k*s);F+=f*(E*ph*vis+am*.95)*uFogC*(1.-e);f*=e;}
   L=F+f*L;T*=f;}}
 oC=vec4(min(L,vec3(200.)),T);oD=vec4(log2(max(td,1.)),log2(max(ts,1.)),0.,1.);}`;
/** 时间累积：按云的平均距离取上一帧的结果 */
const ACC_FS = /* glsl */`layout(location=0)out vec4 oC;layout(location=1)out vec4 oD;uniform sampler2D tL,tE,hL,hE;uniform vec2 uPx,uTan;uniform mat4 uCamM,uPrev;uniform float uReset;
void main(){vec4 c=textureLod(tL,v,0.),d=textureLod(tE,v,0.),a=c*4.,s2=c*c*4.;/* 权重中间大、四角小。3×3 等权平均或按最大最小值限幅，会把小块亮云抹成方块 */for(int i=0;i<8;i++){vec2 o=vec2(i<3?-1:i<5?0:1,i<3?i-1:i<5?(i-3)*2-1:i-6);vec4 q=textureLod(tL,v+o*uPx,0.);float g=o.x*o.y==0.?2.:1.;a+=q*g;s2+=q*q*g;}a/=16.;s2=sqrt(max(vec4(0.),s2/16.-a*a));
 vec3 rd=mat3(uCamM)*normalize(vec3((v*2.-1.)*uTan,-1.));vec4 pp=uPrev*vec4(rd*exp2(d.x),1.);vec2 u=pp.xy/pp.w*.5+.5;oD=d;if(uReset>.5||pp.w<=0.||min(u.x,u.y)<0.||max(u.x,u.y)>1.){oC=a;return;}
 vec4 h=textureLod(hL,u,0.),e=s2*1.4+.02*abs(a);float k=.09+.25*smoothstep(.4,2.,abs(textureLod(hE,u,0.).y-d.y));oC=mix(clamp(h,a-e,a+e),c,k);if(any(isnan(oC))||any(isinf(oC)))oC=vec4(0.,0.,0.,1.);}`;
/** 叠到画面上：按场景距离选低分辨率样本，楼边不会漏光；雨雪也在这里 */
const MIX_FS = COMMON + /* glsl */`out vec4 oC;
#include <lighting>
uniform highp sampler2D tD;uniform sampler2D tL,tE;uniform vec2 uLo,uTan,uRain;uniform mat4 uCamM;
void main(){vec2 n=v*2.-1.;float ln=length(vec3(n*uTan,1.)),z=textureLod(tD,v,0.).r,ts=log2(z>0.?max(1.,${NEAR}/z*ln):1e9);vec2 q=v/uLo-.5,i=floor(q),f=q-i;vec4 s=vec4(0);float w=1e-5;
 for(int k=0;k<4;k++){vec2 o=vec2(k&1,k>>1),u=(i+o+.5)*uLo;vec2 b=mix(1.-f,f,o),e=textureLod(tE,u,0.).xy;/* 只有挡在云前面的物体才要分开取样；云后面的地面和楼群远近不一，不该影响云的边缘 */ float c=e.x+.3,g=b.x*b.y/(.02+min(4.,abs(min(e.y,c)-min(ts,c))))+1e-5;s+=textureLod(tL,u,0.)*g;w+=g;}s/=w;
 if(uRain.x+uRain.y>0.){vec3 up=normalize(uCam);Sky S=skyAt(vec3(0),up);float r=0.;vec3 rd=mat3(uCamM)*normalize(vec3(n*uTan,-1.));float el=dot(rd,up);vec2 a=vec2(n.x*uTan.x,n.y*uTan.y);
  for(int k=0;k<3;k++){float sc=k==0?26.:k==1?48.:84.;bool sn=uRain.y>uRain.x;vec2 p=a*sc*(sn?.8:1.);p.x+=p.y*.10+uCam.x*0.;p.y=p.y*(sn?1.:.10)+uTime*(sn?2.4:3.1)*(1.+.3*float(k));p.x+=sn?sin(uTime*.7+p.y*.6+float(k)*2.)*.35:0.;vec2 c=floor(p),e=p-c;vec2 h=h22(c+float(k)*17.),h2=h22(c*1.7+31.+float(k)*5.);if(h.x>(sn?.45:.55)){vec2 o=e-vec2(.15+.7*h.y,sn?.15+.7*h2.x:.5);r+=sn?smoothstep(.03+.07*h2.y,.0,length(o))*(.4+.6*h2.y):smoothstep(.035,.0,abs(o.x))*smoothstep(.5,.1,abs(o.y))*.55;}}
  s.rgb+=(S.sky*.3183*1.3+S.sun*.02)*min(1.,r)*max(uRain.x*.35,uRain.y*1.1);}
 oC=vec4(s.rgb,s.a);}`;

/** 算当地天气用的小云图，两度一格 */ const MW = 180, MH = 90;
/** 低差异序列：每帧在低分辨率像素里换个位置取样，累积几帧就补出细节 */
const hal = (i: number, b: number) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
export class Clouds {
  readonly shell: THREE.Mesh; private cur: THREE.WebGLRenderTarget; private h: THREE.WebGLRenderTarget[]; private sh = target(SM, SM, { type: THREE.UnsignedByteType, format: THREE.RedFormat }); private paint: Paint;
  private p: Record<string, Pass>; private n = 0; private reset = 2; private prev = { pos: [0, 0, 0] as V3, pv: new THREE.Matrix4() }; private tmp = new THREE.Matrix4(); private low: { dir: V3; h: number }[]; /** 打开高楼的剖面时低云退到 0，免得挡住楼 */ private veil = 1; private wind: V3 = [0, 0, 0]; scale = .36; steps = 34; beam = 10; on = true;
  private map = new Float32Array(MW * MH); /** 云图往东移了几圈 */ shift = 0; private at: V3 = [0, 0, 0];
  /** 亮着灯的城镇：世界坐标和照到云上的亮度 */ readonly towns = Array.from({ length: TOWNS }, () => new THREE.Vector4());
  constructor(private r: THREE.WebGLRenderer, height: (d: V3) => number) {
    this.paint = new Paint(r);
    // 覆盖图：气旋位置固定，靠风整体平移
    let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, V = Array.from({ length: 16 }, (_, i) => { const lat = (i & 1 ? -1 : 1) * (i < 5 ? 12 + rnd() * 9 : 36 + rnd() * 24) * D2R, lon = (i * 137.5 + rnd() * 30) * D2R; return new THREE.Vector4(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat), (i & 1 ? -1 : 1) * (i < 5 ? .035 + .02 * rnd() : .08 + .07 * rnd())); });
    const cov = target(2048, 1024, { type: THREE.UnsignedByteType, format: THREE.RGFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping }), a = new Pass(COV_FS, { V: { value: V } }); a.run(r, cov); /* 再画一张两度一格的小图读回来，算当地天气用 */ const small = target(MW, MH, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat }), px = new Uint8Array(MW * MH * 4); a.run(r, small); r.readRenderTargetPixels(small, 0, 0, MW, MH, px); small.dispose(); for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) { let t = 0, n = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const k = x || y ? 1 : 2; t += px[(Math.max(0, Math.min(MH - 1, j + y)) * MW + (i + x + MW) % MW) * 4] * k; n += k; } this.map[j * MW + i] = t / n / 255; } a.dispose(); CU.tCov.value = cov.texture;
    const c3 = new THREE.WebGL3DRenderTarget(N3, N3, N3, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); for (const k of ['wrapS', 'wrapT', 'wrapR'] as const) (c3.texture as any)[k] = THREE.RepeatWrapping; c3.texture.generateMipmaps = false;
    const b = new Pass(C3_FS, { uZ: { value: 0 } }); for (let i = 0; i < N3; i++) { if (i === N3 - 1) c3.texture.generateMipmaps = true; b.u.uZ.value = (i + .5) / N3; b.run(r, c3, i); } r.setRenderTarget(null); b.dispose(); CU.tC3.value = c3.texture;
    const mk = () => { const t = new THREE.WebGLRenderTarget(4, 4, { count: 2, depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); t.textures[1].format = THREE.RGFormat; return t; }; this.cur = mk(); this.h = [mk(), mk()];
    const uT = { value: new THREE.Vector2() }, uM = { value: new THREE.Matrix4() }, uP = { value: new THREE.Matrix4() }, tD = { value: null as THREE.Texture | null }, t = () => ({ value: null as THREE.Texture | null });
    this.p = { march: new Pass(MARCH_FS, { ...LU, ...CU, tD, uTan: uT, uCamM: uM, uSteps: { value: 34 }, uBeam: { value: 10 }, uJ: { value: new THREE.Vector2() }, uTown: { value: this.towns } }), acc: new Pass(ACC_FS, { tL: t(), tE: t(), hL: t(), hE: t(), uPx: { value: new THREE.Vector2() }, uTan: uT, uCamM: uM, uPrev: uP, uReset: { value: 1 } }),
      mix: new Pass(MIX_FS, { ...LU, tD, tL: t(), tE: t(), uLo: { value: new THREE.Vector2() }, uTan: uT, uCamM: uM, uRain: CU.uRain }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }),
      sh: new Pass(SHADOW_FS, { ...U, ...CU, uE: v3(), uN: v3(), uK: v3(), uO: v3(), uG: { value: 0 } }) };
    CSU.tCSh.value = this.sh.texture; this.low = LOWCLOUDS.map(L => { const f = site(L.siteKey); return { dir: f.dir(L.x, L.z), h: L.ground ?? height(f.dir(0, 0)) }; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.shell = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...LU, ...CU, uFwd: v3() }, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: 'out vec3 d;void main(){d=vec3((position.xy+projectionMatrix[2].xy)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.)*mat3(viewMatrix);gl_Position=vec4(position.xy,.5,1.);}', fragmentShader: SHELL_FS })); this.shell.frustumCulled = false; this.shell.renderOrder = 7;
  }
  /** 云图上这个地方的云量 0–1，shift 是云图往东移了几圈 */
  coverAt(lon: number, lat: number, shift: number) { let ar = 1; for (const a of ARID) { const dr = Math.max(0, Math.min(1, (Math.hypot((lon - a.lon) / a.a, (lat - a.lat) / a.b) - .72) / .4)); ar *= 1 - a.k * (1 - dr * dr * (3 - 2 * dr)); } const x = ((lon / 360 + .5 - shift) % 1 + 1) % 1 * MW - .5, y = Math.max(0, Math.min(MH - 1.001, (lat / 180 + .5) * MH - .5)), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, q = (a: number, b: number) => this.map[b * MW + (a + MW) % MW]; return ar * ((q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g); }
  /** 云的两步各写两张图，加载时先画一次，见 Pass.prime */ prime() { return Promise.all([Pass.prime(this.r, this.p.march, 2), Pass.prime(this.r, this.p.acc, 2)]); }
  cut() { this.reset = 2; }
  /** 现在是第几章 */ chapter = 1;
  /** 每帧开始：按天气更新参数，重画云影。see 是打开着的高楼剖面 */
  update(pos: V3, fwd: V3, alt: number, agl: number, key: { L: V3; on: boolean }, w: Weather, time: number, dt: number, see?: Cut['see']) {
    const near = 1 - Math.min(1, Math.max(0, (alt - 6e4) / 3.4e5)), up = norm(pos), E = norm(cross([0, 1, 0], up)), N = cross(up, E), k = time * 9; this.wind = [E[0] * k + N[0] * k * .35, E[1] * k + N[1] * k * .35, E[2] * k + N[2] * k * .35]; if (Math.abs(up[1]) > .999) this.wind = [k, 0, 0];
    const c = CU; c.uCW.value.set(w.cover, w.cap === undefined ? near : 0, w.dens, w.type); c.uCov.value.set(this.shift, w.cap ?? 9); { const lift = Math.min(5000, Math.max(0, alt - agl - 500)), jump = Math.hypot(pos[0] - this.at[0], pos[1] - this.at[1], pos[2] - this.at[2]) > 3e4; this.at = [...pos]; c.uLift.value += (lift - c.uLift.value) * (jump ? 1 : 1 - Math.exp(-dt / 3)); } c.uCL.value.set(...up); c.uCWind.value.set(...this.wind); const [li, lk0] = lowAt(pos, this.low.map(q => q.dir)), L = LOWCLOUDS[li], lk = this.chapter < (L.from ?? -99) ? 0 : lk0, { h, dir } = this.low[li], low = lowAmount(L, w), hide = !!see && !see.inside; this.veil += ((hide ? 0 : 1) - this.veil) * (1 - Math.exp(-dt * 6)); if (Math.abs(this.veil - (hide ? 0 : 1)) < .01) this.veil = hide ? 0 : 1; c.uLowC.value.set(...dir); c.uLowN.value = see?.inside ? 60 : 0; c.uLowS.value = L.crisp; c.uHole.value = L.hole ?? 0; c.uLow.value.set(h + L.base, h + L.top * (.85 + .3 * low), L.radius, low * near * lk * this.veil); c.uFog.value.set(Math.max(0, w.mist - L.thin) * L.mist * near * lk, h, 230 + 200 * low, 0); c.uFogC.value.set(...w.tint); if (w.veil && lk < .01) { c.uLowC.value.set(...up); c.uLow.value.set(0, 1, 3e4, 0); c.uFog.value.set(7.5e-4 * w.veil, w.base ?? 0, 150, 0); c.uFogC.value.set(.80, .95, .72); } if (w.bank && lk < .01) { const B = w.bank, C = lonLat(B.lon, B.lat), e = norm(cross([0, 1, 0], C)), n = cross(C, e); c.uLowC.value.set(...C); c.uLow.value.set(0, 1, B.r * 1.25, 0); c.uFog.value.set(BANK_K * B.k * Math.min(1, Math.max(0, (155e3 - alt) / 4e4)), B.base, B.thick, 1); c.uFogN.value.set(n[0] * B.slope, n[1] * B.slope, n[2] * B.slope); c.uFogC.value.set(.62, .76, .54); } c.uRain.value.set(alt < 9000 ? w.rain : 0, alt < 9000 ? w.snow : 0);
    c.uVol.value = this.on && alt < 1.6e5 ? 1 : 0; (this.shell.material as THREE.ShaderMaterial).uniforms.uFwd.value.set(...fwd);
    CSU.uCOv.value = w.overcast * near; const S = this.p.sh.u, snap = SPAN / SM; if (c.uVol.value && key.on) { const g = alt - agl, foot = scale(up, R + g), a = Math.round(dot(foot, E) / snap) * snap - dot(foot, E), b = Math.round(dot(foot, N) / snap) * snap - dot(foot, N); S.uE.value.set(...E); S.uN.value.set(...N); S.uK.value.set(...key.L); S.uO.value.set(foot[0] + E[0] * a + N[0] * b, foot[1] + E[1] * a + N[1] * b, foot[2] + E[2] * a + N[2] * b); S.uG.value = Math.max(0, g); if (this.n % 2 === 0 || this.reset) this.p.sh.run(this.r, this.sh); CSU.uCShE.value.set(...E).divideScalar(SPAN); CSU.uCShN.value.set(...N).divideScalar(SPAN); CSU.uCShO.value.set(.5 - a / SPAN, .5 - b / SPAN, 1, 0); } else CSU.uCShO.value.z = 0;
  }
  /** 主画面之后：步进、累积、叠加。rt 带深度贴图；缓存按 base 的尺寸分配，动态分辨率换档时历史不丢 */
  render(rt: THREE.WebGLRenderTarget, base: { width: number; height: number }, cam: THREE.PerspectiveCamera, pos: V3, pv: THREE.Matrix4) {
    this.n++; if (!CU.uVol.value) { this.reset = 2; return; } const { r, p } = this, w = Math.max(8, Math.round(base.width * this.scale)), h = Math.max(8, Math.round(base.height * this.scale)); if (this.cur.width !== w || this.cur.height !== h) { this.cur.setSize(w, h); for (const x of this.h) x.setSize(w, h); this.reset = 2; }
    const m = p.march.u, ty = Math.tan(cam.fov * Math.PI / 360), i = this.n & 1; m.uTan.value.set(ty * cam.aspect, ty); m.uCamM.value.copy(cam.matrixWorld); m.tD.value = rt.depthTexture; m.uSteps.value = this.steps; m.uBeam.value = this.beam; m.uJ.value.set((hal(this.n % 16 + 1, 2) - .5) / w, (hal(this.n % 16 + 1, 3) - .5) / h); const vp = (EU.uVp.value as THREE.Vector2).clone(); EU.uVp.value.set(1 / w, 1 / h); p.march.run(r, this.cur); EU.uVp.value.copy(vp);
    const a = p.acc.u, d: V3 = [pos[0] - this.prev.pos[0], pos[1] - this.prev.pos[1], pos[2] - this.prev.pos[2]]; a.uPrev.value.copy(this.prev.pv).multiply(this.tmp.makeTranslation(d[0], d[1], d[2])); a.tL.value = this.cur.textures[0]; a.tE.value = this.cur.textures[1]; a.hL.value = this.h[1 - i].textures[0]; a.hE.value = this.h[1 - i].textures[1]; a.uPx.value.set(1 / w, 1 / h); a.uReset.value = this.reset ? 1 : 0; p.acc.run(r, this.h[i]); if (this.reset) this.reset--; this.prev.pos = [...pos]; this.prev.pv.copy(pv);
    const x = p.mix.u; x.tL.value = this.h[i].textures[0]; x.tE.value = this.h[i].textures[1]; x.uLo.value.set(1 / w, 1 / h); r.autoClear = false; p.mix.run(r, this.paint.bind(rt)); r.autoClear = true;
  }
}
