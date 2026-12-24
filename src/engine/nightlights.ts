// 聚落的夜间灯光：几百米到几千公里外，每盏路灯、每栋亮着窗的楼画一个光点。近处的灯杆和窗户由场景自己画；路灯的光团在七公里内淡出，换成 lampmap.ts 对地面、墙和树的真实照明，只留灯头那一点。
// 每个点按“照亮地面的一小片”来算：离得近时是地上的一团光，离得远时缩成一两个像素，总光量不变，所以缩放时亮度连续。
import * as THREE from 'three';
import type { Mount, World } from '../../contracts/world.ts';
import { SITES } from '../scenes/city/sites/index.ts';
import type { Lamps } from './lamps.ts';
import type { FarLamps, LampMap } from './lampmap.ts';
import { LAMP_W, LU } from './lighting.ts';
import { COMMON } from './shared.ts';

/** 高过这个海拔（米）整片城镇也不到一个像素，不画 */
const TOP = 3e6;
const VS = /* glsl */`
#include <common>
attribute vec2 aL;uniform vec2 uVp;varying vec4 vS;varying vec2 vA,vH;varying vec3 vC;varying highp vec2 vZ;varying highp vec3 eRel;
${LAMP_W}
void main(){
 /* 每户的灯不一样亮、不一样白，有的已经关了；路灯只差一点 */ float hs=fract(sin(dot(position.xz,vec2(12.9898,78.233)))*43758.5453),hc=fract(hs*17.31),win=aL.x<0.?1.:(hs<.28?0.:.12+.75*hs*hs);vC=aL.x<0.?vec3(1.,.94+.12*hc,.88+.24*hc):mix(vec3(1.05,.86,.62),vec3(.95,1.08,1.5),hc*hc);
 /* 光团在地上，灯头在光团上方：450 米以外以地面为准画，灯头往上挪；再近时只剩灯头 */
 vec3 v0=(modelViewMatrix*vec4(position,1.)).xyz;float D0=length(v0),/* 光团还剩多少 */ pool=smoothstep(450.,1400.,D0)-(aL.x<0.?lampW((v0-viewMatrix[3].xyz)*mat3(viewMatrix),D0):0.);bool dot1=aL.x<0.&&pool<.004;float h=aL.x<0.&&!dot1?abs(aL.y)*.5:0.;vec4 mv=modelViewMatrix*vec4(position-vec3(0.,h,0.),1.);float D=max(length(mv.xyz),1.),p=2.*uVp.y/projectionMatrix[1][1]*D;vec3 V=mv.xyz/D;float el=max(.12,abs(dot(V,normalize(normalMatrix*vec3(0.,1.,0.))))),I=abs(aL.x)*mix(1.,win,smoothstep(900.,1800.,length(mv.xyz)));
 float r=dot1?0.:abs(aL.y)/p,sx=max(r,.75),sy=max(r*el,.75);vH=(normalMatrix*vec3(0.,1.,0.)).xy*h/p;vS=vec4(clamp(max(3.6*sx,2.*length(vH)+3.),2.6,110.),sx,sy,aL.y<0.?1.:0.);
 /* 路灯照亮的是地面，从上往下看最亮；窗户在墙上，从上往下几乎看不到 */
 vA=vec2(min(I*(aL.x<0.?(.3+.7*el)*/* 两公里内和近处的真实照明一样亮；几公里到几十公里外画面大半是暗的，曝光跟着升高，压低一些才看得出街道和明暗；几百公里外城市只剩几个像素，再放亮 */mix(mix(.32,.24,smoothstep(3500.,9000.,D)),.8,smoothstep(50000.,400000.,D)):(1.-.85*el)*mix(mix(1.,.3,smoothstep(3500.,9000.,D)),1.,smoothstep(50000.,400000.,D)))/(PI*sx*sy*p*p),4.),aL.x<0.?min(I*.10/(PI*.6*p*p),2.5):0.)*vec2(max(pool,0.),smoothstep(25.,90.,D));/* 灯头本身的亮点留到近处 */
 /* 朝镜头挪一点，免得被粗一级的地面盖住 */ mv.xyz*=1.-min(D*.015,50.)/D;eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_PointSize=vS.x;gl_Position=projectionMatrix*mv;
 /* 光团平铺在地上：每个像素按地面算深度，靠近镜头的半边才不会被地面切掉。深度在屏幕上是线性的，传斜率就够 */
 vec3 N=normalize(normalMatrix*vec3(0.,1.,0.));vZ=aL.x<0.?projectionMatrix[3][2]*N.xy*(2.*uVp.y/projectionMatrix[1][1])/min(dot(N,mv.xyz),-.12*D):vec2(0.);}`;
