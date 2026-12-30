// 地面着色器。颜色在所有距离上用同一个公式：底图颜色 → 材质权重 → 各材质颜色 × 贴图细节，贴图细节随分级自动收敛到 1，所以远近亮度和色调连续。
import { RAIN_GLSL } from '../shared/rain.ts';
import { AT, CROPS_GLSL } from '../shared/crops.ts';
import { sandsGLSL } from '../shared/sands.ts';
import { BX, BY } from '../shared/cable.ts';
import { wasteGLSL } from '../shared/waste.ts';
import { HV } from '../shared/heaven.data.ts';
import { MAP, MAPW, MESH, OVL, GUT } from './cube.ts';
import { COMMON, LIFT } from './shared.ts';
/** 地面材质数组的层序；Surf 枚举到层号的映射见 SURF_LAYER */
export const MATS = ['grass', 'grass_dry', 'forest', 'dirt', 'sand', 'rock', 'cliff', 'snow', 'gravel', 'mud', 'rubble', 'asphalt', 'concrete', 'paving', 'litter', 'rock_mossy'];
const NM = MATS.length;
export const GROUND_VS = /* glsl */`
precision highp float;precision highp sampler2DArray;
#define RE 6371000.
in vec3 g;in vec4 iA,iB,iC,iD,iE,iF,iG;uniform sampler2DArray tPos,tA;uniform vec3 uCam;
out vec2 vUV,vP;out vec4 vW;out vec3 vR;out float vM,vH;flat out ivec3 vL;flat out vec4 vF,vG;
#ifdef WATER
out float vD;uniform vec4 uDive;
#endif
vec4 at(ivec2 p,float l){return texelFetch(tPos,ivec3(p,int(l)),0);}
#ifdef SHADOW
/** 粗网格的一条边比中间那个点高出多少 */
float gap(ivec2 d,float h){ivec2 p=ivec2(g.xy);return (h+at(clamp(p+d*2,ivec2(0),ivec2(${MESH})),iA.w).w)*.5-at(clamp(p+d,ivec2(0),ivec2(${MESH})),iA.w).w;}
#endif
void main(){vec2 uv=g.xy/${MESH}.;vec4 p=at(ivec2(g.xy),iA.w);vec3 r=p.xyz+iA.xyz;float h=p.w,q=floor(iC.w/8.);vec2 qd=vec2(mod(q,2.),floor(q/2.));vM=0.;
 float wl=0.;
#ifdef WATER
 wl=texelFetch(tA,ivec3(ivec2(g.xy)*2+1,int(iA.w)),0).w;
#endif
 if(iB.w>=0.){float d=length(r);vM=max(clamp((d-iE.x)*iE.y,0.,1.),iE.z);
  if(vM>0.){vec2 pg=(g.xy+qd*${MESH}.)*.5,f=fract(pg);ivec2 a=ivec2(floor(pg)),b=ivec2(ceil(pg));if(f.x>0.&&f.y>0.){int t=a.x;a.x=b.x;b.x=t;}
   vec4 s=(at(a,iB.w)+at(b,iB.w))*.5;r=mix(r,s.xyz+iB.xyz,vM);h=mix(h,s.w,vM);
#ifdef WATER
   wl=mix(wl,(texelFetch(tA,ivec3(a*2+1,int(iB.w)),0).w+texelFetch(tA,ivec3(b*2+1,int(iB.w)),0).w)*.5,vM);
#endif
  }}
 vec3 up=normalize(iA.xyz+uCam);
#ifdef WATER
 // 水深是半精度的，五千米深处差两米，相邻地块的海面会错开一道缝。海（和里海）的水面高度是已知的，直接拉平；深水要沿自己脚下的竖直方向抬
 float open=0.;/* 开阔的海：水深两米到七米之间从 0 变到 1 */{float e=.05+abs(wl)*.0012;if(abs(h+wl)<e){wl=-h;open=smoothstep(2.,7.,wl);}else if(abs(h+wl+28.)<e)wl=-28.-h;}
 r+=normalize(r+uCam)*wl;vD=wl;
#endif
 float sk=g.z;
#ifdef SHADOW
 // 远级阴影的网格隔一个点取一次（g.z 加了 2），会从小洼地顶上跨过去，把洼地当成背阴处。顶点按跨空的高度降下来
 if(sk>1.5){sk-=2.;r-=up*max(0.,max(max(max(gap(ivec2(1,0),p.w),gap(ivec2(-1,0),p.w)),max(gap(ivec2(0,1),p.w),gap(ivec2(0,-1),p.w))),max(gap(ivec2(1,-1),p.w),gap(ivec2(-1,1),p.w))))*(1.-vM);}
#endif
#ifdef WATER
 // 近处的水是半透明的，裙边会从邻块的水面底下透出来
 sk*=smoothstep(4e3,9e3,length(r))*(1.-smoothstep(8.,20.,iC.z*RE/${MESH}.)); // 粗格子的水面下面会往镜头挪，裙边跟着挪就挡在邻块前面，成一条黑线
#endif
 r-=up*sk*iE.w;vUV=uv;vP=(uv+qd)*.5;vR=r;vH=h;vL=ivec3(int(iA.w),int(iB.w),int(mod(iC.w,8.)));vF=iF;vG=iG;
 vec2 du=uv*iC.z,w=RE*atan(du/(1.+iC.xy*(iC.xy+du)));vW=vec4(iD.xy+w,iD.zw+w);
#ifdef WATER
 // 远处一格比河还宽，网格把谷底抹平，地面反而高过水面，河会断成一截一截。岸线由贴图逐像素裁，所以把水面朝镜头挪一点就行，画面上的位置不变
 {float c=iC.z*RE/${MESH}.,D=length(r),top=mix(${LIFT[0]}.,${LIFT[1]}.,smoothstep(5e4,3e5,length(uCam)-RE));/* 不能挪到云的上面去，否则从太空看海上没有云 */if(uDive.x<.5)r*=1.-min(c*(.4*smoothstep(8.,24.,c)+.3*smoothstep(30.,90.,c)),min(D*.03,top))*(1.-open)/D;/* 深水的海面留在原位，不然几公里外会盖住码头、船身和栈桥 */ /* 平原上的小支流在格子十几米宽时就开始断，所以起点放得早；挪的距离折合屏幕上两三个像素 */}
#endif
 gl_Position=projectionMatrix*viewMatrix*vec4(r,1.);}`;

