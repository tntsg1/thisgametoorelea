// 楼面全息屏的画法：全城的屏一次实例化画完，画面在着色器里现算——海报、光点拼成的人像、大字、行情、报时。
// 白天淡、夜里亮（420、421）。颜色只用五种，没有外框和支架。离得远时细节按像素大小化开成平均色，不够一个像素的屏撑到一个像素再按面积调暗，所以不闪。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { LU } from '../../engine/lighting.ts';
import { COMMON } from '../../engine/shared.ts';
import { DECK } from '../city/sites/lixiang/plan.ts';
import { KEY, STRIDE, upTo, type Holo } from './holo.ts';
import { showAt } from './shows.ts';
import { CELL, COLS, ROWS, SPREAD, WORDS, titleAt } from './type.ts';

/** 只用五种颜色：冷白、青、蓝紫、品红、琥珀 */
const TONE = /* glsl */`vec3 tone(float k){k=fract(k);return k<.30?vec3(.52,.70,.92):k<.56?vec3(.02,.60,1.):k<.72?vec3(.23,.13,1.):k<.88?vec3(1.,.04,.46):vec3(1.,.44,.045);}`;
export const VS = /* glsl */`
#include <common>
attribute vec4 iA,iB,iC,iD;varying highp vec3 eRel;varying highp vec2 vM;flat varying vec4 vS;flat varying vec4 vT;flat varying float vK;uniform float uPix;
void main(){
 vec3 U=normalize(vec3(iA.x,6371000.,iA.z)),R=vec3(iA.w,0.,iB.x);R.y=-dot(R.xz,U.xz);vec3 N=vec3(-iB.x,0.,iA.w);
 float w0=iB.y,w1=iB.z,H=iB.w,wm=.5*(w0+w1);vec3 mid=(modelViewMatrix*vec4(iA.xyz+U*H*.5,1.)).xyz;float D=max(length(mid),1.),px=uPix*D,c=abs(dot((modelViewMatrix*vec4(N,0.)).xyz,mid))/D;
 // 太小、背对镜头的不画
 float front=dot((modelViewMatrix*vec4(N,0.)).xyz,mid),sz=2.*min(wm,H*.5);vK=smoothstep(.35,1.1,sqrt(2.*wm*H)/px)*smoothstep(.0,.10,c);
 if(vK<=0.||front>0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 float kx=max(1.,.62*px/max(wm*max(c,.2),.01)),ky=max(1.,1.2*px/H);vK*=iD.z/(kx*ky)*mix(1.,.40,smoothstep(700.,6500.,D));/* 远处画面整体更暗，自动曝光抬得高，同样的亮度会冲淡成粉色 */
 // 四周多留两个像素，边缘才能抹平
 float M=px>1.2?0.:2.*px;float s=position.x,t=position.y*2.-1.,y=H*.5+t*(H*.5*ky+M),f=y/H,w=mix(w0,w1,f)*kx+M;
 vec3 P=iA.xyz+U*y+R*(s*w+iC.y*f)+N*(iC.x*f);vec4 mv=modelViewMatrix*vec4(P,1.);eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);mv.xyz*=1.-min(.0012,9./D);
 vM=vec2(s*w/kx,(y-H*.5)/ky+H*.5);vS=vec4(w0,w1,H,M);vT=vec4(iC.z,iC.w,iD.x,iD.y);gl_Position=projectionMatrix*mv;}`;

