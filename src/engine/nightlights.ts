// 聚落的夜间灯光：几百米到几千公里外，每盏路灯、每栋亮着窗的楼画一个光点。近处的灯杆和窗户由场景自己画，光点在 1.4 公里内淡出，换成贴在地面上的光斑。
// 每个点按“照亮地面的一小片”来算：离得近时是地上的一团光，离得远时缩成一两个像素，总光量不变，所以缩放时亮度连续。
import * as THREE from 'three';
import type { Mount, World } from '../../contracts/world.ts';
import { EMIT } from '../shared/style.ts';
import { SITES } from '../scenes/city/sites/index.ts';
import type { Lamps } from './lamps.ts';
import { LU } from './lighting.ts';
import { COMMON } from './shared.ts';

/** 高过这个海拔（米）整片城镇也不到一个像素，不画 */
const TOP = 3e6;
const VS = /* glsl */`
#include <common>
attribute vec2 aL;uniform vec2 uVp;varying vec4 vS;varying vec2 vA;varying highp vec3 eRel;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float D=max(length(mv.xyz),1.),p=2.*uVp.y/projectionMatrix[1][1]*D;vec3 V=mv.xyz/D;float el=max(.12,abs(dot(V,normalize(normalMatrix*vec3(0.,1.,0.))))),I=abs(aL.x);
 float r=aL.y/p,sx=max(r,.75),sy=max(r*el,.75);vS=vec4(clamp(3.6*sx,2.6,110.),sx,sy,0.);
 /* 路灯照亮的是地面，从上往下看最亮；窗户在墙上，从上往下几乎看不到 */
 vA=vec2(min(I*(aL.x<0.?.3+.7*el:1.-.85*el)/(PI*sx*sy*p*p),4.),aL.x<0.?min(I*.10/(PI*.6*p*p),2.5):0.)*vec2(smoothstep(450.,1400.,D),smoothstep(25.,90.,D));/* 灯头本身的亮点留到近处 */
 /* 朝镜头挪一点，免得被粗一级的地面盖住 */ mv.xyz*=1.-min(D*.015,50.)/D;eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_PointSize=vS.x;gl_Position=projectionMatrix*mv;}`;
const FS = /* glsl */`
uniform vec3 uTint;uniform float uOn;varying vec4 vS;varying vec2 vA;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){vec2 d=(gl_PointCoord-.5)*vS.x,e=d/vS.yz;float g=vA.x*exp(-dot(e,e))+vA.y*exp(-dot(d,d)/.6);if(g<1e-6||cutAway(eRel))discard;gl_FragColor=vec4(uTint*g*uOn*nightF(normalize(eRel+uCam))*airT(eRel),1.);}`;

/** 光斑：灯照亮的一片地面，按灯高算衰减。总光量和远处的光点相同，NORM 是衰减曲线在整片上的积分（平方米） */
const PR = 24, PH = 6.5, NORM = Math.PI * PR * PR * Array.from({ length: 200 }, (_, i) => { const u = (i + .5) / 200; return (1 + u * (PR / PH) ** 2) ** -1.5 * (1 - u) ** 2 / 200; }).reduce((a, b) => a + b);
const POOL_VS = /* glsl */`
#include <common>
attribute vec4 aP;attribute vec2 aS;varying vec2 vQ;varying float vI;varying highp vec3 eRel;
void main(){vec4 c=modelViewMatrix*vec4(aP.xyz,1.);float D=max(length(c.xyz),1.);vI=aP.w*(1.-smoothstep(450.,1400.,D))*mix(.6,1.,smoothstep(150.,800.,D))/* 走近后压低，中心不盖住路面纹理 *//${NORM.toFixed(2)};vQ=position.xy;
 if(vI<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 /* 顺着地面的坡放平，再朝镜头挪一点，不和路面抢深度 */
 vec2 q=position.xy*${PR}.;vec4 mv=modelViewMatrix*vec4(aP.xyz+vec3(q.x,.3+dot(q,aS),q.y),1.);mv.xyz*=1.-min(.004,.8/max(length(mv.xyz),1.));eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_Position=projectionMatrix*mv;}`;
const POOL_FS = /* glsl */`
uniform vec3 uTint;uniform float uOn;varying vec2 vQ;varying float vI;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){float u=dot(vQ,vQ);if(u>=1.||cutAway(eRel))discard;gl_FragColor=vec4(uTint*vI*pow(1.+u*${((PR / PH) ** 2).toFixed(3)},-1.5)*(1.-u)*(1.-u)*uOn*nightF(normalize(eRel+uCam))*airT(eRel),1.);}`;

interface Lit { m: Mount; g: THREE.BufferGeometry; /** 近处的光斑 */ p: THREE.Mesh; at: THREE.Vector3; r: number; n: number; /** 世界坐标，照到云底的亮度 */ glow: THREE.Vector4 }
interface City { id: string; key: string; at: THREE.Vector3; /** 已经要过哪一章 */ asked: number; list: Lit[] }