/** 地面几何属性：法线、沟脊、水深、材质，供地面和水面共用 */
export const TILE_FS = /* glsl */`
uniform sampler2DArray tA,tB,tOv;in vec2 vUV,vP;in vec4 vW;in vec3 vR;in float vM,vH;flat in ivec3 vL;flat in vec4 vF,vG;
const vec3 FU[6]=vec3[6](vec3(0,0,-1),vec3(0,0,1),vec3(1,0,0),vec3(1,0,0),vec3(1,0,0),vec3(-1,0,0));
vec2 mapUV(vec2 u){return (u*${MAP}.+1.5)/${MAPW}.;}
vec4 tileA(){vec4 a=texture(tA,vec3(mapUV(vUV),vL.x));if(vM>0.)a=mix(a,texture(tA,vec3(mapUV(vP),vL.y)),vM);return a;}
vec4 ov1(vec4 f,vec2 u){if(f.x<0.)return vec4(0);return texture(tOv,vec3((${GUT}.+(u*f.y+f.zw)*${OVL - 2 * GUT}.)/${OVL}.,f.x));}
vec4 overlay(){vec4 c=ov1(vF,vUV);if(vM>0.)c=mix(c,ov1(vG,vUV),vM);return c;}
`;
/** 高清底图的拼法（像素）：上面是东亚 1 角分一格，从 py 行起是河谷行省 15 角秒一格 */
export const CHI = { w: 4200, h: 3360, H: 7376, py: 3376, pw: 2760, ph: 3984 };
export const BASE_FS = /* glsl */`
uniform sampler2D tCLo,tCHi,tN;uniform vec4 uHiB,uPvB;uniform float uHasHi;
// 经纬度取样。导数从方向向量解析求得，180° 经线和极点都没有接缝
struct LL{vec2 p,dx,dy;};
LL llOf(vec3 u,vec3 dx,vec3 dy){float c2=max(1e-7,u.x*u.x+u.z*u.z),c=sqrt(c2);LL r;r.p=vec2(atan(u.x,u.z),asin(clamp(u.y,-1.,1.)));r.dx=vec2((u.z*dx.x-u.x*dx.z)/c2,dx.y/c);r.dy=vec2((u.z*dy.x-u.x*dy.z)/c2,dy.y/c);r.dx.x=clamp(r.dx.x,-1.,1.);r.dy.x=clamp(r.dy.x,-1.,1.);return r;}
float hiW(vec2 p){if(uHasHi<.5)return 0.;vec2 a=(p-uHiB.xy)/(uHiB.zw-uHiB.xy),e=min(a,1.-a);return smoothstep(.002,.02,min(e.x,e.y));}
/** 省级底图（500 米一格）占的比例。它拼在高清底图的下方；离远了格子比像素还小，就用原来的 */
float pvW(LL l){if(uHasHi<.5)return 0.;vec2 a=(l.p-uPvB.xy)/(uPvB.zw-uPvB.xy),e=min(a,1.-a);return smoothstep(.008,.035,min(e.x,e.y))*(1.-smoothstep(3.,9.,max(length(l.dx),length(l.dy))*13751.));}
vec4 llTex(sampler2D lo,sampler2D hi,LL l){float w=hiW(l.p);vec4 c=vec4(0);const vec2 k=vec2(.15915494,-.31830989);
 if(w<1.)c=textureGrad(lo,vec2(.5+l.p.x*k.x,.5+l.p.y*k.y),l.dx*k,l.dy*k);
 if(w>0.){vec2 s=1./(uHiB.zw-uHiB.xy);s.y*=${(CHI.h / CHI.H).toFixed(8)};vec4 d=textureGrad(hi,vec2((l.p.x-uHiB.x)*s.x,(uHiB.w-l.p.y)*s.y),l.dx*s*vec2(1,-1),l.dy*s*vec2(1,-1));float w2=pvW(l);
  if(w2>0.){vec2 q=vec2(${(CHI.pw / CHI.w).toFixed(8)},${(CHI.ph / CHI.H).toFixed(8)})/(uPvB.zw-uPvB.xy);d=mix(d,textureGrad(hi,vec2((l.p.x-uPvB.x)*q.x,${(CHI.py / CHI.H).toFixed(8)}+(uPvB.w-l.p.y)*q.y),l.dx*q*vec2(1,-1),l.dy*q*vec2(1,-1)),w2);}c=mix(c,d,w);}return c;}
`;
export const GROUND_FS = COMMON + TILE_FS + BASE_FS + RAIN_GLSL + /* glsl */`
uniform sampler2DArray tMA,tMN,tGen;uniform sampler2D tCan;uniform vec4 uAvg[${NM}];uniform float uMatOn,uMatS;uniform vec2 uVeg;uniform sampler2D tHv;uniform vec4 uHvB,uFm;
#ifdef VEGMAP
layout(location=0)out vec4 oC;layout(location=1)out vec4 oT;layout(location=2)out vec4 oG;uniform vec4 uVU;
#else
out vec4 oC;
#endif
#include <lighting>
vec4 matN(vec3 u,vec2 dx,vec2 dy){vec4 m=textureGrad(tMN,u,dx,dy);if(uMatS>.5)m.zw=textureGrad(tMN,u+vec3(0.,0.,${NM}.),dx,dy).xy;return m;}
const int SL[18]=int[18](-1,0,1,2,3,3,9,4,8,5,7,7,11,12,13,10,4,6);
// 大裂谷的岩层。k：0 河边 … 1 台地 … 2 塬面。每层一个颜色，上下界随噪声起伏；坡面缓的地方盖着上面崖上掉下来的碎石和黄土
vec3 strata(float k,float hh,float sl,vec4 a,vec4 b,float q){
 const float U[12]=float[12](.05,.22,.42,.60,.80,1.0,1.06,1.165,1.415,1.70,1.80,1.91);
 const vec3 C[13]=vec3[13](vec3(.235,.185,.135),vec3(.205,.135,.095),vec3(.265,.180,.115),vec3(.215,.125,.080),vec3(.285,.200,.130),vec3(.270,.205,.135),vec3(.225,.180,.118),vec3(.215,.180,.122),vec3(.310,.172,.108),vec3(.285,.146,.090),vec3(.245,.112,.070),vec3(.430,.345,.235),vec3(.385,.310,.205));
 float e=k+(a.x-.5)*.026+(b.y-.5)*.012,w=.004+q*.0011;vec3 c=C[0];for(int i=0;i<12;i++)c=mix(c,C[i+1],smoothstep(U[i]-w,U[i]+w,e));
 // 一层里再分薄层
 float h2=hh+(a.w-.5)*34.+(b.w-.5)*9.;float s0=textureLod(tN,vec2(h2/610.,.13),clamp(log2(q/610.*512.),0.,9.)).x,s1=textureLod(tN,vec2(h2/173.,.31),clamp(log2(q/173.*512.),0.,9.)).x,s2=textureLod(tN,vec2(h2/37.,.73),clamp(log2(q/37.*512.),0.,9.)).y;
 float cl=smoothstep(.16,.45,sl);c*=mix(1.,(.46+.42*s0+.42*s1+.30*s2),.35+.65*cl);c=mix(c,c*vec3(1.10,.97,.86),smoothstep(.45,.75,s1)*cl*.7);
 // 崖面上的水渍和灰壳；缓坡上的碎石土
 c=mix(c,c*vec3(.56,.54,.56),smoothstep(.56,.80,b.z*.6+a.z*.4)*cl*.75);vec3 d=mix(vec3(.205,.150,.098),vec3(.150,.128,.080),smoothstep(.42,.66,a.z*.6+b.x*.4))*(.74+.52*b.x);/* 台地上的灌丛让远看更深 */c=mix(c,c*.80,1.-cl);return mix(c,d,(1.-cl)*(k>1.93?.2:.62));}
// 固定在地面上的细碎起伏，周期取 2 的幂，随像素大小在相邻两级之间混合
vec4 rel1(vec2 p,vec2 m,vec2 dx,vec2 dy,vec4 dm,float e){float P=exp2(e);return P>4096.?textureGrad(tGen,vec3(m/P,0),dm.xy/P,dm.zw/P):textureGrad(tGen,vec3(p/P,0),dx/P,dy/P);}
vec4 relief(vec2 p,vec2 m,vec2 dx,vec2 dy,vec4 dm,float fp){float e=clamp(log2(fp*700.),1.,21.),i=floor(e),f=e-i;return mix(rel1(p,m,dx,dy,dm,i),rel1(p,m,dx,dy,dm,i+1.),smoothstep(.15,.85,f));}
vec4 du1(vec2 p,vec2 m,float e){float P=exp2(e);vec2 q=P>4096.?m:p;q=vec2(q.x+q.y,q.x-q.y)/P;return textureGrad(tGen,vec3(q,1),dFdx(q),dFdy(q));}
vec4 dune(vec2 p,vec2 m,float fp){float e=clamp(log2(fp*260.),9.,15.),i=floor(e),f=e-i;return mix(du1(p,m,i),du1(p,m,i+1.),smoothstep(.2,.8,f));}
vec4 nz(vec2 p,float period){return texture(tN,p/period);}
// 旋转 26.6° 的两层叠加：整数系数保证仍按坐标周期连续，重复周期变成两层的公倍数，看不出点阵
// 分级由像素大小直接算出，比按导数取样省；放大时平滑插值，阈值化后边缘不成方块
vec4 nq(vec2 u,float l){vec2 t=u*512.+.5,i=floor(t),f=t-i;f=f*f*f*(f*(f*6.-15.)+10.);return textureLod(tN,(i+f-.5)/512.,l);}
vec4 nr(vec2 p,float period,float lf){float l=lf-log2(period);return .5+(nq(vec2(p.x+2.*p.y,2.*p.x-p.y)/(period*2.),l+9.16)-.5)*.72+(nq(vec2(3.*p.x-p.y,p.x+3.*p.y)/(period*8.),l+7.66).yxwz-.5)*.72;}
vec3 gAlb;vec3 gNrm;float gRgh,gAO,gHgt;
// 海涯的“天国”。x 活着的菌毯，y 黑土。格子有五公里大，边界靠噪声咬碎
vec2 heaven(vec2 p,vec4 n1,vec4 n2,float far){vec2 q=(p-uHvB.xy)/(uHvB.zw-uHvB.xy);if(q.x<=0.||q.y<=0.||q.x>=1.||q.y>=1.)return vec2(0);vec2 h=textureLod(tHv,vec2(q.x,1.-q.y)*vec2(${(HV.w / AT.w).toFixed(6)},${(HV.h / AT.h).toFixed(6)}),0.).rg;float w=.16+.2*far,e=(n1.x-.5)*.9+(n2.y-.5)*.5;return smoothstep(vec2(.5-w),vec2(.5+w),h+e*4.*h*(1.-h));}
// 锦川盆地的平原：荒了两百年的草海。底图是真实的山林，这里换掉；只管平缓、不比平地高多少的地方，丘陵上还是林子，草从沟谷里伸进去
/** 尘埃镇北面的森林（568）：镇北两三公里起连成片，盖住整片丘陵，中间留着大大小小的林间空地。范围和 world/hills.ts 的丘陵、crops.ts 的 wood 一致，是推测 */
float northWood(vec2 p,vec4 n1,vec4 n2,vec4 n3){vec2 q=(p*57.2957795-vec2(107.48,26.8))*vec2(99.2,111.195);if(q.y<1.||q.y>34.||abs(q.x)>32.)return 0.;q+=(n1.xy-.5)*vec2(5.,3.)+(n2.xy-.5)*vec2(3.,2.4);return smoothstep(2.2,3.6,q.y+(n3.x-.5)*.5)*smoothstep(32.,24.,q.y)*smoothstep(-27.,-20.,q.x)*smoothstep(22.,16.,q.x)*/* 林间空地：有的地方连成一片，有的地方几公里一块都没有 */smoothstep(.335,.425,n2.z*.34+n1.w*.48+n3.y*.20);}
float plainF(vec2 b,vec4 n0,vec4 n1,vec4 n2,float h,float slope,float far){if(b.x<.004)return 0.;/* 边上不是一条线：草地和林子一片一片地互相穿插，几十公里才换完 */float w=.09+.12*far,c=1.-b.x,e=(n1.x-.5)*2.+(n1.w-.5)*1.3+(n0.y-.5)*.5+(n2.y-.5)*.8;return smoothstep(-w,w,b.x*1.36-.60+e)*smoothstep(80.+200.*c,22.+110.*c,h-b.y*637.5+(n2.x-.5)*34.)*smoothstep(.34,.12,slope+(n2.w-.5)*.10);}
${CROPS_GLSL}
${sandsGLSL(AT.lx, AT.w, AT.h)}
${wasteGLSL(AT.ws, AT.w, AT.h)}
// 一根菌丝：噪声过中线的地方，粗细随另一路噪声变；w 是相对周期的半宽，像素比它粗时按平均值淡进去
float vein(float v,float t,float w,float px){float r=w*(.35+1.5*t),e=max(r,px);return smoothstep(r+e*.6+.002,r*.25,abs(v-.5))*min(1.,r*1.6/e);}
// 取一种材质，累加到结果。k 是低频噪声，用来在两组随机偏移之间切换，去掉重复图案；第二个大尺度让中距离也有纹理
void addMat(int id,float w,vec3 tint,vec2 p,float k,vec2 dx,vec2 dy,float fp){
 if(w<.035)return;float per=uAvg[id].w;vec3 det=vec3(1);vec4 n=vec4(.5,.5,1.,.85);float hg=.5,f1=uMatOn*(1.-smoothstep(.12,.45,fp/per)),f2=uMatOn*(1.-smoothstep(.12,.45,fp/(per*7.3)));
 if(f2>0.){vec2 q=p/(per*7.3)+k;vec3 c=textureGrad(tMA,vec3(q.yx,id),dx.yx/(per*7.3),dy.yx/(per*7.3)).rgb/uAvg[id].rgb;det*=mix(1.,lum(c),.55*f2);}
 if(f1>0.){vec2 q=p/per;float j=k*7.,i=floor(j),f=smoothstep(.3,.7,fract(j));vec2 a=h22(vec2(i,3.)),b=h22(vec2(i+1.,3.));dx/=per;dy/=per;vec4 c=vec4(0),m=vec4(0);
  if(f<1.){c+=textureGrad(tMA,vec3(q+a,id),dx,dy)*(1.-f);m+=matN(vec3(q+a,id),dx,dy)*(1.-f);}if(f>0.){c+=textureGrad(tMA,vec3(q+b,id),dx,dy)*f;m+=matN(vec3(q+b,id),dx,dy)*f;}
  det*=mix(vec3(1),c.rgb/uAvg[id].rgb,f1);n=mix(n,m,f1);hg=mix(.5,c.a,f1);}
 gAlb+=w*tint*min(det,vec3(3.));gNrm+=w*vec3(n.xy*2.-1.,1.);gRgh+=w*n.w;gAO+=w*n.z;gHgt+=w*hg;}
void main(){
#ifdef CUT
 if(cutAway(vR))discard;
#endif
 vec3 up=normalize(vR+uCam),T=normalize(FU[vL.z]-up*dot(FU[vL.z],up)),B=cross(up,T);float dist=length(vR);vec3 V=-vR/dist;vec4 a=tileA();
 vec3 nl=vec3(a.xy,sqrt(max(.02,1.-dot(a.xy,a.xy))));float ridge=a.z>1.05?0.:a.z,dep=a.w;
 vec2 p=vW.xy,m=vW.zw,dx=dFdx(p),dy=dFdy(p);float fp=max(length(dx),length(dy)),fpm=max(1e-3,sqrt(abs(dx.x*dy.y-dx.y*dy.x)));
 // 多尺度噪声：周期都能整除坐标周期，跨地块连续
 float lf=log2(max(fp*.7,1e-4));vec4 n0=.5+(nq(m/262144.,lf-9.)-.5)*1.2,n1=nr(m,16384.,lf),n2=nr(m,2048.,lf),n3=nr(p,256.,lf);
 LL l=llOf(up,dFdx(up),dFdy(up));vec2 lq=l.p,wob=mix((n1.xy-.5)*2600.+(n2.xy-.5)*500.,(n1.xy-.5)*420.+(n2.xy-.5)*380.,pvW(l))/RE;l.p+=wob*vec2(1./max(.05,cos(l.p.y)),1.);
 vec3 base=llTex(tCLo,tCHi,l).rgb;base*=1.75/(1.+1.55*lum(base));
 float far=smoothstep(350.,1600.,fp);
 float slope=1.-nl.z,h=vH;
 // 热带雨林：底图上的田、城市和裸地都长回去了。低处的沼泽林偏黄灰，丘陵深绿，高山上发暗；一片一片深浅不同
 float rn=rainF(l.p),rq=rn*smoothstep(45.,220.,fp);/* 几百公里高处，十六公里一重复的斑块会排成蜂窝，换成更大的起伏 */if(rn>0.){float L0=lum(base),lo=smoothstep(22.,5.,h+(n2.x-.5)*8.),up=smoothstep(700.,1700.,h+(n1.y-.5)*500.);vec3 c=mix(mix(vec3(.0205,.0600,.0175),vec3(.0315,.0600,.0215),lo),vec3(.0185,.0430,.0190),up);
  c*=mix(vec3(.80,.86,.92),vec3(1.14,1.13,.90),mix(smoothstep(.32,.68,n0.x*.35+n1.z*.35+n2.w*.30),smoothstep(.25,.75,n0.x),rq))*mix(.86+.28*smoothstep(.3,.7,n1.w*.5+n2.z*.5),.90+.20*n0.z,rq);c*=mix(1.,clamp(.55+L0*6.,.75,1.25),.5);/* 高处隔着一层霾，颜色要更绿才看得出来 */c*=mix(vec3(1.),vec3(.70,1.10,.74),smoothstep(12.,120.,fp));/* 离远了看不清树，平地的林子浅一些、山上深一些，山形才立得起来 */c*=mix(vec3(1.),mix(vec3(1.16,1.12,.98),vec3(.66,.80,.80),smoothstep(8.,130.,h+(n2.y-.5)*30.)),smoothstep(18.,60.,fp)*(1.-.6*rq));base=mix(base,c,rn*.93);}
 /* 草一片片地深浅不同：高处和缓坡枯黄，低洼处青，大的斑块有几公里 */vec4 pt=plainT(l.p);float wd=0.,bs=plainF(pt.rg,n0,n1,n2,h,slope,far),bw=0.,dz=1.;if(bs>0.){float r=1.-.75*smoothstep(12.,60.,fp),a=smoothstep(.36,.68,mix(n1.w*.62+n0.x*.38,n1.w*.42+n2.z*.33+n0.x*.25,r)),b=smoothstep(.35,.65,mix(n1.y,n2.x*.6+n1.y*.4,r));/* 北边的平原青绿，往南到马夫镇以外才是枯黄的荒野 */dz=smoothstep(.4459,.4342,l.p.y+(n0.x-.5)*.010+(n1.y-.5)*.004);bw=smoothstep(.555,.70,n1.z*.44+n2.y*.38+mix(n0.z,n3.z,r)*.18+.022*(1.-dz));vec3 c=mix(mix(vec3(.034,.064,.020),vec3(.066,.084,.028),a),mix(vec3(.050,.074,.026),vec3(.098,.094,.041),a),dz);c*=.84+.32*b;c=mix(c,vec3(.027,.044,.018),bw*.62*smoothstep(8.,60.,fp));base=mix(base,c,bs*.92);}
 // 落霞：底图是高山草甸的地方换成戈壁和沙，绿的只剩绿洲。dF 荒漠、dS 其中的沙海、oF 绿洲、oH 绿洲有多润
 vec4 sx=sandsT(l.p);float dF=0.,dS=0.,oF=0.,oH=sx.a,oK=0.,bg=0.,bp=0.;vec3 sd=vec3(.40,.29,.17);bool nth=l.p.y>.7645;/* 北边第三个数记的是沼泽 */if(nth){bg=sx.b;sx.b=0.;}if(sx.r+sx.g+sx.b+bg>.004){float w=.07+.16*far,e=(n1.x-.5)*.9+(n2.y-.5)*.45+(n0.x-.5)*.6,e2=(n1.w-.5)*1.+(n2.x-.5)*.5+(n0.z-.5)*.5;vec4 k=sx*(1.-sx)*4.;dF=smoothstep(.5-w,.5+w,sx.r+e*k.r);dS=smoothstep(.10,mix(.62,.98,far),sx.g+(e2*.55+e*.5*far)*k.g)*smoothstep(.24,.12,slope);dF=max(dF,dS);oF=smoothstep(.5-w,.5+w,sx.b+(e*.6+e2*.6)*k.b);
  float L0=lum(base),s0=base.r+base.g+base.b+1e-4,g0=(base.g-.5*(base.r+base.b))/s0,sn=smoothstep(.45,.75,L0)*smoothstep(.12,.03,(max(base.r,max(base.g,base.b))-min(base.r,min(base.g,base.b)))/max(L0,.01)*.5),tn=clamp(.72+L0*1.9,.80,1.22);
  float bl=smoothstep(.0,.06,(base.b-base.r)/s0)*(1.-sn);/* 底图上的湖：干成盐碱滩 */vec3 gb=mix(vec3(.232,.181,.124),vec3(.158,.128,.098),smoothstep(.32,.68,n1.y*.45+n0.w*.30+n2.z*.25))*tn;sd=mix(vec3(.415,.310,.188),vec3(.370,.262,.150),smoothstep(.3,.7,n0.y*.6+n1.z*.4));/* 高处看，沙和戈壁本来就是一种土，颜色不能隔得太开；山影和水冲的痕迹照旧透出来 */sd=mix(sd,mix(sd,gb,mix(.42,.20,smoothstep(.630,.657,l.p.y)))*mix(1.,tn,.7),smoothstep(60.,400.,fp));
  /* 荒漠和青山之间隔着一道黄绿的草坡 */base=mix(base,vec3(.128,.113,.058)*tn,4.*sx.r*(1.-sx.r)*.6*(1.-sn)*smoothstep(.0,.05,g0));float dK=dS*mix(smoothstep(.45,.8,sx.g),1.,smoothstep(120.,300.,fp));/* 近处沙丘之间露出戈壁，沙由地形里的沙丘盖上去 */base=mix(base,gb,dF*(1.-dK)*(1.-sn)*mix(1.,mix(.12,1.,smoothstep(.04,.11,g0)),smoothstep(.630,.657,l.p.y+(n0.x-.5)*.02)/* 北纬三十六七度往北本来就是沙漠，照用真实的颜色，只换掉绿的 */));base=mix(base,mix(gb,vec3(.300,.265,.205),.35+.5*n0.x),bl*dF);base=mix(base,sd*mix(1.,tn,.35),dK*(1.-sn)*.92);
  vec3 lu=mix(mix(vec3(.036,.060,.023),vec3(.062,.084,.032),smoothstep(.35,.65,n1.z*.5+n2.y*.5)),vec3(.082,.096,.046),smoothstep(4150.,4550.,h+(n2.x-.5)*380.+(n1.y-.5)*300.)),yl=mix(vec3(.128,.118,.052),vec3(.086,.096,.040),smoothstep(.35,.65,n1.z*.5+n2.y*.5));
  /* 北边的绿洲：几公里一片的浅绿和浅黄夹着，越缺水越黄；边上散成一块块，里面也留着没水的沙地。远看只用大一号的噪声，不然边上全是麻点，小的那层还会排成一道道。底图上本来就绿的地方更绿 */if(sx.b>.02&&sx.a<.75){vec4 q1=nr(m+3000.,65536.,lf),q2=nr(m+700.,8192.,lf);float u=smoothstep(30.,160.,fp),w1=.10+.10*far,g1=smoothstep(.32-.16*u,.68+.16*u,mix(n2.z*.38+q2.y*.25+q1.x*.37,q1.x*.58+n0.y*.42,u)+(oH-.5)*.7+.12*smoothstep(.0,.16,g0)),g2=smoothstep(.30-.1*u,.70+.1*u,mix(n2.x*.55+q1.w*.45,q1.w*.55+n0.w*.45,u));
   oF=smoothstep(.5-w1,.5+w1,sx.b+((q1.y-.5)*1.3+(q2.w-.5)*.9*(1.-.8*u)+(n2.y-.5)*.4*(1.-u))*k.b)*(1.-.92*smoothstep(.64-.06*u,.76+.06*u,mix(q1.z*.5+q2.x*.35+n2.w*.15,q1.z*.6+n0.z*.4,u)-(oH-.5)*.2));
   yl=mix(mix(vec3(.330,.268,.132),vec3(.262,.226,.098),g2),mix(vec3(.176,.186,.076),vec3(.112,.142,.056),g2),g1)*mix(1.,tn,.55);
   /* 连成片的田：近处一块块画，远了并成一片绿 */oK=oF*smoothstep(.56-.12*u,.64+.12*u,g1);yl=mix(yl,vec3(.096,.126,.043)*mix(1.,tn,.5)*(.85+.3*q1.w),oK*smoothstep(40.,150.,fp)*.85);}
  {float lh=smoothstep(.75,.95,oH),hi=lh*smoothstep(120.,700.,fp);/* 山脉南面：高处看还是卫星图的颜色，只把偏黄的草甸染绿一点，不然是平平的一片 */lu=mix(lu,mix(base,lu*clamp(.45+L0*6.,.6,2.1),.55),hi);base=mix(base,mix(yl,lu,lh),oF*(1.-sn)*mix(.92,.92-.6*smoothstep(.03,.10,g0),hi));}dF*=1.-oF;
  /* 彷徨沼泽：外沿是灰黄的荒原，往里是发黑的泥炭地，一片片水洼 */if(bg>.01){float q=bg*(1.-bg)*4.,b=smoothstep(.28-.12*far,.62+.25*far,bg+((n1.x-.5)*.7+(n2.y-.5)*.5*(1.-.7*far)+(n0.x-.5)*.6)*max(q,.25)),fl=smoothstep(.10,.03,slope);vec3 wa=mix(vec3(.178,.150,.090),vec3(.128,.118,.066),smoothstep(.35,.65,n1.y*.5+n2.z*.5)),pe=mix(vec3(.062,.064,.034),vec3(.098,.090,.046),smoothstep(.35,.65,n2.x*.5+n1.w*.3+n3.z*.2));/* 高处看得出一片片的深浅：苇草滩黄一些，泥炭地黑一些 */pe=mix(pe,mix(vec3(.050,.056,.034),vec3(.150,.140,.072),smoothstep(.30,.70,n0.y*.5+n1.x*.3+n1.w*.2)),.65*far);
   base=mix(base,wa,smoothstep(.02,.30,bg)*(1.-sn)*.9);base=mix(base,pe,b*fl*(1.-sn)*.9);float pw=.015+.05*far;bp=smoothstep(.565-pw,.585+pw,n2.x*.44+n1.z*.40+n3.y*.16+.05*(bg-.6))*b*fl*(1.-sn);bp=mix(bp,.26*b*fl*(1.-sn),smoothstep(70.,260.,fp));base=mix(base,vec3(.016,.023,.024),bp*.94);dF*=1.-smoothstep(.02,.3,bg);}}
 // 大荒漠：绿地换成戈壁和红沙，湖换成盐碱滩；原来就是沙漠的地方多半照用底图的颜色。上面叠着废城的路和楼顶，还有主缆压出来的那道黑线
 vec4 ws=wasteT(l.p);if(ws.r>.004){float w=.07+.12*far,e=(n1.x-.5)*.9+(n2.y-.5)*.45+(n0.x-.5)*.6,e2=(n1.w-.5)*1.+(n2.x-.5)*.5+(n0.z-.5)*.5;vec4 k=ws*(1.-ws)*4.;
  /* 顺着东北风拉长的沙带：几百公里长、几十公里宽，从太空看是一道一道的，不是一团一团的 */vec2 wg=vec2(dot(lq,vec2(.819,.573)),dot(lq,vec2(-.573,.819)))*RE;vec4 st=nq(wg/vec2(1700000.,330000.),lf-9.4),su=nq(wg/vec2(420000.,90000.)+.37,lf-7.5);float sk=(st.x-.5)*1.5+(su.y-.5)*.9;
  float dW=smoothstep(.5-w,.5+w,ws.r+e*k.r),dQ=smoothstep(mix(.10,-.25,far),mix(.62,1.25,far),ws.g+(e2*mix(.55,.20,far))*k.g+sk*mix(.25,.75,far)*(.3+.7*k.g))*smoothstep(.24,.12,slope)*dW*(1.-.75*uFm.w);
  float L0=lum(base),s0=base.r+base.g+base.b+1e-4,g0=(base.g-.5*(base.r+base.b))/s0,/* 真实世界里本来就是沙漠的地方：北边、东北角、西南角。中间的底色是林子和补过的湖面，有方块，不能照用 */was=max(smoothstep(.19,.26,lq.y),max(smoothstep(.654,.698,lq.x),smoothstep(-.26,-.32,lq.y))),nat=smoothstep(.030,.004,g0)*smoothstep(.15,.30,L0)*was,bl=smoothstep(.0,.06,(base.b-base.r)/s0),tn=mix(1.,clamp(.80+L0*2.2,.82,1.2),was*(1.-bl));bl*=was;
  /* 离电梯越近，沙子里的铁锈越多 */float rs=smoothstep(.0,.6,ws.b+(n0.y-.5)*.3);vec3 gb=mix(mix(vec3(.250,.176,.114),vec3(.158,.118,.088),smoothstep(.32,.68,n1.y*.45+n0.w*.30+n2.z*.25)),mix(vec3(.232,.140,.088),vec3(.140,.096,.072),smoothstep(.32,.68,n1.y*.45+n0.w*.30+n2.z*.25)),rs)*tn;
  vec3 sw1=mix(mix(vec3(.430,.302,.176),vec3(.388,.250,.138),smoothstep(.3,.7,n0.y*.6+n1.z*.4)),vec3(.345,.196,.108),rs*.75);sw1=mix(sw1,mix(sw1,gb,.35)*mix(1.,tn,.6),smoothstep(60.,400.,fp));sw1*=mix(1.,.86+.28*st.z,far);gb=mix(gb,mix(gb,sw1,.42)*(.80+.40*su.w),smoothstep(200.,1200.,fp));sd=mix(sd,sw1,dW);
  base=mix(base,gb,dW*(1.-.82*nat));base=mix(base,mix(gb,vec3(.315,.275,.215),.35+.5*n0.x),bl*dW);float dK=dQ*mix(smoothstep(.45,.8,ws.g),1.,smoothstep(120.,300.,fp));base=mix(base,sw1,dK*.92*(1.-.6*nat));
  if(vL.z==4&&ws.r>.3){float cx=dot(up,vec3(0.,0.,1.));vec2 Pa=RE*atan(vec2(up.x,up.y)/cx),P=m+${(4194304).toFixed(1)}*round((Pa-m)/${(4194304).toFixed(1)});
   float old=1.-uFm.w;vec4 ct=wastes(P,p,wasteT(lq).b,fp,uFm.w);float by=clamp(.30+.75*dQ+(n2.w-.5)*1.3+(n3.y-.5)*.7,0.,1.)*old;/* 沙子埋住的路 */vec3 rf=ct.z>1.?mix(mix(vec3(.170,.088,.052),vec3(.260,.245,.215),smoothstep(1.35,1.7,ct.z)),vec3(.120,.082,.062),.35):mix(vec3(.088,.080,.072),vec3(.205,.182,.156),ct.z);rf=mix(rf,mix(vec3(.24,.245,.245),vec3(.40,.40,.385),fract(ct.z*1.7)),.8*uFm.w);base=mix(base,mix(vec3(.118,.106,.094),gb*.8,.25),ct.x*(1.-.8*by));base=mix(base,rf*mix(1.,.9+.2*n3.x,.6),ct.y*(1.-.35*by));
   if(old>.5){vec3 sc=scrapD(P,step(.9,wasteT(lq).r));if(sc.x<3.4){float v=(n3.x-.5)*.5+(n3.y-.5)*.4,ry=wvn(vec2(sc.y*4.+20.,sc.x*.7),63),vi=min(1.,sc.z/(fp*1.2)),in0=smoothstep(1.12,.86,sc.x+v*.3),ej=smoothstep(3.2,1.,sc.x+v+(ry-.5)*1.9);base=mix(base,vec3(.120,.076,.052)*(.8+.4*n3.z),ej*.55*vi);base=mix(base,vec3(.070,.054,.044),in0*.62*vi);}}
   if(ws.a>.02&&old>.5){/* 坠落带：翻出来的新土颜色浅，绳圈压过的正中颜色深，两千公里高也看得见 */{float bx=P.x-${BX.toFixed(1)},by=abs(P.y-${BY.toFixed(1)}),q=smoothstep(250.,1100.,fp),jag=(n0.x-.5)*15000.+(n1.y-.5)*9000.,bw=smoothstep(33000.,17000.,by+jag)*smoothstep(-9000.,9000.,bx)*smoothstep(2.1e6,1.5e6,bx+jag*9.);base=mix(base,base*1.13+vec3(.022,.021,.019),bw*.55*(.35+.65*q));base=mix(base,vec3(.085,.074,.064),smoothstep(15500.,8500.,by+jag*.5)*bw*q*(.34+.16*n1.w));}
    vec2 cb=cableD(P);if(cb.y>.0){float a=abs(cb.x),v=(n2.x-.5)*.5+(n1.z-.5)*.4,be=wln(a,1250.*(1.+v),fp)*smoothstep(1500.,700.,a*(1.-.6*far))+.0,bo=wln(a,150.,fp);base=mix(base,vec3(.128,.086,.062)*(.8+.4*n3.x),min(1.,be)*.62*cb.y);base=mix(base,vec3(.030,.030,.032),bo*.9*cb.y);}}}
  dF=max(dF,dW);dS=max(dS,dQ);sx.rg=max(sx.rg,ws.rg*step(.5,ws.r));}
 float L=lum(base),sum=base.r+base.g+base.b+1e-4,gr=(base.g-.5*(base.r+base.b))/sum;
 // 从底图颜色读出植被、森林、雪
 float vegF=smoothstep(.02,.17,gr),forF=vegF*smoothstep(.17,.035,L),snowF=smoothstep(.45,.75,L)*smoothstep(.12,.03,(max(base.r,max(base.g,base.b))-min(base.r,min(base.g,base.b)))/max(L,.01)*.5);
 // 陡坡上按俯视投影贴图会顺坡拉长，改从侧面投影。按坡向一片一片地挑一个面，只在交界处随机混合：处处按像素随机挑的话，四十五度的坡上等于两张不相干的图叠在一起，全糊了
 vec2 pm=p,dxm=dx,dym=dy;float fpq=fp;{vec3 w=nl*nl;w*=w;w*=w;float q=(clamp((n3.y*.45+n3.w*.55-.5)*2.6+.5,0.,1.)*.86+.14*jitN())*(w.x+w.y+w.z);vec2 dh=vec2(dFdx(vH),dFdy(vH));if(slope>.05&&q>w.z&&fp<30.){bool X=q-w.z<w.x;pm=vec2(X?p.y:p.x,vH);dxm=vec2(X?dx.y:dx.x,dh.x);dym=vec2(X?dy.y:dy.x,dh.y);fpq=max(length(dxm),length(dym));}}
 vec4 rl=relief(pm,m,dxm,dym,vec4(dFdx(m),dFdy(m)),fpq);float rug=smoothstep(.01,.22,slope),cav=(rl.w-.5)*2.;
 // 谷底湿润（1）、山脊干燥（-1）；阴坡（正）比阳坡湿
 vec4 tb=texture(tB,vec3(mapUV(vUV),vL.x));if(vM>0.)tb.w=mix(tb.w,texture(tB,vec3(mapUV(vP),vL.y)).w,vM);
 float vly=clamp((tb.w*2.-1.)*1.25,-1.,1.),asp=dot(T*nl.x+B*nl.y,normalize(vec3(0.,1.,0.)-up*up.y+1e-5))*sign(up.y);
 {float g=smoothstep(.0,.8,vly),r=smoothstep(.05,.9,-vly),s=smoothstep(.02,.3,asp),q=smoothstep(.02,.3,-asp),e=vegF*(1.-snowF);
  // 干旱区只有谷底和阴坡有草木；湿润区谷底颜色深而饱和，山脊和阳坡发黄
  base=mix(base,L*vec3(.74,.80,.42),(1.-vegF)*(1.-snowF)*clamp(g*.62+s*.30,0.,.75)*smoothstep(.42,.2,L)*(1.-.8*dF));
  base*=mix(vec3(1.),vec3(.76,.90,.72),g*e*.85)*mix(vec3(1.),vec3(1.26,1.12,.90),r*.75*(1.-snowF)*(1.-.75*rn))*mix(vec3(1.),vec3(.80,.88,.84),s*(.35+.45*e))*mix(vec3(1.),vec3(1.16,1.08,.90),q*.7*(1.-snowF)*(1.-.75*rn));
  vegF=clamp(vegF+(1.-vegF)*(g*.42+s*.25)*(1.-.85*dF)-r*.14-q*.16*(1.-vegF),0.,1.);forF=clamp(forF*(1.+.35*s+.25*g-.30*r-.28*q),0.,1.)*(1.-smoothstep(2900.,3500.,h+(abs(l.p.y)*57.2958-33.)*115.-1500.*oF*oH+(n2.x-.5)*500.));L=lum(base);if(bs>0.){bw=max(bw*.9,smoothstep(.35,.9,vly)*smoothstep(.42,.60,n2.y*.6+n1.z*.4)*.8);vegF=mix(vegF,.82,bs);forF=mix(forF,bw*.75-.25,bs);/* 场地标成林地的地方长成密林 */vec4 fb=texelFetch(tB,ivec3(clamp(ivec2(mapUV(vUV)*${MAPW}.+(n3.zw-.5)*.9),ivec2(0),ivec2(${MAPW - 1})),vL.x),0);if(int(fb.x*255.+.5)==3){wd=smoothstep(.22,.72,tb.y+(n2.x-.5)*.3);base=mix(base,vec3(.036,.058,.022)*(.74+.52*n2.y),wd*.8);L=lum(base);vegF=mix(vegF,1.,wd);forF=mix(forF,.95,wd);}}
  float nf=northWood(l.p,n1,n2,n3);if(nf>0.){wd=max(wd,nf);base=mix(base,vec3(.036,.058,.022)*(.74+.52*n2.y),nf*.8);L=lum(base);vegF=mix(vegF,1.,nf);forF=mix(forF,.95,nf);}}
 float pat=(n1.x-.5)*1.1+(n2.y-.5)*1.+(n3.x-.5)*.6-ridge*.2-(slope-.1)*.7+(n0.y-.5)*.7-cav*.12;
 float vb=tb.z;pat+=vly*.30+asp*.5;
 // 两百年没人种的田：平地上还认得出田块，有的长草，有的长灌木，田埂和沟渠长成一行行树
 float field=smoothstep(.012,.002,slope)*smoothstep(-.35,.25,vly+.2)*(1.-smoothstep(18.,70.,fp))*smoothstep(.05,.35,vegF+.25*smoothstep(.05,.2,L))*mix(1.,smoothstep(.12,.28,vegF),smoothstep(.595,.609,abs(l.p.y)))/* 北边的沙地没有田 */*(1.-snowF)*(1.-rn)*(1.-bs)*(1.-max(dF,min(1.,bg*20.)))*smoothstep(.34,.52,n1.w*.6+n0.w*.4),fRow=0.;vec2 fTone=vec2(0);
 if(field>.01){float r=floor(n0.z*5.+n1.z*4.),a=r*1.9+.4,ca=cos(a),sa=sin(a);vec2 q=vec2(ca*m.x+sa*m.y,ca*m.y-sa*m.x)+(n3.xy-.5)*7.,w=vec2(170.+60.*fract(r*.37),70.+45.*fract(r*.61));float row=floor(q.y/w.y);q.x+=h22(vec2(row,r)).x*w.x;vec2 id=vec2(floor(q.x/w.x),row),e=(.5-abs(fract(q/w)-.5))*w;
  fTone=(h22(id+r*17.)-.5)*field;fRow=field*(1.-smoothstep(2.5,7.+fp,min(e.x,e.y)))*step(.35,h22(id.yx+r).y)*(1.-smoothstep(6.,24.,fp));pat+=fTone.x*.9+fRow*.9-field*.12;}
 cW=cT=cL=cH=0.;cC=vec3(0);if(bs>.05&&(pt.a<.99||pt.b>.02))crops(m,pt.ba,smoothstep(.045,.016,slope*(1.-smoothstep(40.,200.,fp)))*smoothstep(.30,.62,bs)*smoothstep(-.6,-1.5,dep)*(1.-wd),n0,n1,n2,n3,fp);
 /* 绿洲里河堤以外的零碎田：一簇一簇挨着水 */if(oF>.1&&oH<.85)crops(m,vec2(oK*.95,1.25),smoothstep(.045,.016,slope*(1.-smoothstep(40.,200.,fp)))*oF*smoothstep(-.6,-1.5,dep)*(1.-smoothstep(40.,150.,fp)),n0,n1,n2,n3,fp);
 // 像素变大时过渡带同步加宽，否则林缘会变成一格一格的锯齿
 float ww=smoothstep(4.,140.,fp)*.30+.05;float veg=mix(smoothstep(-.3-ww,.3+ww,vegF*1.35-.6+pat),vegF,far);veg=mix(veg,1.,smoothstep(.25,.7,vegF)*.82)*vb;/* 湿润的地方荒了两百年，除了石壁都长满了 */float fr=mix(smoothstep(-.17-ww,.17+ww,forF*1.25-.50-field*.45+fRow*.5+pat*.95+(n2.z-.5)*.75+(n3.w-.5)*.55*(1.-.5*bs)+rn*1.05),max(0.,forF)*mix(.8,1.,rn),far)*veg;if(cW+cT+cL>0.){float k=min(1.,cW+cL+cT);fr=max(fr*(1.-k),cT);veg=max(mix(veg,1.,cW)*(1.-cL),fr);}if(bp>0.){veg*=1.-bp;fr*=1.-bp;}
 /* 近看岩石和泥土界线分明，远看是平均值 */float rw=mix(.030,.11,smoothstep(1.5,40.,fp)),rock=smoothstep(.25-rw,.25+rw,slope-.13*vegF-.12*rn+(n3.y-.5)*.24+(n2.y-.5)*.14+ridge*.05+cav*.05)*(1.-.35*fr),alt=abs(l.p.y)*57.2958,xs=smoothstep(5.4,3.2,length((l.p-vec2(${(107.9922 / 57.29578).toFixed(7)},${(23.773 / 57.29578).toFixed(7)}))*vec2(.9152,1.))*6371.)/* 血山：终年积雪（740），雪线压到两千二百米，崖壁上也挂得住雪 */,line=5950.-2600.*smoothstep(31.,48.,alt)-1500.*smoothstep(48.,70.,alt)-1700.*smoothstep(70.,82.,alt)-3720.*xs,hi=smoothstep(-250.,650.,h-line+(n2.x-.5)*700.+(n1.y-.5)*500.-rock*(900.-520.*xs));snowF=max(snowF,hi);float snow=mix(smoothstep(.35,.65,snowF+(n2.x-.5)*.5+(n1.y-.5)*.3-rock*(.45-.17*xs)),snowF,far);if(xs>0.){float q=xs*smoothstep(-420.,-60.,h-line+(n2.x-.5)*300.);base=mix(base,vec3(.158,.153,.146)*(.8+.4*n2.z),q);veg*=1.-q;fr*=1.-q;vegF*=1.-q;forF*=1.-q;snowF=max(snowF,q);}
 vec2 hv=heaven(l.p,n1,n2,far);if(hv.y>0.){fr*=1.-.42*hv.y;veg=mix(veg,fr,hv.y*.97);}
 // 各类地表的颜色都以底图颜色为基准：林地偏暗、空地偏亮偏黄，按覆盖比例混合后平均值等于底图
 base=mix(base,vec3(L)*vec3(1.06,1.,.90),.12+.16*vegF)+.003;
 vec3 tree=base*mix(vec3(.70,.74,.66),vec3(.80,.83,.80),forF),grs=base*mix(vec3(1.02,1.02,.98),vec3(1.75,1.55,1.35),forF),soil=base*mix(vec3(1.),vec3(2.1,1.72,1.5),vegF),rk=mix(vec3(.15,.14,.125),base,.45);soil*=mix(vec3(1.),vec3(.80,.62,.50),rn);/* 雨林的地面是湿的落叶和泥 */
 // 岩层：颜色沿高度成带，带子随噪声起伏；近处还有竖向的水渍
 if(rock>.02){float hh=vH+(n2.w-.5)*150.+(n3.w-.5)*26.,q=fp*max(slope,.08)*2.;float s1=textureLod(tN,vec2(hh/310.,.31),clamp(log2(q/310.*512.),0.,9.)).x,s2=textureLod(tN,vec2(hh/53.,.73),clamp(log2(q/53.*512.),0.,9.)).y;rk*=(.62+.52*s1+.36*s2)*mix(vec3(1.),vec3(1.12,1.,.86),smoothstep(.4,.7,n2.z));}
 float dryness=smoothstep(.12,.03,gr)*(1.-snowF),sandF=dryness*smoothstep(.16,.3,L);
 // 林分：针叶林和阔叶林各成片，颜色不同；林缘是灌木，颜色在两者之间
 tree*=mix(vec3(1.),vec3(1.22,1.08,.8),smoothstep(.42,.75,n2.w)*(1.-.7*rn))*(1.+(n1.w-.5)*.7*(1.-.9*rq))*mix(mix(vec3(.74,.84,.88),vec3(.80,.90,.86),rn),mix(vec3(1.14,1.10,.92),vec3(1.02,1.12,.88),rn),mix(smoothstep(.40,.58,n2.z*.55+n3.x*.45),.5,rq));
 soil*=1.+(n2.x-.5)*.35+(n1.y-.5)*.3;grs*=1.+(n3.z-.5)*.3+(n2.x-.5)*.5;grs=mix(grs,grs*vec3(1.3,1.03,.72),smoothstep(.45,.7,n2.y+fTone.y*.8));grs*=1.+fTone.x*.55;
 {float q=smoothstep(8.,150.,fp)*.6;soil=mix(soil,base*mix(1.,1.35,vegF),q);grs=mix(grs,base*mix(1.,1.3,forF),q);}grs=mix(grs,tree*1.35,smoothstep(.02,.6,fr)*.7);float k=n3.y*.5+n2.x*.5;gAlb=vec3(0);gNrm=vec3(0);gRgh=gAO=gHgt=0.;
 float wS=snow,wR=rock*(1.-wS),rest=max(0.,1.-wS-wR),wF=fr*rest,wG=max(0.,veg-fr)*rest,wD=max(0.,rest-wF-wG);
 float scr0=0.,unw=bp;
 // 草地和黄土坡不是一片匀色：几米到几十米的灌丛斑、枯草斑、裸土斑。斑块比像素小时按平均值淡出
 {float open=(wG+wD*.8)*(1.-snowF);if(open>.02){vec4 n4=nr(p+37.,128.,lf),n5=nr(m+911.,1024.,lf);float ft=1.-smoothstep(6.,40.,fp),w=.05+smoothstep(.3,6.,fp)*.12,dry=1.-vegF;
  float cov=clamp(.27+.27*vegF+vly*.22+asp*.35+(n5.x-.5)*1.3-slope*.3,0.,.85),sc=smoothstep(cov+w,cov-w,n4.x*.62+n4.y*.38),scA=mix(cov*.75,sc,ft);
  float bc=clamp(.10+.42*dry+slope*.9-vly*.15+(n5.y-.5)*.9,0.,.8),ba=smoothstep(bc+w,bc-w,n4.w*.6+n4.z*.4),baA=mix(bc*.7,ba,ft)*(1.-scA);
  vec3 scr=mix(L*vec3(.70,.72,.42),tree*1.05,clamp(vegF*1.4,0.,1.)),brn=mix(L*vec3(1.35,1.12,.78),soil*1.05,.6);float dg=(n4.z-.5)*.6+(n5.w-.5)*.5;
  grs=mix(grs*(1.+dg*.6)*mix(vec3(1.),vec3(1.18,1.04,.78),smoothstep(.45,.7,n4.y)),scr,scA*.82);grs=mix(grs,brn,baA*.55);soil=mix(soil*(1.+dg*.45),scr,scA*.7);soil=mix(soil,soil*vec3(.80,.77,.74),baA*.7);scr0=scA;
  /* 荒原：一片片齐腰的枯草，中间夹着青草和矮灌丛 */if(bs>.01){vec4 g4=nr(p+211.,64.,lf);float tg=smoothstep(.53-w,.53+w,g4.x*.55+g4.w*.45+(n3.x-.5)*.4),sh=smoothstep(.60-w,.60+w,g4.y*.6+g4.z*.4+(n3.z-.5)*.3);tg=mix(.4,tg,ft);sh=mix(.15,sh,ft);grs*=mix(vec3(1.),mix(vec3(.86,.94,.88),vec3(1.40,1.30,1.10),tg),bs*(.30+.50*dz));grs*=1.-.38*sh*bs;}
  // 一丛丛的草和矮灌木：两种大小，朝太阳的反方向拖一点影子。丛比像素小时并入平均色
  float tf=(1.-smoothstep(.6,3.2,fp))*smoothstep(.42,.22,slope);if(tf>.01){vec2 so=vec2(dot(uSun,T),dot(uSun,B))/max(.35,dot(uSun,up)),q1=p+(n4.xy-.5)*5.+(vec2(texture(tN,p/37.).w,texture(tN,p.yx/37.+.5).w)-.5)*1.7;/* 大小和疏密一片一片地变，连着的地方长成一丛，不然胞格填满以后像鱼鳞 */float rv=.25+1.5*smoothstep(.25,.75,n3.x*.6+n4.w*.4),r1=(.14+.17*scA+.12*vegF)*rv,r2=(.12+.24*vegF+.14*n5.z)*mix(1.,rv,.6),w1=.05+fp*.35,w2=.07+fp*.9;
   float a0=texture(tN,q1/16.).z,a1=texture(tN,(q1+so*.34)/16.).z,b0=texture(tN,q1.yx/5.12+.37).z,b1=texture(tN,(q1+so*.12).yx/5.12+.37).z,ta=smoothstep(r1+w1,r1-w1,a0),tb2=smoothstep(r2+w2,r2-w2,b0),tu=max(ta,tb2*.8)*tf,sd=max(smoothstep(r1+w1,r1-w1,a1),smoothstep(r2+w2,r2-w2,b1)*.7)*tf*(1.-tu);
   vec3 tc=mix(L*mix(vec3(.92,.80,.46),vec3(.52,.54,.32),smoothstep(.35,.65,n4.y)),scr*.95,vegF)*(.75+.5*n3.w);soil=mix(soil,tc,tu*.85)*(1.-.42*sd);grs=mix(grs*mix(1.,1.16,tf),mix(grs*vec3(.66,.76,.52),tc,.3),tu*.85)*(1.-.38*sd);}}}
 if(cW+cL>0.){grs=mix(grs,cC*mix(.66,1.,smoothstep(.03,.2,fp)),min(1.,cW));scr0*=1.-min(1.,cW);soil=mix(soil,vec3(.215,.180,.130)*(.8+.4*n3.y),cL);}
 // 菌毯：黑土上铺着粗细不同的几级墨绿菌丝，低处渗着暗绿的水。活树变成裹着菌丝的枯林
 vec3 hvc=vec3(0);float hw=0.;if(hv.y>.003){vec4 b0=nr(m+4100.,32768.,lf),a0=nr(m,8192.,lf),a1=nr(m+300.,1024.,lf),a2=nr(p+90.,128.,lf);float px=fp*2.2;vec4 a3=fp<.5?nr(p+17.,16.,lf):vec4(.5);
  float vb=max(vein(n0.w,b0.z,.010,px/262144.),vein(b0.x,b0.w,.013,px/32768.)),v0=max(vb,vein(a0.x,a0.w,.016,px/8192.)),v1=vein(a1.y,a1.z,.022,px/1024.),v2=vein(a2.x,a2.w,.028,px/128.),v3=fp<.5?vein(a3.z,a3.y,.05,px/16.):.12,v=max(max(v0,v1),max(v2*.9,v3*.7));
  float film=smoothstep(.40,.72,mix(a1.x*.5+a2.y*.3+n3.w*.2,b0.y*.5+a0.z*.3+n0.x*.2,smoothstep(6.,90.,fp)));hw=hv.y*smoothstep(.54,.60,a1.z*.45+a2.z*.35+n3.z*.2+vly*.10-slope*2.5);
  hvc=mix(mix(vec3(.052,.038,.026),vec3(.0165,.0170,.0145),hv.x)/* 菌丝死光以后是深褐的肥土 */*(.65+.7*n3.x),vec3(.020,.038,.022),film*.6*hv.x)*mix(1.,clamp(.55+L*7.,.6,1.9),smoothstep(10.,200.,fp));hvc=mix(hvc,vec3(.028,.066,.036)*(.7+.6*a2.w),v*hv.x);hvc=mix(hvc,vec3(.007,.020,.011),hw*.85*(1.-v*.7));
  soil=mix(soil,hvc,hv.y);grs=mix(grs,hvc,hv.y);rk=mix(rk,mix(rk*.35,hvc*1.6,.4+.5*v*hv.x),hv.y*.85);tree=mix(tree,mix(vec3(.026,.027,.021),vec3(.024,.048,.027),.35+.5*film)*(.7+.6*n3.w),hv.y*.93);unw=hw;}
 // 场景指定的材质
 vec2 ju=mapUV(vUV)*${MAPW}.+(nr(p,16.,lf).xy-.5)*1.1+(n3.zw-.5)*.9+(vec2(jitN(),fract(ign(gl_FragCoord.yx+31.7)+uFrame*.7548777))-.5)*smoothstep(.15,.6,fp);vec4 sb=texelFetch(tB,ivec3(clamp(ivec2(ju),ivec2(0),ivec2(${MAPW - 1})),vL.x),0);int sf=int(sb.x*255.+.5);float sw=sb.y*smoothstep(0.,.5,sb.y*1.5-(n3.x-.5)*.5);if(sf==0||sf==3&&bs>0.)sw=0.;if(sf==18)sw=1.;float nw=1.-sw;
 vec4 ov=overlay();float oa=ov.a;nw*=1.-oa*.999;
// 林下长草和矮灌木的地方，一片一片的
 float unv=.62,unl=1.;if(wF>.02&&fp<8.){vec4 u=nr(p+71.,64.,lf);float w=.06+smoothstep(.2,3.,fp)*.4;unv=smoothstep(.43-w,.43+w,u.x*.6+u.y*.4+vly*.12);unl=.7+.6*u.w;}
#ifdef VEGMAP
 // 植被图：高度、林地和草地的覆盖、颜色。水里、路上、屋顶上为 0
 /* 海床：林地一项记海藻林，草地一项记珊瑚，陡的一项记裸礁石；镜头在水上时全是零 */if(sf==18){float rd=uDive.x*smoothstep(.34,.60,tb.y+(n3.x-.5)*.35+(slope-.15)*.8)*(1.-oa),kp=uDive.x*smoothstep(.50,.60,nr(p+311.,512.,lf).x*.55+n2.y*.45)*smoothstep(.10,.34,tb.y+(n3.y-.5)*.2)*smoothstep(.42,.22,slope)*smoothstep(-460.,-380.,vH)*(1.-max(0.,uDive.w)),pc=smoothstep(.40,.56,nr(p+53.,64.,lf).x*.5+n3.z*.5);oC=vec4(dot(vR,uVU.xyz)+uVU.w,rd*smoothstep(.12,.35,slope),0.,1.);oT=vec4(.4,.4,.2,kp*(1.-oa));oG=vec4(.4,.4,.4,min(1.,rd*(.30+1.0*pc))*(1.-.45*kp)*(1.-.88*uDive.w));return;}
 float land=smoothstep(-.05,-.35,dep)*smoothstep(.5,.15,bp);int sg=sf>0?SL[min(sf,17)]:-1;/* 第二个数：露出的石头；田里写成负的，表示庄稼多高 */oC=vec4(dot(vR,uVU.xyz)+uVU.w,cW*nw>.4?-cH:clamp((wR+wD*(1.-sandF)*.5)*nw+(sf==8||sf==17?sw*(1.-oa):0.),0.,1.)*smoothstep(.7,.2,dep)*(1.-.94*smoothstep(.1,.4,bg)),0.,1.);oT=vec4(sqrt(clamp(tree,0.,1.)),clamp((wF*nw+(sg==2?sw*(1.-oa):0.))*land,0.,1.));oG=vec4(sqrt(clamp(grs,0.,1.)),clamp(((wG*mix(.7+.3*scr0,step(.1,cH),min(1.,cW))+wF*(.24+.42*unv)+wD*(.42*(1.-sandF)+scr0*.45)*(1.-hv.y))*nw+(sg==0||sg==1?sw*(1.-oa):sf==17?sw*(1.-oa)*(1.-smoothstep(.12,.30,slope))*(.26+.42*scr0):0.))*land,0.,1.));return;
#endif
 if(oa<.995){
 addMat(7,wS*nw,mix(base,vec3(.84,.87,.91),.8),pm,k,dxm,dym,fpq);
 addMat(slope>.3?6:5,wR*nw,rk,pm,k,dxm,dym,fpq);
 // 立体的树盖在上面时，地面露出的是落叶和腐殖土，不是树冠的颜色
 {float fl=uVeg.x>0.?uVeg.y*(1.-smoothstep(.55,.95,dist/uVeg.x)):0.,lt=smoothstep(.35,.62,n3.y*.6+n2.x*.4);vec3 fc=mix(mix(vec3(.068,.050,.030),vec3(.138,.084,.040),lt)*(.75+.5*n3.x),tree*.8,.12+.25*smoothstep(.55,.75,n3.z));
   if(fl>.02)fc=mix(fc,mix(tree*vec3(.95,1.05,.72),grs*vec3(.95,1.,.80),.35)*unl,unv*mix(.60,.85,smoothstep(.02,.4,fp)));fc=mix(fc,hvc,hv.y);vec3 ft=mix(tree,fc,fl);if(fl>.02&&fp<.8){addMat(14,wF*nw*lt*fl,ft,pm,k,dxm,dym,fpq);addMat(2,wF*nw*(1.-lt*fl),ft,pm,k,dxm,dym,fpq);}else addMat(2,wF*nw,ft,pm,k,dxm,dym,fpq);}
 addMat((cW>.5?uFm.y>.5:dryness>.5)?1:0,wG*nw,grs,pm,k,dxm,dym,fpq);
 addMat(hv.y>.5?9:sandF>.5?4:dF>.5?8:3,wD*nw,soil,pm,k,dxm,dym,fpq);
 if(sw>0.&&sf==17){float k=(1.-tb.w)*4.;vec3 c=strata(k,vH,slope,n2,n3,fp*max(slope,.08)*2.);float cl=smoothstep(.10,.34,slope+(n3.y-.5)*.12);wR+=cl*sw;addMat(slope>.3?6:5,sw*cl*(1.-oa*.999),c,pm,k*3.,dxm,dym,fpq);addMat(n3.w>.5?8:3,sw*(1.-cl)*(1.-oa*.999),c,pm,k*3.,dxm,dym,fpq);}
 else if(sf==18){ // 海床：细沙和淤泥，礁石上长着一片一片的珊瑚藻、海绵和海藻，礁石脚下是碎珊瑚
  float o=1.-oa*.999,rw=.10+.25*smoothstep(1.,12.,fp),rk0=smoothstep(.46-rw,.46+rw,tb.y+(n3.x-.5)*.35+(slope-.15)*.8),rb=smoothstep(.12,.40,tb.y+(n3.w-.5)*.4)*(1.-rk0)*.8;vec4 n4=nr(p+53.,64.,lf),n5=nr(p+7.,16.,lf);
  vec3 sd=mix(vec3(.300,.268,.205),vec3(.190,.178,.150),smoothstep(.35,.7,n2.x*.6+n3.y*.4))*(.85+.3*n4.x),rc=vec3(.095,.090,.078)*(.7+.6*n4.y);rc=mix(rc,vec3(.145,.088,.086),smoothstep(.54,.66,n4.x*.6+n5.y*.4)*.65);rc=mix(rc,vec3(.170,.122,.060),smoothstep(.58,.68,n4.z*.55+n5.x*.45)*.6);rc=mix(rc,vec3(.060,.082,.036),smoothstep(.50,.66,n4.w*.6+n3.z*.4)*.7);rc=mix(rc,vec3(.310,.290,.245),smoothstep(.62,.70,n5.z*.6+n4.y*.4)*.6);if(uDive.w>0.){sd=mix(sd*.62,vec3(.052,.050,.047),smoothstep(.30,.62,n2.y*.55+n3.x*.45));rc=mix(vec3(.040,.038,.036),vec3(.100,.066,.040),smoothstep(.56,.70,n4.z*.55+n5.x*.45))*(.7+.6*n4.y);}
  addMat(4,(1.-rk0)*(1.-rb)*o,sd,pm,k,dxm,dym,fpq);addMat(8,(1.-rk0)*rb*o,mix(sd,vec3(.330,.300,.260),.5)*.9,pm,k,dxm,dym,fpq);{float rq=.85*smoothstep(.40,.56,n5.z*.5+n4.y*.5);addMat(slope>.3?6:15,rk0*o*(1.-rq),rc,pm,k,dxm,dym,fpq);addMat(10,rk0*o*rq,rc*1.15,pm,k,dxm,dym,fpq);}wR+=rk0;
  // 沙纹：水流推出来的一道道细脊，三十来厘米一道；大一级的两三米一道
  {float a=(1.-rk0)*(1.-rb*.7)*o,f1=1.-smoothstep(.03,.10,fp),f2=1.-smoothstep(.25,.9,fp);if(a>.02&&f2>0.){vec2 w=(n4.xy-.5)*9.+(n5.xy-.5)*2.5,g1=vec2(13.,6.)*.19635,g2=vec2(5.,3.)*.39270;float s1=dot(p,g1)+w.x*.8,s2=dot(p,g2)+w.y,h1=sin(s1),h2=sin(s2);gNrm.xy-=a*(normalize(g1)*cos(s1)*(.75+.25*h1)*.42*f1*smoothstep(.35,.6,n4.z)+normalize(g2)*cos(s2)*.16*f2);gAlb*=1.+a*(.10*h1*f1*smoothstep(.35,.6,n4.z)+.05*h2*f2);}}}
 else if(sw>0.){int id=SL[min(sf,16)];if(id>=0){vec3 c=uAvg[id].rgb;c=mix(c,c*(.6+.8*(n2.x*.5+n3.x*.5)),.8);if(sf==7&&sx.g>.02)c=sd*mix(1.,.90+.20*n3.x,.7)*mix(1.,.93,smoothstep(.04,.13,slope))/* 沙海的沙丘 */;if(sf==7&&ws.r>.02)c=mix(c,base*1.05,smoothstep(5.,30.,fp)*smoothstep(.02,.3,ws.r))/* 大荒漠里离远了就用底色，不然沙子会把主缆和公路盖住 */;if(id<4||id==9)c=mix(c,base*1.1,.35+.6*smoothstep(60.,320.,fp)*min(1.,sx.r+sx.b)/* 沙漠里的城从几百公里高看，土地融进四周 */);addMat(id,sw*(1.-oa*.999),c,pm,k,dxm,dym,fpq);}}
 }
 // 道路、屋顶、农田：颜色来自贴图层，细节按颜色归到沥青、混凝土、泥土或草
 float oh=0.;if(oa>.004){vec3 oc=ov.rgb/oa;float ol=lum(oc),og=oc.g-.5*(oc.r+oc.b),ob=(oc.r-oc.b)/(ol+.01);int id=og>.012?0:ob>.45?3:ol<.09?11:12;if(id>10)oh=oa;addMat(id,oa*.999,oc,pm,k,dxm,dym,fpq);}
 float tw=max(.001,wS*nw+wR*nw+wF*nw+wG*nw+wD*nw+sw*(1.-oa*.999)+oa*.999);gAlb/=tw;gNrm/=tw;gRgh/=tw;gAO/=tw;
 // 裸岩：石壁由一个个朝向不同的断面拼成，断面之间有暗槽，另有断续的长缝。大小两级，像素比块大时淡出
 {float kr=smoothstep(.25,.8,wR*nw*(1.-oa));if(kr>.02&&fpq<16.){vec2 w0=(n3.yx-.5)*7.;{float k0=kr*(1.-smoothstep(3.,16.,fpq));vec4 a=textureGrad(tGen,vec3((pm.yx+w0*3.)/vec2(410.,530.),2),dxm.yx/vec2(410.,530.),dym.yx/vec2(410.,530.));gAlb*=mix(1.,(.45+.62*a.z)*(.80+.40*a.w),k0);gNrm.xy+=(a.yx*2.-1.)*k0*1.2;}
  if(fpq<3.){float k1=kr*(1.-smoothstep(.45,3.,fpq)),k2=kr*(1.-smoothstep(.06,.4,fpq));vec4 b=textureGrad(tGen,vec3((pm+w0)/vec2(76.,48.),2),dxm/vec2(76.,48.),dym/vec2(76.,48.)),c=k2>0.?textureGrad(tGen,vec3((pm.yx+w0*.4)/vec2(11.,16.),2),dxm.yx/vec2(11.,16.),dym.yx/vec2(11.,16.)):vec4(.5,.5,1.,.5);
  gAlb*=mix(1.,(.30+.80*b.z)*(.76+.48*b.w),k1)*mix(1.,(.36+.74*c.z)*(.86+.28*c.w),k2);gNrm.xy+=(b.xy*2.-1.)*k1*1.5+(c.yx*2.-1.)*k2*.9;gRgh=mix(gRgh,.8,k1*.5);}}}
 // 树冠：远看是一颗颗圆顶，补上底图没有的中尺度质感
 float cf=wF*nw*(1.-smoothstep(3.,18.,fp))*smoothstep(.02,.12,fp)*(uVeg.x>0.?mix(1.,smoothstep(.7,1.,dist/uVeg.x),uVeg.y):1.);if(cf>.01){bool R=rn>.5;/* 雨林的树冠大一倍，每棵颜色不同 */vec4 c=texture(tCan,p/(R?256.:128.)),c2=texture(tCan,p.yx/(R?170.6667:93.0909)+.37);c=mix(c,c2,smoothstep(.4,.6,n3.w));gNrm.xy+=(c.xy*2.-1.)*cf*1.5;float o=.42+.95*c.z;gAlb*=mix(vec3(1.),o*(R?mix(vec3(.56,.68,.68),vec3(1.30,1.34,1.0),c.w):vec3(.72+.56*c.w)),cf);}
 // 更远处树冠看不清了，看到的是一丛一丛的起伏
 {float cg=wF*nw*(1.-smoothstep(18.,75.,fp))*smoothstep(1.,6.,fp);if(cg>.01){vec4 c=texture(tCan,p/1024.),c2=texture(tCan,p.yx/744.7273+.61);c=mix(c,c2,smoothstep(.4,.6,n2.w));gNrm.xy+=(c.xy*2.-1.)*cg*.55;gAlb*=mix(1.,.62+.62*c.z,cg*.8);}}
 // 立体树丛之间露出的是林下的暗地
 if(uVeg.x>0.)gAlb*=mix(1.,.8,wF*nw*uVeg.y*(1.-smoothstep(.7,1.,dist/uVeg.x))*smoothstep(150.,600.,dist));
 // 斜着看林地时，看到的多是树冠背光面和空隙，所以比正上方看暗；与立体的树对齐，太空里不加
 {float cz=1.-abs(dot(normalize(vR),up)),fk=wF*nw*cz*cz*(1.-smoothstep(60.,400.,fp))*(uVeg.x>0.?1.-uVeg.y*(1.-smoothstep(.15,.55,dist/uVeg.x)):1.);/* 近处已经有真树挡光，地面不再另外压暗 */gAlb*=mix(vec3(1.),vec3(.42,.44,.36),fk);gAlb*=mix(1.,.76,wF*nw*smoothstep(1.5,6.,fp)*(1.-smoothstep(120.,900.,fp)));}
 // 水下和岸边变湿
 float wet=smoothstep(-.6,.1,dep+(n3.x-.5)*.5)*(1.-far);if(dep>-3.&&uDive.x<.5){gAlb=mix(gAlb,mix(vec3(.24,.2,.14),gAlb,.35),smoothstep(-.8,.4,dep)*.7*(1.-sw)*(1.-oa));gAlb*=mix(1.,.55,wet);/* 透过水看到的底：红光先被吸收，越深越暗越绿 */if(dep>0.)gAlb*=mix(exp(-dep*vec3(1.15,.62,.70))*mix(1.,.72,smoothstep(0.,.25,dep)),vec3(1.),/* 远处岸边总有几个像素没被水面盖住，不能是黑的 */smoothstep(15.,120.,fp));gRgh=mix(gRgh,.35,wet*.8);}
 /* 干土和庄稼不反光，只有柏油、水泥和雪可以滑一点 */gRgh=mix(max(gRgh,mix(.80,.45,clamp(oh+wS+wet+(sf==6||sf>=10?sw:0.),0.,1.))),1.,clamp(wF+wG+wS*.6+.35*wD,0.,1.)*.75*(1.-oa)*(1.-wet));
 unw*=nw*(1.-wF*.5);if(unw>.01){gRgh=mix(gRgh,.12,unw*(1.-far));gNrm.xy*=1.-.8*unw;}
 // 法线：地块法线 + 材质法线 + 一层坡面细碎起伏
 vec2 mic=-(rl.xy*2.-1.)*(.05+.62*rug+.55*wR)*(1.-.5*wS)*(1.-oa);gNrm.xy*=1.-.45*clamp(wG+wF,0.,1.);
 float dn=sf==7&&sx.g>.02?sw*(1.-oa):0.,ds=max(sandF*wD*(1.-rug)*(1.-sw)*(1.-oa)*(1.-smoothstep(.02,.1,sx.g)),dS*smoothstep(260.,900.,fp)*(1.-rug)*(1.-oa));if(ds>.01){vec4 d=dune(p,m,fp);vec2 g=d.xy*2.-1.;mic=mix(mic,-vec2(g.x+g.y,g.x-g.y)*.42,ds);gAlb*=mix(1.,(.86+.26*d.z)*(1.-.10*d.a),ds);}
 // 沙纹：十几厘米一道的细脊，顺着风向一道挨一道；大一级的一米多一道。滑沙坡上没有
 {float f1=1.-smoothstep(.02,.075,fp),f2=1.-smoothstep(.18,.6,fp),a=dn*(1.-smoothstep(.06,.13,slope));if(a>.02&&f2>0.){vec4 n4=nr(p+53.,64.,lf),n5=nr(p+7.,16.,lf);vec2 w=(n4.xy-.5)*8.+(n5.xy-.5)*2.6,g1=vec2(82.,57.)*.392699,g2=vec2(10.,7.)*.392699;float s1=dot(p,g1)+w.x*2.4,s2=dot(p,g2)+w.y*.9,h1=sin(s1+.5*sin(s1)),h2=sin(s2+.4*sin(s2)),k1=smoothstep(.25,.6,n4.z*.7+n5.z*.3);mic-=a*(normalize(g1)*cos(s1+.5*sin(s1))*.34*f1*k1+normalize(g2)*cos(s2+.4*sin(s2))*.10*f2);gAlb*=1.+a*(.085*h1*f1*k1+.04*h2*f2);}}
 gAlb*=max(.3,1.+cav*(.20+.36*rug+.5*wR+.22*wD)*(1.-oa));
 vec3 nn=normalize(vec3(nl.xy+gNrm.xy*nl.z+mic,nl.z));vec3 N=normalize(T*nn.x+B*nn.y+up*nn.z);
 // 树冠是立体的，太阳低时仍有迎光的一面
 {vec3 K=uSun;float mu=dot(K,up),k=wF*nw*(1.-smoothstep(60.,400.,fp))*smoothstep(-.02,.06,mu)*(1.-smoothstep(.35,.8,mu))*(1.-oa);if(k>.01)N=normalize(mix(N,normalize(up*.8+K),k*.75));}
 vec3 col=shade(gAlb,N,up,V,clamp(gRgh,.2,1.),.04,gAO,vR);
 oC=vec4(air(col,vR),1.);
#ifdef DEBUG
 oC=vec4(DEBUG,1.);
#endif
}`;

/** 只写深度：阴影图用 */
export const GROUND_DEPTH_FS = /* glsl */`precision highp float;in vec3 vR;
#ifdef CUT
#include <cut>
#endif
void main(){
#ifdef CUT
 if(cutAway(vR))discard;
#endif
}`;
