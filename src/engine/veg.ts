// 植被：树、灌木和草。位置来自“植被图”：用地面着色器从正上方画一张小图，记下地面高度、林地和草地的覆盖、颜色，
// 所以树只长在地面着色器认为是林地的地方，颜色一致，也自动避开道路、屋顶和水面。实例的顶点着色器直接读这张图，主线程不参与摆放。
// 约 150 米内画树的模型，之外画预先烘焙的多角度图片，一公里以外换成一丛一丛的图片（24 米一丛），五公里外交还给地面着色器。阴影一律用朝向太阳的图片。
// 六十米内有实体的石头、倒木、蕨、落枝和高草，巨石画到几百米。
// 树种由每一块地的海拔、纬度、干湿决定：主线程算好随实例送去，着色器和主线程用同一个公式选种。
import { sandsAt } from '../shared/sands.ts';
import { wasteAt } from '../shared/waste.ts';
import * as THREE from 'three';
import type { Assets } from '../../contracts/world.ts';
import { D2R, dirToLL, llToDir, R, type V3 } from '../shared/geo.ts';
import { dot, eastNorth } from '../shared/vec.ts';
import { Pass } from './gl.ts';
import type { Ground } from './ground.ts';
import { EU, LU } from './lighting.ts';
import { COMMON } from './shared.ts';
import { rainAt } from '../shared/rain.ts';
import { open as plainAt } from '../shared/basin.ts';
import { CELL, clump, COLS, GIANT, isGiant, kindOf, KINDS, propOf, props, rainEnv, RAINY, ROWS, scatter, species, type Species } from './trees.ts';
import { MATS } from './ground.glsl.ts';

const FAR = 4096, FN = 1024, NEAR = 384, NN = 1024, WIDE = 16384; // 远、近、最外圈三张植被图的边长（米）和像素数（最外圈也是 FN）
const CLW = 24, CLP = 128, NC = 6;                 // 树丛格边长、树丛图片的像素、树丛种类：阔叶、针叶、灌丛、雨林、中间冒出一棵巨树的雨林、红树
const CW = 6, BK = 16, GW = .42, GF = .95, GFAR = 4.8, GMAX = 160, SN = 256;         // 树格边长、每块格数、草格边长、远处草格边长、远处的草画到近处的几倍远和上限（米）、散布表边长
const PW = 2.2, PB = 15;                          // 小东西的格子边长、巨石的格子边长
const FR = 8, FP = 96, NS = KINDS, IC = 2;             // 图片每边视角数、每个视角的像素、树的种类数、图片排成几列（一列会高过 8192）
const G0 = 95, G1 = 400;                              // 巨树零星、又高：模型一直画到 400 米，前 95 米用细的
const v3 = () => ({ value: new THREE.Vector3() }), v4 = () => ({ value: new THREE.Vector4() }), tx = () => ({ value: null as THREE.Texture | null });
export const VU: Record<string, THREE.IUniform> = {
  tVH: tx(), tVT: tx(), tVG: tx(), tNH: tx(), tNT: tx(), tNG: tx(), tWH: tx(), tWT: tx(), tWG: tx(), tSc: tx(), tAt: tx(), tIC: tx(), tIN: tx(),
  /** 局部坐标系：东、北、上；镜头在其中的位置 */ uE: v3(), uN: v3(), uA: v3(), uCL: v3(), /** 远近两张图的中心 xy，边长 z，像素 w */ uFM: v4(), uNM: v4(), uWM: v4(), uSp: { value: Array.from({ length: NS }, () => new THREE.Vector4()) }, uTi: { value: Array.from({ length: NS }, () => new THREE.Vector3(1, 1, 1)) },
  /** 树的最远距离、模型换图片的距离、草的最远距离 */ uRg: v3(), uLgt: v3(), /** 镜头升高后整体淡出 */ uVk: { value: 1 }, /** 镜头在热带雨林里的程度：地上少长草，蕨和灌丛大一倍 */ uRain: { value: 0 }, /** 树丛：最远距离、淡出程度 */ uCr: { value: new THREE.Vector2() }, /** 镜头在海涯的“天国”里：树是裹着菌丝的枯树，叶子只剩几团 */ uDead: { value: 0 }, uCSp: { value: Array.from({ length: NC }, () => new THREE.Vector4()) }, tCC: tx(), tCN: tx(),
};
export const HEAD = COMMON + /* glsl */`
uniform highp sampler2D tVH,tVT,tVG,tNH,tNT,tNG;uniform sampler2D tSc;uniform vec3 uE,uN,uA,uCL,uRg,uLgt;uniform float uVk;uniform vec4 uFM,uNM,uSp[${NS}];
float bil(highp sampler2D t,vec2 u,int n){vec2 q=u*float(n)-.5,f=fract(q);ivec2 i=ivec2(floor(q)),m=ivec2(n-1);return mix(mix(texelFetch(t,clamp(i,ivec2(0),m),0).r,texelFetch(t,clamp(i+ivec2(1,0),ivec2(0),m),0).r,f.x),mix(texelFetch(t,clamp(i+ivec2(0,1),ivec2(0),m),0).r,texelFetch(t,clamp(i+1,ivec2(0),m),0).r,f.x),f.y);}
/** 四角里最小的覆盖，让树离开道路和墙 */
float cov(highp sampler2D t,vec2 u,int n){ivec2 i=ivec2(floor(u*float(n)-.5)),m=ivec2(n-1);return min(min(texelFetch(t,clamp(i,ivec2(0),m),0).a,texelFetch(t,clamp(i+ivec2(1,0),ivec2(0),m),0).a),min(texelFetch(t,clamp(i+ivec2(0,1),ivec2(0),m),0).a,texelFetch(t,clamp(i+1,ivec2(0),m),0).a));}
const vec4 GONE=vec4(2.,2.,2.,1.);
/** 树叶总是绿的：旷野上的树只能取到地面的颜色，草地发黄时不能跟着黄 */
/* 近处的树比地面亮三成，和城里的树一个颜色；越往外越靠回地面的颜色，和更远处没有树模型的林子接得上。d 是离镜头多远 */
vec3 treeK(vec3 a,float d){float g=(a.g-.5*(a.r+a.b))/(a.r+a.g+a.b+1e-4),f=smoothstep(250.,1500.,d);return mix(1.24,1.,f)*mix(dot(a,vec3(.21,.72,.07))*mix(vec3(.45,.77,.31),vec3(.52,.74,.32),f),a,smoothstep(.02,mix(.15,.11,f),g));}
/** 枯草：地面的浅黄色放到竖着的叶子上，正对太阳会发白，压暗一些 */
vec3 dryK(vec3 a){return a*mix(vec3(.64,.60,.48),vec3(1.),smoothstep(.015,.09,(a.g-.5*(a.r+a.b))/(a.r+a.g+a.b+1e-4)));}
int kindOf(ivec4 b,float env){int e=int(floor(env+.5)),h1=(b.r*7+b.g*13)&255,h2=(b.r*31+b.g*5)&255,wet=(e>>16)&255;if(e<0){int q=-1-e,sw=q&255;return h2<((q>>8)&255)?10:h1<2?8:h2<20+(sw>>3)?9:h2<82?4:h2<112?0:h2<134?1:7;}if(h1<6)return 3;if(h2<((e>>8)&255))return 4;if(b.b<(e&255))return wet<90?6:2;if(wet>150&&(b.b&63)<wet-150)return 5;return ((b.b*5)&255)<128?0:1;}
/** 雨林里每棵树冠的颜色都不一样：深绿、嫩绿，偶尔一棵换新叶，发暗红或者灰白 */
vec3 rainK(vec4 q,int k){float a=fract(q.b*91.7+q.r*17.3),b=fract(q.a*53.1+q.g*29.9);return (k==10?vec3(.98,1.02,.74):mix(vec3(.54,.68,.62),vec3(1.24,1.30,.92),a*a*.75+.25*a))*(b<.006?vec3(1.75,1.02,1.05):b>.985?vec3(1.35,1.32,1.30):vec3(1.));}
/** 某一格的树：根部相对镜头的位置、缩放、种类、朝向、颜色。env 是这块地的环境。没有树时返回 false */
bool tree(ivec2 c,float env,out vec3 P,out float s,out int k,out float yaw,out vec3 col,out float rk){
 vec4 q=texelFetch(tSc,c&${SN - 1},0);P=vec3(0);s=0.;k=kindOf(ivec4(q*255.+.5),env);rk=fract(q.r*7.31+q.g*3.17);yaw=q.g*40.;col=vec3(0);vec2 x=(vec2(c)+.5+(q.rg-.5)*1.35)*${CW}.,u=(x-uFM.xy)/uFM.z+.5;if(min(u.x,u.y)<.002||max(u.x,u.y)>.998)return false;
 // 林中空地：二十多米一片，偶尔出现
 float gap=texelFetch(tSc,((c>>2)+ivec2(71,29))&${SN - 1},0).a;vec2 e=vec2(1.4/${FN}.);float f=min(cov(tVT,u-e,${FN}),cov(tVT,u+e,${FN})),g=cov(tVG,u,${FN}),m=max(smoothstep(.16,.85,f)*mix(.93,.10,smoothstep(.10,.05,gap)),smoothstep(.3,.9,g)*(k==4?.22:k==3?.03:.030)*(gap>.66?3.2:.55));/* 草地上的灌木和小树一小片一小片地长 */if(m<=q.a||f<.12&&texelFetch(tVH,ivec2(u*${FN}.),0).g<-.05/* 田里不长灌木 */)return false;/* 随机数恰好是零的格子，没有植被也会长出一棵，所以要用小于等于 */P=uE*(x.x-uCL.x)+uN*(x.y-uCL.z)+uA*(bil(tVH,u,${FN})-uCL.y);float d=length(P);
 // 大小：多数是成年树，两成是幼树；林缘的树矮
 float y=fract(q.b*13.7+q.a*5.3);s=(env<0.?(k==4?.9+1.7*rk*rk:k==8?.90+.28*rk:k==0?.55+.6*rk:k==1?1.05+.45*rk:k==7?(y<.12?.34+y:.72+.34*rk*rk):.7+.5*rk):k==4?.45+.95*rk*rk:y<.2?.34+.9*y:.70+.62*rk*rk+.10*y)*mix(.62,1.,smoothstep(.16,.7,f));s*=1.-smoothstep(.62+.3*rk,.70+.3*rk,d/uRg.x);if(s<.05)return false;P-=uA*.25*s;vec4 t=textureLod(tVT,u,0.);col=t.rgb*t.rgb;if(f<.05){t=textureLod(tVG,u,0.);col=t.rgb*t.rgb*.8;}col=treeK(col,d);if(env<0.)col*=rainK(q,k);return true;}
mat3 rot(float a){float c=cos(a),s=sin(a);vec3 S=-uN;return mat3(uE*c+S*s,uA,S*c-uE*s);}
`;
export const LEAF = /* glsl */`
/** 叶片受光：正面柔和过渡，背光时透出黄绿色 */
vec3 leaf(vec3 alb,vec3 N,vec3 rel,float ao,float low,float tr){vec3 up=normalize(rel+uCam),V=-normalize(rel);Sky s=skyAt(rel,up);bool mk=uKeyMoon>.5;vec3 L=mk?uMoon:uSun,E=mk?s.moon:s.sun;float kl=dot(N,L),vis=E.g>0.?shadow(rel,L,1.,jitN())*low:0.;
 float w=max(0.,(kl+.30)/1.30),b=(.34+.9*pow(max(0.,dot(-V,L)),5.))*sat(.6-kl*.6);vec3 a=alb/PI;return a*(E*vis*w*w*(1.3-.3*w)+(skyDif(normalize(N+up*.5),up,s,alb)+E*max(0.,dot(up,L))*alb*.6)*ao*aoS(rel))+lampA(alb)/PI*lampE(rel,normalize(N+up*.4),up)*.6*ao*aoS(rel)+a*vec3(1.02,1.10,.72)*mix(vec3(lum(E)),E,.6)*vis*b*tr;}
float cut(float a,vec2 px,float lod){a*=1.+max(0.,lod)*.22;a=(a-.42)/max(fwidth(a),1e-3)+.5;return a;}
/** 叶簇：近处按叶缘切齐；远处一个像素里有许多叶子和空隙，按覆盖率随机留，靠多帧累积成半透的枝叶，不会糊成一整片 */
bool leafOff(float a,float lod){float k=smoothstep(.6,2.6,lod);return a*(1.+.10*max(0.,lod))<mix(.42,.10+.62*fract(jitN()*5.13+.29),k);}
`;
/** 枯树：叶片按一团一团的噪声去掉大半 */
const BARE = /* glsl */`uniform float uDead;float bh(vec2 c){return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);}
bool bare(vec2 u){if(uDead<.02)return false;vec2 i=floor(u),f=u-i;f=f*f*(3.-2.*f);float v=mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+1.),f.x),f.y);return v<uDead*.70;}
`;
/** 近处的树：每棵一个实例 */
const MESH_VS = HEAD + /* glsl */`in vec4 uvw;in vec3 iC;uniform vec2 uBand;out vec4 vU;out vec3 vR,vN,vC;out float vF,vY;
void main(){vec3 P,c;float s,yaw,rk;int k;if(!tree(ivec2(iC.xy),iC.z,P,s,k,yaw,c,rk)){gl_Position=GONE;return;}float d=length(P);if(d<uBand.x-8.||d>uBand.y+8.){gl_Position=GONE;return;}
 mat3 M=rot(yaw);vec3 p=position;float w=max(0.,p.y-1.)*.0035*(1.+uvw.z);p.xz+=w*vec2(sin(uTime*1.3+P.x*.1+rk*6.+p.y*.3),cos(uTime*1.1+rk*9.+p.x*.4));vR=P+M*p*s;vN=M*normal;vU=uvw;vC=c;vY=position.y/(uSp[k].y+uSp[k].x);vF=min(smoothstep(uBand.x-8.,uBand.x+8.,d+(uBand.x<1.?99.:0.)),1.-smoothstep(uBand.y-8.,uBand.y+8.,d));gl_Position=projectionMatrix*viewMatrix*vec4(vR,1.);}`;
