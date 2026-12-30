// 避难所的显示：按需生成、分级显示、剖切和挖洞范围。只在剖面打开或镜头进入地下时占用绘制调用。每个避难所一个 Shelter，内容由 spec 描述。
import * as THREE from 'three';
import type { Cut, Mount, World } from '../../contracts/world.ts';
import { EU } from '../engine/lighting.ts';
import { spot } from '../atlas/places.ts';
import { anchorAt, site, type SiteFrame } from '../shared/geo.ts';
import { AMAX, EMAX, type Baked } from './bake.ts';
import type { Chunk } from './kit.ts';
import { FILES, LAYERS, SIGN, SIGN_H, SRC } from './layers.ts';
import { Pit } from './pit.ts';
import { S100 } from './s100.ts';
import { S117 } from './s117.ts';
import { S6 } from './s6.ts';
import { S101 } from './s101.ts';
import { alive, around, lits, type Level, type Spec } from './spec.ts';
import { stand } from './tower.ts';
import { TOWERS } from './stowers.ts';
import { YUN } from './yun/index.ts';
import { HAIYA } from './hy/index.ts';
import { JIN } from './jc/index.ts';
import { LUOXIA } from './lxs/index.ts';
import { JUNTUAN } from './jt/index.ts';
import { HUANGMO } from './ws/index.ts';
import { S404 } from './s404.ts';
import { S401 } from './s401.ts';
import { S79 } from './s79.ts';
import { SHIVE } from './shive.ts';
import { M1, M2, M3, M4 } from './smetro.ts';
import { CELLARS } from './scellar.ts';
import { SWS } from './swenshi.ts';
import { SXW } from './sxiwang.ts';
import { lin, MAT } from '../shared/style.ts';
import { SMALL } from './kit.ts';
import { lampTable, TUBE_CUT, TUBE_ENV, TUBE_FOG, TUBE_GLOW, TUBE_HEAD, TUBE_LIGHT, TUBE_MIST, TUBE_MOVE, TUBE_VERT, TUBE_WALL } from './tube.ts';
export const SPECS: Spec[] = [S404, S101, S100, S117, S79, S401, S6, SHIVE, SXW, SWS, M1, M2, M3, M4, ...CELLARS, ...TOWERS, ...YUN, ...HAIYA, ...JIN, ...LUOXIA, ...JUNTUAN, ...HUANGMO];

/** off 地面；all 阶梯剖面；数字是单层俯视 */
export type Mode = 'off' | 'all' | number;
const WALK = 1e4, /** 坑壁反弹光的强度和颜色，相对正午地面照度 */ FILL = .3, TINT = new THREE.Vector3(1, .93, .82);
const ease = (a: number, b: number, dt: number, k = 5) => a + (b - a) * (1 - Math.exp(-dt * k));

