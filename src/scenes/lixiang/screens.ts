// 楼面全息屏的画法：全城的屏一次实例化画完，画面在着色器里现算——海报、大字、行情、几何图案、流动的条纹、绕楼字幕。
// 白天淡、夜里亮（420、421）。离得远时细节按像素大小化开成平均色，不够一个像素的屏撑到一个像素再按面积调暗，所以不闪。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { LU } from '../../engine/lighting.ts';
import { COMMON } from '../../engine/shared.ts';
import { DECK } from '../city/sites/lixiang/plan.ts';
import { KEY, STRIDE, upTo, type Holo } from './holo.ts';
import { CELL, COLS, ROWS, SPREAD, WORDS } from './type.ts';

/** 霓虹的八种颜色，飞行器的灯带也用 */
export const TONE = /* glsl */`vec3 tone(float k){k=fract(k);return k<.20?vec3(.04,.70,1.):k<.29?vec3(.30,.36,.42):k<.46?vec3(1.,.05,.40):k<.61?vec3(1.,.30,.03):k<.75?vec3(.07,1.,.36):k<.86?vec3(1.,.74,.05):k<.93?vec3(1.,.05,.04):vec3(.07,.26,1.);}`;
export const VS = /* glsl */`
#include <common>
attribute vec4 iA,iB,iC,iD;varying highp vec3 eRel;varying highp vec2 vM;flat varying vec4 vS;flat varying vec4 vT;flat varying float vK;uniform float uPix;
void main(){
 vec3 U=normalize(vec3(iA.x,6371000.,iA.z)),R=vec3(iA.w,0.,iB.x);R.y=-dot(R.xz,U.xz);vec3 N=vec3(-iB.x,0.,iA.w);
 float w0=iB.y,w1=iB.z,H=iB.w,wm=.5*(w0+w1);vec3 mid=(modelViewMatrix*vec4(iA.xyz+U*H*.5,1.)).xyz;float D=max(length(mid),1.),px=uPix*D,c=abs(dot((modelViewMatrix*vec4(N,0.)).xyz,mid))/D;bool two=iC.z>4.5&&iC.z<5.5&&iD.x<0.;
 // 太小、背对镜头的不画
 float front=dot((modelViewMatrix*vec4(N,0.)).xyz,mid),sz=2.*min(wm,H*.5);vK=smoothstep(.35,1.1,sqrt(2.*wm*H)/px)*smoothstep(.0,.10,c);
 if(vK<=0.||!two&&front>0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 float kx=max(1.,.62*px/max(wm*max(c,.2),.01)),ky=max(1.,1.2*px/H);vK*=iD.z/(kx*ky)*mix(1.,.42,smoothstep(2500.,11000.,D));/* 远处画面整体更暗，自动曝光抬得高，同样的亮度会冲淡成粉色 */
 // 屏外留一圈，画映在墙上的光
 float M=px>1.2?0.:iC.z>5.5?3.2:min(min(7.,wm*.7),H*.35);float s=position.x,t=position.y*2.-1.,y=H*.5+t*(H*.5*ky+M),f=y/H,w=mix(w0,w1,f)*kx+M;
 vec3 P=iA.xyz+U*y+R*(s*w+iC.y*f)+N*(iC.x*f);vec4 mv=modelViewMatrix*vec4(P,1.);eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);mv.xyz*=1.-min(.0012,9./D);
 vM=vec2(s*w/kx,(y-H*.5)/ky+H*.5);vS=vec4(w0,w1,H,M);vT=vec4(iC.z,iC.w,iD.x,iD.y);gl_Position=projectionMatrix*mv;}`;