const MESH_FS = COMMON + /* glsl */`in vec4 vU;in vec3 vR,vN,vC;in float vF,vY;out vec4 oC;uniform sampler2D tAt;uniform vec3 uTint,uBark;uniform float uTr;
#include <lighting>
${LEAF}
${BARE}void main(){if(cutAway(vR))discard;float j=jitN();if(vF<=j||length(vR)<1.+1.8*j)discard;vec4 t=texture(tAt,vU.xy);vec2 px=fwidth(vU.xy)*vec2(${COLS * 512}.,${ROWS * 512}.);
 if(vU.z>.5&&bare(vU.xy*vec2(${COLS * 13}.,${ROWS * 13}.)))discard;
 if(vU.z>.5&&(abs(dot(geoN(vR),vR))<(.10+.26*fract(j*7.31+.17))*length(vR)/* 侧对镜头的叶片只会拉成一条糊线，不画 */||leafOff(t.a,log2(max(1e-3,max(min(px.x,px.y),max(px.x,px.y)*.25)))-1.)))discard;vec3 N=normalize(vN);if(vU.z<.5&&!gl_FrontFacing)N=-N;vec3 a=vU.z>.5?vC*uTint*mix(vec3(lum(t.rgb)),t.rgb,.5)*vec3(4.5,4.6,4.9):mix(vec3(lum(t.rgb)),t.rgb,.45)*uBark;
 if(vU.z<.5)a=mix(a,a*vec3(.34,.42,.30)+vec3(0.,.010,.004)*step(.5,fract(vU.y*41.+t.g*3.)),uDead);
 float low=mix(.72,1.,smoothstep(.12,.55,vY));oC=vec4(air(leaf(a,N,vR,vU.w*mix(.78,1.,vY),low,vU.z*uTr),vR),1.);}`;
/** 近处的石头、倒木、蕨、落枝、高草。每件一个实例，去留和大小由顶点着色器按植被图决定 */
const PROP_VS = HEAD + /* glsl */`in vec4 uvw;in vec3 iC;uniform vec4 uPr,uOn;uniform float uTilt,uRain;out vec4 vU;out vec3 vR,vN,vC,vQ,vM;out float vF;
#ifdef BIG
#define MH tVH
#define MT tVT
#define MG tVG
#define MM uFM
#define MN_ ${FN}
#else
#define MH tNH
#define MT tNT
#define MG tNG
#define MM uNM
#define MN_ ${NN}
#endif
void main(){ivec2 c=ivec2(iC.xy);vec4 q=texelFetch(tSc,(c+ivec2(91,17))&${SN - 1},0),q2=texelFetch(tSc,(c.yx+ivec2(23,131))&${SN - 1},0);vec2 x=(vec2(c)+.5+(q.rg-.5)*.95)*iC.z,u=(x-MM.xy)/MM.z+.5;gl_Position=GONE;if(min(u.x,u.y)<.004||max(u.x,u.y)>.996)return;
 float T=cov(MT,u,MN_),G=cov(MG,u,MN_),S=texelFetch(MH,ivec2(u*float(MN_)),0).g;if(T+G+S<.35||max(T*uOn.x,max(G*uOn.y,S*uOn.z))<=q2.a)return;
 vec3 P=uE*(x.x-uCL.x)+uN*(x.y-uCL.z)+uA*(bil(MH,u,MN_)-uCL.y);float d=length(P),far=uPr.z*(.7+.3*q2.r);vF=1.-smoothstep(far*.75,far,d);if(vF<=0.)return;float e=1.5/float(MN_),k=MM.z*2.*e;vec2 sl=vec2(bil(MH,u+vec2(e,0),MN_)-bil(MH,u-vec2(e,0),MN_),bil(MH,u+vec2(0,e),MN_)-bil(MH,u-vec2(0,e),MN_))/k;vec3 n=normalize(uA-(uE*sl.x+uN*sl.y)*uTilt);
 float s=mix(uPr.x,uPr.y,q2.g*q2.g*(uOn.z>.5?q2.b:1.))*(uOn.x>.3&&uOn.z<.2?1.+1.1*uRain:1.),a=q.b*40.;vec3 X=normalize(cross(uN*cos(a)+uE*sin(a),n)),Z=cross(X,n);mat3 M=mat3(X,n,Z);vec3 p=position;if(uvw.z>.5&&uvw.z<1.5)p.xz+=max(0.,p.y-.1)*.05*vec2(sin(uTime*1.9+x.x),cos(uTime*1.5+x.y));
 vR=P+M*p*s-n*uPr.w*s;vN=M*normal;vQ=position*s+q.rgb*40.;vM=normal;vU=uvw;vec4 t=T>G?textureLod(MT,u,0.):textureLod(MG,u,0.);vC=t.rgb*t.rgb;if(uvw.z>.5&&uvw.z<1.5)vC=dryK(vC);gl_Position=projectionMatrix*viewMatrix*vec4(vR,1.);}`;