/** 着色器里用的材质色，取自 style.ts */ const GL = (k: keyof typeof MAT) => lin(MAT[k]).map(v => v.toFixed(4)).join(',');
const VERT = `attribute vec4 nor;attribute vec4 col;attribute vec4 ext;uniform float uT;uniform vec4 uBio;varying vec3 vP,vN,vR;centroid varying vec3 vK;varying vec4 vC;varying vec2 vU;varying float vA;flat varying float vM;flat varying vec4 vF;
#ifdef TUBE
uniform vec3 uEye;
${TUBE_VERT}#endif
void main(){vec4 p=vec4(position,1.);vec3 n=nor.xyz/127.;vF=vec4(ext.yzw,0.);vC=col;
#ifdef USE_INSTANCING
p=instanceMatrix*p;n=mat3(instanceMatrix)*n;float id=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);vF.w=id;vC.rgb*=.94+.09*id;
/* 管道里的车：沿 x 一直跑，跑出一头从另一头进来 */if(abs(vF.y-18.)<.5){float o=instanceMatrix[3].x;p.x+=mod(o+(vF.z<128.?34.:-34.)*uT+632.,1264.)-632.-o;}
#endif
/* 菌体：触须从根到梢越摆越大，菌壁一起一伏；枯死以后不动 */if(uBio.x>.5&&vF.y>13.5){float live=1.-uBio.y;if(vF.y<14.5){float l=uv.y,q=vF.z*.0246+vF.w*6.28,A=live*min(l*l*.011,l*.085);p.xyz+=A*vec3(sin(uT*.62+q+l*.32),.6*sin(uT*.81+q*1.7+l*.27),cos(uT*.53+q*2.3+l*.36));}else if(vF.y<15.5)p.xz+=n.xz*live*.17*sin(uT*.7+p.y*.34+.8*sin(p.x*.1+p.z*.13));else{/* 伪母巢的心跳：三秒多一次，一下重一下轻，从上往下传 */float t=fract(uT*.29+p.y*.014),b=exp(-pow((t-.12)*15.,2.))+.5*exp(-pow((t-.34)*13.,2.));p.xyz+=n*live*b*.32;}}

#ifdef TUBE
${TUBE_MOVE}#endif
vP=vK=p.xyz;vN=n;vM=nor.w;vA=ext.x/255.;vU=uv;vR=(modelMatrix*p).xyz;gl_Position=projectionMatrix*modelViewMatrix*p;}`;
const FRAG = `precision highp sampler2DArray;precision highp sampler3D;uniform sampler2DArray uCol,uDet;uniform sampler2D uSign,uMap;uniform sampler3D uV0,uV1,uNz;uniform float uMet[${LAYERS}];uniform vec3 uEye,uSun,uFill;uniform float uGain,uT,uRuin;uniform vec4 uBio;
uniform vec4 uRect,uBox,uDado,uWin;uniform float uY,uH,uD,uDup,uOn,uTop,uMode,uKind,uLine;uniform float uLit;uniform vec4 uSky,uSkyC,uCity,uCityB;uniform vec3 uSkyL;uniform vec2 uDir,uCell;
#ifdef DOOR
uniform vec4 uDoor;uniform float uDoorY;
#endif
uniform highp sampler2D tAO;uniform mat4 uAoM;uniform float uAoOn;
varying vec3 vP,vN,vR;centroid varying vec3 vK;varying vec4 vC;varying vec2 vU;varying float vA;flat varying float vM;flat varying vec4 vF;
vec3 bump(vec3 P,vec3 N,vec2 uv,vec2 n){vec3 a=dFdx(P),b=dFdy(P);vec2 s=dFdx(uv),t=dFdy(uv);vec3 p=cross(b,N),q=cross(N,a),T=p*s.x+q*t.x,B=p*s.y+q*t.y;float m=1./sqrt(max(max(dot(T,T),dot(B,B)),1e-12));return normalize(N+(T*n.x+B*n.y)*m);}
float h1(float x){return fract(sin(x*127.1+3.7)*43758.5453);}
/* 板缝：按米画，返回 x 暗缝、y 缝边的受光棱 */
vec2 seam(vec2 u,vec2 s,float w){vec2 f=fwidth(u)*.75+1e-5,q=abs(fract(u/s+.5)-.5)*s,a=1.-smoothstep(vec2(w)-f*.5,vec2(w)+f,q),b=1.-smoothstep(vec2(w*2.4)-f*.5,vec2(w*2.4)+f,q);vec2 k=min(vec2(1.),w*2./f);return vec2(max(a.x*k.x,a.y*k.y),max(b.x*k.x,b.y*k.y));}
float ssao(){if(uAoOn<.5)return 1.;vec4 c=uAoM*vec4(vR,1.);if(c.w<=0.)return 1.;vec2 u=c.xy/c.w*.5+.5;if(min(u.x,u.y)<0.||max(u.x,u.y)>1.)return 1.;vec2 a=textureLod(tAO,u,0.).rg;return mix(1.,a.x,1.-smoothstep(.03,.12,abs(a.y-log2(c.w))));}
/* 光照体：A 是该处的光照总量，D 是光来的方向（长度为集中程度） */
void vol(vec3 p,out vec3 A,out vec3 D){float Y=p.y-uBox.x;if(uBox.z>0.)Y=mod(Y+.02,uBox.z)-.02;vec3 q=vec3((p.x-uRect.x)*uRect.z,Y*uBox.y,(p.z-uRect.y)*uRect.w);vec3 a=textureLod(uV0,q,0.).rgb;A=a*a*${AMAX.toFixed(1)};D=(textureLod(uV1,q,0.).xyz*255.-127.5)/127.;}
/* 竖井里每一间的灯亮不亮：按方位分 60 间，按高度分层；between 在两间之间过渡 */
float lampOn(vec3 p,bool between){float a=atan(p.x,-p.z)*9.5493+60.,n=floor((p.y-uY)/uBox.z+.01)*61.;if(!between)return step(1.-uLit,h1(mod(floor(a),60.)+n));a-=.5;float i=floor(a),f=smoothstep(.25,.75,a-i);return mix(step(1.-uLit,h1(mod(i,60.)+n)),step(1.-uLit,h1(mod(i+1.,60.)+n)),f);}
/* 竖井顶上的大面积光源照到一点上的光：按圆盘的立体角估算，环廊里被上一层楼板挡住，越深、越往里越暗 */
vec3 skyE(vec3 p,vec3 n,float h){float R=uSky.y,H=max(uSky.x-p.y,1.),r=length(p.xz),b=.2*exp(-H/(R*1.5))+.008,fu=R*R/(R*R+H*H),fw=.5*(1.-H/sqrt(H*H+4.*R*R)),ni=-dot(n.xz,p.xz)/max(r,.01),e=max(0.,n.y)*fu+max(0.,ni)*fw*smoothstep(0.,R*.8,r)+(1.-abs(n.y))*fu*.3*(1.-min(1.,r/R)),v=1.;
 float Hz=uBox.z>0.?uBox.z:1./uBox.y;if(r>uSky.z&&h<Hz){/* 伸出这一层顶上的部分是露天的 */float pen=max(0.,Hz-.45-h)*R*1.3/max(H,14.);v=1.-smoothstep(pen*.3,pen*1.5+.3,r-uSky.z);b*=exp(-(r-uSky.z)/6.)*(.75+.5*max(0.,ni));}
 vec3 c=(uSkyC.rgb+uSkyL)*(e*v+b);if(uSkyC.w>0.&&uSun.y>.05){vec2 q=p.xz+uSun.xz*(H/uSun.y);c+=uFill*uSkyC.w*max(0.,dot(n,uSun))*(1.-smoothstep(R-1.5,R+.5,length(q)));}return c;}
/* 地下城市：外面照到的是穹顶的光，街谷里按宽深比往下减弱；楼里按房间亮灭 */
bool block(vec2 p,out vec2 g){g=floor(p/uCityB.x+.5);vec2 a=abs(g),q=abs(p-g*uCityB.x);float m=max(a.x,a.y);return m>1.5&&(m<2.5||(m<3.5&&min(a.x,a.y)<1.5))&&max(q.x,q.y)<uCityB.y+2.5;}
/* 一间屋子里顶灯照到的量：l 指向灯 */
float ceil3(vec3 l,vec3 n,float on){float q=dot(l,l);return on*(max(0.,dot(n,l)+.35)/sqrt(q+.1)*7./(q+3.)+.045)+.034;}
/* 13 号避难所：峡谷一样的城。uCity 是 [楼顶高度, 太阳灯, 灯带, 3]，uSkyL 是太阳灯的位置，uCityB.x 是顶上的半宽 */
vec3 canyonE(vec3 p,vec3 n){float d=max(0.,uCity.x-p.y),W=uCityB.x;vec3 l=normalize(uSkyL-p);float v=1.-abs(n.y);
 return uSkyC.rgb*(max(0.,n.y)*.9*W/sqrt(d*d+W*W)+v*.42*(1.-.74*d/sqrt(d*d+4.*W*W))+max(0.,-n.y)*.07+.045)*(.55+.45*exp(-d/300.))+vec3(1.,.9,.72)*uCity.y*max(0.,dot(n,l))*(.35+.65*exp(-d/320.))+vec3(.78,.91,1.)*uCity.z*smoothstep(30.,430.,d)*(.55+.45*v);}
/* 天幕：离地七百多米的发光板，颜色和云都是画出来的 */
float vn3(vec3 p);
vec3 screenSky(vec3 p){float t=clamp((p.y-uCity.x-22.)/88.,0.,1.);vec3 b=mix(vec3(.6,.79,.96),vec3(.12,.35,.85),pow(t,.75)),w=vec3(p.x*.0085+uT*.006,p.z*.012,uT*.003+4.);float a=vn3(w)*.52+vn3(w*2.3+3.1)*.26+vn3(w*5.1+7.7)*.14+vn3(w*11.+1.3)*.08,k=smoothstep(.5,.74,a),q=length(p.xz-uSkyL.xz);
 b=mix(b,mix(vec3(.8,.86,.93),vec3(1.12),smoothstep(.55,.85,a)),k*.88);return b+vec3(1.,.9,.7)*(1.3*exp(-q/26.)+.3*exp(-q/120.));}
vec3 cityE(vec3 p,vec3 n){if(uCity.w>2.5)return canyonE(p,n);vec2 g;bool tw=block(p.xz,g);vec2 q=abs(p.xz-g*uCityB.x);float Y=(p.y-uY)/uCityB.w+.02,fl=floor(Y),hh=fract(Y),r=length(p.xz),roof=uCity.x-uCity.y*mod(abs(g.x)+abs(g.y),2.);
 if(tw&&max(q.x,q.y)<uCityB.y-.14&&p.y<roof-.3){if(uCity.w>1.5)return vec3(0.);vec2 o=p.xz-g*uCityB.x+n.xz*.3,c=floor(o/7.5);return mix(vec3(1.,.8,.55),vec3(.94,.96,.92),step(.7,h1(c.x*3.3+fl*7.1+g.x)))*ceil3(vec3((c+.5)*7.5-o,3.7-hh*uCityB.w).xzy,n,step(1.-uLit,h1(g.x*7.3+g.y*31.7+fl*61.+c.x*3.1+c.y*5.7)));}
 if(r<uCityB.z-.35&&p.y<uCity.z-.4){if(uCity.w>1.5)return vec3(0.);vec3 o=p+n*.3;float rr=length(o.xz),A=(floor(atan(o.x,-o.z)*2.54648)+.5)/2.54648,z=rr<14.?11.5:rr<29.?21.5:36.5;return vec3(.84,.94,1.)*ceil3(vec3(sin(A)*z-o.x,3.75-hh*uCityB.w,-cos(A)*z-o.z)*vec3(.6,1.,.6),n,step(1.-uLit*1.25,h1(fl*17.3+A*5.1+z)))*1.35;}
 float R=uSky.y,H=max(uSky.x-p.y,1.),fu=R*R/(R*R+H*H),d=max(0.,uCity.x-uCity.y*.4-p.y),W=mix(98.,24.,smoothstep(70.,96.,max(abs(p.x),abs(p.z)))),s=sqrt(d*d+W*W),up=W/s;
 return uSkyC.rgb*(max(0.,n.y)*fu*pow(up,1.35)+(1.-abs(n.y))*.55*(1.-d/s)+max(0.,-n.y)*.05*up+.006+.05*exp(-d/120.))+vec3(1.,.8,.55)*uLit*.04*smoothstep(-10.,40.,d);}
/* 从窗外看进去：窗后按房间大小算一个盒子，视线打在哪面墙上就画哪面，拉着窗帘的只透出布的颜色。rd 是视线方向 */
vec3 inside(vec3 p,vec3 N,vec3 rd,vec3 day){vec2 g;bool cy=uCity.w>2.5,tw=block(p.xz,g)||cy;if(cy)g=vec2(floor(p.x/60.),sign(N.z)+3.*N.x);float r=length(p.xz),w,u;vec3 T;if(tw){bool ax=abs(N.x)>.5;vec2 o=cy?p.xz+600.:p.xz-g*uCityB.x;T=ax?vec3(0.,0.,1.):vec3(1.,0.,0.);w=cy?4.:3.75;u=(ax?o.y:o.x)/w+4.;}else{float k=r<100.?72.:360.;g=vec2(k,1.);T=normalize(vec3(-p.z,0.,p.x));w=6.2832*r/k;u=atan(p.z,p.x)/6.2832*k;}
 float Y=(p.y-uY)/uCityB.w+.0001,s=floor(u)*3.7+g.x*17.3+g.y*41.9+(floor(Y)+floor(uY/uCityB.w+.5))*61.+floor(N.x*2.+N.z*5.+.5)*7.1,a=h1(s),b=h1(s+3.1),c=h1(s+7.7),on=step(1.-uLit,a);vec2 fw=vec2(fwidth(u)*w,fwidth(p.y)),f=vec2(fract(u)*w,fract(Y)*uCityB.w);float far=smoothstep(.5,2.2,max(fw.x,fw.y));
 vec3 tone=mix(vec3(1.,.8,.54),vec3(.96,.95,.88),step(.62,c)),wall=mix(vec3(.5,.42,.32),mix(vec3(.36,.42,.42),vec3(.55,.52,.46),b),step(.4,c)),pos=vec3(f,0.),d=vec3(dot(rd,T),rd.y,max(dot(rd,-N),.02)),hi=vec3(w-.1,3.72,3.6+2.*b),t3=vec3(d.x>0.?(hi.x-pos.x)/d.x:(.1-pos.x)/min(d.x,-1e-4),d.y>0.?(hi.y-pos.y)/max(d.y,1e-4):-pos.y/min(d.y,-1e-4),hi.z/d.z);float t=min(t3.x,min(t3.y,t3.z));vec3 h=pos+d*max(t,0.),l=vec3(w*.5,3.6,hi.z*.45)-h,al=wall,nn;
 if(t==t3.z){nn=vec3(0.,0.,-1.);float x=h.x/w,k=step(.12+.3*b,x)*step(x,.5+.4*c);al=mix(al,vec3(.16,.11,.07)*(.7+b),k*step(h.y,.8+1.4*a));al=mix(al,vec3(.3,.34,.36)*b+.05,step(.62,x)*step(x,.86)*step(1.35,h.y)*step(h.y,2.05)*step(.4,c));}else if(t==t3.y){nn=vec3(0.,-sign(d.y),0.);al=d.y>0.?vec3(.62):vec3(.26,.19,.13)*(.7+.5*c);}else{nn=vec3(-sign(d.x),0.,0.);al*=.9;al=mix(al,vec3(.2,.15,.1),step(h.y,2.1)*step(1.2,h.z)*step(h.z,2.1+b));}
 float q=dot(l,l),lit=max(0.,dot(nn,l)/sqrt(q))*2.6/(q+.7)+.16;vec3 o=al*tone*(on*lit*1.25+.004);if(t==t3.y&&d.y>0.)o+=tone*on*1.5*(1.-smoothstep(.25,.34,length(h.xz-vec2(w*.5,hi.z*.45))));o+=al*day*.22*exp(-h.z*.6);
 vec3 cu=mix(vec3(.5,.42,.32),vec3(.34,.4,.44),step(.5,b))*(.82+.18*sin(f.x*34.+a*9.))*(tone*on*.34+day*.3);float cov=step(c,.42)*step(abs(f.x/w-.5),.5)*step(a*.7*w,abs(f.x-w*.5)*2.);o=mix(mix(o,al*tone*on*.42+wall*(day*.2+.01),far),cu,cov);
 /* 窗框 */vec2 e=min(f,vec2(w,uCityB.w)-f);float m=min(e.x,abs(f.x-w*.5)+.02),z=max(1.-smoothstep(.05,.05+fw.x,m),1.-smoothstep(.1,.1+fw.y,abs(f.y-2.72)+.05));return mix(o,vec3(.05,.055,.06)*(day+.02),z*.94);}
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d);}
/* 屏幕内容：标题栏、几行字、柱状图或曲线，按编号变化 */
#ifdef GLASS
/* 全息窗口的内容。u 以窗口高为 1，从左往右排成一格一格：文字、柱状图、曲线、圆环、点阵地图 */
float vn3(vec3 p);
/* 全息地球：点阵画的大陆，慢慢转 */
float holoGlobe(vec2 u,float t){float cy=cos((u.y-.5)*3.1416),a=(u.x+t*.008)*6.2832;vec2 g=vec2(floor(u.x*160.),floor(u.y*80.));float lo=(g.x+.5)/160.*6.2832,la=((g.y+.5)/80.-.5)*3.1416;lo+=t*.05;vec3 d=vec3(cos(la)*cos(lo),sin(la),cos(la)*sin(lo));float n=vn3(d*1.9+5.)*.6+vn3(d*4.3+2.)*.3+vn3(d*9.)*.1;vec2 q=fract(vec2(u.x*160.,u.y*80.))-.5;float f=smoothstep(.12,.5,fwidth(u.y*80.));return .06+mix(step(length(q),.34),.36,f)*step(.5,n)*.9+.12*step(abs(fract(u.y*9.)-.5),.012);}
float holoUI(vec2 u,float s,float t){float W=.8,i=floor(u.x/W),k=floor(h1(i*7.3+s*91.)*4.99),a=.1;vec2 q=vec2(fract(u.x/W),u.y),f=fwidth(u)*1.2;float far=smoothstep(.03,.12,f.y);
 if(q.y>.88)a+=.8*step(.06,q.x)*step(q.x,.16+.3*h1(i+s*3.))*step(abs(q.y-.93),.014);
 else if(q.x>.06&&q.x<.94&&q.y>.08&&q.y<.82){vec2 p=(q-vec2(.06,.08))/vec2(.88,.74);
  if(k<1.){float r=floor(p.y*10.),l=(.3+.7*h1(r+s*13.+floor(t*.12+h1(r)*3.)))*mix(1.,.3,step(.75,h1(r*5.+s)));a+=.6*mix(step(p.x,l)*step(.25,fract(p.y*10.))*step(fract(p.y*10.),.62)*step(.2,h1(floor(p.x*46.)+r*17.)),.22,far);}
  else if(k<2.){float b=floor(p.x*14.),g=.15+.75*h1(b+s*5.)*(.9+.1*sin(t*.8+b));a+=.75*step(p.y,g)*step(.3,fract(p.x*14.))+.12*step(fract(p.y*5.),.03);}
  else if(k<3.){float y=.5+.24*sin(p.x*7.+s*20.+t*.25)+.1*sin(p.x*21.-t*.4+s*9.);a+=.95*(1.-smoothstep(.012,.012+f.y*1.6,abs(p.y-y)))+.3*step(p.y,y)*p.y+.12*max(step(fract(p.y*5.),.03),step(fract(p.x*8.),.02));}
  else if(k<4.){vec2 d=(p-.5)*vec2(.95,1.);float r=length(d),w=atan(d.y,d.x)/6.2832+.5;a+=.85*step(abs(r-.4),.035)*step(w,.35+.6*h1(s*3.+i))+.4*step(abs(r-.29),.012)*step(.4,fract(w*24.+t*.06))+.15*step(r,.2);}
  else{vec2 g=p*vec2(30.,24.);vec3 z=vec3(floor(g)*.16,s*31.+i*5.);float n=vn3(z)*.65+vn3(z*2.3)*.35;a+=mix(step(length(fract(g)-.5),.34),.4,far)*step(.5,n)*(.35+.6*step(.86,h1(dot(floor(g),vec2(1.7,9.1))+floor(t*.3))));}}
 return a;}
#endif
vec3 screen(vec2 u,float s,vec3 c,float t){vec2 w=fwidth(u);float far=smoothstep(.004,.03,max(w.x,w.y));float row=floor(u.y/.022),kind=h1(s*7.),v=0.;vec2 g=vec2(u.x/.011,u.y/.022);float len=.15+.8*h1(row+s*31.+floor(t*.25+h1(row))*step(.7,h1(row*3.+s)));
 float ch=step(.35,h1(floor(g.x)+row*17.+s*5.))*step(fract(g.x),.8)*step(.3,fract(g.y))*step(fract(g.y),.82);float x=fract(u.x/.42),y=fract(u.y/.3);v=ch*step(x,len)*.8;
 if(kind>.35){float col=floor(x*18.),hgt=.12+.7*h1(col+s*13.)*(.8+.2*sin(t*.7+col));float bar=step(y,hgt)*step(fract(x*18.),.7);float bl=step(.45,h1(floor(u.x/.42)*3.+floor(u.y/.3)*7.+s*9.));v=mix(v,bar*.75,bl);}
 if(kind>.7){float yy=.5+.22*sin(x*14.+t+s*9.)*h1(floor(x*3.)+s)+.1*sin(x*41.-t*2.),li=1.-smoothstep(.008,.03,abs(y-yy));float bl=step(.6,h1(floor(u.x/.42)*5.+floor(u.y/.3)*11.+s*4.));v=mix(v,li+.12*step(.94,fract(y*5.)),bl);}
 return c*mix(.13+v*1.15,.42,far);}
/* 母巢剖面（uBio.x 为 1）：断面上的岩层和菌肉、湿滑的菌体、枯死和变成淡红色。uBio.y 枯死的程度，uBio.z 消化室里淡红色组织占了几成 */
const vec3 SANDC=vec3(${GL('sand')}),SOILC=vec3(${GL('soil')}),CONCC=vec3(${GL('concrete')}),SCARC=vec3(${GL('scarlet')}),DARKC=vec3(${GL('fleshDark')}),PALEC=vec3(${GL('fleshPale')});
/* 每个格点的随机数查表：四个角放在一个像素的四个通道里，取两次就够。原来在这里现算八个哈希，全部展开后光编译就要五秒 */
float vn3(vec3 x){vec3 i=floor(x),f=x-i;f=f*f*(3.-2.*f);ivec3 q=ivec3(i)&63;vec4 k=mix(texelFetch(uNz,q,0),texelFetch(uNz,ivec3(q.xy,(q.z+1)&63),0),f.z);vec2 h=mix(k.xz,k.yw,f.x);return mix(h.x,h.y,f.y);}
vec3 strata(vec3 c,float far,float deep,float lev){float d=-c.y+step(.001,uBio.w)*420.+(vn3(c*vec3(.05,.03,.05))-.5)*7.+c.x*mix(.035,.32,step(.001,uBio.w)),g=vn3(c*.8),s=mix(vn3(c*3.7),.5,far),peb=smoothstep(.7,.74,vn3(c*1.7+3.));vec3 DUST=mix(SOILC,vec3(dot(SOILC,vec3(.33))),.3),e=mix(SANDC*.55,DUST*.85,smoothstep(.5,2.6,d));e=mix(e,CONCC*.5,peb*.6*smoothstep(3.,14.,d));
 float hill=step(.001,uBio.w),b=d*mix(.19,.105,hill)+.35*vn3(vec3(c.x*.09,d*.05,c.z*.09)),id=floor(b),f=fract(b),j=vn3(vec3(c.x*.5+id*7.,id,c.z*.5));vec3 r=mix(DUST,CONCC*.7,h1(id*3.1+.7))*(.42+.62*h1(id*7.3));r*=1.-.5*(1.-smoothstep(0.,.07,min(f,1.-f)));r*=1.-.25*pow(1.-abs(2.*j-1.),9.);if(hill>.5){/* 整座山是灰岩：层理淡，裂隙竖着走 */float v=vn3(vec3(c.x*.16+c.y*.05,c.y*.03,c.z*.16)),q=pow(1.-abs(2.*v-1.),14.);r=mix(r,CONCC*(.25+.15*h1(id*5.7)),.72)*(1.-.42*q*(1.-.6*far));}if(lev>.5){float u=vn3(c*.11),q=vn3(c*vec3(.33,.1,.33)+u*2.);r=mix(DUST*.5,mix(DUST*.45,CONCC*.34,.6),smoothstep(.1,.9,u*.6+q*.4))*(1.-.14*pow(1.-abs(2.*q-1.),6.));}return mix(e,r*mix(vec3(1.,.94,.84),vec3(.46,.44,.415),hill),smoothstep(9.,26.,d)*deep)*mix(.72+.4*g,.88+.16*g,hill)*mix(.82+.36*s,.9+.18*s,hill);}
vec3 bio(vec3 c,vec3 p){float l=dot(c,vec3(.5,.3,.2));if(uBio.z>0.&&(p.y<-92.||uBio.w>0.)){float t=uBio.w>0.?uBio.z:smoothstep(-.1,.1,uBio.z*1.36-.18-((p.x*.8+p.z*.6)/92.+.5)+(vn3(p*.13)-.5)*.4+(vn3(p*.7)-.5)*.1);c=mix(c,PALEC*clamp(.14+l*5.,0.,.95),t);}return mix(c,mix(SOILC*.22,CONCC*.62,clamp(l*4.2,0.,1.)),uBio.y*.93);}
vec3 meat(vec3 c,float far){float a0=vn3(c*.9),q=.7*far,a=mix(a0,mix(.5,vn3(c*vec3(.16,.07,.16)),.8),q),fib=mix(vn3(vec3(c.x*.55,c.y*2.6,c.z*.55)+a0*2.4),mix(.5,vn3(c*vec3(.45,.12,.45)+3.),.8),q),s=mix(vn3(c*4.3),.5,far),hole=smoothstep(.7,.8,vn3(c*1.35+7.));vec3 k=mix(DARKC*2.,mix(SCARC*.72,PALEC*.3,.16),.15+.85*fib)*(.7+.6*s);k=mix(k,PALEC*.34,.4*pow(1.-abs(2.*fib-1.),8.));k*=.6+.8*a;return mix(bio(k,c),DARKC*.35,hole*.8*(1.-q));}
vec3 lump(vec3 P,vec3 N,float h,float k){vec3 a=dFdx(P),b=dFdy(P),r=cross(b,N),q=cross(N,a);float d=dot(a,r);return normalize(abs(d)*N-sign(d)*(dFdx(h)*r+dFdy(h)*q)*k);}

#ifdef TUBE
${TUBE_HEAD}#endif
void main(){
#ifdef DOOR
  /* 地面上的楼梯口：只留视线穿过洞口看得到的部分，深度写成紧贴洞口这一侧，这样不用真的在地面上挖洞；同一条视线上仍按原来的远近分先后 */
  vec3 ray=vK-uEye;float hit=(uDoorY-uEye.y)/min(ray.y,-1e-4),ln=length(ray);vec2 at=uEye.xz+ray.xz*hit;if(hit>=1.||min(at.x-uDoor.x,at.y-uDoor.y)<0.||max(at.x-uDoor.z,at.y-uDoor.w)>0.)discard;gl_FragDepth=gl_FragCoord.z/(hit*(.994+.005*(1.-exp(-ln*(1.-hit)/6.))));
#endif
  float h=vK.y-uY,d=h<uH-.14?uD:uDup;
  if(uMode>.5&&uMode<1.5&&uKind<1.5){if(dot(vK.xz,uDir)>d||(uKind>.5&&h>uH-.14))discard;}
  if(uMode>.5&&vK.y>uTop)discard;

/*水*/
#ifdef TUBE
int tk=int(vF.y+.5);
#endif
  int m=int(vM+.5);if(!gl_FrontFacing&&int(vF.y+.5)==13)discard;if(!gl_FrontFacing&&uBio.x>.5&&uMode>.5&&(m==7||m==8||m==17)){vec3 rd=vP-uEye;float k=uMode<1.5?(uD-dot(uEye.xz,uDir))/dot(rd.xz,uDir):(uTop-uEye.y)/rd.y;vec3 c=uEye+rd*k;float far=smoothstep(.12,.4,length(fwidth(c)));vec3 q=m==17?meat(c,far):strata(c,far,float(m==7),float(uMode>1.5));gl_FragColor=vec4((q*uFill*mix(1.15,.62,smoothstep(0.,-150.,c.y))+q*.02)*uGain,1.);return;}
#ifndef GLASS
  if(!gl_FrontFacing&&m!=12&&m!=16){
#ifdef TOWER
  gl_FragColor=vec4(vec3(.05,.095,.17)*uGain*1.1,1.);return;
#endif
  float s=smoothstep(.35,.65,abs(fract((vK.x+vK.y+vK.z)*2.2)-.5)*2.);gl_FragColor=vec4(vec3(.05,.052,.056)*mix(.85,1.15,s)*uGain*(uMode<.5?.1:1.1*uGain-.1),1.);return;}
#endif
  h=vP.y-uY;if(uBox.z>0.)h=mod(h+.02,uBox.z)-.02;vec3 N=normalize(vN),V=normalize(uEye-vP),paint=vC.rgb*vC.rgb;
#ifdef GLASS
  N=faceforward(N,-V,N);
#endif
 float dist=length(uEye-vP);
  if(m==14){float c=texture(uSign,vU).r;if(c<.5)discard;}if(int(vF.y+.5)==18&&abs(vP.x)>598.)discard;
  vec2 uv=vU/uMet[m];if(m==17)uv=(abs(N.y)>max(abs(N.x),abs(N.z))?vP.xz:abs(N.x)>abs(N.z)?vP.zy:vP.xy)/1.7;if(uBio.x>.5&&(m==7||m==8))uv=(abs(N.y)>.55?vP.xz:vec2(vP.x*.8+vP.z*.7,vP.y))/(m==7?11.:6.);vec4 t=texture(uCol,vec3(uv,float(m))),q=texture(uDet,vec3(uv,float(m)));if(uBio.x>.5&&m==7&&abs(N.y)>.55){vec3 w=vec3(mat2(.8,.6,-.6,.8)*vP.xz/31.,7.);t=mix(t,texture(uCol,w),.6);q=mix(q,texture(uDet,w),.7);}vec3 n=bump(vP,N,uv,(q.xy-.502)*2.);float ro=q.z,cav=q.w,side=1.-smoothstep(.3,.6,abs(N.y));
#ifdef TOWER
  /* 新楼：地面和地砖打过蜡，木头上过漆，金属没有磨痕，不要旧混凝土的起伏和亮斑 */ if(m==15||m==3||m==10||m==5){n=normalize(mix(n,N,.72));ro=mix(m==10?.46:m==5?.36:.4,ro,.25);}
#endif
  if(m==0){vec2 s=seam(vU,vec2(1.8,2.6),.004);cav*=1.-.6*s.x;paint*=1.+.12*(s.y-s.x);}
  else if(m==3){vec2 s=seam(vU,vec2(.6),.0025);cav*=1.-.42*s.x;ro+=.35*s.x;}
  else if(m==15){vec2 s=seam(vU,vec2(3.6),.005);cav*=1.-.5*s.x;ro+=.3*s.x;}
  /* 木地板：错缝的长条板，每块深浅略有差别 */
  else if(m==10&&N.y>.9&&h<.1){float r=floor(vU.y/.15);vec2 u=vec2(vU.x+h1(r)*1.9,vU.y),s=seam(u-vec2(0.,0.),vec2(1.9,.15),.0016);float id=h1(r*7.+floor(u.x/1.9+.5)*13.);cav*=1.-.6*s.x;paint*=mix(.72,1.1,id)*(1.+.08*(s.y-s.x));ro=mix(ro,.42,.5)+.3*s.x;
#ifdef TOWER
  /* 地面上的新楼：木板是平整的漆面，不要树皮的起伏 */ n=normalize(mix(n,N,.86));ro=mix(.44,ro,.25)+.2*s.x;
#endif
  }
  if(int(vF.y+.5)==8&&vC.a<.02&&N.y>.7){vec2 w=vP.xz;float k=exp(-dist*.05);n=normalize(vec3((sin(w.x*2.3+w.y*1.1+uT*.9)+.6*sin(w.x*5.1-w.y*3.7-uT*1.3)+.4*sin(w.y*9.1+uT*1.7))*.012*k,1.,(sin(w.y*2.7-w.x*.9+uT*.8)+.6*sin(w.y*4.7+w.x*4.1+uT*1.1)+.4*sin(w.x*8.3-uT*1.5))*.012*k));ro=.04;cav=1.;if(uBio.x>.5){vec3 b=vec3(w*.5,uT*.04);float a=vn3(b)+.35*vn3(b*2.7);n=normalize(vec3(a-vn3(b+vec3(.12,0.,0.))-.35*vn3(b*2.7+vec3(.32,0.,0.)),.62,a-vn3(b+vec3(0.,.12,0.))-.35*vn3(b*2.7+vec3(0.,.32,0.))));ro=.2;}}
  bool wet=int(vF.y+.5)==8&&vC.a<.02&&N.y>.7;
  if(int(vF.y+.5)==9||int(vF.y+.5)==12||int(vF.y+.5)==17)paint*=.05; /* 灯灭着的窗和灯管是深色的 */
  bool outer=vF.x>127.;
  if(!outer&&(m==0||m==4)&&side>.5&&h<uH&&h>-.02){vec4 D=uDado;float f=fwidth(h);if(D.w>0.)paint=mix(paint,D.rgb*D.rgb*mix(.86,1.,smoothstep(0.,.04,abs(h-D.w+.05))),1.-smoothstep(D.w-f*.5,D.w+f*.5,h));paint=mix(paint,vec3(.045,.047,.05),(1.-smoothstep(.13-f*.5,.13+f*.5,h))*.85);}
  /* 荒废：地面积灰带泥，墙脚返潮、水渍往下淌，顶上有霉斑。只画在建筑材料上 */
  if(uRuin>0.&&!outer&&(m<=4||m==6||m==10||m==15)){vec3 p=vP;float px=length(fwidth(p)),fa=smoothstep(.02,.4,px),a=vn3(p*.19+3.),b=vn3(p*.83+a*2.),c=mix(vn3(p*4.7+b*2.),.5,fa),d=px<.09?mix(vn3(p*17.+c*3.),.5,smoothstep(.02,.09,px)):.5,e=px<.03?mix(vn3(p*61.),.5,smoothstep(.006,.03,px)):.5,g,k=c*.4+d*.35+e*.25,U=uRuin*mix(1.,.5,smoothstep(.05,.3,px)); /* 远看减轻，免得整层发黑 */
   if(N.y>.6){g=smoothstep(.3,.68,a*.34+b*.24+k*.42);float w=smoothstep(.6,.68,b*.55+a*.35+k*.1);paint=mix(paint*(.8+.2*d),mix(vec3(.075,.068,.055),vec3(.018,.017,.014),smoothstep(.3,.7,k*.6+b*.4)),(.18+.72*g)*U);ro=mix(mix(ro,.92,.3+.7*g),.22,w*.6);cav*=1.-.25*g*d;}
   else if(side>.5){float s=mix(vn3(vec3((p.x+p.z)*3.1,p.y*.22,(p.x-p.z)*3.1)),.5,smoothstep(.1,.6,px)),l=exp(-max(h,0.)*1.5);g=clamp(smoothstep(.5,.8,s*.8+k*.2)*(.3+.5*a)+l*(.2+.4*b+.4*k)+smoothstep(.55,.8,a*.7+k*.3)*.35,0.,1.);paint=mix(paint*(.86+.2*d),vec3(.05,.044,.033)*(.5+k),g*.8*U);ro=mix(ro,.85,g*.7);}
   else{g=smoothstep(.48,.72,a*.5+b*.25+k*.25);paint=mix(paint*(.86+.2*d),vec3(.05,.045,.035)*(.5+k),g*.7*U);}}
  vec3 base=t.rgb*paint;if(uBio.x>.5){float px=length(fwidth(vP)),far=smoothstep(.1,.35,px);if(m==17){vec3 p=vP,w=p*.4+vec3(vn3(p*.55),vn3(p*.55+9.),vn3(p*.55+17.))*1.1;float a=vn3(w),v1=pow(1.-abs(2.*a-1.),6.),b=vn3(p*2.1+a*2.),v2=pow(1.-abs(2.*vn3(w*3.3+7.)-1.),7.)*(1.-far),wet=smoothstep(.38,.72,vn3(p*.8+3.));
    float g=mix(vn3(p*6.5+b*3.),.5,far),e=mix(vn3(p*17.),.5,smoothstep(.02,.08,px));v1*=v1*(.55+.45*b);vec3 k=paint*.82*(.16+.42*a*a+.4*b*b+.22*g+.1*e);k=mix(k,k*.55,smoothstep(.55,.25,a)*.6);k=mix(k,k*1.35+paint*.05,v1*.5);k=mix(k,k*.6,v2*.3);base=bio(k,p)*(.5+.6*dot(t.rgb,vec3(.42)));n=lump(vP,n,(a*.5+v1*.22+b*.16+g*.05+e*.012-v2*.03)*mix(1.,1.7,uBio.y),1.-.6*far);ro=mix(mix(.6,.24,wet)+.12*(g-.5),.88,uBio.y);cav=mix(1.,cav,.6)*(.55+.45*smoothstep(.12,.5,a));}else if(m==7)base=strata(vP,far,1.,step(.6,N.y))*(.25+1.2*dot(t.rgb,vec3(.6))*dot(t.rgb,vec3(.6)))*mix(.62,.5,smoothstep(.5,.9,N.y))*mix(1.,.55,smoothstep(0.,-90.,vP.y));}
  float ao=vA*cav,sa=ssao();vec3 alb=base;float metal=m==5?.78:0.,ph=vF.z/255.+vF.w*7.;
#ifdef TUBE
  ${TUBE_WALL}#endif
  vec3 A,D;vol(vP+N*uCell.x*.85,A,D);float dl=length(D);vec3 L=D/max(dl,1e-3),E;dl=min(1.,dl);
  /* 地面用高精度的地面图，灯具照出的家具影子在这里；其余用光照体 */
  vec2 fq=(vP.xz-uRect.xy)*uRect.zw;float nl=dot(n,L);vec3 amb=A*(1.-dl)*.33*sa;E=amb+A*dl*max(0.,nl*.92+.08)*mix(1.,sa,.35);
  if(N.y>.6&&h<.12&&h>-.1){vec3 e=texture(uMap,fq).rgb;E=e*e*${EMAX.toFixed(1)}*mix(1.,sa,.7)*clamp(1.+(nl-dot(N,L))*1.4,.4,1.6);}
  #ifdef DOOR
  /* 从洞口落下来的天光，越往下越弱 */{vec3 up=vec3((uDoor.x+uDoor.z)*.5,uDoorY,(uDoor.y+uDoor.w)*.5)-vP;float q=dot(up,up);E+=uFill*.55*min(1.,(uDoor.z-uDoor.x)*(uDoor.w-uDoor.y)/(3.14*q+12.))*(.35+.65*max(0.,dot(n,up)/sqrt(q)));}
  #endif
  float on=uOn;if(outer&&side>.5)on*=.015; /* 外皮贴着土，室内的灯照不到 */if(uBox.z>0.)on*=mix(.03,1.,lampOn(vP,true));E*=on*ao;
#ifdef TUBE
  ${TUBE_LIGHT}#endif
  vec3 S=vec3(0.);if(uSky.w>0.&&!outer){S=(uCity.w>0.?cityE(vP,n):skyE(vP,n,h))*ao*uSky.w;E+=S;if(wet&&uBio.x>.5)S*=uMode<.5?.06:.4;}
  #ifdef TOWER
  /* 玻璃幕墙进来的天光：靠窗亮，往里渐暗；太阳照得到的地方是一片直射光。uWin 是 [平面形状：1 椭圆 0 矩形, 半径, 开窗多少, 层高] */
  if(uWin.z>0.&&!outer){vec2 q=fq*2.-1.,dr=uSun.xz*uRect.zw*2.,o=normalize(vP.xz-(uRect.xy+.5/uRect.zw)+1e-3);float edge=(1.-(uWin.x>.5?length(q):max(abs(q.x),abs(q.y))))*uWin.y,k=.2+.6*exp(-max(edge,0.)/(2.+uWin.w*1.7));E+=uFill*uWin.z*k*(.45+.35*max(0.,n.y)+.4*max(0.,dot(n.xz,o)))*ao*sa;
   if(uSun.y>.04){float t;if(uWin.x>.5){float A0=dot(dr,dr),B0=dot(q,dr),C0=dot(q,q)-1.;t=(-B0+sqrt(max(0.,B0*B0-A0*C0)))/max(A0,1e-9);}else{vec2 sg=sign(dr+1e-9),e=(sg-q)/(abs(dr)+1e-6)*sg;/* 太阳正对着墙时 dr 有一个分量是 0，符号要用同一个 */t=min(e.x,e.y);}
    float top=h+max(t,0.)*uSun.y,w=.08+uSun.y*.6;E+=uFill*uWin.z*1.7*max(0.,dot(n,uSun))*(1.-smoothstep(uWin.w-w,uWin.w+.02,top))*ao*mix(1.,sa,.6);}}
  #endif
  float nv=max(.02,dot(n,V)),fr=pow(max(0.,1.-nv),5.),gl=1.-ro;vec3 F=mix(vec3(.04),alb,metal);F+=(max(vec3(gl*gl),F)-F)*fr;vec3 R=reflect(-V,normalize(mix(N,n,m==3||m==15?.14:.5))),A2,D2;float rl=mix(1.6,.6,ro);if(wet){vec3 b0=vec3(uRect.x,uBox.x,uRect.y),b1=b0+vec3(1./uRect.z,1./uBox.y,1./uRect.w),q=mix((b0-vP)/min(R,vec3(-1e-4)),(b1-vP)/max(R,vec3(1e-4)),step(vec3(0.),R));rl=clamp(min(q.x,min(q.y,q.z))-.4,.3,14.);}vol(vP+N*uCell.x+R*rl,A2,D2);if(wet){A2*=.3;alb*=.3;}
  vec3 Hv=normalize(L+V);float a=max(ro*ro,.05);a=sqrt(a*a+.012);vec3 spec=F*A*dl*max(0.,nl)*ggx(max(0.,dot(n,Hv)),a)*.55/max(.25,mix(nv,1.,a));spec=min(spec,vec3(6.));
  /* 抬头方向落在天花板上，查那里有没有灯罩：光滑地面的倒影 */
  float lamp=0.;if(R.y>.08&&h<uH-.4){vec2 c=vP.xz+R.xz/R.y*(uH-h);float g=length(c-vP.xz);vec2 k=(c-uRect.xy)*uRect.zw;if(min(k.x,k.y)>.002&&max(k.x,k.y)<.998){vec2 fw=max(abs(dFdx(c)),abs(dFdy(c)))*uRect.zw*vec2(textureSize(uMap,0));lamp=textureLod(uMap,k,clamp(max(ro*7.-.5,log2(max(max(fw.x,fw.y),1.))),0.,6.)).a*exp(-g*.09)*(1.-smoothstep(.75,1.,ro));}}
  vec3 env=A2*(.3+.18*dot(R,D2))*on*ao*sa,warm=normalize(A+.02)*1.732;
#ifdef TUBE
  ${TUBE_ENV}#endif
  vec3 c=alb*E*(1.-metal)+spec*on*ao+F*(env+S*.45+warm*lamp*on*mix(8.,2.,smoothstep(.2,.7,ro)));
  if(uBio.x>.5&&m==17&&!outer){vec3 Hs=normalize(uSun+V);c+=(uFill*uSkyC.w*max(0.,dot(n,uSun))*min(ggx(max(0.,dot(n,Hs)),a),9.)*.016+uSkyC.rgb*smoothstep(.1,.95,R.y)*fr*gl*.22+uSkyC.rgb*pow(max(0.,R.y),7.)*gl*gl*.05)*ao*sa*uSky.w;}
  if(outer)c+=alb*uFill*(.5+.6*max(0.,n.y)+.5*max(0.,dot(n,uSun)))*mix(1.,.16,smoothstep(0.,-60.,vP.y));
  if(int(vF.y+.5)==10){float w=dot(n,V)*4.+dot(n,vec3(.7,.4,.5))*2.+ph*2.;c*=.72+.3*(.5+.5*cos(6.2832*(w*.35+vec3(0.,.33,.67))));c+=(.5+.5*cos(6.2832*(w*.5+vec3(.1,.4,.75))))*fr*E*.35;}
  /* 自发光和动画 */
  float e=vC.a*2.6*max(.12,uOn);vec3 g=vC.rgb*vC.rgb;if(vC.a>.01){int k=int(vF.y+.5);
    if(m==11&&vC.a>.35&&vC.a<.6)g=screen(vU,ph,g,uT);
    if(k==1)e*=.12+.88*smoothstep(.1,.25,sin(uT*1.9+ph*40.)*.5+.5);else if(k==2)e*=step(.42,h1(floor(uT*(3.+4.*h1(ph))+ph*50.)+ph*9.))*.95+.05;else if(k==3)e*=.82+.18*sin(uT*1.4+ph*6.28)+.05*sin(uT*7.);else if(k==5)e*=.78+.22*sin(uT*3.1+ph*20.+vP.y*3.)*sin(uT*5.3+vP.x*4.);else if(k==7)e*=.4+1.2*smoothstep(.92,1.,sin(vP.y*3.-uT*2.+ph*6.28)*.5+.5);else if(k==12){e=max(.12,uOn);g=inside(vP,N,-V,cityE(vP+N*.4,N)*uSky.w);if(uCity.w>2.5)g+=uSkyC.rgb*uSky.w*(.045+.62*fr)*mix(.25,1.,smoothstep(-.2,.6,R.y))/e;}else if(k==17){e=1.2*uSky.w;g=screenSky(vP);}else if(k==9)e*=.02+.98*lampOn(vP,false);
#ifdef TUBE
    ${TUBE_GLOW}
#endif
    else if(k==11)e*=step(.45,h1(floor(uT*17.)+ph*91.))*(.5+.5*h1(floor(uT*29.)+ph*37.))*step(.3,h1(floor(uT*.31+ph*7.)+ph*13.));else if(k==13)e*=(.3+.75*pow(abs(dot(N,V)),1.4))*(.5+.5*smoothstep(0.,4.5,vU.y))*(.92+.1*sin(uT*.8+vP.x*5.+vP.y*3.)*sin(uT*.5+vP.y*4.-vP.z*4.));else if(k==8)e*=.7+.5*sin(vU.y*9.-uT*4.+ph*6.28)*sin(vU.x*7.+uT);}
  #ifdef GLASS
#ifdef TUBE
  ${TUBE_MIST}#endif
  /* 玻璃：正看几乎透明，斜看映出室内；全息影像只加亮，带细扫描线 */float holo=step(.01,vC.a),fg=.04+.96*pow(max(0.,1.-max(.02,abs(dot(N,V)))),5.);vec3 r=(A2*(.34+.16*dot(R,D2))+uFill*uSkyC.w*.02)*on*fg*2.2+spec*.6*on;gl_FragColor=mix(vec4((r+base*E*.25)*uGain,clamp(.05+.55*fg,0.,.7)),vec4(g*e*uGain*(int(vF.y+.5)==6?holoUI(vU,ph,uT)*1.5:int(vF.y+.5)==14?holoGlobe(vU,uT):1.)*(.8+.2*sin(vP.y*180.+uT*2.)*(1.-smoothstep(.002,.012,fwidth(vP.y)))),holo>.5&&int(vF.y+.5)==6?.2:.06),holo);return;
  #endif
  c+=g*e;/* 城里的空气有水汽，几百米外发蓝，越往下越暗。剖开从外面看时淡得多 */if(uCity.w>2.5&&!outer){float d=max(0.,uCity.x-vP.y);c=mix(c,uSkyC.rgb*uSky.w*mix(vec3(.09,.13,.18),vec3(.3,.36,.42),exp(-d/230.)),(int(vF.y+.5)==17?.35:1.)*(1.-exp(-dist*(uMode>.5?.00005:.00085))));}
#ifdef TUBE
  ${TUBE_FOG}#endif
  /* 山里的红雾：剖开时只算剖面后面的那一段，越往坑底越浓，慢慢往上飘 */if(uBio.w>0.&&!outer){/* 远看整座山时，洞里要比剖面亮，才看得见 */c*=mix(1.,2.9,smoothstep(45.,300.,dist));float d=dist;vec3 Q=uEye;if(uMode>.5&&uEye.z>0.){float k=clamp(uEye.z/max(uEye.z-vP.z,1.),0.,1.);Q=mix(uEye,vP,k);d*=1.-k;}vec3 M=mix(Q,vP,.6);float pit=smoothstep(-64.,-168.,M.y),n=vn3(M*.045+vec3(uT*.05,-uT*.11,0.))+.5*vn3(M*.12-vec3(0.,uT*.2,uT*.04));c=mix(c,mix(vec3(.17,.085,.075),vec3(.062,.0085,.0062),uBio.w)*(.5+.8*pit),(1.-exp(-d*uBio.w*(.0022+.0105*pit)*(.25+1.*n)))*.84);}
  gl_FragColor=vec4(c*uGain,1.);}`;