export const FS = /* glsl */`
precision highp sampler2D;
varying highp vec3 eRel;varying highp vec2 vM;flat varying vec4 vS;flat varying vec4 vT;flat varying float vK;uniform sampler2D tW,tP;uniform vec3 uGain;uniform float uHour,uPics;
${COMMON}
#include <lighting>
float hs(float n){return fract(sin(n*12.9898+4.137)*43758.5453);}
// 八种颜色：青、白、品红、橙、绿、黄、红、蓝，青和白最多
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
/* 细小的说明文字：一行行长短不一的短线 */
float fine(vec2 p,vec2 a,vec2 b,float h,float s){if(p.x<a.x||p.x>b.x||p.y<a.y||p.y>b.y)return 0.;float r=floor((b.y-p.y)/h),x=(p.x-a.x)/h,y=fract((b.y-p.y)/h),L=(b.x-a.x)/h*(.45+.55*hs(r*7.3+s));if(x>L)return 0.;float k=step(.3,y)*step(y,.72)*step(.16,fract(x*1.3))*step(.12,hs(floor(x*1.3)+r*31.+s));return mix(k,.3,smoothstep(.12,.4,wq/h));}
// 商品图：颜色和轮廓
vec4 pic(vec2 q,float k,float m){vec2 u=vec2((mod(k,8.)+clamp(q.x,.006,.994))/8.,(floor(k/8.)+1.-clamp(q.y,.004,.996))/2.),g=vec2(wq/m)/vec2(8.,2.);vec4 c=textureGrad(tP,u,vec2(g.x,0.),vec2(0.,g.y*.5));return vec4(c.rgb*c.rgb,c.a);}

/* 海报：一件商品、一个词、几行小字 */
vec4 poster(vec2 p,vec2 S,float s,float f,vec3 A,vec3 B){
 bool tall=S.y>S.x*1.15;float v=hs(s+.7),k=floor(hs(s+1.3)*16.);vec2 a=tall?vec2(0.,S.y*.27):vec2(hs(s+2.9)<.5?0.:S.x*.42,0.),z=tall?vec2(S.x,S.y*.73):vec2(S.x*.58,S.y);
 // 底色三种：整块亮色、深色、上下两截；商品的颜色和底色太近就换一件
 vec3 bg=v<.42?A*.7:v<.72?A*.018:(p.y<a.y+z.y*.36?B*.6:A*.04),c=bg;
 vec2 q=p-a;float m=max(z.x*.96,z.y*.5)*(1.02+.10*f);if(q.x>=0.&&q.y>=0.&&q.x<z.x&&q.y<z.y&&uPics>.5){vec2 o=(q-z*.5)/m;float d=length(o*vec2(1.,.8));c=mix(c,bg+A*.35,ed((.46-d)*m)*step(.5,hs(s+6.6))*step(v,.72));vec4 g=pic(o/vec2(1.,2.)+.5,k,m);c=mix(c,g.rgb*.62,g.a);}
 vec3 T=v<.42?(lum(A)>.45?vec3(.02):vec3(1.)):v<.72?mix(B,vec3(1.),.25):(tall?(lum(B)>.45?vec3(.02):vec3(1.)):vec3(1.));float w=word(hs(s+3.7));
 if(tall){float n=S.x<S.y*.34?2.:4.,e=min(S.x*.86/n,S.y*.2);vec2 o=p-vec2(S.x*.07,S.y*.245-e);c=mix(c,T,row(o,e,n,w));if(n<3.)c=mix(c,T,row(o+vec2(0.,e*1.04),e,2.,w+2.));float yb=S.y*.245-e*(n<3.?2.15:1.2);c=mix(c,T,.8*fine(p,vec2(S.x*.08,S.y*.03),vec2(S.x*.7,yb),max(S.x*.05,.5),s));}
 else{float x0=a.x>0.?S.x*.045:S.x*.60,W=S.x*.36,e=W*.5;vec2 o=p-vec2(x0,S.y*.5);if(S.y>e*2.4){c=mix(c,T,row(o,e,2.,w));c=mix(c,T,row(o+vec2(0.,e*1.05),e,2.,w+2.));}else{e=min(W*.25,S.y*.6);c=mix(c,T,row(p-vec2(x0,S.y*.5-e*.35),e,4.,w));}c=mix(c,T,.8*fine(p,vec2(x0,S.y*.05),vec2(x0+W*.9,S.y*.5-e*1.25),max(S.y*.045,.45),s));}
 return vec4(c,1.);}
/* 大字：整块底色，字慢慢往上走 */
vec4 type(vec2 p,vec2 S,float s,float T,vec3 A,vec3 B){
 float v=hs(s+.3),w=word(hs(s+5.1));vec3 bg=v<.45?A*.8:v<.75?A*.012:B*.016,fg=v<.45?(lum(A)>.4?vec3(.015):vec3(1.)):v<.75?mix(A,vec3(1.),.2):A;float c=0.;
 if(S.y>S.x*2.2){float e=S.x*.84,H=S.y+mod(T*e*.12,e*5.);float y=H-p.y,i=floor(y/(e*5.));vec2 q=vec2(p.x-S.x*.08,p.y);float r=y-i*e*5.;c=col_(vec2(q.x,e*4.-r),e,4.,word(hs(s+5.1+i)),e*4.);}
 else{float n=S.y>S.x*.85?2.:4.,e=min(S.x*.9/n,S.y*.46*(n>2.?1.7:1.));vec2 o=(S-vec2(e*n,n>2.?e:e*2.06))*.5;c=n>2.?row(p-o,e,4.,w):max(row(p-o-vec2(0.,e*1.06),e,2.,w),row(p-o,e,2.,w+2.));float t=.025*S.x;c=max(c,max(bx(p,vec2(S.x*.06,S.y*.05),vec2(S.x*.94,S.y*.05+t)),bx(p,vec2(S.x*.06,S.y*.95-t),vec2(S.x*.94,S.y*.95))));}
 return vec4(mix(bg,fg,c),1.);}
/* 行情：名称、价格、涨跌，下面一排蜡烛图。红涨绿跌 */
vec4 quotes(vec2 p,vec2 S,float s,float T,vec3 A){
 vec3 c=vec3(.0012,.003,.005),up=vec3(1.,.07,.05),dn=vec3(.05,.95,.34);float hc=S.y>S.x*.6?S.y*.30:0.,h=clamp((S.y-hc)/max(3.,floor((S.y-hc)/(S.x*.105))),1.,60.);
 if(p.y<hc){float b=S.x/26.,i=floor(p.x/b),x=fract(p.x/b),t=floor(T*.25),o=.5+.30*sin((i+t)*.31+s)+.13*sin((i+t)*.83+s*2.),q=.5+.30*sin((i+t+1.)*.31+s)+.13*sin((i+t+1.)*.83+s*2.),y=p.y/hc,lo=min(o,q)-.012,hi=max(o,q)+.012,z=wq/b,k=clamp((min(x-.18,.82-x))/z+.5,0.,1.)*step(lo,y)*step(y,hi),l=clamp((.07-abs(x-.5))/z+.5,0.,1.)*step(lo-.07*hs(i+t),y)*step(y,hi+.07*hs(i+t+.5));vec3 cc=q>o?up:dn;c=mix(c,cc,max(k,l));c+=A*.10*step(abs(fract(y*4.)-.5),.012+wq/hc);return vec4(c,1.);}
 float y=p.y-hc,r=floor(y/h),v=fract(y/h),t=floor(T*.4+hs(r+s)*9.),d=hs(r*3.1+s+t*.017)-.46,e=h*.66;vec3 cc=d>0.?up:dn;vec2 q=vec2(p.x,y-r*h-h*.17);if(mod(r,2.)<.5)c+=vec3(.004,.007,.010);
 c=mix(c,vec3(.85,.93,1.),row(q-vec2(S.x*.03,0.),e,2.,word(hs(r+s*3.))+2.*step(.5,hs(r*5.+s))));float ed_=e*.6;vec2 g=q-vec2(S.x*.97-ed_*6.,0.);
 float i=floor(g.x/ed_);if(i>=0.&&i<6.&&q.y<e){float a=abs(d)*18.,D=i<1.?(d>0.?13.:14.):i<2.?floor(a):i<3.?10.:i<4.?floor(fract(a)*10.):i<5.?floor(fract(a*10.)*10.):12.;c=mix(c,cc,ink(gly(vec2((fract(g.x/ed_)-.5)*.6+.5,q.y/e),D,e),e));}
 if(S.x>e*9.5){g=q-vec2(S.x*.60-ed_*5.,0.);i=floor(g.x/ed_);if(i>=0.&&i<5.&&q.y<e){float D=floor(hs(r*7.+i+s+(i>2.?t:0.))*10.);if(i==0.)D=max(D,1.);c=mix(c,cc,ink(gly(vec2((fract(g.x/ed_)-.5)*.6+.5,q.y/e),D,e),e));}}
 return vec4(c,1.);}
/* 几何：一格格圆、半圆和扇形，隔一会儿转一下 */
vec4 geo(vec2 p,vec2 S,float s,float T,vec3 A,vec3 B){
 float n=2.+floor(hs(s+.9)*3.),g=S.x/n;vec2 c=floor(p/g),q=fract(p/g)-.5;float r=hs(c.x*7.1+c.y*3.7+s),t=T*.22+r*5.,a=(floor(t)+smoothstep(.72,1.,fract(t)))*1.5708;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;float z=wq/g,k=floor(r*4.),d=k<1.?.42-length(q):k<2.?min(.46-length(q),q.x):k<3.?.92-length(q+.46):max(.20-length(q),min(.46-length(q),length(q)-.34));
 vec3 C=hs(r*9.1)<.5?A:B,bg=hs(r*5.3+s)<.72?vec3(.002,.004,.006):C.r>.5?A*.35:B*.35;return vec4(mix(bg,C,clamp(d/z+.5,0.,1.)*(1.-.4*smoothstep(.3,.9,z))),1.);}
/* 流动的等高条纹 */
vec4 flow(vec2 p,vec2 S,float s,float T,vec3 A,vec3 B){
 vec2 q=p/min(S.x,S.y)*(1.1+hs(s+2.)*1.3)+s;float t=T*.10,h=sin(q.x*1.7+t*2.1+sin(q.y*1.3-t))+sin(q.y*2.1-t*1.6+1.7*sin(q.x*.9+t*.7))+.5*sin((q.x+q.y)*2.9+t*2.7);h=h*1.6+t*3.;float w=max(fwidth(h),1e-4),i=floor(h),e=fract(h);float j=mod(i,4.),l=mod(i-1.,4.);
 vec3 c0=j<1.?A:j<2.?A*.22:j<3.?B:B*.12,c1=l<1.?A:l<2.?A*.22:l<3.?B:B*.12;vec3 c=mix(c1,c0,clamp(e/w+.5*step(e,.5),0.,1.));return vec4(mix(c,(A+B)*.34,smoothstep(.5,1.6,w)),1.);}
/* 报时 */
vec4 clock(vec2 p,vec2 S,float s,vec3 A){float e=min(S.x*.30,S.y*.55),h=floor(uHour),m=floor(fract(uHour)*60.);vec2 q=p-vec2(S.x*.5-e*.62*2.5,S.y*.52-e*.40);float i=floor(q.x/(e*.62)),D=i<0.||i>4.?-1.:i<1.?floor(h/10.):i<2.?mod(h,10.):i<3.?11.:i<4.?floor(m/10.):mod(m,10.);vec3 c=A*.008;if(D>=0.&&q.y>0.&&q.y<e)c=mix(c,mix(A,vec3(1.),.3),ink(gly(vec2((fract(q.x/(e*.62))-.5)*.62+.5,q.y/e),D,e),e));c=mix(c,A,bx(p,vec2(S.x*.08,S.y*.10),vec2(S.x*(.08+.84*fract(uHour)),S.y*.10+S.x*.02)));return vec4(c,1.);}
/* 字幕：横着走的一行字 */
vec4 ticker(float x,float y,float H,float s,float T,vec3 A,vec3 B){float e=H*.80,X=x+T*e*.55,i=floor(X/(e*5.5)),r=X-i*e*5.5;bool inv=hs(s+.2)<.3;vec3 C=hs(i*1.7+s)<.62?A:B;float k=row(vec2(r,y-H*.10),e,4.,word(hs(i*3.3+s)));vec2 d=abs(vec2(r-e*4.75,y-H*.5));k=max(k,ed(e*.16-(d.x+d.y)*.72));return vec4(inv?mix(A,vec3(.01),k):mix(A*.010,mix(C,vec3(1.),.12),k),inv?1.:.8);}
/* 竖条灯牌：一个词竖着排，四周一圈边 */
vec4 blade(vec2 p,vec2 S,float s,float T,vec3 A,vec3 B){float n=S.y>S.x*4.2?4.:2.,e=min(S.x*.80,(S.y-S.x*.3)/n),v=hs(s+.4),k=0.;
 if(S.y>S.x*7.){float P=e*5.2,y=S.y-p.y+T*e*.10,i=floor(y/P),r=y-i*P;k=col_(vec2(p.x-(S.x-e)*.5,e*4.-r),e,4.,word(hs(s+i*2.3)),e*4.);}
 else k=col_(vec2(p.x-(S.x-e)*.5,p.y-(S.y-e*n)*.5),e,n,word(hs(s+6.1)),e*n);
 float t=S.x*.045;vec2 q=min(p,S-p);float b=ed(min(q.x,q.y)-t)*0.+clamp((t*2.2-min(q.x,q.y))/wq+.5,0.,1.)*clamp((min(q.x,q.y)-t)/wq+.5,0.,1.);b=mix(b,.2,smoothstep(.1,.4,wq/S.x));vec3 C=mix(A,vec3(1.),.15);return v<.4?vec4(mix(A,lum(A)>.4?vec3(.015):vec3(1.),k),1.):vec4(mix(A*.008,C,max(k,b*step(.6,v))),.88);}

void main(){
 float W=mix(vS.x,vS.y,clamp(vM.y/vS.z,0.,1.)),H=vS.z,fm=vT.x,s0=vT.y*.37;wq=max(length(dFdx(vM)),length(dFdy(vM)));wq=max(wq,1e-4);
 float day=1.-nightF(normalize(eRel+uCam)),per=11.+floor(hs(s0)*14.),tt=uTime/per+hs(s0+.5)*7.,sl=floor(tt),f=fract(tt);vec2 p=vec2(vM.x+W,vM.y);if(fm>3.5&&vT.w<0.&&!gl_FrontFacing)p.x=2.*W-p.x;vec2 S=vec2(2.*W,H);bool wrap=vT.w>0.;if(wrap){p.x+=vT.z;S.x=vT.w;}
 // 换画面：一格一格翻过去。灯牌不换
 float cut=.05,gr=max(S.x/9.,1.);if(f<cut&&fm<3.5){vec2 g=floor(p/gr);if(h21(g+s0)*.6+.4*g.x*gr/S.x>f/cut)sl-=1.;}if(fm>3.5&&fm<4.5)sl=floor(sl/6.);if(fm>4.5)sl=0.;
 float s=s0+sl*17.31,a=hs(s+8.1),b=fract(a+.22+.5*hs(s+9.7));vec3 A=tone(a),B=tone(b);vec4 c;float T=uTime,k=hs(s+4.4);
 float lit=fm>5.5?2.6:fm>2.5&&fm<3.5?.4:fm>4.5?.7:k<.62?.8:.35,dx=W-abs(vM.x),dy=min(vM.y,H-vM.y),in_=clamp(dx/wq+.5,0.,1.)*clamp(dy/wq+.5,0.,1.);if(vS.w<=0.)in_=1.;
 if(in_>0.){
  if(fm>2.5&&fm<3.5)c=ticker(p.x,p.y,H,s0,T,A,B);
  else if(fm>5.5){float v=hs(s+.6),y=vM.y,e=v<.45?1.:v<.8?.45+.55*smoothstep(.0,.35,fract(y/90.-T*.16))*smoothstep(1.,.65,fract(y/90.-T*.16)):.25+.75*step(.18,fract(y/7.));if(v>=.8)e=mix(e,.86,smoothstep(1.,3.5,wq));vec2 q=abs(vec2(vM.x/W,0.));c=vec4(mix(A,vec3(1.),.35*(1.-smoothstep(.0,.8,q.x)))*e*1.5,1.);}
  else if(fm>4.5)c=blade(p,S,s,T,A,B);
  else if(fm>3.5)c=k<.45?poster(p,S,s,f,A,B):k<.86?type(p,S,s,T,A,B):S.x>S.y*1.3?clock(p,S,s,A):geo(p,S,s,T,A,B);
  else if(fm>1.5)c=k<.40?poster(p,S,s,f,A,B):k<.60?flow(p,S,s,T,A,B):k<.80?type(p,S,s,T,A,B):k<.92?geo(p,S,s,T,A,B):quotes(p,S,s,T,A);
  else c=k<.46?poster(p,S,s,f,A,B):k<.62?type(p,S,s,T,A,B):k<.74?quotes(p,S,s,T,A):k<.86?geo(p,S,s,T,A,B):k<.96||S.y>S.x?flow(p,S,s,T,A,B):clock(p,S,s,A);
  // 走近了看得见一粒粒灯珠，平均亮度不变
  float g=1.-smoothstep(.035,.10,wq);if(g>0.){vec2 q=fract(vM/.32)-.5;c.rgb*=mix(1.,1.75*(1.-smoothstep(.20,.46,length(q))),g*.75);}
 }else c=vec4(0.);
 // 屏外一圈：光映在墙面上，往外衰减
 vec2 o=max(vec2(-dx,-dy),0.);float r=length(o),halo=vS.w>0.?exp(-r/(vS.w*.24))*(1.-smoothstep(vS.w*.6,vS.w,r))*.010:0.;vec3 hl=A*lit*halo*(1.-day);
 float al=c.a*in_*mix(uGain.z,.93,1.-day);vec3 em=mix(hl,c.rgb,in_)*mix(uGain.y,uGain.x,day)*vK;al*=min(vK,1.);
 vec3 Tr,L=airTo(eRel,gl_FragCoord.xy*uVp,jitN(),Tr);gl_FragColor=vec4(em*Tr+L*al,al);}`;

