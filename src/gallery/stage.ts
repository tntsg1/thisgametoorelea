// 展台渲染：摄影棚灯光、四倍抗锯齿、屏幕空间遮蔽、剖切。打开时引擎停止画地图，画布和显卡都归这里用。
import * as THREE from 'three';
import type { Stage, World } from '../../contracts/world.ts';
import { Pass, target } from '../engine/gl.ts';
import { GRADE_GLSL, lin } from '../shared/style.ts';
import type { Exhibit, Finish, Kit, MatOpt } from './types.ts';

const F: Record<Finish, [color: string, rough: number, metal: number, grain: number, bump: number]> = {
  steel: ['#8b9095', .42, 1, .012, .35], alloy: ['#a4abb0', .34, 1, .01, .25], paint: ['#5b6168', .48, 0, .02, .2], ceramic: ['#cfd3d2', .3, 0, .02, .1], gold: ['#d0a860', .26, 1, .004, .2], silver: ['#d3d1cb', .22, 1, .004, .2], copper: ['#b0714f', .34, 1, .006, .3],
  rubber: ['#1c1d1e', .82, 0, .004, .6], plastic: ['#33373a', .5, 0, .003, .3], glass: ['#0f1a20', .05, 0, 1, 0], cloth: ['#6b6a5c', .92, 0, .0025, 1], leather: ['#4a3527', .62, 0, .004, .9], skin: ['#6d5b50', .58, 0, .006, .8], bone: ['#cbbfa5', .55, 0, .01, .5], chitin: ['#3d2f2a', .36, 0, .012, .5], wood: ['#6d4f35', .7, 0, .01, .6], paper: ['#c9c3b2', .9, 0, .002, .3], lamp: ['#ffffff', .4, 0, 1, 0],
};
const cutU = { uCut: { value: 0 }, uFill: { value: new THREE.Vector3(...lin('#8c8a83')) } }, planes = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 1e6)];
/** 模型坐标下的细纹：噪声改粗糙度和法线；wear 让凸起处露出底材、凹处积灰 */
const DETAIL = /* glsl */`varying vec3 vObj;uniform vec4 uDet;uniform float uCut;uniform vec3 uFill;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float grain(vec3 p,float fade){return n3(p)*.5+n3(p*2.17+7.)*.3+n3(p*4.6+3.)*.2*fade;}`;
export function material(f: Finish, o: MatOpt = {}): THREE.MeshPhysicalMaterial {
  const [c, r, me, gr, bu] = F[f], m = new THREE.MeshPhysicalMaterial({ color: o.color ?? c, roughness: o.rough ?? r, metalness: o.metal ?? me, vertexColors: !!o.vertex, side: o.double ? THREE.DoubleSide : THREE.FrontSide, clippingPlanes: planes, clipShadows: true });
  if (f === 'paint' || f === 'chitin' || f === 'ceramic') { m.clearcoat = f === 'chitin' ? .6 : .35; m.clearcoatRoughness = .28; } if (f === 'cloth') { m.sheen = .5; m.sheenRoughness = .6; m.sheenColor.set('#8d8a80'); } if (f === 'skin') { m.sheen = .25; m.sheenColor.set('#8a5a4c'); } if (f === 'glass') { m.transparent = true; m.opacity = .55; m.envMapIntensity = 1.6; }
  if (f === 'lamp') { m.emissive.set(o.color ?? '#ffe9c8'); m.emissiveIntensity = o.glow ?? 3; m.color.set('#000'); }
  m.userData.studio = true; m.userData.double = !!o.double; const det = { value: new THREE.Vector4(1 / (o.grain ?? gr), o.bump ?? bu, o.wear ?? .15, 0) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, cutU, { uDet: det }); s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vObj;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vObj=position;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', DETAIL + '\nvoid main() {')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n float dF=1.-smoothstep(.25,1.4,length(fwidth(vObj))*uDet.x),dG=uDet.y>0.?grain(vObj*uDet.x,dF)*dF+.5*(1.-dF):.5,dW=n3(vObj*uDet.x*.06+3.)*.6+n3(vObj*uDet.x*.31)*.4;roughnessFactor=clamp(roughnessFactor*(.82+dG*.36)+uDet.z*(dW-.42)*.5,.04,1.);diffuseColor.rgb*=1.-uDet.z*.45*smoothstep(.45,.8,dW);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if(uDet.y>0.&&dF>.01){vec3 dX=dFdx(vViewPosition),dY=dFdy(vViewPosition),r1=cross(dY,normal),r2=cross(normal,dX);float dD=dot(dX,r1),hs=uDet.y*dF*.12/uDet.x,hx=dFdx(dG)*hs*3.,hy=dFdy(dG)*hs*3.;normal=normalize(abs(dD)*normal-sign(dD)*(hx*r1+hy*r2));}')
      .replace('#include <opaque_fragment>', 'if(uCut>.5&&!gl_FrontFacing){outgoingLight=uFill*.55;diffuseColor.a=1.;}\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'studio'; return m;
}

const AO = /* glsl */`uniform highp sampler2D tD;uniform vec2 uRes,uTan;uniform float uR,uNear,uFar,uOff;out vec4 o;float Z(vec2 u){float d=textureLod(tD,u,0.).r;return d<=0.?1e9:uNear*uFar/(d*(uFar-uNear)+uNear);}vec3 P(vec2 u){float z=Z(u);return vec3((u*2.-1.+vec2(uOff,0.))*uTan,-1.)*z;}
void main(){vec3 p=P(v);if(-p.z>1e8){o=vec4(1.,1e9,0.,1.);return;}vec2 px=1./uRes;vec3 r=P(v+vec2(px.x,0.)),l=P(v-vec2(px.x,0.)),t=P(v+vec2(0.,px.y)),b=P(v-vec2(0.,px.y)),dx=abs(r.z-p.z)<abs(l.z-p.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(b.z-p.z)?t-p:p-b,n=normalize(cross(dx,dy));float a=0.,an=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,rs=uR/(-p.z)/uTan.y*.5;
 for(int i=0;i<20;i++){float k=(float(i)+.5)/20.,q=an+float(i)*2.39996;vec2 u=v+vec2(cos(q)*uRes.y/uRes.x,sin(q))*rs*k;vec3 s=P(u)-p;float d=length(s);a+=max(0.,dot(s,n)/max(d,1e-6)-.06)*smoothstep(uR*1.4,uR*.2,d);}o=vec4(clamp(1.-a/20.*2.1,0.,1.),-p.z,0.,1.);}`;
const BL = /* glsl */`uniform sampler2D t;uniform vec2 uD;out vec4 o;void main(){vec4 c=textureLod(t,v,0.);float a=c.r,w=1.;for(int i=-4;i<=4;i++){if(i==0)continue;vec4 s=textureLod(t,v+uD*float(i),0.);float k=exp(-float(i*i)*.09)*step(abs(s.g-c.g),c.g*.012);a+=s.r*k;w+=k;}o=vec4(a/w,c.g,0.,1.);}`;
const OUT = /* glsl */`uniform sampler2D t,ao;uniform vec3 uBg;uniform float uIn,uFr;out vec4 o;${GRADE_GLSL}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec4 c=textureLod(t,v,0.);float a=textureLod(ao,v,0.).r;vec3 s=aces(max(c.rgb,0.)*mix(a*a,1.,.12)*.92);s=mix(s*12.92,1.055*pow(max(s,1e-6),vec3(1./2.4))-.055,step(.0031308,s));s=grade(s,.8);s=mix(uBg,s,clamp(c.a,0.,1.)*uIn);float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+uFr*5.588,vec2(.06711056,.00583715))));o=vec4(s+(n-.5)/255.,1.);}`;

export class Studio implements Stage {
  readonly scene = new THREE.Scene(); readonly cam = new THREE.PerspectiveCamera(24, 1, .01, 100); private rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) }); private a = [target(4, 4), target(4, 4)]; private env?: THREE.Texture; private key = new THREE.DirectionalLight('#fff6ea', 2.6); private floor: THREE.Mesh;
  private p = { ao: new Pass(AO, { tD: { value: null }, uRes: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uR: { value: .1 }, uNear: { value: .01 }, uFar: { value: 10 }, uOff: { value: 0 } }), bl: new Pass(BL, { t: { value: null }, uD: { value: new THREE.Vector2() } }), out: new Pass(OUT, { t: { value: null }, ao: { value: null }, uBg: { value: new THREE.Vector3(14 / 255, 15 / 255, 16 / 255) }, uIn: { value: 0 }, uFr: { value: 0 } }) };
  /** 模型外接球在屏幕上的半径（像素） */ pr = 0; yaw = .5; pitch = .2; zoom = 1; /** 目标角度，实际角度缓慢跟随 */ want = { yaw: .5, pitch: .2, zoom: 1 }; idle = 0; radius = 1; centre = new THREE.Vector3(); /** 画面中心向右偏移的像素，让出左右两列文字 */ shift = 0; obj?: THREE.Object3D; ex?: Exhibit; private t = 0; private cutK = 0; cutOn = false; private span = [0, 1]; /** 默认视角下外包盒的半宽、半高，相对于外接球半径 */ private half = [1, 1]; after?: () => void; private last = 0;
  constructor(readonly w: World) {
    this.scene.add(this.key, this.key.target); this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.radius = 5; this.key.shadow.normalBias = .01;
    const g = new THREE.CircleGeometry(1, 96); g.rotateX(-Math.PI / 2); const m = new THREE.MeshStandardMaterial({ color: '#131415', roughness: .7, metalness: 0, transparent: true }); m.userData.studio = true; m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vObj;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vObj=position;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vObj;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight*=.42;diffuseColor.a*=1.-smoothstep(.25,1.,length(vObj.xz));\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'floor';
    this.floor = new THREE.Mesh(g, m); this.floor.receiveShadow = true; this.scene.add(this.floor);
  }
  /** 摄影棚环境：顶部大柔光箱、左侧条形灯、右侧弱柔光、右后轮廓灯，其余是深灰墙面 */
  private studio(r: THREE.WebGLRenderer) {
    const s = new THREE.Scene(), box = (w: number, h: number, x: number, y: number, z: number, k: number, c = '#ffffff') => { const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }); m.userData.studio = true; m.color.multiplyScalar(k); const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.lookAt(0, 0, 0); s.add(o); };
    const wall = new THREE.MeshBasicMaterial({ color: '#303234', side: THREE.BackSide }); wall.userData.studio = true; s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), wall));
    box(7, 5, -1, 8, 2, 9); box(1.6, 9, -8, 2.5, 3, 7, '#fff3e4'); box(1.1, 8, 7, 2.5, -5.5, 9, '#e6eefc'); box(9, 9, 4.5, 1, 10, 2.6); box(5, 7, -7, 1, 8, 1.5, '#fff3e4'); box(7, 8, 9.5, 1.5, 2.5, 1.5); box(8, 4, -2, 2, -10, .7); box(12, 12, 0, -9, 0, .22);
    const g = new THREE.PMREMGenerator(r); this.env = g.fromScene(s, .012, .1, 60).texture; g.dispose(); this.scene.environment = this.env; this.scene.environmentIntensity = 1.05;
  }
  async show(e: Exhibit | undefined) {
    const o = e && await e.build({ mat: material, chapter: this.w.chapter, jobs: this.w.jobs } satisfies Kit); this.clear(); this.ex = e; if (!e || !o) return; this.obj = o; o.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); this.scene.add(o); o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o), sp = b.getBoundingSphere(new THREE.Sphere()); this.centre.copy(sp.center); this.radius = Math.max(1e-4, sp.radius); const R = this.radius; this.floor.visible = !e.float; this.floor.position.set(sp.center.x, 0, sp.center.z); this.floor.scale.setScalar(R * 4.2);
    this.key.target.position.copy(sp.center); const c = this.key.shadow.camera; c.left = c.bottom = -R * 1.25; c.right = c.top = R * 1.25; c.near = R * 1.5; c.far = R * 7; c.updateProjectionMatrix(); this.key.shadow.normalBias = R * .004;
    const [y, p, z] = e.view ?? [32, 12, 1]; this.want = { yaw: y * Math.PI / 180, pitch: p * Math.PI / 180, zoom: z ?? 1 }; { const X = new THREE.Vector3(Math.cos(this.want.yaw), 0, -Math.sin(this.want.yaw)), Z = new THREE.Vector3(Math.sin(this.want.yaw) * Math.cos(this.want.pitch), Math.sin(this.want.pitch), Math.cos(this.want.yaw) * Math.cos(this.want.pitch)), Y = new THREE.Vector3().crossVectors(Z, X); this.half = [0, 0]; for (let i = 0; i < 8; i++) { const v = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(sp.center); this.half = [Math.max(this.half[0], Math.abs(v.dot(X)) / R), Math.max(this.half[1], Math.abs(v.dot(Y)) / R)]; } } this.yaw = this.want.yaw - .5; this.pitch = this.want.pitch; this.zoom = this.want.zoom * 1.16; this.idle = 0; this.cutOn = false; this.cutK = 0; (this.p.out.u.uIn.value as number) = 0;
    if (e.cut) { const n = new THREE.Vector3(e.cut[0], e.cut[1], e.cut[2]); let lo = 1e9, hi = -1e9; for (let i = 0; i < 8; i++) { const v = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).dot(n); lo = Math.min(lo, v); hi = Math.max(hi, v); } this.span = [-lo + (hi - lo) * .01, e.cut[3]]; planes[0].normal.copy(n); planes[0].constant = this.span[0]; } else { planes[0].normal.set(1, 0, 0); planes[0].constant = 1e6; } this.sides();
  }
  clear() { if (!this.obj) return; this.scene.remove(this.obj); this.obj.traverse(x => { const m = x as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) q.dispose(); }); this.obj = undefined; }
  private sides() { const on = this.cutK > .001; cutU.uCut.value = on ? 1 : 0; this.obj?.traverse(x => { const q = (x as THREE.Mesh).material as THREE.Material | undefined; if (q?.userData?.studio) { const s = on || q.userData.double ? THREE.DoubleSide : THREE.FrontSide; if (q.side !== s) { q.side = s; q.needsUpdate = true; } } }); }
  /** 模型坐标 → 屏幕像素；front 小于 0 表示在背面，或者在剖开时被切掉的一侧 */
  project(p: readonly number[], dir?: readonly number[]) { const v = new THREE.Vector3(...p as [number, number, number]), d = (dir ? new THREE.Vector3(...dir as [number, number, number]) : v.clone().sub(this.centre)).normalize().dot(this.cam.position.clone().sub(this.centre).normalize()); v.project(this.cam); const c = this.ex?.cut, off = this.cutOn && c && c[0] * p[0] + c[1] * p[1] + c[2] * p[2] + c[3] < -1e-3 * this.radius; return { x: (v.x + 1) / 2 * this.w.camera.viewW, y: (1 - v.y) / 2 * this.w.camera.viewH, front: off ? -1 : d }; }
  render(r: THREE.WebGLRenderer, dt: number, W: number, H: number) {
    if (!this.env) this.studio(r); this.t += dt; this.idle += dt; if (this.rt.width !== W || this.rt.height !== H) { this.rt.setSize(W, H); for (const a of this.a) a.setSize(W >> 1, H >> 1); }
    if (this.idle > 6 && !matchMedia('(prefers-reduced-motion:reduce)').matches) this.want.yaw += dt * .10 * Math.min(1, (this.idle - 6) / 2); const k = 1 - Math.exp(-dt * 7); this.yaw += (this.want.yaw - this.yaw) * k; this.pitch += (this.want.pitch - this.pitch) * k; this.zoom += (this.want.zoom - this.zoom) * k;
    if (this.ex?.cut) { const c = this.cutK, to = this.cutOn ? 1 : 0; if (c !== to) { this.cutK = to > c ? Math.min(1, c + dt / 1.1) : Math.max(0, c - dt / .8); const s = this.cutK * this.cutK * (3 - 2 * this.cutK); planes[0].constant = this.span[0] + (this.span[1] - this.span[0]) * s; if ((c > .001) !== (this.cutK > .001)) this.sides(); } }
    this.ex?.tick?.(this.t); const C = this.cam, vw = this.w.camera.viewW, free = Math.max(.3, (vw - this.free) / vw), D = this.radius / Math.sin(C.fov * Math.PI / 360) * (this.ex?.parts?.length ? 1.34 : 1.12) * this.zoom * Math.min(1.6, Math.max(.36, this.half[1] * 1.04, this.half[0] * 1.02 / (free * W / H))), cp = Math.cos(this.pitch); C.aspect = W / H; C.near = Math.max(D * .02, D - this.radius * 6); C.far = D + this.radius * 14;
    { const a = this.yaw - .56, c = Math.cos(a), q = Math.sin(a), R = this.radius; this.key.position.set(this.centre.x + (-1.6 * c + 2.2 * q) * R, this.centre.y + 3.2 * R, this.centre.z + (1.6 * q + 2.2 * c) * R); this.scene.environmentRotation.set(0, a, 0); }
    C.position.set(this.centre.x + Math.sin(this.yaw) * cp * D, this.centre.y + Math.sin(this.pitch) * D, this.centre.z + Math.cos(this.yaw) * cp * D); C.lookAt(this.centre); const s = Math.round(this.shift * W / vw); C.setViewOffset(W, H, -s, 0, W, H); C.updateMatrixWorld(); this.pr = this.radius / D / Math.tan(C.fov * Math.PI / 360) * this.w.camera.viewH / 2;
    const u = this.p.out.u; (u.uIn.value as number) = Math.min(1, (u.uIn.value as number) + (this.obj ? dt * 2.6 : 0)); u.uFr.value = ++this.last % 64;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.localClippingEnabled = true; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(); r.render(this.scene, C); r.shadowMap.enabled = false; r.localClippingEnabled = false;
    const a = this.p.ao.u; a.tD.value = this.rt.depthTexture; (a.uRes.value as THREE.Vector2).set(this.a[0].width, this.a[0].height); const ty = Math.tan(C.fov * Math.PI / 360); (a.uTan.value as THREE.Vector2).set(ty * C.aspect, ty); a.uR.value = this.radius * .22; a.uNear.value = C.near; a.uFar.value = C.far; a.uOff.value = C.projectionMatrix.elements[8]; this.p.ao.run(r, this.a[0]);
    const b = this.p.bl.u; for (const [d, i] of [[new THREE.Vector2(1 / this.a[0].width, 0), 0], [new THREE.Vector2(0, 1 / this.a[0].height), 1]] as const) { b.t.value = this.a[i].texture; (b.uD.value as THREE.Vector2).copy(d); this.p.bl.run(r, this.a[1 - i]); }
    u.t.value = this.rt.texture; u.ao.value = this.a[0].texture; this.p.out.run(r, null); this.after?.();
  }
  /** 左右两列占用的宽度（像素），用来算模型该多大 */ free = 832;
}
