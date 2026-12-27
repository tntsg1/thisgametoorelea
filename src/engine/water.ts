// 海洋、湖泊、河流的水面。波浪来自启动时按海浪谱生成的一张可平铺坡度贴图；
// 缩小级同时平均坡度和坡度平方，差值就是像素里看不清的波浪，直接变成粗糙度。所以远处只剩平滑反光，不会出现重复格子。
import * as THREE from 'three';
import { MAPW } from './cube.ts';
import { TILE_FS } from './ground.glsl.ts';
import { RAIN_GLSL } from '../shared/rain.ts';
import { Pass } from './gl.ts';
import { COMMON } from './shared.ts';

const N = 512, WAVES = 96;
/** RG 坡度，B 浪高（0–1，越高越接近浪尖），A 坡度平方和。总坡度方差归一到 1，用的时候再乘风速对应的量 */
const WAVE_FS = Pass.once(/* glsl */`uniform vec4 W[${WAVES}];out vec4 o;void main(){vec2 s=vec2(0);float h=0.;for(int i=0;i<${WAVES};i++){vec4 w=W[i];float k=length(w.xy),a=6.2831853*dot(w.xy,v)+w.z,e=exp(.75*(sin(a)-1.)),d=cos(a)*e*1.62;s+=w.xy/k*w.w*d;h+=w.w/k*(e-.53)*6.;}o=vec4(s,clamp(.5+h*.42,0.,1.),dot(s,s));}`);
export function waveTex(r: THREE.WebGLRenderer): THREE.Texture {
  // 每条波取整数波数，保证平铺；各倍频程坡度能量相同（海浪谱的饱和区），方向以主风向为中心散开
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, W: THREE.Vector4[] = []; let v = 0;
  for (let i = 0; i < WAVES; i++) {
    const f = (i + rnd()) / WAVES, k = 4 * 2 ** (f * 5), spread = .55 + .75 * f, a = .35 + (rnd() + rnd() + rnd() - 1.5) * spread * 1.35, x = Math.round(Math.cos(a) * k), y = Math.round(Math.sin(a) * k); if (!x && !y) continue;
    const g = (.75 + .5 * rnd()) * Math.min(1, .35 + f * 2.2); v += g * g / 2; W.push(new THREE.Vector4(x, y, rnd() * 6.2832, g));
  }
  for (const w of W) w.w /= Math.sqrt(v); while (W.length < WAVES) W.push(new THREE.Vector4(1, 0, 0, 0));
  const t = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
  const p = new Pass(/* glsl */WAVE_FS, { W: { value: W } });
  p.run(r, t); p.dispose(); return t.texture;
}