export class Screens {
  private mount?: Mount; private g?: THREE.InstancedBufferGeometry; private m?: THREE.ShaderMaterial; private tw?: THREE.DataTexture; private tp?: THREE.Texture; private d?: Float32Array; private n = 0; total = 0; shown = 0; bytes = 0;
  constructor(private w: World, h: Holo, type: Uint8Array, ads: ImageBitmap) {
    const g = this.g = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(h.d, STRIDE); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); ['iA', 'iB', 'iC', 'iD'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); g.instanceCount = this.total = this.shown = h.n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 21000);
    this.d = h.d; const t = this.tw = new THREE.DataTexture(type as Uint8Array<ArrayBuffer>, COLS * CELL, ROWS * CELL, THREE.RedFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; const pt = this.tp = new THREE.Texture(ads); pt.flipY = false; pt.minFilter = THREE.LinearMipmapLinearFilter; pt.generateMipmaps = true; pt.needsUpdate = true; pt.onUpdate = () => { ads.close(); pt.onUpdate = null; }; this.bytes = h.d.byteLength + type.byteLength * 1.34 + ads.width * ads.height * 5.34;
    const m = this.m = new THREE.ShaderMaterial({ name: '楼面全息屏', uniforms: { ...LU, tW: { value: t }, tP: { value: pt }, uPics: { value: 1 }, uHour: { value: 12 }, /** 白天亮度、夜里亮度、白天的不透明度 */ uGain: { value: new THREE.Vector3(.42, .0075, .6) } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    const o = new THREE.Mesh(g, m); o.renderOrder = 8; o.castShadow = o.receiveShadow = false; o.userData.noShadow = true; this.mount = w.mount(o, KEY, 0, DECK, 0, { radius: 21000, castShadow: false, minPx: 2 });
  }
  /** dist：镜头离最近的楼多远（米）。太小的屏整段不画 */
  update(dist: number) { const { m, g, w } = this; if (!m || !g || !this.d) return; m.uniforms.uHour.value = w.hour; const px = Math.tan(w.camera.fovY / 2) / (w.camera.viewH / 2) * Math.max(dist, 0); g.instanceCount = this.shown = upTo(this.d, px * .35); this.n = this.shown; }
  set visible(v: boolean) { if (this.mount) this.mount.visible = v; }
  dispose() { this.mount?.dispose(); this.g?.dispose(); this.m?.dispose(); this.tw?.dispose(); this.tp?.dispose(); this.mount = this.g = this.m = this.tw = this.tp = this.d = undefined; }
}
