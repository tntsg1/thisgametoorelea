// 海洋、湖泊、河流的水面。波浪来自启动时按海浪谱生成的一张可平铺坡度贴图；
// 缩小级同时平均坡度和坡度平方，差值就是像素里看不清的波浪，直接变成粗糙度。所以远处只剩平滑反光，不会出现重复格子。
import * as THREE from 'three';
import { TILE_FS } from './ground.glsl.ts';
import { Pass } from './gl.ts';
import { COMMON } from './shared.ts';

const N = 512, WAVES = 96;
/** RG 坡度，B 浪高（0–1，越高越接近浪尖），A 坡度平方和。总坡度方差归一到 1，用的时候再乘风速对应的量 */
export function waveTex(r: THREE.WebGLRenderer): THREE.Texture {
  // 每条波取整数波数，保证平铺；各倍频程坡度能量相同（海浪谱的饱和区），方向以主风向为中心散开
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, W: THREE.Vector4[] = []; let v = 0;
  for (let i = 0; i < WAVES; i++) {
    const f = (i + rnd()) / WAVES, k = 4 * 2 ** (f * 5), spread = .55 + .75 * f, a = .35 + (rnd() + rnd() + rnd() - 1.5) * spread * 1.35, x = Math.round(Math.cos(a) * k), y = Math.round(Math.sin(a) * k); if (!x && !y) continue;
    const g = (.75 + .5 * rnd()) * Math.min(1, .35 + f * 2.2); v += g * g / 2; W.push(new THREE.Vector4(x, y, rnd() * 6.2832, g));
  }
  for (const w of W) w.w /= Math.sqrt(v); while (W.length < WAVES) W.push(new THREE.Vector4(1, 0, 0, 0));
  const t = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
  const p = new Pass(/* glsl */`uniform vec4 W[${WAVES}];out vec4 o;void main(){vec2 s=vec2(0);float h=0.;for(int i=0;i<${WAVES};i++){vec4 w=W[i];float k=length(w.xy),a=6.2831853*dot(w.xy,v)+w.z,e=exp(.75*(sin(a)-1.)),d=cos(a)*e*1.62;s+=w.xy/k*w.w*d;h+=w.w/k*(e-.53)*6.;}o=vec4(s,clamp(.5+h*.42,0.,1.),dot(s,s));}`, { W: { value: W } });
  p.run(r, t); p.dispose(); return t.texture;
}

