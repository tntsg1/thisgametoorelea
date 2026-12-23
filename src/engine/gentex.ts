// 启动时在 GPU 上生成的可平铺贴图：四通道噪声、树冠。
import * as THREE from 'three';
import { Pass } from './gl.ts';
const H = /* glsl */`
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float gn(vec2 p,float n,float s){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);float r[4];for(int k=0;k<4;k++){vec2 o=vec2(k&1,k>>1),g=normalize(h2(mod(i+o,n)+s*37.17)-.5+1e-4);r[k]=dot(g,f-o);}return mix(mix(r[0],r[1],u.x),mix(r[2],r[3],u.x),u.y);}
float fbm(vec2 v,float n,float s,int o){float a=.5,t=0.;for(int i=0;i<o;i++){t+=a*gn(v*n,n,s+float(i));n*=2.;a*=.55;}return t;}
float wor(vec2 v,float n,float s){vec2 p=v*n,i=floor(p);float d=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=i+vec2(x,y),c=o+h2(mod(o,n)+s);d=min(d,distance(c,p));}return d;}
out vec4 o;`;
const make = (size: number, body: string) => { const fs = Pass.once(H + body); return (r: THREE.WebGLRenderer) => { const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 }); const p = new Pass(fs, {}); p.run(r, t); p.dispose(); return t.texture; }; };
/** R、G：两组互不相关的分形噪声；B：带细节的胞格；A：高频分形。均值 0.5。 */
export const noiseTex = make(512, 'void main(){float w=wor(v+.012*vec2(fbm(v,16.,3.,3),fbm(v,16.,9.,3)),12.,5.);o=vec4(.5+fbm(v,4.,1.,7)*.95,.5+fbm(v,4.,21.,7)*.95,clamp(w*.95,0.,1.),.5+fbm(v,24.,41.,5)*.95);}');
/** 树冠俯视图，周期约 128 米：RG 法线，B 高度（越低越暗），A 每棵树的明暗差别 */
export const canopyTex = make(1024, `
vec2 tree(vec2 v){float best=0.,id=0.;for(int L=0;L<3;L++){float n=L==0?15.:L==1?21.:30.,R=L==0?.66:L==1?.60:.58,top=L==0?1.:L==1?.86:.66;vec2 p=v*n,i=floor(p);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=i+vec2(x,y),q=mod(o,n)+float(L)*51.,h=h2(q);vec2 c=o+.15+.7*h,d=p-c;float an=atan(d.y,d.x),rr=R*(.72+.4*h2(q+7.).x)*(1.+.10*sin(an*5.+h.x*40.)+.07*sin(an*9.+h.y*40.)),t=length(d)/rr;if(t<1.){float z=sqrt(1.-t*t)*.55*top+.45*top*(.75+.5*h2(q+3.).y)-.25*t*t;if(z>best){best=z;id=h2(q+11.).x;}}}}return vec2(best,id);}
void main(){float e=1./1024.;vec2 c=tree(v);float l=fbm(v,64.,2.,4)*.32;float x=tree(v+vec2(e,0)).x-tree(v-vec2(e,0)).x+(fbm(v+vec2(e,0),64.,2.,4)-fbm(v-vec2(e,0),64.,2.,4))*.32,y=tree(v+vec2(0,e)).x-tree(v-vec2(0,e)).x+(fbm(v+vec2(0,e),64.,2.,4)-fbm(v-vec2(0,e),64.,2.,4))*.32;vec3 n=normalize(vec3(-vec2(x,y)*9.,1.));o=vec4(n.xy*.5+.5,clamp(c.x*.8+l+.05,0.,1.),c.y);}`);
/** 三层同样大小的可平铺贴图，合成一个数组，只占一个贴图单元。
 *  0 细碎起伏：RG 坡度，B 高度，A 凹凸（沟里暗、脊上亮）。各尺度坡度相近，按像素大小选周期，任何高度都有清楚的地表质感
 *  1 沙丘：迎风坡缓、背风坡陡，RG 坡度，B 高度，A 背风坡
 *  2 岩壁：大小三级、朝向各异的断面，加两组断续的节理。RG 法线，B 凹处和缝的明暗（0 最暗），A 每个断面的深浅差别 */