export const FS = /* glsl */`
precision highp sampler2D;
varying highp vec3 eRel;varying highp vec2 vM;flat varying vec4 vS;flat varying vec4 vT;flat varying float vK;uniform sampler2D tW,tP,tG;uniform vec3 uGain;uniform vec4 uShow;uniform float uHour;
${COMMON}
#include <lighting>
float hs(float n){return fract(sin(n*12.9898+4.137)*43758.5453);}
${TONE}
float wq;/* 每像素几米 */
// 一个字：q 是格子里的位置（左下角为原点），k 是第几格，e 是字宽（米）。返回离笔画边缘的距离，单位是像素，里面为正
float gly(vec2 q,float k,float e){if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return -9.;vec2 u=vec2((mod(k,${COLS}.)+q.x)/${COLS}.,(floor(k/${COLS}.)+1.-q.y)/${ROWS}.),g=vec2(wq/e)/vec2(${COLS}.,${ROWS}.);return (textureGrad(tW,u,vec2(g.x,0.),vec2(0.,g.y)).r-.5)*${(SPREAD * 2 / CELL).toFixed(5)}*e/wq;}
/* 笔画的覆盖率；字小到看不清时化成平均的一片 */
float ink(float d,float e){return mix(clamp(d+.5,0.,1.),d<-8.?0.:.36,smoothstep(.16,.42,wq/e));}
float word(float s){return ${COLS}.+floor(s*${WORDS.length}.)*4.;}
/* 横排：p 从左下角量，n 个字，从第 k 格起 */
float row(vec2 p,float e,float n,float k){float i=floor(p.x/e);return i<0.||i>=n||p.y<0.||p.y>e?0.:ink(gly(vec2(fract(p.x/e),p.y/e),k+i,e),e);}
float col_(vec2 p,float e,float n,float k,float H){float i=floor((H-p.y)/e);return i<0.||i>=n||p.x<0.||p.x>e?0.:ink(gly(vec2(p.x/e,1.-fract((H-p.y)/e)),k+i,e),e);}
float ed(float d){return clamp(d/wq+.5,0.,1.);}
float bx(vec2 p,vec2 a,vec2 b){vec2 d=min(p-a,b-p);return ed(min(d.x,d.y));}
/* 细小的说明文字：一行行长短不一的词，看不清时化成平均的一片 */
float fine(vec2 p,vec2 a,vec2 b,float h,float s){if(p.x<a.x||p.x>b.x||p.y<a.y||p.y>b.y)return 0.;float e=h*.66,r=floor((b.y-p.y)/h),x=(p.x-a.x)/e,i=floor(x),n=max(1.,floor((b.x-a.x)/e/4.5*(.5+.5*hs(r*7.3+s)))),j=floor(x/4.5),y=((1.-fract((b.y-p.y)/h))*h-h*.17)/e;if(j>=n||(r+1.)*h>b.y-a.y+.01)return 0.;x-=j*4.5;i=floor(x);return i>3.||y<0.||y>1.?0.:ink(gly(vec2(fract(x),y),word(hs(r*31.+j*3.7+s))+i,e),e);}
// 图集：第 k 格，q 从左下角量，m 是这一格画成多少米宽。x 是线稿，y 是明暗，z 是主体的轮廓
vec3 pic(vec2 q,float k,float m){if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return vec3(0.);vec2 u=vec2((mod(k,4.)+clamp(q.x,.004,.996))/8.,(floor(k/4.)+1.-clamp(q.y,.002,.998))/3.);float g=wq/m,b=textureGrad(tP,u+vec2(.5,0.),vec2(g*.125,0.),vec2(0.,g/6.)).r,l=textureGrad(tP,u,vec2(g*.125,0.),vec2(0.,g/6.)).r;
 return vec3(min(1.,l*(1.+1.6*smoothstep(.002,.010,g))),clamp((b-.12)/.88,0.,1.),smoothstep(.03,.10,b));}
/* 换画面时字从下面升上来，商品慢慢推近 */
float rise(float f,float e){float t=clamp((f-.03)/.07,0.,1.);return (1.-t)*(1.-t)*(1.-t)*e;}

/* 海报：一件商品、一个词、几行小字，留白多。三种：整块亮底、深底线稿、深底单色照片 */
vec4 poster(vec2 p,vec2 S,float s,float f,vec3 A,vec3 B,float k){
 bool tall=S.y>S.x*1.1;float v=hs(s+.7),lit=lum(A);vec2 a=tall?vec2(0.,S.y*.25):vec2(S.x*.42,0.),z=tall?vec2(S.x,S.y*.75):vec2(S.x*.58,S.y),e=(p-a-z*.5);float m0=min(z.x*.86,z.y*.62),m=m0*(1.+.05*f);
 vec3 g=pic(e/m/vec2(1.,2.)+.5,k,m),c,T;float al=1.;
 if(v<.18){al=.97;c=A*.30;c=mix(c,mix(A*.02,vec3(.85),g.y*g.y),g.z);T=lit>.4?vec3(.01):vec3(.9);}
 else if(v<.60){c=A*.006;c=mix(c,A*.05*(.4+g.y),g.z);c=mix(c,mix(A,vec3(1.),.35),g.x);T=vec3(.8,.88,1.);al=.96;}
 else{c=B*.010;c=mix(c,A*g.y*1.15+vec3(.5)*pow(g.y,6.),g.z);T=vec3(.8,.88,1.);al=.97;}
 float w=word(hs(s+3.7)),M=min(S.x,S.y)*.07;if(tall){float e=min((S.x-2.*M)/4.,S.y*.13),y=max(M*2.4+e*.75,a.y+z.y*.5-m0*1.04-e*1.7);/* 很高的屏上字也紧跟在商品下面 */c=mix(c,T,row(p-vec2(M,y-rise(f,e))*vec2(1.,1.),e,4.,w)*step(y-e*.1,p.y));c=mix(c,T,.75*fine(p,vec2(M,y-e*.85),vec2(S.x*.80,y-e*.2),max(e*.16,.4),s));c=mix(c,T,.9*bx(p,vec2(M,S.y-M*1.25),vec2(M+S.x*.16,S.y-M)));c=mix(c,T,.6*fine(p,vec2(S.x*.60,S.y-M*2.),vec2(S.x-M,S.y-M),max(e*.14,.4),s+5.));}
 else{float e=min((S.x*.42-M)/4.,S.y*.26),y=S.y*.5-e*.3;c=mix(c,T,row(p-vec2(M,y-rise(f,e)),e,4.,w)*step(y-e*.1,p.y));c=mix(c,T,.75*fine(p,vec2(M,S.y*.5-e*1.5),vec2(S.x*.40,S.y*.5-e*.65),max(e*.17,.4),s));c=mix(c,T,.9*bx(p,vec2(M,S.y*.5+e*1.05),vec2(M+S.x*.09,S.y*.5+e*1.05+M*.18)));}
 return vec4(c,al);}
/* 人像：一粒粒大小不同的光点拼出来，点跟着明暗慢慢起伏 */
vec4 face(vec2 p,vec2 S,float s,float T,float f,vec3 A,float k){
 float m=min(S.x*1.02,S.y*.60),g=m/54.;vec2 i=floor(p/g),q=fract(p/g)-.5,c=(i+.5)*g;vec3 t=pic((c-vec2(S.x*.5,S.y*.52))/m/vec2(1.,2.)+.5,k,m);float w=.5+.5*sin(i.x*.23+i.y*.17-T*.9),r=t.z*(.12+.40*t.y)*(.90+.10*w)+(1.-t.z)*.055*w,z=wq/g,d=clamp((r-length(q))/z+.5,0.,1.);
 d=mix(d,3.1416*r*r,smoothstep(.45,1.2,z));vec3 C=mix(A,vec3(1.),.15+.35*t.z*t.y);float e=min(S.x*.13,S.y*.08),M=S.x*.07;vec3 o=mix(A*.006,C,d);o=mix(o,vec3(.8,.88,1.),row(p-vec2(M,M),e,4.,word(hs(s+3.7))));return vec4(o,.96);}
/* 大字：一个词占满，底下一行小字 */
vec4 type(vec2 p,vec2 S,float s,float T,float f,vec3 A){
 float v=hs(s+.3),w=word(hs(s+5.1)),c=0.,M=min(S.x,S.y)*.08;vec3 bg=v<.5?A*.36:A*.008,fg=v<.5?(lum(A)>.4?vec3(.01):vec3(.92)):mix(A,vec3(1.),.35);
 if(S.y>S.x*2.1){float e=min(S.x-2.*M,(S.y-3.*M)/4.4);c=col_(p-vec2((S.x-e)*.5,S.y-M-e*4.+rise(f,e)*.0),e,4.,w,e*4.);c=max(c,.75*fine(p,vec2(M,M),vec2(S.x-M,max(M*1.5,S.y-M*2.-e*4.)),max(e*.09,.4),s));}
 else{float n=S.y>S.x*.8?2.:4.,e=min((S.x-2.*M)/n,(S.y-2.*M)/(n<3.?2.5:1.9));vec2 o=vec2(M,S.y-M-e);c=row(p-o,e,n,w);if(n<3.)c=max(c,row(p-o+vec2(0.,e*1.04),e,2.,w+2.));c=max(c,.75*fine(p,vec2(M,M),vec2(S.x*.7,M+e*.42),max(e*.10,.4),s));}
 return vec4(mix(bg,fg,c),.97);}
/* 行情：名称、价格、涨跌，下面一排蜡烛图。品红涨、青跌 */
vec4 quotes(vec2 p,vec2 S,float s,float T){
 vec3 c=vec3(.0012,.0025,.005),up=vec3(1.,.05,.40),dn=vec3(.03,.62,1.);float M=S.x*.05;p-=M;S-=2.*M;if(p.x<0.||p.y<0.||p.x>S.x||p.y>S.y)return vec4(c,.96);float hc=S.y>S.x*.6?S.y*.36:0.,h=clamp((S.y-hc)/max(3.,floor((S.y-hc)/(S.x*.125))),1.,60.);
 if(p.y<hc){float b=S.x/28.,i=floor(p.x/b),x=fract(p.x/b),t=floor(T*.25),o=.5+.30*sin((i+t)*.31+s)+.13*sin((i+t)*.83+s*2.),q=.5+.30*sin((i+t+1.)*.31+s)+.13*sin((i+t+1.)*.83+s*2.),y=p.y/hc*1.08,lo=min(o,q)-.012,hi=max(o,q)+.012,z=wq/b,k=clamp((min(x-.18,.82-x))/z+.5,0.,1.)*step(lo,y)*step(y,hi),l=clamp((.07-abs(x-.5))/z+.5,0.,1.)*step(lo-.07*hs(i+t),y)*step(y,hi+.07*hs(i+t+.5));return vec4(mix(c,q>o?up:dn,max(k,l)),.96);}
 float y=p.y-hc,r=floor(y/h),t=floor(T*.4+hs(r+s)*9.),d=hs(r*3.1+s+t*.017)-.46,e=h*.60;vec3 cc=d>0.?up:dn;vec2 q=vec2(p.x,y-r*h-h*.20);c=mix(c,vec3(.10,.13,.18),ed(h*.012-abs(q.y+h*.19)));
 c=mix(c,vec3(.72,.84,1.),row(q,e,2.,word(hs(r+s*3.))+2.*step(.5,hs(r*5.+s))));float ed_=e*.6;vec2 g=q-vec2(S.x-ed_*6.,0.);
 float i=floor(g.x/ed_);if(i>=0.&&i<6.&&q.y<e){float a=abs(d)*18.,D=i<1.?(d>0.?13.:14.):i<2.?floor(a):i<3.?10.:i<4.?floor(fract(a)*10.):i<5.?floor(fract(a*10.)*10.):12.;c=mix(c,cc,ink(gly(vec2((fract(g.x/ed_)-.5)*.6+.5,q.y/e),D,e),e));}
 if(S.x>e*9.5){g=q-vec2(S.x*.60-ed_*5.,0.);i=floor(g.x/ed_);if(i>=0.&&i<5.&&q.y<e){float D=floor(hs(r*7.+i+s+(i>2.?t:0.))*10.);if(i==0.)D=max(D,1.);c=mix(c,vec3(.72,.84,1.),ink(gly(vec2((fract(g.x/ed_)-.5)*.6+.5,q.y/e),D,e),e));}}
 return vec4(c,.96);}
/* 报时：四位数字，下面一条细线走一小时 */
vec4 clock(vec2 p,vec2 S,float s,vec3 A){float e=min(S.x*.30,S.y*.55),h=floor(uHour),m=floor(fract(uHour)*60.);vec2 q=p-vec2(S.x*.5-e*.62*2.5,S.y*.52-e*.40);float i=floor(q.x/(e*.62)),D=i<0.||i>4.?-1.:i<1.?floor(h/10.):i<2.?mod(h,10.):i<3.?11.:i<4.?floor(m/10.):mod(m,10.);vec3 c=A*.008;if(D>=0.&&q.y>0.&&q.y<e)c=mix(c,mix(A,vec3(1.),.4),ink(gly(vec2((fract(q.x/(e*.62))-.5)*.62+.5,q.y/e),D,e),e));c=mix(c,A,bx(p,vec2(S.x*.08,S.y*.10),vec2(S.x*(.08+.84*fract(uHour)),S.y*.10+S.x*.008)));return vec4(c,.96);}

/* 理事会大厦的银幕按章节放的画面（shows.ts）。uShow：贴图里并排几幅、标题从字库第几格起、店名从第几格起（没有就是负数）。画面竖着放，宽和银幕一样、高是宽的两倍，慢慢推近 */
float gN=1.;/* 白天的程度：夜里曝光把千分之几的亮度就放到中灰，照片要按屏幕的白场整体缩小，不然稍亮的地方全白 */
vec4 show(vec2 p,vec2 S,float f,float k){
 bool ad=uShow.z>0.;float m=S.x,h=m*2.,y0=ad?(S.y-h)*.46:S.y-h,n=uShow.x,M=m*.075,g=wq/m;vec2 q=(vec2(p.x/m,(p.y-y0)/h)-vec2(.5,.45))/(1.02+.06*f)+vec2(.5,.45);vec3 c=vec3(.0012,.0025,.005),T=vec3(.86,.92,1.);
 if(ad||p.y>y0){vec2 u=vec2((mod(k,n)+clamp(q.x,.003,.997))/n,1.-clamp(q.y,.002,.998));c=textureGrad(tG,u,vec2(g/n,0.),vec2(0.,g*.5)).rgb*mix(.022,1.,gN*gN*gN);}
 if(ad){T=vec3(1.);float e=(m-2.*M)/4.;c=mix(c,T,row(p-vec2(M,S.y-M*1.6-e),e,4.,uShow.y));c=mix(c,T,.8*fine(p,vec2(M,S.y-M*1.6-e*1.75),vec2(m-M,S.y-M*1.6-e*1.12),e*.26,3.));e=(m-2.*M)/3.;c=mix(c,T,row(p-vec2(M,M*1.3),e,3.,uShow.z));}
 else{float e=(m-2.*M)*.5,t=y0-M*.8;c=mix(c,T,row(p-vec2(M,t-e),e,2.,uShow.y));c=mix(c,T,row(p-vec2(M,t-e*1.98),e,2.,uShow.y+2.));c=mix(c,T,.7*fine(p,vec2(M,M*.8),vec2(m-M,t-e*2.12),max(m*.026,.4),7.+k));c=mix(c,vec3(1.,.04,.46),bx(p,vec2(M,S.y-M*1.35),vec2(M*2.1,S.y-M)));}
 return vec4(c,.98);}

void main(){
 float W=mix(vS.x,vS.y,clamp(vM.y/vS.z,0.,1.)),H=vS.z,fm=vT.x,s0=vT.y*.37;wq=max(length(dFdx(vM)),length(dFdy(vM)));wq=max(wq,1e-4);
 float day=1.-nightF(normalize(eRel+uCam)),per=(fm>3.5?18.:14.)+floor(hs(s0)*14.),tt=uTime/per+hs(s0+.5)*7.,sl=floor(tt),f=fract(tt);gN=day;vec2 p=vec2(vM.x+W,vM.y),S=vec2(2.*W,H);if(vT.w>0.){p.x+=vT.z;S.x=vT.w;}
 // 换画面：一条竖线从左往右扫过去，左边是新的，右边还是旧的
 float t=clamp(f/.045,0.,1.);t=t*t*(3.-2.*t);float seam=S.x*t-p.x;if(f<.045&&seam<0.){sl-=1.;f=1.;}
 float s=s0+sl*17.31,a=hs(s+8.1);vec3 A=tone(a),B=tone(a+.2+.5*hs(s+9.7));float T=uTime,k=hs(s+4.4),n=floor(hs(s+1.3)*12.);vec4 c;
 float sn=max(uShow.x,2.);/* 章节画面占三分之二的时间，剩下的放广告 */
 if(fm>3.5&&uShow.x>.5&&mod(sl,sn+1.)<sn)c=show(p,S,f,mod(sl,sn+1.));
 else if(fm>3.5){float j=mod(sl,5.);A=j<1.?vec3(.02,.60,1.):j<2.?vec3(1.,.44,.045):j<3.?vec3(1.,.04,.46):vec3(.52,.70,.92);B=vec3(.23,.13,1.);c=j<1.?face(p,S,s,T,f,A,6.):j<2.?poster(p,S,s,f,A,B,7.):j<3.?type(p,S,s,T,f,A):j<4.?face(p,S,s,T,f,A,3.):poster(p,S,s,f,A,B,0.);}
 else if(n==3.||n==6.)c=face(p,S,s,T,f,A,n);
 else if(k<.62)c=poster(p,S,s,f,A,B,n);
 else if(k<.80)c=type(p,S,s,T,f,A);
 else if(k<.95||S.y>S.x)c=quotes(p,S,s,T);
 else c=clock(p,S,s,A);
 if(f<.045)c.rgb+=vec3(.5,.7,.9)*ed(S.x*.004-abs(seam));
 // 边上不到一米收干净。走近了看得见一粒粒灯珠，平均亮度不变
 float in_=clamp((W-abs(vM.x))/wq+.5,0.,1.)*clamp(min(vM.y,H-vM.y)/wq+.5,0.,1.);if(vS.w<=0.)in_=1.;float g=1.-smoothstep(.035,.10,wq);if(g>0.){vec2 q=fract(vM/.32)-.5;c.rgb*=mix(1.,1.75*(1.-smoothstep(.20,.46,length(q))),g*.75);}
 if(seeAway(eRel))discard;float al=c.a*in_*mix(uGain.z,1.,1.-day);vec3 em=c.rgb*in_*mix(uGain.y,uGain.x,day)*vK;/* 夜里大片的白会糊成一团，越亮的地方压得越多，深色和字不动 */{float L=dot(c.rgb,vec3(.3,.6,.1));em*=mix(1./(1.+1.6*L*L),1.,day);}al*=min(vK,1.);
 vec3 Tr,L=airTo(eRel,gl_FragCoord.xy*uVp,jitN(),Tr);gl_FragColor=vec4(em*Tr+L*al,al);}`;

