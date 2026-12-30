// 洋流管道专用的着色：管片、水面、净化环、雾。只在规格写了 tube 的剖面里编译（宏 TUBE），别的避难所不受影响。
// 反光不用屏幕空间的办法：管壁是标准圆筒，从水面或管壁反射出去的视线直接和圆筒求交点，再按交点的位置算出那里有没有灯带、环肋、净化环，所以画面外的灯也照样有倒影。
import { alive, BAY, DK0, LA, LW, R, RD, RH, RN, RR, RZ, UL, WL, YC, YD, HA, HC, HT, HX, HY, SW, SX, TW } from './lxs/yl.plan.ts';
import { LONE, SR, ST, SX as DX, SZ as DZ, ZB } from './lxs/dk.plan.ts';
const f = (v: number): string => { const s = String(+v.toFixed(5)); return /[.e]/.test(s) ? s : s + '.'; };
/** 大一点的浪，顶点和法线共用：[高, 横向波数, 纵向波数, 角速度]。水往 -z 流，相位跟着 z + 流速·t 走 */
const WAVES = [[.15, .06, .19, 1.62], [.11, -.24, .33, 2.95], [.08, .43, .14, 1.45], [.04, .31, .71, 6.1], [.03, -.52, .93, 7.7]];
const arg = (w: number[]): string => `p.x*${f(w[1])}+p.y*${f(w[2])}+t*${f(w[3])}`;
export const TUBE_VERT = `uniform vec4 uTube;float swell(vec2 p,float t){return ${WAVES.slice(0, 3).map(w => `${f(w[0])}*sin(${arg(w)})`).join('+')};}
`;
/** 顶点动画：19 水面起伏，24 沿管子来回跑的检修车 */
export const TUBE_MOVE = `if(vF.y>18.5&&vF.y<19.5)p.y+=(uTube.x>1.5?.1:1.)*swell(p.xz,uT)*(1.-smoothstep(900.,1600.,abs(p.z-uEye.z)))*smoothstep(0.,10.,abs(p.z));
#ifdef USE_INSTANCING
if(vF.y>23.5&&vF.y<24.5){float o=instanceMatrix[3].z;p.z+=mod(o+(vF.z<128.?-21.:21.)*uT+5100.,5600.)-5100.-o;}
#endif
/* 沙虫的身子：一节一节地鼓起来，像睡着时的呼吸 */if(vF.y>32.5&&vF.y<33.5)p.xyz+=n*(.07*sin(uT*.55-uv.y*.16)+.03*sin(uT*1.3-uv.y*.5));
`;
export const TUBE_HEAD = `uniform vec4 uTube; /* x 0 战前 1 废土时期 2 沙漠底下断开的一段（见 lxs/dk.plan.ts） y 流速 z 雾的远近 w 雾的亮度 */
bool brk(){return uTube.x>1.5;}
/* 断口里的天光跟着太阳变，夜里只剩一点 */float tDay(){return smoothstep(-.09,.22,uSun.y);}
const vec3 SHAFT=vec3(${f(DX)},${f(ST)},${f(DZ)});const vec2 LEAN=vec2(.10,-.42);
float lone(float b,float s,float w){float a=0.;${LONE.map(([b, s]) => `a=max(a,(1.-smoothstep(w*.5,w-.48,abs(b-(${f(b)}))))*step(abs(s-${f(s)}),.5));`).join('')}return a;}
const float TR=${f(R)},TY=${f(YC)},TWL=${f(WL)};
/* 每一节的灯查一张小表：r、g 是左右两排亮不亮，b 是附近几节一共还亮着多少。表由 yl.plan.ts 的 alive 算出来 */uniform sampler2D uTubeL;
/* 这盏灯照出去的光：越远越暗 */float loneG(float b){float a=0.;${[...new Set(LONE.map(q => q[0]))].map(b => `a=max(a,exp(-max(0.,abs(b-(${f(b)}))-.5)*.62));`).join('')}return a;}
float tOn(float b,float s){if(brk())return lone(b,s,1.);vec4 q=texelFetch(uTubeL,ivec2(clamp(b+232.,0.,255.),0),0);return uTube.x<.5?1.:step(.5,mix(q.r,q.g,s));}
/* 剖面的土要给大厅、取水井和堤脚让开 */bool tHole(vec2 u){if(brk())return false;float x=abs(u.x),y=u.y;if(y<${f(HA)})return x<${f(HX + HC - .5)}&&y>${f(HY - HC + .5)}||abs(x-${f(SX)})<${f(SW + .6)}&&y<${f(HY)}&&y>${f(YC)};vec2 e=vec2(x/${f(HX + HC - .5)},(y-(${f(HA)}))/${f(HT - HA + HC * 1.2 - .4)});return dot(e,e)<1.||y>-16.2&&x<mix(46.,41.,(y+16.)/21.)-.3;}
float tGlow(float z){if(brk()){float b=z/${f(BAY)}-.5;return .025+.42*loneG(b)+.5*tDay()*exp(min(0.,z-(${f(ZB)}))/62.);}return uTube.x<.5?1.:textureLod(uTubeL,vec2((z/${f(BAY)}+232.)/256.,.5),0.).b;}
float tRing(float z){return ${f(RZ)}-${f(RD)}*clamp(floor((${f(RZ)}-z)/${f(RD)}+.5),0.,${f(RN - 1)});}
float ringOn(float z){if(brk())return 0.;float i=floor((${f(RZ)}-z)/${f(RD)}+.5);return uTube.x>.5&&mod(i,4.)>1.5&&mod(i,4.)<2.5?.1:1.;}
const vec3 RINGC=vec3(.36,.82,1.);
vec3 ringE(float z){float r=tRing(z),d=abs(z-r);return RINGC*ringOn(r)*1.5/(1.+d*d*.0024);}
/* 水有多浑：每过一道净化环少一大截，过环以后几十米里还在掺混 */
float tMurk(vec3 P){if(brk())return .42;float q=(${f(RZ)}-P.z)/${f(RD)}+1.,n=floor(q);if(n<1.)return 1.;float d=(q-n)*${f(RD)},e=smoothstep(0.,1.,(d-12.-34.*vn3(vec3(P.x*.06,(P.z+uTube.y*uT)*.035,uT*.05)))/38.+.5);return mix(pow(.34,n-1.),pow(.34,n),e);}
vec3 tHaze(float z){if(brk())return vec3(.33,.36,.35)*uTube.w*tGlow(z);return vec3(.30,.385,.43)*uTube.w*mix(tGlow(z),.55,step(.5,uTube.x)*.6)+ringE(z)*.05;}
/* 断口和后面的管子各有一份烘好的光，倒影里统一用这个数，接缝处才不会跳 */const vec3 BRKA=vec3(.95,1.04,1.10);
/* 断口里往上看：黑的岩洞，正中一个亮的洞口 */
vec3 tCave(vec3 P,vec3 r,float b){float t=(SHAFT.y-P.y)/max(r.y,1e-3);vec2 h=P.xz+r.xz*t-SHAFT.xz;float d=length(h)+3.*vn3(vec3(h*.16,2.)),w=1.5+b*t*2.;return vec3(.115,.085,.058)*(.10+.42*tDay())*(.35+.65*smoothstep(-.1,.7,r.y))+vec3(.93,.97,1.)*tDay()*3.4*(1.-smoothstep(${f(SR + 2)}-w*.3,${f(SR + 2)}+w,d))*step(1e-3,r.y);}
/* 从 P 沿 r 看到的管子里面：b 是模糊的程度（弧度），没有纹理细节，给反光用 */
vec3 tSky(vec3 P,vec3 r,float b){vec2 p=vec2(P.x,P.y-TY),d=r.xy;float A=max(dot(d,d),2e-5),B=dot(p,d),C=min(dot(p,p)-TR*TR,-.01),t=(-B+sqrt(B*B-A*C))/A;vec3 H=P+r*t;float bl=b*(1.+t*.012),dy=(${f(YD - .5)}-P.y)/max(r.y,1e-4),xd=abs(P.x+r.x*dy);
 vec3 c,A2,D2;if(P.y<${f(YD - .5)}&&r.y>0.&&dy<t&&xd>${f(DK0)}){t=dy;H=P+r*t;/* 检修道的底面，外沿一条细灯 */c=vec3(.028,.032,.035)*tGlow(H.z);float w=.16+bl*26.;c+=vec3(.78,.93,1.)*2.7*(.16/w)*(1.-smoothstep(w*.4,w,abs(xd-${f(DK0 + .1)})))*tOn(floor(H.z/${f(BAY)}),step(0.,H.x));}
 else{float a=atan(H.x,H.y-TY),s=step(0.,a);vol(vec3(H.x*.93,TY+(H.y-TY)*.93,H.z),A2,D2);if(brk())A2=BRKA;float rb=abs(fract(H.z/12.+.5)-.5)*12.;c=vec3(.225,.245,.258)*(A2*.42*tGlow(H.z)+ringE(H.z)*.4)*mix(.58,1.,smoothstep(.75-bl*9.,1.05+bl*9.,rb));
  float w=${f(LW)}+bl*46.,e=abs(abs(a)-${f(LA)})*TR,gap=smoothstep(.7,1.1,rb);c+=vec3(.86,.95,1.)*4.6*(${f(LW)}/w)*(1.-smoothstep(w-.12-bl*30.,w+.05+bl*14.,e))*tOn(floor(H.z/${f(BAY)}),s)*mix(gap,.9,min(1.,bl*20.));
  float rz=tRing(H.z),q=abs(H.z-rz);if(abs(a)<1.3){float bw=.6+bl*40.;c=mix(c,vec3(.05,.055,.06),(1.-smoothstep(${f(RH)}-.2,${f(RH)}+.2+bl*30.,q))*.8);c+=RINGC*ringOn(rz)*3.6*(.6/bw)*(1.-smoothstep(bw*.6,bw+.1,abs(q-4.5)));}}
 if(brk())c=mix(c,tCave(P,r,b),smoothstep(-92.,-80.,H.z)*smoothstep(-.72,-.62,atan(H.x,H.y-TY)));return mix(c,tHaze(H.z),1.-exp(-t/uTube.z));}
/* 从水里的 P 沿 T 看到的水体：吸收、散射、水下那排灯、管底 */
vec3 tBody(vec3 P,vec3 T,vec3 sky){float m=tMurk(P);vec3 sg=mix(vec3(.105,.026,.021),vec3(.34,.30,.44),m),sc=mix(vec3(.006,.062,.088),vec3(.105,.100,.055),pow(m,.7));vec2 p=vec2(P.x,P.y-TY),d=T.xy;float A=max(dot(d,d),2e-5),B=dot(p,d),C=min(dot(p,p)-TR*TR,-.01),t=min((-B+sqrt(B*B-A*C))/A,400.),dep=max(0.,TWL-P.y);
 vec3 up=exp(-sg*dep*.8),c=sc*sky*up*(1.-exp(-(sg*1.5+.012)*t));vec3 Q=P+T*t;float rb=smoothstep(.5,1.2,abs(fract(Q.z/12.+.5)-.5)*12.),sm=.75+.25*step(.035,abs(fract(Q.z/4.)-.5)*2.);c+=vec3(.16,.19,.19)*sky*exp(-sg*(t+max(0.,TWL-Q.y)))*mix(1.35,1.,rb)*sm;
 for(int k=0;k<2;k++){float s=k==0?-1.:1.;vec2 l=vec2(s*48.4,${f(UL)});float tc=clamp(-dot(P.xy-l,d)/A,0.,t);vec3 q=P+T*tc;float on=tOn(floor(q.z/${f(BAY)}),step(0.,s)),dz=(fract(q.z/12.)-.5)*12.;vec2 e=q.xy-l;float r2=dot(e,e)+dz*dz;c+=vec3(.45,.86,1.)*on*(2.4/(1.+r2*1.6)+.16/(1.+r2*.05))*exp(-(sg+.01)*tc);}
 /* 净化环泡在水里的滤片，一道道发着光 */float rz=tRing(P.z),q=abs(P.z-rz);if(q<30.){float tt=min(t,3.5/max(.2,-T.y));vec3 V=P+T*tt;float va=.35+.65*smoothstep(.55,.15,abs(fract(V.x/3.)-.5));c+=RINGC*ringOn(rz)*va*.42*(1.-smoothstep(5.,9.,abs(V.z-rz)))*step(abs(V.x),40.)*exp(-sg*.35*tt);c+=RINGC*ringOn(rz)*.05*exp(-q*.12);}
 return c;}
/* 水面。hw 是这一处水面的半宽 */
vec3 tWater(vec3 P,vec3 V,vec2 fw){float t=uT,v=uTube.y*t,px=max(length(fw),1e-4),lost=0.;vec2 p=P.xz,g=vec2(0.);${WAVES.map(w => `{float c=cos(${arg(w)})*${f(w[0])},k=1.-smoothstep(.12,.5,px*${f(Math.hypot(w[1], w[2]) / Math.PI)});g+=vec2(${f(w[1])},${f(w[2])})*c*k;}`).join('')}
 vec2 w=vec2(p.x,p.y+v);float L=5.6,S=.074;for(int i=0;i<5;i++){float k=1.-smoothstep(.16*L,.7*L,px);if(k>.01){vec2 z=w/L;float fi=float(i);/* 扭一扭再取，倒影才不会顺着格子断成方块 */z+=.34*vec2(sin(z.y*2.3+fi*1.7+t*.6),sin(z.x*2.1+fi*2.9-t*.5))+.17*vec2(sin(z.y*5.1-fi+z.x*1.3),sin(z.x*4.7+fi*2.-z.y*1.7));vec3 q=vec3(z+fi*7.3,t*(.35+.3*fi));float h=vn3(q);g+=vec2(vn3(q+vec3(.3,0.,0.))-h,vn3(q+vec3(0.,.3,0.))-h)/.3*S*k;}lost+=S*S*(1.-k*k);L*=.37;S*=1.05;w=mat2(.8,.6,-.6,.8)*w;}
 float up=(${f(RZ)}-P.z)/${f(RD)},fd=up<0.?1e3:fract(up)*${f(RD)},nx=up<-1.?1e3:(1.-fract(up))*${f(RD)},rough=exp(-fd/34.)+exp(-max(0.,nx-8.)/9.);g*=1.+1.5*rough;if(brk()){g*=.10;/* 沙粒和水珠掉下来，一圈圈的波纹 */for(int i=0;i<4;i++){float fi=float(i),q=fract(uT*.13+fi*.27),n=floor(uT*.13+fi*.27);vec2 c=vec2(-22.+26.*(h1(n+fi*7.)-.5),-34.-58.*h1(n*1.7+fi*3.)),e=p-c;float r=length(e),x=r-q*17.;g+=e/max(r,.3)*sin(x*3.4)*.055*exp(-x*x*.35)*(1.-q)*step(px,.6);}}
 vec3 n=normalize(vec3(-g.x,1.,-g.y));float nv=dot(n,V);if(nv<.03)n=normalize(n+V*(.04-nv));nv=max(.03,dot(n,V));float b=sqrt(lost)*.55+.004;vec3 r=reflect(-V,n);r.y=abs(r.y)+.004;r=normalize(r);float F=.02+.98*pow(max(0.,1.-nv),5.)*(1.-.35*min(1.,b*6.));
 vec3 A,D;vol(vec3(P.x*.96,TWL+1.2,P.z),A,D);if(brk())A=BRKA;vec3 sky=A*.5*tGlow(P.z)+ringE(P.z)*.5,c=mix(tBody(vec3(P.x,TWL,P.z),refract(-V,n,.752),sky),tSky(P,r,b),F);
 /* 白沫：管壁边上、净化环下游，还有顺着水流拉长的几道 */vec2 q=vec2(p.x,p.y+v);float edge=sqrt(max(0.,TR*TR-9.))-abs(p.x),far=smoothstep(.5,3.,px),lace=1.,fn=.5;if(far<1.){/* 先把坐标扭一扭再逐层转个角度，不然能看出格子 */mat2 M=mat2(.8,.6,-.6,.8);vec2 a=M*(q*vec2(1.,.6));a+=1.5*(vec2(vn3(vec3(a*.7,t*.35)),vn3(vec3(a.yx*.7+7.7,t*.35)))-.5)+.42*(vec2(vn3(vec3(a*2.3,t*.6)),vn3(vec3(a.yx*2.3+3.1,t*.6)))-.5);vec2 b=M*a*2.1+3.1,d=M*b*2.2+1.7;float r1=1.-abs(2.*vn3(vec3(b*1.3,t*.8))-1.),r2=1.-abs(2.*vn3(vec3(d*1.2,t*1.2))-1.);fn=mix(vn3(vec3(a*1.05,t*.5))*.54+vn3(vec3(b,t*.8))*.26+r2*.13+vn3(vec3(M*d*2.3,t*1.7))*.09,.5,far);lace=mix(max(r1*r1,r2*r2*.8),1.,far);}float st=vn3(vec3(q.x*.22,q.y*.021,t*.03)),am=.62*exp(-fd/30.)+.5*exp(-max(0.,nx-9.)/3.)*step(nx,60.)+.62*exp(-max(0.,edge-.3)/.9)+.34*smoothstep(.6,.88,st);
 float fo=smoothstep(1.02-am,1.30-am,fn+.2)*min(1.,am*2.4)*smoothstep(.3,.8,lace+am*.3);if(brk())fo=0.;c=mix(c,vec3(.72,.77,.78)*(sky*.95+.01),fo*.82);return c;}
`;
/** 水面、剖面上的土、断口、水的断面、管子两头：单独一个小着色器，见 view.ts 的 FRAGW。和管壁的分开编译，首次打开快得多 */
export const TUBE_CUT = ` vec2 tfw=fwidth(vP.xz);if((tk==21||tk==22||tk==26||tk==30||tk==36)&&uMode<.5)discard;
 if(tk==19&&(uBox.w>.5||brk())){vec3 V=normalize(uEye-vP),c=tWater(vP,V,tfw);float d=length(uEye-vP);if(uEye.z>0.&&uMode>.5)d*=clamp(-vP.z/max(uEye.z-vP.z,1.),0.,1.);c=mix(c,tHaze(vP.z),1.-exp(-d/uTube.z));gl_FragColor=vec4(c*uGain,1.);return;}
 if(tk==29){gl_FragColor=vec4(tHaze(vP.z)*uGain,1.);return;}
 if(tk==26){vec3 V=normalize(uEye-vP),T=refract(-V,vec3(0.,0.,1.),.752),A,D;vol(vec3(0.,TWL+1.5,vP.z),A,D);float s=TWL-vP.y;vec3 c=tBody(vP,T,A*.5*tGlow(vP.z))*1.3+mix(vec3(.5,.75,.85),vec3(.62,.58,.38),tMurk(vP))*.22*exp(-s*1.6)+mix(vec3(.004,.03,.04),vec3(.085,.078,.044),tMurk(vP))*tGlow(vP.z)*exp(-s*.05);float gl=.02+.98*pow(max(0.,1.-abs(V.z)),5.);c=c*(1.-gl)+uFill*.35*gl+vec3(.004,.012,.016);gl_FragColor=vec4(c*uGain,1.);return;}
 if(tk==30){float s=${f(TW)}-vP.y;vec3 w=vec3(vP.x*.5+vP.y*.16,uT*.35,vP.y*.05);float ray=pow(max(0.,1.-abs(2.*vn3(w)-1.)),3.);vec3 c=mix(vec3(.10,.44,.52),vec3(.008,.085,.13),1.-exp(-s*.075))*(.75+.5*uOn)+vec3(.35,.7,.75)*(ray*.16*exp(-s*.07)+.5*exp(-s*3.));gl_FragColor=vec4(c*.55*uGain,1.);return;}
 if(tk==21||tk==22||tk==36){vec2 u=vP.xy;float px=length(fwidth(u)),lit=.55+.75*max(0.,uSun.z)*step(.02,uSun.y);vec3 c;if(tk==22){float a=length(vec2(u.x,u.y-TY));if(!brk()&&a<53.6||tHole(u))discard;c=strata(vP,smoothstep(.1,.6,px),1.,0.)*1.25;if(brk()){/* 水从裂口渗进岩层，管子四周一大片是湿的 */float s=smoothstep(110.,6.,a-54.+26.*vn3(vec3(u*.045,8.)))*smoothstep(-128.,-150.,u.y+9.*vn3(vec3(u*.08,1.)));c*=mix(vec3(1.),vec3(.40,.47,.50),s*.85);}else c*=mix(.5,1.,smoothstep(53.6,60.,a));c*=mix(vec3(1.),vec3(.62,.70,.74),smoothstep(.45,.75,vn3(vec3(u*.05,3.)))*smoothstep(-60.,-120.,u.y)*.6);}else if(tk==36){/* 沙堆的断面：一层层顺着坡，靠水的一截是湿的 */float d=u.y+.66*length(vec2(u.x-SHAFT.x,6.))+5.*vn3(vec3(u*.05,2.)),l=vn3(vec3(d*1.7,u.x*.03,1.)),w=smoothstep(TWL+2.6,TWL-.4,u.y+1.4*vn3(vec3(u*.3,4.)));c=SANDC*(.62+.5*l)*(.9+.2*mix(vn3(vec3(u*3.,5.)),.5,smoothstep(.1,.5,px)));c*=mix(vec3(1.),vec3(.42,.40,.38),w);}else{c=vC.rgb*vC.rgb*.8;float h=abs(fract((u.x+u.y)*.9)-.5)*2.;c*=mix(1.,.8+.35*smoothstep(.35,.6,h),1.-smoothstep(.15,.5,px));}
  c*=uFill*lit*mix(1.,.42,smoothstep(0.,-190.,vP.y))+vec3(.016,.017,.018);gl_FragColor=vec4(c*uGain,1.);return;}
discard;`;
/** 管片：缝、螺栓、水线、锈。改 base、n、ro、cav */
export const TUBE_WALL = `if(tk==27||tk==28){alb*=.05;metal=0.;ro=.3;}
 if(tk>=31&&tk<=33){float px=length(fwidth(vP)),far=smoothstep(.12,.7,px);metal=0.;if(tk==31){/* 洞壁：一层层的沉积岩，往下是湿的 */base=strata(vP,far,1.,0.)*1.15;float g=mix(vn3(vP*vec3(.9,2.6,.9)),.5,far),wt=smoothstep(TWL+16.,TWL+1.,vP.y+9.*vn3(vP*.11)),run=smoothstep(.62,.8,mix(vn3(vec3((vP.x+vP.z)*.9,vP.y*.05,(vP.x-vP.z)*.9)),.5,smoothstep(.4,2.,px)))*step(N.y,.4);base*=mix(1.,.42,max(wt,run*.6))*(.75+.5*g);ro=mix(.9,.28,max(wt,run*.55));n=lump(vP,n,g*.35+.1*mix(vn3(vP*4.3),.5,far),1.-.6*far);}
  else if(tk==32){/* 沙面：风吹不到，只有滑下来的细纹；水边一圈湿沙 */float a=vn3(vP*.35),b=mix(vn3(vP*6.),.5,far),wt=smoothstep(TWL+2.2,TWL+.3,vP.y+1.1*a);base=SANDC*(.66+.28*a+.16*b);base*=mix(vec3(1.),vec3(.36,.345,.33),wt);ro=mix(.95,.3,wt);n=lump(vP,n,.10*a+.035*b,1.-.7*far);}
  else{/* 沙虫的皮：一节一节的环，节缝里是浅色的软皮，背上沾着沙 */float s=vU.y/1.9,q=fract(s),id=floor(s),a=mix(vn3(vec3(vU.x*2.2,vU.y*.8,id*3.)),.5,far),w=mix(vn3(vec3(vU.x*.7,vU.y*7.,2.)),.5,smoothstep(.04,.2,px)),fold=smoothstep(.80,.9,q)*(1.-smoothstep(.96,1.,q))+.5*(1.-smoothstep(0.,.08,q));vec3 k=mix(vec3(.225,.140,.085),vec3(.36,.245,.155),a)*(.8+.4*h1(id*3.7))*(.78+.34*w);k=mix(k,vec3(.50,.29,.215),fold*.75);k=mix(k,SANDC*.8,smoothstep(.45,.95,N.y)*smoothstep(.42,.66,vn3(vP*1.3)*.7+a*.3)*.7);base=k;ro=mix(.46,.30,fold)+.18*a;n=lump(vP,n,.10*w+.12*a-.10*fold,1.-.6*far);cav=1.-.35*fold;}
  alb=base;ao=vA*cav;}
 if(tk==20&&(uBox.w>.5||brk())){float a=atan(vP.x,vP.y-TY),s=a*TR,z=vP.z,rg=floor(z/4.),o=mod(rg,2.)*7.14;vec2 u=vec2(z,s+o),sz=vec2(4.,14.28),pf=vec2(length(vec2(dFdx(z),dFdy(z))),length(vec2(dFdx(s),dFdy(s))));if(pf.y>9.)pf.y=.02;float px=max(pf.x,pf.y),fine=1.-smoothstep(.02,.09,px);vec2 q=(fract(u/sz)-.5)*sz,e=sz*.5-abs(q),k=min(vec2(1.),.09/max(pf,vec2(1e-4))),sm=(1.-smoothstep(vec2(.03),vec2(.05)+pf,e))*k,rim=(1.-smoothstep(vec2(.10),vec2(.16)+pf,e))*k;float sl=max(sm.x,sm.y),id=h1(rg*17.3+floor(u.y/14.28)*31.7);
 /* 每块管片中间凹下去一格，四周一圈螺栓 */vec2 pn=abs(q)-vec2(1.42,6.2);float pan=max(pn.x,pn.y),pe=(1.-smoothstep(.02,.05+px,abs(pan)))*min(1.,.07/max(px,1e-4)),bolt=0.;if(px<.09){vec2 bq=vec2(abs(q.x)-1.71,mod(q.y+.51,1.02)-.51);bolt=max(1.-smoothstep(.085,.10+px,length(bq)),0.);vec2 b2=vec2(mod(q.x+.4,.8)-.4,abs(q.y)-6.82);bolt=max(bolt,step(abs(q.x),1.3)*(1.-smoothstep(.085,.10+px,length(b2))));bolt*=1.-smoothstep(.05,.09,px);}
 float y=vP.y-TWL,g0=vn3(vec3(z*.11,s*.09,1.)),g1=mix(vn3(vec3(z*.9,s*.8,4.)),.5,smoothstep(.3,1.2,px)),run=mix(vn3(vec3(z*2.3,s*.07,9.)),.5,smoothstep(.12,.5,px));vec3 c=vec3(.25,.272,.285)*(.9+.2*id)*(.86+.28*g0)*(.93+.14*g1);c*=pan<0.?.93:1.;c=mix(c,vec3(.03,.033,.036),sl*.85);c*=1.-.18*rim.x-.18*rim.y;c*=1.-.35*pe;c=mix(c,vec3(.20,.21,.215),bolt*.8);
 /* 水线：打湿的一条深色带，上沿一圈盐霜，往下是水垢 */float wl=y-.9*g0-.35*sin(z*.21)-.4*g1,wet=1.-smoothstep(1.5,2.5,wl),salt=smoothstep(1.7,2.5,wl)*(1.-smoothstep(2.6,3.6+1.6*run,wl));c*=mix(1.,.42,wet);c=mix(c,vec3(.55,.56,.54),salt*.4*(.4+.6*g1));
 float age=min(uTube.x,1.6),str=smoothstep(.52,.86,run)*smoothstep(1.,14.,y);c*=1.-(.16+.22*age)*str;float ru=age*smoothstep(.58,.82,run*.6+g0*.45)*(.35+.65*max(sl,rim.x));c=mix(c,vec3(.17,.075,.03)*(.7+.6*g1),ru*.75);
 base=c;ro=mix(.44+.14*(g1-.5)+.1*str,.13,wet)+.25*ru;cav=1.-.6*sl;alb=c;ao=vA*cav;metal=.42*(1.-ru)*(1.-salt*.6);n=normalize(mix(N,n,.10));if(px<.3)n=lump(vP,n,-.05*sl-.022*rim.x-.022*rim.y+.03*smoothstep(-.03,.03,pan)+.05*bolt+.006*g1,1.);}
`;
/** 管子里所有东西的灯光：坏了的灯那几节暗下来，靠近净化环的地方多一份蓝光，水面晃出来的光斑 */
export const TUBE_LIGHT = `if(brk()&&uBox.w<.5){/* 断口里：烘好的天光按时辰减弱，洞口正下方再加一束直射的日光 */float dy=tDay();E*=mix(.10,1.,dy);vec2 q=vP.xz-SHAFT.xz-LEAN*(SHAFT.y-vP.y);float b=(1.-smoothstep(7.,11.5,length(q)+2.2*vn3(vec3(q*.35,1.))))*step(vP.y,SHAFT.y+26.);E+=vec3(1.,.90,.74)*b*dy*9.*max(0.,dot(n,normalize(vec3(-LEAN.x,1.,-LEAN.y))))*ao;}
 if(uBox.w>.5){E=E*tGlow(vP.z)+ringE(vP.z)*(.35+.65*max(0.,n.z*sign(tRing(vP.z)-vP.z)))*ao;float y=vP.y-TWL;if(y<30.&&n.y<.5){float a=atan(vP.x,vP.y-TY)*TR,k=1.-smoothstep(.2,.9,length(fwidth(vP)));if(k>0.){vec3 w=vec3(vP.z*.42+uTube.y*uT*.10,a*.42,uT*.55);float c1=1.-abs(2.*vn3(w+1.3*vn3(w*.6+5.))-1.);E+=vec3(.62,.86,.95)*tGlow(vP.z)*pow(max(0.,c1),5.)*.34*exp(-max(0.,y)/5.)*k;}}}
`;
/** 管壁和金属的反光换成真的沿圆筒求交 */
export const TUBE_ENV = `if((uBox.w>.5||brk())&&(tk==20||m==5)&&length(vec2(vP.x,vP.y-TY))<TR+.3){env=tSky(vP+N*.08,R,.03+ro*.34)*ao*sa;if(tk==20)env*=.9;env=min(max(env,vec3(0.)),vec3(40.));}
`;
/** 自发光：27 灯，28 净化环 */
export const TUBE_GLOW = `else if(k==27)e*=tOn(floor(vP.z/${f(BAY)}),step(.5,vF.z/255.));else if(k==28)e*=ringOn(tRing(vP.z))*(.9+.1*sin(uT*1.3+vU.x*.25));`;
export const TUBE_FOG = `if(brk()&&uBox.w<.5&&vP.z<-1.){float d=dist;if(uEye.z>0.&&uMode>.5)d*=clamp(-vP.z/max(uEye.z-vP.z,1.),0.,1.);c=mix(c,vec3(.40,.37,.31)*(.03+.30*tDay()),1.-exp(-d/420.));}
 if(uBox.w>.5){c=min(max(c,vec3(0.)),vec3(64.));float d=dist;if(uEye.z>0.&&uMode>.5)d*=clamp(-vP.z/max(uEye.z-vP.z,1.),0.,1.);c=mix(c,tHaze(vP.z),1.-exp(-d/uTube.z));}
`;
/** 透明的水雾 */
export const TUBE_MIST = `if(tk==34||tk==35){float d=length(uEye-vP),k;vec3 col;if(tk==34){/* 天光里的灰尘：从洞口往下慢慢散开 */float e=1.-abs(vU.x*2.-1.);k=e*e*(3.-2.*e)*smoothstep(0.,.45,vU.y)*smoothstep(1.,.80,vU.y)*(.55+.6*vn3(vec3(vP.x*.09+uT*.03,vP.y*.045+uT*.05,vP.z*.09)))*smoothstep(6.,30.,d);col=vec3(1.,.93,.78)*tDay()*vC.a*.30;}else{/* 从坑底漏下来的沙 */float q=abs(vU.x*2.-1.);k=smoothstep(1.,.2,q)*smoothstep(.35,.75,vn3(vec3(vU.x*9.,vU.y*7.+uT*3.4,vP.z)))*(.4+.6*vn3(vec3(vU.x*21.,vU.y*31.+uT*9.,3.)));col=SANDC*(.05+1.5*tDay())*vC.a;}gl_FragColor=vec4(col*k*uGain,tk==34?.02*k:.55*k*vC.a);return;}
 if(tk==25){vec2 q=abs(vU*2.-1.);float d=length(uEye-vP),a=(vn3(vec3(vP.x*.09,vP.y*.13-uT*.16,vP.z*.07+uT*.22))*.6+vn3(vec3(vP.x*.27+uT*.1,vP.y*.31-uT*.35,uT*.3))*.4);a=smoothstep(.36,.9,a)*(1.-smoothstep(.3,1.,q.x))*(1.-vU.y)*(1.-vU.y)*vC.a*smoothstep(14.,60.,d)*smoothstep(.55,.92,abs(uEye.z-vP.z)/max(d,1e-3))*smoothstep(0.,.4,vU.y)*1.5;vec3 c=(vec3(.42,.52,.56)*tGlow(vP.z)+ringE(vP.z)*.5)*a;gl_FragColor=vec4(c*uGain,a*.8);return;}
`;
/** 给 uTubeL 用的 256 格表，第 i 格是第 i − 232 节 */
export function lampTable(): Uint8Array { const t = new Uint8Array(1024); for (let i = 0; i < 256; i++) { const b = i - 232; let s = 0, w = 0; for (let k = -3; k <= 3; k++) { const e = Math.exp(-k * k * .7); s += e * (+alive(b + k, 0) + +alive(b + k, 1)) / 2; w += e; } t.set([+alive(b, 0) * 255, +alive(b, 1) * 255, Math.round(255 * (.07 + .93 * s / w)), 255], i * 4); } return t; }