export const layersTex = (r: THREE.WebGLRenderer) => { const t = new THREE.WebGLArrayRenderTarget(512, 512, 3, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 }); LAYERS.forEach((f, i) => { const p = new Pass(f, {}); p.run(r, t, i); p.dispose(); }); return t.texture; };
const RELIEF = /* glsl */`
float rg(vec2 v){vec2 q=v+.010*vec2(fbm(v,12.,61.,3),fbm(v,12.,67.,3));float n=14.,a=1.,t=0.,g=1.;for(int i=0;i<5;i++){float x=gn(q*n,n,71.+float(i)),y=1.-abs(x)*2.4;y=mix(x*1.6,y-.35,.62);t+=a*y*g;g=clamp(.55+y*.6,.25,1.2);n*=2.;a*=.52;}return t;}
void main(){float e=1./512.,c=rg(v),x0=rg(v-vec2(e,0)),x1=rg(v+vec2(e,0)),y0=rg(v-vec2(0,e)),y1=rg(v+vec2(0,e));o=vec4(clamp(.5+vec2(x1-x0,y1-y0)*.55,0.,1.),clamp(.5+c*.35,0.,1.),clamp(.5+(c*4.-x0-x1-y0-y1)*.55+c*.12,0.,1.));}`, DUNE = /* glsl */`
float du(vec2 v){float t=0.,a=1.;for(int i=0;i<3;i++){float n=i==0?7.:i==1?17.:43.;vec2 w=vec2(fbm(v,i==0?3.:8.,11.+float(i)*7.,3),fbm(v,i==0?4.:9.,31.+float(i)*7.,3));float ph=v.x*n+w.x*(i==0?2.2:1.7)+w.y*.6,f=fract(ph),h=f<.72?smoothstep(0.,1.,f/.72):1.-(f-.72)/.28;float m=clamp(.6+fbm(v,5.+3.*float(i),51.+float(i),2)*1.6,.1,1.);t+=a*h*m;a*=.34;}return t;}
void main(){float e=1./512.,c=du(v),x0=du(v-vec2(e,0)),x1=du(v+vec2(e,0)),y0=du(v-vec2(0,e)),y1=du(v+vec2(0,e));o=vec4(clamp(.5+vec2(x1-x0,y1-y0)*2.6,0.,1.),clamp(c*.7,0.,1.),smoothstep(0.,.12,x0-x1));}`, ROCK = /* glsl */`
float fac(vec2 v,float n,float s,out float id){vec2 p=v*n,i=floor(p);float m=-9.;id=0.;for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){vec2 o=i+vec2(x,y),k=mod(o,n)+s,r=h2(k),t=h2(k+17.)-.5,d=p-(o+r);float a=r.x*6.28,c=cos(a),q=sin(a);d=vec2(c*d.x+q*d.y,c*d.y-q*d.x);float h=.55*t.x-max(abs(d.x)*1.15,abs(d.y)*.8)*(.55+.5*r.y)+dot(t,d)*.9;if(h>m){m=h;id=h2(k+31.).x;}}return m/n;}
float joi(vec2 v,float ax,float ay,float s){float w=(v.x*ax+v.y*ay)+fbm(v,5.,s,4)*.9,d=abs(fract(w)-.5),id=floor(w),m=fbm(v+id*.37,6.,s+5.,2);return smoothstep(.0,.035,.5-d+smoothstep(.12,-.06,m)*.2);}
float hgt(vec2 v,out float cr,out float tn){vec2 w=v+.010*vec2(fbm(v,12.,3.,3),fbm(v,12.,9.,3));float a,b,c,h=fac(w,6.,5.,a)*.85+fac(w,15.,61.,b)*.75+fac(w,37.,91.,c)*.6,j=min(joi(v,5.,2.,40.),joi(v,-1.,4.,50.));cr=j;tn=a*.35+b*.35+c*.3;return h-(1.-j)*.012+fbm(v,48.,77.,3)*.004;}
void main(){float e=1./512.,c,t,a,b,h=hgt(v,c,t),x0=hgt(v-vec2(e,0),a,b),x1=hgt(v+vec2(e,0),a,b),y0=hgt(v-vec2(0,e),a,b),y1=hgt(v+vec2(0,e),a,b),L=(x0+x1+y0+y1-4.*h)*256.;vec3 n=normalize(vec3(-vec2(x1-x0,y1-y0)*256.*.85,1.));o=vec4(n.xy*.5+.5,clamp((1.-clamp(L*.55,-.15,.75))*mix(.25,1.,c),0.,1.),t);}`;
const LAYERS = [RELIEF, DUNE, ROCK].map(f => Pass.once(H + f));
