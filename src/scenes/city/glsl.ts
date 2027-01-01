import { LY } from './styles.ts';
import { EARTH } from './pal.ts';
import { EMIT, MAT, lin } from '../../shared/style.ts';
import { BOX_VS } from './boxmesh.ts';
const v3 = (c: readonly number[], k = 1) => `vec3(${c.map(v => (v * k).toFixed(4)).join(',')})`;
// 城市着色器。一份程序画全部建筑、道路、车辆和树：窗格按样式表解析计算，远处自动滤成平均色，近处有窗洞进深、室内、破窗和天空反射。
export const VERT_PARS = /* glsl */`
#ifdef BOXES
${BOX_VS}
#else
attribute vec4 aN,aA,aB,aC;attribute vec2 aU;
#endif
flat varying vec3 vS;flat varying vec3 vUp;varying float vAO;varying vec2 vM;varying vec4 vT;varying vec4 vW;varying vec3 vO;
vec3 cityS(){return vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));}
`;
/** 网格矩阵带着量化的缩放，法线要先乘上它，标准流程里的逆转置才会抵消。方块楼没有这层缩放 */
export const VERT_N = /* glsl */`
#ifdef BOXES
boxAt();objectNormal=bN.y>.5?bN:normalize(bR*(bN/bE));
#else
objectNormal*=cityS();
#endif
`;
export const VERT = /* glsl */`
#ifdef BOXES
{transformed=bR*bP+bT;vec4 aA=un8(bD.x),aB=un8(bD.y),aC=un8(bD.z),aD=un8(bD.w);vec3 e=bE;bool top=bN.y>.5;vec3 a=floor(aA.xyz*255.+.5);float rf=floor(aD.w*255.+.5);
vM=top?vec2(bP.x*e.x,-bP.z*e.z):vec2(bU*2.*(abs(bN.x)>.5?e.z:e.x),bP.y*e.y-2.5);vS=top?vec3(mod(rf,128.),rf>127.5?float(SI_ROOFG):float(SI_ROOF),a.z):a;vAO=top?1.:mix(aA.w,1.,bP.y);
vT=vec4(pow(top?aD.rgb:aB.rgb,vec3(2.2)),aB.a);vW=vec4(aC.xyz,aC.w*(top?.8:1.));vO=transformed;}
#else
{float k=floor(aN.w*127.+.5),v=floor(k/11.);vM=aU*32767.*exp2(-vec2(k-11.*v,v)-2.);}
vS=floor(aA.xyz*255.+.5);vAO=aA.w;vT=vec4(pow(aB.rgb,vec3(2.2)),aB.a);vW=aC;vO=transformed*cityS();
#endif
vUp=normalize((modelViewMatrix*vec4(0.,1.,0.,0.)).xyz);
`;
export const FRAG_PARS = /* glsl */`
precision highp sampler2DArray;
flat varying vec3 vS;flat varying vec3 vUp;varying float vAO;varying vec2 vM;varying vec4 vT;varying vec4 vW;varying vec3 vO;
uniform sampler2D uSty,uNz,uFb,uPost,uFont;uniform sampler2DArray uC,uN,uR;uniform vec4 uLay[NLAY];uniform float uReady,uDay,uFade,uCityT,uGrey;uniform vec3 uSunV;
const vec3 TECH=${v3(EMIT.tech)},LIFE=${v3(EMIT.life)},FLESH=${v3(lin(MAT.flesh))},FLESHD=${v3(lin(MAT.fleshDark))},SCARLET=${v3(lin(MAT.scarlet))},GRAPH=${v3(lin(MAT.graphite))},RUST=${v3(lin(MAT.rust))},OLIVE=${v3(lin(MAT.olive))},STRAW=${v3(lin(MAT.straw))},SOIL=${v3(EARTH.map(v => v ** 2.2))};
float cRough,cMetal,cAO;vec3 cN,cEm;
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uNz,(i+f+.5)*.00390625,0.).r;} // 格点随机值存在 256 见方的贴图里，比现算四次哈希快得多
#ifdef CITY_FAR
float fb(vec2 p){return mix(.5,vn(p),.7);} // 最远一级：每栋楼只有几个像素，噪声只取一层，不读细节贴图，不算室内
#else
float fb(vec2 p){return textureLod(uFb,p*.015625,0.).r;} // 三层噪声预先叠好，64 个单位一循环
#endif
// 周期矩形脉冲的解析滤波：窗户小于一个像素时自动变成平均覆盖率，不闪烁
float pul(float x,float a,float b,float w){float d=b-a;vec2 X=vec2(x-w*.5,x+w*.5),F=floor(X)*d+clamp(fract(X)-a,0.,d);return(F.y-F.x)/w;}
/* 理想城的霓虹色 */vec3 neo(float k){k=floor(k*7.);return k<2.?vec3(.10,.62,1.):k<3.?vec3(.55,.80,1.):k<4.?vec3(.40,.22,1.):k<5.?vec3(1.,.12,.42):k<6.?vec3(1.,.50,.12):vec3(.78,.14,1.);}
float ln(float x,float c,float hw,float w){return clamp((hw+w*.5-abs(x-c))/w,0.,1.)*min(1.,2.*hw/w);}
// 天空与对面楼群的反射，单位与场景辐亮度一致
/** 阴雨天的天空是一片暗灰，玻璃和钢板里映出来的也是 */
vec3 dull(vec3 s){return mix(s,vec3(.34,.36,.385)*dot(s,vec3(.33)),uGrey);}
vec3 sky(vec3 R){float k=dot(R,vUp);vec3 s=mix(vec3(.62,.72,.84),vec3(.13,.27,.56),sqrt(clamp(k,0.,1.)))*(.0022+.75*uDay*uDay*uDay);/* 夜里和引擎的星光、月光天空同一量级，否则没人住的楼窗户比墙亮，像开着灯 */s=dull(s);vec3 a=normalize(R-vUp*k+1e-5);float az=a.x*3.+a.z*2.;float h=.05+.34*h2(vec2(floor(az*9.),3.))*step(.25,h2(vec2(floor(az*9.),8.)));return mix(vec3(.10,.105,.11)*(.004+uDay*uDay*uDay)*(1.-.6*uGrey),s,smoothstep(h-.01,h+.015,k));}
/** 朝上的石板、钢板用的反射：楼群只取平均的明暗。板面是哑光的，映出一栋栋边缘清楚的楼就成了地上一排跟着视角滑动的方块影子 */
vec3 skyB(vec3 R){float k=dot(R,vUp),d=uDay*uDay*uDay;vec3 s=mix(vec3(.62,.72,.84),vec3(.13,.27,.56),sqrt(clamp(k,0.,1.)))*(.0022+.75*d);s=dull(s);return mix(s,vec3(.10,.105,.11)*(.004+d)*(1.-.6*uGrey),.75*clamp((.39-k)/.34,0.,1.));}
vec4 T0,T1,T2,T3,T4;
/** 中等尺度的明暗。取一次贴图，只在用到的地方调用；写成 if，免得显卡把两边都算一遍 */
float md(vec2 p,float px){if(px<2.5)return mix(fb(p),.5,smoothstep(.6,2.5,px));return .5;}
#define ST(i) texelFetch(uSty,ivec2(i,S),0)
// 标线剩下的部分。路面不会熏黑，soot 这一路在路面上改记“标线磨掉了多少”
#define KEEP smoothstep(.12,.42,fb(vM*vec2(.9,.35)+seed)+.32-wear*.42*(1.-soot)-soot*.78)*(1.-.35*soot)*(1.-step(.99,soot))
// 发光面白天要看得见，夜里不能刺眼：强度随日光收放
#define NG mix(.10,1.,uDay)
#define LGRASS ${LY.grass}
`;
/** 替换 color_fragment：算出反照率、法线、粗糙度、遮蔽、自发光。
 * 贴图能不取就不取：样式表按种类取；先定窗户盖住多少，整个像素都是玻璃时不算墙面；噪声的权重为零时不查。
 * 改动后用 node tools/facade.mjs 与旧版逐像素比较，并看每种样式取了几次贴图。 */
