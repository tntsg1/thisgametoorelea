// 珊瑚城穹顶的玻璃和骨架：每座一层三角片，玻璃、杆件、节点都在片元里画，近看有圆度，远看不闪，整座城的罩子一共六七万个三角。
// 从水里看玻璃罩里的空气，和从水里看一个大气泡是一回事：视线斜过四十八度就全反射，边缘映着周围的水，所以罩子的轮廓发银；这里只取一半，不然里面的楼全被挡住。
// 亮着灯的穹顶，灯光在玻璃里来回，整个罩子带一层很淡的灯色，边缘浓一点，像水母（778）。断电的年份玻璃上结一层藻；破了的缺掉几片（见 plan.ts 的 hole）。
import * as THREE from 'three';
import type { Mount, World } from '../../../contracts/world.ts';
import { LU } from '../../engine/lighting.ts';
import { COMMON } from '../../engine/shared.ts';
import { bulb, cells, tiles } from '../city/sites/shanhu/form.ts';
import { DOMES, HUES, SITE, T, bed, broken, lit, type Dome } from '../city/sites/shanhu/plan.ts';
import { C } from '../city/sites/shanhu/shell.ts';

/** 看得见罩子的最远距离：水里再远就什么都透不过来了 */ export const FAR = 1350;
/** 底座以上才有玻璃：球面上这个高度（单位球）以下的裁掉 */ const LOW = -Math.sqrt(1 - .83 * .83);
const VS = /* glsl */`
attribute vec4 aF;attribute vec3 aD,aE;uniform float uR;
varying vec3 vP,vD;flat varying vec4 vF;flat varying vec3 vE;varying vec3 vN;varying highp vec3 eRel;
void main(){vP=position;vD=aD*uR;vE=aE;mat3 M=mat3(modelMatrix);vF=vec4(normalize(M*aF.xyz),aF.w);vN=M*position/uR;vec4 mv=modelViewMatrix*vec4(position,1.);eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_Position=projectionMatrix*mv;}`;
const FS = /* glsl */`
uniform vec3 uRib,uHue,uAlg;uniform float uR,uOn,uGone,uOld,uSeed;
varying vec3 vP,vD;flat varying vec4 vF;flat varying vec3 vE;varying vec3 vN;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){
 if(vP.y<${LOW.toFixed(4)}||uDive.x<.5||cutAway(eRel)||seeAway(eRel))discard;
 float D=length(eRel),far=1.-smoothstep(${(FAR - 250).toFixed(1)},${FAR.toFixed(1)},D);if(far<=0.)discard;vec3 V=-eRel/D,F=normalize(vF.xyz),dx=dFdx(eRel),dy=dFdy(eRel),up=normalize(eRel+uCam);bool back=dot(F,V)<0.;
 // 破口：一片连着缺，边上再零星掉几块
 float h1=h21(vec2(vF.w*91.7,uSeed)),gap=0.;if(uGone>0.){vec3 q=normalize(vec3(sin(uSeed),.35,cos(uSeed)));gap=step(.72+h1*.25,dot(normalize(vF.xyz),q)+.12)+step(h1,.12);}
 // 三条边上的杆件，三个角上的节点
 float cov=0.,s=0.;vec3 g=vec3(0);vec3 A=cross(dy,F),B=cross(F,dx);float det=dot(dx,A);
 for(int i=0;i<3;i++){float e=vE[i];if(e<.5||gap>.5&&(e<1.5||h1<.5))continue;float d=vD[i],ax=dFdx(d),ay=dFdy(d),w=(e>1.5?.4:.2)*(uR>100.?1.35:1.),px=max(1e-4,length(vec2(ax,ay))),W=max(w,px*.6),c=(1.-smoothstep(W-px*.5,W+px*.5,d))*w/W;if(c>cov){cov=c;s=clamp(d/W,0.,1.);g=(A*ax+B*ay)/(abs(det)<1e-12?1e-12:det);}}
 for(int i=0;i<3;i++){int j=(i+1)%3;if(gap>.5||vE[i]<.5||vE[j]<.5)continue;float a=vD[i],b=vD[j],r=sqrt((a*a+b*b+a*b)*1.3333),w=max(vE[i],vE[j])>1.5?.85:.5,px=max(1e-4,fwidth(r));cov=max(cov,(1.-smoothstep(w-px*.5,w+px*.5,r))*min(1.,w/px));}
 Sky S=skyAt(eRel,up);vec3 c=vec3(0),gl=vec3(0);float a=0.;
 if(!back&&gap<.5){
  vec3 N=normalize(mix(normalize(vN),F,.55));float cs=clamp(dot(N,V),0.,1.),wet=uGone,tir=smoothstep(.76,.52,cs)*(1.-wet),fr=mix(.02+.98*pow(1.-cs,5.),1.,tir*.92);vec3 R=reflect(-V,N),m=airW(vec3(0),R*260.);
  for(int i=0;i<uSeaN;i++){vec3 L;float r;vec3 k=seaRay(i,eRel,L,r);float sh=clamp(uSeaP[i].w/r,.02,.6),q=smoothstep(1.-sh*sh*.5-.02,1.,dot(R,L));if(r>uSeaP[i].w*1.6)m+=k*q*.5;}
  float aG=fr*mix(.5,.12,wet);c=m*aG;a=aG;
  vec3 E=S.sky*(.5+.5*dot(N,up))+S.sun*max(0.,dot(N,uSun))+seaLit(eRel,N);float n=.5+.5*sin(vP.x*9.+uSeed)*sin(vP.z*11.+vP.y*7.),al=uOld*(.05+.2*n*n*smoothstep(.9,-.3,vP.y)+.06*vF.w);c=c*(1.-al)+uAlg/PI*E*al;a=1.-(1.-a)*(1.-al);
  gl=uHue*uOn*(.009+.008*vF.w*vF.w+.085*pow(1.-cs,2.))*(1.-cov);
 }
 if(cov>.003){vec3 N=back?-F:F;float t=min(1.,s);vec3 gn=length(g)>1e-6?normalize(g):vec3(0);N=normalize(N*sqrt(max(.04,1.-t*t))+gn*t);vec3 E=S.sky*(.5+.5*dot(N,up))+S.sun*max(0.,dot(N,uSun))+seaLit(eRel,N)+(back?vec3(1.,.9,.75)*uOn*.1:uHue*uOn*.03);c=mix(c,uRib/PI*E,cov);a=mix(a,1.,cov);}
 if(a<.002&&uOn<=0.)discard;
 /* 真实的海水里红光几十米就没了，远处的罩子会全变成青色；778 章写亮起来五颜六色，所以灯色里的红按慢一些的速度减弱 */vec3 Tr=airT(eRel),Tg=vec3(exp(-.0044*D),Tr.gb);gl_FragColor=vec4((c*Tr+gl*Tg+airW(vec3(0),eRel)*a)*far,a*far);}`;