/** 洋流管道的水面和剖面：共用前半段（取光、噪声），后面换成 TUBE_CUT。放在名字以“水”结尾的分区里 */
const FRAGW = FRAG.slice(0, FRAG.indexOf('/*水*/')) + `int tk=int(vF.y+.5);${TUBE_CUT}}`;
const lamps = (): THREE.DataTexture => { const t = new THREE.DataTexture(lampTable(), 256, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };

/** 噪声表：64³ 个格点的随机数，每个像素存 (x, y)、(x+1, y)、(x, y+1)、(x+1, y+1) 四个 */
const grain = () => { const N = 64, v = new Uint8Array(N ** 3), d = new Uint8Array(N ** 3 * 4); let h = 20240607; for (let i = 0; i < v.length; i++) { h = Math.imul(h ^ h >>> 15, 2246822519) + 1640531527 | 0; v[i] = (h ^ h >>> 13) >>> 24; } for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (z * N + y) * N, u = (z * N + (y + 1) % N) * N, x1 = (x + 1) % N; d.set([v[o + x], v[o + x1], v[u + x], v[u + x1]], (o + x) * 4); } const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGBAFormat; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
/** 贴图数组和印刷字，各避难所共用 */
let shared: { u: Record<string, { value: any }>; load(w: World): void } | undefined;
const tex = () => shared ??= (() => {
  const blank = (srgb: boolean) => { const t = new THREE.DataArrayTexture(new Uint8Array(4 * LAYERS).fill(srgb ? 200 : 128), 1, 1, LAYERS); t.needsUpdate = true; return t; }, u: Record<string, { value: any }> = { uCol: { value: blank(true) }, uDet: { value: blank(false) }, uMet: { value: SRC.map(s => s.metres) }, uSign: { value: new THREE.Texture() }, uNz: { value: grain() } }; let on = false;
  return { u, load(w) { if (on) return; on = true; void (async () => { const files: Record<string, ArrayBuffer> = {}; await Promise.all(FILES.map(async f => { files[f] = (await w.assets.bytes(`assets/tex/${f}.webp`)).slice(0); })); const r = await w.jobs.run<{ colour: Uint8Array; detail: Uint8Array; sign: Uint8Array; size: number }>('vault:tex', { files }, { priority: 30, transfer: Object.values(files) });
    for (const [k, d, srgb] of [['uCol', r.colour, true], ['uDet', r.detail, false]] as const) w.jobs.upload(() => { const t = new THREE.DataArrayTexture(d as any, r.size, r.size, LAYERS); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.onUpdate = () => { (t.image as any).data = null; t.onUpdate = null; }; w.renderer.initTexture(t); u[k].value.dispose(); u[k].value = t; }); w.jobs.upload(() => { const t = new THREE.DataTexture(r.sign as any, SIGN, SIGN_H, THREE.RedFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; u.uSign.value = t; }); })().catch(e => { on = false; console.error('避难所贴图加载失败', e); }); } };
})();

interface Item { key: string; zone: string; lod: number; when?: [number, number]; base: number; n: number; far: [number, number][]; /** 这一帧画索引的哪一段 */ from: number; len: number; size: number; count: number; centre: THREE.Vector3; radius: number; mesh: THREE.Mesh; level: number; /** 楼梯口附近的：平时的材质和透过洞口画的材质 */ door?: [THREE.ShaderMaterial, THREE.ShaderMaterial] }
/** 剖面要用的几种着色器先在后台编译好，第一次打开就不用等。材质留着不放，放掉的话编译结果也跟着没了 */
let primed: THREE.Group | undefined;
export function prime(w: World) {
  if (primed) return; primed = new THREE.Group(); const g = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['nor', 4], ['uv', 2], ['col', 4], ['ext', 4]] as const) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(k * 3), k));
  for (const tower of [true, false]) for (const [inst, glass] of [[0, 0], [1, 0], [0, 1]]) { const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: { ...(glass && { GLASS: 1 }), ...(tower && { TOWER: 1 }) }, ...(glass && { transparent: true, depthWrite: false }), side: THREE.DoubleSide }); primed.add(inst ? new THREE.InstancedMesh(g, m, 1) : new THREE.Mesh(g, m)); }
  return w.warm(primed);
}
export class Shelter {
  mode: Mode = 'off'; ready = 0; /** 预览工具用：只生成这几层 */ only?: number[]; site!: SiteFrame; cx = 0; cz = 0; base = 0; /** 只留说明，几何数据已经在显存里 */ readonly chunks: Item[] = []; info = { 三角: 0, 画出三角: 0, 绘制: 0, 生成毫秒: 0, 显存兆: 0 };
  /** 相对避难所中心的镜头位置 */ readonly eye = new THREE.Vector3(1e9, 1e9, 1e9); inside = 0;
  private group = new THREE.Group(); private mount?: Mount; private shade?: Mount; private solids: THREE.Mesh[] = []; /** 正在画楼梯口 */ private peek = false; private mats = new Map<string, THREE.ShaderMaterial>(); private state: 'idle' | 'busy' | 'done' = 'idle'; private geos = new Map<string, THREE.BufferGeometry>(); private texs: THREE.Texture[] = []; private run = 0;
  private pit?: Pit; private box = [0, 0, 0, 0, 0, 0]; private sent = [1e9, 0, 0, 0, 0, 0]; private open = 0; private wide = [0, 0, 0, 0]; private dir = new THREE.Vector2(0, 1); /** 单看高舱时剖切面在镜头方向上的位置；没有剖就是 undefined */ private bay?: number; /** 这一点是不是在被剖掉的那一半 */ gone(x: number, z: number) { return this.bay !== undefined && x * this.dir.x + z * this.dir.y > this.bay + 1; } private U: Record<string, { value: any }>; private LU: Record<string, { value: any }>[]; private RU: Record<string, { value: any }>[]; /** 每个区域每种状态的光照图，和现在用着的是第几种 */ private maps: (Record<string, any> | undefined)[][] = []; private lit: number[] = [];
  /** 比 404 号大几倍 */ readonly big: number; /** 放在图鉴展台上：没有地球，也不用挖坑，见 gallery/hall.ts */ private readonly flat?: SiteFrame;
  constructor(private w: World, readonly spec: Spec = S404) {
    this.big = spec.big ?? 1; this.flat = (w as World & { flat?: SiteFrame }).flat;
    const blank = new THREE.DataTexture(new Uint8Array([20, 20, 20, 0]), 1, 1), b0 = new THREE.Data3DTexture(new Uint8Array([20, 20, 20, 255]), 1, 1, 1), b1 = new THREE.Data3DTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, 1); blank.needsUpdate = b0.needsUpdate = b1.needsUpdate = true;
    this.U = { ...tex().u, uEye: { value: this.eye }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uFill: { value: new THREE.Vector3() }, uGain: { value: 1 }, uT: { value: 0 }, uRuin: { value: 0 }, uBio: { value: new THREE.Vector4(spec.bio ? 1 : 0, 0, 0, 0) }, uTop: { value: 1e5 }, uTube: { value: new THREE.Vector4(0, 8, 1700, 1) }, ...(spec.tube && { uTubeL: { value: lamps() } }), uMode: { value: 0 }, uDir: { value: this.dir }, tAO: EU.tAO, uAoM: EU.uAoM, uAoOn: this.flat ? { value: 0 } : EU.uAoOn };
    this.LU = spec.levels.map(l => ({ uY: { value: l.y }, uH: { value: l.rise ?? l.h }, uD: { value: WALK }, uDup: { value: WALK }, uOn: { value: 1 }, uLit: { value: 1 }, uSky: { value: new THREE.Vector4(l.sky?.y ?? 0, l.sky?.r ?? 1, l.sky?.ri ?? 1e4, l.sky ? 1 : 0) }, uSkyL: { value: new THREE.Vector3(...(l.city?.canyon?.at ?? l.sky?.lamp ?? [0, 0, 0])) }, uCity: { value: new THREE.Vector4(l.city?.roof ?? 0, l.city?.canyon?.sun ?? l.city?.drop ?? 0, l.city?.canyon?.strip ?? l.city?.top ?? 0, l.city ? l.city.canyon ? 3 : l.city.inner ? 2 : 1 : 0) }, uCityB: { value: new THREE.Vector4(l.city?.pitch ?? 1, l.city?.half ?? 0, l.city?.rc ?? 0, l.city?.fh ?? 1) }, uSkyC: { value: new THREE.Vector4(...(l.sky?.c ?? [0, 0, 0]), l.sky && !l.sky.c ? 3.4 : 0) }, uDado: { value: new THREE.Vector4(...(l.dado ?? [.8, .83, .83, 0])) } }));
    this.RU = spec.regions.map(r => { const y = spec.levels[r.level - 1].y + (r.y ?? 0); return { uRect: { value: new THREE.Vector4(r.x0, r.z0, 1 / r.w, 1 / r.d) }, uBox: { value: new THREE.Vector4(y, 1 / r.h, r.rep ? r.h : 0, r.loop ? 1 : 0) }, uCell: { value: new THREE.Vector2(.5, .5) }, uMap: { value: blank }, uV0: { value: b0 }, uV1: { value: b1 }, uWin: { value: new THREE.Vector4(r.win?.[0] ?? 0, Math.min(r.w, r.d) / 2, r.win?.[1] ?? 0, (r.win?.[2] ?? r.h) - .4) } }; }); this.locate();
  }
  private mat(level: number, region: number, zone: string, inst: boolean, door = false, glass = false) { const s = this.spec, d = s.door, kind = s.core.includes(zone) ? 2 : s.open.includes(zone) ? 1 : 0, key = `${level}|${region}|${kind}|${+inst}|${+door}|${+glass}|${+(!!s.tube && zone.endsWith('水'))}`; let m = this.mats.get(key); if (!m) this.mats.set(key, m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: s.tube && zone.endsWith('水') ? FRAGW : FRAG, uniforms: { ...this.U, ...this.LU[level - 1], ...this.RU[region], uKind: { value: kind }, ...(door && d && { uDoor: { value: new THREE.Vector4(...d.rect) }, uDoorY: { value: d.y } }) }, defines: { ...(door && { DOOR: 1 }), ...(glass && { GLASS: 1 }), ...(s.tower && { TOWER: 1 }), ...(s.tube && { TUBE: 1 }) }, ...(glass && { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), side: THREE.DoubleSide })); return m; }
  /** 位置一律取自坐标表 */
  locate() { if (this.flat) { this.site = this.flat; this.cx = this.cz = this.base = 0; return; } const s = this.spec, ch = s.when ?? this.w.chapter, p = anchorAt(s.anchor, ch) ?? spot(s.anchor, ch), a = p && s.at ? { site: s.at.key ? site(s.at.key) : p.site, x: s.at.x, z: s.at.z } : p; if (!a) return; const on = s.turn !== undefined; this.site = on ? site(`turn:${a.site.key}|${a.x}|${a.z}|${s.turn}`) : a.site; this.cx = (on ? 0 : a.x) - s.entry[0]; this.cz = (on ? 0 : a.z) - s.entry[1]; this.base = this.w.groundAt(a.site.key, ...(s.at?.ground ?? [a.x, a.z] as [number, number]), s.soil); this.mount?.move(this.cx, this.base, this.cz); }
  load() {
    if (this.state !== 'idle' || !this.site) return; this.state = 'busy'; const { w, spec: s } = this, t0 = performance.now(), run = ++this.run; this.mount = w.mount(this.group, this.site.key, this.cx, this.base, this.cz, { radius: s.span ? 1000 + Math.max(...s.span.map(Math.abs)) : 900 * this.big, castShadow: false, cut: false }); this.group.userData.id = s.anchor; this.makeShade(); if (!s.tower && !this.flat) this.pit ??= new Pit(w, this.site.key, this.cx, this.base, this.cz, s); tex().load(w);
    const ls = s.levels.filter(l => !this.only || this.only.includes(l.k)); let left = ls.length; for (const l of ls) w.jobs.run<{ chunks: Chunk[]; baked: Baked[] }>('vault:build', { id: s.id, level: l.k }, { priority: () => this.mode === 'off' ? -20 - l.k : 1040 - l.k + (this.mode === l.k ? 100 : 0), few: !this.flat /* 图鉴打开时地图停着，所有线程都来做 */ /* 只是路过时等楼房都好了再做；点开以后排到最前，正在看的那层第一个做 */ }).then(({ chunks: cs, baked }) => { if (run !== this.run) return; let q = 0; const lamps: Promise<void>[] = [], late: Promise<void>[] = [], ok = () => run === this.run; lits(l).forEach((_, p) => s.regions.forEach((r, i) => { if (r.level === l.k) lamps.push(this.light(i, p, baked[q++])); }));
      return Promise.all(lamps).then(() => { if (!ok()) return; for (const c of cs) w.jobs.upload(() => { if (ok()) late.push(this.add(c, l)); }, 20 - c.lod); w.jobs.upload(() => { void Promise.all(late).then(() => { if (!ok()) return; this.ready++; if (!--left) { this.state = 'done'; this.info.生成毫秒 = Math.round(performance.now() - t0); } }); }, 10); });
    }).catch(e => console.error(`${s.id} 第 ${l.k} 层生成失败`, e));
  }
  /** 离得很远时把几何和光照图都还给显存 */
  unload() { if (this.state === 'idle') return; this.run++; this.stop.abort(); this.stop = new AbortController(); this.state = 'idle'; this.ready = 0; this.heal(); this.sent[0] = 1e9; this.box = [0, 0, 0, 0, 0, 0]; this.pit?.dispose(); this.pit = undefined; this.mount?.dispose(); this.shade?.dispose(); this.mount = this.shade = undefined; for (const o of this.solids) o.geometry.dispose(); this.solids = []; for (const c of this.chunks) { this.group.remove(c.mesh); (c.mesh as THREE.InstancedMesh).dispose?.(); } this.chunks.length = 0; for (const g of this.geos.values()) g.dispose(); this.geos.clear(); for (const t of this.texs) t.dispose(); this.texs = []; this.maps = []; this.lit = []; for (const m of this.mats.values()) m.dispose(); this.mats.clear(); this.info = { 三角: 0, 画出三角: 0, 绘制: 0, 生成毫秒: 0, 显存兆: 0 }; }
  /** 取消还没传完的几何和贴图 */ private stop = new AbortController();
  /** 一个区域在一种状态下的光照图。一层有 10–25 MB，分几帧传；传完这一层的几何才开始画，免得先黑一下 */
  private light(i: number, state: number, b: Baked) {
    const u: Record<string, any> = {}, r = this.spec.regions[i], list: THREE.Texture[] = [], drop = (t: THREE.Texture) => { t.needsUpdate = true; t.onUpdate = () => { (t.image as any).data = null; t.onUpdate = null; }; this.texs.push(t); list.push(t); }; const m = new THREE.DataTexture(b.map as any, b.mw, b.mh); m.minFilter = THREE.LinearMipmapLinearFilter; m.magFilter = THREE.LinearFilter; m.generateMipmaps = true; m.anisotropy = 4; drop(m); u.uMap = m; this.info.显存兆 += (b.map.length * 1.33 + b.v0.length * 2) / 1048576;
    for (const [k, d] of [['uV0', b.v0], ['uV1', b.v1]] as const) { const t = new THREE.Data3DTexture(d as any, b.vx, b.vy, b.vz); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; if (r.loop) t.wrapR = THREE.RepeatWrapping; drop(t); u[k] = t; } return this.w.send(list, this.stop.signal).then(ok => { if (!ok) return; this.RU[i].uCell.value.set(r.w / b.vx, r.h / b.vy); (this.maps[i] ??= [])[state] = u; this.lit[i] = -1; });
  }
  /** 投影用的外壳：模型有上百万个面，每级阴影都画一遍太贵，用几个圆柱和长方体代替。它们不在任何图层里，主画面不画；引擎给投影物体打开阴影图层后，只在阴影里出现 */
  private makeShade() {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    for (const s of this.spec.solids) { const h = s.y1 - s.y0, y = (s.y0 + s.y1) / 2, q = s.c ? new THREE.CylinderGeometry(s.c[2], s.c[2], h, 40).translate(s.c[0], y, s.c[1]) : new THREE.BoxGeometry(s.b![2] - s.b![0], h, s.b![3] - s.b![1]).translate((s.b![0] + s.b![2]) / 2, y, (s.b![1] + s.b![3]) / 2), o = new THREE.Mesh(q, m); o.matrixAutoUpdate = false; o.raycast = () => {}; o.layers.disableAll(); g.add(o); this.solids.push(o); } this.shade = this.w.mount(g, this.site.key, this.cx, this.base, this.cz, { radius: 215 * this.big, cut: false }); this.shade.visible = false;
  }
  private async add(c: Chunk, l: Level) {
    let sent: Promise<boolean> | undefined; const parts = c.key.split('|'), full = parts[1], zone = c.inst ? full.split('@')[1] ?? full : full, y = l.y, gk = c.same ? `=${c.same}` : c.inst ? `${l.k}|${full.split('@')[0]}|${c.lod}|${c.when ?? ''}|${+!!c.glass}` : ''; let g = gk ? this.geos.get(gk) : undefined;
    if (!g) { g = new THREE.BufferGeometry(); const G = g, at = (n: string, a: THREE.TypedArray, s: number, z = false) => G.setAttribute(n, new THREE.BufferAttribute(a, s, z)); if (!c.inst) for (let i = 1; i < c.pos.length; i += 3) c.pos[i] += y; at('position', c.pos, 3); at('nor', c.nor, 4); at('uv', c.uv, 2); at('col', c.col, 4, true); at('ext', c.ext, 4); g.setIndex(new THREE.BufferAttribute(c.idx, 1)); g.setDrawRange(0, c.base); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.centre[0], c.centre[1] + (c.inst ? 0 : y), c.centre[2]), c.radius); this.info.显存兆 += (c.pos.length / 3 * 32 + c.idx.length * 4) / 1048576;
      const drop = function (this: THREE.BufferAttribute) { (this as any).array = new (this.array.constructor as any)(0); }; for (const a of [...Object.values(g.attributes), g.index!]) (a as THREE.BufferAttribute).onUpload(drop); (g as any).total = [c.base, c.idx.length - c.far.reduce((n, e) => n + e[0], 0), c.far]; this.geos.set(gk || c.key + l.k, g); if (c.pos.byteLength + c.nor.byteLength + c.uv.byteLength + c.col.byteLength + c.ext.byteLength + c.idx.byteLength > 1048576) sent = this.w.send([g], this.stop.signal); else this.w.prime(g); } // 立刻传到显存，不在内存里留副本；超过 1 MB 的分几帧传
    const [base, n, far] = (g as any).total as [number, number, Item['far']], centre = new THREE.Vector3(c.centre[0], c.centre[1] + y, c.centre[2]), region = this.spec.regions.findIndex((r, i) => r.level === l.k && this.spec.regions.slice(0, i).filter(q => q.level === l.k).length === c.region), mat = this.mat(l.k, region, zone, !!c.inst, false, !!c.glass), count = c.inst ? c.inst.length / 16 : 1; let mesh: THREE.Mesh;
    if (c.inst) { for (let i = 13; i < c.inst.length; i += 16) c.inst[i] += y; const o = new THREE.InstancedMesh(g, mat, 0); o.instanceMatrix = new THREE.InstancedBufferAttribute(c.inst, 16); o.count = count; o.boundingSphere = new THREE.Sphere(centre, c.radius); mesh = o; } else mesh = new THREE.Mesh(g, mat);
    mesh.matrixAutoUpdate = false; mesh.raycast = () => {}; mesh.visible = false; if (sent && !await sent) return; this.group.add(mesh); const it: Item = { key: c.key, zone, lod: c.lod, when: c.when, base, n, far, from: 0, len: base, size: c.size, count, centre, radius: c.radius, mesh, level: l.k }; const D = this.spec.door; if (D?.level === l.k) { const [x, z] = [(D.rect[0] + D.rect[2]) / 2, (D.rect[1] + D.rect[3]) / 2]; if (!c.glass && Math.hypot(centre.x - x, centre.z - z) < c.radius + 13) it.door = [mat, this.mat(l.k, region, zone, !!c.inst, true)]; } if (this.peek && it.door) mesh.material = it.door[1]; this.chunks.push(it); const G = g; mesh.onBeforeRender = () => G.setDrawRange(it.from, it.len); /* 几块实例共用一份几何，画之前才定画哪一段 */ this.info.三角 += n / 3 * count;
  }
  set(m: Mode) { if (m !== 'off') this.load(); this.mode = m; }
  /** 展台上换楼：不看的那座整个藏起来 */ show(on: boolean) { if (!on) this.mode = 'off'; this.group.parent && (this.group.visible = on); }
  /** 切口只有一个，谁开的谁关：从一栋楼直接切到另一栋时，前一栋收起来不能把后一栋的切口也关掉 */
  private static cutter?: Shelter;
  private carve(c: Cut) { Shelter.cutter = this; this.w.setCut(c); }
  private heal() { if (Shelter.cutter !== this) return; Shelter.cutter = undefined; this.w.setCut(undefined); }
  /** 阶梯剖面里某一层右侧边缘的位置，放楼层名 */
  edge(k: number): [number, number, number] { const T = this.spec.tower, own = this.spec.label?.[k]; if (T && own) return [own[0], own[2] ?? this.spec.levels[k - 1].y + 1.6, own[1]]; if (T) { const l = this.spec.levels[k - 1], q = this.dir.y < 0 ? -1 : 1; if (this.flat && !T.apart) { /* 展台上按这一层真正的边来标 */ const R = this.spec.regions.filter(r => r.level === k), x = q > 0 ? Math.max(...R.map(r => r.x0 + r.w)) : Math.min(...R.map(r => r.x0)), z0 = Math.min(...R.map(r => r.z0)), z1 = Math.max(...R.map(r => r.z0 + r.d)); return [x, l.y + l.h / 2, Math.max(z0, Math.min(z1, this.spec.step[k - 1] ?? T.cut))]; } return [q * (l.r + 6), l.y + l.h / 2, this.spec.step[k - 1] ?? T.cut]; } const g = this.spec.label?.[k]; if (g) return [g[0], this.spec.levels[k - 1].y + 1.6, g[1]]; const l = this.spec.levels[k - 1], d = (this.spec.step[k - 1] ?? 0) - 4, r = Math.sqrt(Math.max(0, l.r * l.r - d * d)) * .86, { x, y } = this.dir; return [x * d + y * r, l.y + 1.6, y * d - x * r]; }
  /** flyTo 的 y 相对目标点的地面，这里把相对入口地面的高度换算过去 */
  lift(y: number, x: number, z: number) { return y + this.base - this.w.groundAt(this.site.key, x, z); }
  /** 当前模式的取景：供界面飞过去。side 见 spec.ts 的 aimed */
  frame(side = 0): { siteKey: string; x: number; z: number; y: number; distance: number; tilt: number; heading: number } { const f = this.spec.tower ? stand(this.spec, typeof this.mode === 'number' ? this.mode : 0, side, this.w.camera.fovY, this.w.camera.viewW / this.w.camera.viewH) : around(this.spec, typeof this.mode === 'number' ? this.mode : 0, side, this.w.camera.fovY, (x, z) => this.w.groundAt(this.site.key, this.cx + x, this.cz + z, this.spec.soil) - this.base), x = this.cx + f.x, z = this.cz + f.z; return { siteKey: this.site.key, x, z, y: this.lift(f.y, x, z), distance: f.d, tilt: f.tilt, /* 取景按局部坐标算，镜头的朝向按正北算 */ heading: f.heading + (this.spec.turn ?? 0) * 180 / Math.PI }; }
  /** 只更新镜头位置，返回到避难所的距离 */
  look() { if (!this.site || this.w.chapter < (this.spec.since ?? -1e9)) return 1e9; const { eye, w } = this, p = this.site.toLocal(w.camera.pos as any); eye.set(p[0] - this.cx, p[1] - this.base, p[2] - this.cz); if (Number.isNaN(eye.x)) eye.set(1e9, 1e9, 1e9); const T = this.spec.tower; return T ? Math.hypot(Math.max(0, Math.abs(eye.x) - T.a), Math.max(0, eye.y - T.top, -eye.y), Math.max(0, Math.abs(eye.z) - T.b))  : Math.hypot(eye.x, eye.y, this.spec.span && eye.y < -40 ? eye.z - Math.max(this.spec.span[0], Math.min(this.spec.span[1], eye.z)) : eye.z); }
  update(dt: number) {
    const { w, eye, U, spec: s } = this; if (!this.site) return; const near = this.look(); U.uT.value = (U.uT.value + dt) % 3600; if (this.state === 'idle') { if (near < 1100 * this.big && !s.tower) this.load(); return; }
    // 镜头在某一层的室内时按漫游显示：不剖切，只画这一层
    const away = eye.x * this.dir.x + eye.z * this.dir.y; let k = s.levels.findIndex(l => alive(l, w.chapter) && eye.y > l.y && eye.y < l.y + (l.rise ?? l.h) + .3 && s.within(l.k, eye.x, eye.y - l.y, eye.z)); if (k >= 0 && (typeof this.mode === 'number' ? this.mode !== k + 1 : this.mode === 'all' && away > (s.step[k] ?? WALK) && Math.hypot(eye.x, eye.z) < s.levels[k].r)) k = -1; this.inside = k + 1;
    const on = this.mode !== 'off'; this.open = ease(this.open, on ? 1 : 0, dt, on ? 3 : 7); if (!on && this.open < .02) this.open = 0; const active = this.open > 0 || !!this.inside, D = active || !s.door || near > s.door.near || eye.y < s.door.y + .05 || !alive(s.levels[s.door.level - 1], w.chapter) ? undefined : s.door; if (this.peek !== !!D) { this.peek = !!D; for (const c of this.chunks) if (c.door) c.mesh.material = c.door[+this.peek]; } this.mount!.visible = active || this.peek; this.shade!.visible = active && !this.inside; w.setInterior(this.inside ? 1 : s.tower ? this.open * (.55 + .45 * ((w as { night?: number }).night ?? 0)) /* 夜里画面里亮的几乎只有这栋楼，完全按室内测光 */ : this.open * Math.min(1, Math.max(0, (900 * this.big - near) / 500)), !!this.inside, s.tower ? (s.tower.pale ?? 1) * (this.inside || this.mode !== 'all' ? 1 : .6 /* 全貌里楼只占一小块，四周的城市也要看得见 */) : 0); if (!active) { if (this.sent[0] < 1e8) { this.heal(); this.pit?.hide(); this.sent[0] = 1e9; this.box = [0, 0, 0, 0, 0, 0]; } this.info.绘制 = 0; if (!D) return; }
    const o = typeof this.mode === 'number' ? s.view(this.mode) : { x: 0, z: 0 }; let ox = eye.x - o.x, oz = eye.z - o.z; if (s.long && this.mode === 'all') { const { forward: F, up: P } = w.camera, q = this.site.basis(this.cx, this.cz), v = [F[0] + P[0], F[1] + P[1], F[2] + P[2]]; ox = -99 * (v[0] * q[0] + v[1] * q[1] + v[2] * q[2]); oz = -99 * (v[0] * q[6] + v[1] * q[7] + v[2] * q[8]); } const slice = typeof this.mode === 'number' ? s.levels[this.mode - 1]?.slice : undefined; if (s.axis && !(s.tower && typeof this.mode === 'number') || slice !== undefined) ox = 0; if (s.lock) { ox = 0; oz = 99; } /* 有的楼层离中心远，单看一层时按这一层的取景中心算朝向，坑才会朝镜头那一侧放宽 */ if (!this.inside && Math.hypot(ox, oz) > 4) { const a = Math.atan2(this.dir.y, this.dir.x), b = Math.atan2(oz, ox), d = b - a - Math.PI * 2 * Math.round((b - a) / Math.PI / 2), q = a + d * (1 - Math.exp(-dt * 6)); this.dir.set(Math.cos(q), Math.sin(q)); }
    const m = this.mode, single = typeof m === 'number', L = single ? s.levels[m - 1] : undefined; const tall = !!L && (L.h > 100 && !s.tower || !!L.side || !!s.tower && L.h > 60); /* 竖井单独看也要剖开；几百米高的舱室朝镜头切掉前面三分之一 */ const bay = tall && s.tower && !this.inside ? slice !== undefined ? { x: 0, z: 0, b: slice } : { ...s.view(m as number), b: s.regions.find(r => r.level === m)!.d * .18 } : undefined; this.bay = bay && bay.x * this.dir.x + bay.z * this.dir.y + bay.b; U.uMode.value = this.inside || D ? 0 : single && !tall ? 2 : 1; U.uTop.value = L && !tall && !this.inside ? L.y + (L.clip ?? L.h) - .15 : 1e5;
    const side = s.tower && this.dir.y < 0 ? -1 : 1; /* 高楼的剖切面是固定的 z，从背面看时方向反过来 */ s.levels.forEach((l, i) => { const u = this.LU[i]; u.uD.value = this.inside || D ? WALK : bay ? bay.x * this.dir.x + bay.z * this.dir.y + bay.b : (s.step[i] ?? WALK) * side; u.uDup.value = s.tower ? u.uD.value : this.inside || D ? WALK : s.up?.[i + 1] ?? (i ? s.step[i - 1] ?? WALK : s.step.length ? -WALK : WALK); u.uOn.value = ease(u.uOn.value, (l.on ?? [.3, 1])[w.chapter >= l.open ? 1 : 0], dt, 3); if (l.lamps) u.uLit.value = l.lamps.findLast(q => w.chapter >= q[0])?.[1] ?? 0; if (l.dusk) u.uSky.value.w = ease(u.uSky.value.w, l.dusk.findLast(q => w.chapter >= q[0])?.[1] ?? 1, dt, 1.5); }); s.regions.forEach((r, i) => { const m = this.maps[i]; if (!m) return; const p = lits(s.levels[r.level - 1]).findLastIndex(q => w.chapter >= q[0]), c = m[p]; if (c && this.lit[i] !== p) { this.lit[i] = p; for (const k in c) this.RU[i][k].value = c[k]; } }); const f = this.site.basis(this.cx, this.cz), S = w.sun; U.uSun.value.set(S[0] * f[0] + S[1] * f[1] + S[2] * f[2], S[0] * f[3] + S[1] * f[4] + S[2] * f[5], S[0] * f[6] + S[1] * f[7] + S[2] * f[8]); const fill = this.pit?.fill.value ?? this.glim; fill.setScalar(Math.max(.012, Math.min(1, U.uSun.value.y * 2.5)) * FILL * (s.big ? 1.7 : 1)).multiply(TINT); U.uFill.value.copy(fill).multiplyScalar(2.2 * (s.dim ?? 1)); s.levels.forEach((l, i) => { if (l.sky && !l.sky.c) { const c = U.uFill.value, q = this.LU[i].uSkyC.value; q.x = c.x * 1.5; q.y = c.y * 1.6; q.z = c.z * 1.95; } }); U.uGain.value = ease(U.uGain.value, this.inside ? 1 : 1 - .8 * ((w as { night?: number }).night ?? 0), dt, 4); // 夜里坑外全黑，自动曝光会升高，外部视角要压低，否则发白
    if (s.tube) { const q = s.tube(w.chapter), v = U.uTube.value as THREE.Vector4; v.x = q[0]; v.y = q[1]; v.z = q[2]; v.w = q[3]; } U.uRuin.value = typeof s.ruin === 'function' ? s.ruin(w.chapter) : s.ruin ?? 0; if (s.bio) { const [d, p, mist = 0] = s.bio(w.chapter), q = U.uBio.value as THREE.Vector4; q.y = ease(q.y, d, dt, 3); q.z = ease(q.z, p, dt, 3); q.w = mist && ease(q.w || mist, mist, dt, 1.2); }
    const see = s.see?.[this.inside]; if (!D && !this.flat) s.tower ? this.slice(dt, L) : this.cut(dt, see ? undefined : L); /* 从窗口望得到别的楼层时按全貌开挖，岩壁才不会挡在窗外 */ let n = 0, tri = 0; const ql = { low: .5, medium: .75, high: 1, ultra: 1.6 }[w.quality], T = s.tower, /* 展台的镜头视角窄、离得远，地图又停着，细节留得远一些 */ K = this.flat ? single || this.inside ? 9 : 3.4 : s.fine ?? 1, far = T ? [1e9, 760 * ql * (T.far ?? 1) * K, 110 * ql * K] : [1e9, 520 * ql * K, 95 * ql * K], px = w.camera.viewH / 2 / Math.tan(w.camera.fovY / 2);
    for (const c of this.chunks) { const z = c.zone, { mesh, level } = c, dist = Math.max(0, eye.distanceTo(c.centre) - c.radius); let v = D ? !!c.door : this.inside ? level === this.inside || !!see?.includes(level) : single ? level === m || !!s.under?.[m]?.includes(level) : true; if (v && !alive(s.levels[level - 1], w.chapter)) v = false; if (v && !this.inside && !D && s.hidden.includes(z)) v = false; if (v && single && !this.inside && level === m && s.tall.includes(z)) v = false; if (v && s.apron.includes(z)) v = single && !D && (!this.inside || level === this.inside && !see) /* 走在里面、又望得到上下层时，坑底的土不能挡在中间 */; if (v && c.when && (w.chapter < c.when[0] || w.chapter > c.when[1])) v = false; if (v && c.lod === 1 && !single && !this.inside && !T && !this.flat && c.size < SMALL) v = false; if (v && c.lod) v = dist < (s.levels[level - 1].h > 100 && !T ? c.lod === 1 ? 120 * ql * K : 26 * ql * K : far[c.lod]) && c.size * px / Math.max(1, dist) > (c.lod > 1 ? 2.2 : 1.2) / ql; mesh.visible = v; if (v) { const near = c.n !== c.base && dist < 26 * ql * Math.min(K, 3), r = c.size * px / Math.max(1, dist); n++; c.from = 0; c.len = near ? c.n : c.base; for (let i = 0, at = c.n; i < c.far.length; at += c.far[i++][0]) if (r < c.far[i][1]) { c.from = at; c.len = c.far[i][0]; break; } tri += c.len / 3 * c.count; } } this.info.绘制 = n; this.info.画出三角 = Math.round(tri); this.solids.forEach((o, i) => { const v = s.solids[i].lv; o.visible = single ? v === m : true; });
  }
  private own = false; private readonly glim = new THREE.Vector3();
  /** 高楼的切口：城市里那座楼的外壳整个让开，由剖面模型代替（外壳不透明，留着后一半的话，从窗里看不到外面的城市）。全貌从楼顶往下揭开，朝镜头一侧多让开 front 米；单看一层时只切这一层以上的部分；走进某一层时只让开这一层。做好一层以上才切，免得先露出空壳 */
  private see: NonNullable<Cut['see']> = { at: [0, 0, 0], n: [0, 1], r: 0 };
  private slice(dt: number, L?: Level) {
    const { spec: s, box: B, dir: d } = this, T = s.tower!, I = this.inside ? s.levels[this.inside - 1] : undefined, e = Math.min(T.front, 140), W = this.wide, z = d.y < 0 ? -1 : 1, first = !this.ready || this.sent[0] > 1e8, top = T.top + 6, F = z > 0 ? T.low ?? T.foot : T.foot;
    if (this.mode !== 'off' && !this.ready) return; [-d.x, -d.y, d.x, d.y].forEach((v, i) => { W[i] = v > (W[i] ? .26 : .36) ? 1 : 0; }); const E = T.front, A = T.a + T.side, C = T.b + T.side;
    const R = I && T.apart ? s.regions.find(r => r.level === I.k) : undefined, q = R && R.w < T.a * 1.6 ? [R.x0 - 1, I!.y - .4, R.z0 - 1, R.x0 + R.w + 1, I!.y + (I!.rise ?? I!.h) + .4, R.z0 + R.d + 1] : R ? [-A, F, -T.b - 1, A, top, T.b + 1] : I ? [-T.a - 2, T.pit && s.see?.[I.k]?.includes(s.levels.length) ? Math.min(T.foot, I.y - .4) /* 从楼板的洞口望得到最底层 */ : I.y - .4, -T.b - 2, T.a + 2, I.y + (I.rise ?? I.h) + .4, T.b + 2] : L ? [-A - e * W[0], T.apart === true || T.pit && (L.y < T.pit[0] || s.under?.[L.k]?.includes(s.levels.length)) ? F : L.y < 0 ? Math.max(T.low ?? -1e9, L.y - .4) : Math.max(F, L.y - .4) /* 最底下一层不能把楼外的地面也挖掉 */, -C - e * W[1], A + e * W[2], top, C + e * W[3]] : T.half ? [-A, T.foot, z < 0 ? -T.b - 1 - E : T.cut, A, top, z < 0 ? T.cut : T.b + 1 + E] : [-A, F, -T.b - 1 - (z < 0 ? E : 0), A, top, T.b + 1 + (z > 0 ? E : 0)];
    /* 镜头和楼之间的城市整个切掉，只留地面。单看一层时切到这一层的高度，走进楼里时不切。切面从镜头那里推过来，关上时退回去 */
    { const S = this.see, o = L ? s.view(L.k) : { x: 0, z: 0 }, far = Math.hypot(this.eye.x - o.x, this.eye.z - o.z), k = I ? 1 : 1 - this.open; S.inside = !!I; S.n = [d.x, d.y]; S.at = [this.cx + o.x + d.x * far * k * 1.1, this.base + (L ? Math.max(1.2, L.y - .6) : 1.2) + (I ? 1e5 : 0), this.cz + o.z + d.y * far * k * 1.1]; S.r = Math.max(700, far * 1.4); }
    if (first && !I) { for (let i = 0; i < 6; i++) B[i] = q[i]; B[1] = top - 2; } for (let i = 0; i < 6; i++) B[i] = Math.abs(q[i] - B[i]) < .6 || I ? q[i] : ease(B[i], q[i], dt, i === 1 ? 3.2 : 7); if (this.mode === 'off' && !I) B[1] = top - (top - B[1]) * this.open; if (B[4] - B[1] < .5) B[1] = B[4] - .5;
    if (!first && B.every((v, i) => Math.abs(v - this.sent[i]) < .25)) return; this.sent = [...B]; this.carve({ siteKey: this.site.key, box: [B[0] + this.cx, B[1] + this.base, B[2] + this.cz, B[3] + this.cx, B[4] + this.base, B[5] + this.cz], walls: B[1] < T.foot + .3 && (T.pit ? !I : B[1] > -.6) /* 地面高低不平，高出切口底的地方要铺上挖平的地面 */, wet: T.pit?.[1] === undefined ? undefined : T.pit[1] + this.base, tone: 'white', see: this.see });
  }
  /** 挖开的范围：罩住要看的楼层，并朝镜头一侧放宽，让斜上方的视线能到底。每一侧只有放宽和收紧两种状态，转过阈值才切换：引擎每次 setCut 都要重建坑壁、重画阴影，不能每帧都改 */
  private over = { q: '', y: 40 };
  private cut(dt: number, L?: Level) {
    const H = this.spec.hole(L?.k ?? 0), floor = H[4], E = Math.min(this.spec.reach ?? 165, -floor * 1.25), d = this.dir, o = this.open, W = this.wide; [-d.x, -d.y, d.x, d.y].forEach((v, i) => { W[i] = v > (W[i] ? .26 : .36) ? 1 : 0; });
    const T = [H[0] - E * W[0], floor, H[1] - E * W[1], H[2] + E * W[2], 40, H[3] + E * W[3]], B = this.box, first = B[1] === 0; { const q = `${T}|${this.pit!.rev}`; if (q !== this.over.q) this.over = { q, y: Math.max(40, this.pit!.peak(T[0], T[2], T[3], T[5]) + 25) }; T[4] = Math.max(this.over.y, this.spec.over ?? 0); } /* 在山坡上时，坑口里高出来的那块山也要挖掉 */
    for (let i = 0; i < 6; i++) B[i] = first ? (i === 1 ? -1 : T[i]) : Math.abs(T[i] - B[i]) < .6 ? T[i] : ease(B[i], T[i], dt, 7); if (o < 1 && this.mode === 'off') B[1] = floor * o; if (this.spec.front) { const S = this.see, far = Math.hypot(this.eye.x, this.eye.z), k = 1.1 * far * (1 - o); S.n = [d.x, d.y]; S.at = [this.cx + d.x * k, this.base + 1.5, this.cz + d.y * k]; S.r = Math.max(700, far * 1.4); } const own = this.pit!.ready; if (own === this.own && B.every((v, i) => Math.abs(v - this.sent[i]) < .25)) { this.pit!.still(this.eye); return; } this.sent = [...B]; this.own = own;
    this.carve({ siteKey: this.site.key, box: [B[0] + this.cx, B[1] + this.base, B[2] + this.cz, B[3] + this.cx, B[4] + this.base, B[5] + this.cz], walls: !own, bare: this.spec.dig?.bare, tone: this.spec.tone, ...this.spec.bore && { bore: [this.spec.bore[0] + this.cx, this.spec.bore[1] + this.cz, this.spec.bore[2], this.spec.bore[3] + this.base] as [number, number, number, number] }, ...this.spec.front && { see: this.see } }); this.pit!.set(B, this.eye, !L && this.mode !== 'off');
  }
  dispose() { this.unload(); this.w.setInterior(0); }
}
const made = new Map<string, Shelter>();
/** 按编号取避难所，第一次用到时才建 */
export function open(w: World, id: string): Shelter { let s = made.get(id); if (!s) made.set(id, s = new Shelter(w, SPECS.find(q => q.id === id) ?? S404)); return s; }