const PROP_FS = COMMON + /* glsl */`in vec4 vU;in vec3 vR,vN,vC,vQ,vM;in float vF;
#ifdef SHADOW
uniform sampler2D tAt;void main(){if(vU.z>.5&&vU.z<1.5&&texture(tAt,vU.xy).a<.4)discard;}
#else
out vec4 oC;uniform sampler2D tAt;uniform vec3 uA;uniform mediump sampler2DArray tMA;uniform vec4 uAvg[${MATS.length}];uniform float uMatOn;uniform vec3 uTint;
#include <lighting>
${LEAF}
vec3 rk(int id,vec3 q,vec3 w){float k=1./max(.6,uAvg[id].w*.6);return (texture(tMA,vec3(q.zy*k,id)).rgb*w.x+texture(tMA,vec3(q.xz*k,id)).rgb*w.y+texture(tMA,vec3(q.xy*k,id)).rgb*w.z)/uAvg[id].rgb;}
void main(){if(cutAway(vR))discard;if(vF<=jitN())discard;vec3 N=normalize(vN);
 if(vU.z>1.5){vec3 w=pow(abs(normalize(vM)),vec3(4));w/=w.x+w.y+w.z;float up=smoothstep(.35,.8,dot(N,uA)),wet=smoothstep(.02,.10,vC.g-.5*(vC.r+vC.b)+.03);vec3 t=mix(vec3(1),rk(${MATS.indexOf('rock')},vQ,w),uMatOn),ms=mix(vec3(1),rk(${MATS.indexOf('rock_mossy')},vQ,w),uMatOn);float m=up*wet*smoothstep(.8,1.3,lum(ms)+.35);vec3 a=mix(mix(vec3(.20,.185,.165),vC*1.15,.4)*min(t,vec3(2.2)),vC*1.1*min(ms,vec3(2.)),m*.75);oC=vec4(air(leaf(a,N,vR,vU.w,1.,0.),vR),1.);return;}
 vec4 t=texture(tAt,vU.xy);vec2 px=fwidth(vU.xy)*vec2(${COLS * 512}.,${ROWS * 512}.);if(vU.z>.5&&cut(t.a,px,log2(max(1e-3,max(px.x,px.y))))<.5)discard;if(vU.z<.5&&!gl_FrontFacing)N=-N;
 vec3 a=vU.z>.5?vC*uTint*mix(vec3(lum(t.rgb)),t.rgb,.5)*vec3(4.5,4.6,4.9):mix(mix(vec3(lum(t.rgb)),t.rgb,.45)*vec3(.24,.22,.19),vC*.9,smoothstep(.3,.9,dot(N,uA))*.55);oC=vec4(air(leaf(a,vU.z>.5?normalize(N+uA*.6):N,vR,vU.w,1.,vU.z*.6),vR),1.);}
#endif
`;
/** 视角编码：半球八面体展开 */
const OCT = /* glsl */`
vec2 hoEnc(vec3 d){d.y=max(d.y,0.);vec2 p=d.xz/(abs(d.x)+abs(d.y)+abs(d.z));return vec2(p.x+p.y,p.x-p.y)*.5+.5;}
vec3 hoDec(vec2 e){e=e*2.-1.;vec2 p=vec2(e.x+e.y,e.x-e.y)*.5;return normalize(vec3(p.x,1.-abs(p.x)-abs(p.y),p.y));}
void basis(vec3 d,out vec3 r,out vec3 u){r=abs(d.y)>.999?vec3(1,0,0):normalize(cross(vec3(0,1,0),d));u=cross(d,r);}
`;
/** 远处的树：一块 16×16 格，一次绘制一批块。画阴影时朝向太阳 */
const IMP_VS = HEAD + OCT + /* glsl */`in float dummy;in vec3 iB;
#ifdef CLUMP
uniform sampler2D tWT,tWG;uniform highp sampler2D tWH;uniform vec4 uWM,uCSp[${NC}];uniform vec2 uCr;
/** 一丛树。沿坡面错切，丛的底边贴着山坡 */
bool clu(ivec2 c,float env,out vec3 P,out float s,out int k,out float yaw,out vec3 col,out float rk,out vec2 sl){
 vec4 q=texelFetch(tSc,(c+ivec2(19,47))&${SN - 1},0);ivec4 b=ivec4(q*255.+.5);P=vec3(0);s=0.;k=kindOf(b,env);k=env<0.?(k==10?5:fract(q.a*7.7+q.g*3.3)<.10?4:3):k==4?2:k==2||k==6?1:0;rk=fract(q.r*7.31+q.g*3.17);yaw=q.g*40.;col=vec3(0);sl=vec2(0);vec2 x=(vec2(c)+.5+(q.rg-.5)*.7)*${CLW}.,u=(x-uWM.xy)/uWM.z+.5;if(min(u.x,u.y)<.002||max(u.x,u.y)>.998)return false;
 vec4 t=textureLod(tWT,u,0.);float sh=0.;if(t.a<.18+.55*q.a){vec4 g=textureLod(tWG,u,0.);if(g.a<.45||q.a>.15||texelFetch(tWH,ivec2(u*${FN}.),0).g<-.05)return false;t.rgb=g.rgb*.82;k=2;sh=1.;}/* 草地上零星的灌丛 */const float e=1./${FN}.;float h=bil(tWH,u,${FN});P=uE*(x.x-uCL.x)+uN*(x.y-uCL.z)+uA*(h-uCL.y);sl=vec2(bil(tWH,u+vec2(e,0),${FN})-bil(tWH,u-vec2(e,0),${FN}),bil(tWH,u+vec2(0,e),${FN})-bil(tWH,u-vec2(0,e),${FN}))/(uWM.z*2.*e);s=(.82+.40*rk)*(k==2?.8:1.)*(1.-sh*(.35+.3*rk));P-=uA*1.2;col=treeK(t.rgb*t.rgb,length(P));if(env<0.)col*=mix(vec3(1.),rainK(q,k==5?10:7),k==5?1.:.55);return true;}
#endif
out vec3 vO;out vec2 vA,vB,vCc;flat out vec3 vW;flat out ivec3 vFr;flat out vec3 vC;flat out vec4 vI;out vec3 vR;out float vY;flat out float vF;
void main(){int t=gl_VertexID>>2,q=gl_VertexID&3;vec3 P,c;float s,yaw,rk;int k;ivec2 id=ivec2(iB.xy)*${BK}+ivec2(t&${BK - 1},t/${BK});
#ifdef CLUMP
 vec2 sl;if(!clu(id,iB.z,P,s,k,yaw,c,rk,sl)){gl_Position=GONE;return;}float d=length(P);vF=smoothstep(.60,.92,d/uRg.x)*(1.-smoothstep(.72,1.,d/uCr.x))*uCr.y;if(vF<=0.){gl_Position=GONE;return;}vec2 sp=uCSp[k].xy;
#else
 if(!tree(id,iB.z,P,s,k,yaw,c,rk)){gl_Position=GONE;return;}float d=length(P);vec2 sp=uSp[k].xy;
#ifdef SHADOW
 s*=uVk;/* 镜头升降时树影随树一起慢慢长出来 */
#else
 {float nb=k==8?${G1}.:uRg.y;vF=smoothstep(nb-8.,nb+8.,d)*uVk;}if(vF<=0.){gl_Position=GONE;return;}
#endif
#endif
 float rad=sp.x*s;vec3 C=P+uA*sp.y*s;mat3 M=rot(yaw);
#ifdef SHADOW
 vec3 V=uLgt;if(k<7||k==9)C-=V*rad*.30;/* 高树的冠在上头，片子再往后挪就会从林冠中间切过去，影子齐齐断一条线 */
#else
 vec3 V=-normalize(C);
#endif
 vec3 r=normalize(cross(abs(dot(V,uA))>.999?uN:uA,V)),u=cross(V,r);vec2 o=vec2(q==1||q==2?1.:-1.,q>1?1.:-1.);vec3 X=(r*o.x+u*o.y)*rad;vR=C+X;vO=vec3(o,rad);
#ifdef CLUMP
 vR+=uA*clamp(dot(sl,vec2(dot(X,uE),dot(X,uN))),-rad,rad);
#endif
 vY=sat((dot(X,uA)/rad+1.)*.5);
 vec3 lv=normalize(V*M),lx=(X*M)/rad;vec2 e=hoEnc(lv)*${FR - 1}.;vec2 f=min(floor(e),vec2(${FR - 2}.)),w=e-f;vec2 g=w.x>w.y?vec2(1,0):vec2(0,1);vec2 F[3]=vec2[3](f,f+g,f+1.);vW=vec3(1.-max(w.x,w.y),abs(w.x-w.y),min(w.x,w.y));
 vec2 U[3];for(int i=0;i<3;i++){vec3 D=hoDec(F[i]/${FR - 1}.),a,b;basis(D,a,b);vec3 h=lx-lv*(dot(lx,D)/max(.3,dot(lv,D)));U[i]=clamp(vec2(dot(h,a),dot(h,b))*.5+.5,-.5,1.5);}
 vA=U[0];vB=U[1];vCc=U[2];vFr=ivec3(int(F[0].x)+int(F[0].y)*${FR},int(F[1].x)+int(F[1].y)*${FR},int(F[2].x)+int(F[2].y)*${FR});vC=c;vI=vec4(float(k),yaw,rk,d);gl_Position=projectionMatrix*viewMatrix*vec4(vR,1.);}`;