export const FRAG = /* glsl */`
{
{float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(uFade>0.?ig>=uFade:ig<-uFade)discard;}
 int L=int(vS.x+.5),S=int(vS.y+.5);float seed=vS.z;T0=ST(0);
 int K=int(T0.x+.5);vec3 N=normalize(vNormal),V=normalize(vViewPosition);vec3 tint=vT.rgb;float wear=vT.a,green=vW.x,soot=vW.y,lit=vW.z,hive=vW.w;
 vec2 dx=dFdx(vM),dy=dFdy(vM);float px=max(length(dx),length(dy));float up=dot(N,vUp);cRough=.88;cMetal=0.;cAO=vAO;cEm=vec3(0.);cN=N;
 // 切线标架由屏幕导数求出，倾斜和倒伏的楼也正确
 vec3 px_=dFdx(-vViewPosition),py_=dFdy(-vViewPosition),r1=cross(py_,N),r2=cross(N,px_);vec3 Tg=r1*dx.x+r2*dy.x,Bg=r1*dx.y+r2*dy.y;float im=inversesqrt(max(max(dot(Tg,Tg),dot(Bg,Bg)),1e-20));Tg*=im;Bg*=im;
 vec4 LI=uLay[L];vec2 tuv=vM/LI.w;vec3 det=vec3(1.);
 float wall=1.-smoothstep(.3,.7,abs(up));vec2 mg=wall>.5?vec2(vM.x+seed*7.3,vM.y):vO.xz;
 // 窗户：先算这个像素有多少被窗户盖住（M）、近处能不能看到窗洞侧壁，再决定墙面要不要算
 bool win=K>=1&&K<=4,sec=K==4,shop=false,side=false,skin=K!=7&&K!=8&&K!=10&&K!=12&&K!=13;float fh=T0.y,bay=T0.z,flow=0.,seamL=0.,M=0.,nr=0.,mech=0.,rec=0.;vec3 seamC=vec3(1.);vec2 q=vec2(0.),w=vec2(1.),id=vec2(0.),a=vec2(0.),b=vec2(1.);vec3 dt=vec3(0.,0.,1.);
 if(win){T1=ST(1);T4=ST(4);
  float gf=floor(T0.w/fh+.5);q=vM/vec2(bay,fh);w=max(vec2(length(vec2(dx.x,dy.x))/bay,length(vec2(dx.y,dy.y))/fh),vec2(.002));id=floor(q);
  shop=id.y>=0.&&id.y<gf;float ww=T1.x,wh=T1.y,wy=T1.z;rec=T1.w;if(shop&&!sec){ww=.88;wh=.76;wy=.5;rec=.5;}
  float by=T4.w;if(by>0.&&!sec){float r=mod(id.y+floor(by*.5),by);mech=step(r,.5);}
  if(T4.x<-.5&&T4.x>-1.5&&!shop){float f=vn(id*vec2(.055,.022)+seed*3.1)*.72+vn(id*vec2(.21,.06)+seed)*.28;ww*=.16+1.7*smoothstep(.26,.74,f);}
  if(T4.x<-2.5&&T4.x>-3.5){float f=vn(vec2(vM.x*.017+seed,id.y*.16+seed*2.3))*.75+vn(vec2(vM.x*.041,id.y*.31+seed))*.25;wh=.1+.84*smoothstep(.22,.78,f);wy=.5+.12*(vn(vec2(vM.x*.02+7.,id.y*.2+seed))-.5);}
  a=vec2(.5-ww*.5,wy-wh*.5);b=vec2(.5+ww*.5,min(wy+wh*.5,.985));if(sec){a=vec2(.045,.02);b=vec2(.955,.9);}
  M=pul(q.x,a.x,b.x,w.x)*pul(q.y,a.y,b.y,w.y)*(sec?1.:step(0.,vM.y))*(1.-mech);if(T4.x<-1.5&&T4.x>-2.5){vec2 g=vec2(vM.x/38.4,vM.y/57.6);float wd=max(w.x*bay/38.4,w.y*fh/57.6);M*=(1.-ln(fract(g.x+g.y),.5,.034,wd))*(1.-ln(fract(g.x-g.y),.5,.034,wd));}nr=1.-smoothstep(.10,.34,max(w.x,w.y));
  /* 清泉市的流线陶瓷带，和 core/form.ts 的 wave、rib 是同一个式子 */if(T0.w<-.5){float qy=(vM.y+16.*sin(vM.x*.0165+seed)+7.*sin(vM.x*.041-vM.y*.006+seed*2.))/58.,kq=floor(qy),wd=.1+.05*sin(vM.x*.012+kq*1.7+seed),aw=max(length(vec2(dFdx(qy),dFdy(qy))),1e-4)*2.;flow=clamp((wd-abs(fract(qy)-.5)*2.)/aw+.5,0.,1.);float dl=(fract(qy)-.5)*2.+wd;seamL=(clamp(dl/aw+.5,0.,1.)-clamp((dl-.03)/aw+.5,0.,1.))*step(T4.x,0.)*(1.-uDay)*clamp(.055/aw,.05,1.);vec3 gc=ST(3).rgb;seamC=mix(mix(vec3(1.),gc/max(.001,max(gc.r,max(gc.g,gc.b))),.62)*1.15,LIFE,step(h1(vec3(kq,seed,9.)),.1));/* 夜里每条陶瓷带的下沿有一道细灯，颜色跟着玻璃走；远处不到一个像素宽，按宽度减弱 */M*=1.-flow;}
  dt=vec3(dot(-V,Tg),dot(-V,Bg),max(dot(V,N),.06));dt.xy/=max(length(Tg),.2);
#ifndef CITY_FAR
  if(nr>0.&&M>.01&&!sec){vec2 sz=vec2(bay,fh),e=fract(q)*sz+dt.xy/dt.z*rec,i=step(a*sz,e)*step(e,b*sz);if(T0.w<-.5)i.x=1.;side=i.x*i.y<.5;}
#endif
  skin=M<.998||side||sec||wall<.3;
 }
 float g1=.5;vec3 col=tint;bool tin=L==${LY.corrugated}||L==${LY.rust};float rf=L==${LY.rust}?.5:.36;
 if(skin){
#ifndef CITY_FAR
  if(uReady>.5&&px<.9){vec3 c=textureGrad(uC,vec3(tuv,float(L)),dx/LI.w,dy/LI.w).rgb;float k=L==${LY.rubble}?smoothstep(.05,.22,px):smoothstep(.45,.9,px);det=clamp(c/max(LI.rgb,.02),0.,3.);
   if(tin){rf=mix(L==${LY.rust}?smoothstep(.08,.26,c.r-c.b):smoothstep(-.18,.05,c.r-c.b),rf,k);det=vec3(mix(clamp(dot(c,vec3(.45)),.45,1.25),.8,k));}
   else det=mix(mix(vec3(dot(det,vec3(.333))),det,.6),vec3(1.),k);}
#endif
  g1=fb(mg*.07+seed);
  // 铁皮：贴图只用来分漆面和锈斑，漆用自己的颜色，锈就是锈色。直接相乘的话，浅色漆会乘出一格格粉红。锈多锈少看新旧和大片的深浅，不跟着贴图重复；离远了贴图里的锈点会排成一格一格，提前淡掉
  if(tin){float sh=mix(h1(vec3(floor(vM.x/.96),floor(vM.y/2.6),seed)),.5,smoothstep(.4,1.2,px)),rv=mix(rf,.35,smoothstep(.06,.28,px))*.22+smoothstep(.36,.64,fb(mg*vec2(.33,.19)+seed*1.7))*.5+smoothstep(.36,.64,g1)*.2+(sh-.5)*.26,rt=1.04-.52*wear,ra=smoothstep(rt-.07,rt+.12,rv);col=mix(tint*(.74+.3*g1+.22*sh),RUST*(.45+.6*det.r),ra*.88);det=vec3(1.);}
  else{float cl=1.-smoothstep(.062,.085,wear);col=tint*mix(vec3(1.),det,(L==${LY.rust}?.6:.85)*(1.-.85*cl))*mix(.8+.4*g1,.97+.06*g1,cl);if(L==${LY.rubble})col*=.62+.5*fb(mg*.19+seed*.7)+.26*fb(mg*.83);}
 }
 float vines=0.;vec2 gn=vec2(0.);float glassy=0.;
 if(K==7){vec4 t=vec4(LI.rgb,1.);if(uReady>.5)t=textureGrad(uC,vec3(vM,float(L)),dx,dy);float mip=max(0.,log2(max(px*512.,1.)));if(t.a*(1.+mip*.25)<.42)discard;col=tint*clamp(t.rgb/max(LI.rgb,.02),.3,2.2)*(.75+.5*h1(vec3(seed,floor(vM*2.))))*vec3(.44,.56,.36)/* 和野外的树同一个颜色：叶子只反射一成左右的光，偏绿 */;if(!gl_FrontFacing)col*=.85;cRough=.72;float bk=max(0.,dot(-N,uSunV));cEm+=col*vec3(.9,1.,.35)*bk*.16*uDay*uDay*uDay*vAO;}
 else if(K==12){tint*=vec3(.50,.62,.42);float n=.5,m=.5;if(px<1.5)n=mix(fb(vM*1.5+seed),.5,smoothstep(.3,1.5,px));if(px<.5)m=mix(vn(vM*5.+seed),.5,smoothstep(.1,.5,px));float cl=mix(fb(vM*.36+seed*3.1),.5,smoothstep(1.2,5.,px));col=tint*(.7+.9*n)*(.75+.5*m)*(.42+1.16*smoothstep(.25,.75,cl));if(px<3.)cN=normalize(cN+(Tg*(cl-.5)+Bg*(vn(vM*.8+seed)-.5))*1.3*(1.-smoothstep(1.,3.,px)));cAO=(.5+.5*cAO)*(.7+.4*n);if(px<.6)cN=normalize(N+(Tg*(vn(vM*4.+9.)-.5)+Bg*(vn(vM*4.+31.)-.5))*1.1*(1.-smoothstep(.1,.6,px)));cRough=.8;}
 else if(K==8){col=vec3(.75,.72,.65);cEm+=LIFE*(vW.z*mix(1.3+min(9.,px*5.),.0,smoothstep(.05,.35,uDay)));}
 else if(win){
  float cell=h1(vec3(id,seed)),grp=h1(vec3(floor(id/vec2(3.,2.)),seed+9.));float wv=1.-smoothstep(.25,1.4,max(w.x,w.y));
  // 立面分格：巨楼有竖肋和水平接缝；预制板有板缝
  if(K==3&&T4.x<-.5){col*=1.-.3*pul(q.y,.0,.012,w.y)*(1.-smoothstep(.2,.8,w.y))-.22*pul(vM.x/9.6,.0,.006,w.x*bay/9.6);}else if(K==3){float rib=pul(q.x*.25,.0,.11,w.x*.25);col*=mix(1.,.78,rib);col*=1.-.4*pul(q.y,.0,.05,w.y)*(1.-smoothstep(.2,.8,w.y));}
  if(T0.w<-.5)col*=mix(.6,1.,flow);/* 楼板的边比陶瓷带暗 */
  if(!sec&&S==SI_PANEL)col*=1.-.45*(1.-(1.-pul(q.x,.0,.012,w.x))*(1.-pul(q.y,.0,.014,w.y)));
  // 理想城的灯幕：嵌在外壳里的彩色光，夜里才亮。两成是一层层向上走的横线，四成是整面会动的画面，一成半是竖线，其余只有窗灯（420、421）
  if(T4.x<-.5&&T0.w>-.5&&uDay<1.&&lit>.1&&vM.y>0.){float h=h1(vec3(seed,11.,2.)),t=uCityT,hy=w.y*fh,hx=w.x*bay,nt=(1.-uDay);vec3 c1=neo(h1(vec3(seed,5.,8.))),c2=neo(h1(vec3(seed,9.,4.))),e=vec3(0.);
   bool lan=abs(fh-4.75)<.01;/* 尖顶玻璃罩：灯装在底下，光往上渐渐暗下去，窗格挡出细线 */
   if(lan){float g=exp(-vM.y/26.),gx=pul(q.x,.035,.965,w.x),gy=pul(q.y,.03,.97,w.y);e=mix(vec3(.72,.88,1.),vec3(1.,.74,.48),step(.86,h1(vec3(seed,8.,1.))))*(.0012+.034*g)*(.35+.65*gx*gy)*(.82+.36*cell);}
   else if(h<.22){float s=24.*floor(1.+2.*h1(vec3(seed,2.,6.)));float up=fract(vM.y/300.-t*.09+seed*3.);e=mix(c1,c2,step(.5,h1(vec3(floor(vM.y/s/6.),seed,1.))))*ln(mod(vM.y,s),s*.5,.4,hy)*(.3+1.5*smoothstep(.0,.5,up)*(1.-smoothstep(.5,.55,up)))*.5;}
   else if(h<.62){ // 四成的楼外墙是租出去的全息屏（420）：一块块竖屏，里面是数据柱、宽光带、转动的圆环，或者一整列往上升的斜纹
    float W=57.6,Hh=134.4,n=floor(vM.y/Hh),on=step(.36,h1(vec3(n,seed,21.))),kd=h1(vec3(n,seed,4.));vec2 P=vec2(fract(vM.x/W+.5),fract(vM.y/Hh)),wp=vec2(hx/W,hy/Hh);
    if(kd<.28){float c=floor(P.x*18.),b=.1+.8*vn(vec2(c*.5+seed*9.,t*.35));e=c1*ln(fract(P.x*18.),.5,.3,wp.x*18.)*(1.-smoothstep(b-wp.y,b+wp.y+.004,P.y))*(.25+.75*P.y/b);}
    else if(kd<.52){/* 圆环：三道弧各转各的，中间一个亮盘 */vec2 u=(P-vec2(.5,.56))*vec2(W,Hh)/W;float d=length(u),a=atan(u.y,u.x),px=max(wp.x,.004);for(int i=0;i<3;i++){float R=.17+.1*float(i),z=a+t*(.25-.2*float(i))+seed*6.;e+=mix(c1,c2,float(i)*.5)*(1.-smoothstep(.012,.016+px,abs(d-R)))*smoothstep(-.2,.1,sin(z*(1.+float(i))));}e+=c1*(1.-smoothstep(.075,.085+px,d))*.8+c2*.015*(.4+P.y);e+=c2*ln(fract(P.y*22.),.5,.22,wp.y*22.)*step(P.y,.16)*step(P.x,.25+.6*h1(vec3(floor(P.y*22.),n,seed)))*.7;}
    else if(kd<.72){float z=fract(P.y*3.5+abs(P.x-.5)*2.2-t*.22);e=mix(c1,c2,P.y)*(smoothstep(.0,.08+wp.y*3.5,z)*(1.-smoothstep(.34,.42+wp.y*3.5,z))*.62+.012);}
    else{float x=P.x*6.283,y=P.y*7.,k=0.,u1=y-2.2-1.1*sin(x+t*.5+seed*6.)-.5*sin(x*2.3-t*.37),u2=y-4.6-.9*sin(x*1.4-t*.42+seed*3.);k=.9*exp(-u1*u1*5.)+.7*exp(-u2*u2*7.);e=mix(c1,c2,clamp(P.y*1.2-.1,0.,1.))*(.02+.07*P.y*P.y+.6*k*(.6+.4*vn(vec2(P.x*20.,P.y*46.-t))));}
    e*=on*pul(P.x,.05,.95,wp.x)*pul(P.y,.04,.96,wp.y)*.2*mix(.6+.4*step(.25,fract(vM.y/2.4)),.9,smoothstep(.4,1.5,hy));}
   else if(h<.78){float dn=fract(vM.y/220.+t*.12+h1(vec3(floor(vM.x/19.2),seed,3.)));e=c1*ln(mod(vM.x,19.2),9.6,.3,hx)*(.35+1.6*smoothstep(.0,.04,dn)*(1.-smoothstep(.04,.3,dn)))*.5;}
   if(!lan)e+=col*mix(vec3(.0009,.0012,.0022),vec3(.0085,.0060,.0100),exp(-vM.y/140.))*(.55+.45*clamp(1.-N.y,0.,1.));/* 满城的光把楼身照亮一点：靠街面的一截最亮，越往上越暗 */
   cEm+=e*nt;}
  if(mech>0.){col=mix(col,tint*.34*(.7+.5*pul(vM.y*2.,.0,.5,w.y*fh*2.)),.85);if(lit>0.){float wq=max(length(vec2(dx.x,dy.x))/5.,.002);cEm+=TECH*lit*(1.-uDay)*step(h1(vec3(floor(vM.x/5.),id.y,seed)),lit*.22)*pul(vM.x/5.,.3,.62,wq)*pul(q.y,.36,.52,w.y)*NG*2.4;}}
  float f0=T0.w<-.5?.10:T4.x<-.5?.34:K==2||K==3?.19:.05,fres=f0+(1.-f0)*pow(1.-clamp(dot(V,N),0.,1.),5.);float brkP=T4.x*clamp(wear*1.5-.1,wear<.08?0.:.02,1.6)*mix(1.,.05,smoothstep(.12,.3,lit));/* 磨损不到 .08 的是新楼，没有破窗；亮灯多的楼有人住，窗户会补上，墙面可以旧 */
  // 远处：平均玻璃色
  vec3 cIn=vec3(0.),eIn=vec3(0.),nIn=N;float roIn=.35,aoIn=1.;if(M>0.){T2=ST(2);T3=ST(3);
  float bAvg=clamp(brkP*(.6+.8*grp),0.,.95);vec3 Rf=reflect(-V,N);vec3 dark=mix(vec3(.035,.04,.045),T2.rgb*.25,.25)*(sec?1.3:1.);vec3 farC=T0.w<-.5?mix(T3.rgb*.42,T4.x>1.5?vec3(.082,.076,.066)/* 荒了两百年：房间里积满灰 */:vec3(.016),bAvg)*(.72+.56*grp):mix(dark,vec3(.02),bAvg*.5)+T2.rgb*.03;float gr=(1.-bAvg)*T3.w*(sec?0.:1.);
  vec3 farE=vec3(0.),lampC=vec3(0.);float on=0.;if(M>.002){if(nr<1.)farE=(T0.w<-.5?skyB(Rf)*mix(1.,.35+1.9*smoothstep(.25,.8,vn(vec2(vM.x*.021+seed,vM.y*.0052)))/* 往下映出来的是对面的楼：一条一条，有明有暗 */,clamp((.3-dot(Rf,vUp))/.3,0.,1.))*mix(vec3(1.),T3.rgb/max(.02,dot(T3.rgb,vec3(.3,.5,.2)))*.95,.7)*1.45/* 玻璃自己的颜色也染到反光上，几种楼才分得开 */:sky(Rf))*fres*gr*.8;if(uDay<1.&&lit>0.&&!sec){float bv=h1(vec3(seed,3.,7.)),nightP=(abs(fh-4.75)<.01?.15:1.)*T4.y*lit*(1.-uDay)*(wear<.08?.62+.6*bv:bv<.28?.06:K==1?.45+.8*bv:.25+.95*bv)/* 有的楼早早熄灯，有的几乎全亮 */;float lf=step(h1(vec3(floor(id.x/6.),id.y,seed+41.)),nightP*(K==1?1.3:.9));on=lf*step(cell,K==1?.75:.7);float wv2=1.-smoothstep(.5,1.6,max(w.x/6.,w.y));lampC=(T4.x<-.5?mix(TECH*.5+.02,mix(LIFE,TECH,.35)*.5+.02,step(.62,h1(vec3(id.y,floor(id.x/6.),seed+7.)))):K==2||K==3?TECH*1.5+.05:LIFE*1.35+.05)*(.6+.8*h1(vec3(id.yx,seed+3.)));float lq=exp2(max(0.,floor(log2(max(w.x/6.,w.y)*1.7)))),farL=mix(step(h1(vec3(floor(id.x/6./lq),floor(id.y/lq),seed+43.+lq)),nightP*.5)*.74,nightP*.13,smoothstep(5.,20.,px));if(T0.w<-.5){/* 灯是一段段顺着楼身的长带，两头慢慢暗下去；离远了取平均 */on=smoothstep(.60,.78,vn(vec2(vM.x*.034+seed*3.,id.y*7.37+seed)))*lit*(1.-uDay)*step(T4.x,0.);lf=on/.7;float lz=exp2(max(0.,floor(log2(max(w.y,.01)*1.25)))),lh=h1(vec3(floor(vM.x/(20.*lz)+h1(vec3(floor(id.y/lz),seed,2.))),floor(id.y/lz),seed+lz));farL=(.03+1.5*pow(smoothstep(.66,1.,lh),2.))*(.12+1.1*smoothstep(.34,.72,vn(vec2(vM.x*.012+seed,vM.y*.009+seed*2.))))*lit*(1.-uDay)*step(T4.x,0.);wv2=1.-smoothstep(.06,.26,w.y);on=mix(farL,on,wv2);lampC=mix(LIFE*.9,mix(LIFE,TECH,.4)*.7,step(.8,h1(vec3(floor(id.y/3.),seed,7.))))*(.55+.45*vn(vec2(vM.x*.11,id.y*3.1)));lampC=mix(lh>.965?LIFE:seamC*.9,lampC,wv2);}farE+=lampC*mix(mix(farL,lf*.7,wv2),on,wv)*(T0.w<-.5?.2:K==1?.22:.11);}farC*=.8+.5*cell*wv;}
  cIn=farC;eIn=farE;
  #ifndef CITY_FAR
  if(nr>0.&&M>.01){ // 近处：窗洞进深 → 窗框 → 玻璃或破洞 → 室内
   vec2 sz=vec2(bay,fh),m=fract(q)*sz,A=a*sz,B=b*sz;if(sec)rec=0.;vec2 p=m+dt.xy/dt.z*rec;if(T0.w<-.5)p.x=mod(p.x,bay);vec3 cN2=N,c2,e2=vec3(0.);float ro=.8,ao=1.;
   if(side){float vx=1.-step(A.x,p.x)*step(p.x,B.x);c2=col*(vx>.5?.62:(p.y>B.y?.36:.8));cN2=normalize(N*.35+(vx>.5?Tg*sign(-dt.x):Bg*sign(-dt.y))*.8);ao=.62;}
   else{
    vec2 ps=clamp((p-A)/(B-A),0.,.999);float nm=T2.w+1.;if(shop)nm=3.;float ix=floor(ps.x*nm);float ph=h1(vec3(id*vec2(3.,1.)+ix,seed+17.));vec2 e=min(p-A,B-p);float mx=abs(fract(ps.x*nm+.5)-.5)/nm*(B.x-A.x);float fw=sec?0.:.055;float fr=sec?0.:max(1.-smoothstep(fw,fw+w.x*bay+.005,T0.w<-.5&&T4.x<0.?e.y:min(e.x,e.y)),nm>1.5?1.-smoothstep(fw*.5,fw*.5+w.x*bay+.005,mx):0.);if(K==1&&T2.w>.5&&!shop){float tr=abs(ps.y-.68)*(B.y-A.y);fr=max(fr,1.-smoothstep(.025,.03+w.y*fh,tr));}
    bool bro=sec||ph<brkP;
    // 室内盒子
    float D=sec?T1.w:3.6+3.*cell;vec3 ro3=vec3(p,0.);vec2 lo=vec2(0.,sec?.02*fh:.0),hi=vec2(bay,fh*(sec?.9:.94));vec2 tt=vec2(dt.x>0.?hi.x-p.x:p.x-lo.x,dt.y>0.?hi.y-p.y:p.y-lo.y)/max(abs(dt.xy),1e-4);float tz=D/dt.z,t=max(min(min(tt.x,tt.y),tz),0.);vec3 H=vec3(p+dt.xy*t,dt.z*t);vec3 rc=mix(vec3(.42,.40,.37),mix(vec3(.38,.42,.40),vec3(.46,.42,.36),h1(vec3(id,seed+5.))),.7);
    float fall=exp(-H.z*(sec?.26:.42));vec3 ic=rc*(t==tz?.8:(t==tt.x?.62:(dt.y>0.?.85:.42+.3*vn(H.xz*2.))));if(t==tz){float dr=step(abs(H.x-bay*(.25+.5*cell)),.5)*step(H.y,2.1);ic*=1.-.8*dr;}if(T4.x<-.5)ic=mix(ic,vec3(.62,.65,.68),.6);ic*=sec?.30+.62*fall:(T4.x<-.5?.42+.6*fall:.10+.72*fall);ic*=.75+.4*vn(H.xy*1.3+seed);if(sec){ic*=mix(1.,.6,vn(H.xz*.8));}
    vec3 il=lampC*on*(1.-.45*H.z/D)*(T0.w<-.5?.36:K==1?.34:.16)*(sec?0.:1.);
    if(T4.x<-.5){float kx=fract(H.x*.37+cell*7.);il*=(.35+1.5*ic.r)*(1.-.55*step(H.y,.9+.5*cell)*step(.35,kx))*(.8+.35*h1(vec3(id.yx,ix+seed)));}/* 新楼的亮窗里看得见家具的影子和墙面的深浅 */
    float cu=step(ph,T4.z*.9)*(sec||shop?0.:1.);float cw=ps.x<.5?ps.x:1.-ps.x;float cv=cu*step(cw,.16+.34*fract(ph*37.));vec3 cc=mix(vec3(.55,.52,.46),mix(vec3(.4,.45,.5),vec3(.5,.35,.28),fract(ph*91.)),.5)*(.6+.4*sin(p.x*42.+ph*20.)*.5)*(1.-wear*.4);
    vec3 inn=mix(ic*(T4.x<-.5?.95:.55),cc*.55,cv);il=mix(il,il*cc,cv);
    if(bro){ // 残留的玻璃尖角
     c2=inn;e2=il;float sh=vn(vec2(atan(ps.y-.5,ps.x-.5)*3.5+ph*40.,1.))*.5+.05;float ed=min(min(ps.x*nm-ix,1.-(ps.x*nm-ix)),min(ps.y,1.-ps.y)*1.4);if(!sec&&ed<sh*(T4.x>1.2?.13:.42)/* 样式里 brk 大于 1.2 的是全空的窗，框边只剩一点渣 */){vec3 Rg=reflect(-V,N);c2=mix(c2,vec3(.12),.3);e2+=sky(Rg)*(fres+.05)*.8;ro=.12;}ao=sec?.75:.8;}
    else{vec3 Ng=normalize(N+(Tg*(h1(vec3(id,ix+seed))-.5)+Bg*(h1(vec3(id.yx,ix+seed+4.))-.5))*.035+Tg*(vn(p*1.7+ph*9.)-.5)*.006*smoothstep(.065,.14,wear)/* 再大的话，映出的楼影会扭成破洞的样子 */);vec3 Rg=reflect(-V,Ng);float dirt=clamp(wear*.75*(.25+vn(vec2(p.x*3.+ph*31.,p.y*.8))),0.,.8);c2=mix(inn*(T0.w<-.5?.05+T3.rgb*1.5:.45+T3.rgb*4.),vec3(.30,.29,.26),dirt*.55);e2=il*(1.-dirt*.4)+(T0.w<-.5?skyB(Rg):sky(Rg))*min(1.,fres+(T0.w<-.5?0.:.06))*T3.w*(1.-dirt*.7);cN2=Ng;ro=.08+.4*dirt;glassy=1.;}
    if(fr>0.){c2=mix(c2,T2.rgb*.7*(.7+.4*md(mg*.43+seed*1.7,px)),fr);e2*=1.-fr;ro=mix(ro,.6,fr);cN2=normalize(mix(cN2,N,fr));}
    ao*=.55+.45*smoothstep(0.,rec*1.2+.02,(T0.w<-.5?e.y:min(e.x,e.y))+(B.y-p.y)*.3);
   }
   cIn=mix(farC,c2,nr);eIn=mix(farE,e2,nr);nIn=cN2;roIn=mix(.35,ro,nr);aoIn=mix(1.,ao,nr);
  }
#endif
  }
  // 窗台线与窗下水渍
  float sill=pul(q.y,a.y-.05,a.y,w.y)*pul(q.x,a.x-.02,b.x+.02,w.x)*(1.-M)*(sec||K==2?0.:1.);col=mix(col,col*1.18,sill*nr);
  if(!sec&&M<.998&&wv>0.&&fract(q.y)<=a.y){float dq=pul(q.x,a.x,b.x,w.x)*smoothstep(0.,a.y,fract(q.y))*wear*wv;if(dq>0.)col*=1.-.38*dq*vn(vec2(vM.x*4.,id.y*3.));}
  if(sec)col=mix(tint*.95,tint*.6,md(mg*.43+seed*1.7,px))*det; // 楼板断面
  // 破窗上方熏黑
  float bs=step(grp,soot*.55)*wv;col*=1.-.72*bs*(1.-smoothstep(.0,.55,fract(q.y)));
  col=mix(col,cIn,M);cEm+=eIn*M;cEm+=seamC*1.7*seamL;cRough=mix(cRough,roIn,M);cN=normalize(mix(N,nIn,M*nr));cAO*=mix(1.,aoIn,M);vines=1.-M*.55;
 }
 else if(K==5){ // 路面：u 为到中线的距离，v 沿路
  float lw=T0.y,n=T0.z,st=T0.w>9.5?9.:min(T0.w,8.),u=vM.x,v=vM.y,au=abs(u),wu=max(length(vec2(dx.x,dy.x)),.01),wv=max(length(vec2(dx.y,dy.y)),.01);float hw=lw*n;vec3 wh=vec3(.62,.61,.57),ye=vec3(.55,.40,.10);
  float tr=st==8.?1.:1.-.10*(ln(mod(au,lw),lw*.27,.35,wu+.2)+ln(mod(au,lw),lw*.73,.35,wu+.2));col*=tr;col*=st==8.?.97+.06*fb(vM*.13+3.):.82+.36*fb(vM*.13+3.);
  if(st==6.){float rut=ln(au,.85,.4,wu+.3);float rn=fb(vM*vec2(.5,.17)+seed);col=mix(col,col*.7,rut*smoothstep(.3,.62,rn)*.85);col*=.86+.3*fb(vM*.45+seed*2.3);col=mix(col,vec3(.10,.115,.05),min(1.,((1.-smoothstep(.0,.4,au))*.55+smoothstep(1.5,2.7,au+(rn-.5)*2.4))*(.05+.8*green)));}
  else if(st==3.){float sl=pul(v/.62,.0,.42,wv/.62)*step(au,1.3);if(sl>0.)col=mix(col,vec3(.105,.085,.07)*(.7+.6*md(mg*.43+seed*1.7,px)),sl);}
  else if(st==4.){float z=pul(u/1.,.0,.5,wu)*step(au,hw+3.);if(z>0.)col=mix(col,wh,z*KEEP*.85);}
  else if(st==8.){ // 磁悬浮道：车道正中一条导槽，分道和路边是嵌在地里的光带，光点顺着行车方向流动
   float jt=ln(mod(v,12.),6.,.018,wv),k=floor(au/lw+.5),gv=ln(mod(au,lw),lw*.5,.11,wu+.02),sep=ln(au,k*lw,.05,wu)*step(.5,k)*step(k,n-.5),mid=ln(au,.75,.06,wu),eg=ln(au,hw-.3,.1,wu);col*=(1.-.22*jt)*(.97+.06*h1(vec3(floor(v/12.),floor(u/lw),seed)));col=mix(col,col*.62,gv*.7);
   float dr=u>0.?1.:-1.,fl=fract(v/90.-dr*uCityT*.24+.37*floor(au/lw)),pu=smoothstep(.0,.16,fl)*(1.-smoothstep(.16,.19,fl));cEm+=(vec3(.62,.86,1.)*(eg*1.1+mid*.8+sep*.42)*(T0.w>8.5?.25:1.)+vec3(.35,.8,1.)*gv*pu*.7)*NG*1.5;
   if(T0.w>8.5){/* 走车的那种：单向两道，车从 v 小的一头开往大的一头；夜里车后拖一道光 */float L1=step(0.,u),sp=fract(v/64.-uCityT*(.62+.2*L1)+h1(vec3(seed,L1,3.))),da=(sp-.6)*64.,cr=1.-smoothstep(.85,1.15,abs(abs(u)-2.5)),id2=h1(vec3(floor(v/64.-uCityT*(.62+.2*L1)+h1(vec3(seed,L1,3.))),seed,L1)),on2=step(.25,id2),fr=smoothstep(.45,.8,px),/* 近处是真的车（new/traffic.ts） */cm=(1.-smoothstep(2.3,2.6,abs(da)))*cr*on2*fr*(1.-smoothstep(.8,2.2,px));col=mix(col,id2<.6?vec3(.72,.74,.76):id2<.85?vec3(.035,.045,.055):vec3(.62,.2,.06),cm);cRough=mix(cRough,.2,cm);cEm+=mix(vec3(.6,.85,1.),vec3(1.,.5,.16),step(.25,fract(seed*.5)))*smoothstep(.02,.6,sp)*step(sp,.64)*on2*(1.-smoothstep(.9,2.6,abs(abs(u)-2.5)))*mix(.12,1.,fr)*NG*4.4*mix(1.,.07,uDay)*mix(.16,1.,lit);}}
  else if(st==9.){ // 旧沥青里嵌的充电导轨：每条车道正中一道，光点顺着车流跑，有的段坏了不亮；路边红色的是计费线，分道是冷白的短灯
   float ln0=floor(au/lw),dr=u>0.?1.:-1.,sg=floor(v/36.),ok=step(.24,h1(vec3(sg,ln0*dr+7.,seed))),gv=ln(mod(au,lw),lw*.5,.1,wu),bd=ln(mod(au,lw),lw*.5,.3,wu+.02),k=floor(au/lw+.5),sep=ln(au,k*lw,.07,wu)*step(.5,k)*step(k,n-.5)*pul(v/9.,.0,.3,wv/9.),mid=ln(au,.2,.06,wu),eg=ln(au,hw-.35,.11,wu);
   float jt=ln(mod(v,6.),3.,.02,wv),pt=h1(vec3(floor((v+3.)/6.),floor(u/lw),seed+2.));col*=(.62+.2*pt)*(1.-.35*jt);col=mix(col,vec3(.12,.125,.13),bd*.8);
   float fl=fract(v/54.-dr*uCityT*.42+.37*ln0),pu=smoothstep(.0,.3,fl)*(1.-smoothstep(.3,.33,fl));cEm+=(vec3(.3,.72,1.)*gv*ok*(.22+1.5*pu)+vec3(.75,.88,1.)*(sep*.9+mid*.7)+vec3(1.,.13,.05)*eg*1.15*step(.1,h1(vec3(sg,dr,seed+5.))))*mix(1.,.16,uDay)*1.5;}
  else if(st!=5.&&st!=1.){
   float m=0.,y=0.;float kk=floor(au/lw+.5);m=ln(au,kk*lw,.075,wu)*step(.5,kk)*step(kk,n-.5)*pul(v/10.,.0,.4,wv/10.);m=max(m,ln(au,hw-.12,.075,wu));if(st==7.){y=ln(u,0.,.07,wu)*pul(v/9.,.0,.45,wv/9.);float jt=ln(mod(v,5.),2.5,.015,wv);col*=1.-.4*jt;col*=.86+.28*h1(vec3(floor((v+2.5)/5.),floor(u/3.6),seed));}else if(n>1.5)y=max(ln(au,.16,.06,wu),0.);else y=ln(u,0.,.065,wu)*pul(v/8.,.0,.5,wv/8.);
   if(m+y>0.){float keep=KEEP;col=mix(col,wh,m*keep);col=mix(col,ye,y*keep);}}
  // 龟裂与修补
  float cr=abs(vn(vM*.55+vn(vM*1.9)*1.6+seed)-.5);float ck=(1.-smoothstep(.0,.02+px*.35,cr))*wear*(1.-smoothstep(.1,.5,px));col*=1.-.62*ck;if(wear>0.)col=mix(col,col*.7,smoothstep(.70,.72,vn(floor(vM*vec2(.35,.13)+seed)*.77+.5))*wear*.6);
  float nq=1.-smoothstep(.03,.12,px),tg=.80-green*.34;float lo=tg-mix(.06,.02,nq),gs=0.,gb=fb(vM*.21+seed*.3)+(1.-smoothstep(0.,.07,cr))*.18+smoothstep(hw*.55,hw*1.1,au)*.22;if(gb+nq*.27>lo){if(nq>0.)gb+=nq*(.22*(vn(vM*5.3)-.5)+.20*(vn(vM*17.)-.5)+.12*(vn(vM*47.)-.5));gs=smoothstep(lo,tg+mix(.06,.03,nq),gb);}
  if(gs>.002&&green>=.05){vec3 gc=mix(vec3(.055,.082,.026),STRAW*.34,vn(vM*1.7)*.55)*(.6+.9*vn(vM*6.));if(nq>0.)gc*=mix(1.,.4+1.2*vn(vM*vec2(53.,21.)),nq);col=mix(col,gc,gs*.92);}cRough=st==8.?.3:st==9.?mix(.32,.8,smoothstep(.42,.6,fb(vM*.17+seed))):mix(.86,.95,gs);
 }
 else if(K==6){ // 屋面：卷材接缝、积水痕、碎石
  float sm=max(ln(mod(vM.x,1.05),.5,.02,px),0.)*(1.-smoothstep(.1,.4,px));T4=ST(4);float g2=md(mg*.43+seed*1.7,px);col*=1.-.25*sm;float pd=smoothstep(.56,.70,fb(vO.xz*.11+seed));col*=1.-.38*pd;cRough=mix(cRough,.35,pd*.5);col=mix(col,col*vec3(1.05,.98,.9),g2*.5);if(T4.w>.5){float gg=smoothstep(.25,.45,g1+g2*.4);col=mix(col,vec3(.06,.09,.028)*(.6+.9*vn(vM*3.)),gg);}
 }
 else if(K==9){ // 彩钢板：竖向压型槽，六米一道横向搭接缝，高处一条采光带
  float y=vM.y,rf=1.-smoothstep(.05,.13,px),rb=fract(vM.x*3.3333);col*=1.-rf*.2*smoothstep(.6,.66,rb)*(1.-smoothstep(.94,1.,rb))+rf*.07*smoothstep(.0,.06,rb)*(1.-smoothstep(.06,.14,rb));col*=1.-.16*rf*step(fract(y/5.8),.012);float win=pul(vM.x/6.,.1,.9,length(vec2(dx.x,dy.x))/6.+.002)*smoothstep(5.2,5.25,y)*(1.-smoothstep(6.6,6.65,y));vec3 R2=sky(reflect(-V,N));col=mix(col,vec3(.05),win);cEm+=R2*win*(.06+.3*pow(1.-clamp(dot(V,N),0.,1.),4.));float dr=step(abs(mod(vM.x+seed,37.)-18.),2.6)*step(y,4.4)*step(0.,y);col=mix(col,vec3(.05,.052,.055),dr*.9);cRough=.55;cMetal=.0;
 }
 else if(K==16){ // 招牌上的字：字大的时候边缘干净地切，缩到二十来个像素以下才按占多少面积抖着画
  float w=max(length(dx),length(dy))*2048.,k=clamp(.17*w,.05,.5),a=smoothstep(.5-k,.5+k,textureGrad(uFont,vM,dx,dy).r),ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(a<=mix(.5,ig*.98+.01,smoothstep(2.,4.5,w)))discard;
  cRough=.5;if(lit>0.){bool ni=soot>.5;float e=ni?lit*.4*(1.-uDay):lit*4.*NG;if(!ni&&green>.5){float bl=fract(uCityT*.55+seed*.37);e*=smoothstep(0.,.08,bl)*(1.-smoothstep(.3,.5,bl))*1.4+.06;}if(!ni)col=GRAPH;cEm+=vT.rgb*e;cRough=.4;}}
 else if(K==11){ // 没有指名的小店：四十八个店名里挑一个。只有贴图坐标的 v 加过 4（横写）或 8（竖写）的板子写字，见 mass.ts 的 label
  if(vM.y>3.5){bool up=vM.y>7.;vec2 c=up?vec2(vM.x/.8,(10.2-vM.y)/.55):vec2(vM.x,5.-vM.y),g=up?vec2(1.25,1./.55):vec2(1.,1.);float ck=floor(up?c.y:c.x),nm=floor(h1(vec3(seed,5.,2.))*47.99);vec2 cf=up?vec2((c.x-.16)/.68,(fract(c.y)-.02)/.96):vec2((fract(c.x)-.04)/.92,(c.y-.16)/.68);g*=(up?vec2(1./.68,1./.96):vec2(1./.92,1./.68))/32.;
   float b=step(0.,ck)*step(ck,3.5)*step(0.,cf.x)*step(cf.x,1.)*step(0.,cf.y)*step(cf.y,1.),wf=max(length(dx*g),length(dy*g))*2048.,kf=clamp(.17*wf,.05,.5),s=smoothstep(.5-kf,.5+kf,textureGrad(uFont,(vec2(mod(nm,8.)*4.+ck,floor(nm/8.))+clamp(cf,.02,.98))/32.,dx*g,dy*g).r);vec3 ink=vT.g>.4?vec3(.08):vec3(.55,.52,.42);col=mix(col,ink,b*s*.85);cEm+=(mix(vT.rgb,ink,b*s)*lit*(1.-uDay))*.4;}
  else cEm+=vT.rgb*lit*(1.-uDay)*.4;}
 else if(K==14){ // 院内地面：铺面老化后草从缝里长起来，铺面、泥土、枯草、青草按噪声交错；green 越大草越多
  float n0=fb(vO.xz*.055+seed),n1=fb(vO.xz*.31+seed*1.7),nq=1.-smoothstep(.03,.16,px),f=n0*.66+n1*.34;if(nq>0.)f+=nq*(.13*(vn(vM*3.1)-.5)+.11*(vn(vM*11.)-.5));float th=.80-green*.55,g=smoothstep(th,th+.09,f),so=smoothstep(th-.15,th-.02,f);
  float ck=max(ln(mod(vM.x,4.2),2.1,.05,px),ln(mod(vM.y,4.2),2.1,.05,px))*(1.-smoothstep(.15,.6,px))*smoothstep(.35,.55,vn(vM*.7+seed));col*=.80+.36*n1;col*=1.-.4*ck*(1.-so);col=mix(col,SOIL*(.65+.6*n1),so*.58);
  if(g>.002||ck>.01){vec3 gc=mix(OLIVE*.80,mix(OLIVE,STRAW,.42)*.92,smoothstep(.35,.68,fb(vO.xz*.13+seed*2.3)));
#ifndef CITY_FAR
   if(uReady>.5&&px<.9){vec4 GL=uLay[LGRASS];vec3 c=textureGrad(uC,vec3(vM/GL.w,float(LGRASS)),dx/GL.w,dy/GL.w).rgb;gc*=mix(clamp(c/max(GL.rgb,.02),.25,2.4),vec3(1.),smoothstep(.45,.9,px));}
#endif
   gc*=.72+.55*n1;col=mix(col,gc,max(g,ck*green*.8));if(px<.5)cN=normalize(N+(Tg*(vn(vM*4.)-.5)+Bg*(vn(vM*4.+40.)-.5))*.8*g*(1.-smoothstep(.06,.5,px)));}
  cRough=.94;}
 else if(K==15){ // 招牌和广告的图片。横坐标大于 1.5 的是大广告：每九秒换一张，换的时候横向错开几条
  vec2 pu=vM,gx=dx,gy=dy;if(vM.x>1.5){float t=uCityT/9.+h1(vec3(seed,3.,1.))*9.,n=floor(t),sw=1.-smoothstep(0.,.05,fract(t)),i=min(8.,floor(h1(vec3(n,seed,7.))*9.));vec2 q=vec2(vM.x-2.,vM.y),sc=vec2(3.,4.)/16.;q.x=clamp(q.x+sw*(h1(vec3(floor(q.y*14.),n,seed))-.5)*.6,.004,.996);pu=(vec2(mod(i,5.),floor(i/5.))+q)*sc;gx*=sc;gy*=sc;}
  vec3 c=textureGrad(uPost,pu,gx,gy).rgb;float lw=max(length(gx),length(gy))*1024.;c*=mix(mix(.5,1.4,smoothstep(.6,.28,length(fract(pu*1024.)-.5))),1.,smoothstep(.22,.6,lw)); /* 走近了看得见一颗颗灯珠 */
  col=GRAPH*.6;cEm+=c*lit*4.*NG;cRough=.35;}
 else if(K==13){float e=lit*4.*NG;if(green>.5){float bl=fract(uCityT*.55+seed*.37);e*=smoothstep(0.,.08,bl)*(1.-smoothstep(.3,.5,bl))*1.4+.06;}if(soot>.5)e*=1.-uDay;/* 只在夜里亮的灯带 */col=soot>.5?GRAPH*2.6:GRAPH;cEm+=vT.rgb*e;cRough=.4;}
 else if(K==0){T4=ST(4);if(T4.w>4.5){ // 镜面钢板：接缝很细，每块板差一点点角度。反射的光线往上就取天空，往下就算它落在广场的哪一点：近处是石板和这面墙自己的影子，九十米外是一片片瓦顶
  vec2 q=vM/vec2(T0.z,T0.y),id=floor(q);float w=max(px/T0.y,.0015),j=max(pul(q.x,.0,.0035,w),pul(q.y,.0,.005,w));vec2 tl=(vec2(h1(vec3(id,seed)),h1(vec3(id.yx,seed+3.)))-.5)*vec2(.016,.010)+(vn(vM*.35+seed)-.5)*.004;vec3 Ng=normalize(N+normalize(Tg)*tl.x+normalize(Bg)*tl.y),R3=reflect(-V,Ng);
  float k3=dot(R3,vUp),d3=uDay*uDay*uDay,dt5=wear*(.35+.65*fb(vM*.21+seed*3.)),y5=max(vM.y,.3),t5=y5/max(-k3,.004);vec2 g5=vec2(vM.x+t5*dot(R3,normalize(Tg)),t5*max(dot(R3,N),.02));float f5=px*(1.+t5*.02)/max(-k3,.05)*.5;
  vec3 pv=vec3(.52,.46,.36)*(1.-.22*max(pul(g5.x/6.,.0,.02,f5/6.),pul(g5.y/6.,.0,.02,f5/6.)))*(.85+.3*vn(g5*.05));vec2 rc=vec2(g5.x+4.*vn(vec2(g5.y*.02,3.)),g5.y)/mix(vec2(23.,11.),vec2(12.,24.),step(.5,h2(floor(g5/73.)))),ri=floor(rc),rf5=fract(rc);float rh5=h2(ri),gp=smoothstep(.0,.05+f5/11.,min(rf5.x,1.-rf5.x)-.05)*smoothstep(.0,.05+f5/11.,min(rf5.y,1.-rf5.y)-.08);
  vec3 rt=mix(vec3(.40,.15,.075),vec3(.24,.10,.065),rh5)*(rf5.y>.5?1.1:.72);rt=mix(rt,vec3(.55,.50,.42),step(.86,rh5));rt=mix(vec3(.17,.14,.11),rt,gp*step(.07,h2(ri+7.)));rt=mix(rt,vec3(.27,.15,.105),smoothstep(4.,16.,f5));
  float hs=dot(N,uSunV),up5=max(dot(uSunV,vUp),.05),sh=smoothstep(-3.,3.,g5.y+hs/up5*35.)*step(0.,1.);vec3 gd=mix(pv,rt,smoothstep(88.,96.,g5.y+8.*vn(vec2(g5.x*.06,1.))))*(hs<0.?mix(.36,1.,sh):1.);gd=mix(gd,vec3(.50,.52,.53),1.-exp(-t5/2600.));
  float ax5=dot(R3,normalize(Tg)),nz5=max(dot(R3,N),.02),up3=max(k3,0.),sk5=.004+.014*h2(vec2(floor(ax5/nz5*46.),3.))+.012*vn(vec2(ax5/nz5*9.,5.));vec2 cl5=vec2(ax5,nz5)/(up3+.16);float c5=smoothstep(.50,.70,fb(cl5*.17+3.)+.18*(vn(cl5*3.1)-.5))*smoothstep(.0,.10,up3);
  vec3 s5=mix(vec3(.66,.72,.78),vec3(.13,.27,.56),sqrt(clamp(up3,0.,1.)));s5=mix(s5,mix(vec3(.55,.57,.62),vec3(.92,.90,.86),vn(cl5*1.7+9.)),c5*.85)*(.0022+.72*d3);s5=dull(s5);s5=mix(vec3(.25,.15,.11)*(.004+.6*d3),s5,smoothstep(sk5-.002,sk5+.003,k3));
  vec3 rf=mix(gd*(.005+.50*d3),s5,smoothstep(-.006,.004,k3));col=mix(col*.10,col*.5,dt5)*(1.-.6*j);cEm+=rf*vT.rgb*(.9-.5*dt5)*(1.-.75*j);cRough=.22+.3*dt5;}
 else if(T4.w>3.5){ // 磁轨翼缘：上下两条导轨槽，中间一条电缆槽，不发光
  float wy=max(length(vec2(dx.y,dy.y)),.004),wx=max(length(vec2(dx.x,dy.x)),.01);col*=1.-.55*ln(vM.y,.7,.16,wy)-.55*ln(vM.y,3.3,.16,wy);float slot=ln(vM.y,1.98,.52,wy);col=mix(col,GRAPH*.5,slot*.9);col*=1.-.35*pul(vM.x/6.,.0,.02,wx/6.);
  cRough=.5;}
 else if(T4.w>1.5){ // 合金件与装甲板：错缝板块、检修口、边缘磨亮
  bool ar=T4.w>2.5;vec2 q=vM/vec2(T0.z,T0.y);q.x+=.5*mod(floor(q.y),2.);float w=max(px/T0.y,.002);vec2 id=floor(q);float hh=h1(vec3(id,seed));float j=max(pul(q.x,.0,.016,w),pul(q.y,.0,.02,w));col*=.84+.3*hh;if(ar&&hh>.45){float k=pul(q.x,.5,.514,w)*step(.72,hh)+pul(q.y,.34,.354,w)*step(hh,.72);j=max(j,k);}col*=1.-.62*clamp(j,0.,1.);
  float ed=pul(q.x,.018,.034,w)+pul(q.y,.022,.04,w);col*=1.+.5*clamp(ed,0.,1.)*(1.-smoothstep(.05,.3,px));if(ar){vec2 c=abs(fract(q)-vec2(.76,.62));float v=step(max(c.x*T0.z,c.y*T0.y*1.6),1.5)*step(.6,hh)*step(hh,.8);col=mix(col,GRAPH*(.5+.8*pul(vM.y*2.2,.0,.5,px*2.2)),v*.85*(1.-smoothstep(.3,1.2,px)));}
  cRough=.52;vec3 R2=reflect(-V,N);cEm+=(dot(N,vUp)>.8||T4.w>3.1?skyB(R2):sky(R2))*(.03+.35*pow(1.-clamp(dot(N,V),0.,1.),4.))*(1.-.6*wear);}
 else if(T4.w>.5){vec2 q=vM/vec2(T0.z,T0.y);float w=max(px/T0.y,.002);float j=max(pul(q.x,.0,.012,w),pul(q.y,.0,.016,w));col*=1.-.4*j;vec2 hq=abs(fract(q*vec2(2.,1.)+.25)-.5);float ho=1.-smoothstep(.012,.02+w,length(hq*vec2(T0.z*.5,T0.y)*.35));col*=1.-.6*ho*(1.-smoothstep(.03,.12,px));col*=.86+.28*h1(vec3(floor(q),seed));}}
 // ── 共用的老化：雨痕、泛碱、墙脚潮气、苔藓藤蔓、熏黑
 if(K!=7&&K!=12&&K!=8&&K!=5&&K!=13&&K!=10&&K!=14){
  if(wall>.3){float s1=.5,s2=.5,wf=smoothstep(.12,.8,px);if(wf<1.&&wear>0.){s1=mix(vn(vec2(vM.x*1.35+seed*3.,vM.y*.035)),.5,wf);s2=mix(vn(vec2(vM.x*5.3+seed,vM.y*.09)),.5,wf);}float st=smoothstep(.42,.95,s1*.65+s2*.45)*wear;col*=1.-.42*st*(1.-glassy*.6);col=mix(col,col*vec3(1.10,.94,.80),smoothstep(.6,.9,s2)*wear*.35);float ft=exp(-max(vM.y,0.)*.55);col*=1.-.32*ft*(.4+wear);}
  if(vines<=0.)vines=1.;
  if(green>.02&&K!=6){float hgt=wall>.3?exp(-max(vM.y,0.)/(9.+green*46.)):.8;float th=1.02-green*.42-hgt*.30*green*1.6;float f=fb(mg*vec2(.16,.09)+seed*2.1),nr=1.-smoothstep(.03,.12,px),g=0.;if(f+.23+nr*.18>th){f+=.22*(vn(mg*1.3)-.5);if(nr>0.)f+=nr*(.20*(vn(mg*7.)-.5)+.16*(vn(mg*23.)-.5));g=smoothstep(th,th+mix(.10,.045,nr),f+.12)*vines;}if(g>.002){float n1=.5,n2=.5,n3=.5;if(px<.7){float k=smoothstep(.3,.7,px);n1=mix(vn(mg*2.7),.5,k);n2=mix(vn(mg*8.),.5,k);if(nr>0.)n3=vn(mg*vec2(61.,23.));}vec3 gc=mix(OLIVE*.62,mix(OLIVE,STRAW,.35),n1)*(.55+.9*n2)*mix(1.,.45+1.1*n3,nr);col=mix(col,gc,g*.95);cEm*=1.-g;cRough=mix(cRough,.8,g);if(px<.4)cN=normalize(mix(cN,N+(Tg*(vn(mg*5.)-.5)+Bg*(vn(mg*5.+40.)-.5))*.9,g*(1.-smoothstep(.05,.4,px))));}if(wall<.3){float k=smoothstep(.45,.75,g1+green*.35-.1)*green*.8;if(k>0.)col=mix(col,vec3(.075,.095,.035)*(.6+.8*md(mg*.43+seed*1.7,px)),k);}}
  if(green>.02&&K==6){float g=smoothstep(.66-green*.4,.80-green*.34,fb(vO.xz*.19+seed));col=mix(col,vec3(.060,.082,.030)*(.6+.8*vn(vO.xz*3.)),g*.9);cRough=mix(cRough,.92,g);}
  if(soot>.01&&K!=5)col*=1.-.7*soot*smoothstep(.35,.75,fb(mg*.06+seed*5.));
 }
 // ── 菌毯：肉膜从楼脚往上包，边缘成舌状；膜上有隆起的脉络。它不发光（style.md），靠暗酒红、深褐和湿润反光辨认
 if(K==10)hive=1.;else if(wall>.3)hive=clamp(hive*1.55-max(vM.y,0.)/(120.+620.*hive)*.62,0.,1.);
 if(hive>.02&&K!=13&&K!=7&&K!=12){vec3 FLA=FLESH,FLB=FLESHD;if(K==10){FLA=tint;FLB=FLESHD*min(FLA/FLESH,vec3(12.));} /* 肉质构件按顶点色调色：猩红、淡红、枯灰 */
  vec2 q=mg*vec2(.030,.017)+seed*.13;float n=fb(q),h=0.;if(K==10||n+.16+.24*hive>1.02-hive*1.02){n+=.32*(vn(mg*vec2(.16,.06)+seed)-.5);h=smoothstep(1.02-hive*1.02,1.13-hive*.98,n+.24*hive);}if(K==10)h=1.;if(h>.002){
  float f1=1.-smoothstep(4.,16.,px),f2=1.-smoothstep(.8,3.5,px),f3=1.-smoothstep(.12,.6,px);vec2 wq=vec2(0.);float v0=.5,v1=0.,v2=0.,v3=0.;
  if(f1>0.){wq=mg*.045+vec2(fb(mg*.05+4.),fb(mg*.05+19.))*1.5;v0=vn(wq);v1=1.-smoothstep(.0,.055+px*.01,abs(v0-.5));if(f2>0.||v1>0.)v2=1.-smoothstep(.0,.07,abs(vn(wq*3.1+7.)-.5));if(f3>0.)v3=1.-smoothstep(.0,.09,abs(vn(wq*9.7+3.)-.5));}float vein=mix(.16,v1,f1)+mix(.10,v2*.55,f2)+v3*.25*f3;
  vec2 mr=mat2(.8,.6,-.6,.8)*mg;/* 转一个角度，噪声网格不和墙面、路面平行 */float lump=fb(mr*.35+seed),w3=.5,w1=.5;if(f3>0.)w3=mix(.5,fb(mr*.9+5.),f3);if(f1>0.)w1=mix(.5,fb(mr*.11+seed),f1);float wet=w3*.45+w1*.55;vec3 fc=mix(FLB*.75,FLA*.36+.010,clamp(.06+.62*mix(.4,lump*lump*1.6,f2)*n+.22*vein,0.,1.));fc*=.7+.6*mix(.5,wet,f3);fc=mix(fc,FLA*1.25+.012,clamp(vein-.5,0.,1.)*.7);
  /* 母巢露在地面上的身体：soot 这一路改记“比埋在地下的亮多少”，并且像心脏一样鼓动，一阵一阵往上推 */if(K==10){float bt=fract(uCityT*.19-vO.y*.0007),pu=exp(-7.*bt)+.55*exp(-9.*fract(bt+.78));fc*=1.+soot*(1.5+.45*pu);fc.gb*=1.-.3*soot;}else fc=fc*1.7+SCARLET*.10*(.4+n);
  float rim=h*(1.-h)*4.;fc=mix(fc,FLB*.6,rim*.5);
  fc*=1.-.35*v1*f1*(1.-v2);col=mix(col,fc,h);vec3 sR=sky(reflect(-V,N));float sF=pow(1.-clamp(dot(V,N),0.,1.),4.);cEm=mix(cEm,sR*(.005+.06*sF)*smoothstep(.42,.75,wet),h);
  cRough=mix(cRough,mix(.72,.46,smoothstep(.45,.75,wet)),h);cAO*=1.-.25*h*(1.-lump);float fm=1.-smoothstep(.25,.9,px);vec3 bn=vec3(0.);if(fm>0.){bn=Tg*(fb(mr*.4+3.)-.5)+Bg*(fb(mr*.4+31.)-.5);if(f3>0.)bn+=(Tg*(fb(mr*1.7)-.5)+Bg*(fb(mr*1.7+20.)-.5))*.6*f3;}
  vec2 vg=vec2(0.);if(v1*f1>0.)vg=vec2(vn(wq+vec2(.35,0.))-vn(wq-vec2(.35,0.)),vn(wq+vec2(0.,.35))-vn(wq-vec2(0.,.35)))*(1.-2.*step(.5,v0))*v1*f1;cN=normalize(mix(cN,N+(Tg*vg.x+Bg*vg.y)*.9+bn*.5*fm,h));glassy*=1.-h;}}
 if(px<.06&&glassy<1.&&K!=7&&K!=12&&K!=8&&K!=13&&K!=10){float gl=glassy;vec3 tn=vec3(0.,0.,1.),orm=vec3(1.,.85,0.);
#ifndef CITY_FAR
  if(uReady>.5){tn=textureGrad(uN,vec3(tuv,float(L)),dx/LI.w,dy/LI.w).xyz*2.-1.;orm=textureGrad(uR,vec3(tuv,float(L)),dx/LI.w,dy/LI.w).rgb;tn.xy*=1.-smoothstep(.02,.06,px);}
#endif
  cN=normalize(cN+(Tg*tn.x+Bg*tn.y)*(1.-gl)*1.0);cRough=mix(clamp(orm.g*1.05,.25,1.),cRough,gl>.5||K==5?1.:.35);cAO*=mix(1.,orm.r,.7*(1.-gl));}
 cAO=.34+.66*cAO;diffuseColor.rgb=clamp(col,0.,1.);
 // 楼谷里对面受光墙和路面反射来的光。引擎只算天光，缺了它阴影会偏黑偏蓝。理想城的街面两边都是几百米高的白楼：看得见的天少一截，收到的反光多一倍
 float gorge=S==SI_PAVE||K==5&&T0.w==8.?uDay*uDay*uDay*uDay:0.;cAO*=1.-.34*gorge;
 cEm+=diffuseColor.rgb*.3183*uSunE*vec3(1.,.93,.84)*.155*uDay*uDay*uDay*uDay*cAO*(1.-cMetal)*(wall>.3?.35+.65*exp(-max(vM.y,0.)/260.):mix(.8,2.3,gorge));cEm=clamp(cEm,0.,16.)*(1.+smoothstep(5.,24.,px)*(1.-uDay)*(4.6*pow(h1(vec3(seed,3.,7.)),3.)-.3))/* 十几公里外一栋楼只剩几个像素，窗光平均以后发灰。楼和楼之间亮暗拉开，远看是一片灯火 */;
}
`;
