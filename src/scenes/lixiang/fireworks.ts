// 第 500 章夜里的全息烟花。几十朵轮流在城市中央上空打开，位置、花型、颜色都由编号和时间在着色器里算出来，每帧主线程只改一个开关。
// 原文只写了有全息烟花；花型、大小、放在哪里是推测。它是投影，所以线条干净、颜色只用全息屏那五种，最后散成一粒粒方点，没有烟。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { LU } from '../../engine/lighting.ts';
import { COMMON } from '../../engine/shared.ts';
import { DECK } from '../city/sites/lixiang/plan.ts';
import { KEY } from './holo.ts';
import { festive } from './shows.ts';

/** 同时有几朵，每朵几条线 */
export const SHELLS = 44, RAYS = 190;
const VS = /* glsl */`
#include <common>
uniform float uPix,uTime;uniform vec3 uSun;varying highp vec3 eRel;varying vec2 vQ;flat varying vec4 vC;
float hs(float n){return fract(sin(n*12.9898+4.137)*43758.5453);}
vec3 tone(float k){k=fract(k);return k<.24?vec3(.52,.70,.92):k<.50?vec3(.02,.60,1.):k<.66?vec3(.23,.13,1.):k<.84?vec3(1.,.04,.46):vec3(1.,.44,.045);}
void main(){
 gl_Position=vec4(2.,2.,2.,1.);vC=vec4(0.);vQ=position.xy;eRel=vec3(0.);int id=gl_InstanceID,b=id/${RAYS},j=id-b*${RAYS};float B=float(b),J=float(j);
 vec3 nz=normalize((viewMatrix*vec4(uSun,0.)).xyz),uv_=normalize((modelViewMatrix*vec4(0.,1.,0.,0.)).xyz);float ng=1.-smoothstep(-.09,.05,dot(nz,uv_));if(ng<=0.)return;
 // 每朵自己的周期，几朵一组先后打开
 float T=6.4+2.6*hs(B*3.1+.7),x=uTime/T+hs(B*7.7+.3),c=floor(x),t=fract(x)*T,s=hs(B*13.7+c*5.31),s2=hs(s*91.7+1.3),s3=hs(s*57.3+2.9),s4=hs(s*33.1+7.7),up_=1.15+.35*s2;if(hs(s*17.9+.4)<.12)return;
 // 三成在中央高楼的上空，其余散在两三公里以内；离中央越远放得越低
 float R=s3<.3?260.+500.*s4:700.+2500.*sqrt(s4),an=6.2832*hs(s*71.3+5.1),low=smoothstep(500.,3200.,R),rad=mix(150.,270.,s2)*mix(1.12,.72,low);vec3 C=vec3(cos(an)*R,mix(1380.,640.,low)+320.*hs(s*23.7+9.1),sin(an)*R);
 float kind=floor(hs(s*47.1+3.3)*5.),h1=hs(J*1.31+s*19.),h2=hs(J*2.17+s*29.),a=t-up_;vec3 P,Q,col=tone(s*7.3),col2=tone(s*7.3+.2+.4*s2);float e=1.,wd=1.,dead;
 if(a<0.){ // 升空：一条细线带着几粒点
  if(J>5.)return;float z=t/up_,y=1.-(1.-z)*(1.-z),y0=1.-(1.-max(z-.10-.02*J,0.))*(1.-max(z-.10-.02*J,0.)),drop=560.;P=C+vec3((h1-.5)*6.,(y-1.)*drop,(h2-.5)*6.);Q=C+vec3((h1-.5)*6.,(y0-1.)*drop,(h2-.5)*6.);e=.8*(1.-z*.6);col=mix(col,vec3(1.),.5);wd=1.1;dead=0.;
 }else{
  float z=1.-2.*(J+.5)/${RAYS}.,ph=J*2.39996+s*40.,q=sqrt(max(0.,1.-z*z)),v=1.,g=10.,life=2.5+.9*h1;vec3 d=vec3(cos(ph)*q,z,sin(ph)*q);
  if(kind<1.){v=.94+.10*h1;}/* 整齐的球 */
  else if(kind<2.){if(J<118.){float w=J/118.*6.2832,ti=.5+.9*s2;d=vec3(cos(w),0.,sin(w));d=vec3(d.x*cos(ti)-d.y*sin(ti),d.x*sin(ti)+d.y*cos(ti),d.z);v=1.18;}else{v=.46+.05*h1;col=col2;}}/* 一道环，中间一个小球 */
  else if(kind<3.){if(j%3==0){v=.55;col=col2;}else v=1.;}/* 两层 */
  else if(kind<4.){v=.55+.55*h1;g=34.;life=3.5+.8*h2;col=mix(vec3(1.,.44,.045),vec3(.52,.70,.92),step(.6,s2));wd=1.25;}/* 垂柳 */
  else{float pt=floor(J/19.),w=pt/10.*6.2832+s*9.,k=fract(J/19.);vec3 ax=normalize(vec3(cos(w),.75*sin(pt*2.4)+.25,sin(w)));d=normalize(ax+.30*(vec3(h1,h2,hs(J*3.7+s))-.5));v=.35+.75*k;col=pt/2.-floor(pt/2.)<.25?col:col2;}/* 十束 */
  float dr=1.55,a0=max(a-(.10+.20*smoothstep(0.,1.6,a))*(kind>2.5&&kind<3.5?2.6:1.),0.),f=(1.-exp(-dr*a)),f0=(1.-exp(-dr*a0));P=C+d*v*rad*f;Q=C+d*v*rad*f0;P.y-=g*max(a-f/dr,0.)*2.2;Q.y-=g*max(a0-f0/dr,0.)*2.2;
  if(a>life)return;dead=smoothstep(life*.62,life,a);e=(1.5*exp(-a*7.)+1.)*(1.-smoothstep(life*.55,life,a));e*=1.-.6*dead*step(.5,hs(floor(uTime*11.)+J*1.7));col=mix(col,vec3(1.),.75*exp(-a*3.4)+.12);
 }
 float E=6371000.;P.y-=dot(P.xz,P.xz)/(2.*E);Q.y-=dot(Q.xz,Q.xz)/(2.*E);vec3 p=(modelViewMatrix*vec4(P,1.)).xyz,q=(modelViewMatrix*vec4(Q,1.)).xyz,m=(p+q)*.5;float D=max(length(m),1.),px=uPix*D;if(m.z>-2.)return;
 vec3 l=p-q;float L=length(l);vec3 dv=L>.01?l/L:vec3(1.,0.,0.),sd=cross(dv,-m/D);float sl=length(sd);sd=sl>.02?sd/sl:vec3(0.,1.,0.);float w0=1.25*wd,w=max(w0,px*.85),hl=max(L*.5,w);vec3 o=m+dv*position.x*(hl+w)+sd*position.y*w;
 // 线细到一两个像素时不按面积完全调暗，否则远处什么都看不见
 vC=vec4(col*e*ng*min(1.,pow(w0/w,.55)),dead);eRel=(o-viewMatrix[3].xyz)*mat3(viewMatrix);gl_Position=projectionMatrix*vec4(o,1.);}`;