const IMP_FS = COMMON + /* glsl */`in vec3 vO;in vec2 vA,vB,vCc;flat in vec3 vW;flat in ivec3 vFr;flat in vec3 vC;flat in vec4 vI;in vec3 vR;in float vY;flat in float vF;
#ifndef SHADOW
out vec4 oC;
#endif
uniform sampler2D tIC,tIN;uniform vec3 uTi[${NS}],uE,uN,uA;
#ifdef CLUMP
#define ROWS_ ${Math.ceil(NC / IC)}.
#define PX_ ${CLP}.
#else
#define ROWS_ ${Math.ceil(NS / IC)}.
#define PX_ ${FP}.
#endif
${BARE}#include <lighting>
${LEAF}
vec2 at(vec2 u,int f){int k=int(vI.x);vec2 c=vec2(f%${FR}+k%${IC}*${FR},f/${FR}+k/${IC}*${FR});return (c+clamp(u,.01,.99))/vec2(${FR * IC}.,${FR}.*ROWS_);}
void main(){if(cutAway(vR))discard;float j=jitN(),j2=fract(j*7.77+.31);vec2 u=j2<vW.x?vA:j2<vW.x+vW.y?vB:vCc;int f=j2<vW.x?vFr.x:j2<vW.x+vW.y?vFr.y:vFr.z;if(min(u.x,u.y)<0.||max(u.x,u.y)>1.)discard;
 vec2 dx=dFdx(vA)*PX_,dy=dFdy(vA)*PX_;float lod=clamp(.5*log2(max(1e-6,max(dot(dx,dx),dot(dy,dy)))),0.,4.);vec2 p=at(u,f);vec4 t=textureLod(tIC,p,lod);if(bare(u*11.+float(f))&&(abs(u.x-.5)>.045||vY>.62))discard;
#ifdef SHADOW
 if(t.a<.30)discard;
#else
 
#ifdef CLUMP
 if(vF<=j)discard;
#else
 if(vF<=1.-j)discard;/* 和近处的实体树用互补的像素，交替时合起来正好盖满，不漏背景 */
#endif
 if(t.a*(1.+lod*.25)<.28+.34*fract(j*3.1+.17))discard;vec4 n=textureLod(tIN,p,lod);{float k=1./max(t.a,.12);n=min(n*k,1.);t.rgb=min(t.rgb*k,1.);}/* 缩小后边缘混进了全零的背景，按覆盖率还原，否则树有一圈黑边 */vec3 N=n.xyz*2.-1.;float c=cos(vI.y),s=sin(vI.y);vec3 S=-uN;N=normalize((uE*c+S*s)*N.x+uA*N.y+(S*c-uE*s)*N.z+1e-4);
 int k=int(vI.x);
#ifdef CLUMP
 vec3 ti=k==1?uTi[2]:k==2?uTi[4]:k==5?uTi[10]:k>2?uTi[7]:vec3(1.);float low=mix(.70,1.,smoothstep(.30,.75,vY)),tr=k==1?.3:.7;
#else
 vec3 ti=uTi[k];float low=mix(.62,1.,smoothstep(.12,.62,vY)),tr=k==2||k==6?.3:k==3?.1:.75;
#endif
 vec3 a=vC*ti*mix(vec3(lum(t.rgb)),t.rgb,.5)*vec3(4.5,4.6,4.9);
#ifdef CLUMP
 a*=vec3(1.17,1.18,1.42);N=normalize(N+uA*.55);n.a=mix(1.,n.a,.45); // 一丛是许多棵树，侧面也有受光的树冠，不能像一个球那样黑一圈
#endif
 /* 远树是一张平片，直接拿片上的点去查影子，会被自己的投影片切出一条水平线，下半截全黑。改取鼓起来的树冠表面那一点 */vec3 rs=vR*(1.-vO.z*.8*sqrt(max(0.,1.-dot(vO.xy,vO.xy)))/max(1.,length(vR)));
 oC=vec4(air(leaf(a,N,rs,n.a*mix(.78,1.,vY),low,tr),vR),1.);
#endif
}`;
/** 草：一块 16×16 丛，每丛两片交叉的面片 */
const GRASS_VS = HEAD + /* glsl */`in float dummy;in vec3 iB;uniform float uRain;out vec2 vU;out vec3 vR,vC;out vec3 vT;flat out float vF,vS;
#ifdef FARG
#define CELL_ ${GF}
#define FR_ min(${GMAX}.,uRg.z*${GFAR})
#else
#define CELL_ ${GW}
#endif
void main(){int t=gl_VertexID>>3,q=gl_VertexID&3,w=(gl_VertexID>>2)&1;ivec2 c=ivec2(iB.xy)*${BK}+ivec2(t&${BK - 1},t/${BK});/* 一格两片，各有各的位置和朝向，不交叉成十字 */vec4 h=texelFetch(tSc,(c+ivec2(37,91)+w*ivec2(71,23))&${SN - 1},0),h2=texelFetch(tSc,(c.yx+ivec2(11,53)+w*ivec2(29,97))&${SN - 1},0);vec2 x=(vec2(c)+h.rg*1.3)*CELL_,u=(x-uNM.xy)/uNM.z+.5;if(min(u.x,u.y)<.004||max(u.x,u.y)>.996){gl_Position=GONE;return;}
 float cr=texelFetch(tNH,ivec2(u*${NN}.),0).g,m=cov(tNG,u,${NN});/* 林中空地晒得到太阳，草长得密 */{float gap=texelFetch(tSc,((ivec2(floor(x/${CW}.))>>2)+ivec2(71,29))&${SN - 1},0).a;m=max(m,cov(tNT,u,${NN})*.78*smoothstep(.10,.05,gap));m*=1.-smoothstep(.3,.7,cr);/* 石壁上不长 */}cr=max(0.,-cr);/* 田里：整片一样高、一样密 */if(cr>0.)m=1.;m*=1.-uRain*.62*smoothstep(.2,.7,cov(tNT,u,${NN}));if(smoothstep(.2,.9,m)*.95<=h.a){gl_Position=GONE;return;}vec3 P=uE*(x.x-uCL.x)+uN*(x.y-uCL.z)+uA*(bil(tNH,u,${NN})-uCL.y);float d=length(P);vF=1.-smoothstep(uRg.z*(.15+.5*h2.r),uRg.z*(.45+.55*h2.r),d);
#ifdef FARG
 /* 远处的草：一片代表一米多宽的一簇，在近处的草变稀的地方接上，再往外逐渐变矮 */vF=(1.-vF)*(1.-smoothstep(FR_*(.45+.3*h2.r),FR_*(.7+.3*h2.r),d));
#endif
 if(vF<=0.){gl_Position=GONE;return;}
 float a=h2.g*6.28+h.b*2.,H=(.34+.42*h2.a*h2.a)*(.6+.4*m)*vF,W=.50+.40*h2.r,sx=q==1||q==2?.5:-.5,sy=q>1?1.:0.;
#ifdef FARG
 W=.9+.9*h2.r;
#endif
 if(cr>0.)H=cr*(.86+.28*h2.a)*vF;
 vec3 r=uE*cos(a)+uN*sin(a),hv=normalize(P-uA*dot(P,uA)+1e-3);r=normalize(r-hv*dot(r,hv)*.65);/* 侧对镜头的片子只剩一条线，往镜头转过来一些 */vec3 wd=(uE*.8+uN*.6)*(sin(uTime*1.7+x.x*.35+x.y*.21)+.6*sin(uTime*3.1+x.x*1.3))*.045;vec3 t0=textureLod(tNG,u,0.).rgb;
 /* 从高处往下看，竖着的片子只剩一条线，像撒了一地短棍：让它往远处倒，正对视线 */float sv=sat(-dot(P,uA)/d),le=asin(sv)*.85*smoothstep(5.,14.,d);vS=smoothstep(.3,.7,sv)*smoothstep(20.,38.,d);
 /* 二三十米外俯视时一片代表一圆丛草：草片放倒后接近正方，形状在片元里画成往外散开的一丛 */H=mix(H,W*.85*sqrt(vF),vS);W*=mix(1.,sqrt(vF),vS);
 vR=P+r*sx*W+(uA*cos(le)+hv*sin(le))*sy*H-uA*.03+(wd+(uE*(h.r-.5)+uN*(h.g-.5))*.25)*sy*H*2.;
#ifdef FARG
 /* 片子宽，两端要各自贴住坡面 */{vec2 k=vec2(dot(r,uE),dot(r,uN))*W*.5/uNM.z;vR+=uA*(sx*(bil(tNH,u+k,${NN})-bil(tNH,u-k,${NN})));}
#endif
 vU=vec2((float(${CELL.grass % COLS}+(cr>0.?2:int(h2.r*2.99)))+.01+.98*(sx+.5))/${COLS}.,(${CELL.grass / COLS | 0}.+.01+.98*(1.-sy))/${ROWS}.);vC=dryK(t0*t0)*(.95+.45*h.r)*mix(vec3(1.),vec3(1.42,1.14,.74),step(.80,h2.b)*.6);/* 五丛里有一丛是枯黄的 */vC=mix(vC,vec3(1.06,1.,.70)*lum(vC),max(.55*vS,.3*smoothstep(10.,45.,d)))*(1.+.4*smoothstep(8.,45.,d));if(cr>0.)vC=t0*t0*(.80+.36*h.r)*(1.+.25*smoothstep(8.,45.,d));/* 远一点的草丛和底下的土混在一起，亮度也向地面靠，不然一丛丛是黑点 */vT=vec3(sx*2.,sy,h.r);gl_Position=projectionMatrix*viewMatrix*vec4(vR,1.);}`;
const GRASS_FS = COMMON + /* glsl */`in vec2 vU;in vec3 vR,vC;in vec3 vT;flat in float vF,vS;out vec4 oC;uniform sampler2D tAt;uniform vec3 uA;
#include <lighting>
${LEAF}
void main(){if(cutAway(vR))discard;vec4 t=texture(tAt,vU);/* 俯视：贴图里草叶尖太稀，远看只剩底部一条。改画成从中心往外散开的十几根草叶，长短不一 */if(vS>.01){vec2 q=vec2(vT.x,vT.y*2.-1.);float r=length(q),an=(atan(q.y,q.x)*.15915+.5)*17.+vT.z*17.,id=mod(floor(an),17.),bl=.5+.5*fract(sin(id*12.99+vT.z*78.2)*43758.55),al=(1.-smoothstep(bl*.8,bl,r))*(1.-smoothstep(.55,1.,abs(fract(an)*2.-1.)*(.35+r)));t.a=mix(t.a,al,vS);}vec2 px=fwidth(vU)*vec2(${COLS * 512}.,${ROWS * 512}.);if(leafOff(t.a,log2(max(1e-3,max(px.x,px.y)))-1.5))discard;vec3 a=vC*mix(vec3(1.),mix(vec3(lum(t.rgb)),t.rgb,.5-.35*vS)*4.2,.85-.4*vS);/* 按草叶贴图的平均亮度归一，整体亮度跟着地面走 */oC=vec4(air(leaf(a,normalize(uA+geoN(vR)*.25),vR,mix(mix(.6,1.,vT.y),.95,vS),mix(.75,1.,vT.y),.6*vT.y),vR),1.);}`;
/** 烘焙：把模型从各个方向拍成图片 */
const BAKE_VS = /* glsl */`in vec4 uvw;uniform vec3 uR,uU,uD,uC;out vec4 vU;out vec3 vN;void main(){vec3 p=(position-vec3(0,uC.y,0))/uC.x;vU=uvw;vN=normal;gl_Position=vec4(dot(p,uR),dot(p,uU),dot(p,uD)*.45+.5,1.);}`;
const BAKE_FS = /* glsl */`precision highp float;in vec4 vU;in vec3 vN;layout(location=0)out vec4 oA;layout(location=1)out vec4 oN;uniform sampler2D tAt;uniform vec3 uBk;void main(){vec4 t=texture(tAt,vU.xy,-.5);if(vU.z>.5&&t.a<.4)discard;vec3 N=normalize(vN);if(vU.z<.5&&!gl_FrontFacing)N=-N;oA=vec4(vU.z>.5?t.rgb:t.rgb*uBk,1.);oN=vec4(N*.5+.5,vU.w);}`;