export class NightLights {
  /** 灯的总数 */ count = 0; private cities: City[]; private busy = false; private dead = false;
  private mat = new THREE.ShaderMaterial({ name: '夜间灯光', uniforms: { ...LU, uOn: { value: 0 }, uTint: { value: new THREE.Vector3(...EMIT.life.map(v => v ** 1.5)) } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  private pool = new THREE.ShaderMaterial({ name: '路灯光斑', uniforms: this.mat.uniforms, vertexShader: POOL_VS, fragmentShader: POOL_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  constructor(private w: World) { this.cities = SITES.map(d => ({ id: d.id, key: d.siteKey, at: new THREE.Vector3(...w.site(d.siteKey).toWorld((d.bounds[0] + d.bounds[2]) / 2, 0, (d.bounds[1] + d.bounds[3]) / 2)), asked: NaN, list: [] })); }
  /** 换了时期：重算一座城市里有人住的地方。旧的画到新的到齐为止；同一时间只算一座城，拖动时间轴时不会排成队 */
  private load(c: City, ch: number) {
    c.asked = ch; this.busy = true;
    this.w.jobs.run<Lamps[]>('earth:lamps', { ch, city: c.id }, { priority: 1e4 /* 每座城只有一份，一秒左右；排在楼房后面的话，楼没铺完之前城镇一直是黑的 */ }).then(r => this.w.jobs.upload(() => { this.busy = false; if (this.dead) return; this.clear(c); for (const q of r.sort((a, b) => b.data.length - a.data.length)) this.add(c, q); }, 20)).catch(e => { this.busy = false; console.error('夜间灯光', e); });
  }
  private add(c: City, q: Lamps) {
    const g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(q.data, 5), o = new THREE.Points(g, this.mat); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('aL', new THREE.InterleavedBufferAttribute(b, 2, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), q.r); o.frustumCulled = false; o.renderOrder = 9; o.userData.noShadow = true; o.raycast = () => {};
    const pg = new THREE.InstancedBufferGeometry(), pb = new THREE.InstancedInterleavedBuffer(q.pool, 6); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); pg.setIndex([0, 2, 1, 0, 3, 2]); pg.setAttribute('aP', new THREE.InterleavedBufferAttribute(pb, 4, 0)); pg.setAttribute('aS', new THREE.InterleavedBufferAttribute(pb, 2, 4)); pg.instanceCount = q.pool.length / 6;
    const p = new THREE.Mesh(pg, this.pool); p.frustumCulled = false; p.renderOrder = 8; p.userData.noShadow = true; p.raycast = () => {}; o.add(p);
    let sum = 0; for (let i = 3; i < q.data.length; i += 5) sum += Math.abs(q.data[i]); const f = this.w.site(c.key), n = q.data.length / 5;
    c.list.push({ g, p, n, r: q.r + 1500, at: new THREE.Vector3(...f.toWorld(q.x, q.y, q.z)), glow: new THREE.Vector4(...f.toWorld(q.x, q.y + 1800, q.z), Math.min(2.4e-3, sum * 6e-8)), m: this.w.mount(o, c.key, q.x, q.y, q.z, { radius: q.r, castShadow: false, minPx: 1 }) }); this.count += n;
  }
  private clear(c: City) { for (const { m, g, p, n } of c.list) { m.dispose(); g.dispose(); p.geometry.dispose(); this.count -= n; } c.list.length = 0; }
  /** 每帧调用。白天不算也不画，第一次入夜才生成，离镜头近的城市先算；照到云底的只算最近的那座城 */
  update(towns: THREE.Vector4[]) {
    const { w } = this, on = w.night > .01 && w.camera.alt < TOP, c = w.camera.pos, far = (q: City) => Math.hypot(c[0] - q.at.x, c[1] - q.at.y, c[2] - q.at.z); let near = this.cities[0]; for (const q of this.cities) if (far(q) < far(near)) near = q;
    if (on && !this.busy) { const q = near.asked !== w.chapter ? near : this.cities.find(q => q.asked !== w.chapter); if (q) this.load(q, w.chapter); } this.mat.uniforms.uOn.value = w.night;
    for (const q of this.cities) for (const { m, p, at, r } of q.list) { m.visible = on; p.visible = on && Math.hypot(c[0] - at.x, c[1] - at.y, c[2] - at.z) < r; }
    towns.forEach((t, i) => { const q = near.list[i]; if (q && on) t.copy(q.glow); else t.set(0, 0, 0, 0); });
  }
  dispose() { this.dead = true; for (const c of this.cities) this.clear(c); this.mat.dispose(); this.pool.dispose(); }
}