const FS = /* glsl */`
uniform vec3 uTint,uCool;uniform float uOn;varying vec4 vS;varying vec2 vA,vH;varying vec3 vC;varying highp vec2 vZ;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){vec2 d=(gl_PointCoord-.5)*vS.x,e=d/vS.yz,t=d-vec2(vH.x,-vH.y);float g=vA.x*exp(-dot(e,e));if(vS.x>9.)g*=1.-smoothstep(.3,.5,length(gl_PointCoord-.5));/* 大光斑到图块边缘收干净 */g+=vA.y*exp(-dot(t,t)/.6);if(g<1e-6||cutAway(eRel)||seeAway(eRel))discard;gl_FragDepth=gl_FragCoord.z+vZ.x*d.x-vZ.y*d.y;gl_FragColor=vec4(mix(uTint*vC,uCool,vS.w)*g*uOn*nightF(normalize(eRel+uCam))*airT(eRel),1.);}`;

interface Lit { /** 场景自己画光点的城市没有 */ m?: Mount; far: FarLamps; g: THREE.BufferGeometry; n: number; /** 世界坐标，照到云底的亮度 */ glow: THREE.Vector4 }
interface City { id: string; /** 场景自己画远处的光点，这里只提供照亮街道的灯 */ own: boolean; key: string; at: THREE.Vector3; /** 已经要过哪一章 */ asked: number; list: Lit[] }

export class NightLights {
  /** 灯的总数 */ count = 0; private cities: City[]; private busy = false; private dead = false;
  private mat = new THREE.ShaderMaterial({ name: '夜间灯光', uniforms: { ...LU, uOn: { value: 0 }, /* 和近处的路灯（scenes/city/lights.ts 的 WARM）、投光灯同色，放大时不变色 */ uTint: { value: new THREE.Vector3(.84, .54, .27) }, uCool: { value: new THREE.Vector3(.6, .64, .68) } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  constructor(private w: World, private map: LampMap) { this.cities = SITES.map(d => ({ id: d.id, own: !!d.ownLights, key: d.siteKey, at: new THREE.Vector3(...w.site(d.siteKey).toWorld((d.bounds[0] + d.bounds[2]) / 2, 0, (d.bounds[1] + d.bounds[3]) / 2)), asked: NaN, list: [] })); }
  /** 换了时期：重算一座城市里有人住的地方。旧的画到新的到齐为止；同一时间只算一座城，拖动时间轴时不会排成队 */
  private load(c: City, ch: number) {
    c.asked = ch; this.busy = true;
    this.w.jobs.run<Lamps[]>('earth:lamps', { ch, city: c.id }, { priority: 1e4 /* 每座城只有一份，一秒左右；排在楼房后面的话，楼没铺完之前城镇一直是黑的 */ }).then(r => this.w.jobs.upload(() => { this.busy = false; if (this.dead) return; this.clear(c); for (const q of r.sort((a, b) => b.data.length - a.data.length)) this.add(c, q); }, 20)).catch(e => { this.busy = false; console.error('夜间灯光', e); });
  }
  private add(c: City, q: Lamps) {
    const g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(q.data, 5), o = new THREE.Points(g, this.mat); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('aL', new THREE.InterleavedBufferAttribute(b, 2, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), q.r); o.frustumCulled = false; o.renderOrder = 9; o.userData.noShadow = true; o.raycast = () => {};
    let sum = 0; for (let i = 3; i < q.data.length; i += 5) sum += Math.abs(q.data[i]); const n = q.data.length / 5;
    c.list.push({ g, n, far: this.map.far(g, c.key, q.x, q.y, q.z, q.r), glow: new THREE.Vector4(...this.w.site(c.key).toWorld(q.x, q.y + 1800, q.z), Math.min(2.4e-3, sum * 6e-8)), m: c.own ? undefined : this.w.mount(o, c.key, q.x, q.y, q.z, { radius: q.r, castShadow: false, minPx: 1 }) }); this.count += n;
  }
  private clear(c: City) { for (const { m, g, n, far } of c.list) { far.dispose(); m?.dispose(); g.dispose(); this.count -= n; } c.list.length = 0; }
  /** 每帧调用。白天不算也不画，第一次入夜才生成，离镜头近的城市先算；照到云底的只算最近的那座城 */
  update(towns: THREE.Vector4[]) {
    const { w } = this, on = w.night > .01 && w.camera.alt < TOP, c = w.camera.pos, far = (q: City) => Math.hypot(c[0] - q.at.x, c[1] - q.at.y, c[2] - q.at.z); let near = this.cities[0]; for (const q of this.cities) if (far(q) < far(near)) near = q;
    if (on && !this.busy) { const q = near.asked !== w.chapter ? near : this.cities.find(q => q.asked !== w.chapter); if (q) this.load(q, w.chapter); } this.mat.uniforms.uOn.value = w.night;
    for (const q of this.cities) for (const { m } of q.list) if (m) m.visible = on;
    towns.forEach((t, i) => { const q = near.list[i]; if (q && on) t.copy(q.glow); else t.set(0, 0, 0, 0); });
  }
  dispose() { this.dead = true; for (const c of this.cities) this.clear(c); this.mat.dispose(); }
}