const FS = /* glsl */`
varying highp vec3 eRel;varying vec2 vQ;flat varying vec4 vC;uniform float uGain;
${COMMON}
#include <lighting>
void main(){float x=abs(vQ.y),t=vQ.x*.5+.5,k=(1.-smoothstep(.30,1.,x))*mix(.10,1.,t*t)+.9*smoothstep(.90,.97,t)*(1.-smoothstep(.5,1.,x));/* 快散的时候碎成一段段方点 */if(vC.a>0.)k*=mix(1.,step(.45,fract(t*5.))*1.4,vC.a);k*=1.-smoothstep(.97,1.,t);
 vec3 T,L=airTo(eRel,gl_FragCoord.xy*uVp,jitN(),T);gl_FragColor=vec4(vC.rgb*k*uGain*T,0.);}`;

export class Fireworks {
  private mount?: Mount; private g = new THREE.InstancedBufferGeometry(); private m: THREE.ShaderMaterial; shown = 0; readonly bytes = 200;
  constructor(private w: World) {
    const g = this.g; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = SHELLS * RAYS; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1000, 0), 4200);
    const m = this.m = new THREE.ShaderMaterial({ name: '全息烟花', uniforms: { ...LU, uGain: { value: .035 } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    const o = new THREE.Mesh(g, m); o.renderOrder = 9; o.castShadow = o.receiveShadow = false; o.userData.noShadow = true; this.mount = w.mount(o, KEY, 0, DECK, 0, { radius: 4200, castShadow: false, minPx: 2 });
  }
  update(near: number) { const on = festive(this.w.chapter) && near < 45000; if (this.mount) this.mount.visible = on; this.shown = on ? SHELLS * RAYS : 0; }
  set visible(v: boolean) { if (!v && this.mount) { this.mount.visible = false; this.shown = 0; } }
  dispose() { this.mount?.dispose(); this.g.dispose(); this.m.dispose(); this.mount = undefined; }
}