export const WATER_FS = COMMON + TILE_FS + /* glsl */`
in float vD;uniform sampler2D tN,tWav;out vec4 oC;
#include <lighting>
// 一层波浪：整数系数的旋转保证跨地块连续。M 每行长度为 k，D 为 2 的幂，实际平铺边长 D/k 米
void wav(vec2 p,mat2 M,float k,float D,vec2 dx,vec2 dy,vec2 flow,float amp,inout vec2 s,inout float var,inout float h){
 vec4 c=textureGrad(tWav,M*p/D+flow,M*dx/D,M*dy/D);mat2 R=transpose(M)/k;s+=R*c.xy*amp;var+=max(0.,c.a-dot(c.xy,c.xy))*amp*amp;h+=(c.b-.5)*amp;}
void main(){
#ifdef CUT
 if(cutAway(vR))discard;
#endif
 vec4 a=tileA();float d=a.w;if(d<0.)discard;vec3 up=normalize(vR+uCam);float dist=length(vR);vec3 V=-vR/dist;
 vec2 p=vW.xy,m=vW.zw,dx=dFdx(p),dy=dFdy(p);float t=uTime,fp=max(length(dx),length(dy)),lv=vH+vD,sea=1.-smoothstep(.3,3.,min(abs(lv),abs(lv+28.))); // 水面海拔为 0 的是海，里海也按海画
 // 风区：大片深浅不同的水面。湖面和浅水浪小
 vec4 n0=textureGrad(tN,m/262144.,dFdx(m)/262144.,dFdy(m)/262144.),n1=textureGrad(tN,m.yx/16384.+n0.xy*.35,dFdx(m.yx)/16384.,dFdy(m.yx)/16384.),n2=textureGrad(tN,p/2048.+n1.xy*.5+t*.0007,dx/2048.,dy/2048.);
 n0=mix(n0,vec4(.5),smoothstep(1200.,7000.,fp)); // 这层噪声 262 公里重复一次，太空里会看出方格
 float wind=clamp(1.+(n0.x-.5)*1.1+(n1.y-.5)*1.2+(n2.x-.5)*1.3,.3,1.8)*mix(.42,1.,sea)*(.35+.65*smoothstep(0.,6.,d));
 vec2 s=vec2(0);float var=0.,h=0.,A=.118*wind;vec2 q=p+(n2.xy-.5)*46.;
 wav(q,mat2(1.,2.,2.,-1.),2.236,1024.,dx,dy,vec2(-.0118,-.0043)*t,A*.72,s,var,h);
 wav(q,mat2(3.,1.,-1.,3.),3.162,2048.,dx,dy,vec2(-.0071,.0052)*t,A*.62,s,var,h);
 wav(p,mat2(2.,1.,-1.,2.),2.236,128.,dx,dy,vec2(-.031,.017)*t,A*.80,s,var,h);
 if(fp<1.2)wav(p,mat2(2.,3.,-3.,2.),3.606,32.,dx,dy,vec2(.055,-.071)*t,A*.72,s,var,h);else var+=A*A*.518;
 vec3 T=normalize(FU[vL.z]-up*dot(FU[vL.z],up)),B=cross(up,T);float ss=length(s);s*=min(1.,.75/max(.75,ss));vec3 N=normalize(up-T*s.x-B*s.y);if(dot(N,V)<.02)N=normalize(N+V*(.02-dot(N,V)));
 float sg=sqrt(var*.5),al2=var+.0016+.034*uSpace*(.7+.6*n0.y),rg=sqrt(sqrt(al2)),nv=max(.001,dot(N,V)),F=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
 Sky S=skyAt(vR,up);float ns=max(0.,S.mu),nS=max(0.,dot(N,uSun)),sh=uKeyMoon<.5&&ns>0.?keySh(vR,ns):1.;vec3 E=S.sun*ns*sh+S.moon*max(0.,S.mm)+S.sky;
 // 水体颜色：深水只剩蓝光，浅水偏绿；浪尖透光略亮
 vec3 wc=mix(mix(vec3(.030,.058,.050),vec3(.020,.050,.055),sea),mix(vec3(.0032,.0082,.0110),vec3(.0016,.0058,.0135),sea),1.-exp(-d*.11));wc*=1.+clamp(h*6.,-.4,1.2)*.5*sea;
 vec3 R=reflect(-V,N);R=normalize(R+up*(sg*1.3+max(0.,-dot(R,up))));
 vec3 c=wc*E*(1.-F)+skySpec(R,up,S,.1+rg*.5)*F+S.sun*nS*specG(N,V,uSun,nS,sqrt(al2),.02)*sh*(1.-.35*uSpace);
 if(S.moon.g>0.){float nm=max(0.,dot(N,uMoon));c+=S.moon*nm*specG(N,V,uMoon,nm,sqrt(al2),.02)*(1.-.85*uSpace);}
 // 浪花：岸边一道道推上来的碎浪，加上大风处的白头浪
 float near=1.-smoothstep(3.,14.,fp),foam=0.;
 if(near>0.){float w=texture(tN,p/11.+t*.012).y,w2=texture(tN,p.yx/37.-t*.006).x,b=fract(d*.42-t*.055*(.6+.8*n2.y)+w2*.9);foam=smoothstep(1.7,.15,d)*smoothstep(.42,.9,b+(w-.5)*1.1)*smoothstep(0.,.10,d)*mix(.10,1.,sea);foam=max(foam,smoothstep(.09,.20,h*wind)*smoothstep(.45,.62,w+(w2-.5)*.6)*smoothstep(1.05,1.5,wind)*.8)*near;}
 c=mix(c,E*.21,clamp(foam,0.,1.)*.85);
 // 湖和河浑浊，看不到底；从高处看任何浅水都不该透出岸上的颜色
 float o=max(max(1.-exp(-d*mix(1.5,.42,sea)),smoothstep(20.,250.,fp)*.86),max(F,foam))*smoothstep(0.,.10,d);oC=vec4(air(c,vR),o);}`;