const geos = new Map<number, THREE.BufferGeometry>();
/** 单位球上的一张网。边长分几段相同的穹顶共用 */
function sheet(n: number): THREE.BufferGeometry {
  let g = geos.get(n); if (g) return g; const q = tiles(n, LOW), P = new Float32Array(q.length * 9), D = new Float32Array(q.length * 9), F = new Int8Array(q.length * 12), E = new Uint8Array(q.length * 12); let o = 0;
  q.forEach(({ p, big }, i) => { const [a, b, c] = p, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], A = Math.hypot(...x), sg = x[0] * a[0] + x[1] * a[1] + x[2] * a[2] < 0 ? -1 : 1, L = (s: number[], t: number[]) => Math.hypot(s[0] - t[0], s[1] - t[1], s[2] - t[2]), H = [A / L(a, b), A / L(b, c), A / L(c, a)], r = (i * 37 % 128) | 0, T3 = sg > 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of T3) { P.set(p[k], o * 3); /* 角 k 只离对面那条边有距离：0 对 12，1 对 20，2 对 01 */ const e = (k + 1) % 3; D[o * 3 + e] = H[e]; for (let t = 0; t < 3; t++) { F[o * 4 + t] = Math.round(x[t] / A * sg * 127); E[o * 4 + t] = 1 + big[t]; } F[o * 4 + 3] = r; o++; } });
  g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.BufferAttribute(D, 3)); g.setAttribute('aF', new THREE.BufferAttribute(F, 4, true)); g.setAttribute('aE', new THREE.BufferAttribute(E, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); geos.set(n, g); return g;
}
interface One { d: Dome; mount: Mount; mats: THREE.ShaderMaterial[]; u: Record<string, THREE.IUniform>; x: number; y: number; z: number; /** 背着镜头的一半 */ rear: THREE.Mesh; n: number }
export class Glass {
  private all: One[] = []; tris = 0; bytes = 0;
  constructor(private w: World) {
    for (const d of DOMES) { const B = bulb(d.R), n = cells(d.R, 8.5), g = sheet(n), h = HUES[d.hue], u = (v: ArrayLike<number>) => ({ value: new THREE.Vector3(v[0], v[1], v[2]) });
      const uniforms: Record<string, THREE.IUniform> = { ...LU, uRib: u(C.rib), uAlg: u(C.algae), uHue: u(h.map(v => v ** 1.6)), uR: { value: d.R }, uOn: { value: 0 }, uGone: { value: 0 }, uOld: { value: 0 }, uSeed: { value: d.seed % 97 } }, y = bed(d.x, d.z) + B.c, root = new THREE.Group(), mats: THREE.ShaderMaterial[] = []; root.name = `珊瑚城：${d.name}的玻璃`;
      /* 先画背面再画正面，才叠得对。两张网共用几何体和参数 */ const [rear] = [THREE.BackSide, THREE.FrontSide].map(side => { const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); mat.uniforms = uniforms; mat.name = '珊瑚城穹顶玻璃'; mats.push(mat); const mesh = new THREE.Mesh(g, mat); mesh.scale.setScalar(d.R); mesh.updateMatrix(); mesh.matrixAutoUpdate = false; mesh.renderOrder = 12; mesh.castShadow = mesh.receiveShadow = false; mesh.userData.noShadow = true; root.add(mesh); return mesh; });
      const mount = w.mount(root, SITE, d.x, y, d.z, { radius: d.R, castShadow: false, minPx: 6 }); mount.visible = false; this.all.push({ d, mount, mats, u: uniforms, x: d.x, y, z: d.z, rear, n: g.getAttribute('position').count / 3 }); }
    for (const g of geos.values()) { this.bytes += g.getAttribute('position').count * 32; w.prime(g); } this.chapter(w.chapter);
  }
  chapter(ch: number) { for (const o of this.all) { const u = o.u, on = lit(o.d, ch), gone = broken(o.d, ch); u.uOn.value = on && !gone ? 1 : 0; u.uGone.value = gone ? 1 : 0; u.uOld.value = ch < T.off ? .12 : gone ? 1 : on ? .22 : .8; } }
  /** p：镜头在城里的坐标；under：镜头在水下 */
  update(p: number[], under: boolean) { this.tris = 0; for (const o of this.all) { const d = under ? Math.hypot(p[0] - o.x, p[1] - o.y, p[2] - o.z) - o.d.R : 1e9; o.mount.visible = d < FAR; /* 三百米外看不清罩子背面的杆件，只画朝着镜头的一半 */ o.rear.visible = d < 300; if (d < FAR) this.tris += o.n * (d < 300 ? 2 : 1); } }
  dispose() { for (const o of this.all) { o.mount.dispose(); for (const m of o.mats) m.dispose(); } for (const g of geos.values()) g.dispose(); geos.clear(); this.all = []; }
}