export class Screens {
  private mount?: Mount; private g?: THREE.InstancedBufferGeometry; private m?: THREE.ShaderMaterial; private tw?: THREE.DataTexture; private tp?: THREE.Texture; private tg = new THREE.Texture(); private on = ''; private d?: Float32Array; private n = 0; total = 0; shown = 0; bytes = 0;
  constructor(private w: World, h: Holo, type: Uint8Array, ads: ImageBitmap) {
    const g = this.g = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(h.d, STRIDE); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); ['iA', 'iB', 'iC', 'iD'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); g.instanceCount = this.total = this.shown = h.n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 21000);
    this.d = h.d; const t = this.tw = new THREE.DataTexture(type as Uint8Array<ArrayBuffer>, COLS * CELL, ROWS * CELL, THREE.RedFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; const pt = this.tp = new THREE.Texture(ads, undefined, undefined, undefined, undefined, undefined, THREE.RedFormat); pt.flipY = false; pt.unpackAlignment = 1; pt.anisotropy = 4; pt.minFilter = THREE.LinearMipmapLinearFilter; pt.generateMipmaps = true; pt.needsUpdate = true; pt.onUpdate = () => { ads.close(); pt.onUpdate = null; }; this.bytes = h.d.byteLength + type.byteLength * 1.34 + ads.width * ads.height * 1.34;
    const m = this.m = new THREE.ShaderMaterial({ name: '楼面全息屏', uniforms: { ...LU, tW: { value: t }, tP: { value: pt }, tG: { value: this.tg }, uShow: { value: new THREE.Vector4() }, uHour: { value: 12 }, /** 白天亮度、夜里亮度、白天的不透明度 */ uGain: { value: new THREE.Vector3(.42, .0034, .6) } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    const o = new THREE.Mesh(g, m); o.renderOrder = 8; o.castShadow = o.receiveShadow = false; o.userData.noShadow = true; this.mount = w.mount(o, KEY, 0, DECK, 0, { radius: 21000, castShadow: false, minPx: 2 });
  }
  /** dist：镜头离最近的楼多远（米）。太小的屏整段不画 */
  update(dist: number) { const { m, g, w } = this; if (!m || !g || !this.d) return; m.uniforms.uHour.value = w.hour; this.show(w.chapter); const px = Math.tan(w.camera.fovY / 2) / (w.camera.viewH / 2) * Math.max(dist, 0); g.instanceCount = this.shown = upTo(this.d, px * .35); this.n = this.shown; }
  /** 换章以后换银幕的画面：图到了才换，旧的那张放掉。同一时间只留一张 */
  private show(ch: number) {
    const s = showAt(ch), id = s?.img ?? ''; if (id === this.on) return; this.on = id; const u = this.m!.uniforms, put = (t: THREE.Texture, v: number[]) => { this.tg.dispose(); this.tg = u.tG.value = t; (u.uShow.value as THREE.Vector4).set(v[0], v[1], v[2], 0); }; if (!s) { put(new THREE.Texture(), [0, 0, 0]); return; }
    this.w.assets.image(`assets/tex/lixiang_show_${id}.webp`).then(b => this.w.jobs.upload(() => { if (this.on !== id || !this.m) { b.close(); return; } const t = new THREE.Texture(b); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; t.onUpdate = () => { b.close(); t.onUpdate = null; }; put(t, [s.n, titleAt(s.title), s.shop ? titleAt(s.shop) : -1]); }, 4), e => console.error('银幕', e));
  }
  set visible(v: boolean) { if (this.mount) this.mount.visible = v; }
  dispose() { this.mount?.dispose(); this.g?.dispose(); this.m?.dispose(); this.tw?.dispose(); this.tp?.dispose(); this.tg.dispose(); this.mount = this.g = this.m = this.tw = this.tp = this.d = undefined; }
}