export const WATER_FS = COMMON + TILE_FS + RAIN_GLSL + /* glsl */`
in float vD;uniform sampler2D tN,tWav,tPrev;out vec4 oC;
#include <lighting>
// 一层波浪：整数系数的旋转保证跨地块连续。M 每行长度为 k，D 为 2 的幂，实际平铺边长 D/k 米
void wav(vec2 p,mat2 M,float k,float D,vec2 dx,vec2 dy,vec2 flow,float amp,inout vec2 s,inout float var,inout float h){
 vec4 c=textureGrad(tWav,M*p/D+flow,M*dx/D,M*dy/D);mat2 R=transpose(M)/k;s+=R*c.xy*amp;var+=max(0.,c.a-dot(c.xy,c.xy))*amp*amp;h+=(c.b-.5)*amp;}
/** 河水：xy 流向（地块的 u、v 方向），z 急缓 0–6，w 是河的程度，另外返回 nar：两岸夹住的窄溪。方向是逐格的编号，不能直接插值，先解开再混合 */
vec4 flowAt(out float nar){nar=0.;vec2 u=mapUV(vUV)*${MAPW}.-.5,f=fract(u);ivec2 i=ivec2(floor(u));vec4 r=vec4(0);for(int k=0;k<4;k++){ivec2 o=ivec2(k&1,k>>1);float q=texelFetch(tA,ivec3(clamp(i+o,ivec2(0),ivec2(${MAPW - 1})),vL.x),0).z;if(q<7.5)continue;q=floor(q-7.5);float w=(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y)+1e-4,z=floor(q/256.),a=(q-z*256.)*.0245436926;if(z>6.5){z-=7.;nar+=w;}r+=vec4(cos(a),sin(a),z,1.)*w;}
 if(r.w>0.){r.xyz/=r.w;nar/=r.w;}float l=length(r.xy);r.xy=l>1e-3?r.xy/l:vec2(1.,0.);return r;}
/** 顺着水流拉长的条纹：沿流向取几点平均。两份错开半个周期的纹理轮流淡入淡出，水流方向处处不同也不会越拉越花 */
float streak(vec2 p,vec2 f,float D,float L,vec2 dx,vec2 dy,vec3 ph,float v){float a=0.,b=0.;for(int i=-1;i<2;i++){vec2 q=p+f*L*float(i);a+=textureGrad(tN,(q-f*v*ph.x)/D,dx/D,dy/D).w;b+=textureGrad(tN,(q-f*v*ph.y)/D+.37,dx/D,dy/D).w;}return mix(a,b,ph.z)/3.;}
/** 屏幕里的倒影：沿反射方向在上一帧画面里找第一处被挡住的地方，w 是可信程度。
 * 走到头还没碰到，就取那个方向尽头的画面（远山、天空和云）；左右出了画面就对折回来，岸线大体是横着延续的；上边出了画面，低处的反射还是山，拿画面顶边凑数 */
float dAt(vec2 u){return exp2(texelFetch(tAO,ivec2(u*vec2(textureSize(tAO,0))),0).y);}
vec2 fold(vec2 u){float x=abs(u.x);x=x>1.?2.-x:x;return vec2(clamp(x,.002,.998),clamp(u.y,.002,.998));}
vec4 mirror(vec3 P,vec3 R,vec3 up,float z,float sg,float ref){if(uAoOn<.5)return vec4(0);vec4 A=uAoM*vec4(P,1.),B=uAoM*vec4(R,0.);float t=max(z*.012+.05,/* 先离开水面三个像素再找，否则半分辨率的深度会让光线碰到水面自己，远处出横纹 */z*uPix*4./max(.03,dot(R,up)))*(1.+.4*jitN()),p0=0.,w=1.;vec2 u=vec2(0);bool hit=false;
 for(int i=0;i<21;i++){vec4 q=A+B*t;if(q.w<=.1)return vec4(0);u=q.xy/q.w*.5+.5;if(u.y<0.||u.x<-1.||u.x>2.)return vec4(0);if(u.y>1.){w=dAt(fold(u))<4e6?.85*(1.-smoothstep(.10,.42,dot(R,up))):0.;break;}float d=dAt(fold(u)),g=q.w-d;if(g>0.&&g<(t-p0)*abs(B.w)*1.6+.05*d+.3){ // 可能碰上了：往回找准位置。找准以后还差得远，说明是从树后面穿过去的，继续往前走
   float a=p0,b=t,r=g;vec2 y=u;for(int k=0;k<5;k++){float m=(a+b)*.5;vec4 e=A+B*m;vec2 h=e.xy/e.w*.5+.5;float x=e.w-dAt(fold(h));if(x>0.){b=m;y=h;r=x;}else a=m;}
   if(r<(b-a)*abs(B.w)*2.+.012*d+.15){hit=true;t=b;u=y;break;}}p0=t;t*=1.4;}
 if(!hit&&w==1.){if(B.w<=1e-4)return vec4(0);u=B.xy/B.w*.5+.5;if(u.y<0.||u.x<-1.||u.x>2.)return vec4(0);}
 /* 看不清的细浪把倒影上下抹开，离岸越近越清楚 */float l=sg*2.6*(hit?t/(t+z*.5):1.)*uVp.y/uPix;vec3 c=vec3(0);float n=0.;int N=l>uVp.y*4.?10:4;/* 岸上的灯又小又亮，取样稀了会漏掉，倒影就拉不成长条 */for(int i=0;i<N;i++){float k=((float(i)+jitN())/float(N)-.5)*5.;vec2 su=fold(u+vec2(0.,l*k*.5));if(dAt(su)<z*.9)continue;/* 比这片水还近的东西照不进来 */vec3 s=textureLod(tPrev,su,0.).rgb;if(any(isnan(s))||any(isinf(s)))continue;float q=exp(-k*k*.45)*(1.+min(40.,lum(s)/ref)*.18);/* 比天空亮得多的点多算一些：灯画出来比真灯暗，按面积平均会看不见 */c+=s*q;n+=q;}if(n<=0.)return vec4(0);c/=n;vec2 f=fold(u);
 if(dAt(f)>4e6)w*=1.-smoothstep(.82,1.,u.y);return vec4(c,w*smoothstep(-1.,-.6,u.x)*smoothstep(2.,1.6,u.x));}
void main(){
#ifdef CUT
 if(cutAway(vR))discard;
#endif
 vec4 a=tileA();float d=a.w;/* 水底有多陡 */vec2 gd=vec2(dFdx(d),dFdy(d)),ja=dFdx(vW.xy),jb=dFdy(vW.xy);float bed=length(vec2(jb.y*gd.x-ja.y*gd.y,ja.x*gd.y-jb.x*gd.x))/max(1e-9,abs(ja.x*jb.y-ja.y*jb.x));if(d<0.)discard;vec3 up=normalize(vR+uCam);float dist=length(vR);vec3 V=-vR/dist;
 vec2 p=vW.xy,m=vW.zw,dx=dFdx(p),dy=dFdy(p);float t=uTime,fp=max(length(dx),length(dy)),lv=vH+vD,sea=1.-smoothstep(.3,3.,min(abs(lv),abs(lv+28.))); // 水面海拔为 0 的是海，里海也按海画
 // 风区：大片深浅不同的水面。湖面和浅水浪小
 vec4 n0=textureGrad(tN,m/262144.,dFdx(m)/262144.,dFdy(m)/262144.),n1=textureGrad(tN,m.yx/16384.+n0.xy*.35,dFdx(m.yx)/16384.,dFdy(m.yx)/16384.),n2=textureGrad(tN,p/2048.+n1.xy*.5+t*.0007,dx/2048.,dy/2048.);
 n0=mix(n0,vec4(.5),smoothstep(1200.,7000.,fp)); // 这层噪声 262 公里重复一次，太空里会看出方格
 // 河：流向、流速，近处和远处两套顺流条纹
 float nar=0.;vec4 fw=sea<1.&&fp<400.?flowAt(nar):vec4(0);float rv=step(.001,fw.w)*(1.-sea),s1=.5,s2=.5,rap=0.;vec3 ph=vec3(0);float v=0.;
 if(rv>0.){ph.xy=fract(t/6.+n2.xy*.7+vec2(0.,.5));ph.z=abs(1.-2.*ph.x);ph.xy=(ph.xy-.5)*6.;v=mix(.35,1.5,smoothstep(.1,2.5,d))*(1.+fw.z*.35);rap=clamp(fw.z-.6,0.,5.)*(1.-smoothstep(8.,40.,fp))*smoothstep(4.,1.5,d);
  if(fp<3.)s1=mix(.5+(streak(p,fw.xy,64.,2.6,dx,dy,ph,v)-.5)*1.9,.5,smoothstep(1.2,3.,fp));s2=mix(streak(p+n2.zw*30.,fw.xy,1536.,46.,dx,dy,ph,v),.5,smoothstep(30.,90.,fp));}
 float slick=mix(1.,clamp(.35+(s1-.5)*1.4+(s2-.5)*2.4+.5,.25,1.9),rv);
 float wind=clamp(1.+(n0.x-.5)*1.1+(n1.y-.5)*1.2+(n2.x-.5)*1.3,.3,1.8)*mix(mix(.34,.15,rv),1.,sea)*(.35+.65*smoothstep(0.,6.,d));
 vec2 s=vec2(0);float var=0.,h=0.,A=.118*wind*slick;vec2 q=p+(n2.xy-.5)*46.;
 wav(q,mat2(1.,2.,2.,-1.),2.236,1024.,dx,dy,vec2(-.0118,-.0043)*t,A*.72*(1.-rv*.6),s,var,h);
 wav(q,mat2(3.,1.,-1.,3.),3.162,2048.,dx,dy,vec2(-.0071,.0052)*t,A*.62*(1.-rv*.6),s,var,h);
 wav(p,mat2(2.,1.,-1.,2.),2.236,128.,dx,dy,vec2(-.031,.017)*t,A*.80,s,var,h);
 if(fp<1.2)wav(p,mat2(2.,3.,-3.,2.),3.606,32.,dx,dy,vec2(.055,-.071)*t,A*.72,s,var,h);else var+=A*A*.518;
 if(rv>0.){ // 水流自己的波纹：随水走，浅处、急处更碎
  float C=(.028+.022*rap+.03*nar)*(.5+.5*slick)*mix(1.5,1.,smoothstep(.2,1.6,d));if(fp<2.5){wav(p-fw.xy*v*ph.x,mat2(2.,1.,-1.,2.),2.236,32.,dx,dy,vec2(0),C*(1.-ph.z),s,var,h);wav(p-fw.xy*v*ph.y,mat2(1.,2.,-2.,1.),2.236,32.,dx,dy,vec2(.41),C*ph.z,s,var,h);}else var+=C*C*.6;}
 vec3 T=normalize(FU[vL.z]-up*dot(FU[vL.z],up)),B=cross(up,T);float ss=length(s);s*=min(1.,.75/max(.75,ss));vec3 N=normalize(up-T*s.x-B*s.y);if(dot(N,V)<.02)N=normalize(N+V*(.02-dot(N,V)));
 // 从水下往上看：头顶一个圆窗里是天，圆窗以外海面像镜子，照出下面的水
 if(uDive.x>.5){vec3 n=normalize(up-T*s.x-B*s.y),d=-V,Lw,E0=seaE(Lw);float ci=clamp(dot(d,n),0.,1.),sw=sqrt(var*.5),k=1.-1.7769*(1.-ci*ci),w=.02+1.5*sw,tr=smoothstep(-w,w,k),q=sqrt(max(k,0.)),F=.02+.98*pow(1.-q,5.);
  vec3 r=normalize(1.333*d+(q-1.333*ci)*n+up*.03);Sky S0=skyAt0(vR,up);float wd=.05+1.3*sw;vec3 a=mix(skyRad(r),vec3(lum(S0.sky)*.3183),uCOv)*1.25+S0.sun*(1.-uCOv)*exp(-(1.-dot(r,uSun))*2./(wd*wd))/(PI*wd*wd),R=d-2.*ci*n;R=normalize(R-up*max(0.,.02+dot(R,up)));
  vec3 c=mix(seaL(R,0.,3e3,-dot(R,up),E0,Lw),a,tr*(1.-F));oC=vec4(air(c,vR),1.);return;}
 float sg=sqrt(var*.5),al2=var+mix(.0016,.0007,rv)+.034*uSpace*(.7+.6*n0.y),rg=sqrt(sqrt(al2)),nv=max(.001,dot(N,V)),F=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
 Sky S=skyAt(vR,up);float ns=max(0.,S.mu),nS=max(0.,dot(N,uSun)),sh=uKeyMoon<.5&&ns>0.?keySh(vR,ns):1.;vec3 E=S.sun*ns*sh+S.moon*max(0.,S.mm)+S.sky;
 // 含沙量：黄土高原下来的河浑黄，秦岭以南清绿；顺流成条，深浅不匀。湖里沙子沉了，只剩一点
 float lat=asin(clamp(up.y,-1.,1.))*57.29578,lon=atan(up.x,up.z)*57.29578,silt=mix(.3,smoothstep(33.75,34.9,lat+(n1.x-.5)*.12),smoothstep(101.,103.,lon)*smoothstep(118.,115.,lon)*smoothstep(28.,30.,lat));/* 塔桑河下游的三角洲：全年浑黄 */silt=max(silt,smoothstep(86.6,87.4,lon)*smoothstep(90.2,89.2,lon)*smoothstep(21.2,21.6,lat)*smoothstep(26.8,25.4,lat));silt=clamp(silt*mix(.35,1.,rv)+(s2-.5)*.35*rv*(.3+silt),0.,1.)*(1.-sea);
 // 水体颜色：深水只剩蓝光，浅水偏绿；浪尖透光略亮
 vec3 wc=mix(mix(vec3(.020,.036,.026),vec3(.020,.050,.055),sea),mix(vec3(.0034,.0088,.0078),vec3(.0016,.0058,.0135),sea),1.-exp(-d*mix(.45,.11,sea)));wc=mix(wc,mix(wc,vec3(.016,.022,.013),.6),nar);{/* 雨林：沼泽林里流出来的水泡过落叶，像浓茶；大河带泥，偏黄褐 */float tn=rainF(vec2(lon,lat)*.0174533)*(1.-sea);wc=mix(wc,mix(vec3(.0085,.0060,.0030),vec3(.040,.031,.017),smoothstep(.35,.0,nar)*(.45+.3*s2)),tn*.85);silt*=1.-tn;}wc=mix(wc,vec3(.060,.046,.026),silt*.82);wc*=1.+clamp(h*6.,-.4,1.2)*.5*sea;
 vec3 R=reflect(-V,N);R=normalize(R+up*(sg*1.3+max(0.,-dot(R,up))));vec3 rf=skySpec(R,up,S,.1+rg*.5);
 // 窄溪头顶大半是树和山坡，只有往上看才见得到天
 rf=mix(rf,vec3(.016,.021,.011)*E,nar*.7*(1.-smoothstep(.35,.85,dot(R,up)+(n2.y-.5)*.5)));
 if(F>.035&&uSpace<.5&&dist<9e4){vec4 mr=mirror(vR,normalize(R-up*sg*.9*(1.-smoothstep(0.,.25,dot(R,up)-sg))),up,dist,sg,max(1e-6,lum(rf)));rf=mix(rf,mr.rgb,mr.w);}
 vec3 c=wc*E*(1.-F)+rf*F+S.sun*nS*specG(N,V,uSun,nS,sqrt(al2),.02)*sh*(1.-.35*uSpace);
 if(S.moon.g>0.){float nm=max(0.,dot(N,uMoon));c+=S.moon*nm*specG(N,V,uMoon,nm,sqrt(al2),.02)*(1.-.85*uSpace);}
 if(uSeaN>0)c+=seaUp(vR,up)*(1.-F)*mix(vec3(1.),vec3(.55+1.5*smoothstep(.35,.75,n2.y)),.5);// 海底城市的灯透到海面，被水面的起伏打碎
 // 浪花：岸边一道道推上来的碎浪，加上大风处的白头浪；河里是急流的白水和岸边打转的细沫
 float near=1.-smoothstep(3.,14.,fp),foam=0.;
 if(near>0.){float w=texture(tN,p/11.+t*.012).y,w2=texture(tN,p.yx/37.-t*.006).x,b=fract(d*.42-t*.055*(.6+.8*n2.y)+w2*.9);foam=smoothstep(1.7,.15,d)*smoothstep(.42,.9,b+(w-.5)*1.1)*smoothstep(0.,.10,d)*mix(.10*(1.-rv),/* 平缓的泥滩上浪早就散了，只有沙滩和礁岸才碎成白沫 */mix(.05,1.,smoothstep(.006,.020,bed)),sea);foam=max(foam,smoothstep(.09,.20,h*wind)*smoothstep(.45,.62,w+(w2-.5)*.6)*smoothstep(1.05,1.5,wind)*.8*sea)*near;}
 if(rap>0.){float w=mix(textureGrad(tN,(p-fw.xy*v*ph.x)/5.,dx/5.,dy/5.).w,textureGrad(tN,(p-fw.xy*v*ph.y)/5.+.6,dx/5.,dy/5.).w,ph.z);/* 白水成片，边上碎成沫。大江上的急滩更白；离远了细纹糊成一片，按平均的白度画，不然从高处看是一江平水 */float R=rap*(1.-nar),q=.70-.05*rap-.022*R,a=smoothstep(q,q+.16,s1+(s2-.5)*.4+(n2.y-.5)*.15+(w-.5)*.55)*min(1.,.35+.22*rap);a=mix(a,min(.7,.03+.12*rap)*smoothstep(0.,.8,rap)*smoothstep(.26,.70,s2*.70+n2.y*.30+(w-.5)*.35),smoothstep(1.2,5.,fp)*(1.-nar)*smoothstep(0.,.5,rap));foam=max(foam,a);}
 c=mix(c,E*.21,clamp(foam,0.,1.)*.85);
 // 清水能看到一两米深，浑水只有一两拃；从高处看任何浅水都不该透出岸上的颜色
 float o=max(max(1.-exp(-d*mix(mix(mix(.75,1.5,nar),5.,silt),.42,sea)),smoothstep(20.,250.,fp)*.86),max(F,foam))*smoothstep(0.,.10,d);oC=vec4(air(c,vR),o);}`;