type Map3 = THREE.WebGLRenderTarget;
/** 地面上一个圆（p 是圆心相对镜头的位置）是否整个落在剖面盒的水平范围里。M 把位置换到盒子坐标，S 是盒子半边长 */
export const dugOut = (M: ArrayLike<number>, S: { x: number; z: number }, p: V3, r: number): boolean => Math.abs(M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12]) < 1 - r / S.x && Math.abs(M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]) < 1 - r / S.z;
export class Veg {
  readonly group = new THREE.Group(); ready = false; on = true; /** 树、树丛、草的最远距离，按画质定 */ range = 1500; clumps = 5000; grass = 48; readonly stat = { trees: 0, blocks: 0, grass: 0, clumps: 0, props: 0 };
  private sp: Species[] = species(); readonly sc = scatter(); /** 镜头在水下：植被图照画（海床上的珊瑚、海藻按它摆，见 reef.ts），陆上的植被不画 */ sunk = false; private was = false; /** 远图画好了 */ maps = false; /** 近图画好了 */ nearMap = false; private far: [Map3, Map3]; private near: Map3; private wide: Map3; private wc: [number, number] = [1e9, 0]; private wver = -1; private wat = -9; private env = new Map<number, number>(); private fi = 0; private slice = -1; private ver = -1; private nver = -1; private at = -9; private nat = -9;
  /** 局部坐标系，reef.ts 也用 */ A: V3 = [0, 1, 0]; E: V3 = [1, 0, 0]; N: V3 = [0, 0, 1]; key = ''; /** 镜头在局部坐标系里的位置 */ c: V3 = [0, 0, 0]; private fc: [number, number] = [1e9, 0]; private pend: [number, number] = [0, 0]; private nc: [number, number] = [1e9, 0];
  private meshes: { m: THREE.Mesh; b: THREE.InstancedBufferAttribute; k: number; l: number }[] = []; private imp!: THREE.Mesh; private clu!: THREE.Mesh; private gr!: THREE.Mesh; private gf!: THREE.Mesh; private sh: THREE.Mesh[] = []; private pr: { m: THREE.Mesh; s: THREE.Mesh; b: THREE.InstancedBufferAttribute; k: number; far: number }[] = []; private planes = new Float64Array(16); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private gs = new THREE.Scene(); private pos: V3 = [0, 0, 0]; private active = false;
  constructor(private r: THREE.WebGLRenderer, private ground: Ground) {
    const mk = (n: number): Map3 => { const t = new THREE.WebGLRenderTarget(n, n, { count: 3, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); t.textures[0].format = THREE.RGFormat; t.textures[0].type = THREE.FloatType; for (const i of [1, 2]) t.textures[i].minFilter = t.textures[i].magFilter = THREE.LinearFilter; t.scissorTest = true; return t; };
    this.far = [mk(FN), mk(FN)]; this.near = mk(NN); this.wide = mk(FN); const s = new THREE.DataTexture(this.sc, SN, SN, THREE.RGBAFormat); s.minFilter = s.magFilter = THREE.NearestFilter; s.needsUpdate = true; VU.tSc.value = s; for (let k = 0; k < SN * SN; k++) if (isGiant(this.sc[k * 4], this.sc[k * 4 + 1])) this.giants.push([k % SN, k / SN | 0]); this.cam.matrixAutoUpdate = false; this.gs.matrixWorldAutoUpdate = false; this.group.visible = false;
    this.sp.forEach((q, k) => { VU.uSp.value[k].set(q.rad, q.cy, 0, 0); VU.uTi.value[k].set(...q.tint); });
  }
  async load(assets: Assets) {
    const [a, b, g, k] = await Promise.all(['leaf_a_c', 'leaf_b_c', 'foliage_c', 'bark_c'].map(n => assets.image(`assets/tex/${n}.webp`))); VU.tAt.value = this.atlas(a, b, g, k); for (const i of [a, b, g, k]) i.close(); Pass.now(() => { [VU.tIC.value, VU.tIN.value] = this.bake(this.sp.map(s => ({ g: this.geo(s.lod[0]), rad: s.rad, cy: s.cy })), FP); this.bakeClumps(); }); this.build(); this.ready = true;
  }
  /** 叶簇图集：把实拍的单片叶子排成一簇一簇。存的是与平均色之比，颜色由植被图给 */
  private atlas(la: ImageBitmap, lb: ImageBitmap, fo: ImageBitmap, bark: ImageBitmap): THREE.DataTexture {
    const S = 512, W = COLS * S, H = ROWS * S, cv = new OffscreenCanvas(W, H), x = cv.getContext('2d', { willReadFrequently: true })!; let q = 5; const r = () => (q = q * 16807 % 2147483647) / 2147483647;
    const cell = (c: number, f: () => void) => { x.save(); x.beginPath(); x.rect(c % COLS * S, (c / COLS | 0) * S, S, S); x.clip(); x.translate(c % COLS * S + S / 2, (c / COLS | 0) * S + S - 6); f(); x.restore(); };
    // 每种叶片先缩小并做出六档亮度，再反复贴；逐片套滤镜要好几秒
    type Set6 = { c: OffscreenCanvas[]; cols: number; rows: number; w: number; h: number }; const prep = (im: ImageBitmap, cols: number, rows: number, h: number): Set6 => { const w = Math.round(h * (im.width / cols) / (im.height / rows)); return { cols, rows, w, h, c: Array.from({ length: 6 }, (_, k) => { const o = new OffscreenCanvas(w * cols, h * rows), q2 = o.getContext('2d', { willReadFrequently: true })!; q2.imageSmoothingQuality = 'high'; q2.filter = `brightness(${.38 + k * .17})`; q2.drawImage(im, 0, 0, w * cols, h * rows); return o; }) }; };
    const leaf = (im: Set6, px: number, py: number, a: number, s: number, br: number) => { const { w, h } = im, i = Math.floor(r() * im.cols), j = Math.floor(r() * im.rows), c = im.c[Math.max(0, Math.min(5, Math.round((br - .38) / .17)))]; x.save(); x.translate(px, py); x.rotate(a); x.scale(r() < .5 ? -1 : 1, .75 + .3 * r()); x.drawImage(c, i * w, j * h, w, h, -s / 2 * w / h, -s, s * w / h, s); x.restore(); };
    const A6 = prep(la, 3, 3, 40), B6 = prep(lb, 3, 2, 40), N6 = prep(fo, 9, 1, 96);
    const twig = (x0: number, y0: number, x1: number, y1: number, w: number) => { x.strokeStyle = '#5a4a38'; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo((x0 + x1) / 2 + (r() - .5) * 30, (y0 + y1) / 2, x1, y1); x.stroke(); };
    // 阔叶：一根平展的枝条，主枝两侧互生小枝，小枝上再长叶。枝与枝之间留出空隙，叠起来才像树冠而不是布片
    const spray = (im: Set6, X: number, Y: number, a: number, L: number, s: number, d: number) => { const bend = (r() - .5) * .5, n = d ? (d > 1 ? 7 : 8) : Math.max(4, Math.round(L / (s * .42))); let x0 = X, y0 = Y; const kids: [number, number, number, number][] = [];
      for (let i = 1; i <= n; i++) { const f = i / n, b = a + bend * f, x1 = x0 + Math.sin(b) * L / n, y1 = y0 - Math.cos(b) * L / n; twig(x0, y0, x1, y1, d ? 1 + d * 1.5 * (1.15 - f) : 1); x0 = x1; y0 = y1; const e = i & 1 ? 1 : -1; if (d) { if (i > 1 || d < 2) kids.push([x1, y1, b + e * (.62 + .35 * r()) * (1 - .25 * f), L * (d > 1 ? .40 : .42) * (1 - .45 * f) * (.8 + .4 * r())]); } else for (const k of i === n ? [0, .7, -.7] : [e * (.75 + .5 * r())]) if (r() < .93) leaf(im, x1, y1, b + k + (r() - .5) * .5, s * (.75 + .5 * r()), .34 + .75 * r() ** .8); }
      for (const k of kids) spray(im, k[0], k[1], k[2], Math.max(s * 1.6, k[3]), s, d - 1); if (d) spray(im, x0, y0, a + bend, L * .16, s, 0); };
    for (const [c, im, s] of [[CELL.broadA, A6, 17], [CELL.broadB, B6, 18]] as const) cell(c, () => { for (const [a, L] of [[-.66, 350], [.64, 360], [.02, 440]]) spray(im, 0, 0, a, L, s, 2); });
    cell(CELL.pine, () => { twig(0, 0, 0, -470, 7); for (let s = 0; s < 17; s++) for (const d of [-1, 1]) { const y = -22 - s * 26, L = (236 - s * 11) * (.8 + .3 * r()), X = d * L, Y = y - L * .42; twig(0, y, X, Y, 3); for (let i = 0; i < 26; i++) { const f = (i + .5) / 26, a = Math.atan2(X, -(Y - y)) + (i & 1 ? 1 : -1) * (.5 + .4 * r()); leaf(N6, X * f, y + (Y - y) * f, a, 62 + 26 * r(), .4 + .75 * r()); } } });
    cell(CELL.twig, () => { const br = (X: number, Y: number, a: number, L: number, w: number, d: number) => { const X2 = X + Math.sin(a) * L, Y2 = Y - Math.cos(a) * L; twig(X, Y, X2, Y2, w); if (d) for (let i = 0; i < 3; i++) { const f = .4 + .6 * r(); br(X + (X2 - X) * f, Y + (Y2 - Y) * f, a + (r() - .5) * 1.7, L * (.45 + .3 * r()), w * .6, d - 1); } }; for (let i = 0; i < 4; i++) br(0, 0, (i / 3 - .5) * 1.1, 230 + 60 * r(), 9, 3); });
    // 草：细长的叶子从根部散开，越长越往外弯、尖上垂下来；一成多是枯叶，第三种带草穗
    const blade = (X: number, dx: number, L: number, w: number, droop: number, c: readonly number[]) => { const x1 = X + dx * .25, y1 = -L * .62, x2 = X + dx, y2 = -L * (1 - droop), g = x.createLinearGradient(0, 0, 0, -L); for (const [t, k] of [[0, .42], [.35, .82], [1, 1.12]]) g.addColorStop(t, `rgb(${c.map(v => Math.min(255, v * k) | 0).join(',')})`); x.fillStyle = g; x.beginPath(); x.moveTo(X - w, 0); x.quadraticCurveTo(x1 - w, y1, x2, y2); x.quadraticCurveTo(x1 + w, y1 + w, X + w, 0); x.fill(); };
    for (let g = 0; g < 3; g++) cell(CELL.grass + g, () => { const N = 84; for (let i = 0; i < N; i++) { const f = i / N, tall = r(), X = (r() - .5) * 170, L = (130 + 345 * tall * (g === 1 ? 1 : .86)) * (.62 + .38 * f + .1 * r()) * (1 - .35 * Math.abs(X / 85) ** 3), dry = r() < .14 + g * .05, k = .62 + .55 * r(), out = (X / 85) * 120 + (r() - .5) * 190 * tall; blade(X, Math.max(-250 - X, Math.min(250 - X, out)), Math.min(488, L), 3.4 + 3.6 * r(), .03 + .26 * r() * r() + Math.abs(out) / 900, (dry ? [196, 172, 112] : r() < .3 ? [142, 168, 74] : [104, 146, 62]).map(v => v * k)); }
      if (g === 2) for (let i = 0; i < 11; i++) { const X = (r() - .5) * 230, L = 340 + 130 * r(), dx = (r() - .5) * 90; blade(X, dx, L, 2.6, .02, [170, 160, 104]); x.fillStyle = 'rgb(186,162,112)'; for (let k = 0; k < 15; k++) { const t = 1 - k * .012; x.beginPath(); x.ellipse(X + dx * t * t + (k & 1 ? 3 : -3), -L * .98 * t, 3.4, 7.5, (k & 1 ? .5 : -.5), 0, 7); x.fill(); } } });
    x.drawImage(bark, 0, 0, bark.width, bark.height, CELL.bark % COLS * S, (CELL.bark / COLS | 0) * S, S, S);
    // 除以每格平均亮度；透明处填平均色，缩小后边缘不发黑
    const im = x.getImageData(0, 0, W, H), d = im.data, L = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }); for (let c = 0; c < COLS * ROWS; c++) { const X = c % COLS * S, Y = (c / COLS | 0) * S; let R0 = 0, G0 = 0, B0 = 0, n = 0; for (let y = Y; y < Y + S; y++) for (let i = (y * W + X) * 4, e = i + S * 4; i < e; i += 4) if (d[i + 3] > 128) { R0 += L[d[i]]; G0 += L[d[i + 1]]; B0 += L[d[i + 2]]; n++; }
      R0 /= n || 1; G0 /= n || 1; B0 /= n || 1; const raw = c === CELL.bark, l = .2126 * R0 + .7152 * G0 + .0722 * B0 || 1, k = 255 / 2.6; for (let y = Y; y < Y + S; y++) for (let i = (y * W + X) * 4, e = i + S * 4; i < e; i += 4) { if (d[i + 3] < 8) { d[i] = d[i + 1] = d[i + 2] = k * .8; continue; } const u = L[d[i]], v = L[d[i + 1]], w = L[d[i + 2]], z = (.2126 * u + .7152 * v + .0722 * w) / l; if (raw) { d[i] = Math.min(255, u / l * 150); d[i + 1] = Math.min(255, v / l * 150); d[i + 2] = Math.min(255, w / l * 150); d[i + 3] = 255; } else { d[i] = Math.min(255, k * (z * .55 + .45 * u / (R0 || 1))); d[i + 1] = Math.min(255, k * (z * .55 + .45 * v / (G0 || 1))); d[i + 2] = Math.min(255, k * (z * .55 + .45 * w / (B0 || 1))); } } }
    const t = new THREE.DataTexture(new Uint8Array(d.buffer), W, H, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { (t.image as any).data = null; t.onUpdate = null; }; return t;
  }
  private geo(m: { pos: Float32Array; nor: Float32Array; uv: Float32Array; idx: Uint16Array | Uint32Array }) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3)); g.setAttribute('uvw', new THREE.BufferAttribute(m.uv, 4)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); return g; }
  /** 树丛：把低精度的树摆成一块再拍，三种 */
  private bakeClumps() {
    const c = [[0, 1, 0, 1, 5, 4], [2, 2, 2, 6, 3], [4, 4, 4, 0], [7, 7, 7, 7, 1, 9], [7, 7, 7, 7, 1, 9], [10]].map((k, i) => clump(k, this.sp, CLW * 1.12, 31 + i * 7, i === 4 ? GIANT : undefined)); c.forEach((q, i) => VU.uCSp.value[i].set(q.rad, q.cy, 0, 0));
    [VU.tCC.value, VU.tCN.value] = this.bake(c.map(q => ({ g: this.geo(q.mesh), rad: q.rad, cy: q.cy })), CLP);
  }
  /** 每个模型从半球 64 个方向各拍一张，存颜色和法线 */
  private bake(list: { g: THREE.InstancedBufferGeometry; rad: number; cy: number }[], px: number): [THREE.Texture, THREE.Texture] {
    const F = FR * px, n = list.length, W = F * IC, HH = F * Math.ceil(n / IC), t = new THREE.WebGLRenderTarget(W, HH, { count: 2, depthBuffer: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(), r = this.r, m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BAKE_VS, fragmentShader: BAKE_FS, side: THREE.DoubleSide, uniforms: { tAt: VU.tAt, uR: v3(), uU: v3(), uD: v3(), uC: v3(), uBk: { value: new THREE.Vector3(.8, .7, .6) } } }), u = m.uniforms;
    const old = r.getClearColor(new THREE.Color()).clone(), oa = r.getClearAlpha(), ac = r.autoClear; t.scissorTest = true; t.textures.forEach(x => { x.generateMipmaps = false; }); r.autoClear = false; t.viewport.set(0, 0, W, HH); t.scissor.set(0, 0, W, HH); r.setRenderTarget(t); r.setClearColor(new THREE.Color(0, 0, 0), 0); r.clear(true, true, false);
    m.depthFunc = THREE.LessEqualDepth; const f = (i: number) => i / (FR - 1) * 2 - 1;
    list.forEach((s, k) => { const mesh = new THREE.Mesh(s.g, m); s.g.instanceCount = 1; mesh.frustumCulled = false; sc.add(mesh); u.uC.value.set(s.rad, s.cy, 0);
      for (let j = 0; j < FR; j++) for (let i = 0; i < FR; i++) { const a = f(i), b = f(j), x = (a + b) / 2, z = (a - b) / 2, D = new THREE.Vector3(x, 1 - Math.abs(x) - Math.abs(z), z).normalize(), X = Math.abs(D.y) > .999 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(D).normalize(); u.uD.value.copy(D); u.uR.value.copy(X); u.uU.value.copy(D).cross(X); m.uniformsNeedUpdate = true; t.viewport.set((k % IC * FR + i) * px, ((k / IC | 0) * FR + j) * px, px, px); t.scissor.copy(t.viewport); if (k === n - 1 && j === FR - 1 && i === FR - 1) t.textures.forEach(q => { q.generateMipmaps = true; }); r.setRenderTarget(t); r.render(sc, cam); } sc.remove(mesh); s.g.dispose(); });
    r.setRenderTarget(null); r.setClearColor(old, oa); r.autoClear = ac; m.dispose(); return [t.textures[0], t.textures[1]];
  }
  private build() {
    const mat = (vs: string, fs: string, u: Record<string, THREE.IUniform> = {}, o: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...LU, ...VU, ...u }, side: THREE.DoubleSide, ...o }), add = (m: THREE.Mesh) => { m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = -2; this.group.add(m); return m; };
    for (const l of [0, 1]) this.sp.forEach((s, k) => { const g = this.geo(s.lod[l]), b = new THREE.InstancedBufferAttribute(new Float32Array(l ? 3600 : 900), 3); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iC', b); g.instanceCount = 0; this.meshes.push({ m: add(new THREE.Mesh(g, mat(MESH_VS, MESH_FS, { uTint: { value: new THREE.Vector3(...s.tint) }, uBark: { value: k >= RAINY ? new THREE.Vector3(.235, .240, .205) : new THREE.Vector3(.22, .205, .182) }, uTr: { value: s.trans }, uBand: { value: k === GIANT ? new THREE.Vector2(l ? G0 : 0, l ? G1 : G0) : new THREE.Vector2(l ? 45 : 0, l ? 150 : 45) } }))), b, k, l }); });
    const blocks = (quads: number, max: number) => { const g = new THREE.InstancedBufferGeometry(), n = quads * 4, ix = new Uint16Array(quads * 6); for (let i = 0; i < quads; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); g.setAttribute('dummy', new THREE.BufferAttribute(new Uint8Array(n), 1)); g.setIndex(new THREE.BufferAttribute(ix, 1)); const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iB', b); g.instanceCount = 0; return g; };
    this.imp = add(new THREE.Mesh(blocks(BK * BK, 1400), mat(IMP_VS, IMP_FS))); this.clu = add(new THREE.Mesh(blocks(BK * BK, 500), mat(IMP_VS, IMP_FS, { tIC: VU.tCC, tIN: VU.tCN }, { defines: { CLUMP: 1 } }))); this.gr = add(new THREE.Mesh(blocks(BK * BK * 2, 500), mat(GRASS_VS, GRASS_FS))); this.gf = add(new THREE.Mesh(blocks(BK * BK * 2, 420), mat(GRASS_VS, GRASS_FS, {}, { defines: { FARG: 1 } }))); const sm = mat(IMP_VS, IMP_FS, {}, { defines: { SHADOW: 1 }, colorWrite: false }); sm.allowOverride = false;
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(blocks(BK * BK, 800), sm); m.frustumCulled = false; m.matrixAutoUpdate = false; m.layers.set(2); this.sh.push(m); }
    const G = this.ground.uniforms; props().forEach((q, k) => { const g = this.geo(q.mesh), big = q.far > 100, b = new THREE.InstancedBufferAttribute(new Float32Array(1500), 3), u = { tMA: G.tMA, uAvg: G.uAvg, uMatOn: G.uMatOn, uPr: { value: new THREE.Vector4(...q.size, q.far, q.sink) }, uOn: { value: new THREE.Vector4(...q.on, 0) }, uTilt: { value: q.tilt }, uTint: { value: new THREE.Vector3(...([[1, 1, 1], [1, 1, 1], [1, 1, 1], [1.15, 1.12, .8], [1.05, .62, .34], [.98, .96, .72], [1, 1, 1]][k])) } }, def = big ? { BIG: 1 } : {}; b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iC', b); g.instanceCount = 0;
      const m = add(new THREE.Mesh(g, mat(PROP_VS, PROP_FS, u, { defines: def }))), sm2 = mat(PROP_VS, PROP_FS, u, { defines: { ...def, SHADOW: 1 }, colorWrite: false }); sm2.allowOverride = false; const s = new THREE.Mesh(g, sm2); s.frustumCulled = false; s.matrixAutoUpdate = false; s.layers.set(2); m.visible = false; this.pr.push({ m, s, b, k, far: q.far }); });
  }
  /** 预编译用：阴影版本 */
  shadowProbe() { return this.sh[0]; }
  private local(p: V3): V3 { const { A, E, N } = this, x = p[0] - A[0] * R, y = p[1] - A[1] * R, z = p[2] - A[2] * R, q: V3 = [x, y, z]; return [dot(q, E), dot(q, A), dot(q, N)]; }
  private put(m: THREE.Mesh, list: number[]) { const g = m.geometry as THREE.InstancedBufferGeometry, b = g.getAttribute('iB') as THREE.InstancedBufferAttribute, n = Math.min(list.length / 3, b.count); (b.array as Float32Array).set(n * 3 === list.length ? list : list.slice(0, n * 3)); b.clearUpdateRanges(); b.addUpdateRange(0, n * 3); b.needsUpdate = true; g.instanceCount = n; m.visible = n > 0; return n; }
  /** 竖直柱体（中心在局部坐标 x、z，离镜头竖直距离 lo–hi）是否在视野里 */
  seen(x: number, z: number, lo: number, hi: number, r: number) { const { E, N, A, planes: q, c } = this, a = x - c[0], b = z - c[2], X = E[0] * a + N[0] * b, Y = E[1] * a + N[1] * b, Z = E[2] * a + N[2] * b; for (let i = 0; i < 16; i += 4) { const s = q[i] * X + q[i + 1] * Y + q[i + 2] * Z + q[i + 3], k = q[i] * A[0] + q[i + 1] * A[1] + q[i + 2] * A[2]; if (s + Math.max(k * lo, k * hi) < -r) return false; } return true; }
  /** 剖面打开时，整棵（整块）都在挖掉的范围里的不用提交：片元反正要丢掉，留着只会白算顶点。x、z 是中心，r 是半径 */
  private dug(x: number, z: number, r: number): boolean { const { E, N, A, c } = this; return !!EU.uCutOn.value && dugOut(EU.uCutM.value.elements, EU.uCutS.value, [E[0] * (x - c[0]) + N[0] * (z - c[2]) - A[0] * this.agl, E[1] * (x - c[0]) + N[1] * (z - c[2]) - A[1] * this.agl, E[2] * (x - c[0]) + N[2] * (z - c[2]) - A[2] * this.agl], r); }
  /** 画一张植被图（或其中一条） */
  private draw(t: Map3, half: number, cx: number, cz: number, n: number, s0: number, s1: number) {
    const { E, N, A, c, cam, r } = this, dx = cx - c[0], dz = cz - c[2], H = 9000, g = this.ground, o: V3 = [E[0] * dx + N[0] * dz, E[1] * dx + N[1] * dz, E[2] * dx + N[2] * dz]; cam.left = cam.bottom = -half; cam.right = cam.top = half; cam.near = 0; cam.far = H * 2; cam.matrix.set(E[0], N[0], A[0], o[0] + A[0] * H, E[1], N[1], A[1], o[1] + A[1] * H, E[2], N[2], A[2], o[2] + A[2] * H, 0, 0, 0, 1); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrix).invert(); cam.updateProjectionMatrix();
    this.gs.children = [g.topMesh(half, o, A, c[1])]; t.viewport.set(0, 0, n, n); t.scissor.set(0, s0, n, s1 - s0); r.setRenderTarget(t); Pass.now(() => r.render(this.gs, cam));
  }
  /** 一块地（边长 w 米）的环境：针叶、灌木的比例和湿润程度，各一个字节。只由地点决定，镜头移动时不变 */
  private envOf(i: number, j: number, w: number): number {
    const key = (i + 8192) * 65536 + (j + 8192) * 4 + (w > 200 ? 1 : 0), old = this.env.get(key); if (old !== undefined) return old; if (this.env.size > 6000) this.env.clear();
    const { A, E, N } = this, x = (i + .5) * w / R, z = (j + .5) * w / R, d: V3 = [A[0] + E[0] * x + N[0] * z, A[1] + E[1] * x + N[1] * z, A[2] + E[2] * x + N[2] * z], l = Math.hypot(...d), e = this.ground.terrain.site(d[0] / l, d[1] / l, d[2] / l), y = Math.abs(e.lat), up = e.h + (y - 33) * 115, sm = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const rn = rainAt(e.lon, e.lat); if (rn > 0 && rn > ((Math.imul(i, 374761393) ^ Math.imul(j, 668265263)) >>> 8 & 255) / 256) { const op = e.h < 4 ? e.op : -1, o = rainEnv(Math.round(255 * sm(16, 5, e.h)), op < 0 ? 0 : Math.round(255 * sm(.38, .22, op) * sm(2.8, 1.5, e.h))); this.env.set(key, o); return o; }
    const /* 落霞行省的荒漠和绿洲：没有针叶树，绿洲以外多半是梭梭、红柳 */ sq = e.lon > 73 && e.lon < 105 && e.lat > 20 && e.lat < 46 ? sandsAt(e.lon, e.lat) : undefined, arid = sq ? sq[0] : /* 大荒漠只有梭梭、沙棘 */ e.lon > -21 && e.lon < 61 && Math.abs(e.lat) < 37 ? wasteAt(e.lon, e.lat)[0] : 0; const dry = sm(34.2, 36, y) * (1 - sm(46, 50, y)) * (1 - .6 * sm(.62, .85, e.wet)), con = (.13 + .20 * dry + .82 * sm(1150, 2300, up)) * (1 - .97 * arid), shr = .17 + .42 * dry + .45 * arid * (1 - .8 * (sq?.[2] ?? 0)) + .25 * sm(2700, 3300, up) + /* 锦川的荒原上灌丛多 */ .38 * plainAt(e.lon, e.lat) * (.3 + .7 * sm(25.55, 24.9, e.lat)), wet = Math.min(1, e.wet * (1 - .55 * dry)); const B = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255), o = B(con) | B(shr) << 8 | B(wet) << 16; this.env.set(key, o); return o;
  }
  /** 每帧：更新坐标系、植被图和要画的块 */
  private agl = 0; /** 最高的树比脚下高多少 */ private top = 40; private giants: [number, number][] = [];
  update(pos: V3, agl: number, pv: THREE.Matrix4, light: V3, time: number) {
    this.agl = agl;
    const TOP = 3200, st = this.stat; this.active = this.ready && this.on && agl < TOP; const vk = Math.min(1, Math.max(0, (950 - agl) / 300)), ck = this.clumps ? Math.min(1, Math.max(0, (TOP - agl) / 900)) : 0; VU.uVk.value = vk; VU.uCr.value.set(this.clumps, ck); this.group.visible = this.active; this.ground.uniforms.uVeg.value.set(this.active ? Math.max(vk > 0 ? this.range : 0, ck > 0 ? this.clumps * .8 : 0) : 0, Math.max(vk, ck)); if (!this.active) { this.maps = this.nearMap = false; this.slice = -1; st.trees = st.blocks = st.grass = st.clumps = st.props = 0; return; }
    const ll = dirToLL(pos); { const r = rainAt(ll.lon, ll.lat); VU.uRain.value = r; this.top = r > 0 ? 72 : 40; } const a = Math.round(ll.lat * 10), b = Math.round(ll.lon * 10 * Math.max(.05, Math.cos(a / 10 * D2R))), key = a + ',' + b; this.pos = pos; if (key !== this.key) { this.key = key; this.A = llToDir(b / 10 / Math.max(.05, Math.cos(a / 10 * D2R)), a / 10); [this.E, this.N] = eastNorth(this.A); this.fc = [1e9, 0]; this.nc = [1e9, 0]; this.wc = [1e9, 0]; this.slice = -1; this.env.clear(); }
    // 穿过海面：同一张图在水上记树、水下记珊瑚和海藻，当场整张重画，不然海里会长出树
    if (this.sunk !== this.was) { this.was = this.sunk; this.fc = [1e9, 0]; this.nc = [1e9, 0]; this.wc = [1e9, 0]; this.slice = -1; }
    const c = this.c = this.local(pos), g = this.ground, ft = FAR / FN, nt = NEAR / NN, wt = WIDE / FN, rs = (v: number, s: number) => Math.round(v / s) * s; VU.uE.value.set(...this.E); VU.uN.value.set(...this.N); VU.uA.value.set(...this.A); VU.uCL.value.set(...c); VU.uLgt.value.set(...light); VU.uRg.value.set(this.range, 150, this.grass);
    const trees = vk > 0;
    // 最外圈的图：走出一公里多或地块更新后重画，和远图错开
    if (ck > 0 && (this.wc[0] > 1e8 || Math.hypot(c[0] - this.wc[0], c[2] - this.wc[1]) > WIDE * .07 || (this.wver !== g.version && time - this.wat > 1.5))) { this.wc = [rs(c[0], wt * 8), rs(c[2], wt * 8)]; this.wver = g.version; this.wat = time; this.draw(this.wide, WIDE / 2, this.wc[0], this.wc[1], FN, 0, FN); const t = this.wide; VU.tWH.value = t.textures[0]; VU.tWT.value = t.textures[1]; VU.tWG.value = t.textures[2]; VU.uWM.value.set(this.wc[0], this.wc[1], WIDE, FN); }
    // 远图分四条、四帧画完再换上；近图小，一次画完
    const first = this.fc[0] > 1e8, moved = Math.hypot(c[0] - this.fc[0], c[2] - this.fc[1]) > FAR * .08; if (trees && this.slice < 0 && (first || moved || (this.ver !== g.version && time - this.at > .8))) { this.slice = 0; this.pend = [rs(c[0], ft * 8), rs(c[2], ft * 8)]; this.ver = g.version; this.at = time; }
    if (this.slice >= 0) { const t = this.far[1 - this.fi], q = FN / 4; do { this.draw(t, FAR / 2, this.pend[0], this.pend[1], FN, this.slice * q, (this.slice + 1) * q); this.slice++; } while (first && this.slice < 4); if (this.slice >= 4) { this.slice = -1; this.fi = 1 - this.fi; this.fc = this.pend; VU.tVH.value = t.textures[0]; VU.tVT.value = t.textures[1]; VU.tVG.value = t.textures[2]; VU.uFM.value.set(this.fc[0], this.fc[1], FAR, FN); } }
    const low = agl < this.grass * 1.2, gfar = Math.min(GMAX, this.grass * GFAR), mid = agl < (this.sunk ? 130 : gfar * .8); if (mid && (Math.hypot(c[0] - this.nc[0], c[2] - this.nc[1]) > (NEAR / 2 - gfar) * .7 || (this.nver !== g.version && time - this.nat > .5))) { this.nc = [rs(c[0], nt * 8), rs(c[2], nt * 8)]; this.nver = g.version; this.nat = time; this.draw(this.near, NEAR / 2, this.nc[0], this.nc[1], NN, 0, NN); const t = this.near; VU.tNH.value = t.textures[0]; VU.tNT.value = t.textures[1]; VU.tNG.value = t.textures[2]; VU.uNM.value.set(this.nc[0], this.nc[1], NEAR, NN); }
    const e = pv.elements, P = this.planes; for (let i = 0; i < 4; i++) { const h = i >> 1, s = i & 1 ? -1 : 1, x = e[3] + s * e[h], y = e[7] + s * e[4 + h], z = e[11] + s * e[8 + h], k = 1 / Math.sqrt(x * x + y * y + z * z); P[i * 4] = x * k; P[i * 4 + 1] = y * k; P[i * 4 + 2] = z * k; P[i * 4 + 3] = (e[15] + s * e[12 + h]) * k; }
    this.maps = this.active && trees && this.fc[0] < 1e8 && !!VU.tVH.value; this.nearMap = mid && this.nc[0] < 1e8 && !!VU.tNH.value;
    if (this.sunk) { this.group.visible = false; this.active = false; st.trees = st.blocks = st.grass = st.clumps = st.props = 0; return; }
    st.blocks = trees ? this.put(this.imp, this.blocks(CW * BK, this.range, agl, agl > 170 ? 0 : 60, true)) : (this.imp.visible = false, 0); st.grass = low ? this.put(this.gr, this.blocks(GW * BK, this.grass, agl, 0, true)) : (this.gr.visible = false, 0); st.grass += mid ? this.put(this.gf, this.blocks(GF * BK, gfar, agl, 0, true)) : (this.gf.visible = false, 0);
    st.clumps = ck > 0 ? this.put(this.clu, this.blocks(CLW * BK, this.clumps, agl, agl < this.range * .6 ? Math.sqrt(Math.max(0, (this.range * .6) ** 2 - agl * agl)) : 0, true)) : (this.clu.visible = false, 0);
    // 近处逐棵列出
    const L: number[][] = this.meshes.map(() => []), rr = 158, i0 = Math.floor((c[0] - rr) / CW), i1 = Math.ceil((c[0] + rr) / CW), j0 = Math.floor((c[2] - rr) / CW), j1 = Math.ceil((c[2] + rr) / CW), n = this.sp.length, sc = this.sc; let sum = 0;
    if (agl < rr) for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const x = (i + .5) * CW, z = (j + .5) * CW, d = Math.hypot(x - c[0], z - c[2]); if (d > rr || !this.seen(x, z, -agl - 40 - d * .3, -agl + 40 + d * .3, 15) || this.dug(x, z, CW * .5)) continue; const o = ((j & SN - 1) * SN + (i & SN - 1)) * 4, v = this.envOf(Math.floor(i / BK), Math.floor(j / BK), CW * BK), k = kindOf(sc[o], sc[o + 1], sc[o + 2], v), D = Math.hypot(d, Math.max(0, agl - 20)); if (k === GIANT) continue; if (D < 62) L[k].push(i, j, v); if (Math.hypot(d + 5, agl + 40) > 30) L[n + k].push(i, j, v); }
    // 巨树：散布表里有哪些格子是巨树先记下来，在四百米里逐张表找
    if (agl < G1 && rainAt(ll.lon, ll.lat) > 0) { const T = this.giants, G = G1 + 10; for (let b = Math.floor((c[2] - G) / CW / SN); b * SN * CW < c[2] + G; b++) for (let a = Math.floor((c[0] - G) / CW / SN); a * SN * CW < c[0] + G; a++) for (const [u, v] of T) { const i = a * SN + u, j = b * SN + v, x = (i + .5) * CW, z = (j + .5) * CW, d = Math.hypot(x - c[0], z - c[2]); if (d > G) continue; const e = this.envOf(Math.floor(i / BK), Math.floor(j / BK), CW * BK), o = (v * SN + u) * 4; if (e >= 0 || kindOf(sc[o], sc[o + 1], sc[o + 2], e) !== GIANT || !this.seen(x, z, -agl - 40 - d * .3, -agl + 60 + d * .3, 30) || this.dug(x, z, CW * .5)) continue; const D = Math.hypot(d, Math.max(0, agl - 60)); if (D < G0 + 20) L[GIANT].push(i, j, e); if (Math.hypot(d + 5, agl + 60) > G0 - 25) L[n + GIANT].push(i, j, e); } }
    this.meshes.forEach((q, i) => { const l = L[i], m = Math.min(l.length / 3, q.b.count); (q.b.array as Float32Array).set(m * 3 === l.length ? l : l.slice(0, m * 3)); q.b.clearUpdateRanges(); q.b.addUpdateRange(0, m * 3); q.b.needsUpdate = true; (q.m.geometry as THREE.InstancedBufferGeometry).instanceCount = m; q.m.visible = m > 0; sum += m; }); st.trees = sum;
    // 石头、倒木、蕨、落枝、高草；巨石的格子更大
    const O: number[][] = this.pr.map(() => []), grid = (w: number, r: number, f: (o: number) => number) => { for (let j = Math.floor((c[2] - r) / w); j <= (c[2] + r) / w; j++) for (let i = Math.floor((c[0] - r) / w); i <= (c[0] + r) / w; i++) { const k = f(sc[((j * 7 + i & SN - 1) * SN + (i * 5 + j & SN - 1)) * 4 + 1]); if (k < 0) continue; const x = (i + .5) * w, z = (j + .5) * w, d = Math.hypot(x - c[0], z - c[2]); if (d < Math.min(r, this.pr[k].far) && this.seen(x, z, -agl - 6 - d * .8, -agl + 6 + d * .8, w) && !this.dug(x, z, w * .5)) O[k].push(i, j, w); } };
    if (low) grid(PW, Math.min(62, this.grass * 1.5), propOf); if (trees && agl < 500) grid(PB, Math.min(700, this.range * .6), h => h < 90 ? 6 : -1);
    let np = 0; this.pr.forEach((q, i) => { const l = O[i], m = Math.min(l.length / 3, q.b.count); (q.b.array as Float32Array).set(m * 3 === l.length ? l : l.slice(0, m * 3)); q.b.clearUpdateRanges(); q.b.addUpdateRange(0, m * 3); q.b.needsUpdate = true; (q.m.geometry as THREE.InstancedBufferGeometry).instanceCount = m; q.m.visible = m > 0; np += m; }); st.props = np;
  }
  /** 半径内的块，由近到远；front 时只留视野内的 */
  private blocks(w: number, range: number, agl: number, skip: number, front: boolean): number[] {
    const c = this.c, i0 = Math.floor((c[0] - range) / w), i1 = Math.floor((c[0] + range) / w), j0 = Math.floor((c[2] - range) / w), j1 = Math.floor((c[2] + range) / w), a: [number, number, number][] = [], h = w * .71; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + .5) * w, z = (j + .5) * w, d = Math.hypot(x - c[0], z - c[2]); if (d - h > range || d + h < skip || (front && !this.seen(x, z, -agl - 40 - d * .7, -agl + this.top + d * .7, h + 8)) || this.dug(x, z, h)) continue; a.push([d, i, j]); } a.sort((p, q) => p[0] - q[0]); const o: number[] = []; for (const q of a) o.push(q[1], q[2], w > 50 ? this.envOf(q[1], q[2], w) : 0); return o;
  }
  /** 某一级阴影里的树。半径太大的级别不画，影子小于一个纹素 */
/** 这一级阴影里要画的植被。近处两级还画石头和倒木 */
  shadowMeshes(i: number, r: number): THREE.Mesh[] { if (!this.active || !(VU.uVk.value > .02) || r > 5600 /* 各级半径随高度跳着变，凡是可能轮到它管一千五百米以内的都要画，否则换级那一帧树影会整片消失 */ || !VU.tVH.value) return []; const m = this.sh[i], o = this.put(m, this.blocks(CW * BK, Math.min(r * 1.45 + 30, this.range), 0, 0, false)) ? [m] : []; for (const q of this.pr) if (q.m.visible && (r < 60 ? q.k !== 1 && q.k !== 4 : r < 400 && q.k === 6)) o.push(q.s); return o; }
}
void EU;
